// 単発・専用再生リストなし実況(data-standalone.js)の動画タイトル・公開日を YouTube API(videos.list。50本まとめて1 unit)で取り直し、
// 取得に成功した日だけを data-fetched-s.js に記録する(DISCOVER-187F-T-1)。
//   node refresh-standalone-meta.js --data data-standalone.js --record data-fetched-s.js [--max-units 100] [--period-days 21]
//        [--api-base https://www.googleapis.com/youtube/v3] [--now ISO] [--dry-run]
// - API キーは環境変数 YOUTUBE_API_KEY から読み、表示しない(エラー文からも取り除く)。--dry-run は API を使わず、対象の件数だけを表示する。
// - 対象: 取得日時の記録が無い(不明)動画 → 古い順。記録から21日以上たった動画。1回の上限は --max-units(1 unit = 50本)。
// - 更新するのは videos[].title と videos[].publishedDate だけ(公開日は日本時間の日付)。実況全体の title・登録関係・URL・件数は変えない。
//   返ってこなかった動画(非公開・削除など)は書き換えず、取得日時も進めない(期限が延びない)。
// - 書き換えの後、動画数・URL・登録項目が変わっていないことを確認し、確認できなければ何も書かない。
'use strict';
const fs = require('fs');
const vm = require('vm');
const FA = require('./fetch-age.js');

const VIDEO_LINE = /^(\s*)\{ title: "((?:[^"\\]|\\.)*)", url: "(https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11}))"(?:, publishedDate: "(\d{4}-\d{2}-\d{2})")? \}(,?)[ \t]*$/;

const jsString = (s) => JSON.stringify(s).split(String.fromCharCode(0x2028)).join('\\u2028').split(String.fromCharCode(0x2029)).join('\\u2029');
/** 公開日時(UTC の ISO)→ 日本時間の日付 YYYY-MM-DD。読めなければ null。 */
function jstDate(publishedAt) {
  const t = Date.parse(publishedAt);
  if (isNaN(t)) return null;
  return new Date(t + 9 * 3600 * 1000).toISOString().slice(0, 10);
}
const ymd = (iso) => iso.slice(0, 10);

function loadStandalone(js) {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(js + '\nthis.__S = STANDALONE_PLAYS;', ctx, { timeout: 20000 });
  return JSON.parse(JSON.stringify(ctx.__S));
}
function readRecord(js) {
  if (!js) return { version: 1, updatedAt: '', graceStart: '', graceUntil: '', items: {} };
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(js + '\nthis.__F = FETCHED_S;', ctx, { timeout: 5000 });
  const f = JSON.parse(JSON.stringify(ctx.__F));
  if (!f || f.version !== 1 || !f.items || typeof f.items !== 'object') throw new Error('data-fetched-s.js の形式が不正です');
  if (typeof f.graceStart !== 'string') f.graceStart = '';
  return f;
}
function renderRecord(r) {
  const lines = Object.keys(r.items).sort().map((id) => '    ' + JSON.stringify(id) + ': ' + JSON.stringify(r.items[id]) + ',');
  return [
    '/**',
    ' * 単発・専用再生リストなし実況の動画について、YouTube API で取得に成功した日の公開記録(自動生成。refresh-standalone-meta.js。手編集しないこと)。',
    ' * API の値(タイトル・公開日)は含まない(動画ID と UTC の日付だけ)。記録の無い動画は取得日時不明で、現在日時で補完しない。',
    ' * 不明な動画の表示猶予は graceStart(最初の記録の日)から21日まで。graceUntil で短くはできるが延ばせない(fetch-age.js の上限)。',
    ' */',
    'const FETCHED_S = {',
    '  version: 1,',
    '  updatedAt: ' + JSON.stringify(r.updatedAt) + ',',
    '  graceStart: ' + JSON.stringify(r.graceStart || '') + ',',
    '  graceUntil: ' + JSON.stringify(r.graceUntil || '') + ',',
    '  items: {',
    ...lines,
    '  },',
    '};',
    '',
  ].join('\n');
}

/** データ中の動画行を読む。 */
function listVideos(text) {
  const out = [];
  text.replace(/\r\n/g, '\n').split('\n').forEach((line) => { const m = VIDEO_LINE.exec(line); if (m) out.push({ id: m[4], title: m[2], date: m[5] }); });
  return out;
}

/** 取得する動画IDの順番: 記録なし(不明)→ 古い順。期限(periodDays)に達していないものは対象外。 */
function planIds(ids, items, nowMs, periodDays) {
  const due = [];
  for (const id of [...new Set(ids)]) {
    const st = items[id];
    const t = st ? FA.parseUtc(st) : null;
    if (t === null) due.push({ id, t: -Infinity });
    else if (nowMs - t >= periodDays * FA.DAY) due.push({ id, t });
  }
  due.sort((a, b) => (a.t === b.t ? (a.id < b.id ? -1 : 1) : a.t - b.t));
  return due.map((d) => d.id);
}

/** 純粋関数: 取得結果(returned: id → { title, publishedAt })をデータの文字列に反映する。 */
function applyReturned(text, returned) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const stats = { checked: 0, titleChanged: 0, dateChanged: 0 };
  const out = text.replace(/\r\n/g, '\n').split('\n').map((line) => {
    const m = VIDEO_LINE.exec(line);
    if (!m) return line;
    const r = returned[m[4]];
    if (!r) return line;
    stats.checked++;
    const jd = jstDate(r.publishedAt);
    const title = typeof r.title === 'string' && r.title.trim() ? r.title : null;
    if (title === null || jd === null) return line;      // 読めない応答では書き換えない(取得成功にも数えない。呼び出し側で除く)
    const oldTitle = JSON.parse('"' + m[2] + '"');
    if (oldTitle !== title) stats.titleChanged++;
    if (m[5] !== jd) stats.dateChanged++;   // 公開日が無い行(期限切れで外されたもの)は、取得できれば戻す
    return m[1] + '{ title: ' + jsString(title) + ', url: "' + m[3] + '", publishedDate: "' + jd + '" }' + m[6];
  }).join('\n');
  return { text: eol === '\r\n' ? out.replace(/\n/g, '\r\n') : out, stats };
}

/** 書き換え後の確認: 実況の件数・動画の件数・URL・実況全体の登録項目が変わっていないこと。 */
function verifyStandalone(before, after) {
  const a = loadStandalone(before), b = loadStandalone(after);
  if (a.length !== b.length) throw new Error('実況の件数が変わるため書き換えません');
  a.forEach((e, i) => {
    const f = b[i];
    const strip = (x) => { const c = JSON.parse(JSON.stringify(x)); (c.videos || []).forEach((v) => { delete v.title; delete v.publishedDate; }); return c; };
    if (JSON.stringify(strip(e)) !== JSON.stringify(strip(f))) throw new Error('登録項目が変わるため書き換えません: ' + e.id);
    if ((e.videos || []).length !== (f.videos || []).length) throw new Error('動画の件数が変わるため書き換えません: ' + e.id);
  });
}

// 使用量(QUALITY-24B-9B-2): 再試行も含め、実際に送るたびに1 unit と数える(budget.used)。送る前に上限を確かめ、
// 上限に達していれば送らずに { budget: true } を返す(呼び出し側は残りを翌日へ回す)。
async function fetchBatch(base, key, ids, opts) {
  const url = `${base}/videos?part=snippet&maxResults=50&id=${ids.join(',')}&key=${encodeURIComponent(key)}`;
  const budget = opts.budget || { used: 0, max: Infinity };
  let last = null;
  for (let attempt = 0; attempt <= opts.retries; attempt++) {
    if (budget.used >= budget.max) return last ? Object.assign({}, last, { budget: true }) : { ok: false, status: 0, budget: true };
    budget.used++;
    try {
      const res = await fetch(url);
      if (res.status === 403 || res.status === 429) { const body = await res.text().catch(() => ''); const quota = /quota/i.test(body) || res.status === 429; return { ok: false, quota, status: res.status }; }
      if (res.status >= 500) { last = { ok: false, status: res.status }; }
      else if (!res.ok) return { ok: false, status: res.status };
      else {
        const j = await res.json();
        if (!j || !Array.isArray(j.items)) return { ok: false, status: res.status, invalid: true };
        return { ok: true, items: j.items };
      }
    } catch (e) { last = { ok: false, status: 0 }; }
    if (opts.backoffMs) await new Promise((r) => setTimeout(r, opts.backoffMs * (attempt + 1)));
  }
  return last || { ok: false, status: 0 };
}

async function run(opts) {
  const nowIso = opts.now;
  const nowMs = FA.parseUtc(nowIso);
  if (nowMs === null) throw new Error('--now が不正です');
  const before = fs.readFileSync(opts.data, 'utf8');
  const record = fs.existsSync(opts.record) ? readRecord(fs.readFileSync(opts.record, 'utf8')) : readRecord(null);
  const videos = listVideos(before);
  const currentIds = new Set(videos.map((v) => v.id));
  const plan = planIds(videos.map((v) => v.id), record.items, nowMs, opts.periodDays);
  const maxIds = Math.max(0, opts.maxUnits) * 50;
  const targets = plan.slice(0, maxIds);
  const unknown = videos.filter((v) => !record.items[v.id]).length;
  const summary = { videos: videos.length, unknown, due: plan.length, targeted: targets.length, units: 0, ok: 0, missing: 0, failedBatches: 0, carriedOver: 0, titleChanged: 0, dateChanged: 0, quota: false };
  if (opts.dryRun || targets.length === 0) return { summary, wrote: false, record };
  const key = process.env.YOUTUBE_API_KEY || '';
  if (!key) throw new Error('YOUTUBE_API_KEY が設定されていません');
  const returned = {};
  const budget = { used: 0, max: Math.max(0, opts.maxUnits) };
  for (let i = 0; i < targets.length; i += 50) {
    const batch = targets.slice(i, i + 50);
    const r = await fetchBatch(opts.apiBase, key, batch, { retries: opts.retries, backoffMs: opts.backoffMs, budget });
    summary.units = budget.used;
    // 上限に達して送れなかった(再試行を含む)束と、それ以降の対象は翌日へ回す(取得日時は進めない)
    if (r.budget) { summary.carriedOver = targets.length - i; break; }
    if (!r.ok) { summary.failedBatches++; if (r.quota) { summary.quota = true; break; } continue; }
    for (const it of r.items) {
      if (it && typeof it.id === 'string' && it.snippet && typeof it.snippet.title === 'string' && it.snippet.title.trim() && jstDate(it.snippet.publishedAt) !== null && batch.includes(it.id)) {
        returned[it.id] = { title: it.snippet.title, publishedAt: it.snippet.publishedAt };
      }
    }
    summary.missing += batch.filter((id) => !returned[id]).length;
  }
  const okIds = Object.keys(returned);
  summary.ok = okIds.length;
  if (okIds.length === 0) return { summary, wrote: false, record };
  const applied = applyReturned(before, returned);
  summary.titleChanged = applied.stats.titleChanged;
  summary.dateChanged = applied.stats.dateChanged;
  verifyStandalone(before, applied.text);
  // 取得に成功した動画だけ、取得日を記録する(返らなかった動画・失敗した束は日付を進めない)。登録から外れた動画の記録は捨てる。
  const items = {};
  for (const id of currentIds) if (record.items[id]) items[id] = record.items[id];
  for (const id of okIds) items[id] = ymd(nowIso) > (items[id] || '') ? ymd(nowIso) : items[id];
  const nextRecord = { version: 1, updatedAt: ymd(nowIso), graceStart: record.graceStart && FA.parseUtc(record.graceStart) !== null ? record.graceStart : ymd(nowIso), graceUntil: record.graceUntil || '', items };
  if (applied.text !== before) { const tmp = opts.data + '.tmp'; fs.writeFileSync(tmp, applied.text); fs.renameSync(tmp, opts.data); }
  fs.writeFileSync(opts.record, renderRecord(nextRecord));
  return { summary, wrote: true, record: nextRecord };
}

function parseArgs(argv) {
  const arg = (n, d = null) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
  return {
    data: arg('--data', 'data-standalone.js'), record: arg('--record', 'data-fetched-s.js'),
    apiBase: (arg('--api-base', 'https://www.googleapis.com/youtube/v3') || '').replace(/\/+$/, ''),
    maxUnits: Number(arg('--max-units', '100')), periodDays: Number(arg('--period-days', '21')),
    now: arg('--now', new Date().toISOString().replace(/\.\d+Z$/, 'Z')), dryRun: argv.includes('--dry-run'),
    retries: Number(arg('--retries', '2')), backoffMs: Number(arg('--backoff-ms', '1500')),
  };
}

module.exports = { VIDEO_LINE, jstDate, listVideos, planIds, applyReturned, verifyStandalone, readRecord, renderRecord, run, parseArgs };

if (require.main === module) {
  (async () => {
    const opts = parseArgs(process.argv.slice(2));
    try {
      const r = await run(opts);
      const s = r.summary;
      console.log(`単発実況の動画: ${s.videos}本 | 取得日時が不明 ${s.unknown} / 期限(${opts.periodDays}日)に達した ${s.due} / 今回の対象 ${s.targeted} | API ${s.units} unit | 取得できた ${s.ok} 返らなかった ${s.missing} 失敗した束 ${s.failedBatches} 翌日へ回した ${s.carriedOver} | タイトル更新 ${s.titleChanged} 公開日更新 ${s.dateChanged} | ${r.wrote ? '記録を更新' : (opts.dryRun ? '確認のみ' : '変更なし')}`);
      if (s.quota) { console.log('::error title=standalone refresh::API の利用枠(クォータ)の上限のため途中で止めました。取得できた分だけを記録しています。'); process.exit(2); }
      if (s.failedBatches > 0) console.log(`::warning title=standalone refresh::取得に失敗した束が ${s.failedBatches} 件あります(取得日時は進めていません。次回に再試行します)。`);
      if (s.missing > 0) console.log(`::warning title=standalone refresh::応答に無かった動画が ${s.missing} 本あります(非公開・削除の可能性。取得日時は進めていません)。`);
    } catch (e) {
      const key = process.env.YOUTUBE_API_KEY;
      let msg = String(e && e.message || e);
      if (key) msg = msg.split(key).join('***');
      console.error('::error title=standalone refresh::' + msg + '(データは変更していません)');
      process.exit(1);
    }
  })();
}
