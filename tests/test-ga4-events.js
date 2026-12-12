/**
 * GA4 カスタムイベント計測の回帰テスト(QUALITY-10B)。ブラウザ・実際のGA4送信は不要(node tests/test-ga4-events.js)。
 * gtag をモックして common.js の trackEvent 系を実際に動かし、次を確かめる。
 *   1. trackEvent: 送信内容・空値の除外・文字数制限・localhost/127.x/file:// では送らない・gtag 未定義/例外でも落ちない
 *   2. クリック計測(委譲): ゲーム/VTuber/再生リスト/単発/連続実況/関連ゲーム/アフィリエイト/ジャンル。1クリック1イベント
 *   3. 検索: 登録名・別名のときだけ検索語を送る。自由入力(メール・電話番号など)は送らず、件数だけ。同じ検索は1回
 *   4. 重複防止(trackOnce・リスナー1つ)と、各ページのイベント発火位置(game_view / vtuber_view / kana_select / search)
 *   5. HTML: 全ページのタグ設定(測定IDの統一・開発環境の送信抑止・?q= を外した page_location)
 * 失敗が1件でもあれば終了コード1。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? '\n         ' + String(detail).slice(0, 400) : '')); } }
console.log('=== GA4 カスタムイベント計測 回帰テスト ===');

function load(href, opts) {
  opts = opts || {};
  const u = new URL(href);
  const sent = [];
  const docListeners = {};
  const ctx = {
    console, URL, URLSearchParams, encodeURIComponent, decodeURIComponent, setTimeout: (f) => 0, clearTimeout() {},
    document: { addEventListener(t, f) { (docListeners[t] = docListeners[t] || []).push(f); }, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], readyState: 'loading', createElement: () => ({}), head: {}, body: {} },
    localStorage: { getItem: () => null, setItem() {} }, sessionStorage: { getItem: () => null, setItem() {} }, navigator: {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
  };
  ctx.window = ctx;
  ctx.location = { href: u.href, origin: u.origin, protocol: u.protocol, hostname: u.hostname, host: u.host, pathname: u.pathname, search: u.search, hash: u.hash };
  if (!opts.noGtag) ctx.gtag = opts.throwing ? () => { throw new Error('boom'); } : (...a) => sent.push(a);
  vm.createContext(ctx);
  for (const f of ['data-core.js', 'data-counts.js', 'common.js']) vm.runInContext(read(f), ctx, { filename: f });
  return { ctx, sent, docListeners, run: (e) => vm.runInContext(e, ctx) };
}
const PROD = 'https://vgame-navi.jp/';
const GAME = 'Minecraft';
// 最小の <a>(closest は祖先の定義に従って返す)
function anchor(href, o) {
  o = o || {};
  const a = {
    getAttribute: (k) => (k === 'href' ? href : null),
    closest(sel) {
      if (sel === 'a[href]') return a;
      for (const [s, el] of Object.entries(o.ancestors || {})) if (s === sel) return el;
      return null;
    },
    parentNode: null,
  };
  if (o.position) { const li = { parentNode: { children: [] } }; for (let i = 0; i < o.position - 1; i++) li.parentNode.children.push({}); li.parentNode.children.push(li); a.closest = ((orig) => (sel) => (sel === 'li, article, tr' ? li : orig(sel)))(a.closest); }
  return a;
}
const ctxEl = (game, streamer) => ({ getAttribute: (k) => (k === 'data-track-game' ? game : k === 'data-track-streamer' ? streamer : null) });
const ev = (n, p) => ['event', n, Object.assign({}, p, { transport_type: 'beacon' })];
const lastParams = (s) => s[s.length - 1] && s[s.length - 1][2];

// ---- 1. trackEvent ----
let t = load(PROD + 'index.html');
check('1a. 本番では gtag("event", 名前, パラメータ) を送り、空・未定義の値は付けず、transport_type は beacon', t.run('trackEvent("x", { a: "1", b: "", c: undefined, d: null, e: 0 })') === true && JSON.stringify(t.sent[0]) === JSON.stringify(ev('x', { a: '1', e: 0 })));
t = load(PROD + 'index.html');
t.run('trackEvent("x", { a: "あ".repeat(300) })');
check('1b. 長い文字列は100文字までに切る', lastParams(t.sent).a.length === 100);
let all = true;
for (const h of ['http://localhost:8000/', 'http://127.0.0.1:8765/', 'http://127.0.0.2/', 'http://0.0.0.0/', 'http://[::1]:3000/']) { const x = load(h); if (x.run('trackEvent("x", {})') !== false || x.sent.length) all = false; }
check('1c. localhost / 127.x / 0.0.0.0 / ::1 では送らない', all);
t = load(PROD, { noGtag: true });
check('1d. gtag が無い(GA4未読み込み)ときは何もせず例外も出ない', t.run('trackEvent("x", {})') === false && t.run('trackOnce("k","x",{})') === false);
t = load(PROD, { throwing: true });
check('1e. gtag が例外を投げても握りつぶし、呼び出し元へ伝えない', t.run('trackEvent("x", {})') === false);
check('1f. 開発環境の判定は file:// も対象にする', /loc\.protocol === "file:"/.test(read('common.js')));

// ---- 2. クリック計測 ----
function click(t, a, type) { t.sent.length = 0; t.run('onTrackedClick').call(null, { type: type || 'click', button: 0, target: a }); return t.sent.slice(); }
t = load(PROD + 'search.html?q=x');
let s = click(t, anchor('game.html?game=' + encodeURIComponent(GAME), { position: 3 }));
check('2a. ゲームへのリンク: select_content(game・正式名称・source_page・順位)を1回', s.length === 1 && JSON.stringify(s[0]) === JSON.stringify(ev('select_content', { source_page: 'search', content_type: 'game', item_id: GAME, game_name: GAME, link_position: 3 })), JSON.stringify(s));
s = click(t, anchor('streamer.html?streamer=' + encodeURIComponent('ときのそら')));
check('2b. VTuberへのリンク: content_type=vtuber・vtuber_name', s.length === 1 && lastParams(s).content_type === 'vtuber' && lastParams(s).vtuber_name === 'ときのそら');
s = click(t, anchor('https://www.youtube.com/playlist?list=PLabc', { ancestors: { '[data-track-game], [data-track-streamer]': ctxEl(GAME, 'ときのそら') } }));
check('2c. 再生リスト: content_type=playlist・item_id=playlistId・カードのゲーム名/VTuber名', s.length === 1 && lastParams(s).content_type === 'playlist' && lastParams(s).item_id === 'PLabc' && lastParams(s).game_name === GAME && lastParams(s).vtuber_name === 'ときのそら');
const fmtEl = (f) => ({ '[data-track-format]': { getAttribute: (k) => (k === 'data-track-format' ? f : null) } });
s = click(t, anchor('https://www.youtube.com/watch?v=abcdefghijk', { ancestors: fmtEl('single') }));
check('2d. 登録データの format=single は content_type=standalone・item_id=動画ID。ゲーム名等は取れないとき付けない', s.length === 1 && lastParams(s).content_type === 'standalone' && lastParams(s).item_id === 'abcdefghijk' && !('game_name' in lastParams(s)));
s = click(t, anchor('https://www.youtube.com/watch?v=abcdefghijk', { ancestors: fmtEl('multi') }));
check('2e. format=multi(専用再生リストなし連続実況)は content_type=series。動画の本数では判断しない', s.length === 1 && lastParams(s).content_type === 'series' && !/children\.length > 1/.test(read('common.js')));
s = click(t, anchor('https://www.youtube.com/playlist?list=PLmix', { ancestors: fmtEl('mixed-playlist') }));
check('2e2. 雑多な再生リスト内(mixed-playlist)の実況は、リンクが再生リストURLでも standalone', s.length === 1 && lastParams(s).content_type === 'standalone' && lastParams(s).item_id === 'PLmix');
s = click(t, anchor('https://www.youtube.com/watch?v=abcdefghijk'));
check('2e3. 区分が分からない動画リンクは推測せず送らない', s.length === 0);
s = click(t, anchor('https://youtu.be/zzzzzzzzzzz', { ancestors: fmtEl('single') }));
check('2f. youtu.be の短縮URLも動画IDを取る', s.length === 1 && lastParams(s).item_id === 'zzzzzzzzzzz');
s = click(t, anchor('game.html?game=Apex', { ancestors: { '#game-related-section': {} } }));
check('2g. 関連ゲーム欄のリンクは content_type=related_game', s.length === 1 && lastParams(s).content_type === 'related_game');
t = load(PROD + 'game.html?game=' + encodeURIComponent(GAME));
s = click(t, anchor('https://hb.afl.rakuten.co.jp/hgc/xxx/?pc=https%3A%2F%2Fexample.invalid', { position: 2 }));
check('2h. 楽天アフィリエイト: affiliate_click だけ(select_content は重複させない)。ゲーム名・提供元・順位', s.length === 1 && s[0][1] === 'affiliate_click' && JSON.stringify(s[0][2]) === JSON.stringify({ game_name: GAME, affiliate_provider: 'rakuten', link_position: 2, transport_type: 'beacon' }), JSON.stringify(s));
check('2i. アフィリエイトのURL・リンク先は計測に含めない', !JSON.stringify(s).includes('rakuten.co.jp') && !JSON.stringify(s).includes('example'));
s = click(t, anchor('https://www.youtube.com/playlist?list=PLzz'));
check('2j. ゲーム詳細ページ上の再生リストには、ページのゲーム名を付ける', lastParams(s).game_name === GAME);
t = load(PROD + 'streamer.html?streamer=' + encodeURIComponent('ときのそら'));
s = click(t, anchor('https://www.youtube.com/playlist?list=PLzz'));
check('2k. VTuber詳細ページ上の再生リストには、ページのVTuber名を付ける', lastParams(s).vtuber_name === 'ときのそら' && !('game_name' in lastParams(s)));
s = click(t, anchor('genre.html?genre=horror'));
check('2l. ジャンルへのリンクは genre_select(genre)', s.length === 1 && s[0][1] === 'genre_select' && lastParams(s).genre === 'horror');
let none = true;
for (const h of ['https://example.invalid/', 'about.html', 'https://x.com/someone', '#top', 'mailto:a@b.c', 'https://www.youtube.com/@channel', 'ranking.html', 'series.html?id=a']) if (click(t, anchor(h)).length) { none = false; console.log('   sent for', h, JSON.stringify(t.sent)); }
check('2m. 計測対象でないリンク(外部サイト・SNS・その他の内部ページ)は何も送らない', none);
check('2n. 中ボタン(auxclick)は計測し、右ボタン等は計測しない', (t.sent.length = 0, t.run('onTrackedClick')({ type: 'auxclick', button: 1, target: anchor('game.html?game=A') }), t.sent.length === 1) && (t.sent.length = 0, t.run('onTrackedClick')({ type: 'auxclick', button: 2, target: anchor('game.html?game=A') }), t.sent.length === 0));
check('2o. リンク以外・壊れたイベントでも例外を出さない', (() => { try { t.run('onTrackedClick')({ type: 'click', target: { closest: () => null } }); t.run('onTrackedClick')({}); t.run('onTrackedClick')(null); return true; } catch (e) { return false; } })());
t = load(PROD + 'index.html');
check('2p. クリックの委譲リスナーは document に1つ(click・auxclick 各1)', (t.docListeners.click || []).filter((f) => f.name === 'onTrackedClick').length === 1 && (t.docListeners.auxclick || []).length === 1);
t = load(PROD + 'playlists.html');
t.run('trackCardOpen')({ closest: () => null }, { playlistId: 'PLq', game: GAME, streamer: 'ときのそら' });
check('2q. カード全体のクリック(リンク以外)は select_content(playlist)。リンクのクリックは委譲側だけが受け持つ', t.sent.length === 1 && lastParams(t.sent).content_type === 'playlist' && lastParams(t.sent).item_id === 'PLq' && /if \(e\.target\.closest\("a"\)\) return;\n    open\(\);/.test(read('common.js')));

// ---- 3. 検索 ----
t = load(PROD + 'search.html');
t.run('trackSearch("マインクラフト", 12, "search")');
const reg = lastParams(t.sent);
check('3a. 登録済みのゲーム名・別名と一致した検索語は、正式名称で送る(結果件数・source_page 付き)', t.sent.length === 1 && reg.result_count === 12 && reg.source_page === 'search' && typeof reg.search_term === 'string' && reg.search_term.length > 0, JSON.stringify(t.sent));
t = load(PROD + 'search.html');
const pii = ['test@example.invalid', '090-1234-5678', '山田太郎 東京都新宿区1-2-3', 'https://example.invalid/?token=abc', '住所 090 1234 5678', 'あいうえおかきくけこ未登録の語'];
let piiOk = true;
for (const q of pii) { t.sent.length = 0; t.run('trackSearch(' + JSON.stringify(q) + ', 0, "search")'); const p = lastParams(t.sent); if (t.sent.length !== 1 || 'search_term' in p || p.result_count !== 0 || JSON.stringify(t.sent).includes(q.slice(0, 5))) piiOk = false; }
check('3b. 自由入力(メール・電話番号・住所・URL・未登録語)は検索語を送らず、件数(0件を含む)だけ送る', piiOk);
t = load(PROD + 'search.html');
t.run('trackSearch("zzzz未登録", 0, "search")'); t.run('trackSearch("ZZZZ未登録", 0, "search")'); t.run('trackSearch("マインクラフト", 3, "search")'); t.run('trackSearch("マインクラフト", 3, "search")'); t.run('trackSearch("マインクラフト", 3, "games")');
check('3c. 同じ検索(語の表記ゆれ・同じ画面)は1回だけ。別の画面(games)は別に数える', t.sent.length === 3, t.sent.length);
t = load(PROD + 'search.html');
check('3d. 空の検索語は送らない', t.run('trackSearch("  ", 0, "search")') === false && t.sent.length === 0);
const sj = read('search.js'), gj = read('games.js');
check('3e. search.html は結果が確定した render() の中で、総件数(ゲーム+VTuber+再生リスト+単発)を渡して1回呼ぶ', /trackSearch\(raw, games\.length \+ sts\.length \+ playlistMatches\.length \+ standaloneMatches\.length, "search"\)/.test(sj) && (sj.match(/trackSearch\(/g) || []).length === 1);
check('3f. games.html は入力が落ち着いてから(1.2秒)送り、初期表示・戻る進むでは呼ばない', /const trackSearchSettled = debounce\(trackSearch, 1200\)/.test(read('common.js')) && (gj.match(/trackSearchSettled\(/g) || []).length === 1 && /function onConditionChange\(\) \{[\s\S]{0,260}trackSearchSettled/.test(gj));

// ---- 4. 発火位置・重複防止 ----
t = load(PROD + 'game.html?game=A');
check('4a. trackOnce: 同じキーは1回だけ(再描画でも二重送信しない)', t.run('trackOnce("k", "game_view", { game_name: "A" })') === true && t.run('trackOnce("k", "game_view", { game_name: "A" })') === false && t.sent.length === 1);
const gm = read('game.js'), st = read('streamer.js'), kr = read('games-row.js');
check('4b. game_view は存在しないゲームの案内(renderNotFoundPage)を返した後で、1ページ1回', gm.indexOf('trackOnce("game_view|"') > gm.indexOf('renderNotFoundPage({\n        title: game ?') && gm.indexOf('trackOnce("game_view|"') < gm.indexOf('\n    const role = gamePageRoleOf(game);') && /trackOnce\("game_view\|" \+ game, "game_view", \{ game_name: game \}\)/.test(gm));
check('4c. vtuber_view も同様(存在しないVTuberの案内の後)', st.indexOf('trackOnce("vtuber_view|"') > st.indexOf('renderNotFoundPage({\n        title: streamer ?') && /trackOnce\("vtuber_view\|" \+ streamer, "vtuber_view", \{ vtuber_name: streamer \}\)/.test(st));
const krc = kr.replace(/\r/g, '');
check('4d. kana_select は文字ボタンのクリック処理の中(pushState の直後)だけ。render・popstate・初期表示では送らない', /history\.pushState\(null, "", kanaUrl\(kana\)\);\n\s+trackEvent\("kana_select", \{ kana: kana \}\)/.test(krc) && (krc.match(/kana_select/g) || []).length === 1);
check('4e. 選択済みの文字をもう一度押しても(履歴を積まないので)送らない', /if \(selected === kana\) return;\n\s+history\.pushState/.test(krc));
check('4f. ジャンルの絞り込み(select)は値があるときだけ genre_select', /genreSelect\.addEventListener\("change", \(\) => \{ if \(genreSelect\.value\) trackEvent\("genre_select", \{ genre: genreSelect\.value \}\); \}\);/.test(read('common.js')));

// ---- 5. HTML ----
const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html') && /googletagmanager\.com\/gtag\/js/.test(read(f)));
let tagOk = true, cfgOk = true, offOk = true;
for (const f of pages) {
  const h = read(f);
  if (new Set(h.match(/G-[A-Z0-9]{8,}/g)).size !== 1 || (h.match(/googletagmanager\.com\/gtag\/js\?id=G-D3FY26G29X/g) || []).length !== 1) tagOk = false;
  if (!/gtag\('config', 'G-D3FY26G29X', gaCfg\);/.test(h) || (h.match(/gtag\('config'/g) || []).length !== 1) cfgOk = false;
  if (!/window\['ga-disable-G-D3FY26G29X'\] = true;/.test(h)) offOk = false;
}
check('5a. ' + pages.length + 'ページすべてで測定IDは G-D3FY26G29X のみ・config は1回', pages.length >= 18 && tagOk && cfgOk, pages.length);
check('5b. 全ページで localhost / 127.x / file:// は ga-disable で送信を止める(ページビューも対象)', offOk);
// 実際にインラインスクリプトを動かして確かめる
function runTag(href, referrer, store) {
  const h = read('index.html'); const code = /<script>\s*\/\/ 管理者の計測除外[\s\S]*?<\/script>/.exec(h)[0].replace(/<\/?script>/g, '');
  const u = new URL(href); const cfg = [];
  const appended = [];
  const ctx = { URL, appended, document: { referrer: referrer || '', title: '', head: { appendChild: (e) => appended.push(e.src) }, createElement: () => ({}) }, localStorage: store === 'throw' ? { getItem() { throw new Error('denied'); } } : { getItem: (k) => (store && store[k]) || null }, location: { href: u.href, hostname: u.hostname, protocol: u.protocol }, Date };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(code, ctx);
  return { disabled: ctx['ga-disable-G-D3FY26G29X'] === true, cfg: ctx.dataLayer.filter((a) => a[0] === 'config')[0], dl: ctx.dataLayer, appended, optOut: ctx.__vgAnalyticsOptOut };
}
let r = runTag('http://localhost:8000/index.html');
check('5c. localhost で開くと送信を止める。本番では止めない', r.disabled === true && runTag('http://127.0.0.1/').disabled && runTag(PROD).disabled === false);
r = runTag(PROD + 'search.html?q=' + encodeURIComponent('test@example.invalid') + '&x=1', PROD + 'search.html?q=secret');
check('5d. ページURL・参照元URLから ?q= を外して送る(他のパラメータは残す)', r.cfg[2].page_location === PROD + 'search.html?x=1' && r.cfg[2].page_referrer === PROD + 'search.html' && !JSON.stringify(r.cfg).includes('example') && !JSON.stringify(r.cfg).includes('secret') && r.cfg[2].page_title === /<title>([^<]*)<\/title>/.exec(read('index.html'))[1], JSON.stringify(r.cfg));
r = runTag(PROD + 'game.html?game=A');
check('5e. ?q= が無いページは config に余計な値を付けない', Object.keys(r.cfg[2]).length === 0);

// ---- 6. 管理者の計測除外 ----
r = runTag(PROD);
check('6a. 未設定のブラウザは従来どおり計測する(gtag.js を読み込み、config を積み、ga-disable は付けない)', !r.disabled && r.appended.length === 1 && /gtag\/js\?id=G-D3FY26G29X$/.test(r.appended[0]) && r.dl.length === 2 && r.optOut === false);
r = runTag(PROD, '', { vg_analytics_optout: '1' });
check('6b. 除外中は初回表示から gtag.js を読み込まず、dataLayer にも何も積まず、ga-disable を付ける', r.disabled && r.appended.length === 0 && r.dl.length === 0 && r.optOut === true);
r = runTag(PROD + 'search.html?q=x', '', { vg_analytics_optout: '1' });
check('6c. 除外中は ?q= 付きでも何も積まない', r.dl.length === 0 && r.appended.length === 0);
r = runTag(PROD, '', 'throw');
check('6d. localStorage が使えない(例外)ときも落ちず、通常どおり計測する', !r.disabled && r.appended.length === 1 && r.optOut === false);
r = runTag(PROD, '', { vg_analytics_optout: '0' });
check('6e. 値が "1" 以外(解除後など)は計測する', !r.disabled && r.appended.length === 1);
t = load(PROD + 'game.html?game=' + encodeURIComponent(GAME));
t.ctx.__vgAnalyticsOptOut = true;
check('6f. 除外中は trackEvent が gtag を呼ばない(全イベント共通の入口)', t.run('trackEvent("x", {})') === false && t.run('trackOnce("k","x",{})') === false && t.sent.length === 0);
const sp = read('analytics-settings.html');
check('6g. 設定ページは noindex・GA4タグなし・ナビ/サイトマップからのリンクなし', /name="robots" content="noindex/.test(sp) && !/googletagmanager|gtag\(/.test(sp) && !fs.readdirSync(ROOT).some((f) => /\.(html|js|xml)$/.test(f) && f !== 'analytics-settings.html' && /analytics-settings/.test(read(f))));
check('6h. 設定ページは localStorage の保存を読み戻して確認し、URLパラメータでは変更しない', /getItem\(KEY\) === '1'\) === value/.test(sp) && !/location\.search|URLSearchParams/.test(sp));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
