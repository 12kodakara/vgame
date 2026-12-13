/**
 * ジャンル参照処理(QUALITY-13A-4C-3)のテスト。ブラウザ不要(node tests/test-genre-resolve.js)。
 * ゲームマスター(GAMES.genre)優先・未分類・互換フォールバック・pending公開制御・各画面の判定一致を確認する。
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (n, ok, d) => { if (ok) { pass++; console.log('  [PASS] ' + n); } else { fail++; console.log('  [FAIL] ' + n + (d ? '\n         ' + String(d).slice(0, 300) : '')); } };

const stub = () => new Proxy(function () {}, { get: (t, k) => (k === 'length' ? 0 : stub()), apply: () => stub() });
const st = { getItem: () => null, setItem() {}, removeItem() {} };
const ctx = { console, localStorage: st,
  window: { __LIST_DATA_GENERATOR__: true, addEventListener() {}, localStorage: st, location: { href: '' } },
  document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => stub(), body: null, head: stub() } };
vm.createContext(ctx);
for (const f of ['data-core.js', 'data-playlists.js', 'data-standalone.js', 'common.js', 'genre.js']) vm.runInContext(read(f), ctx, { filename: f });
const J = (e) => JSON.parse(JSON.stringify(vm.runInContext(e, ctx)));
const E = (e) => vm.runInContext(e, ctx);
console.log('=== ジャンル参照処理(ゲームマスター優先)テスト ===');

const gid = (game, entry) => E(`genreIdOfGame(${JSON.stringify(game)}, ${JSON.stringify(entry)})`);
// 代表作品(実際の登録名とマスターの設定値)
const reps = { '魔法少女ノ魔女裁判': 'mystery', '逆転裁判': 'mystery', 'ダンガンロンパ': 'mystery', 'ELDEN RING': 'action_rpg', '原神': 'social', 'FINAL FANTASY XIV': 'mmo', 'アスファルト9': 'racing' };
const GAMES = J('GAMES'), names = new Set(GAMES.map((g) => g.name));
for (const [n, id] of Object.entries(reps)) {
  const hit = [...names].filter((x) => x === n || x.startsWith(n))[0];
  check('代表作品 ' + n + ' → ' + id + (hit && hit !== n ? '(登録名 ' + hit + ')' : ''), hit && gid(hit, 'action') === id, hit + ':' + (hit && gid(hit, 'action')));
}
check('1. マスターの genre が旧 genre より優先される', gid('ELDEN RING', 'rpg') === 'action_rpg' && gid('ELDEN RING', undefined) === 'action_rpg');
check('2. 未分類作品(たまごっちのプチプチおみせっち)は旧 genre で分類されず null', gid('たまごっちのプチプチおみせっち', 'action') === null && gid('たまごっちのプチプチおみせっち', 'other') === null);
check('3. 未分類は other と区別される(null ≠ "other")', gid('たまごっちのプチプチおみせっち', 'other') !== 'other');
check('4. マスター未登録の作品は実況データの有効な genre を使う(互換)', gid('未登録のゲームXYZ', 'horror') === 'horror');
check('5. マスター未登録で genre が無効・無しなら未分類(null)', gid('未登録のゲームXYZ', 'nonexistent') === null && gid('未登録のゲームXYZ', undefined) === null);
check('6. あいまい名は別作品の genre を拾わない(完全一致のみ)', gid('ELDEN RIN', 'rpg') === 'rpg' && gid('elden ring', 'rpg') === 'rpg' && gid('ELDEN RING ', 'rpg') === 'rpg');
check('7. 不正な genre ID(マスター側)は未分類扱いで、マスター全件が有効', GAMES.every((g) => !g.genre || E('GENRE_ID_SET').has(g.genre)) && J('GENRES').length === 18);
check('7b. 全マスター genre が GENRES に存在(検証エラー検出用の確認)', GAMES.filter((g) => g.genre && !J('GENRES').some((x) => x.id === g.genre)).length === 0);

// 新ジャンルは内部では有効、画面には出ない
const disp = (game, g) => J(`displayGenreOf({game:${JSON.stringify(game)},genre:${JSON.stringify(g)}})`);
check('8. 新ジャンル作品も公開バッジが表示される(pending 解除後)', !disp('原神', 'action').hidden && disp('原神', 'action').label === 'ソシャゲ' && disp('ELDEN RING', 'rpg').label === 'アクションRPG');
check('9. 公開中ジャンル作品のバッジは通常表示', (() => { const d = disp('アスファルト9: Legends', 'action'); return gid('アスファルト9: Legends') === 'racing' && !d.hidden && d.label === 'レース'; })());
check('10. 未分類は hidden で other 表示にならない', disp('たまごっちのプチプチおみせっち', 'action').hidden === true);
check('11. 絞り込みの選択肢は pending を除く仕組みで、現在は18ジャンルすべて', (() => { const s = read('common.js'); return /GENRES\.filter\(\(g\) => !g\.pending\)/.test(s) && J('GENRES').filter((g) => !g.pending).length === 18; })());

// 再生リスト・単発実況・連続実況で判定が一致する
const PL = J('getAllPlaylists()'), SA = J('STANDALONE_PLAYS');
let mism = 0, both = 0;
const byGame = new Map();
for (const x of PL.concat(SA)) { const id = gid(x.game, x.genre); if (!byGame.has(x.game)) byGame.set(x.game, new Set()); byGame.get(x.game).add(id); }
for (const [, s] of byGame) { both++; if (s.size !== 1) mism++; }
check('12. 同じゲームは再生リスト・単発実況で常に同じ判定(' + both + '作品)', mism === 0, mism + '件不一致');
const grp = J('groupStandaloneByGameStreamer(STANDALONE_PLAYS)');
check('13. 単発実況グループの genre はマスター基準(または未分類 null)', Array.isArray(grp) && grp.every((g) => g.genre === gid(g.game, undefined) || (!names.has(g.game))) , '');

// 絞り込み・並び替え
const f = (items, genre) => J(`filterPlaylistsForList(${JSON.stringify(items)}, {genre:${JSON.stringify(genre)}}).items.length`);
const sample = [{ game: '原神', genre: 'action', title: 'a', streamer: 's' }, { game: 'アスファルト9: Legends', genre: 'action', title: 'b', streamer: 's' }];
check('14. 絞り込みはマスター基準(旧 genre が action でも racing で拾う)', f(sample, 'racing') === 1 && f(sample, 'action') === 0);
check('15. 新ジャンル作品も genre 指定なし(すべて)では残る', f(sample, '') === 2);
check('16. 未分類作品が通常検索・一覧から消えない', J(`filterPlaylistsForList([{game:'たまごっちのプチプチおみせっち',genre:'action',title:'t',streamer:'s'}], {}).items.length`) === 1);
check('17. 並び替え(ジャンル)はマスター基準で例外にならない', J(`sortByColumn(${JSON.stringify(sample)}, 'genre', 1).length`) === 2);

// genre.html(ホラー)
const gp = J('computeGenrePage(getAllPlaylists(), "horror")');
const horrorMaster = GAMES.filter((g) => g.genre === 'horror').length;
const withPl = new Set(PL.map((p) => p.game));
const expected = GAMES.filter((g) => g.genre === 'horror' && withPl.has(g.name)).length;
check('18. genre.html ホラー作品数 = マスターのホラーで再生リストがある作品(' + gp.stats.games + ' / マスター' + horrorMaster + ')', gp.stats.games === expected, gp.stats.games + ' vs ' + expected);
check('19. ホラー集計の作品は全てマスター上ホラー', gp.games.every(([n]) => (GAMES.find((g) => g.name === n) || {}).genre === 'horror'));

// 旧データ非破壊
check('20. 再生リスト・単発実況の genre 項目は残っている(書き換えなし)', PL.every((p) => 'genre' in p) && SA.every((p) => 'genre' in p));

console.log('\n結果: PASS ' + pass + ' / FAIL ' + fail);
process.exit(fail ? 1 : 0);
