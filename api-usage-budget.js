#!/usr/bin/env node
// 公開側の YouTube API 使用量を「直前24時間で 900 unit 以内」に保つ(QUALITY-24B-9B-2B)。
//
// 使い方(refresh-playlist-meta.yml から):
//   check  --budget <file> [--limit 900] [--workflow refresh-playlist-meta.yml]
//          この workflow の直前24時間の実行(定期・手動・再実行のすべての attempt)のログから使用量を合計し、残りを <file> に書く。
//          使用量を確かめられないとき(一覧・ログを取得できない、実行中の別の実行がある、記録の形が合わない)は、
//          その実行を上限いっぱい使ったとみなす(= 残り 0。API を使わない)。どの場合も終了コード 0(後の期限管理を止めない)。
//   grant  --budget <file> --step <playlists|icons|standalone> --cap <n> [--reserve <n>]
//          残り(から reserve を引いた分)と cap の小さいほうを、この手順に割り当てる。値を標準出力に、記録の行を標準エラーに出す。
//          残りの記録が無い・読めないときは 0。
//   spend  --budget <file> --step <name> (--report <playlist-refresh-report.json> | --stdout <captured output>)
//          実際の使用量を読み取り、残りから引く。読み取れないときは割り当てた分を全部使ったとみなす。
//
// ログに残す行(次の実行がこれを読む。DISCOVER が数える「API N unit」の形にはしない):
//   [api-budget] grant step=<name> units=<n>     割り当て(上限)
//   [api-usage] step=<name> used=<n>             実際の使用量
// 1つの attempt の使用量 = 手順ごとに「used があれば used、無ければ grant」の合計(途中で止まった手順は上限いっぱいと数える)。
// この仕組みより前の実行(記録の行が無い)は、DISCOVER と同じく「API N unit」の行を合計する。
//
// 期間は「直前24時間」: どの24時間でも 900 以下なら、YouTube API の割り当てがリセットされる太平洋時間の0時(日本時間 16時・夏は 17時)、
// UTC、日本時間のどの区切りの「1日」でも 900 以下になる。終わった時刻(updated_at)が24時間より前の attempt は数えない。
//
// 漏れのない集計(QUALITY-24B-9B-2D): GitHub では、実行(run)の再実行は最初の実行から30日以内に限られる。そこで「作成から35日以内」の
// 実行を、ページをたどって全部取得する(作成日時だけで絞り、再実行の日時は attempt ごとに確かめる)。古い実行の再実行も、この範囲に入る。
// 実行の updated_at が24時間より前なら、その全 attempt は24時間より前に終わっている(attempt の終了は実行の updated_at 以前)。
// 全件を取得できたと確かめられない(ページの上限・件数の不一致・応答の形の違い)ときは、API を使わない。実行・attempt は ID で重複を除く。
'use strict';
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const LIMIT = 900;
const WINDOW_MS = 24 * 3600 * 1000;
const STEPS = ['playlists', 'icons', 'standalone'];
const LOOKBACK_MS = 35 * 24 * 3600 * 1000;   // 再実行できる30日+余裕
const PER_PAGE = 100;
const MAX_PAGES = 10;                          // 1,000件を超えるのは想定外として止める
const GRANT_RE = /\[api-budget\] grant step=([a-z]+) units=(\d+)/g;
const USED_RE = /\[api-usage\] step=([a-z]+) used=(\d+)/g;
const LEGACY_RE = /API\s*(\d+)\s*unit/;

// 1つの attempt のログ本文から使用量を求める。戻り値 { ok, units, kind } (ok=false は「確かめられない」)
function parseAttemptLog(text) {
  if (typeof text !== 'string') return { ok: false, units: null, kind: 'no_log' };
  const grants = {}, used = {};
  let m, marked = false;
  GRANT_RE.lastIndex = 0; USED_RE.lastIndex = 0;
  while ((m = GRANT_RE.exec(text))) { if (!STEPS.includes(m[1])) return { ok: false, units: null, kind: 'bad_marker' }; grants[m[1]] = (grants[m[1]] || 0) + Number(m[2]); marked = true; }
  while ((m = USED_RE.exec(text))) { if (!STEPS.includes(m[1])) return { ok: false, units: null, kind: 'bad_marker' }; used[m[1]] = (used[m[1]] || 0) + Number(m[2]); marked = true; }
  if (marked) {
    let units = 0;
    for (const s of STEPS) units += (s in used) ? used[s] : (grants[s] || 0);
    return { ok: true, units, kind: 'marked' };
  }
  // この仕組みより前の実行: 「API N unit」の行を合計する(DISCOVER の get-existing-units.ps1 と同じ数え方)
  let units = 0, lines = 0;
  for (const l of text.split(/\r?\n/)) { if (l.includes('$(')) continue; const x = LEGACY_RE.exec(l); if (x) { units += Number(x[1]); lines++; } }
  const ranRefresh = /refresh-playlist-meta\.ps1 -MaxUnits/.test(text);
  if (ranRefresh && lines === 0) return { ok: false, units: null, kind: 'legacy_no_record' };
  return { ok: true, units, kind: 'legacy' };
}

// ログの zip から本文を取り出す(ジョブ単位のファイルを優先。手順ごとのファイルと重ねて数えない)
function textFromZip(zipPath) {
  const names = cp.execFileSync('unzip', ['-Z1', zipPath], { encoding: 'utf8', maxBuffer: 64 << 20 }).split(/\r?\n/).filter((n) => /\.txt$/.test(n));
  const top = names.filter((n) => !n.includes('/'));
  const use = top.length ? top : names;
  return use.map((n) => cp.execFileSync('unzip', ['-p', zipPath, n], { encoding: 'utf8', maxBuffer: 256 << 20 })).join('\n');
}

function ghHeaders(token) { return { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' }; }

async function defaultReadLog({ fetchImpl, apiBase, repo, token, runId, attempt, tmpDir }) {
  const res = await fetchImpl(`${apiBase}/repos/${repo}/actions/runs/${runId}/attempts/${attempt}/logs`, { headers: ghHeaders(token), redirect: 'follow' });
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  const zip = path.join(tmpDir, `log-${process.pid}-${Date.now()}.zip`);
  fs.writeFileSync(zip, buf);
  try { return textFromZip(zip); } catch { return null; } finally { fs.rmSync(zip, { force: true }); }
}

// 直前24時間の使用量。戻り値 { ok, used, attempts, unknown, reason }
async function collectUsage(opts) {
  const { fetchImpl = globalThis.fetch, apiBase = 'https://api.github.com', repo, token, workflow, nowMs, currentRunId, currentAttempt, limit = LIMIT, readLog = defaultReadLog, tmpDir = process.env.RUNNER_TEMP || require('os').tmpdir() } = opts;
  const out = { ok: true, used: 0, attempts: 0, unknown: 0, reason: '' };
  const fail = (reason) => ({ ok: false, used: limit, attempts: out.attempts, unknown: out.unknown, reason });
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo) || !token || !workflow || !/^[\w.-]+\.ya?ml$/.test(workflow)) return fail('missing_input');
  const since = nowMs - WINDOW_MS;
  const createdFrom = new Date(nowMs - LOOKBACK_MS).toISOString().replace(/\.\d+Z$/, 'Z');
  const byId = new Map();
  let total = null, complete = false;
  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const res = await fetchImpl(`${apiBase}/repos/${repo}/actions/workflows/${workflow}/runs?per_page=${PER_PAGE}&page=${page}&created=${encodeURIComponent('>=' + createdFrom)}`, { headers: ghHeaders(token) });
      if (!res.ok) return fail('list_failed');
      const j = await res.json();
      if (!j || !Array.isArray(j.workflow_runs) || !Number.isInteger(j.total_count)) return fail('list_invalid');
      total = j.total_count;
      for (const r of j.workflow_runs) { if (!r || !Number.isInteger(Number(r.id))) return fail('run_invalid'); byId.set(String(r.id), r); }   // ページの境目で重なっても1回
      if (byId.size >= total || j.workflow_runs.length < PER_PAGE) { complete = true; break; }
    }
  } catch { return fail('list_failed'); }
  if (!complete) return fail('too_many_runs');
  if (byId.size < total) return fail('list_incomplete');   // 取得中に一覧が変わった・欠けた
  const recent = [...byId.values()].filter((r) => { const u = Date.parse(r.updated_at); return !Number.isFinite(u) || u > since || r.status !== 'completed'; });
  for (const r of recent) {
    const runId = Number(r.id), last = Number(r.run_attempt);
    if (!Number.isInteger(runId) || !Number.isInteger(last) || last < 1) return fail('run_invalid');
    for (let a = 1; a <= last; a++) {
      if (String(runId) === String(currentRunId) && String(a) === String(currentAttempt)) continue;   // 今の実行は自分で数える
      let info;
      try {
        const res = await fetchImpl(`${apiBase}/repos/${repo}/actions/runs/${runId}/attempts/${a}`, { headers: ghHeaders(token) });
        if (!res.ok) { out.unknown++; out.used += limit; out.attempts++; continue; }
        info = await res.json();
      } catch { out.unknown++; out.used += limit; out.attempts++; continue; }
      const end = Date.parse(info && info.updated_at);
      if (info && info.status === 'completed' && Number.isFinite(end) && end <= since) continue;   // 24時間より前に終わった
      if (info && (info.status === 'queued' || info.status === 'waiting' || info.status === 'pending' || info.status === 'requested')) continue;   // まだ始まっていない
      out.attempts++;
      if (!info || info.status !== 'completed') { out.unknown++; out.used += limit; continue; }   // 実行中: 上限いっぱいと数える
      let text = null;
      try { text = await readLog({ fetchImpl, apiBase, repo, token, runId, attempt: a, tmpDir }); } catch { text = null; }
      const p = parseAttemptLog(text);
      if (!p.ok) { out.unknown++; out.used += limit; continue; }
      out.used += p.units;
    }
  }
  return out;
}

function readBudget(file) {
  try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); if (j && Number.isInteger(j.remaining) && j.remaining >= 0 && j.grants && typeof j.grants === 'object') return j; } catch {}
  return null;
}
function writeBudget(file, b) { const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(b)); fs.renameSync(tmp, file); }

function grant(file, step, cap, reserve = 0) {
  if (!STEPS.includes(step)) throw new Error('step が不正です');
  const b = readBudget(file);
  const units = b ? Math.max(0, Math.min(Math.max(0, cap | 0), b.remaining - Math.max(0, reserve | 0))) : 0;
  if (b) { b.grants[step] = units; writeBudget(file, b); }
  return units;
}

// 実際の使用量を読む。読めなければ null
function actualFromReport(file) {
  try {
    const r = JSON.parse(fs.readFileSync(file, 'utf8'));
    const u = r && r.summary && r.summary.apiUnits;
    if (!Number.isInteger(u) || u < 0 || !r.run || r.run.status === 'running') return null;   // 途中のまま止まった記録は使わない
    return u;
  } catch { return null; }
}
function actualFromStdout(file) {
  try {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => LEGACY_RE.test(l));
    if (lines.length !== 1) return null;   // 最後の要約の行(1行)が無ければ読めないとみなす
    return Number(LEGACY_RE.exec(lines[0])[1]);
  } catch { return null; }
}

function spend(file, step, actual) {
  if (!STEPS.includes(step)) throw new Error('step が不正です');
  const b = readBudget(file);
  const granted = b && Number.isInteger(b.grants[step]) ? b.grants[step] : 0;
  const used = actual === null ? granted : actual;   // 読めなければ割り当てを全部使ったとみなす(実際の値が割り当てより大きければ実際の値)
  if (b) { b.remaining = Math.max(0, b.remaining - used); b.used = (b.used || 0) + used; writeBudget(file, b); }
  return { used, granted, measured: actual !== null };
}

async function check(opts) {
  const limit = opts.limit || LIMIT;
  const u = await collectUsage({ ...opts, limit });
  const remaining = u.ok ? Math.max(0, limit - u.used) : 0;
  const b = { limit, remaining, used: 0, othersUsed: u.ok ? u.used : null, status: u.ok ? (u.unknown ? 'ok_with_unknown' : 'ok') : 'unknown', reason: u.reason, attempts: u.attempts, unknownAttempts: u.unknown, grants: {} };
  writeBudget(opts.budget, b);
  return b;
}

function parseArgs(argv) {
  const arg = (n, d = '') => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
  return { cmd: argv[0], budget: arg('--budget'), step: arg('--step'), cap: Number(arg('--cap', '0')), reserve: Number(arg('--reserve', '0')), limit: Number(arg('--limit', String(LIMIT))), workflow: arg('--workflow', 'refresh-playlist-meta.yml'), report: arg('--report'), stdout: arg('--stdout') };
}

module.exports = { LIMIT, WINDOW_MS, STEPS, parseAttemptLog, textFromZip, collectUsage, readBudget, grant, spend, check, actualFromReport, actualFromStdout, parseArgs };

if (require.main === module) {
  const a = parseArgs(process.argv.slice(2));
  (async () => {
    if (!a.budget) throw new Error('--budget がありません');
    if (a.cmd === 'check') {
      let b;
      try {
        b = await check({ budget: a.budget, limit: a.limit, workflow: a.workflow, repo: process.env.GITHUB_REPOSITORY, token: process.env.GITHUB_TOKEN, nowMs: Date.now(), currentRunId: process.env.GITHUB_RUN_ID, currentAttempt: process.env.GITHUB_RUN_ATTEMPT });
      } catch (e) {
        b = { limit: a.limit, remaining: 0, used: 0, othersUsed: null, status: 'unknown', reason: 'error', attempts: 0, unknownAttempts: 0, grants: {} };
        try { writeBudget(a.budget, b); } catch {}
      }
      const level = b.status === 'ok' ? 'notice' : 'warning';
      const why = b.status === 'unknown' ? `使用量を確かめられないため、今回は API を使いません(理由 ${b.reason})。期限切れのデータの削除は行います。` : (b.unknownAttempts ? `確かめられない実行 ${b.unknownAttempts} 件は上限いっぱいと数えました。` : '');
      console.log(`::${level} title=api budget::直前24時間の上限 ${b.limit} / ほかの実行の使用 ${b.othersUsed === null ? '不明' : b.othersUsed} / 今回使える残り ${b.remaining}(対象の実行 ${b.attempts} 件)。${why}`);
    } else if (a.cmd === 'grant') {
      const units = grant(a.budget, a.step, a.cap, a.reserve);
      console.error(`[api-budget] grant step=${a.step} units=${units}`);
      process.stdout.write(String(units));
    } else if (a.cmd === 'spend') {
      const actual = a.report ? actualFromReport(a.report) : a.stdout ? actualFromStdout(a.stdout) : null;
      const r = spend(a.budget, a.step, actual);
      console.log(`[api-usage] step=${a.step} used=${r.used}${r.measured ? '' : '(読み取れないため割り当てを全部使ったと数えます)'}`);
    } else throw new Error('サブコマンドは check / grant / spend');
  })().catch((e) => {
    // grant が失敗したら 0(API を使わない)。spend・check の失敗は警告だけ(次の実行は割り当てを全部使ったと数える)
    if (a.cmd === 'grant') { console.error(`[api-budget] grant step=${a.step} units=0`); process.stdout.write('0'); }
    console.log(`::warning title=api budget::${String(e.message).replace(/[\r\n]/g, ' ').slice(0, 80)}`);
  });
}
