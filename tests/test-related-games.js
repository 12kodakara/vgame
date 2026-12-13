/**
 * 関連ゲームの選定(QUALITY-06B)の回帰テスト。ブラウザ不要(node tests/test-related-games.js)。
 *   1. 小さな合成データで、共通実況者数・重複排除・コサイン類似度・ジャンル/シリーズ補正・単発実況・少数実況者・表示順の安定性を確認
 *   2. 実データ全ゲーム: 生成済み data/games の related を、テスト内の独立した実装(総当たり)と照合し、性質(重複・自己・件数・偶然の一致)を確認
 *   3. game.js: ランダム表示・並べ替えをしない
 */
'use strict';
const fs = require('fs'); const path = require('path'); const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (n, ok, d) => { if (ok) { pass++; console.log('  [PASS] ' + n); } else { fail++; console.log('  [FAIL] ' + n + (d ? '\n         ' + String(d).slice(0, 400) : '')); } };
function stub() { return new Proxy(function () {}, { get: (t, k) => (k === 'length' ? 0 : stub()), apply: () => stub() }); }
const storage = { getItem: () => null, setItem() {}, removeItem() {} };
const ctx = { console, localStorage: storage, window: { __LIST_DATA_GENERATOR__: true, addEventListener() {}, location: { href: '' }, localStorage: storage },
  document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => stub(), body: null, head: stub() } };
vm.createContext(ctx);
for (const f of ['data-core.js', 'data-playlists.js', 'data-standalone.js', 'common.js']) vm.runInContext(read(f), ctx, { filename: f });
const build = vm.runInContext('buildRelatedGamesIndex', ctx), rel = vm.runInContext('relatedGamesOf', ctx);
const names = (idx, g, n) => rel(idx, g, n).map((x) => x[0]);
const pl = (game, streamer, genre) => ({ game, streamer, genre: genre || 'rpg' });

console.log('1. 選定ロジック(合成データ)');
// 実況者の重複排除: 同じ実況者の複数の再生リスト・単発実況は1人
let idx = build([pl('A', 's1'), pl('A', 's1'), pl('A', 's2'), pl('B', 's1'), pl('B', 's1'), pl('B', 's1')], [{ game: 'B', streamer: 's1', genre: 'rpg' }], []);
check('1a. 同じ実況者の複数実況は1人として数える(掲載件数は実況の数)', idx.sets.get('B').size === 1 && idx.listing.get('B') === 4 && idx.sets.get('A').size === 2);
// コサイン類似度: 共通数が同じでも、候補の実況者が少ないほうが上
idx = build([pl('A', 's1'), pl('A', 's2'), pl('B', 's1'), pl('B', 's2'), pl('B', 's3'), pl('B', 's4'), pl('C', 's1'), pl('C', 's2')], [], []);
check('1b. 共通実況者数が同じなら、候補の実況者が少ない(割合が高い)ゲームが上(C → B)', JSON.stringify(names(idx, 'A')) === '["C","B"]');
// 件数の多い人気ゲームに偏らない: 共通3名・実況者100名の B より、共通2名・実況者2名の C が上
const many = []; for (let i = 0; i < 100; i++) many.push(pl('B', 'b' + i));
idx = build([pl('A', 's1'), pl('A', 's2'), pl('A', 's3'), pl('B', 's1'), pl('B', 's2'), pl('B', 's3'), pl('C', 's1'), pl('C', 's2')].concat(many), [], []);
check('1c. 実況者の多い人気ゲームは、共通実況者が多くても割合が低ければ上位にならない', names(idx, 'A')[0] === 'C' && names(idx, 'A').includes('B'));
// ジャンル補正
idx = build([pl('A', 's1', 'fps'), pl('A', 's2', 'fps'), pl('X', 's1', 'rpg'), pl('X', 's2', 'rpg'), pl('Y', 's1', 'fps'), pl('Y', 's2', 'fps')], [], []);
check('1d. 同じジャンル(1.5倍)が、同スコアの別ジャンルより上(Y → X)', JSON.stringify(names(idx, 'A')) === '["Y","X"]');
idx = build([pl('A', 's1', 'other'), pl('X', 's1', 'rpg'), pl('Z', 's1', 'other')], [], []);
check('1e. ジャンル「その他」同士は同ジャンル扱いにしない(Z に加点しない → 掲載件数・名前順)', JSON.stringify(names(idx, 'A')) === '["X","Z"]' && !idx.genreOf.has('A'));
// シリーズ補正
const games = [{ name: 'A', series: 'ABCシリーズ' }, { name: 'S', series: 'ABCシリーズ' }, { name: 'P', series: 'Nintendoのゲーム' }, { name: 'Q', series: 'Nintendoのゲーム' }, { name: 'A2', series: 'Nintendoのゲーム' }];
idx = build([pl('A', 's1', 'rpg'), pl('A', 's2', 'rpg'), pl('S', 's1', 'action'), pl('S', 's2', 'action'), pl('T', 's1', 'rpg'), pl('T', 's2', 'rpg')], [], games);
check('1f. 同じシリーズ(2倍)は、同ジャンル(1.5倍)だけの候補より上(S → T)', JSON.stringify(names(idx, 'A')) === '["S","T"]');
idx = build([pl('P', 's1', 'rpg'), pl('Q', 's1', 'action'), pl('R', 's1', 'rpg')], [], games);
check('1g. 「◯◯のゲーム」(会社のまとまり)はシリーズ補正しない(Q に加点せず R が上)・タイトルの部分一致で判定しない', names(idx, 'P')[0] === 'R' && !idx.seriesOf.has('P'));
idx = build([pl('A', 's1', 'rpg'), pl('AB', 's1', 'action'), pl('S', 's1', 'action')], [], [{ name: 'A', series: 'ABCシリーズ' }, { name: 'S', series: 'ABCシリーズ' }, { name: 'AB', series: '' }]);
check('1h. 名前が似ていてもシリーズの登録が無ければ補正しない(AB より S が上)', names(idx, 'A')[0] === 'S');
// 補正の重複: 同ジャンル かつ 同シリーズ は掛け合わせる(1.5 × 2 = 3)。同ジャンルだけ・同シリーズだけの候補より上
idx = build([pl('A', 's1', 'rpg'), pl('A', 's2', 'rpg'), pl('B', 's1', 'rpg'), pl('B', 's2', 'rpg'), pl('B', 's3', 'rpg'), pl('C', 's1', 'action'), pl('C', 's2', 'action')], [], [{ name: 'A', series: 'Zシリーズ' }, { name: 'B', series: 'Zシリーズ' }, { name: 'C', series: 'Zシリーズ' }]);
check('1i. 同ジャンルかつ同シリーズ(×3)は、同シリーズだけ(×2)より、割合がやや低くても上(B → C)', JSON.stringify(names(idx, 'A')) === '["B","C"]');
// 単発実況の反映
idx = build([pl('A', 's1'), pl('X', 's9')], [{ game: 'A', streamer: 's2', genre: 'rpg' }, { game: 'Y', streamer: 's2', genre: 'rpg' }], []);
check('1j. 単発実況の実況者も数える(再生リストが無いゲームが候補になり、単発のみのゲームにも関連が出る)', JSON.stringify(names(idx, 'A')) === '["Y"]' && JSON.stringify(names(idx, 'Y')) === '["A"]');
// 少数実況者
const five = ['s1', 's2', 's3', 's4', 's5'].map((s) => pl('A', s));
idx = build(five.concat([pl('B', 's1'), pl('C', 's1'), pl('C', 's2')]), [], []);
check('1k. 実況者5組以上のゲームでは、共通1名だけの候補(B)を偶然の一致として除く。共通2名の C は残す', JSON.stringify(names(idx, 'A')) === '["C"]');
idx = build(five.concat([pl('B', 's1')]), [], [{ name: 'A', series: 'Zシリーズ' }, { name: 'B', series: 'Zシリーズ' }]);
check('1l. 共通1名でも同じシリーズなら除かない', JSON.stringify(names(idx, 'A')) === '["B"]');
idx = build([pl('A', 's1'), pl('A', 's2'), pl('B', 's1')], [], []);
check('1m. 実況者4組以下のゲームは共通1名でも候補にする(少数実況者のゲームを不当に除外しない)', JSON.stringify(names(idx, 'A')) === '["B"]' && JSON.stringify(names(idx, 'B')) === '["A"]');
// 自己・上限・候補なし
const wide = [pl('A', 's1')]; for (let i = 0; i < 20; i++) wide.push(pl('G' + String(i).padStart(2, '0'), 's1'));
idx = build(wide, [], []);
check('1n. 対象ゲーム自身は含まない・最大9件・候補が無ければ空', !names(idx, 'A').includes('A') && names(idx, 'A').length === 9 && rel(idx, 'A', 6).length === 6 && rel(idx, 'NONE').length === 0 && rel(build([pl('Solo', 's1')], [], []), 'Solo').length === 0);
// 表示順の安定性
const data1 = [pl('A', 's1'), pl('A', 's2'), pl('B', 's1'), pl('B', 's2'), pl('C', 's1'), pl('C', 's2'), pl('D', 's1'), pl('D', 's2')];
const r1 = JSON.stringify(rel(build(data1, [], []), 'A')), r2 = JSON.stringify(rel(build(data1.slice().reverse(), [], []), 'A'));
check('1o. 同点でも順序が安定(入力順に依存しない。掲載件数→ゲーム名の文字コード順)・繰り返しても同じ', r1 === r2 && r1 === JSON.stringify(rel(build(data1, [], []), 'A')) && JSON.parse(r1).map((x) => x[0]).join() === 'B,C,D');
// 件数の表示は掲載件数(再生リスト+単発実況)
idx = build([pl('A', 's1'), pl('B', 's1'), pl('B', 's2')], [{ game: 'B', streamer: 's1', genre: 'rpg' }], []);
check('1p. 表示する件数は、そのゲーム自身の掲載件数(再生リスト+単発実況。他ゲームの共有実況者の再生リスト数ではない)', JSON.stringify(rel(idx, 'A')) === '[["B",3]]');

console.log('2. 実データ全ゲーム');
const PLAYLISTS = vm.runInContext('PLAYLISTS', ctx), STANDALONE = vm.runInContext('STANDALONE_PLAYS', ctx), GAMES = vm.runInContext('GAMES', ctx);
// 独立した実装(総当たり。common.js の関数は使わない)
const S = {}, N = {}, GE = {};
for (const p of PLAYLISTS.concat(STANDALONE)) { (S[p.game] = S[p.game] || new Set()).add(p.streamer); N[p.game] = (N[p.game] || 0) + 1; const gm = GAMES.find((y) => y.name === p.game); const gid = gm ? (gm.genre || null) : (p.genre || null); /* ジャンルはゲームマスターが正 */ if (gid) (GE[p.game] = GE[p.game] || {})[gid] = ((GE[p.game] || {})[gid] || 0) + 1; }
const genreOf = (g) => { if (!GE[g]) return null; const e = Object.entries(GE[g]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]; return e === 'other' ? null : e; };
const seriesOf = (g) => { const x = GAMES.find((y) => y.name === g); return x && x.series && !/のゲーム$/.test(x.series) ? x.series : null; };
function brute(g) {
  const A = S[g], res = [];
  for (const h of Object.keys(S)) {
    if (h === g) continue;
    const k = [...A].filter((s) => S[h].has(s)).length;
    if (!k) continue;
    const ss = seriesOf(g) && seriesOf(g) === seriesOf(h), sg = genreOf(g) && genreOf(g) === genreOf(h);
    if (A.size >= 5 && k === 1 && !ss) continue;
    res.push({ h, sc: Math.round(k / Math.sqrt(A.size * S[h].size) * (sg ? 1.5 : 1) * (ss ? 2 : 1) * 1e9), n: N[h], k });
  }
  res.sort((a, b) => b.sc - a.sc || b.n - a.n || (a.h < b.h ? -1 : 1));
  return res.slice(0, 9).map((x) => [x.h, x.n]);
}
const shards = {};
for (let i = 0; i < 64; i++) {
  const box = {}; const c = { registerDetailShard: (k, n, v, e) => { box.e = e; } }; vm.createContext(c);
  vm.runInContext(read('data/games/' + String(i).padStart(2, '0') + '.js'), c); Object.assign(shards, JSON.parse(JSON.stringify(box.e)));
}
const gamesAll = Object.keys(S);
const mism = gamesAll.filter((g) => JSON.stringify(brute(g)) !== JSON.stringify((shards[g] || {}).related));
check('2a. 全' + gamesAll.length + 'ゲームの生成済み related が、独立した総当たり実装の結果と完全に一致', mism.length === 0, mism.slice(0, 5).join(', '));
const bad = [];
for (const g of gamesAll) {
  const r = shards[g].related, ns = r.map((x) => x[0]);
  if (new Set(ns).size !== ns.length) bad.push(g + ': 重複');
  if (ns.includes(g)) bad.push(g + ': 自己');
  if (r.length > 9) bad.push(g + ': 件数超過');
  if (r.some(([n, c]) => !S[n] || c !== N[n])) bad.push(g + ': 掲載件数が不一致/実況なし');
  if (S[g].size >= 5) for (const n of ns) { const k = [...S[g]].filter((s) => S[n].has(s)).length; if (k < 2 && !(seriesOf(g) && seriesOf(g) === seriesOf(n))) bad.push(g + ': 偶然の一致 ' + n); }
}
check('2b. 全ゲーム: 重複なし・自己なし・最大9件・件数は掲載件数と一致・実況のあるゲームのみ・偶然の一致を含まない', bad.length === 0, bad.slice(0, 5).join(', '));
const standaloneOnly = gamesAll.filter((g) => !PLAYLISTS.some((p) => p.game === g));
check('2c. 単発実況のみのゲーム(' + standaloneOnly.length + '件)すべてに関連ゲームが出る', standaloneOnly.length > 0 && standaloneOnly.every((g) => shards[g].related.length > 0), standaloneOnly.filter((g) => !shards[g].related.length).slice(0, 5).join(', '));
const emptyCount = gamesAll.filter((g) => !shards[g].related.length).length;
check('2d. 関連ゲームが空のゲームは全体の1%未満(' + emptyCount + '/' + gamesAll.length + ')。空なら見出しごと表示しない', emptyCount / gamesAll.length < 0.01 && /relatedSection && relatedList && relatedGames\.length/.test(read('game.js')));
const apex = shards['Apex Legends'].related.slice(0, 6).map((x) => x[0]);
check('2e. Apex Legends: 同ジャンル(FPS)の VALORANT・スプラトゥーン3・Overwatch が上位6に入り、パワフルプロ野球・Detroit は入らない',
  ['VALORANT', 'スプラトゥーン3', 'Overwatch'].every((g) => apex.includes(g)) && !apex.includes('パワフルプロ野球') && !apex.includes('Detroit: Become Human'), apex.join(','));
const p5 = shards['ペルソナ5 ザ・ロイヤル'].related.slice(0, 4).map((x) => x[0]);
check('2f. ペルソナ5 ザ・ロイヤル: 上位は同じペルソナシリーズの作品', p5.every((g) => seriesOf(g) === 'ペルソナシリーズ'), p5.join(','));

console.log('3. game.js');
const js = read('game.js');
const relBlock = js.slice(js.indexOf('// ---------- 関連ゲーム ----------'), js.indexOf('// ---------- ジャンル別ページへの入口'));
check('3a. 関連ゲームはランダム表示・並べ替えをしない(生成済みの順序をそのまま使う)', relBlock.length > 100 && !/Math\.random|\.sort\(|shuffle/.test(relBlock), relBlock.slice(0, 80));
check('3b. 先頭固定(まとめ版・収録作品)を除き、生成済みの関連ゲームを最大6件表示', /relatedCandidates\.filter\(\(x\) => !collectionLinks\.some\(\(c\) => c\.name === x\.name\)\)\.slice\(0, 6\)/.test(js));
console.log(`PASS: ${pass}  FAIL: ${fail}`); process.exit(fail ? 1 : 0);
