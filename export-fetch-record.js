// 取得状態(Actions キャッシュ上の playlist-state-cache.json)から、公開してよい「取得日時の記録」data-fetched.js を作る(DISCOVER-187F-T)。
//   node export-fetch-record.js --state <状態ファイル> --data data-playlists.js --prev data-fetched.js --out data-fetched.js [--now ISO] [--check]
// - 記録に入るのはサイト内の再生リストid と日付だけ(API の値・YouTube の再生リストIDは入れない)。API・ネットワークは使わない。
// - 取得日時を延ばさない: 状態にある「最後に成功した日時」だけを使い、前回の記録より新しい本物の成功だけを反映する(max)。
//   失敗・試行・単なる実行では変わらない。成功の記録が無い項目は載せない(=不明のまま。現在日時で補完しない)。
// - o(動画数)は7日単位に切り下げる(毎日の書き換えを避ける。実際の取得より最大6日古く見える=安全側)。d(最近更新日・サムネイル)は日付どおり。
'use strict';
const fs = require('fs');
const vm = require('vm');
const FA = require('./fetch-age.js');

const DAY = FA.DAY;
const dateOf = (ms) => new Date(ms).toISOString().slice(0, 10);

/** ISO(UTC)を日付に切り下げる。weekBucket のときは 1970-01-01 起点の7日単位に切り下げる。不正・null は null。 */
function floorDate(iso, weekBucket) {
  const t = FA.parseUtc(iso);
  if (t === null) return null;
  let day = Math.floor(t / DAY);
  if (weekBucket) day = Math.floor(day / 7) * 7;
  return dateOf(day * DAY);
}
const later = (a, b) => (a && b ? (a >= b ? a : b) : a || b || null);

/** data-playlists.js の中身から [{ id, playlistId }] を読む(コードの実行は vm の中だけ)。 */
function readPlaylists(dataJs) {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(dataJs + '\nthis.__P = PLAYLISTS;', ctx, { timeout: 20000 });
  return ctx.__P.map((p) => ({ id: p.id, playlistId: p.playlistId }));
}
function readFetched(js) {
  if (!js) return { version: 1, updatedAt: '', graceStart: '', graceUntil: '', items: {} };
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(js + '\nthis.__F = FETCHED;', ctx, { timeout: 5000 });
  const f = JSON.parse(JSON.stringify(ctx.__F));
  if (!f || f.version !== 1 || typeof f.items !== 'object' || !f.items) throw new Error('data-fetched.js の形式が不正です');
  if (typeof f.graceStart !== 'string') f.graceStart = '';
  return f;
}

/** 純粋関数。state.playlists[playlistId] = { lastOverviewSuccessAt, lastDetailSuccessAt, ... } */
function buildRecord({ state, playlists, prev, nowIso }) {
  const sp = (state && state.playlists) || {};
  const prevItems = (prev && prev.items) || {};
  const items = {};
  let withO = 0, withD = 0, withT = 0, unknown = 0;
  const ids = playlists.map((p) => p.id).sort();
  const byId = new Map(playlists.map((p) => [p.id, p]));
  for (const id of ids) {
    const e = sp[byId.get(id).playlistId] || null;
    const p = prevItems[id] || {};
    const o = later(floorDate(e && e.lastOverviewSuccessAt, true), FA.parseUtc(p.o) !== null ? p.o : null);
    const d = later(floorDate(e && e.lastDetailSuccessAt, false), FA.parseUtc(p.d) !== null ? p.d : null);
    // t: 再生リストタイトルを YouTube から取得して登録タイトルと一致を確認できた日(7日単位に切り下げ)
    const t = later(floorDate(e && e.lastTitleConfirmedAt, true), FA.parseUtc(p.t) !== null ? p.t : null);
    if (!o && !d && !t) { unknown++; continue; }
    items[id] = {};
    if (o) { items[id].o = o; withO++; }
    if (d) { items[id].d = d; withD++; }
    if (t) { items[id].t = t; withT++; }
  }
  // graceStart: 取得日時が不明な項目の表示猶予の開始日。最初の実行で一度だけ記録し、以後は変えない(猶予を延ばさない)
  const graceStart = (prev && prev.graceStart && FA.parseUtc(prev.graceStart) !== null) ? prev.graceStart : nowIso.slice(0, 10);
  return { record: { version: 1, updatedAt: nowIso.slice(0, 10), graceStart, graceUntil: (prev && prev.graceUntil) || '', items }, stats: { registered: ids.length, withO, withD, withT, unknown } };
}

function renderRecord(r) {
  const lines = Object.keys(r.items).sort().map((id) => '    ' + JSON.stringify(id) + ': ' + JSON.stringify(r.items[id]) + ',');
  return [
    '/**',
    ' * YouTube API 由来の項目の「取得日時」の公開記録(自動生成。export-fetch-record.js。手編集しないこと)。',
    ' * API の値は含まない(サイト内 id と UTC の日付だけ)。o=概要の取得(動画数。7日単位に切り下げ) / d=明細の取得(最近更新日・サムネイル) / t=タイトルの取得確認(7日単位)。',
    ' * 記録の無い再生リストは取得日時不明として扱う(現在日時で補完しない)。不明な項目の表示猶予は graceStart(最初の記録の日)から21日までで、',
    ' * graceUntil で短くはできるが延ばせない(fetch-age.js の graceEndMs と UNKNOWN_HARD_LIMIT が上限)。',
    ' */',
    'const FETCHED = {',
    '  version: 1,',
    '  updatedAt: ' + JSON.stringify(r.updatedAt) + ',',
    '  graceStart: ' + JSON.stringify(r.graceStart || '') + ',',
    '  graceUntil: ' + JSON.stringify(r.graceUntil) + ',',
    '  items: {',
    ...lines,
    '  },',
    '};',
    '',
  ].join('\n');
}

function main(argv) {
  const arg = (n, d = null) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
  const statePath = arg('--state'), dataPath = arg('--data', 'data-playlists.js'), prevPath = arg('--prev', 'data-fetched.js'), outPath = arg('--out', 'data-fetched.js');
  const nowIso = arg('--now', new Date().toISOString().replace(/\.\d+Z$/, 'Z'));
  if (!statePath) throw new Error('--state を指定してください');
  if (FA.parseUtc(nowIso) === null) throw new Error('--now が不正です');
  let state = { playlists: {} };
  let stateOrigin = 'loaded';
  if (fs.existsSync(statePath)) {
    try { state = JSON.parse(fs.readFileSync(statePath, 'utf8')); if (!state || typeof state.playlists !== 'object') throw new Error('shape'); }
    catch { state = { playlists: {} }; stateOrigin = 'corrupt'; }
  } else stateOrigin = 'missing';
  const playlists = readPlaylists(fs.readFileSync(dataPath, 'utf8'));
  const prev = fs.existsSync(prevPath) ? readFetched(fs.readFileSync(prevPath, 'utf8')) : readFetched(null);
  const { record, stats } = buildRecord({ state, playlists, prev, nowIso });
  const text = renderRecord(record);
  const old = fs.existsSync(outPath) ? fs.readFileSync(outPath, 'utf8').replace(/\r\n/g, '\n') : '';
  // 状態が無い・壊れていても、前回の記録は消えない(max で残る)。記録が変わらなければ書き換えない。
  const changed = old !== text;
  if (!argv.includes('--check') && changed) fs.writeFileSync(outPath, text);
  console.log(`取得日時の記録: 状態=${stateOrigin} 登録${stats.registered}件 | 動画数の取得日時あり${stats.withO} 明細の取得日時あり${stats.withD} タイトルの確認あり${stats.withT} 不明${stats.unknown} | ${changed ? '更新' : '変更なし'}`);
  if (stats.unknown > 0) console.log(`::warning title=fetch record::取得日時が不明の再生リストが ${stats.unknown} 件あります(現在日時で補完していません。次の取得の成功で記録されます)。`);
  if (stateOrigin !== 'loaded') console.log(`::warning title=fetch record::取得状態が ${stateOrigin} のため、記録は前回の内容のままです(延長していません)。`);
  if (argv.includes('--check') && changed) process.exit(1);
}

module.exports = { floorDate, readPlaylists, readFetched, buildRecord, renderRecord };
if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (e) { console.error('::error title=fetch record::' + e.message); process.exit(1); }
}
