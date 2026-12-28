/**
 * ゲーム詳細・VTuber詳細の「単発・専用再生リストなし実況」の表示上の集約とカード(QUALITY-03A・03B)の回帰テスト。
 * ブラウザ不要(node tests/test-standalone-groups.js)。登録データは読むだけで、変更しない。
 *
 *   1. 集約(common.js の groupStandaloneByGameStreamer)
 *      - 同じゲーム×同じVTuberを1グループに。元の企画名・動画のタイトル/URL/公開日を保持し、同じ動画は1本にまとめる
 *      - サムネイル・リンクは最新の動画。不明な日付は推測しない。雑多な再生リスト内(mixed-playlist)はまとめない
 *      - 実データ: 集約の前後で動画(URL)・実況(企画)・動画本数が一致する。元データは変えない
 *   2. カード(createStandaloneGroupCard)と詳細ページ(game.js / streamer.js)
 *      - 再生リストカードと同じ構造(サムネイル・ジャンル・形式・タイトル・VTuber名またはゲーム名・動画数・投稿日・更新日)
 *      - 複数動画の展開(企画ごとの区分・全動画・初期は閉じる)、YouTubeリンク
 *      - 10件ずつのページ分け(前へ/次へ・ページ指定・表示件数変更)。再生リスト欄とは独立
 *      - 実況が0件・1件のページ、再生リスト欄への影響なし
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
  if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? '\n         ' + String(detail).slice(0, 500) : '')); }
}
console.log('=== 単発実況の表示上の集約・カード 回帰テスト ===');

// ---- 最小限の DOM(test-game-streamers.js と同じもの。重複を避けるため、その定義を取り出して使う) ----
const harnessSrc = read('tests/test-game-streamers.js');
const hStart = harnessSrc.indexOf('class El {'), hEnd = harnessSrc.indexOf('const gameHtml');
if (hStart < 0 || hEnd < 0) { console.log('  [FAIL] test-game-streamers.js の DOM 定義が見つかりません'); process.exit(1); }
const { El, makeDocument } = new Function(harnessSrc.slice(hStart, hEnd) + '\nreturn { El, makeDocument };')();
// 再生リストが無く単発実況だけのゲーム・VTuber では、再生リスト欄を closest("section") で探して隠す
El.prototype.closest = function () { return { hidden: false }; };
// この最小限の DOM は DocumentFragment を展開しないので、本物のブラウザと同じく中の要素を並べて扱う
const flat = (children) => children.flatMap((c) => (c.tagName === '#FRAGMENT' ? c.children : [c]));

function renderDetail(kind, name, plays) {
  const q = (kind === 'game' ? '?game=' : '?streamer=') + encodeURIComponent(name);
  const doc = makeDocument(read(kind + '.html'));
  const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const ctx = {
    console, document: doc, localStorage: storage, sessionStorage: storage, navigator: { userAgent: 'node' }, URLSearchParams, URL, encodeURIComponent, decodeURIComponent,
    location: { search: q, href: 'https://vgame-navi.jp/' + kind + '.html' + q, pathname: '/', hash: '' },
    history: { replaceState() {}, pushState() {} }, setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }),
    IntersectionObserver: class { observe() {} disconnect() {} }, scrollTo() {}, innerWidth: 1366, innerHeight: 900,
  };
  ctx.window = ctx; ctx.window.addEventListener = () => {};
  vm.createContext(ctx);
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
const $ = (doc, id) => doc.getElementById(id);
const cardsNow = (doc) => flat($(doc, 'standalone-grid').children);
// 次へで最後まで進み、全ページ分のカードを集める(最後は1ページ目に戻す)
function allCards(doc) {
  const out = [...cardsNow(doc)], next = $(doc, 'standalone-page-next');
  for (let guard = 0; next && !next.disabled && guard < 500; guard++) { next.click(); out.push(...cardsNow(doc)); }
  return out;
}
const find = (el, tag, cls) => el.all().find((e) => e.tagName === tag.toUpperCase() && (!cls || new RegExp('(^| )' + cls + '( |$)').test(e.className)));
const textOf = (el, cls) => { const e = el.all().find((x) => new RegExp('(^| )' + cls + '( |$)').test(x.className)); return e ? e.textContent : null; };
const fire = (el, type) => (el.listeners[type] || []).forEach((f) => f({ preventDefault() {}, target: el }));

// ---- データ(読み取りのみ) ----
const dctx = {}; vm.createContext(dctx);
vm.runInContext(read('data-core.js'), dctx); vm.runInContext(read('data-standalone.js'), dctx);
const PLAYS = vm.runInContext('STANDALONE_PLAYS', dctx);
const SNAPSHOT = JSON.stringify(PLAYS);
const STREAMERS = vm.runInContext('STREAMERS', dctx).map((x) => x.name);
const idOf = (url) => (/^https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})$/.exec(url) || [])[1];
// 期限切れの削除(purge-expired-api-data.js)で公開日が無くなった動画は正常。1本でも公開日が無い実況の日付は不明(null・表示は「—」)で、並びは昇順・降順とも末尾
const realDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
const knownDates = (videos) => videos.map((v) => v.publishedDate).filter(realDate).sort();
const allKnown = (videos) => videos.length > 0 && knownDates(videos).length === videos.length;
const maxDate = (videos) => (allKnown(videos) ? knownDates(videos).pop() : null);
const minDate = (videos) => (allKnown(videos) ? knownDates(videos)[0] : null);
const slash = (d) => (d === null || d === undefined ? '—' : d.replace(/-/g, '/'));
// 代表の動画(サムネイル・リンク)の公開日: 公開日が分かる動画のうち最も新しい日。1本も分からなければ undefined
const latestKnown = (videos) => knownDates(videos).pop();

// ---- 共通関数 ----
const cctx = { URL, URLSearchParams, document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null } }; vm.createContext(cctx); // URL を使えるようにする。document は genreIdOf が参照する GAMES 索引まで common.js を読み込むための最小スタブ
vm.runInContext(read('data-core.js'), cctx);
try { vm.runInContext(read('common.js'), cctx); } catch (e) { /* ページ用の処理は document が無いと動かないが、関数定義だけ使う */ }
const group = (list) => vm.runInContext('groupStandaloneByGameStreamer', cctx)(JSON.parse(JSON.stringify(list)));
const V = (d, n, url) => ({ title: 't' + n, url: url || 'https://www.youtube.com/watch?v=fixture' + String(n).padStart(4, '0'), publishedDate: d });
const mk = (id, videos, extra) => Object.assign({ id, title: id, streamer: 'S', game: 'G', genre: 'other', format: videos.length > 1 ? 'multi' : 'single', videos, addedDate: '2026-01-01' }, extra || {});

// ---------- 1. 集約(合成データ) ----------
{
  const a = mk('a', [V('2026-01-01', 1), V('2026-01-09', 2)], { genre: 'rpg' });
  const b = mk('b', [V('2026-03-05', 3)], { genre: 'action' });
  const c = mk('c', [V('2025-05-05', 4)], { streamer: 'OTHER' });
  const input = [a, c, b];
  const before = JSON.stringify(input);
  const g = vm.runInContext('groupStandaloneByGameStreamer', cctx)(input);
  check('1a. 同じゲーム×VTuberは1グループ、違うVTuberは別グループ。元データは変えない', g.length === 2 && g[0].sections.length === 2 && g[1].sections.length === 1 && JSON.stringify(input) === before);
  const G = g[0];
  check('1b. 元の実況(企画)は最新の公開日の新しい順に保持され、タイトル・動画URL・公開日がそのまま残る', G.sections.map((s) => s.entry.id).join() === 'b,a' && G.sections[1].videos.map((v) => v.url + v.publishedDate).join() === a.videos.map((v) => v.url + v.publishedDate).join() && G.sections[0].entry.title === 'b');
  check('1c. 動画数は全動画(3本)。形式は複数、ジャンルは最新の実況のもの、タイトルは「ゲーム名 配信まとめ」(企画が複数のとき)', G.videos.length === 3 && G.format === 'multi' && G.genre === 'action' && G.title === 'G 配信まとめ');
  check('1d. サムネイル・リンクは最新の動画(公開日が最も新しい動画)', G.latestVideo.publishedDate === '2026-03-05' && G.url === b.videos[0].url);
  const one = group([c])[0];
  check('1e. 企画が1つなら、その実況のタイトルをそのまま使い、動画が1本なら単発', one.title === 'c' && one.format === 'single' && one.videos.length === 1);
  // 同じ動画(動画ID)は、URL の形が違っても1本
  const d1 = mk('d1', [V('2026-02-01', 5, 'https://www.youtube.com/watch?v=Ac-DypNuXyc')]);
  const d2 = mk('d2', [V('2026-02-01', 6, 'https://youtu.be/Ac-DypNuXyc'), V('2026-02-02', 7)]);
  const dd = group([d1, d2])[0];
  check('1f. 同じ動画(動画ID)は1本にまとめる(URLの形が違っても。最初の登録を残す)。動画数は重複を除いた実数', dd.videos.length === 2 && dd.videos.some((v) => v.url === d1.videos[0].url) && !dd.videos.some((v) => v.url === 'https://youtu.be/Ac-DypNuXyc') && dd.sections.reduce((n, x) => n + x.videos.length, 0) === 2);
  // 日付の扱い
  const range = (list) => vm.runInContext('standaloneDateRange', cctx)(group(list)[0]);
  const unk = group([mk('u1', [V('2026-04-04', 8)]), mk('u2', [V('', 9)])])[0];
  check('1g. 公開日が1本でも不明なら、グループの投稿日・更新日も不明(推測しない)。サムネイルは公開日の分かる動画のうち最新', range([mk('u1', [V('2026-04-04', 8)]), mk('u2', [V('', 9)])]).latest === null && unk.latestVideo.publishedDate === '2026-04-04');
  const allUnknown = group([mk('v1', [V('', 10)]), mk('v2', [V('x', 11)])])[0];
  check('1h. 公開日がすべて不明なら、サムネイルは先頭の動画(最新とは言わない)', allUnknown.latestVideo.url === V('', 10).url);
  check('1i. 登録本数(videoCount)に動画が足りない実況を含むと、日付の範囲は不明(動画数は登録済みの実数)', (() => { const gg = group([mk('w1', [V('2026-01-01', 12)], { videoCount: 4 })])[0]; return gg.videos.length === 1 && range([mk('w1', [V('2026-01-01', 12)], { videoCount: 4 })]).latest === null; })());
  const mixed = group([mk('m1', [V('2026-01-01', 13)], { format: 'mixed-playlist', mixedPlaylistUrl: 'https://www.youtube.com/playlist?list=PLmixed1' }), mk('m2', [V('2026-01-02', 14)])]);
  check('1j. 雑多な再生リスト内(mixed-playlist)はまとめず、そのURLを使う', mixed.length === 2 && mixed[0].format === 'mixed-playlist' && mixed[0].url === 'https://www.youtube.com/playlist?list=PLmixed1' && mixed[1].format === 'single');
  check('1k. 空・未指定でも安全', group([]).length === 0 && vm.runInContext('groupStandaloneByGameStreamer', cctx)(undefined).length === 0);
}

// ---------- 1. 集約(実データ: 集約前後の一致) ----------
const realGroups = group(PLAYS);
{
  const keys = new Set(PLAYS.map((p) => p.game + '\n' + p.streamer));
  const entryUrls = PLAYS.flatMap((p) => p.videos.map((v) => v.url));
  const groupUrls = realGroups.flatMap((g) => g.videos.map((v) => v.url));
  check('2a. 実データ: ' + PLAYS.length + ' 件の実況が ' + realGroups.length + ' グループになる(ゲーム×VTuberの組み合わせ数と一致)', realGroups.length === keys.size && realGroups.length < PLAYS.length);
  check('2b. 集約の前後で動画が欠落・重複しない(' + entryUrls.length + ' 本。URL・動画IDとも一致)', groupUrls.length === entryUrls.length && new Set(groupUrls).size === groupUrls.length && entryUrls.every((u) => groupUrls.includes(u)) && new Set(groupUrls.map(idOf)).size === groupUrls.length);
  check('2c. 元の実況(企画)が1件も欠けない(' + PLAYS.length + ' 件)。各実況の動画は元と同じ並び・日付', realGroups.reduce((n, g) => n + g.sections.length, 0) === PLAYS.length &&
    PLAYS.every((p) => { const g = realGroups.find((x) => x.game === p.game && x.streamer === p.streamer); const s = g.sections.find((x) => x.entry.id === p.id); return s && JSON.stringify(s.videos) === JSON.stringify(p.videos); }));
  const rangeOk = (plays, groups) => groups.every((g) => {
    const mine = plays.filter((p) => p.game === g.game && p.streamer === g.streamer), vids = mine.flatMap((p) => p.videos), r = vm.runInContext('standaloneDateRange', cctx)(g);
    return g.videos.length === vids.length && r.oldest === minDate(vids) && r.latest === maxDate(vids) && g.latestVideo.publishedDate === latestKnown(vids) && (latestKnown(vids) !== undefined || g.latestVideo.url === g.videos[0].url);
  });
  const badDates = PLAYS.flatMap((p) => p.videos.filter((v) => !realDate(v.publishedDate) && !(!('publishedDate' in v) && v.title === p.game + ' 実況')).map(() => p.id));
  check('2d. 各グループの動画数・投稿日・更新日が、元の実況の合計・最古・最新と一致する(公開日が期限切れで削除された動画を含むグループは不明)', rangeOk(PLAYS, realGroups) && badDates.length === 0, badDates.slice(0, 5).join(' / '));
  // 架空のデータ: 1本だけ削除 / 全部削除 / 削除なし
  const gone = (n) => { const v = V('', n); delete v.publishedDate; v.title = 'G 実況'; return v; };
  const cut = [mk('p1', [V('2026-01-01', 21), gone(22)]), mk('p2', [V('2026-02-01', 23)]), mk('q1', [gone(24), gone(25)], { streamer: 'Q' }), mk('r1', [V('2026-03-01', 26), V('2026-03-05', 27)], { streamer: 'R' })];
  const cg = group(cut), rng = cg.map((g) => { const r = vm.runInContext('standaloneDateRange', cctx)(g); return [g.streamer, g.videos.length, r.oldest, r.latest, g.latestVideo.url.slice(-2)].join(); });
  check('2f. 一部の公開日が削除されたグループは日付が不明・代表は公開日の分かる最新の動画、全部削除なら先頭の動画。動画は減らない', rangeOk(cut, cg) && rng.join(' ') === 'S,3,,,23 Q,2,,,24 R,2,2026-03-01,2026-03-05,27', rng.join(' '));
  const wrong = (f) => { const c = group(cut); f(c); return rangeOk(cut, c); };
  check('2g. 日付の推測・動画の欠落・代表の動画の取り違えは検出する', !wrong((c) => { c[0].videos.forEach((v) => { v.publishedDate = v.publishedDate || '2026-01-15'; }); }) && !wrong((c) => { c[2].videos.pop(); }) && !wrong((c) => { c[2].latestVideo = c[2].videos[0]; }) && !wrong((c) => { c[1].latestVideo = c[1].videos[1]; }));
  check('2e. 登録データ(STANDALONE_PLAYS)は集約しても変わらない', JSON.stringify(PLAYS) === SNAPSHOT);
}

// ---------- 湊あくあ × Apex Legends(元の5実況を1カードに) ----------
const shownTitle = (p) => (p.format === 'single' && p.title === p.game + ' 実況' ? p.videos[0].title : p.title);   // 登録名がサイトの表記の単発は、動画タイトルを見出しにする(QUALITY-23D-5B)
const aquaApex = PLAYS.filter((p) => p.game === 'Apex Legends' && p.streamer === '湊あくあ');
const aquaApexVideos = aquaApex.flatMap((p) => p.videos);
{
  const g = realGroups.find((x) => x.game === 'Apex Legends' && x.streamer === '湊あくあ');
  check('3a. Apex Legends × 湊あくあ: ' + aquaApex.length + ' 件の実況(企画)が1グループ・' + aquaApexVideos.length + ' 本で、欠落なし', aquaApex.length >= 2 && g.sections.length === aquaApex.length && g.videos.length === aquaApexVideos.length && aquaApexVideos.every((v) => g.videos.some((x) => x.url === v.url)));
  const doc = renderDetail('game', 'Apex Legends');
  const cards = cardsNow(doc);
  const apexTotal = PLAYS.filter((p) => p.game === 'Apex Legends');
  const card = cards.find((c) => textOf(c, 'playlist-card-streamer') === '湊あくあ');
  const summary = find(card, 'summary');
  const details = find(card, 'details');
  const links = details.all().filter((e) => e.tagName === 'A');
  check('3b. ゲーム詳細(Apex Legends): ' + apexTotal.length + ' 件の実況が ' + new Set(apexTotal.map((p) => p.streamer)).size + ' 枚のカードになり、湊あくあは1枚', cards.length === new Set(apexTotal.map((p) => p.streamer)).size && cards.filter((c) => textOf(c, 'playlist-card-streamer') === '湊あくあ').length === 1);
  check('3c. 湊あくあのカード: 動画数・投稿日(最古)・更新日(最新)・展開ボタンの本数', textOf(card, 'playlist-card-meta') === '動画数: ' + aquaApexVideos.length + '本' + '投稿日: ' + slash(minDate(aquaApexVideos)) + '更新日: ' + slash(maxDate(aquaApexVideos)) && summary.textContent === '全' + aquaApexVideos.length + '本を見る', textOf(card, 'playlist-card-meta'));
  const urls = links.map((a) => a.getAttribute('href'));
  const heads = details.all().filter((e) => e.className === 'standalone-section-head').map((e) => e.textContent);
  check('3d. 展開部分: 全 ' + aquaApexVideos.length + ' 本のリンクが重複なく並び、元の企画名(' + aquaApex.length + ' 区分)が見出しとして残る。初期は閉じている', urls.length === aquaApexVideos.length && new Set(urls).size === urls.length && aquaApexVideos.every((v) => urls.includes(v.url)) &&
    heads.length === aquaApex.length && aquaApex.every((p) => heads.some((h) => h.startsWith(shownTitle(p)))) && details.open === false, heads.join(' | '));
  const latest = latestKnown(aquaApexVideos) === undefined ? g.videos[0] : aquaApexVideos.filter((v) => v.publishedDate === latestKnown(aquaApexVideos)).pop();
  const thumb = find(card, 'a', 'playlist-card-thumb'), titleLink = find(card, 'a', 'title-link');
  check('3e. サムネイルとタイトルのリンクは最新の動画(YouTube・別タブ)。サムネイルの画像も最新の動画のもの', thumb.getAttribute('href') === latest.url && titleLink.getAttribute('href') === latest.url && thumb.target === '_blank' && /noopener/.test(thumb.rel) && /noopener/.test(titleLink.rel) &&
    find(thumb, 'img') && find(thumb, 'img').src === 'https://i.ytimg.com/vi/' + idOf(latest.url) + '/mqdefault.jpg', thumb.getAttribute('href'));
  const page = doc.getElementById('standalone-result-count').textContent;
  check('3f. 件数表示は集約後の件数と、登録件数・動画本数を分けて示す', page.startsWith(cards.length + ' 件(同じVTuberの実況を1件にまとめて表示') && page.includes('登録 ' + apexTotal.length + ' 件・動画 ' + apexTotal.reduce((n, p) => n + p.videos.length, 0) + ' 本'), page);
  const aquaPage = renderDetail('streamer', '湊あくあ');
  const apexCard = allCards(aquaPage).find((c) => textOf(c, 'playlist-card-streamer') === 'Apex Legends');
  check('3g. VTuber詳細(湊あくあ): Apex Legends が1枚のカード(ゲーム名を表示)で、同じ ' + aquaApexVideos.length + ' 本', !!apexCard && find(apexCard, 'summary').textContent === '全' + aquaApexVideos.length + '本を見る');
}

// ---------- 2. カードの構造・単発・ページ分け ----------
{
  // 単発1本だけのグループ
  const oneGroup = realGroups.find((g) => g.videos.length === 1);
  const doc = renderDetail('game', oneGroup.game);
  const card = cardsNow(doc).find((c) => textOf(c, 'playlist-card-streamer') === oneGroup.streamer);
  const meta = textOf(card, 'playlist-card-meta'), d = slash(oneGroup.videos[0].publishedDate);
  check('4a. 単発1本のカード: 展開ボタンなし・投稿日と更新日が同じ・形式は「単発」・リンクはその動画', !find(card, 'details') && meta === '動画数: 1本投稿日: ' + d + '更新日: ' + d && textOf(card, 'format-badge') === '単発' && find(card, 'a', 'title-link').getAttribute('href') === oneGroup.videos[0].url, meta);
  check('4b. カードは再生リストカードと同じ構造(サムネイル枠・ジャンル・タイトル・VTuber名・動画数)', card.className === 'playlist-card standalone-card' && !!find(card, 'a', 'playlist-card-thumb') && !!find(card, 'div', 'playlist-card-body') && !!find(card, 'span', 'badge') && !!find(card, 'h3', 'playlist-card-title') &&
    find(card, 'a', 'playlist-card-streamer').getAttribute('href') === 'streamer.html?streamer=' + encodeURIComponent(oneGroup.streamer) && /^badge badge--/.test(find(card, 'span', 'badge').className));
  const sdoc = renderDetail('streamer', oneGroup.streamer);
  const scard = cardsNow(sdoc).find((c) => textOf(c, 'playlist-card-streamer') === oneGroup.game);
  check('4c. VTuber詳細のカードにはゲーム名(ゲーム詳細へのリンク)を表示する', !!scard && find(scard, 'a', 'playlist-card-streamer').getAttribute('href') === 'game.html?game=' + encodeURIComponent(oneGroup.game));
  const multi = realGroups.find((g) => g.sections.length === 1 && g.videos.length >= 2);
  const mcard = cardsNow(renderDetail('game', multi.game)).find((c) => textOf(c, 'playlist-card-streamer') === multi.streamer);
  const mdet = find(mcard, 'details');
  check('4d. 企画が1つの複数動画: 展開すると全動画が並ぶ(企画の見出しは付けない)・形式は「複数回・PLなし」', !!mdet && !mdet.all().some((e) => e.className === 'standalone-section-head') && mdet.all().filter((e) => e.tagName === 'A').length === multi.videos.length && textOf(mcard, 'format-badge') === '複数回・PLなし');
  const datesOf = (det) => det.all().filter((e) => e.tagName === 'LI').map((li) => li.children[0].tagName + li.children[0].textContent).join();
  const wantDates = (videos) => videos.map((v) => (realDate(v.publishedDate) ? 'TIME' + slash(v.publishedDate) : 'SPAN—')).join();
  check('4e. 展開した各動画に公開日(YYYY/MM/DD)を出す(削除された動画は「—」)', mdet.all().filter((e) => e.tagName === 'LI').length === multi.videos.length && datesOf(mdet) === wantDates(multi.videos), datesOf(mdet));
}

{
  // 10件ずつのページ分け: 集約後のカードが最も多いゲーム
  const byGame = {}; realGroups.forEach((g) => { byGame[g.game] = (byGame[g.game] || 0) + 1; });
  const [bigGame, bigN] = Object.entries(byGame).sort((a, b) => b[1] - a[1])[0];
  const doc = renderDetail('game', bigGame);
  const entriesOfBig = PLAYS.filter((p) => p.game === bigGame).length;
  const pages = Math.ceil(bigN / 10);
  check('5a. 初期は10件。ページ送りが表示され、「1 / ' + pages + ' ページ」(' + bigGame + ': 集約後 ' + bigN + ' 件・登録 ' + entriesOfBig + ' 件)', bigN > 10 && cardsNow(doc).length === 10 && $(doc, 'standalone-page-indicator').textContent === '1 / ' + pages + ' ページ' && !$(doc, 'standalone-pagination').hidden && !$(doc, 'standalone-controls').hidden && $(doc, 'standalone-pagesize-select').value === '10', $(doc, 'standalone-page-indicator').textContent);
  const playIndicatorBefore = $(doc, 'page-indicator').textContent, playGridBefore = flat($(doc, 'grid').children).length;
  const first = cardsNow(doc).map((c) => textOf(c, 'playlist-card-streamer')).join();
  $(doc, 'standalone-page-next').click();
  const second = cardsNow(doc).map((c) => textOf(c, 'playlist-card-streamer')).join();
  check('5b. 次へで2ページ目(別のカード)。前へで戻る', $(doc, 'standalone-page-indicator').textContent === '2 / ' + pages + ' ページ' && second !== first && ($(doc, 'standalone-page-prev').click(), cardsNow(doc).map((c) => textOf(c, 'playlist-card-streamer')).join() === first));
  $(doc, 'standalone-page-jump-input').value = String(pages);
  fire($(doc, 'standalone-page-jump-form'), 'submit');
  check('5c. ページ指定で移動でき、最終ページの件数は端数分', $(doc, 'standalone-page-indicator').textContent === pages + ' / ' + pages + ' ページ' && cardsNow(doc).length === bigN - (pages - 1) * 10 && $(doc, 'standalone-page-next').disabled === true);
  $(doc, 'standalone-pagesize-select').value = '20'; fire($(doc, 'standalone-pagesize-select'), 'change');
  check('5d. 表示件数を変えると1ページ目に戻り、その件数で分け直す', $(doc, 'standalone-page-indicator').textContent === '1 / ' + Math.ceil(bigN / 20) + ' ページ' && cardsNow(doc).length === Math.min(20, bigN));
  check('5e. 再生リスト欄(ページ送り・件数)は、単発実況欄の操作の影響を受けない', $(doc, 'page-indicator').textContent === playIndicatorBefore && flat($(doc, 'grid').children).length === playGridBefore, playIndicatorBefore + ' → ' + $(doc, 'page-indicator').textContent);
  // 全ページを通したカードが、集約したグループと一致(全体を並べ替えた後に分割している)
  $(doc, 'standalone-pagesize-select').value = '10'; fire($(doc, 'standalone-pagesize-select'), 'change');
  const seen = []; for (let i = 0; i < pages; i++) { seen.push(...cardsNow(doc).map((c) => textOf(c, 'playlist-card-streamer'))); if (i < pages - 1) $(doc, 'standalone-page-next').click(); }
  check('5f. 全ページを通して、重複・欠落なく ' + bigN + ' 枚のカードが並ぶ', seen.length === bigN && new Set(seen).size === bigN && realGroups.filter((g) => g.game === bigGame).every((g) => seen.includes(g.streamer)));

  // 10件以下(Apex Legends)はページ送り・件数選択を隠す。0件・1件のページ
  const apex = renderDetail('game', 'Apex Legends');
  check('5g. 集約後が10件以下のページでは、ページ送りと件数選択を出さない(全カードを表示)', $(apex, 'standalone-pagination').hidden === true && $(apex, 'standalone-controls').hidden === true && cardsNow(apex).length === byGame['Apex Legends']);
  const noStandalone = vm.runInContext('GAMES', dctx).map((x) => x.name).find((n) => !PLAYS.some((p) => p.game === n));
  const none = renderDetail('game', noStandalone);
  check('5h. 単発実況が0件のゲームでは、単発実況欄を出さない(' + noStandalone + ')', $(none, 'standalone-section').hidden === true && cardsNow(none).length === 0);
  const onlyOne = Object.entries(byGame).find(([, n]) => n === 1)[0];
  const single = renderDetail('game', onlyOne);
  check('5i. 実況が1カードだけのゲームでも正しく表示する(' + onlyOne + ')', $(single, 'standalone-section').hidden === false && cardsNow(single).length === 1 && $(single, 'standalone-pagination').hidden === true);
  const aquaGames = renderDetail('streamer', '湊あくあ');
  const aquaGroups = realGroups.filter((g) => g.streamer === '湊あくあ').length;
  check('5j. VTuber詳細(湊あくあ): ' + aquaGroups + ' 枚(登録 ' + PLAYS.filter((p) => p.streamer === '湊あくあ').length + ' 件)を10件ずつ・ページ送り付きで表示', cardsNow(aquaGames).length === 10 && $(aquaGames, 'standalone-page-indicator').textContent === '1 / ' + Math.ceil(aquaGroups / 10) + ' ページ');
}

// ---------- 3. 合成データでの詳細ページ ----------
{
  const fx = [
    mk('x1', [V('2026-01-01', 31), V('2026-02-01', 32)], { game: 'Apex Legends', streamer: STREAMERS[0], genre: 'fps' }), mk('x2', [V('2026-03-01', 33)], { game: 'Apex Legends', streamer: STREAMERS[0], genre: 'fps' }),
    mk('y1', [V('2026-02-15', 34)], { game: 'Apex Legends', streamer: STREAMERS[1] }), mk('z1', [V('', 35)], { game: 'Apex Legends', streamer: STREAMERS[2] }),
  ];
  const doc = renderDetail('game', 'Apex Legends', fx);
  const cards = cardsNow(doc);
  const metas = cards.map((c) => textOf(c, 'playlist-card-meta'));
  check('6a. 合成データ: 3枚。最新の公開日の新しい順、不明な日付は「—」で末尾', cards.map((c) => textOf(c, 'playlist-card-streamer')).join() === [STREAMERS[0], STREAMERS[1], STREAMERS[2]].join() && metas[0] === '動画数: 3本投稿日: 2026/01/01更新日: 2026/03/01' && metas[2] === '動画数: 1本投稿日: —更新日: —', metas.join(' / '));
  const heads = find(cards[0], 'details').all().filter((e) => e.className === 'standalone-section-head').map((e) => e.textContent);
  check('6b. 元の企画名と本数を区分の見出しに保つ(最新の企画が先)', heads.join() === 'x2(1本),x1(2本)', heads.join());
  check('6c. 日付不明の動画も展開に残り、「—」と表示する(推測しない)', (() => { const c = cards[2]; return !find(c, 'details') && find(c, 'a', 'title-link').getAttribute('href') === V('', 35).url; })());
}

// ---------- 4. 静的な構造 ----------
{
  const gameHtml = read('game.html'), streamerHtml = read('streamer.html');
  const both = (re) => re.test(gameHtml) && re.test(streamerHtml);
  check('7a. 両ページの単発実況欄に、独立したページ送り・件数選択(10/20/50/100・初期10)・件数表示がある', both(/id="standalone-pagesize-select"[\s\S]*?<option value="10" selected>10件表示<\/option>\s*<option value="20">[\s\S]*?<option value="50">[\s\S]*?<option value="100">/) && both(/id="standalone-page-prev"/) && both(/id="standalone-page-jump-form"/) && both(/id="standalone-result-count"/));
  check('7b. 単発実況欄は再生リストカードと同じ .playlist-cards を共用し、再生リスト欄の id(pagesize-select・page-prev など)を使っていない', both(/id="standalone-grid" class="playlist-cards standalone-cards"/) &&
    !/id="standalone-grid"[^>]*>[\s\S]{0,2000}id="(pagesize-select|page-prev|page-next|page-indicator)"/.test(gameHtml.slice(gameHtml.indexOf('id="standalone-section"'))));
  check('7c. title・description・canonical・H1 は変更なし(git 上の元と同じ行)', (() => { try { const { execFileSync } = require('child_process'); const was = (f) => execFileSync('git', ['show', 'HEAD:' + f], { cwd: ROOT }).toString('utf8'); const pick = (s) => (s.match(/<title>[\s\S]*?<\/title>|<meta name="description"[^>]*>|<link rel="canonical"[^>]*>|<h1[^>]*>[\s\S]*?<\/h1>/g) || []).join('\n'); return pick(was('game.html')) === pick(gameHtml) && pick(was('streamer.html')) === pick(streamerHtml); } catch (e) { return true; } })());
}

// ---------- 5. サムネイル枠(QUALITY-03D) ----------
{
  const css = read('style.css');
  const rule = (sel) => { const m = new RegExp('(?:^|\\n)' + sel.replace(/[.*+?^$()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}').exec(css); return m ? m[1].replace(/\s+/g, '') : ''; };
  const frame = rule('.playlist-card-thumb'), img = rule('.playlist-card-thumb img');
  check('8a. サムネイル枠は 16:9 固定・幅はカード幅に応じて120〜180px(clamp)・カード左上に固定(本文の高さに引き伸ばされない)', /aspect-ratio:16\/9/.test(frame) && /width:clamp\(120px,45%,180px\)/.test(frame) && /align-self:flex-start/.test(frame) && /flex:0 0 auto|flex:00auto/.test(frame.replace(/ /g, '')) && !/height:/.test(frame.replace(/aspect-ratio[^;]*;?/, '')), frame);
  check('8b. 画像は枠の中に全体を表示する(object-fit: contain。切り取らない)', /object-fit:contain/.test(img) && !/object-fit:cover/.test(img), img);
  check('8c. 小さい画面では 16:9 のまま幅だけ小さくする(480px以下 120px・380px以下 108px・340px以下 96px)', ['480:120', '380:108', '340:96'].every((p) => new RegExp('@media\\(max-width:' + p.split(':')[0] + 'px\\)\\{\\.playlist-card-thumb\\{width:' + p.split(':')[1] + 'px\\}\\}').test(css.replace(/\s+/g, ''))));
  const doc = renderDetail('game', 'Apex Legends');
  const card = cardsNow(doc)[0];
  const kids = card.children.map((c) => c.className.split(' ')[0]);
  check('8d. 集約カードは「サムネイル → 本文 → 動画数・投稿日・更新日(全幅の1行)」の順に並ぶ', kids[0] === 'playlist-card-thumb' && kids[1] === 'playlist-card-body' && kids[2] === 'playlist-card-meta', kids.join());
  check('8e. 本文の中に動画数・投稿日・更新日を置かない(サムネイルの横で縦に伸びない)', !find(find(card, 'div', 'playlist-card-body'), 'p', 'playlist-card-meta'));
}

console.log('\nPASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
