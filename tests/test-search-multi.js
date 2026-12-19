/**
 * 複数キーワード検索・表記揺れ(QUALITY-08B)の回帰テスト。ブラウザ不要(node tests/test-search-multi.js)。
 * 登録データ(再生リスト・単発実況)と照合する。単一キーワードは従来の searchScore と同じ結果になることも確認する。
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
for (const f of ['data-core.js', 'data-counts.js', 'data-playlists.js', 'data-standalone.js', 'common.js']) vm.runInContext(read(f), ctx, { filename: f });
const ev = (code, q) => { ctx.__q = q; return vm.runInContext(code, ctx); };
const norm = (s) => ev('normalizeSearchText(__q)', s);
const entries = vm.runInContext('allPlayEntries()', ctx);
const search = (q) => { ctx.__q = q; return vm.runInContext('allPlayEntries().map((p) => ({ p, score: searchScore(p, __q) })).filter((x) => x.score).sort((a, b) => b.score - a.score).map((x) => x.p)', ctx); };
const key = (p) => p.sourceType + ':' + p.title + '|' + p.streamer + '|' + p.game;
const keys = (q) => search(q).map(key);
const groupOf = (name) => (vm.runInContext('streamerByName', ctx)[name] || {}).group || '';

console.log('1. 語順に依存しない・すべての語を含む');
const a1 = keys('apex える'), a2 = keys('える apex'), a3 = keys('ＡＰＥＸ　える');
check('1a. 「apex える」は結果がある', a1.length > 0, a1.length);
check('1b. 「apex える」と「える apex」は同じ結果集合', JSON.stringify([...a1].sort()) === JSON.stringify([...a2].sort()), a1.length + ' vs ' + a2.length);
check('1c. 全角英数・全角スペースでも同じ結果集合', JSON.stringify([...a1].sort()) === JSON.stringify([...a3].sort()));
const hayOf = (p) => norm([p.game, ev('gameSearchText(__q)', p.game), p.title, p.streamer, groupOf(p.streamer)].concat((p.videos || []).map((v) => v.title)).join(' ')); // 単発実況は収録動画のタイトルも対象
check('1d. 結果はすべて両方の語を含む(ゲーム・タイトル・実況者・事務所のいずれか)', search('apex える').every((p) => hayOf(p).includes('apex') && hayOf(p).includes('える')));
const apexAll = new Set(keys('apex')), eruAll = new Set(keys('える'));
check('1e. 結果は「apex」の結果かつ「える」の結果の部分集合(語を足すと増えない)', a1.every((k) => apexAll.has(k) && eruAll.has(k)));
check('1f. 登録に無い組み合わせは0件(推測で表示しない)', search('apex ふぉーとないとぷれみあむ').length === 0 && search('apex zzzqqq').length === 0);

console.log('2. ゲーム名・実況者名・事務所名・複数語の組み合わせ');
const m1 = search('エルデンリング 兎田ぺこら');
check('2a. ゲーム名(読み)+VTuber名(エルデンリング 兎田ぺこら): 結果があり、すべてその実況者・ゲーム。登録の無い「マイクラ 兎田ぺこら」は0件', m1.length > 0 && m1.every((p) => p.streamer === '兎田ぺこら' && p.game === 'ELDEN RING') && search('マイクラ 兎田ぺこら').length === 0, m1.length);
const m2 = search('VALORANT ホロライブ');
check('2b. ゲーム名+事務所名(VALORANT ホロライブ): 結果があり、すべてVALORANTでホロライブ所属', m2.length > 0 && m2.every((p) => p.game === 'VALORANT' && groupOf(p.streamer).includes('ホロライブ')), m2.length);
const m3 = search('Apex Legends える');
check('2c. 正式名の途中で空白がある「Apex Legends える」も照合できる', m3.length > 0 && m3.every((p) => p.game === 'Apex Legends' && p.streamer === 'える'), m3.length);
const m4 = search('湊あくあ apex');
check('2d. 実況者名+ゲーム(湊あくあ apex): 湊あくあ×Apex の登録か、動画タイトルに湊あくあの名前がある Apex の単発実況だけを表示', m4.length > 0 && m4.every((p) => (p.streamer === '湊あくあ' && p.game === 'Apex Legends') || (p.sourceType === 'standalone' && p.videos.some((v) => /湊あくあ/.test(v.title)) && hayOf(p).includes('apex'))), m4.length);
check('2e. 再生リストと単発・専用再生リストなし実況の両方が対象', new Set(search('apex える').map((p) => p.sourceType)).size >= 1
  && entries.some((p) => p.sourceType === 'standalone') && search('エルデンリング 兎田ぺこら').concat(search('apex える'), search('VALORANT ホロライブ')).some((p) => p.sourceType === 'standalone'));

console.log('3. 表記揺れ(ヴァ/バ・ヴィ/ビ・ヴ/ブ・ヴェ/ベ・ヴォ/ボ)');
check('3a. ヴァ→ば・ヴィ→び・ヴ→ぶ・ヴェ→べ・ヴォ→ぼ', norm('ヴァ') === 'ば' && norm('ヴィ') === 'び' && norm('ヴ') === 'ぶ' && norm('ヴェ') === 'べ' && norm('ヴォ') === 'ぼ' && norm('ゔぁ') === 'ば');
check('3b. 全角・半角・大文字小文字・カタカナ/ひらがな・連続スペース', norm('ＶＡＬＯＲＡＮＴ') === 'valorant' && norm('ヴァロ') === norm('ばろ') && norm('  a  　b ') === 'a b');
const v1 = keys('ヴァロラント'), v2 = keys('バロラント'), v3 = keys('ばろらんと'), v4 = keys('VALORANT');
check('3c. ヴァロラント・バロラント・ばろらんとが同じ結果集合で、VALORANTと同じ', v1.length > 0 && JSON.stringify([...v1].sort()) === JSON.stringify([...v2].sort()) && JSON.stringify([...v1].sort()) === JSON.stringify([...v3].sort()) && JSON.stringify([...v1].sort()) === JSON.stringify([...v4].sort()), [v1.length, v2.length, v3.length, v4.length]);
check('3d. ゲーム検索(gameSearchText)でも「ヴァロラント」がVALORANTに一致', ev('gameSearchText("VALORANT")', '').includes(norm('ヴァロラント')));
const vaWord = ev('GAMES.filter((g) => gameSearchText(g.name).includes(normalizeSearchText("ヴ"))).length', '');
const buWord = ev('GAMES.filter((g) => gameSearchText(g.name).includes(normalizeSearchText("ブ"))).length', '');
check('3e. 「ヴ」の検索結果は「ブ」と同じ(表記揺れの範囲内で、それ以上は増えない)', vaWord === buWord, vaWord + ' vs ' + buWord);

console.log('4. 既存の単一キーワード検索・入力の扱い');
// 変更前の searchScore(単一語はこの結果と一致する)
const oldScore = (item, raw) => {
  const n = (v) => ev('normalizeSearchText(__q)', v); const q = n(raw); if (!q) return 0;
  const game = n(ev('gameSearchText(__q)', item.game)), gameName = n(item.game), title = n(item.title), streamer = n(item.streamer);
  if (gameName === q || streamer === q || title === q) return 100;
  if (gameName.startsWith(q) || streamer.startsWith(q) || title.startsWith(q)) return 80;
  if (game.includes(q)) return 70;
  if (title.includes(q) || streamer.includes(q)) return 60;
  return 0;
};
const singles = ['Apex', 'エーペックス', 'VALORANT', 'スプラ', 'マイクラ', 'Minecraft', '崩壊：スターレイル', 'ペルソナ5', '湊あくあ', 'あくあ', 'える', 'ポケモン', 'ELDEN RING', 'apex legends', 'ＡＰＥＸ'];
let same = true, bad = '';
singles.forEach((q) => { entries.forEach((p) => { ctx.__p = p; ctx.__q = q; const now = vm.runInContext('searchScore(__p, __q)', ctx); const old = oldScore(p, q); if (now !== old && !(old === 0 && now === 40 && p.sourceType === 'standalone' && hayOf(p).includes(ev('normalizeSearchText(__q)', q)))) { same = false; bad = q + ' ' + p.title; } }); });
check('4a. 単一語・語順どおりのフレーズ(15語×全実況)の点数が従来と一致(動画タイトルだけに一致した単発実況は、従来の結果より下の40点で加わる)', same, bad);
check('4b. 空白のみ・空文字は0点で、語に分解されない', entries.slice(0, 50).every((p) => { ctx.__p = p; ctx.__q = '   　 '; return vm.runInContext('searchScore(__p, __q)', ctx) === 0; }) && ev('searchTokens(normalizeSearchText(__q)).length', '  　 ') === 0);
check('4c. 複数語は従来のフレーズ一致(100/80/70/60点)を下回らず、語の組み合わせ一致は50点で下位', (() => { ctx.__p = entries.find((p) => p.game === 'Apex Legends' && p.streamer === 'える'); return vm.runInContext('searchScore(__p, "apex legends")', ctx) >= 60 && vm.runInContext('searchScore(__p, "える apex")', ctx) === 50; })());

console.log('5. ソース確認(search.js・singles.js・一覧の絞り込み)');
const sj = read('search.js').replace(/\r\n/g, '\n'), common = read('common.js').replace(/\r\n/g, '\n'), sg = read('singles.js');
check('5a. search.js のゲーム・VTuber検索も語のAND照合を使う', /scoreGameForSearch\(g, q, tokens\)/.test(sj) && /t\.length > 1 && matchesAllTokens\(text, t\)/.test(read('common.js')) && /tokens\.length > 1 && matchesAllTokens\(sx\.hayGroup, tokens\)/.test(sj) && /hayGroup: normalizeSearchText\(\[hay, s\.group\]/.test(read('common.js')));
check('5b. 再生リスト一覧・単発実況一覧の絞り込みも語のAND照合', /matchesAllTokens\(haystack, searchTokens\(q\)\)/.test(common) && /matchesAllTokens\(normalizeSearchText\(\[item\.title/.test(sg));
check('5c. マスターデータには検索用の正規化を入れていない(検索専用の正規化のみ)', !/foldVuSounds/.test(read('data-core.js')));

console.log('\nPASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
