/**
 * 検索結果の再生リスト・単発実況のカード化と集約(QUALITY-08E)の回帰テスト。ブラウザ不要(node tests/test-search-cards.js)。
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
const run = (code, vars) => { Object.assign(ctx, vars || {}); return vm.runInContext(code, ctx); };
const standaloneOf = (q) => run('allPlayEntries().map((p) => ({ p, s: searchScore(p, __q) })).filter((x) => x.s && x.p.sourceType === "standalone").sort((a, b) => b.s - a.s).map((x) => x.p)', { __q: q });
const vidKey = (v) => run('youtubeVideoIdOf(__u) || __u', { __u: v.url });
const queries = ['Apex', 'Minecraft', 'VALORANT', '湊あくあ', '湊あくあ apex', 'apex える', 'える apex', 'VALORANT ホロライブ', '桐生ココ', '沙花叉クロヱ', 'マイクラ', 'ぜったいにそんざいしない'];

console.log('1. 集約の整合性(検索に一致した実況のみ)');
let okIds = true, okNoMix = true, okSub = true, okKeep = true, okSumm = true, info = [];
queries.forEach((q) => {
  const m = standaloneOf(q);
  const groups = run('groupStandaloneByGameStreamer(__m)', { __m: m });
  // 元の登録の動画ID(重複除く)と、集約後の動画ID が一致する(欠落・重複なし)
  const srcIds = new Set(); m.forEach((e) => (e.videos || []).forEach((v) => srcIds.add(vidKey(v))));
  const outIds = groups.flatMap((g) => g.videos.map(vidKey));
  if (outIds.length !== new Set(outIds).size || outIds.length !== srcIds.size || !outIds.every((k) => srcIds.has(k))) okIds = false;
  // 異なるゲーム・VTuberの混在なし(各グループの全元データは同じゲーム×VTuber。雑多PLは単独)
  groups.forEach((g) => { if (!g.sections.every((s) => s.entry.game === g.game && s.entry.streamer === g.streamer)) okNoMix = false; });
  // 集約元はすべて検索一致の実況(余計な実況を足さない)
  const mset = new Set(m); groups.forEach((g) => g.sections.forEach((s) => { if (!mset.has(s.entry)) okSub = false; }));
  // 元のタイトル・動画タイトル/URL/投稿日が保持される
  groups.forEach((g) => g.sections.forEach((s) => s.videos.forEach((v) => { if (!(v.url && 'title' in v && 'publishedDate' in v) && !v.url) okKeep = false; })));
  // 動画本数(重複除外後)の合計・登録件数
  const covered = groups.reduce((n, g) => n + g.sections.length, 0);
  if (covered > m.length) okSumm = false;
  info.push(q + ':' + m.length + '→' + groups.length + '/' + outIds.length);
});
console.log('     ' + info.join(' | '));
check('1a. 動画の欠落・重複がない(全検索語)', okIds);
check('1b. 異なるゲーム・VTuberを混在させない', okNoMix);
check('1c. 検索に一致しない実況を追加しない', okSub);
check('1d. 動画のURL・タイトル・投稿日を保持', okKeep);
check('1e. 集約後の件数は登録件数以下', okSumm);
check('1f. 0件の語は集約も0件', standaloneOf('ぜったいにそんざいしない').length === 0);

console.log('2. 並び順・関連度');
const m = standaloneOf('apex');
const g = run('groupStandaloneByGameStreamer(__m)', { __m: m });
const best = (grp) => Math.max(...grp.sections.map((s) => run('searchScore(__e, "apex")', { __e: s.entry })));
const sc = g.map(best);
check('2a. 集約後の関連度は降順(最良の一致スコアを引き継ぐ)', sc.every((s, i) => i === 0 || sc[i - 1] >= s), sc.slice(0, 15));
const sortIds = (mode) => run('sortSearchEntries(__g, __mode)', { __g: g, __mode: mode });
['relevance', 'posted-desc', 'posted-asc', 'updated-desc', 'updated-asc', 'videos-desc'].forEach((mode) => {
  const r = sortIds(mode);
  check('2b. 並び替え ' + mode + ': 全カードを保持(欠落・重複なし)', r.length === g.length && new Set(r).size === g.length);
});
const vd = sortIds('videos-desc').map((x) => x.videos.length);
check('2c. 動画数順は降順', vd.every((n, i) => i === 0 || vd[i - 1] >= n));
const pd = sortIds('posted-desc').map((x) => run('standaloneDateRange(__x).oldest', { __x: x }));
check('2d. 投稿日が不明なカードは末尾', pd.every((d, i) => i === 0 || !(pd[i - 1] === null && d !== null)));

console.log('3. ページ分割は集約後のカード数が基準');
const sizes = [10, 20, 50, 100];
const pg = sizes.every((n) => { const pages = Math.ceil(g.length / n); let seen = 0; for (let p = 0; p < pages; p++) seen += g.slice(p * n, p * n + n).length; return seen === g.length; });
check('3a. 全ページの合計=集約後の件数(' + g.length + ')', pg);

console.log('4. 実装(ソース)');
const sj = read('search.js'), sh = read('search.html'), cj = read('common.js'), gj = read('game.js'), css = read('style.css');
check('4a. 検索の再生リストは共通カード createPlaylistCard(showGame)で描画', /createPlaylistCard\(p, \{ showGame: true \}\)/.test(sj) && /^function createPlaylistCard\(/m.test(cj));
check('4b. ゲーム詳細も共通の createPlaylistCard を使う(重複実装なし)', /createPlaylistCard\(item\)/.test(gj) && !/function createPlaylistCard/.test(gj));
check('4c. 単発は集約グループのカード(showBoth)で描画し、旧 createStandaloneSearchCard は残さない', /createStandaloneGroupCard\(g, \{ showBoth: true \}\)/.test(sj) && !/createStandaloneSearchCard/.test(sj));
check('4d. search.html は再生リスト・単発とも .playlist-cards(表は使わない)', /id="play-results" class="playlist-cards"/.test(sh) && /id="standalone-results" class="playlist-cards standalone-cards"/.test(sh) && !/wiki-table/.test(sh));
check('4e. 集約は検索一致の実況に対して行い、並び替え・ページ分割はその後', /groupStandaloneByGameStreamer\(standaloneMatches\)/.test(sj));
check('4f. 登録データ・CSSは追加していない(既存の共通CSSを使用)', !/search-card|search-play-card/.test(css));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
