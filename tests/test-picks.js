/**
 * 運営者おすすめ(data/picks.js)と、ranking.html・トップの「今週のおすすめゲーム」の回帰テスト(DISCOVER-187F-R)。ブラウザ不要。
 *   node tests/test-picks.js
 * 方針の確認: 動画数などの数値で選ばない / 未登録でも空白にならない / 実在しない id・ゲーム名は無視 / モックの値を実データとして残さない。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? '\n         ' + detail : '')); } }

// ---- 1. 実データ(data/picks.js) ----
const pctx = {}; vm.createContext(pctx); vm.runInContext(read('data/picks.js'), pctx, { filename: 'data/picks.js' });
const PICKS = JSON.parse(JSON.stringify(vm.runInContext('PICKS', pctx)));
check('1a. data/picks.js は version 1・playlists/games が配列', PICKS.version === 1 && Array.isArray(PICKS.playlists) && Array.isArray(PICKS.games));
check('1b. 実データのおすすめは運営者が選ぶまで空(モックの値を残さない)', PICKS.playlists.length === 0 && PICKS.games.length === 0);
check('1c. 登録されている id・ゲーム名(あれば)は実在し、重複しない', (() => {
  const c = {}; vm.createContext(c); vm.runInContext(read('data-core.js') + '\n' + read('data-playlists.js'), c);
  const ids = new Set(JSON.parse(JSON.stringify(vm.runInContext('PLAYLISTS', c))).map((p) => p.id));
  const names = new Set(JSON.parse(JSON.stringify(vm.runInContext('GAMES', c))).map((g) => g.name));
  const pi = PICKS.playlists.map((e) => e.id), gi = PICKS.games.map((e) => e.name);
  return pi.every((i) => ids.has(i)) && new Set(pi).size === pi.length && gi.every((n) => names.has(n)) && new Set(gi).size === gi.length;
})());

// ---- 2. ranking.js の resolvePickedPlaylists(モックのデータだけで検証) ----
const rctx = { console, window: undefined, typeof: undefined };
vm.createContext(rctx);
vm.runInContext(read('ranking.js'), rctx, { filename: 'ranking.js' });
const resolve = (picks, pls) => JSON.parse(JSON.stringify(vm.runInContext('resolvePickedPlaylists', rctx)(picks, pls)));
const mock = [{ id: 'a', title: 'A', videoCount: 5 }, { id: 'b', title: 'B', videoCount: 900 }, { id: 'c', title: 'C' }];
check('2a. 書いた順を保つ(動画数の多い順に並べ替えない)', JSON.stringify(resolve({ playlists: [{ id: 'a' }, { id: 'b' }] }, mock).map((p) => p.id)) === '["a","b"]'
  && JSON.stringify(resolve({ playlists: [{ id: 'b' }, { id: 'a' }] }, mock).map((p) => p.id)) === '["b","a"]');
check('2b. 実在しない id・重複・不正な行は無視する(表示が壊れない)', JSON.stringify(resolve({ playlists: [{ id: 'zzz' }, { id: 'a' }, { id: 'a' }, null, {}, { id: 3 }] }, mock).map((p) => p.id)) === '["a"]');
check('2c. 未登録・不正な picks は空配列(静的な入口をそのまま表示する)', resolve(null, mock).length === 0 && resolve({}, mock).length === 0 && resolve({ playlists: [] }, mock).length === 0 && resolve({ playlists: [{ id: 'a' }] }, []).length === 0);
check('2d. 一言(note)は運営者の文だけを使い、元データを書き換えない', (() => { const r = resolve({ playlists: [{ id: 'c', note: ' 一言 ' }] }, mock); return r[0].note === '一言' && !('note' in mock[2]); })());

// ---- 3. トップの weeklyPickedGames ----
const hctx = { console, window: undefined };
vm.createContext(hctx);
vm.runInContext(read('home.js'), hctx, { filename: 'home.js' });
const known = new Set(['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7']);
const weekly = (picks, ms) => JSON.parse(JSON.stringify(vm.runInContext('weeklyPickedGames', hctx)(picks, known, ms, 5)));
check('3a. 未登録は空(欄ごと非表示になる)', weekly({ games: [] }, Date.now()).length === 0 && weekly(null, Date.now()).length === 0);
check('3b. 5件以下はそのまま(書いた順・実在しない名前と重複は除く)', JSON.stringify(weekly({ games: [{ name: 'G3' }, { name: 'zz' }, { name: 'G1' }, { name: 'G3' }] }, Date.now()).map((e) => e.name)) === '["G3","G1"]');
const many = { games: ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7'].map((name) => ({ name })) };
const w1 = weekly(many, Date.UTC(2026, 11, 14)), w2 = weekly(many, Date.UTC(2026, 11, 21));
check('3c. 6件以上は週ごとに入れ替わり、5件を超えず、同じ週の中では変わらない', w1.length === 5 && w2.length === 5 && JSON.stringify(w1) !== JSON.stringify(w2) && JSON.stringify(weekly(many, Date.UTC(2026, 11, 15))) === JSON.stringify(weekly(many, Date.UTC(2026, 11, 16))));

// ---- 4. ページの構成・方針 ----
const html = read('ranking.html'), js = read('ranking.js'), home = read('home.js'), index = read('index.html');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
check('4a. ranking.html は data/picks.js → common.js → ranking.js の順で読み込み、data-playlists.js を初期読み込みしない', scripts.indexOf('data/picks.js') >= 0 && scripts.indexOf('data/picks.js') < scripts.indexOf('common.js') && scripts.indexOf('common.js') < scripts.indexOf('ranking.js') && !scripts.includes('data-playlists.js'), scripts.join(', '));
check('4b. 未登録でも空白にならない: 静的な入口(#picks-hub)が既定で表示、おすすめの表は hidden、入口にゲーム・VTuber・新着・再生リスト・単発・検索へのリンクがある',
  /<div id="picks-hub">/.test(html) && /<div id="picks-view" class="api-content" hidden>/.test(html) && ['games.html', 'streamers.html', 'new.html', 'playlists.html', 'singles.html', 'search.html'].every((p) => html.includes('href="' + p + '"')));
check('4c. ranking.js は動画数・人気度・順位を使わない(videoCount / popularity / calculatePopularity / sort / _rank がない)', !/videoCount|popularity|calculatePopularity|\.sort\(|_rank/.test(js.replace(/\/\*[\s\S]*?\*\//g, '')));
check('4d. 順位列・動画数列・更新日列を出さない(おすすめの表は5列。rank / showCount:false / showDate:false)', !/rank/.test(js.replace(/\/\*[\s\S]*?\*\//g, '')) && /showCount: false, showDate: false/.test(js) && (html.match(/<th>/g) || []).length === 5);
check('4e. タイトル・見出し・meta・og・twitter・GA の page_title が「おすすめ実況」で、旧「動画数の多い」の文言が残っていない',
  /<title>おすすめ実況 \| ぶいゲー<\/title>/.test(html) && /<h1 class="page-title">おすすめ実況<\/h1>/.test(html) && !/動画数の多い/.test(html) && (html.match(/おすすめ実況 \| ぶいゲー/g) || []).length >= 4);
check('4f. canonical・og:url は従来の ranking.html のまま(URL維持)・noindex ではない・sitemap に載っている', html.includes('<link rel="canonical" href="https://vgame-navi.jp/ranking.html">') && html.includes('content="https://vgame-navi.jp/ranking.html"') && !/noindex/.test(html) && read('sitemap.xml').includes('<loc>https://vgame-navi.jp/ranking.html</loc>'));
const navPages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html') && read(f).includes('href="ranking.html"'));
check('4g. ranking.html へのナビ文言はすべて「⭐ おすすめ実況」(' + navPages.length + 'ページ)で、旧「🏆 動画数の多い再生リスト」が無い',
  navPages.length >= 18 && navPages.every((f) => !read(f).includes('🏆 動画数の多い再生リスト')) && navPages.filter((f) => f !== 'ranking.html' && f !== 'search.html' && f !== 'singles.html' && f !== 'index.html').every((f) => read(f).includes('<a href="ranking.html">⭐ おすすめ実況</a>') || read(f).includes('⭐ おすすめ実況')), navPages.filter((f) => !read(f).includes('⭐ おすすめ実況')).join(','));
check('4h. トップの欄は hidden で始まり、home.js が運営者の登録があるときだけ表示する(旧「動画数の多いゲーム」の欄・データは無い)', /id="picked-games-section" hidden/.test(index) && /data\/picks\.js/.test(index) && !/動画数の多いゲーム/.test(index + home));
check('4i. 全ページのフッターに出所の注記を追加する(common.js の addSourceNote)・about.html に出所の説明がある・「YouTube上の動画数」と独自の登録件数を区別する',
  /function addSourceNote\(\)/.test(read('common.js')) && /YouTube から取得した情報です/.test(read('common.js')) && /id="about-sources"/.test(read('about.html')) && /YouTube上の動画数/.test(read('common.js')) && /YouTube(<wbr>)?動画数/.test(read('playlists.html')));
check('4j. build-public.ps1 は data/picks.js を公開物へコピーし、data-ranking.js をコピーしない・ワークフローも data-ranking.js を扱わない',
  /data\\picks\.js/.test(read('build-public.ps1')) && !/data-ranking/.test(read('build-public.ps1') + read('.github/workflows/home-data.yml') + read('.github/workflows/refresh-playlist-meta.yml') + read('check-site.ps1')));

console.log('');
console.log('PASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
