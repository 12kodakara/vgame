/**
 * 検索候補の高速化(QUALITY-09E)の回帰テスト。ブラウザ不要(node tests/test-search-speed.js)。
 * 結果(順位・件数・重複抑制)は変えず、正規化結果の使い回しと先読みの条件だけを確認する。
 */
'use strict';
const fs = require('fs'); const path = require('path'); const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (n, ok, d) => { if (ok) { pass++; console.log('  [PASS] ' + n); } else { fail++; console.log('  [FAIL] ' + n + (d ? '\n         ' + String(d).slice(0, 300) : '')); } };
function stub() { return new Proxy(function () {}, { get: (t, k) => (k === 'length' ? 0 : stub()), apply: () => stub() }); }
const storage = { getItem: () => null, setItem() {}, removeItem() {} };
const ctx = { console, localStorage: storage, window: { __LIST_DATA_GENERATOR__: true, addEventListener() {}, location: { href: '' }, localStorage: storage },
  document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => stub(), body: null, head: stub() } };
vm.createContext(ctx);
for (const f of ['data-core.js', 'data-counts.js', 'data-playlists.js', 'data-standalone.js', 'common.js']) vm.runInContext(read(f), ctx, { filename: f });
const run = (code, v) => { Object.assign(ctx, v || {}); return vm.runInContext(code, ctx); };

console.log('1. 正規化結果の使い回し');
check('1a. gameSearchText は同じゲームなら同じ値を返す(キャッシュ)', run('gameSearchText("Apex Legends") === gameSearchText("Apex Legends")') === true && run('gameSearchText("Apex Legends").length') > 0);
check('1b. ゲーム・VTuberの索引は1件につき1度だけ作る(同じオブジェクトを返す)', run('gameSearchIndex(GAMES[0]) === gameSearchIndex(GAMES[0]) && streamerSearchIndex(STREAMERS[0]) === streamerSearchIndex(STREAMERS[0])') === true);
check('1c. 索引は従来の計算と同じ値(名前・読み・別名・事務所入りの全文)', run('(()=>{const g=GAMES.find(x=>x.aliases&&x.aliases.length)||GAMES[0];const i=gameSearchIndex(g);return i.nameNorm===normalizeSearchText(g.name)&&i.text===gameSearchText(g.name)&&i.alt.every(a=>a===normalizeSearchText(a))})()') === true);
check('1d. 候補の結果は従来と同じ(最大8件・優先順位・同一タイトルの再生リストは1件)', run('(()=>{const r=buildSearchSuggestions("apex",8);const t=r.filter(x=>x.type==="playlist").map(x=>x.label.normalize("NFKC").toLowerCase());return r.length<=8&&new Set(t).size===t.length&&r.every((x,i)=>i===0||r[i-1].score>=x.score)})()') === true);

console.log('2. 読み込み開始の条件(先読みしない)');
const c = read('common.js');
check('2a. トップページを開いただけでは data-playlists.js を読み込まない(無条件の先読みを持たない)', !/prefetchPlaylistsForSearch/.test(c) && (c.match(/loadPlaylistsData\(\)/g) || []).length >= 1 && !/requestIdleCallback\(\(\) => \{?\s*loadPlaylistsData/.test(c));
check('2b. 検索欄へのフォーカス・入力で読み込みを開始する(検索の意思が確認できた時点)', /input\.addEventListener\("focus", \(\) => \{\s*ensurePlaylistsForSuggest\(true\)/.test(c) && /input\.addEventListener\("input", \(\) => \{\s*ensurePlaylistsForSuggest\(\)/.test(c));
check('2c. データ節約設定・2G/3G では、フォーカスだけでは読み込まず入力してから読み込む', /function ensurePlaylistsForSuggest\(fromFocus\)[\s\S]{0,300}if \(fromFocus && isSavingData\(\)\) return;/.test(c));
const sv = (conn) => run('(()=>{globalThis.navigator={connection:__c};return isSavingData()})()', { __c: conn });
check('2d. isSavingData: saveData / 3g / 2g / slow-2g は true、4g・不明は false', sv({ saveData: true }) === true && sv({ effectiveType: '3g' }) === true && sv({ effectiveType: '2g' }) === true && sv({ effectiveType: 'slow-2g' }) === true && sv({ effectiveType: '4g' }) === false && sv(undefined) === false);
check('2e. 取得は loadPlaylistsData の共通の Promise を使うので、フォーカスと入力が重なっても1回だけ', /_playlistsDataPromise/.test(c) && (c.match(/script\.src = "data-playlists\.js"/g) || []).length === 1);
check('2f. 読み込み完了後の空き時間に、再生リスト候補の索引を作っておく(最初の入力で待たせない)', /_suggestInputsAttached\) runWhenIdle\(\(\) => searchSuggestPlaylistIndex\(\), 1500\)/.test(c));
check('2g. 取得に失敗したら Promise を捨てる(次に検索欄を触った時に読み直す)', /_playlistsDataPromise = null;\s*reject/.test(c));
console.log('\nPASS: ' + pass + '  FAIL: ' + fail); process.exit(fail ? 1 : 0);
