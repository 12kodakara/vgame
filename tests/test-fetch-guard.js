/**
 * 取得日時の記録・期限切れ項目の削除・表示の期限ガード・ワークフロー配線のテスト(DISCOVER-187F-T)。
 * 実 API・ネットワークは使わない。一時フォルダとモックのデータだけを使い、実データ(data-playlists.js・data-fetched.js)は変更しない。
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const cp = require('child_process');
const A = require('../fetch-age.js');
const S = require('../update-playlist-state.js');
const E = require('../export-fetch-record.js');
const P = require('../purge-expired-api-data.js');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) pass++; else { fail++; console.log('  [FAIL] ' + name + (detail ? '\n         ' + detail : '')); } }
const DAY = 86400000;
// 取得日時の記録(data-fetched.js の FETCHED)が満たすべき整合性。問題の説明を配列で返す(問題が無ければ空)。
// 記録の無い再生リスト(新規登録の直後など)は正当な状態なので問題にしない。更新日(updatedAt)が空なら、初期状態の空の記録のみ許す。
function validateFetched(rec, playlistIds) {
  const errs = [];
  const dateOk = (v) => { if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false; const ms = Date.parse(v + 'T00:00:00Z'); return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === v; };
  const ids = new Set(playlistIds);
  const hasItems = Object.keys(rec.items).length > 0;
  if (rec.updatedAt !== '' && !dateOk(rec.updatedAt)) errs.push('更新日の形式が不正: ' + rec.updatedAt);
  if (rec.updatedAt === '' && hasItems) errs.push('記録があるのに更新日が空です');
  for (const [id, it] of Object.entries(rec.items)) {
    if (!ids.has(id)) errs.push('対応する再生リストが存在しない: ' + id);
    for (const f of ['o', 'd', 't']) {
      if (!(f in it)) continue;
      if (!dateOk(it[f])) errs.push('日付の形式が不正: ' + id + '.' + f + '=' + JSON.stringify(it[f]));
      else if (dateOk(rec.updatedAt) && it[f] > rec.updatedAt) errs.push('更新日より未来の取得日: ' + id + '.' + f + '=' + it[f]);
    }
  }
  if (rec.graceStart !== '') {
    if (!dateOk(rec.graceStart)) errs.push('猶予の開始日の形式が不正: ' + rec.graceStart);
    else if (dateOk(rec.updatedAt) && rec.graceStart > rec.updatedAt) errs.push('猶予の開始日が更新日より未来: ' + rec.graceStart);
  }
  if (rec.graceUntil !== '') {
    if (!dateOk(rec.graceUntil)) errs.push('猶予の期限の形式が不正: ' + rec.graceUntil);
    else if (dateOk(rec.graceStart) && Date.parse(rec.graceUntil + 'T00:00:00Z') > Date.parse(rec.graceStart + 'T00:00:00Z') + 21 * DAY) errs.push('猶予の期限が上限(開始から21日)を超えている: ' + rec.graceUntil);
  }
  return errs;
}
const NOW = Date.parse('2026-12-13T05:00:00Z');
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const ago = (d) => iso(NOW - d * DAY);

// モックの登録データ(data-playlists.js と同じ書式。`},  {` で続く行も含む)
const mockData = `const PLAYLISTS = [
  {
    id: "a",
    title: "独自タイトルA",
    streamer: "S1",
    game: "G1",
    genre: "rpg",
    playlistId: "PLaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    thumbnailUrl: "https://i.ytimg.com/vi/aaa/mqdefault.jpg",
    videoCount: 10,
    addedDate: "2026-09-01",
    updatedDate: "2026-11-01",
  },
  {
    id: "b",
    title: "独自タイトルB",
    streamer: "S1",
    game: "G2",
    genre: "fps",
    playlistId: "PLbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    thumbnailUrl: "https://i.ytimg.com/vi/bbb/mqdefault.jpg",
    videoCount: 20,
    addedDate: "2026-09-02",
    updatedDate: "2026-11-02",
  },  {
    id: "c",
    title: "独自タイトルC",
    streamer: "S2",
    game: "G1",
    genre: "rpg",
    playlistId: "PLcccccccccccccccccccccccccccccccccc",
    thumbnailUrl: "https://i.ytimg.com/vi/ccc/mqdefault.jpg",
    videoCount: 30,
    addedDate: "2026-09-03",
    updatedDate: "2026-11-03",
  },
  {
    id: "d",
    title: "独自タイトルD(取得日時なし)",
    streamer: "S2",
    game: "G3",
    genre: "other",
    playlistId: "PLdddddddddddddddddddddddddddddddddd",
    thumbnailUrl: "https://i.ytimg.com/vi/ddd/mqdefault.jpg",
    videoCount: 40,
    addedDate: "2026-09-04",
    updatedDate: "2026-11-04",
  },
];
`;
const pl = E.readPlaylists(mockData);
check('0. モックの登録データを4件(`},  {` の行を含む)読める', pl.length === 4 && pl.map((p) => p.id).join() === 'a,b,c,d');

// ---- 1. 取得日時の記録(export-fetch-record.js): 延長しない・不明を補完しない ----
const stateOf = (o) => ({ playlists: Object.fromEntries(Object.entries(o).map(([id, v]) => [pl.find((p) => p.id === id).playlistId, v])) });
let r1 = E.buildRecord({ state: stateOf({ a: { lastOverviewSuccessAt: ago(1), lastDetailSuccessAt: ago(3) }, b: { lastOverviewSuccessAt: ago(2), lastDetailSuccessAt: null }, c: {} }), playlists: pl, prev: null, nowIso: iso(NOW) });
check('1a. 取得に成功した日だけが入り、成功の記録が無い項目(c・d)は載らない(不明のまま・現在日時で補完しない)', Object.keys(r1.record.items).join() === 'a,b' && r1.stats.unknown === 2 && r1.stats.registered === 4);
check('1b. d(明細)は日付どおり、o(概要)は7日単位に切り下げ(取得より古い側=安全側)', r1.record.items.a.d === ago(3).slice(0, 10) && A.parseUtc(r1.record.items.a.o) <= A.parseUtc(ago(1)) && A.parseUtc(r1.record.items.a.o) > NOW - 9 * DAY && !('d' in r1.record.items.b));
check('1c. 記録に再生リストID(YouTube のID)・API の値(動画数・タイトル)が入らない', !/PL[a-z]{20,}|videoCount|thumbnail|title/.test(E.renderRecord(r1.record)));
// 失敗が続いて状態が古いままでも、記録は延びない。状態が新しくなったときだけ進む
const prev = r1.record;
const r2 = E.buildRecord({ state: stateOf({ a: { lastOverviewSuccessAt: ago(30), lastDetailSuccessAt: ago(40) } }), playlists: pl, prev, nowIso: iso(NOW) });
check('1d. 状態が古い(失敗が続いた・状態が失われた)場合も、前回の記録より古くならず、新しくもならない(max。延長しない)', JSON.stringify(r2.record.items.a) === JSON.stringify(prev.items.a));
check('1e. 状態が消えた(空)でも前回の記録は残る', JSON.stringify(E.buildRecord({ state: { playlists: {} }, playlists: pl, prev, nowIso: iso(NOW) }).record.items) === JSON.stringify(prev.items));
const r3 = E.buildRecord({ state: stateOf({ a: { lastOverviewSuccessAt: iso(NOW), lastDetailSuccessAt: iso(NOW) } }), playlists: pl, prev, nowIso: iso(NOW) });
check('1f. 取得に成功すれば記録が新しくなる', r3.record.items.a.d === iso(NOW).slice(0, 10) && r3.record.items.a.d > prev.items.a.d);
check('1g. 登録から外れた再生リスト・不正な日付の記録は引き継がない', (() => { const x = E.buildRecord({ state: { playlists: {} }, playlists: pl.slice(0, 1), prev: { items: { a: { d: '2026-12-01' }, zzz: { d: '2026-12-01' }, b: { d: 'bad' } } }, nowIso: iso(NOW) }); return Object.keys(x.record.items).join() === 'a'; })());
check('1h. graceUntil は前回の値を保つ(運営者の設定を上書きしない)', E.buildRecord({ state: { playlists: {} }, playlists: pl, prev: { items: {}, graceUntil: '2027-01-15' }, nowIso: iso(NOW) }).record.graceUntil === '2027-01-15');
// 実ファイルとして書き出して読み戻せる
const rendered = E.renderRecord(r1.record);
const back = E.readFetched(rendered);
check('1i. 書き出した data-fetched.js を読み戻せ、内容が一致する(キーは id 順で決定的)', JSON.stringify(back.items) === JSON.stringify(r1.record.items) && rendered === E.renderRecord(back));

// ---- 2. 期限切れ(29日以上)の削除(purge-expired-api-data.js) ----
const rec2 = { items: { a: { o: ago(1), d: ago(40) }, b: { o: ago(40), d: ago(2) }, c: { o: ago(10), d: ago(28.5) } } };   // d: 取得日時なし
const pr = P.purgeText(mockData, rec2, NOW);
check('2a. 29日以上の項目だけ削除: a は更新日・サムネイル、b は動画数。c(28.5日=非表示だが保存は29日未満)と d(記録なし)は削除しない', pr.removed.updatedDate === 1 && pr.removed.thumbnailUrl === 1 && pr.removed.videoCount === 1 && pr.entries === 4);
const after = E.readPlaylists === undefined ? null : P.loadPlaylists(pr.text);
const byId = Object.fromEntries(after.map((p) => [p.id, p]));
check('2b. 削除後の内容: a は videoCount だけ残り、b は updatedDate・thumbnailUrl が残り、c・d は変わらない', byId.a.videoCount === 10 && !('updatedDate' in byId.a) && !('thumbnailUrl' in byId.a) && !('videoCount' in byId.b) && byId.b.updatedDate === '2026-11-02' && byId.c.videoCount === 30 && byId.c.updatedDate && byId.d.videoCount === 40);
const orig = P.loadPlaylists(mockData);
check('2c. 運営者の登録項目(id・title・streamer・game・genre・playlistId・addedDate)は1件も変わらない', after.length === 4 && after.every((p, i) => ['id', 'title', 'streamer', 'game', 'genre', 'playlistId', 'addedDate'].every((k) => p[k] === orig[i][k])));
let vthrew = false; try { P.verify(mockData, pr.text); } catch { vthrew = true; }
check('2d. 書き換え後の安全確認(件数・登録項目の一致)を通る', !vthrew);
let bad = false; try { P.verify(mockData, pr.text.replace('title: "独自タイトルA"', 'title: "改ざん"')); } catch { bad = true; }
let bad2 = false; try { P.verify(mockData, pr.text.replace(/  \{\n    id: "c"[\s\S]*?\n  \},\n/, '')); } catch { bad2 = true; }
check('2e. 登録項目の変更・件数の変化を検出したら書き換えを拒否する(安全側)', bad && bad2);
const none = P.purgeText(mockData, { items: {} }, NOW);
check('2f. 取得日時の記録が空(全件不明)なら何も削除しない(不明を期限切れ扱いにしない)', none.text === mockData && none.removed.videoCount + none.removed.updatedDate + none.removed.thumbnailUrl === 0);
check('2g. 未来の日付(不正)も削除の根拠にしない', P.purgeText(mockData, { items: { a: { o: '2030-01-01', d: 'bad' } } }, NOW).text === mockData);
check('2h. CRLF の改行も保つ', P.purgeText(mockData.replace(/\n/g, '\r\n'), rec2, NOW).text.includes('\r\n') && !/[^\r]\n/.test(P.purgeText(mockData.replace(/\n/g, '\r\n'), rec2, NOW).text));
// CLI: 既定は確認だけ・--apply で書き換え・壊れたときは変更しない
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fg-'));
try {
  const dp = path.join(tmp, 'data-playlists.js'), rp = path.join(tmp, 'data-fetched.js');
  fs.writeFileSync(dp, mockData);
  fs.writeFileSync(rp, E.renderRecord({ version: 1, updatedAt: '2026-12-13', graceUntil: '', items: rec2.items }));
  const run = (args) => cp.spawnSync(process.execPath, [path.join(ROOT, 'purge-expired-api-data.js'), '--data', dp, '--record', rp, '--now', iso(NOW), ...args], { encoding: 'utf8' });
  let o = run([]);
  check('2i. 既定は確認だけ(ファイルは変わらない)で、警告を出す', o.status === 0 && fs.readFileSync(dp, 'utf8') === mockData && /::warning/.test(o.stdout));
  o = run(['--apply']);
  const written = fs.readFileSync(dp, 'utf8');
  check('2j. --apply で書き換わり、再実行しても同じ(冪等)', o.status === 0 && written !== mockData && run(['--apply']).stdout.includes('動画数0 最近更新日0 サムネイル0') && fs.readFileSync(dp, 'utf8') === written && !fs.existsSync(dp + '.tmp'));
  fs.writeFileSync(dp, mockData.replace('const PLAYLISTS', 'const BROKEN'));
  o = run(['--apply']);
  check('2k. 登録データが読めない(削除処理の失敗)ときは、エラーを出してデータを変更しない', o.status !== 0 && /::error/.test(o.stderr) && fs.readFileSync(dp, 'utf8') === mockData.replace('const PLAYLISTS', 'const BROKEN'));
  // export の CLI(状態なし・壊れた状態でも前回の記録を残し、警告する)
  fs.writeFileSync(dp, mockData);
  const sp = path.join(tmp, 'state.json');
  const ex = () => cp.spawnSync(process.execPath, [path.join(ROOT, 'export-fetch-record.js'), '--state', sp, '--data', dp, '--prev', rp, '--out', rp, '--now', iso(NOW)], { encoding: 'utf8' });
  const itemsBefore = JSON.stringify(E.readFetched(fs.readFileSync(rp, 'utf8')).items);
  let x = ex();
  const afterFirst = fs.readFileSync(rp, 'utf8');
  check('2l. 取得状態が無い場合: 前回の記録(items)を変えず、警告を出す(延長しない)。猶予の開始日(graceStart)だけが最初に一度記録される', x.status === 0 && JSON.stringify(E.readFetched(afterFirst).items) === itemsBefore && E.readFetched(afterFirst).graceStart === '2026-12-13' && /取得状態が missing/.test(x.stdout));
  fs.writeFileSync(sp, '{broken');
  x = ex();
  check('2m. 取得状態が壊れている場合も同様で、2回目以降は記録が変わらない(graceStart は変わらない)', x.status === 0 && fs.readFileSync(rp, 'utf8') === afterFirst && /取得状態が corrupt/.test(x.stdout));
  // 猶予の開始日は後の実行で動かない(延長できない)
  const later = cp.spawnSync(process.execPath, [path.join(ROOT, 'export-fetch-record.js'), '--state', sp, '--data', dp, '--prev', rp, '--out', rp, '--now', iso(NOW + 30 * DAY)], { encoding: 'utf8' });
  check('2n. 後日の実行でも graceStart は動かない', later.status === 0 && E.readFetched(fs.readFileSync(rp, 'utf8')).graceStart === '2026-12-13');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

// ---- 3. 表示の期限ガード(common.js): データ全体を使うページと、生成データを使うページ ----
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === 'length' ? 0 : stub()), apply: () => stub() });
const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
function loadCommon(extra) {
  const ctx = { console, localStorage: storage, window: { __LIST_DATA_GENERATOR__: true, addEventListener() {}, localStorage: storage, location: { href: '' } }, document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => stub(), body: null, head: stub() } };
  vm.createContext(ctx);
  for (const f of ['data-core.js']) vm.runInContext(read(f), ctx, { filename: f });
  vm.runInContext(mockData, ctx);
  for (const code of extra) vm.runInContext(code, ctx);
  vm.runInContext(read('common.js'), ctx, { filename: 'common.js' });
  return ctx;
}
const fetchedJs = (items, grace) => 'const FETCHED = ' + JSON.stringify({ version: 1, updatedAt: '', graceUntil: grace || '', items }) + ';';
const guardJs = read('fetch-age.js');
const withNow = (ctx, ms, expr) => { ctx.__t = ms; return JSON.parse(JSON.stringify(vm.runInContext('(function () { const _n = Date.now; Date.now = () => __t; try { return ' + expr + '; } finally { Date.now = _n; } })()', ctx))); };
{
  const items = { a: { o: ago(1), d: ago(30) }, b: { o: ago(2), d: ago(3) }, c: { o: ago(5), d: ago(26) } };
  const ctx = loadCommon([guardJs, fetchedJs(items)]);
  const all = withNow(ctx, NOW, 'getAllPlaylists()');
  const m = Object.fromEntries(all.map((p) => [p.id, p]));
  check('3a. getAllPlaylists: 28日以上(a の d=30日)は更新日・サムネイルが外れ、動画数と運営者の項目は残る。26日(c)は表示、記録なし(d)は猶予なしなら表示', !('updatedDate' in m.a) && !('thumbnailUrl' in m.a) && m.a.videoCount === 10 && m.a.title === '独自タイトルA' && m.c.updatedDate && m.c.thumbnailUrl && m.b.videoCount === 20 && m.d.videoCount === 40 && m.d.thumbnailUrl);
  const later = withNow(ctx, NOW + 10 * DAY, 'getAllPlaylists()');
  check('3b. 同じ配列からは結果を使い回すが、元の PLAYLISTS は書き換えない', vm.runInContext('PLAYLISTS[0].thumbnailUrl', ctx).includes('aaa') && later.length === 4);
}
{
  // 猶予(graceUntil)を過ぎたら、取得日時が不明の項目の API 由来の項目も外れる(独自の項目は残る)
  const ctx = loadCommon([guardJs, fetchedJs({ a: { o: ago(1), d: ago(1) } }, '2026-12-13')]);
  const m = Object.fromEntries(withNow(ctx, NOW, 'getAllPlaylists()').map((p) => [p.id, p]));
  check('3c. graceUntil 経過後: 記録の無い項目(b・c・d)の動画数・更新日・サムネイルが外れ、タイトルなど運営者の項目は残る。記録のある a は残る', !('videoCount' in m.d) && !('thumbnailUrl' in m.b) && m.d.title === 'G3 実況' && m.d.game === 'G3' && m.a.videoCount === 10 && m.a.thumbnailUrl);
}
{
  const ctx = loadCommon([]);   // 規則・記録が読み込まれていない(通常のテスト・古いページ)
  check('3d. 規則・記録が無い環境(読み込み前)では従来どおり変更しない=元の配列をそのまま返す', vm.runInContext('getAllPlaylists() === PLAYLISTS', ctx));
  const ctx2 = loadCommon([]);
  vm.runInContext('_fetchGuardLoadFailed = true;', ctx2);
  const m = withNow(ctx2, NOW, 'getAllPlaylists()');
  check('3e. 期限ガードの読み込みに失敗したとき(安全側): API 由来の項目をすべて外し、運営者の登録項目は残す', m.every((p) => !('videoCount' in p) && !('updatedDate' in p) && !('thumbnailUrl' in p) && p.title && p.playlistId && p.game));
}
{
  const ctx = loadCommon([]);
  const recs = [{ id: 1, videoCount: 5, updatedDate: '2026-12-01', thumbnailUrl: 'u', title: 't' }];
  const strip = (marker, ms) => withNow(ctx, ms, 'stripExpiredApiFields(' + JSON.stringify(recs) + ', ' + JSON.stringify(marker) + ', ' + ms + ')');
  check('3f. 生成データの表示期限(安全網): 期限前は変えない・期限の種類ごとに外す(d=更新日とサムネイル、o=動画数)・記録なし(null)は変えない', JSON.stringify(strip({ o: iso(NOW + DAY), d: iso(NOW + DAY) }, NOW)) === JSON.stringify(recs)
    && (() => { const r = strip({ o: iso(NOW + DAY), d: iso(NOW - 1000) }, NOW)[0]; return r.videoCount === 5 && !('updatedDate' in r) && !('thumbnailUrl' in r) && r.title === 't'; })()
    && (() => { const r = strip({ o: iso(NOW - 1000), d: iso(NOW + DAY) }, NOW)[0]; return !('videoCount' in r) && r.updatedDate && r.thumbnailUrl; })()
    && JSON.stringify(strip(null, NOW)) === JSON.stringify(recs) && JSON.stringify(strip({ o: null, d: null }, NOW)) === JSON.stringify(recs));
  // 詳細データ(shard)の登録時にも期限を適用する
  const marker = { o: '2020-01-01T00:00:00Z', d: '2020-01-01T00:00:00Z' };   // 実時刻(Date.now)より十分に過去
  ctx.__shardKey = 'games:0';
  vm.runInContext('registerDetailShard("games", 0, DETAIL_DATA_VERSION, { G: { playlists: [{ id: "x", videoCount: 3, updatedDate: "2026-12-01", thumbnailUrl: "u", title: "t" }], related: [] } }, ' + JSON.stringify(marker) + ');', ctx);
  const sh = JSON.parse(JSON.stringify(vm.runInContext('_detailShardEntries["games:0"]', ctx)));
  check('3g. 詳細データ(shard)も、生成時に入れた期限を過ぎていれば API 由来の項目を外して登録する(関連ゲームなどの他の項目は残る)', sh.G.playlists[0].title === 't' && !('videoCount' in sh.G.playlists[0]) && !('thumbnailUrl' in sh.G.playlists[0]) && Array.isArray(sh.G.related));
  // 基準時刻はテストの固定値(NOW)に統一する。実際の現在時刻(Date.now)は使わない(QUALITY-24B-9B-2D。以前は 12-21 05:00 UTC 以降に失敗した)
  const validAt = (stamps, now) => JSON.parse(JSON.stringify(vm.runInContext('computeApiValidUntil(' + now + ')', loadCommon([guardJs, fetchedJs(stamps)]))));
  const until = validAt({ a: { o: ago(1), d: ago(20) } }, NOW);
  check('3h. computeApiValidUntil: 記録があるときだけ期限(o,d=取得から28日)を返し、無ければ null(従来どおりの出力)', until && until.o === iso(NOW + 27 * DAY) && until.d === iso(NOW + 8 * DAY) && vm.runInContext('computeApiValidUntil(' + NOW + ')', loadCommon([guardJs, fetchedJs({})])) === null && vm.runInContext('computeApiValidUntil(' + NOW + ')', ctx) === null, JSON.stringify(until));
  // 期限の直前・到達・超過(d の期限 = 取得から28日)。o はまだ期限内なので残る
  const dEnd = NOW + 8 * DAY;
  const before = validAt({ a: { o: ago(1), d: ago(20) } }, dEnd - 1000), at = validAt({ a: { o: ago(1), d: ago(20) } }, dEnd), after = validAt({ a: { o: ago(1), d: ago(20) } }, dEnd + DAY);
  check('3h2. 期限の直前は残し、到達・超過では外す(緩めていない)', before.d === iso(dEnd) && at.d === null && after.d === null && at.o === iso(NOW + 27 * DAY) && validAt({ a: { o: ago(1), d: ago(20) } }, NOW + 27 * DAY) === null, JSON.stringify([before, at, after]));
  // 基準日時を変えても同じ判定になる(実行日・タイムゾーンに依存しない)
  const shifted = [400 * DAY, -1000 * DAY, 12345678].every((off) => { const u = validAt({ a: { o: iso(NOW + off - DAY), d: iso(NOW + off - 20 * DAY) } }, NOW + off); return u && u.o === iso(NOW + off + 27 * DAY) && u.d === iso(NOW + off + 8 * DAY); });
  check('3h3. 基準日時をずらしても(400日後・1000日前・半端な時刻)同じ期限になる', shifted);
}

// ---- 4. 生成データへの期限の埋め込み(実データの記録は空=従来どおり。モックの記録を一時フォルダの複製で確認) ----
{
  const gen = (name) => cp.spawnSync(process.execPath, [path.join(ROOT, name), '--check'], { encoding: 'utf8' });
  check('4a. 実データ(記録が空)では、生成データは従来どおりで最新(home / new / genre / detail)', ['generate-home-data.js', 'generate-list-data.js', 'generate-genre-data.js', 'generate-detail-data.js'].every((g) => gen(g).status === 0));
  // 4b は、記録が空であることを前提にしていた(導入直後の状態)。記録は自動更新(refresh-playlist-meta)で増えるため、
  // 実データの件数・日付には依存せず、記録が満たすべき整合性(下の validateFetched)を検査する。
  const realIds = E.readPlaylists(read('data-playlists.js')).map((x) => x.id);
  const realProblems = validateFetched(E.readFetched(read('data-fetched.js')), realIds);
  check('4b. 実データの取得日時の記録は整合している(再生リストと対応・日付が正しい・更新日より未来がない・猶予が上限内。件数や日付には依存しない)', realProblems.length === 0, realProblems.slice(0, 5).join(' / '));
  // 固定データ: 正当な状態(初期の空・自動更新後・新規再生リストで記録なし・一部の項目だけ)は問題なし
  const fx = (o) => Object.assign({ version: 1, updatedAt: '2026-12-14', graceStart: '2026-12-13', graceUntil: '', items: {} }, o);
  const ids3 = ['a', 'b', 'c'];
  check('4c. 初期状態(記録が空)・自動更新後の記録・記録が未作成の新規再生リスト・項目の一部だけ、は正当で問題にしない',
    validateFetched(fx({ updatedAt: '', graceStart: '', items: {} }), ids3).length === 0 &&
    validateFetched(fx({ items: { a: { o: '2026-12-10', d: '2026-12-11', t: '2026-12-10' }, b: { o: '2026-12-14' }, c: {} } }), ids3).length === 0 &&
    validateFetched(fx({ items: { a: { o: '2026-12-10' } } }), ids3).length === 0 &&
    validateFetched(fx({ graceUntil: '2026-12-20', items: { b: { d: '2026-12-01' } } }), ids3).length === 0);
  const has = (rec, re) => validateFetched(rec, ids3).some((m) => re.test(m));
  check('4d. 異常な記録を検出する: 存在しない再生リストID', has(fx({ items: { zzz: { o: '2026-12-10' } } }), /存在しない|対応/));
  check('4e. 異常な記録を検出する: 日付の形式(月日の範囲外・桁・時刻付き・空でない別の型)', ['2026-13-40', '2026-02-30', '20261210', '2026-12-10T00:00:00Z', 5].every((v) => has(fx({ items: { a: { o: v } } }), /形式|日付/)));
  check('4f. 異常な記録を検出する: 更新日より未来の取得日(o・d・t のどれでも)', ['o', 'd', 't'].every((f) => has(fx({ items: { a: { [f]: '2026-12-15' } } }), /未来/)) && has(fx({ updatedAt: '2026-12-14', items: {} , graceStart: '2026-12-15' }), /未来/));
  check('4g. 異常な記録を検出する: 猶予の期限(graceUntil)が形式不正、または猶予の上限(開始から21日)を超えて延びている', has(fx({ graceUntil: '2027-01-04' }), /猶予/) && has(fx({ graceUntil: 'soon' }), /猶予|形式/) && !has(fx({ graceUntil: '2027-01-03' }), /猶予/));
  check('4h. 異常な記録を検出する: 更新日の形式不正(空でないとき)', has(fx({ updatedAt: '14/12/2026' }), /形式|更新日/));
}

// ---- 5. ワークフロー・計画の配線(文字列の検査) ----
{
  const wf = read('.github/workflows/refresh-playlist-meta.yml').replace(/\r\n/g, '\n');
  check('5a. 定期詳細再取得の周期は21日', /plan-periodic-refresh\.js [^\n]*--period-days 21 /.test(wf) && !/--period-days 30/.test(wf));
  check('5b. 取得日時の記録と29日以上の削除は、取得が成功した実行で・派生データの再生成と commit の前に行う', wf.indexOf('取得日時の記録を更新し、29日以上') > wf.indexOf('差分を検査') && wf.indexOf('取得日時の記録を更新し、29日以上') < wf.indexOf('派生データ(トップ・詳細・ランキング・新着)を再生成') && /steps\.refresh\.outcome == 'success'/.test(wf));
  check('5c. 記録・削除の失敗ではデータ更新の commit を止めない(continue-on-error)が、結果表示に出る', /id: record\n\s+continue-on-error: true/.test(wf) && /取得日時の記録=\$\{RECORD\}/.test(wf));
  check('5d. commit に data-fetched.js を含め、記録だけが変わった日も再生成・commit・Pages 要求を行う', /git add data-playlists\.js data-fetched\.js /.test(wf) && (wf.match(/steps\.record\.outputs\.changed == 'true'/g) || []).length >= 2 && /if: \$\{\{ !cancelled\(\) && steps\.commit\.outcome == 'success' \}\}/.test(wf));   // Pages は commit の成功で要求(QUALITY-24B-9B-2B)
  check('5e. 実行結果の記録を Artifact に保存しない(API 由来のデータを公開の Actions に残さない。QUALITY-24)', !/upload-artifact|retention-days/.test(wf));
  check('5f. 毎日の取得対象・schedule は変えていない(API 上限は QUALITY-24B-9B-2B で直前24時間 900 の割り当て。再生リストは最大 786)', /cron: "0 19 \* \* \*"/.test(wf) && /-MaxUnits \$\{\{ steps\.grant_pl\.outputs\.units \}\} /.test(wf) && /--step playlists --cap 786 --reserve 114/.test(wf));
  check('5j. commit・push に失敗した実行では取得状態のキャッシュを保存しない(公開されていない更新を「取得成功」として残し、期限を延ばさない)', /name: 取得状態のキャッシュを保存\n\s+if: always\(\) && steps\.state\.outcome == 'success' && steps\.commit\.outcome != 'failure'/.test(wf));
  const pr2 = read('plan-periodic-refresh.js');
  check('5g. 計画は25日以上を警告として数える(overWarn)', /overWarn/.test(pr2) && /warnDays: 25/.test(pr2));
  check('5h. data-playlists.js を直接読み込む2ページは fetch-age.js・data-fetched.js も読み込み、公開物にもコピーする', ['playlists.html', 'search.html'].every((h) => /data-playlists\.js"><\/script>\s*<script src="fetch-age\.js"><\/script>\s*<script src="data-fetched\.js"><\/script>/.test(read(h))) && /"fetch-age\.js", "data-fetched\.js"/.test(read('build-public.ps1')));
  check('5i. 遅延読み込みの経路(loadPlaylistsData)は規則・記録を先に読み込み、読めなければ安全側に倒す', /function loadFetchGuardScripts\(\)/.test(read('common.js')) && /_fetchGuardLoadFailed = true;/.test(read('common.js')) && /loadFetchGuardScripts\(\)\.then\(\(\) => new Promise/.test(read('common.js')));
}

console.log('');
console.log('PASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
