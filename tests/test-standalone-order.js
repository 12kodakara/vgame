/**
 * 単発・専用再生リストなし実況の「最新の動画投稿日が新しい順」の回帰テスト(QUALITY-02)。ブラウザ不要(node tests/test-standalone-order.js)。
 *
 *   1. 共通関数(common.js の standaloneValidDate / standaloneDateRange / standaloneLatestDate / sortStandaloneByLatest)
 *      - 単発は動画の公開日、複数動画は最新の動画の公開日。動画の格納順に依存しない
 *      - 登録日(addedDate)は使わない。不明・不正・本数不足は null(推測しない)
 *      - 日付が不明な実況は末尾。同じ日付は渡された順のまま(安定)。元の配列は変えない
 *   2. ゲーム詳細・VTuber詳細(game.js / streamer.js)の単発実況の並び(同じゲーム×VTuberを1カードに集約した後の並び。集約そのものは test-standalone-groups.js)
 *      - 実データ: 複数カードのあるゲーム・VTuber(Apex Legends・湊あくあを含む)で、最新の公開日が新しい順
 *      - 合成データ: 格納順がばらばらの動画・不明な日付・同じ日付を正しく並べる
 *   3. 期限切れの削除(purge-expired-api-data.js)で公開日が無くなった動画は正常な状態として扱い、その実況のカードは末尾に並ぶ。
 *      削除の形になっていない公開日の欠落・不正な日付は異常として検出する(架空のデータで、削除→復旧まで確認する)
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

// 詳細ページを描画して返す。plays を渡すと data-standalone.js の代わりにその配列を使う(本番ファイルは書き換えない)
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
  return doc;
}
// 単発実況欄のカードを全ページ分、表示順に集める(次へで最後まで進む)。who は、ゲーム詳細ではVTuber名・VTuber詳細ではゲーム名
function cardsOf(doc) {
  const out = [];
  // この最小限の DOM は DocumentFragment を展開しないので、本物のブラウザと同じく中のカードを並べて扱う
  const read1 = () => doc.getElementById('standalone-grid').children.flatMap((c) => (c.tagName === '#FRAGMENT' ? c.children : [c])).forEach((card) => {
    const link = (cls) => card.all().find((e) => e.tagName === 'A' && new RegExp(cls).test(e.className));
    out.push({ who: link('playlist-card-streamer').textContent, href: link('playlist-card-thumb') ? link('playlist-card-thumb').getAttribute('href') : null, card });
  });
  read1();
  const next = doc.getElementById('standalone-page-next');
  for (let guard = 0; next && !next.disabled && guard < 500; guard++) { next.click(); read1(); }
  return out;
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

// ---- 実データでのゲーム詳細・VTuber詳細(カードは同じゲーム×VTuberを1件に集約したもの。10件ずつのページ分けを全ページ分たどる) ----
const dctx = {}; vm.createContext(dctx);
vm.runInContext(read('data-core.js'), dctx); vm.runInContext(read('data-standalone.js'), dctx);
const PLAYS = vm.runInContext('STANDALONE_PLAYS', dctx);
const STREAMER_NAMES = vm.runInContext('STREAMERS', dctx).map((x) => x.name);
const realDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
// 動画の状態は2つだけが正常: 実在する公開日がある / 期限切れで削除済み(公開日の項目が無く、題名が「ゲーム名 実況」。purge-expired-api-data.js の結果)
const isPurged = (p, v) => !('publishedDate' in v) && v.title === p.game + ' 実況';
const videoProblems = (list) => list.flatMap((p) => (p.videos.length ? p.videos.flatMap((v, i) => (realDate(v.publishedDate) || isPurged(p, v) ? [] : [p.id + '#' + i])) : [p.id + ': 動画なし']));
const lastDate = (p) => (p.videos.length && p.videos.every((v) => realDate(v.publishedDate)) ? p.videos.map((v) => v.publishedDate).reduce((a, b) => (a > b ? a : b)) : null);
// 期待値は実装の関数を使わずに作る: 集約単位(ゲーム詳細ではVTuber、VTuber詳細ではゲーム)ごとの最新の公開日が新しい順、同じ日は最初に登録された順。
// 公開日の無い動画が1本でもあれば、その集約単位の日付は不明(推測しない)で、末尾に登録順で並ぶ
function expectedWho(list, kind) {
  const m = new Map();
  list.forEach((p, i) => { const k = kind === 'game' ? p.streamer : p.game; const g = m.get(k) || { k, d: '', i }; const d = lastDate(p); if (d === null) g.unknown = true; else if (d > g.d) g.d = d; m.set(k, g); });
  const known = [...m.values()].filter((g) => !g.unknown), unknown = [...m.values()].filter((g) => g.unknown);
  return known.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.i - b.i)).concat(unknown.sort((a, b) => a.i - b.i)).map((g) => g.k);
}
const countBy = (key) => PLAYS.reduce((m, p) => ((m[p[key]] = (m[p[key]] || 0) + 1), m), {});
const multiGames = Object.entries(countBy('game')).filter(([, n]) => n > 1).map(([g]) => g);
const multiStreamers = Object.entries(countBy('streamer')).filter(([, n]) => n > 1).map(([s]) => s);

{
  const bad = videoProblems(PLAYS);
  check('2a. 実データの全動画に、実在する公開日があるか、期限切れの削除の形になっている(' + PLAYS.length + '件)', PLAYS.length > 0 && bad.length === 0, bad.length + '件 ' + bad.slice(0, 5).join(' / '));
  const problems = [];
  for (const game of multiGames) {
    const list = PLAYS.filter((p) => p.game === game);
    const got = cardsOf(renderDetail('game', game)).map((c) => c.who), exp = expectedWho(list, 'game');
    if (got.join() !== exp.join()) problems.push('game:' + game);
  }
  check('2b. ゲーム詳細: 複数の実況があるゲーム ' + multiGames.length + ' 件すべてで、集約したカードが最新の公開日の新しい順(全ページ)', multiGames.length > 0 && problems.length === 0, problems.join(' / '));
  const problems2 = [];
  for (const streamer of multiStreamers) {
    const list = PLAYS.filter((p) => p.streamer === streamer);
    const got = cardsOf(renderDetail('streamer', streamer)).map((c) => c.who), exp = expectedWho(list, 'streamer');
    if (got.join() !== exp.join()) problems2.push('streamer:' + streamer);
  }
  check('2c. VTuber詳細: 複数の実況があるVTuber ' + multiStreamers.length + ' 件すべてで、集約したカードが最新の公開日の新しい順(全ページ)', multiStreamers.length > 0 && problems2.length === 0, problems2.join(' / '));

  const apex = PLAYS.filter((p) => p.game === 'Apex Legends');
  const apexGot = cardsOf(renderDetail('game', 'Apex Legends')).map((c) => c.who);
  check('2d. Apex Legends: ' + apex.length + ' 件の実況が ' + new Set(apex.map((p) => p.streamer)).size + ' 枚のカード(VTuberごと)になり、最新の公開日の新しい順', apexGot.join() === expectedWho(apex, 'game').join(), apexGot.join());
  const aqua = PLAYS.filter((p) => p.streamer === '湊あくあ');
  const aquaGot = cardsOf(renderDetail('streamer', '湊あくあ')).map((c) => c.who);
  check('2e. 湊あくあ: ' + aqua.length + ' 件の実況が ' + new Set(aqua.map((p) => p.game)).size + ' 枚のカード(ゲームごと)になり、最新の公開日の新しい順', aquaGot.join() === expectedWho(aqua, 'streamer').join());
}

// ---- 合成データでのゲーム詳細・VTuber詳細(VTuberごとの1カードの並び) ----
{
  const S = STREAMER_NAMES;
  const on = (id, videos, who, game) => mk(id, videos, { game: game || 'Apex Legends', streamer: who });
  const fx = [
    on('unknown', [V('', 1)], S[0]), on('old-single', [V('2025-01-01', 2)], S[1]),
    on('multi-desc', [V('2026-06-01', 3), V('2026-02-01', 4), V('2026-01-01', 5)], S[2]), on('multi-mixed', [V('2026-02-01', 6), V('2026-07-01', 7), V('2026-01-01', 8)], S[3]),
    on('tie-a', [V('2026-03-03', 9)], S[4]), on('tie-b', [V('2026-03-03', 10)], S[5]),
    mk('added-newest-but-old', [V('2024-01-01', 11)], { game: 'Apex Legends', streamer: S[6], addedDate: '2026-12-31' }), on('bad', [V('2026-02-30', 12)], S[7]),
    on('other-game', [V('2026-12-01', 13)], S[8], 'Minecraft'),
  ];
  const whoOf = (id) => fx.find((p) => p.id === id).streamer;
  const want = ['multi-mixed', 'multi-desc', 'tie-a', 'tie-b', 'old-single', 'added-newest-but-old', 'unknown', 'bad'].map(whoOf);
  const g = cardsOf(renderDetail('game', 'Apex Legends', fx)).map((c) => c.who);
  check('3a. ゲーム詳細: 格納順がばらばらの複数動画・同じ日付・登録日が新しいだけの古い動画・不明/不正な日付を正しく並べる(別のゲームは出ない)', g.join() === want.join(), g.join());
  const g2 = cardsOf(renderDetail('game', 'Apex Legends', fx.slice().reverse())).map((c) => c.who);
  check('3b. データの並びを逆にしても、日付の違うカードの順は同じ(同じ日付・不明同士だけ渡した順)', g2.slice(0, 2).join() === want.slice(0, 2).join() && g2.length === g.length && g2.indexOf(whoOf('tie-b')) < g2.indexOf(whoOf('tie-a')));
  // VTuber詳細: 同じVTuberの複数のゲームが、ゲームごとの1カードになって最新の公開日の新しい順
  const games = ['Apex Legends', 'Minecraft', 'VALORANT', 'マリオカート8 デラックス'];
  const sfx = [
    mk('a-old', [V('2025-01-01', 21)], { game: games[0], streamer: S[0] }), mk('b-new', [V('2026-05-05', 22), V('2025-02-02', 23)], { game: games[1], streamer: S[0] }),
    mk('c-unknown', [V('', 24)], { game: games[2], streamer: S[0] }), mk('d-mid', [V('2026-01-01', 25)], { game: games[3], streamer: S[0] }),
    mk('e-same-game', [V('2025-12-31', 26)], { game: games[1], streamer: S[0] }),
  ];
  const s = cardsOf(renderDetail('streamer', S[0], sfx)).map((c) => c.who);
  check('3c. VTuber詳細: 複数のゲームがゲームごとの1カードになり、最新の公開日の新しい順(不明は末尾)', s.join() === [games[1], games[3], games[0], games[2]].join(), s.join());
}

// ---- 期限切れの削除 → 復旧(架空のデータだけ。削除は本物の purge-expired-api-data.js の関数を、メモリ上の文字列に使う) ----
{
  const { purgeStandaloneText } = require('../purge-expired-api-data.js');
  const S = STREAMER_NAMES, G = 'Apex Legends', NOW = Date.parse('2027-03-01T00:00:00Z');
  const vid = (n) => 'fxpurge' + String(n).padStart(4, '0');
  // [id, 配信者, [[動画番号, 公開日], ...]]。A〜D は公開日の新しい順
  const src = [['fx-c', S[2], [[5, '2026-03-01']]], ['fx-a', S[0], [[1, '2026-01-01'], [2, '2026-06-01']]], ['fx-d', S[3], [[6, '2026-02-01']]], ['fx-b', S[1], [[3, '2026-05-01'], [4, '2026-01-02']]]];
  const text = 'const STANDALONE_PLAYS = [\n' + src.map(([id, who, vs]) => '  {\n    id: "' + id + '",\n    title: "' + id + '",\n    streamer: ' + JSON.stringify(who) + ',\n    game: "' + G + '",\n    genre: "other",\n    format: "' + (vs.length > 1 ? 'multi' : 'single') + '",\n    addedDate: "2026-01-01",\n    videos: [\n'
    + vs.map(([n, d]) => '      { title: "架空の題名' + n + '", url: "https://www.youtube.com/watch?v=' + vid(n) + '", publishedDate: "' + d + '" }').join(',\n') + '\n    ]\n  }').join(',\n') + '\n];\n';
  const load = (t) => { const c = {}; vm.createContext(c); vm.runInContext(t, c); return JSON.parse(JSON.stringify(vm.runInContext('STANDALONE_PLAYS', c))); };
  // expired は29日以上前に取得した動画、unknown は取得日時の記録が無い動画(猶予は終わっている)、それ以外は前日に取得した動画
  const purge = (expired, unknown) => { const items = {}; for (let n = 1; n <= 6; n++) if (!unknown.includes(n)) items[vid(n)] = expired.includes(n) ? '2027-01-31' : '2027-02-28'; return purgeStandaloneText(text, { graceStart: '2026-12-13', items }, NOW); };
  const order = (list) => cardsOf(renderDetail('game', G, list)).map((c) => c.who).join();
  const who = (...n) => n.map((i) => S[i]).join();
  const all = load(text), none = purge([], []);
  check('4a. 期限内なら何も削除されず、公開日の新しい順のまま', none.text === text && none.removed === 0 && order(all) === who(0, 1, 2, 3) && order(all) === expectedWho(all, 'game').join() && videoProblems(all).length === 0, order(all));
  const r = purge([2], [5]), cut = load(r.text);
  check('4b. 期限切れの1本と取得日時が不明の1本を削除: 正常な状態と判定し、残りの公開日は変わらない', r.removed === 2 && r.unknown === 1 && videoProblems(cut).length === 0
    && cut.flatMap((p) => p.videos).filter((v) => !('publishedDate' in v)).length === 2 && cut.flatMap((p) => p.videos).filter((v) => v.publishedDate).length === 4, JSON.stringify([r.removed, r.unknown, videoProblems(cut)]));
  check('4c. 削除後: 一部でも公開日の無いカードは末尾(登録順)、ほかは新しい順。カードは減らず、期待値の計算とも一致する', order(cut) === who(1, 3, 2, 0) && order(cut) === expectedWho(cut, 'game').join(), order(cut));
  const every = load(purge([1, 2, 3, 4, 5, 6], []).text);
  check('4d. 全動画が期限切れでも、全カードが登録順で残る', videoProblems(every).length === 0 && order(every) === who(2, 0, 3, 1) && order(every) === expectedWho(every, 'game').join(), order(every));
  const back = JSON.parse(JSON.stringify(cut)); back.forEach((p, i) => p.videos.forEach((v, k) => { v.publishedDate = all[i].videos[k].publishedDate; v.title = '取り直した題名'; }));
  check('4e. 取り直しに成功して公開日が戻ると、元の順に戻る', videoProblems(back).length === 0 && order(back) === who(0, 1, 2, 3), order(back));
  const broken = (f) => { const c = load(text); f(c[1].videos[1], c[1]); return videoProblems(c).length; };
  const cases = [['題名が残ったまま公開日だけ無い', (v) => { delete v.publishedDate; }], ['空文字', (v) => { v.publishedDate = ''; v.title = G + ' 実況'; }], ['null', (v) => { v.publishedDate = null; v.title = G + ' 実況'; }], ['形式違い', (v) => { v.publishedDate = '2026/06/01'; }],
    ['存在しない日付', (v) => { v.publishedDate = '2026-02-30'; }], ['別のゲーム名に置き換わった', (v) => { delete v.publishedDate; v.title = 'Minecraft 実況'; }], ['動画が消えた', (v, p) => { p.videos = []; }]];
  const missed = cases.filter(([, f]) => broken(f) !== 1).map((x) => x[0]);
  check('4f. 削除の形になっていない欠落・不正な日付・動画の消失(' + cases.length + '種類)は異常として検出する', missed.length === 0, missed.join(' / '));
}

console.log('\nPASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
