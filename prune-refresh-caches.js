#!/usr/bin/env node
// 更新用キャッシュ(差分取得キャッシュ・取得状態)の古い世代と期限切れの世代を削除する(QUALITY-24B-9B-2 / 9B-2B)。
//
// 差分取得キャッシュ(API 由来の値を含む)のキーは playlist-meta-cache-o<YYYYMMDD>-<run_id>-<attempt>。
// <YYYYMMDD> は、保存したときの中の値の「最も古い取得日」(運営者側の記録。API の値ではない)。
//   - 期限切れ: その日から28日に達した世代は、最新の世代でも、保存の成否によらず削除する。
//   - 古い形式(playlist-meta-cache-<run_id>-<attempt>。9B-2B より前の保存で、取得日時の分からない値を含み得る)は、安全とみなさず削除する。
//   - 期限内の古い世代: 今回保存したキー(--keep-meta)が GitHub 上にあると確かめられたときだけ、それより古い世代を削除する。
//     保持するキーより新しい世代(後の実行の保存)があれば、期限内の世代は削除しない。
//   - 形の合わないキー(日付が不正・先の日付など)は削除せず、件数を報告する。
// 取得状態(playlist-state-<run_id>-<attempt>。API 由来の値なし)は、今回保存したキーを確かめられたときだけ古い世代を削除する。
//
// 共通の安全策: 対象は2種類の名前・main だけ。setup-python など、ほかのキャッシュ・ブランチには触れない。1件ずつ ID で削除する。
// 1種類あたりの削除が20件を超えるときは何も削除せず、件数と理由を報告する(上限は引き上げない・分割しない)。
// 一覧を取得できない・ID が不正などの想定外の状態では削除しない。404 は削除済みとして成功、それ以外の失敗が出たらそこで止める。
// 出力は件数だけ(キー・ID・日時は出さない)。YouTube API は使わない(「API N unit」の形の行も出さない)。
//
//   node prune-refresh-caches.js --keep-meta <key> --keep-state <key> [--ref refs/heads/main] [--dry-run]
//   node prune-refresh-caches.js oldest --cache playlist-meta-cache.json --run <run_id> --attempt <n>
//        保存用のキーを GITHUB_OUTPUT 形式(key=… / ok=true|false)で出す。取得日時の無い値があれば ok=false(保存しない)。
'use strict';
const fs = require('fs');

const DAY = 86400000;
const MAX_AGE_DAYS = 28;
const MAX_PAGES = 10;
const MAX_DELETE_PER_KIND = 20;
const META_PREFIX = 'playlist-meta-cache-';
const META_NEW = /^playlist-meta-cache-o(\d{4})(\d{2})(\d{2})-(\d+)-(\d+)$/;
const META_OLD = /^playlist-meta-cache-(\d+)-(\d+)$/;
const STATE_PREFIX = 'playlist-state-';
const STATE_RE = /^playlist-state-(\d+)-(\d+)$/;

function utcDay(ms) { const d = new Date(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); }
function validYmd(y, m, d) { const t = Date.UTC(y, m - 1, d); const x = new Date(t); return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? t : null; }

// 差分取得キャッシュのキーを分類する。kind: new / old / invalid
function classifyMeta(key, nowMs) {
  let m = META_NEW.exec(key);
  if (m) {
    const t = validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
    if (t === null || t > utcDay(nowMs) + DAY) return { kind: 'invalid' };   // 不正な日付・先の日付
    return { kind: 'new', run: Number(m[4]), attempt: Number(m[5]), ageDays: Math.floor((utcDay(nowMs) - t) / DAY) };
  }
  m = META_OLD.exec(key);
  if (m) return { kind: 'old', run: Number(m[1]), attempt: Number(m[2]) };
  return { kind: 'invalid' };
}
function parseState(key) { const m = STATE_RE.exec(String(key || '')); return m ? { run: Number(m[1]), attempt: Number(m[2]) } : null; }
function olderThan(a, b) { return a.run < b.run || (a.run === b.run && a.attempt < b.attempt); }

function ghHeaders(token) { return { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' }; }

async function listCaches({ fetchImpl, apiBase, repo, token, ref }) {
  const all = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await fetchImpl(`${apiBase}/repos/${repo}/actions/caches?per_page=100&page=${page}&ref=${encodeURIComponent(ref)}`, { headers: ghHeaders(token) });
    if (!res.ok) throw new Error('list_failed');
    const j = await res.json();
    if (!j || !Array.isArray(j.actions_caches) || !Number.isInteger(j.total_count)) throw new Error('list_invalid');
    all.push(...j.actions_caches);
    if (all.length >= j.total_count || j.actions_caches.length === 0) return all;
  }
  throw new Error('list_too_many');
}

function planMeta(caches, keepKey, ref, nowMs) {
  const mine = caches.filter((c) => c && c.ref === ref && typeof c.key === 'string' && c.key.startsWith(META_PREFIX)).map((c) => ({ c, k: classifyMeta(c.key, nowMs) }));
  const r = { status: 'ok', found: mine.length, kept: 0, expired: 0, legacy: 0, older: 0, invalid: 0, candidates: 0, del: [] };
  if (mine.some(({ c }) => !Number.isInteger(c.id))) { r.status = 'skipped_unexpected'; return r; }
  r.invalid = mine.filter(({ k }) => k.kind === 'invalid').length;
  const expired = mine.filter(({ k }) => k.kind === 'new' && k.ageDays >= MAX_AGE_DAYS);
  const legacy = mine.filter(({ k }) => k.kind === 'old');
  const live = mine.filter(({ k }) => k.kind === 'new' && k.ageDays < MAX_AGE_DAYS);
  let older = [];
  const keep = live.find(({ c }) => c.key === keepKey);
  if (!keepKey) r.status = 'ok_no_key';
  else if (!keep) r.status = expired.some(({ c }) => c.key === keepKey) ? 'ok_keep_expired' : 'ok_not_saved';   // 保存を確かめられない: 期限内の世代は残す
  else if (live.some(({ c, k }) => c.key !== keepKey && !olderThan(k, keep.k))) r.status = 'ok_newer_exists';
  else {
    const keptAt = Date.parse(keep.c.created_at);
    older = live.filter(({ c, k }) => c.key !== keepKey && olderThan(k, keep.k));
    if (!Number.isFinite(keptAt) || older.some(({ c }) => !(Date.parse(c.created_at) <= keptAt))) { r.status = 'ok_order_unexpected'; older = []; }
    else r.kept = 1;
  }
  const del = [...expired, ...legacy, ...older];
  r.expired = expired.length; r.legacy = legacy.length; r.older = older.length; r.candidates = del.length;
  if (del.length > MAX_DELETE_PER_KIND) { r.status = 'skipped_too_many'; return r; }
  r.del = del.map(({ c }) => c.id);
  return r;
}

function planState(caches, keepKey, ref) {
  const mine = caches.filter((c) => c && c.ref === ref && parseState(c.key));
  const r = { status: 'ok', found: mine.length, kept: 0, expired: 0, legacy: 0, older: 0, invalid: 0, candidates: 0, del: [] };
  const k = parseState(keepKey);
  if (!k) { r.status = 'ok_no_key'; return r; }
  const saved = mine.filter((c) => c.key === keepKey);
  if (saved.length !== 1) { r.status = 'ok_not_saved'; return r; }
  const savedAt = Date.parse(saved[0].created_at);
  if (!Number.isFinite(savedAt)) { r.status = 'skipped_unexpected'; return r; }
  if (mine.some((c) => c.key !== keepKey && !olderThan(parseState(c.key), k))) { r.status = 'ok_newer_exists'; return r; }
  const del = mine.filter((c) => c.key !== keepKey && olderThan(parseState(c.key), k));
  if (del.some((c) => !Number.isInteger(c.id) || !(Date.parse(c.created_at) <= savedAt))) { r.status = 'skipped_unexpected'; return r; }
  r.older = del.length; r.candidates = del.length;
  if (del.length > MAX_DELETE_PER_KIND) { r.status = 'skipped_too_many'; return r; }
  r.del = del.map((c) => c.id);
  r.kept = 1;
  return r;
}

function planPrune(caches, keep, ref, nowMs = Date.now()) {
  return { meta: planMeta(caches, keep.meta || '', ref, nowMs), state: planState(caches, keep.state || '', ref) };
}

async function run(opts) {
  const { fetchImpl = globalThis.fetch, apiBase = 'https://api.github.com', repo, token, ref = 'refs/heads/main', keep = {}, dryRun = false, nowMs = Date.now() } = opts;
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('repo が不正です');
  if (!token) throw new Error('GITHUB_TOKEN がありません');
  const summary = { status: 'ok', kinds: {} };
  let caches;
  try { caches = await listCaches({ fetchImpl, apiBase, repo, token, ref }); }
  catch (e) { summary.status = 'stopped_' + (/^list_/.test(e.message) ? e.message : 'list_failed'); return summary; }
  const plan = planPrune(caches, keep, ref, nowMs);
  let stop = false;
  for (const name of ['meta', 'state']) {
    const p = plan[name];
    const s = { status: p.status, found: p.found, kept: p.kept, expired: p.expired, legacy: p.legacy, older: p.older, invalid: p.invalid, candidates: p.candidates, targets: p.del.length, deleted: 0, alreadyGone: 0, failed: 0 };
    summary.kinds[name] = s;
    if (dryRun || stop) { if (stop && p.del.length) s.status = 'stopped'; continue; }
    for (const id of p.del) {
      const res = await fetchImpl(`${apiBase}/repos/${repo}/actions/caches/${id}`, { method: 'DELETE', headers: ghHeaders(token) }).catch(() => null);
      if (res && (res.status === 204 || res.status === 200)) s.deleted++;
      else if (res && res.status === 404) s.alreadyGone++;
      else { s.failed++; s.status = 'stopped_delete_failed'; stop = true; break; }
    }
  }
  if (stop) summary.status = 'stopped_delete_failed';
  else if (Object.values(summary.kinds).some((s) => /^skipped_/.test(s.status) || s.invalid > 0)) summary.status = 'needs_attention';
  return summary;
}

// 保存するキャッシュの中の値の最も古い取得日(UTC の日付)。取得日時の無い・読めない API 由来の値があれば null(保存しない)
const SPECS = [
  { at: 'countAt', fallback: 'checkedAt', fields: ['itemCount'] },
  { at: 'checkedAt', fields: ['date', 'videoThumb', 'latestThumb', 'latestVideoId'] },
  { at: 'playlistThumbAt', fields: ['playlistThumb'] },
];
function oldestFetchDate(cache, nowMs) {
  let oldest = null;
  for (const id of Object.keys(cache || {})) {
    const c = cache[id];
    if (!c || typeof c !== 'object') return null;
    for (const s of SPECS) {
      if (!s.fields.some((f) => f in c)) continue;
      const at = c[s.at] || (s.fallback ? c[s.fallback] : '');
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(at || ''));
      const t = m ? validYmd(Number(m[1]), Number(m[2]), Number(m[3])) : null;
      if (t === null || t > utcDay(nowMs) + DAY) return null;
      if (oldest === null || t < oldest) oldest = t;
    }
  }
  return oldest === null ? utcDay(nowMs) : oldest;   // API 由来の値が無ければ今日
}
function metaKey(oldestMs, runId, attempt) {
  const d = new Date(oldestMs);
  return `${META_PREFIX}o${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}-${runId}-${attempt}`;
}

function parseArgs(argv) {
  const arg = (n, d = '') => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
  return { cmd: argv[0] === 'oldest' ? 'oldest' : 'prune', keep: { meta: arg('--keep-meta'), state: arg('--keep-state') }, ref: arg('--ref', 'refs/heads/main'), dryRun: argv.includes('--dry-run'), cache: arg('--cache'), runId: arg('--run'), attempt: arg('--attempt') };
}

module.exports = { MAX_AGE_DAYS, MAX_DELETE_PER_KIND, classifyMeta, parseState, planPrune, run, oldestFetchDate, metaKey, parseArgs };

if (require.main === module) {
  const a = parseArgs(process.argv.slice(2));
  if (a.cmd === 'oldest') {
    let line = 'ok=false';
    try {
      if (!/^\d+$/.test(a.runId) || !/^\d+$/.test(a.attempt)) throw new Error('run');
      const o = oldestFetchDate(JSON.parse(fs.readFileSync(a.cache, 'utf8').replace(/^\uFEFF/, '')), Date.now());
      if (o !== null) line = `ok=true\nkey=${metaKey(o, a.runId, a.attempt)}`;
    } catch {}
    if (line === 'ok=false') console.log('::warning title=cache key::差分取得キャッシュに取得日時を確かめられない値があるため、今回は保存しません。');
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, line + '\n'); else console.log(line);
  } else {
    (async () => {
      const s = await run({ ...a, repo: process.env.GITHUB_REPOSITORY, token: process.env.GITHUB_TOKEN });
      const label = { meta: '差分取得キャッシュ', state: '取得状態' };
      const line = ['meta', 'state'].map((k) => { const x = s.kinds[k]; return x ? `${label[k]}: 世代 ${x.found} / 保持 ${x.kept} / 期限切れ ${x.expired} / 古い形式 ${x.legacy} / 古い世代 ${x.older} / 形の合わないキー ${x.invalid} / 削除 ${x.deleted} / 削除済み ${x.alreadyGone} / 失敗 ${x.failed} (${x.status}${x.status === 'skipped_too_many' ? `: 削除候補 ${x.candidates} 件が上限 ${MAX_DELETE_PER_KIND} を超えたため削除していません` : ''})` : `${label[k]}: 未実施`; }).join(' | ');
      const level = s.status === 'ok' ? 'notice' : 'warning';
      console.log(`::${level} title=cache prune::古い世代・期限切れの削除(${s.status}) ${line}`);
      if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `古い世代・期限切れの削除(${s.status}): ${line}\n`);
    })().catch((e) => { console.log(`::warning title=cache prune::古い世代の削除を止めました(${String(e.message).replace(/[\r\n]/g, ' ').slice(0, 80)})。何も削除していません。`); });
  }
}
