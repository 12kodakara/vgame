/**
 * 詳細ページ軽量化(data/games・data/streamers の分割データ)の回帰テスト。ブラウザ不要(node tests/test-detail-data.js)。
 *
 *   1. 分割データが data-playlists.js から生成した最新の内容と一致する(鮮度)
 *   2. ファイル構成(64 + 64 ファイル・形式バージョン・各ファイルの番号)
 *   3. 生成側と common.js の振り分け計算(detailShardIndex)・定数が一致する
 *   4. 全再生リストが、ゲーム側・VTuber側それぞれにちょうど1回ずつ、元のレコードのまま入っている。
 *      ただし取得から28日以上たった項目と、次の更新までに28日へ達する項目(データの更新日の2日後まで)は、分割データに入れない(元のデータからの削除は29日。その間は元と違うのが正しい)
 *   5. 関連ゲーム(上位15)・同じゲームを実況しているVTuber(上位10)が、全件から集計した結果と
 *      全ゲーム・全VTuberで一致する(ブラウザと同じ比較関数で並べて確認)
 *   6. game.html / streamer.html は data-playlists.js を初期読み込みせず、分割データを使う
 *   7. noindex(再生リスト0件のページ)・sitemap・robots が分割データ化の影響を受けていない
 *   8. 1ファイルあたりのサイズが上限内(データが増えたら DETAIL_SHARD_COUNT を見直す合図)
 * 失敗が1件でもあれば終了コード1。
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const { execFileSync } = require('child_process');

const { publishable, readFetchedRecord } = require('./helpers/publishable.js');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? '\n         ' + String(detail).slice(0, 400) : '')); }
}
console.log('=== 詳細ページ軽量化 回帰テスト ===');

// ---- 1. 鮮度 ----
let freshMsg = '';
try { execFileSync(process.execPath, [path.join(ROOT, 'generate-detail-data.js'), '--check'], { stdio: 'pipe' }); }
catch (e) { freshMsg = String(e.stderr || e.stdout || e.message).trim() || 'NG'; }
check('1. 分割データが最新の data-playlists.js と一致する', !freshMsg, freshMsg);

// ---- データとブラウザ側関数の読み込み ----
function stub() { return new Proxy(function () {}, { get: (t, k) => (k === 'length' ? 0 : stub()), apply: () => stub() }); }
const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const ctx = { console, localStorage: storage,
  window: { addEventListener() {}, localStorage: storage, location: { href: '' } },
  document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => stub(), body: null, head: stub() } };
vm.createContext(ctx);
for (const f of ['data-core.js', 'data-playlists.js', 'data-standalone.js', 'common.js']) vm.runInContext(read(f), ctx, { filename: f });
const J = (expr) => JSON.parse(JSON.stringify(vm.runInContext(expr, ctx)));
const PLAYLISTS = J('PLAYLISTS'), STANDALONE = J('typeof STANDALONE_PLAYS === "undefined" ? [] : STANDALONE_PLAYS'), GAMES = J('GAMES');
const shardIndexBrowser = (k) => vm.runInContext('detailShardIndex(' + JSON.stringify(k) + ')', ctx);
const gameDisplayName = (k) => vm.runInContext('gameDisplayName(' + JSON.stringify(k) + ')', ctx);
const SHARD_COUNT = vm.runInContext('DETAIL_SHARD_COUNT', ctx), VERSION = vm.runInContext('DETAIL_DATA_VERSION', ctx);

// ---- 2. ファイル構成 ----
const gen = read('generate-detail-data.js');
const badHeader = [];
// 分割ファイル1つを読む。{ k: 種別, i: 番号, v: 形式, e: 中身 }
function readShard(file) {
  const text = fs.readFileSync(file, 'utf8');
  const box = {}; const sctx = { registerDetailShard: (k, i, v, e) => { Object.assign(box, { k, i, v, e }); } }; vm.createContext(sctx);
  vm.runInContext(text, sctx);
  return { box, text };
}
const shards = { games: {}, streamers: {} };
for (const kind of ['games', 'streamers']) {
  const dir = path.join(ROOT, 'data', kind);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
  const expected = Array.from({ length: SHARD_COUNT }, (_, i) => String(i).padStart(2, '0') + '.js');
  check('2a. data/' + kind + ' は ' + SHARD_COUNT + ' ファイル(00.js〜' + expected[expected.length - 1] + ')', JSON.stringify(files) === JSON.stringify(expected), files.length + ' files');
  for (const f of files) {
    const { box, text } = readShard(path.join(dir, f));
    if (box.k !== kind || box.i !== Number(f.slice(0, 2)) || box.v !== VERSION) badHeader.push(kind + '/' + f);
    shards[kind][Number(f.slice(0, 2))] = { entries: JSON.parse(JSON.stringify(box.e || {})), bytes: Buffer.byteLength(text), gz: zlib.gzipSync(text).length };
  }
}
check('2b. 各ファイルの種別・番号・形式バージョンが正しい', badHeader.length === 0, badHeader.join(', '));

// ---- 3. 振り分け計算の一致 ----
check('3a. DETAIL_SHARD_COUNT / DETAIL_DATA_VERSION が生成側と同じ',
  new RegExp('const DETAIL_SHARD_COUNT = ' + SHARD_COUNT + ';').test(gen) && new RegExp('const DETAIL_DATA_VERSION = ' + VERSION + ';').test(gen));
const misplaced = [];
const all = { games: {}, streamers: {} };
for (const kind of ['games', 'streamers']) for (const [i, s] of Object.entries(shards[kind])) for (const [key, entry] of Object.entries(s.entries)) {
  if (shardIndexBrowser(key) !== Number(i)) misplaced.push(kind + ':' + key);
  all[kind][key] = entry;
}
check('3b. すべてのエントリが、ブラウザ(common.js)が探しにいくファイルに入っている', misplaced.length === 0, misplaced.slice(0, 5).join(', '));

// ---- 4. 再生リストの過不足 ----
// 生成データに入るべきレコード(取得から28日以上・次の更新までに28日へ達する API 由来の項目を除いたもの。tests/helpers/publishable.js)
/** 分割データの中身 entries({ 名前: { playlists } })が、期待するレコードと順序まで一致しない名前を返す。 */
function shardMismatch(playlists, fetched, entries, field, now) {
  const expected = {};
  publishable(playlists, fetched, now).forEach((p) => { (expected[p[field]] = expected[p[field]] || []).push(p); });
  const names = new Set([...Object.keys(expected), ...Object.keys(entries).filter((k) => entries[k].playlists.length)]);
  return [...names].filter((k) => JSON.stringify((entries[k] || { playlists: [] }).playlists) !== JSON.stringify(expected[k] || []));
}
const FETCHED = readFetchedRecord(ROOT);
const NOW = Date.now();
for (const [kind, field] of [['games', 'game'], ['streamers', 'streamer']]) {
  const mism = shardMismatch(PLAYLISTS, FETCHED, all[kind], field, NOW);
  const total = Object.values(all[kind]).reduce((s, e) => s + e.playlists.length, 0);
  check('4. ' + kind + ': 全 ' + PLAYLISTS.length + ' 件がちょうど1回ずつ・元のレコードと順序のまま入っている(取得から28日以上・次の更新までに28日へ達する API 由来の項目だけは除く)', mism.length === 0 && total === PLAYLISTS.length, 'total=' + total + ' mismatch=' + mism.slice(0, 5).join(', '));
}
const gamesWithoutData = GAMES.filter((g) => !PLAYLISTS.some((p) => p.game === g.name) && !STANDALONE.some((p) => p.game === g.name)).map((g) => g.name);
check('4b. 再生リスト0件のゲームにはエントリが無い(ページは従来どおり noindex になる)', gamesWithoutData.every((n) => !all.games[n]), gamesWithoutData.filter((n) => all.games[n]).join(', '));

// 期限の境界(架空のデータだけ)。一時フォルダで、本物の 削除 → 検査 → 生成 を、更新 workflow と同じ順に動かす
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vgame-detail-'));
  try {
    const at = (days) => new Date(NOW - days * 86400000).toISOString().slice(0, 10);   // 本番の記録と同じ日付だけの値
    // [id, 取得からの日数(null=記録なし), 分割データに出るか, 元のデータに残るか]
    const rows = [['d0', 0, true, true], ['d25', 25, true, true], ['d28', 28, false, true], ['d29', 29, false, false], ['d30', 30, false, false], ['d45', 45, false, false], ['unk', null, false, false], ['d26', 26, false, true], ['d27', 27, false, true]];
    const rec = (id) => ({ id, title: '架空の題名 ' + id, streamer: 'S-' + id, game: 'G', genre: 'other', playlistId: 'PL' + id, thumbnailUrl: 'https://example.invalid/' + id + '.jpg', videoCount: 7, addedDate: '2026-01-01', updatedDate: '2026-02-03' });
    const dataText = (list) => 'const PLAYLISTS = [\n' + list.map((p) => '  {\n' + Object.entries(p).map(([k, v]) => '    ' + k + ': ' + JSON.stringify(v) + ',\n').join('') + '  }').join(',\n') + ',\n];\n';
    const put = (f, t) => fs.writeFileSync(path.join(tmp, f), t);
    const stamps = {}; rows.forEach(([id, days]) => { if (days !== null) stamps[id] = { o: at(days), d: at(days), t: at(days) }; });
    const record = { version: 1, updatedAt: at(0), graceStart: at(40), graceUntil: '', items: stamps };
    const putRecord = () => put('data-fetched.js', 'const FETCHED = ' + JSON.stringify(record) + ';\n');
    for (const f of ['data-core.js', 'common.js', 'fetch-age.js', 'export-fetch-record.js', 'purge-expired-api-data.js', 'generate-detail-data.js']) fs.copyFileSync(path.join(ROOT, f), path.join(tmp, f));
    put('data-standalone.js', 'const STANDALONE_PLAYS = [];\n'); put('data-playlists.js', dataText(rows.map((r) => rec(r[0])))); putRecord();
    const run = (f, ...args) => { try { execFileSync(process.execPath, [path.join(tmp, f), ...args], { cwd: tmp, stdio: 'pipe' }); return 0; } catch (e) { return e.status; } };
    const source = () => { const c = {}; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(tmp, 'data-playlists.js'), 'utf8') + '\nthis.P = PLAYLISTS;', c); return JSON.parse(JSON.stringify(c.P)); };
    const entriesOf = (kind) => Object.assign({}, ...fs.readdirSync(path.join(tmp, 'data', kind)).map((f) => JSON.parse(JSON.stringify(readShard(path.join(tmp, 'data', kind, f)).box.e || {}))));
    const cycle = () => [run('purge-expired-api-data.js', '--apply'), run('purge-expired-api-data.js', '--check'), run('generate-detail-data.js')].join();
    const compare = (games) => shardMismatch(source(), record, games || entriesOf('games'), 'game', NOW).concat(shardMismatch(source(), record, entriesOf('streamers'), 'streamer', NOW));
    const full = (p) => p.videoCount === 7 && p.updatedDate === '2026-02-03' && !!p.thumbnailUrl && p.title.startsWith('架空の題名');
    const bare = (p) => !('videoCount' in p) && !('updatedDate' in p) && !('thumbnailUrl' in p) && p.title === 'G 実況';
    const before = run('purge-expired-api-data.js', '--check'), codes = cycle(), src = source(), games = entriesOf('games');
    const wrong = rows.filter(([, , shown, kept], i) => !(shown ? full : bare)(games.G.playlists[i]) || !(kept ? full : bare)(src[i])).map((r) => r[0]);
    check('4c. 25日までは表示・26日から分割データに入れない(26・27日は次の更新までに28日へ達するため)・29日から元のデータでも削除・取得日の記録なし(猶予切れ)も削除。登録は1件も減らない', before === 3 && codes === '0,0,0' && src.length === rows.length && games.G.playlists.length === rows.length && wrong.length === 0, [before, codes, wrong.join()].join(' / '));
    check('4d. 26日〜29日の間は元のデータと分割データが違うが、正常と判定する', JSON.stringify(src[2]) !== JSON.stringify(games.G.playlists[2]) && compare().length === 0, compare().join());
    const tampered = (f) => { const g = JSON.parse(JSON.stringify(games)); f(g.G.playlists, g); return compare(g).length; };
    const cases = [['26日の動画数が出ている', (l) => { l[7].videoCount = 7; }], ['27日の題名が出ている', (l) => { l[8].title = '架空の題名 d27'; }], ['28日の動画数が出ている', (l) => { l[2].videoCount = 7; }], ['28日の更新日が出ている', (l) => { l[2].updatedDate = '2026-02-03'; }], ['28日のサムネイルが出ている', (l) => { l[2].thumbnailUrl = 'x'; }], ['28日の題名が出ている', (l) => { l[2].title = '架空の題名 d28'; }],
      ['29日の値が復活した', (l) => { l[3].videoCount = 7; }], ['25日の値が消えた', (l) => { delete l[1].videoCount; }], ['25日の題名が置き換わった', (l) => { l[1].title = 'G 実況'; }], ['1件消えた', (l) => { l.splice(1, 1); }], ['重複した', (l) => { l.push(l[0]); }], ['順序が違う', (l) => { l.reverse(); }], ['無いゲームが増えた', (l, g) => { g.X = { playlists: [l[0]] }; }]];
    const missed = cases.filter(([, f]) => tampered(f) !== 1).map((x) => x[0]);
    check('4e. 期限切れの表示・期限内の欠落・件数や順序の違い(' + cases.length + '種類)は検出する', missed.length === 0, missed.join(' / '));
    // 削除すべき値が元のデータに残った(削除の失敗): 更新 workflow の検査が止める
    put('data-playlists.js', dataText(src.map((p) => (p.id === 'd29' ? rec('d29') : p))));
    check('4f. 29日以上の値が元のデータに残っていれば、期限切れの検査が終了コード3で止める', run('purge-expired-api-data.js', '--check') === 3);
    // 取り直しに成功: 新しい値と取得日が入れば、また表示される
    rows.forEach(([id]) => { stamps[id] = { o: at(0), d: at(0), t: at(0) }; }); putRecord(); put('data-playlists.js', dataText(rows.map((r) => rec(r[0]))));
    check('4g. 取り直しに成功すると、全件が元のとおり表示される', cycle() === '0,0,0' && entriesOf('games').G.playlists.every(full) && compare().length === 0);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ---- 5. 関連表示の一致(全件) ----
const byCountThenName = (display) => (a, b) => b.count - a.count || display(a.name).localeCompare(display(b.name), 'ja');
const relFail = [];
const gameNames = new Set([...PLAYLISTS.map((p) => p.game), ...STANDALONE.map((p) => p.game)]);
// 関連ゲームは common.js の relatedGamesOf(QUALITY-06B。コサイン類似度×ジャンル・シリーズ補正。順序そのものが表示順)。
// 選定の定義そのものは tests/test-related-games.js が独立に検証する。ここでは生成物が元データと一致していることを確認する
const relIndex = vm.runInContext('buildRelatedGamesIndex(PLAYLISTS, STANDALONE_PLAYS, GAMES)', ctx);
for (const game of gameNames) {
  const expected = JSON.stringify(vm.runInContext('relatedGamesOf', ctx)(relIndex, game));
  const fromData = JSON.stringify((all.games[game] || {}).related || []);
  if (expected !== fromData) relFail.push('game:' + game);
}
const streamerNamesAll = new Set([...PLAYLISTS.map((p) => p.streamer), ...STANDALONE.map((p) => p.streamer)]);
for (const s of streamerNamesAll) {
  const myGames = new Set([...PLAYLISTS.filter((p) => p.streamer === s), ...STANDALONE.filter((p) => p.streamer === s)].map((p) => p.game));
  const sets = {}, order = [];
  PLAYLISTS.forEach((p) => { if (p.streamer === s || !myGames.has(p.game)) return; if (!sets[p.streamer]) { sets[p.streamer] = new Set(); order.push(p.streamer); } sets[p.streamer].add(p.game); });
  const brute = order.map((n) => ({ name: n, count: sets[n].size })).sort(byCountThenName((x) => x)).slice(0, 10);
  const fromData = ((all.streamers[s] || {}).related || []).map(([n, c]) => ({ name: n, count: c })).sort(byCountThenName((x) => x)).slice(0, 10);
  if (JSON.stringify(brute) !== JSON.stringify(fromData)) relFail.push('streamer:' + s);
}
check('5. 関連ゲーム(' + gameNames.size + 'ゲーム。relatedGamesOf の結果そのもの)・関連VTuber上位10(' + streamerNamesAll.size + '人)が全件集計と一致', relFail.length === 0, relFail.slice(0, 5).join(', '));

// ---- 6. ページの読み込み構成 ----
for (const [page, js, kind] of [['game.html', 'game.js', 'games'], ['streamer.html', 'streamer.js', 'streamers']]) {
  const html = read(page);
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  check('6a. ' + page + ' は data-playlists.js を初期読み込みしない', !scripts.includes('data-playlists.js'), scripts.join(', '));
  check('6b. ' + page + ' の <body> に data-lazy-playlists がある(サイドバー検索サジェスト用)', /<body[^>]* data-lazy-playlists>/.test(html));
  check('6c. ' + page + ': common.js → ' + js + ' の順で読み込む', scripts.indexOf('common.js') >= 0 && scripts.indexOf('common.js') < scripts.indexOf(js));
  check('6d. ' + js + ' は startDetailPage("' + kind + '", …) で分割データから描画する', new RegExp('startDetailPage\\("' + kind + '", ').test(read(js)));
}
const common = read('common.js');
check('6e. common.js: 分割データが使えない場合は data-playlists.js を読み込んで従来どおり描画する',
  /\.catch\(\(\) => loadPlaylistsData\(\)\.then\(\(\) => render\(getItemsFromAll\(key\), null\)\)\);/.test(common));
for (const page of ['playlists.html', 'search.html']) check('6f. ' + page + ' は従来どおり data-playlists.js を読み込む', read(page).includes('<script src="data-playlists.js"></script>'));
for (const page of ['new.html', 'ranking.html']) check('6f. ' + page + ' は data-playlists.js を初期読み込みしない(事前集計で表示)', !read(page).includes('<script src="data-playlists.js"></script>'));

// ---- 7. SEO ----
const sitemap = read('sitemap.xml');
const xmlDecode = (t) => t.replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const gamesInSitemap = [...sitemap.matchAll(/<loc>https:\/\/vgame-navi\.jp\/game\.html\?game=([^<]+)<\/loc>/g)].map((m) => decodeURIComponent(xmlDecode(m[1])));
// 単発実況(STANDALONE_PLAYS、single / multi どちらも)だけがあるゲームも game.js では noindex にならず、generate-sitemap.ps1 も sitemap に載せる。
// 判定は game.js と同じく「再生リストが1件以上 または 単発実況の登録が1件以上」(動画本数ではなく登録件数で見る)
const gameHasDataIn = (shard, standalone, g) => !!(shard[g] && ((shard[g].playlists || []).length > 0 || standalone.some((p) => p.game === g)));
const gameHasData = (g) => gameHasDataIn(all.games, STANDALONE, g);
check('7a. sitemap のゲーム詳細URLはすべて分割データにエントリがある(再生リストか単発実況がある・空ページを載せていない)', gamesInSitemap.length > 0 && gamesInSitemap.every(gameHasData), gamesInSitemap.filter((g) => !gameHasData(g)).slice(0, 5).join(', '));
{
  // 判定関数の回帰確認(架空のデータ。実データには混ぜない)
  const shard = { P: { playlists: [{ id: 'x' }] }, S: { playlists: [] }, B: { playlists: [{ id: 'y' }] }, N: { playlists: [] }, M: { playlists: [] } };
  const sa = [{ game: 'S', format: 'single', videos: [{}] }, { game: 'B', format: 'single', videos: [{}] }, { game: 'M', format: 'multi', videos: [{}, {}, {}] }];
  const cases = [['再生リストのみ', 'P', true], ['単発実況(single)のみ', 'S', true], ['再生リストと単発実況の両方', 'B', true], ['どちらも無い', 'N', false], ['multi 形式のみ', 'M', true], ['分割データに無い', 'Z', false]];
  const bad = cases.filter(([, g, want]) => gameHasDataIn(shard, sa, g) !== want).map(([n]) => n);
  check('7a-2. ゲームの判定: 再生リストのみ・単発のみ・両方・multi のみは合格、どちらも無い・分割データに無いは不合格', !bad.length, bad.join(', '));
}
const standaloneOnlyGames = gamesInSitemap.filter((g) => all.games[g] && !(all.games[g].playlists || []).length);
check('7a-3. 単発実況だけのゲーム(例: 空気読み。2)も sitemap に載り、判定で合格する', standaloneOnlyGames.length > 0 && standaloneOnlyGames.every(gameHasData) && (!GAMES.some((g) => g.name === '空気読み。2') || standaloneOnlyGames.includes('空気読み。2')), standaloneOnlyGames.join(', '));
const streamersInSitemap = [...sitemap.matchAll(/<loc>https:\/\/vgame-navi\.jp\/streamer\.html\?streamer=([^<]+)<\/loc>/g)].map((m) => decodeURIComponent(xmlDecode(m[1])));
// 単発実況(STANDALONE_PLAYS)だけがあるVTuberも streamer.js では noindex にならず、generate-sitemap.ps1 も sitemap に載せる
const streamerHasData = (s) => all.streamers[s] && (all.streamers[s].playlists.length > 0 || STANDALONE.some((p) => p.streamer === s));
check('7b. sitemap のVTuber詳細URLはすべて分割データにエントリがある(再生リストか単発実況がある)', streamersInSitemap.length > 0 && streamersInSitemap.every(streamerHasData), streamersInSitemap.filter((s) => !streamerHasData(s)).slice(0, 5).join(', '));
check('7c. sitemap に data/ のファイルが載っていない', !/<loc>[^<]*\/data\//.test(sitemap));
const robots = read('robots.txt');
check('7d. robots.txt は data/ を拒否していない(検索エンジンが詳細ページを描画できる)', !/^Disallow: \/(data)?\/?$/m.test(robots) && /^Allow: \/$/m.test(robots));
for (const page of ['game.html', 'streamer.html']) check('7e. ' + page + ' の初期HTMLは noindex ではない(noindex は再生リスト0件のときだけ JS で付与)', !/<meta name="robots" content="[^"]*noindex/.test(read(page)));

// ---- 8. サイズ ----
const gzs = ['games', 'streamers'].flatMap((k) => Object.values(shards[k]).map((s) => s.gz));
const maxGz = Math.max(...gzs), totalBytes = ['games', 'streamers'].flatMap((k) => Object.values(shards[k]).map((s) => s.bytes)).reduce((a, b) => a + b, 0);
check('8a. 1ファイルの最大サイズが gzip 後 100KB 未満(全データは約445KB)', maxGz < 100 * 1024, 'max ' + maxGz + ' bytes');
check('8b. 分割データ全体が 12MB 未満(リポジトリを肥大化させない)', totalBytes < 12 * 1024 * 1024, totalBytes + ' bytes');
console.log('     (参考) ファイル数 ' + gzs.length + ' / 合計 ' + totalBytes + ' bytes / 最大 gzip ' + maxGz + ' bytes)');

console.log('');
console.log('PASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
