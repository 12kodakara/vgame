/**
 * ゲーム一覧のジャンル検索ロジック(QUALITY-13C-1: common.js の searchGames ほか)のテスト。ブラウザ不要。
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
for (const f of ['data-core.js', 'data-counts.js', 'common.js']) vm.runInContext(read(f), ctx, { filename: f });
const E = (e) => vm.runInContext(e, ctx);
const J = (e) => JSON.parse(JSON.stringify(E(e)));
const S = (o) => E('searchGames(' + JSON.stringify(o) + ')');
const names = (r) => r.matches.map((m) => m.g.name);
const GAMES = J('GAMES'), GENRES = J('GENRES');
const cnt = (n) => E('listingCountOfGame(' + JSON.stringify(n) + ')');
console.log('=== ジャンル検索ロジック(searchGames)テスト ===');

// ---- 件数 ----
const C = J('genreGameCounts()');
const indep = {}; GAMES.forEach((g) => { if (g.genre) indep[g.genre] = (indep[g.genre] || 0) + 1; });
check('1. 全作品1,033・設定済み1,032・未分類1(件数は GAMES から集計。独立計算と一致)', C.total === GAMES.length && GAMES.length === 1033 && C.unclassified === 1 && C.total - C.unclassified === 1032 && GENRES.every((g) => C.byGenre[g.id] === (indep[g.id] || 0)));
check('2. 代表件数 ホラー135・推理24・アクションRPG67・ソシャゲ32・MMO8', C.byGenre.horror === 135 && C.byGenre.mystery === 24 && C.byGenre.action_rpg === 67 && C.byGenre.social === 32 && C.byGenre.mmo === 8, JSON.stringify(C.byGenre));
check('3. ジャンル別件数の合計+未分類 = 全作品(重複計上・欠落なし)', Object.values(C.byGenre).reduce((a, b) => a + b, 0) + C.unclassified === C.total);
check('4. 集計は初回のみ(同じオブジェクトを再利用)', E('genreGameCounts() === genreGameCounts()'));

// ---- 18ジャンル全絞り込み ----
let allOk = true, detail = '';
for (const g of GENRES) {
  const r = S({ genre: g.id }); const exp = GAMES.filter((x) => x.genre === g.id).map((x) => x.name).sort();
  const got = names(r).sort();
  if (r.genre !== g.id || JSON.stringify(got) !== JSON.stringify(exp) || new Set(got).size !== got.length) { allOk = false; detail += g.id + ' '; }
}
check('5. 18ジャンルすべての絞り込み結果が GAMES の genre と完全一致(重複なし)', allOk && GENRES.length === 18, detail);
check('6. 未分類作品はジャンル指定のどれにも含まれない(その他にも入らない)', GENRES.every((g) => !names(S({ genre: g.id })).includes('たまごっちのプチプチおみせっち')) && C.byGenre.other === (indep.other || 0));
check('7. 通常検索(ジャンルなし)では未分類作品も対象', names(S({ q: 'たまごっちのプチプチ' })).includes('たまごっちのプチプチおみせっち') && S({}).matches.length === 1033);

// ---- 代表作品 ----
const rep = { '魔法少女ノ魔女裁判': 'mystery', '逆転裁判': 'mystery', 'ダンガンロンパ': 'mystery', 'ELDEN RING': 'action_rpg', '原神': 'social', 'FINAL FANTASY XIV': 'mmo', 'アスファルト9: Legends': 'racing' };
check('8. 代表作品が正しいジャンルの結果に入り、他ジャンルには入らない', Object.entries(rep).every(([n, id]) => names(S({ genre: id })).includes(n) && GENRES.filter((g) => g.id !== id).every((g) => !names(S({ genre: g.id })).includes(n))));

// ---- 入力の妥当性・公開制御 ----
check('9. 不正なジャンルIDは「指定なし」扱い(全件)', S({ genre: 'nope' }).genre === null && S({ genre: 'nope' }).matches.length === 1033 && S({ genre: '__proto__' }).matches.length === 1033 && S({ genre: 123 }).matches.length === 1033);
check('10. 18ID がすべて有効で、公開UI用(publicOnly)でも全て通る', GENRES.every((g) => E('normalizeGenreParam(' + JSON.stringify(g.id) + ')') === g.id) && GENRES.every((g) => E('normalizeGenreParam(' + JSON.stringify(g.id) + ', {publicOnly:true})') === g.id));
// pending による公開制御は、一部ジャンルに pending を付けたテスト用データで維持して検証する
{
  const ctx2 = vm.createContext(Object.assign({}, { console, localStorage: st, window: ctx.window, document: ctx.document }));
  const core = read('data-core.js').replace('{ id: "mystery", label: "推理", color: "mystery" }', '{ id: "mystery", label: "推理", color: "mystery", pending: true }').replace('{ id: "mmo", label: "MMO", color: "mmo" }', '{ id: "mmo", label: "MMO", color: "mmo", pending: true }');
  for (const [f, src] of [['data-core.js', core], ['data-counts.js', read('data-counts.js')], ['common.js', read('common.js')]]) vm.runInContext(src, ctx2, { filename: f });
  const E2 = (e) => vm.runInContext(e, ctx2);
  const pub2 = JSON.parse(JSON.stringify(E2('publicGenreIdsInUiOrder()')));
  check('10b. [pending テスト用データ] pending のジャンルは公開UIから外れ、内部では有効・URL指定は無効', pub2.length === 16 && !pub2.includes('mystery') && !pub2.includes('mmo') && E2('normalizeGenreParam("mystery")') === 'mystery' && E2('normalizeGenreParam("mystery", {publicOnly:true})') === null && E2('normalizeGenreParam("horror", {publicOnly:true})') === 'horror' && E2('searchGames({genre:"mystery"}).matches.length') === 24 && E2('displayGenreOf({game:"逆転裁判"}).hidden') === true && !E2('displayGenreOf({game:"原神"}).hidden'));
}
const pub = J('publicGenreIdsInUiOrder()');
check('11. 全18ジャンルが公開(pending なし)で、UI順に18種が並ぶ', pub.length === 18 && GENRES.every((g) => !g.pending) && pub.join() === J('GENRE_UI_ORDER').join());
check('12. UI順は18種・重複なし・全て GENRES に存在し、公開制御はフラグ(pending)だけを参照する', (() => {
  const order = J('GENRE_UI_ORDER');
  return order.length === 18 && new Set(order).size === 18 && order.every((id) => GENRES.some((g) => g.id === id)) && order.join() === 'action,action_rpg,rpg,fps,horror,mystery,adventure,puzzle,sim,sandbox,sports,racing,rhythm,party,romance,social,mmo,other' && /\.filter\(\(g\) => !g\.pending\)/.test(read('common.js'));
})());
check('13. GENRES の定義順・ID は不変(10種+新8種)', GENRES.map((g) => g.id).join() === 'action,fps,sandbox,rpg,horror,puzzle,racing,sports,sim,other,mystery,adventure,rhythm,party,social,action_rpg,romance,mmo');

// ---- キーワード AND ----
const q1 = S({ q: 'ダンガン' }), q1g = S({ q: 'ダンガン', genre: 'mystery' });
check('14. キーワード+ジャンルは AND(キーワード結果のうち当該ジャンルだけ)', q1.matches.length > 0 && q1g.matches.length > 0 && names(q1g).every((n) => names(q1).includes(n)) && names(q1).filter((n) => GAMES.find((g) => g.name === n).genre === 'mystery').sort().join() === names(q1g).sort().join());
check('15. ジャンルが違えば0件(キーワード×別ジャンル)', S({ q: 'ダンガンロンパ', genre: 'racing' }).matches.length === 0);
check('16. 結果0件でも例外なく空配列(存在しないキーワード)', S({ q: 'zzzzzz存在しない', genre: 'mystery' }).matches.length === 0);
check('17. ジャンル指定の解除で元の件数に戻る', S({ q: 'ダンガン', genre: 'mystery' }).matches.length <= q1.matches.length && S({ q: 'ダンガン', genre: null }).matches.length === q1.matches.length && S({ q: 'ダンガン', genre: '' }).matches.length === q1.matches.length);

// ---- 並び替え ----
const g0 = S({ genre: 'horror' });
check('18. ジャンルのみの既定は実況数の多い順', g0.sort === 'count' && g0.matches.every((m, i, a) => !i || cnt(a[i - 1].g.name) >= cnt(m.g.name)));
const gk = S({ genre: 'horror', sort: 'kana' });
check('19. 50音順(kana)で並ぶ・件数は同じ', gk.sort === 'kana' && gk.matches.length === g0.matches.length && gk.matches.every((m, i, a) => !i || (a[i - 1].g.kana || a[i - 1].g.name) <= (m.g.kana || m.g.name)));
check('20. キーワードなしの relevance は count に読み替える/不明なsortは既定', S({ genre: 'horror', sort: 'relevance' }).sort === 'count' && S({ genre: 'horror', sort: 'bogus' }).sort === 'count' && S({ q: 'マイクラ', sort: 'bogus' }).sort === 'relevance');
const rel = S({ q: 'ELDEN', genre: 'action_rpg' });
check('21. キーワードあり×ジャンルの関連度順は score 降順→実況数降順', rel.matches.every((m, i, a) => !i || a[i - 1].score > m.score || (a[i - 1].score === m.score && cnt(a[i - 1].g.name) >= cnt(m.g.name))));

// ---- 実況未登録・単発のみ ----
const zero = GAMES.filter((g) => cnt(g.name) === 0 && g.genre);
check('22. 実況未登録作品(' + zero.length + '件)もジャンル検索の対象', zero.length > 0 && zero.every((g) => names(S({ genre: g.genre })).includes(g.name)));
const ps = J('PLAYLIST_COUNTS_BY_GAME'), ss = J('STANDALONE_COUNTS_BY_GAME');
const saOnly = GAMES.filter((g) => !ps[g.name] && ss[g.name] && g.genre);
check('23. 単発実況のみの作品(' + saOnly.length + '件)もジャンル検索の対象', saOnly.length > 0 && saOnly.every((g) => names(S({ genre: g.genre })).includes(g.name)));

// ---- 既存検索への影響なし(旧 games.js の処理と同一結果) ----
const old = (q, sort) => { const nq = E('normalizeSearchText')(q); const m = GAMES.map((g) => ({ g, score: E('scoreGameForSearch')(g, nq) })).filter((x) => x.score > 0); if (sort === 'count') m.sort((a, b) => cnt(b.g.name) - cnt(a.g.name)); else m.sort((a, b) => b.score - a.score || cnt(b.g.name) - cnt(a.g.name)); return m.map((x) => x.g.name).join('|'); };
const qs = ['マイクラ', 'ポケモン', 'ゼルダ', 'Minecraft', 'FINAL FANTASY', 'ホラー', '逆転', 'a', 'ドラゴン クエスト'];
check('24. 既存のキーワード検索(関連度順・件数順)の結果が従来と完全一致', qs.every((q) => old(q, 'relevance') === names(S({ q, sort: 'relevance' })).join('|') && old(q, 'count') === names(S({ q, sort: 'count' })).join('|')));
const gjs = read('games.js');
check('25. games.js: searchGames 利用・公開ジャンルのみ受理・genre は pushState・genre_select はチップ操作の1か所だけ・新規通信なし', /searchGames\(\{ q: raw, genre: genre, sort: sortChoice/.test(gjs) && /normalizeGenreParam\(rawGenre, \{ publicOnly: true \}\)/.test(gjs) && /history\.pushState/.test(gjs) && (gjs.match(/trackEvent\("genre_select"/g) || []).length === 1 && /if \(next\) trackEvent\("genre_select", \{ genre: next, source_page: trackPageName\(\) \}\)/.test(gjs) && !/fetch\(|XMLHttpRequest/.test(gjs));
check('26. データ読み込みは data-core.js・data-counts.js のみ(ほかは consent.js・common.js・games.js)', (read('games.html').match(/<script src="[^"]+"/g) || []).join() === '<script src="data-core.js",<script src="data-counts.js",<script src="consent.js",<script src="common.js",<script src="games.js"');

// QUALITY-13E-1: ジャンル解除後に前の検索結果が残る不具合(.index-list が display:grid で hidden 属性に勝っていた)の回帰
const css = read('style.css');
check('28. [回帰] .index-list[hidden] は display:none(hidden でも隠れない不具合の再発防止)', /\.index-list\[hidden\][^{]*\{[^}]*display:\s*none/.test(css));
check('29. [回帰] games.js: 結果を畳むときは描画済みの一覧・件数も消す(hideResults を初期状態・0件で使用)', /function hideResults\(\) \{\s*resultsEl\.innerHTML = "";\s*resultsEl\.hidden = true;/.test(gjs) && (gjs.match(/hideResults\(\);/g) || []).length === 2);

// ---- 速度 ----
const t0 = process.hrtime.bigint(); for (let i = 0; i < 20; i++) S({ q: 'ドラ', genre: 'rpg' }); const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 20;
check('27. 1回の検索が十分速い(' + ms.toFixed(1) + 'ms/回 < 50ms)', ms < 50);

console.log('\nPASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
