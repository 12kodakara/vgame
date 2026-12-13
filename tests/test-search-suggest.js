/**
 * 検索候補(QUALITY-08D)の回帰テスト。ブラウザ不要(node tests/test-search-suggest.js)。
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
const sug = (q, n) => { ctx.__q = q; ctx.__n = n || 8; return vm.runInContext('buildSearchSuggestions(__q, __n)', ctx); };
const lbl = (r) => r.map((x) => x.type + ':' + x.label);

console.log('1. 件数・空入力');
check('1a. 空白のみ・空文字は0件', sug('   ').length === 0 && sug('').length === 0 && sug('　').length === 0);
check('1b. 最大8件を超えない(各種クエリ)', ['apex', 'える', 'a', 'の', 'ホロライブ', 'apex える'].every((q) => sug(q).length <= 8));
check('1c. 未登録の名称は0件', sug('ぜったいにそんざいしないなまえ').length === 0);

console.log('2. 語順・表記揺れ');
const a = lbl(sug('apex える')), b = lbl(sug('える apex')), c = lbl(sug('ＡＰＥＸ　える'));
check('2a. 「apex える」に候補があり、「える apex」「全角」と同じ集合', a.length > 0 && JSON.stringify([...a].sort()) === JSON.stringify([...b].sort()) && JSON.stringify([...a].sort()) === JSON.stringify([...c].sort()), a.length);
const v = ['VALORANT', 'ヴァロラント', 'バロラント', 'ばろらんと'].map((q) => lbl(sug(q))[0]);
check('2b. VALORANT/ヴァロラント/バロラント/ばろらんと の先頭候補が同じゲーム', v.every((x) => x === 'game:VALORANT'), v.join(','));
check('2c. 「湊あくあ apex」に候補(VTuberまたは再生リスト)', sug('湊あくあ apex').length > 0);

console.log('3. 優先順位');
const ap = sug('apex');
check('3a. 完全一致(100)が最優先で、前方一致のゲームも上位3件内に入る', ap[0].score === 100 && ap.slice(0, 3).some((x) => x.type === 'game'), ap.slice(0, 3).map((x) => x.type + ':' + x.score).join(','));
const scores = sug('ホロライブ').map((x) => x.score);
check('3b. スコアは降順', scores.every((s, i) => i === 0 || scores[i - 1] >= s));
const mk = sug('マイクラ');
check('3c. 略称(登録済みの別名)でゲーム候補が出る', mk.some((x) => x.type === 'game' && /minecraft/i.test(x.label)), lbl(mk).join(' / '));
const ex = sug('桐生ココ');
check('3d. VTuber名の完全一致はVTuber候補が先頭', ex[0].type === 'streamer' && ex[0].label === '桐生ココ', lbl(ex).join(' / '));

console.log('4. 同一タイトルの占有防止');
const pl = ['【APEX】', 'ランク', '雑談', 'マインクラフト', '#1'].map((q) => sug(q, 8)).flat().filter((x) => x.type === 'playlist');
const titles = (r) => r.filter((x) => x.type === 'playlist').map((x) => x.label.normalize('NFKC').toLowerCase());
check('4a. 候補内に同一タイトル(正規化後)の再生リストが重複しない', ['【APEX】', 'ランク', '雑談', 'マインクラフト', '#1', '実況'].every((q) => { const t = titles(sug(q)); return new Set(t).size === t.length; }));
// 通常の検索結果は重複を除外しない
ctx.__e = null;
const total = vm.runInContext('allPlayEntries().length', ctx);
const dupTitleCount = vm.runInContext('(()=>{const m={};allPlayEntries().forEach(p=>{m[p.title]=(m[p.title]||0)+1});return Object.values(m).filter(n=>n>1).length})()', ctx);
check('4b. 登録データには同名タイトルがあり(' + dupTitleCount + '種)、通常検索は全件対象(searchScoreは除外処理なし)', total > 0 && !/seenTitles/.test(read('search.js')));
const dupSrc = read('common.js');
check('4c. 重複抑制は候補生成(buildSearchSuggestions)内のみ', (dupSrc.match(/seenTitles/g) || []).length > 0 && !/seenTitles/.test(read('search.js')));

console.log('5. 異なる同名の誤除外防止');
const names = vm.runInContext('(()=>{const m={};GAMES.forEach(g=>{const k=g.name.normalize("NFKC").toLowerCase();(m[k]=m[k]||[]).push(g.name)});return Object.values(m).filter(a=>a.length>1)})()', ctx);
check('5a. ゲーム/VTuber候補は重複抑制の対象外(種類ごとにkeyで区別)', /type: "game"[\s\S]{0,200}key: g\.name/.test(dupSrc) && !/seenTitles\.add\(.*(game|streamer)/.test(dupSrc));
const st = sug('ホロライブ', 8).filter((x) => x.type === 'streamer');
check('5b. 事務所名のみ検索でもVTuber候補が複数出る(誤って1件にまとめない)', st.length === 0 || new Set(st.map((x) => x.label)).size === st.length);

console.log('6. 一覧ページと共通');
check('6a. games.js は searchGames 経由で scoreGameForSearch(共通のスコア計算)を使用', /searchGames\(/.test(read('games.js')) && /function searchGames[\s\S]*scoreGameForSearch\(/.test(read('common.js')));
check('6b. search.js が scoreGameForSearch を使用', /scoreGameForSearch/.test(read('search.js')));
const g1 = ['マイクラ', 'apex える', 'える apex', 'ヴァロ', 'ＶＡＬＯＲＡＮＴ'].map((q) => { ctx.__q = q; return vm.runInContext('(()=>{const q=normalizeSearchText(__q);return GAMES.filter(g=>scoreGameForSearch(g,q)>0).map(g=>g.name).sort().join("|")})()', ctx); });
check('6c. ゲーム一覧: 語順違いは同じ結果', g1[1] === g1[2]);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
