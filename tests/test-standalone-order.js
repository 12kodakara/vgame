/**
 * 単発・専用再生リストなし実況の「最新の動画投稿日が新しい順」の回帰テスト(QUALITY-02)。ブラウザ不要(node tests/test-standalone-order.js)。
 *
 *   1. 共通関数(common.js の standaloneValidDate / standaloneDateRange / standaloneLatestDate / sortStandaloneByLatest)
 *      - 単発は動画の公開日、複数動画は最新の動画の公開日。動画の格納順に依存しない
 *      - 登録日(addedDate)は使わない。不明・不正・本数不足は null(推測しない)
 *      - 日付が不明な実況は末尾。同じ日付は渡された順のまま(安定)。元の配列は変えない
 *   2. ゲーム詳細・VTuber詳細(game.js / streamer.js)の単発実況の並び
 *      - 実データ: 複数カードのあるゲーム・VTuber(Apex Legends・湊あくあを含む)で、最新の公開日が新しい順。件数は変わらない
 *      - 合成データ: 格納順がばらばらの動画・不明な日付・同じ日付を正しく並べる
 * 失敗が1件でもあれば終了コード1。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? '\n         ' + String(detail).slice(0, 400) : '')); }
}
console.log('=== 単発実況 最新投稿順 回帰テスト ===');

// ---- 最小限の DOM(test-game-streamers.js と同じもの。重複を避けるため、その定義を取り出して使う) ----
const harnessSrc = read('tests/test-game-streamers.js');
const hStart = harnessSrc.indexOf('class El {'), hEnd = harnessSrc.indexOf('const gameHtml');
if (hStart < 0 || hEnd < 0) { console.log('  [FAIL] test-game-streamers.js の DOM 定義が見つかりません'); process.exit(1); }
const { El, makeDocument } = new Function(harnessSrc.slice(hStart, hEnd) + '\nreturn { El, makeDocument };')();

// 再生リストが無く単発実況だけのゲーム・VTuber では、再生リスト欄を closest("section") で探して隠す
El.prototype.closest = function () { return { hidden: false }; };

function makeContext(html, search, href) {
  const doc = makeDocument(html);
  const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const ctx = {
    console, document: doc, localStorage: storage, sessionStorage: storage, navigator: { userAgent: 'node' }, URLSearchParams, URL, encodeURIComponent, decodeURIComponent,
    location: { search, href, pathname: '/', hash: '' },
    history: { replaceState() {}, pushState() {} }, setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }),
    IntersectionObserver: class { observe() {} disconnect() {} }, scrollTo() {}, innerWidth: 1366, innerHeight: 900,
  };
  ctx.window = ctx; ctx.window.addEventListener = () => {};
  vm.createContext(ctx);
  return { doc, ctx };
}

// 詳細ページを描画し、単発実況の並び(カードの先頭動画URL)を返す。plays を渡すと data-standalone.js の代わりにその配列を使う(本番ファイルは書き換えない)
function renderDetail(kind, name, plays) {
  const q = (kind === 'game' ? '?game=' : '?streamer=') + encodeURIComponent(name);
  const { doc, ctx } = makeContext(read(kind + '.html'), q, 'https://vgame-navi.jp/' + kind + '.html' + q);
  const details = doc.getElementById(kind === 'game' ? 'game-streamer-more' : 'streamer-games-more');
  if (details) details.appendChild(new El('summary', doc));
  if (plays) ctx.STANDALONE_PLAYS = plays;
  const files = ['data-core.js', 'data-counts.js', 'data-playlists.js'].concat(kind === 'game' ? ['data-series.js'] : [], plays ? [] : ['data-standalone.js'], ['common.js']);
  for (const f of files) vm.runInContext(read(f), ctx, { filename: f });
  vm.runInContext('startDetailPage = function (kind, key, getItems, render) { render(getItems(key), null); };', ctx);
  vm.runInContext('Math.random = () => 0.42;', ctx);
  vm.runInContext(read(kind + '.js'), ctx, { filename: kind + '.js' });
  const grid = doc.getElementById('standalone-grid');
  return grid.children.map((card) => { const a = card.all().find((e) => e.tagName === 'A' && /singles-thumb/.test(e.className)); return a ? a.getAttribute('href') : null; });
}

// ---- 共通関数の単体テスト ----
const cctx = {}; vm.createContext(cctx);
try { vm.runInContext(read('common.js'), cctx); } catch (e) { /* ページ用の処理は document が無いと動かないが、関数定義だけ使う */ }
const fn = (name) => vm.runInContext(name, cctx);
const V = (d, n) => ({ title: 't' + n, url: 'https://www.youtube.com/watch?v=fixture00' + String(n).padStart(3, '0'), publishedDate: d });
const mk = (id, videos, extra) => Object.assign({ id, title: id, streamer: 'S', game: 'G', genre: 'other', format: videos.length > 1 ? 'multi' : 'single', videos, addedDate: '2026-01-01' }, extra || {});
const ids = (list) => list.map((x) => x.id).join();

{
  const latest = (item) => fn('standaloneLatestDate')(item);
  check('1a. 単発は動画の公開日、複数動画は最新の公開日', latest(mk('a', [V('2026-03-05', 1)])) === '2026-03-05' && latest(mk('b', [V('2026-01-01', 1), V('2026-03-09', 2), V('2026-02-01', 3)])) === '2026-03-09');
  check('1b. 動画の格納順に依存しない(降順・ばらばらでも同じ結果)', latest(mk('c', [V('2026-03-09', 1), V('2026-02-01', 2), V('2026-01-01', 3)])) === '2026-03-09' && latest(mk('d', [V('2026-02-01', 1), V('2026-03-09', 2), V('2026-01-01', 3)])) === '2026-03-09');
  check('1c. 登録日(addedDate)は使わない', latest(mk('e', [V('2025-05-05', 1)], { addedDate: '2026-12-31' })) === '2025-05-05');
  const bad = [
    ['公開日なし', mk('f', [{ title: 't', url: 'u' }])], ['空文字', mk('g', [V('', 1)])], ['形式違い', mk('h', [V('2026/03/05', 1)])], ['存在しない日付', mk('i', [V('2026-02-30', 1)])],
    ['一部だけ不明(推測しない)', mk('j', [V('2026-03-05', 1), V('', 2)])], ['動画なし', mk('k', [])], ['本数に足りない', mk('l', [V('2026-03-05', 1)], { videoCount: 3 })],
  ];
  check('1d. 不明・不正・一部不明・動画なし・登録本数に足りない場合は null(推測で補わない)', bad.every(([, item]) => latest(item) === null), bad.filter(([, item]) => latest(item) !== null).map((x) => x[0]).join());
  const range = fn('standaloneDateRange')(mk('m', [V('2026-02-01', 1), V('2026-03-09', 2), V('2026-01-01', 3)]));
  check('1e. 範囲は最古・最新(格納順に依存しない)', range.oldest === '2026-01-01' && range.latest === '2026-03-09');

  const sort = fn('sortStandaloneByLatest');
  const list = [mk('unk1', [V('', 1)]), mk('old', [V('2025-01-01', 2)]), mk('tie1', [V('2026-02-02', 3)]), mk('multi', [V('2026-04-01', 4), V('2024-01-01', 5)]),
    mk('tie2', [V('2026-02-02', 6)]), mk('unk2', [V('2026-13-40', 7)]), mk('tie3', [V('2026-01-05', 8), V('2026-02-02', 9)])];
  const before = ids(list), sorted = sort(list);
  check('1f. 最新の公開日が新しい順・不明は末尾・同じ日付は渡した順(安定)', ids(sorted) === 'multi,tie1,tie2,tie3,old,unk1,unk2', ids(sorted));
  check('1g. 元の配列は変えない・同じ件数', ids(list) === before && sorted.length === list.length && sorted !== list);
  const reversed = sort(list.slice().reverse());
  check('1h. 同じ日付・不明同士は渡した順のまま(入力を逆にすると逆順になる = 安定)', ids(reversed) === 'multi,tie3,tie2,tie1,old,unk2,unk1', ids(reversed));
  check('1i. 空・未指定でも安全', sort([]).length === 0 && sort(undefined).length === 0);
}

// ---- 実データでのゲーム詳細・VTuber詳細 ----
const dctx = {}; vm.createContext(dctx);
vm.runInContext(read('data-core.js'), dctx); vm.runInContext(read('data-standalone.js'), dctx);
const PLAYS = vm.runInContext('STANDALONE_PLAYS', dctx);
const lastDate = (p) => p.videos.map((v) => v.publishedDate).reduce((a, b) => (a > b ? a : b));
// 期待値は実装の関数を使わずに作る(実データは全動画に公開日がある)
const expectedUrls = (list) => list.map((p, i) => ({ p, i })).sort((a, b) => (lastDate(a.p) < lastDate(b.p) ? 1 : lastDate(a.p) > lastDate(b.p) ? -1 : a.i - b.i)).map((x) => x.p.videos[0].url);
const countBy = (key) => PLAYS.reduce((m, p) => ((m[p[key]] = (m[p[key]] || 0) + 1), m), {});
const multiGames = Object.entries(countBy('game')).filter(([, n]) => n > 1).map(([g]) => g);
const multiStreamers = Object.entries(countBy('streamer')).filter(([, n]) => n > 1).map(([s]) => s);

{
  check('2a. 実データは全動画に公開日があり、動画の本数・実況の件数がデータと一致する前提(' + PLAYS.length + '件)', PLAYS.length > 0 && PLAYS.every((p) => p.videos.length > 0 && p.videos.every((v) => /^\d{4}-\d{2}-\d{2}$/.test(v.publishedDate))));
  const problems = [];
  for (const game of multiGames) {
    const list = PLAYS.filter((p) => p.game === game);
    const got = renderDetail('game', game), exp = expectedUrls(list);
    if (got.length !== list.length || got.join() !== exp.join()) problems.push('game:' + game);
  }
  check('2b. ゲーム詳細: 複数の実況があるゲーム ' + multiGames.length + ' 件すべてで最新の公開日が新しい順、件数は変わらない', multiGames.length > 0 && problems.length === 0, problems.join(' / '));
  const problems2 = [];
  for (const streamer of multiStreamers) {
    const list = PLAYS.filter((p) => p.streamer === streamer);
    const got = renderDetail('streamer', streamer), exp = expectedUrls(list);
    if (got.length !== list.length || got.join() !== exp.join()) problems2.push('streamer:' + streamer);
  }
  check('2c. VTuber詳細: 複数の実況があるVTuber ' + multiStreamers.length + ' 件すべてで最新の公開日が新しい順、件数は変わらない', multiStreamers.length > 0 && problems2.length === 0, problems2.join(' / '));

  const apex = PLAYS.filter((p) => p.game === 'Apex Legends'), aqua = PLAYS.filter((p) => p.game === 'Apex Legends' && p.streamer === '湊あくあ');
  const apexGot = renderDetail('game', 'Apex Legends');
  const apexDates = apexGot.map((u) => lastDate(PLAYS.find((p) => p.videos[0].url === u)));
  check('2d. Apex Legends: ' + apex.length + ' 件(湊あくあ ' + aqua.length + ' 件を含む)が最新の公開日の降順で、動画本数の合計は変わらない',
    aqua.length > 1 && apexGot.length === apex.length && apexDates.every((d, i) => !i || apexDates[i - 1] >= d) &&
    apexGot.reduce((s, u) => s + PLAYS.find((p) => p.videos[0].url === u).videos.length, 0) === apex.reduce((s, p) => s + p.videos.length, 0), apexDates.join());
  const aquaGot = renderDetail('streamer', '湊あくあ');
  const aquaApexOrder = aquaGot.filter((u) => aqua.some((p) => p.videos[0].url === u));
  check('2e. 湊あくあのページでも Apex Legends の実況が最新の公開日の降順', aquaApexOrder.join() === expectedUrls(aqua).join(), aquaApexOrder.length);
}

// ---- 合成データでのゲーム詳細・VTuber詳細 ----
{
  const fx = [
    mk('unknown', [V('', 1)], { game: 'Apex Legends', streamer: '湊あくあ' }),
    mk('old-single', [V('2025-01-01', 2)], { game: 'Apex Legends', streamer: '湊あくあ' }),
    mk('multi-desc', [V('2026-06-01', 3), V('2026-02-01', 4), V('2026-01-01', 5)], { game: 'Apex Legends', streamer: '湊あくあ' }),
    mk('multi-mixed', [V('2026-02-01', 6), V('2026-07-01', 7), V('2026-01-01', 8)], { game: 'Apex Legends', streamer: '湊あくあ' }),
    mk('tie-a', [V('2026-03-03', 9)], { game: 'Apex Legends', streamer: '湊あくあ' }),
    mk('tie-b', [V('2026-03-03', 10)], { game: 'Apex Legends', streamer: '湊あくあ' }),
    mk('added-newest-but-old', [V('2024-01-01', 11)], { game: 'Apex Legends', streamer: '湊あくあ', addedDate: '2026-12-31' }),
    mk('bad', [V('2026-02-30', 12)], { game: 'Apex Legends', streamer: '湊あくあ' }),
    mk('other-game', [V('2026-12-01', 13)], { game: 'Minecraft', streamer: '湊あくあ' }),
  ];
  const url = (id) => fx.find((p) => p.id === id).videos[0].url;
  const want = ['multi-mixed', 'multi-desc', 'tie-a', 'tie-b', 'old-single', 'added-newest-but-old', 'unknown', 'bad'].map(url);
  const g = renderDetail('game', 'Apex Legends', fx);
  check('3a. ゲーム詳細: 格納順がばらばらの複数動画・同じ日付・登録日が新しいだけの古い動画・不明/不正な日付を正しく並べる', g.join() === want.join(), g.map((u) => fx.find((p) => p.videos[0].url === u).id).join());
  const s = renderDetail('streamer', '湊あくあ', fx);
  const want2 = ['other-game'].map(url).concat(want);
  check('3b. VTuber詳細: 複数のゲームにまたがっても全体で最新の公開日の降順(不明は末尾)', s.join() === want2.join(), s.map((u) => fx.find((p) => p.videos[0].url === u).id).join());
  const shuffled = fx.slice().reverse();
  const g2 = renderDetail('game', 'Apex Legends', shuffled);
  check('3c. データの並びを逆にしても、日付の違う実況の順は同じ(同じ日付・不明同士だけ渡した順)', g2.slice(0, 2).join() === want.slice(0, 2).join() && g2.length === g.length && g2.indexOf(url('tie-b')) < g2.indexOf(url('tie-a')));
}

console.log('\nPASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
