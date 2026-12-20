'use strict';
/**
 * 利用規約・プライバシーポリシー・YouTube の出典表示・同意パネルの静的検査(QUALITY-23B)。
 *   node tests/test-consent.js
 * 画面での動作(同意前後の操作・保存)はブラウザで確認する。ここでは、記載漏れ・版のずれ・読み込み順・公式ロゴの改変を検出する。
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; return; }
  fail++; console.log('NG: ' + name + (detail ? ' ' + JSON.stringify(detail) : ''));
}

const consent = read('consent.js');
const code = consent.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const terms = read('terms.html'), privacy = read('privacy.html');
const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html') && /class="footer-nav"/.test(read(f)));

// 1. 規約の記載
for (const [f, h] of [['terms.html', terms], ['privacy.html', privacy]]) {
  check('1a. ' + f + ' に YouTube API Services の使用', h.includes('YouTube API Services'));
  check('1b. ' + f + ' に YouTube 利用規約へのリンク', h.includes('href="https://www.youtube.com/t/terms"'));
  check('1c. ' + f + ' に Google プライバシーポリシーへのリンク', h.includes('href="https://policies.google.com/privacy"'));
  check('1d. ' + f + ' の canonical と og:url', h.includes('<link rel="canonical" href="https://vgame-navi.jp/' + f + '">') && h.includes('<meta property="og:url" content="https://vgame-navi.jp/' + f + '">'));
  check('1e. ' + f + ' は index 可', !/name="robots"/.test(h));
  check('1f. ' + f + ' に規約遵守・承認の断定がない', !/(規約|ポリシー)を?(すべて)?(遵守|順守)して(い|お)|承認を受けて|認定を受けて/.test(h));
}
check('1g. YouTube 利用規約への同意を明記', /当サイトを利用することで、利用者は YouTube 利用規約に拘束されることに同意したものとします/.test(terms));
for (const k of ['vg_consent_v1', 'vgame_favorites_v1', 'vgame_recently_viewed_v1', 'vg_analytics_optout']) {
  check('1h. 保存している項目がコードにある(' + k + ')', [consent, read('common.js'), privacy].some((s) => s.includes(k)));
}
check('1i. ブラウザに保存する4種類を説明', ['お気に入り', '最近見た実況', '規約への同意', 'アクセス解析の除外設定'].every((w) => privacy.includes('<li><strong>' + w + '</strong>')) && privacy.includes('localStorage'));
check('1j. 既存の GA4・AdSense・楽天の記載を維持', ['Google Analytics 4(GA4)', 'Google AdSense', '「楽天アフィリエイト」', 'https://optout.aboutads.info/'].every((w) => privacy.includes(w)));

// 2. 同意の版は3か所で一致。表示する日付(文面を変えた日)は版と別で、privacy.html だけが版より新しくなることがある(QUALITY-23D-3B)
const version = (code.match(/CONSENT_VERSION = "(\d{4}-\d{2}-\d{2})"/) || [])[1];
for (const [f, h] of [['terms.html', terms], ['privacy.html', privacy]]) {
  const v = h.match(/data-policy-version="([^"]+)"/g) || [];
  const m = h.match(/data-policy-date="([^"]+)">(\d+)年(\d+)月(\d+)日</);
  check('2. ' + f + ' の版が consent.js と一致', !!version && v.length === 1 && v[0] === 'data-policy-version="' + version + '"', v);
  check('2b. ' + f + ' の日付は、表示と値が同じ', !!m && [m[2], m[3].padStart(2, '0'), m[4].padStart(2, '0')].join('-') === m[1], m && m.slice(1));
}

// 3. 全ページの導線と読み込み順
for (const f of pages) {
  const h = read(f), nav = h.slice(h.indexOf('class="footer-nav"'));
  check('3a. ' + f + ' のフッターに利用規約・プライバシーポリシー', nav.includes('href="terms.html"') && nav.includes('href="privacy.html"'));
  const a = h.indexOf('<script src="consent.js">'), b = h.indexOf('<script src="common.js">');
  check('3b. ' + f + ' は consent.js → common.js の順', a > 0 && b > a && h.split('src="consent.js"').length === 2);
}
check('3c. sitemap・公開用ビルド・サイト検査に terms.html', read('sitemap.xml').includes('https://vgame-navi.jp/terms.html') && read('build-public.ps1').includes('"terms.html"') && read('check-site.ps1').includes('"terms.html"'));

// 4. 出典表示
const LOGO = 'developed-with-youtube-sentence-case-dark.png';
check('4a. 公式ロゴが配布ファイルのまま', crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, LOGO))).digest('hex') === '89ee273e5ba7963078a91b0e4ec2e3ce186304778f1160d20552d4b5c2f3015f');
for (const f of ['index.html', 'game.html', 'genre.html', 'series.html', 'streamer.html', 'streamers.html', 'playlists.html', 'new.html', 'singles.html', 'search.html', 'ranking.html']) {
  const h = read(f);
  const imgs = h.match(new RegExp('<a href="https://www\\.youtube\\.com/"[^>]*><img src="' + LOGO + '" alt="Developed with YouTube" width="280" height="100"></a>', 'g')) || [];
  check('4b. ' + f + ' に YouTube へのリンク付きロゴと、独自情報の区別', imgs.length === 1 && /class="yt-source(?: api-content)?">[\s\S]*?YouTube のものではありません/.test(h), imgs.length);
}
for (const [f, n] of [['index.html', 1], ['game.html', 3], ['genre.html', 1], ['series.html', 2], ['streamer.html', 4], ['search.html', 2]]) {
  check('4c. ' + f + ' は、ロゴの欄以外の YouTube 由来の欄にも出典', (read(f).match(/class="yt-source-note">出典: YouTube/g) || []).length === n);
}
check('4d. 検索候補の末尾にも出典', /search-suggest-source[\s\S]{0,200}出典: YouTube/.test(read('common.js')));
check('4e. ロゴの色・形を変える CSS がない', !/\.yt-source[^{]*\{[^}]*(filter|opacity|transform|object-fit)/.test(read('style.css')));

// 5. 同意の仕組み
check('5a. 同意・拒否の両方を選べる', code.includes('"同意して利用する"') && code.includes('"今は同意しない"'));
check('5b. クローラーの判定をしない', !/userAgent|googlebot|webdriver|\bbot\b/i.test(code));
check('5c. 解析・広告・計測除外に触れない', !/gtag|adsbygoogle|vg_analytics_optout|ga-disable/.test(code));
check('5d. 転送・通信をしない', !/location\.(href\s*=|replace|assign)|fetch\(|XMLHttpRequest|sendBeacon/.test(code));
check('5e. 規約ページは同意前に読める', ['"terms"', '"privacy"', '"contact"'].every((w) => (code.match(/INFO_PAGES = \[([^\]]+)\]/) || ['', ''])[1].includes(w)) && code.includes('".as-actions"'));
check('5f. 同意前は「最近見た」を記録しない', /function recordRecentlyViewed\(type, entry\) \{[\s\S]{0,120}vgConsent && !window\.vgConsent\.isAgreed\(\)\) return;/.test(read('common.js')));
// YouTube 由来の欄(出典のロゴ・注記がある欄)は、同意するまで表示しない。アイコンだけの欄は画像を CSS で隠す
for (const [f, ids] of Object.entries({
  'index.html': ['recent-viewed-section'], 'game.html': ['game-summary-wrap', 'game-playlist-section', 'pagination', 'standalone-section', 'game-featured-section'],
  'genre.html': ['genre-recent-section'], 'series.html': ['series-recent-section'], 'streamer.html': ['streamer-playlist-section', 'standalone-section', 'streamer-popular-section'],
  'playlists.html': ['result-count', 'pagination-top', 'pagination'], 'new.html': ['result-count', 'pagination-top', 'pagination'], 'singles.html': ['result-count', 'pagination-top', 'pagination'],
  'ranking.html': ['picks-view'], 'search.html': ['search-summary', 'standalone-section'],
})) {
  const h = read(f);
  check('5g. ' + f + ' の YouTube 由来の欄に api-content', ids.every((id) => (h.match(/<[a-z]+ [^>]*>/g) || []).some((t) => t.includes('id="' + id + '"') && /class="[^"]*\bapi-content\b/.test(t))), ids);
}
for (const f of ['playlists.html', 'new.html', 'singles.html']) check('5h. ' + f + ' の一覧表に api-content', read(f).includes('<div class="wiki-table-wrap api-content">'));
check('5i. 同意前は api-content と YouTube の画像を隠す', /html\.consent-pending \.api-content,\s*html\.consent-pending main \.yt-source-note,\s*html\.consent-pending main img\[src\*="ytimg\.com"\],\s*html\.consent-pending main img\[src\*="yt3\."\]\{display:none!important\}/.test(read('style.css')));
// 独自情報だけの欄は隠さない(目次・検索結果のゲーム名とVTuber名)
for (const f of ['game.html', 'streamer.html']) check('5k. ' + f + ' の目次は同意前も表示', read(f).includes('<nav class="page-jump-nav" id="page-jump-nav"'));
check('5l. 検索結果のゲーム・VTuber は同意前も表示、再生リスト・単発は隠す', /<section class="search-result-section"><h2>ゲーム<\/h2>/.test(read('search.html')) && /<section class="search-result-section"><h2>VTuber<\/h2>/.test(read('search.html'))
  && /<section class="search-result-section api-content">\s*<h2>再生リスト<\/h2>/.test(read('search.html')));
check('5j. 実行できない対応期限・全件の期限内削除を約束しない', !/(\d+|[一二三四五六七八九十]+)\s*(日|営業日|時間)以内に(対応|削除|回答)/.test(terms + privacy) && !/すべて.{0,12}30日以内/.test(terms + privacy) && privacy.includes('取得日が分からない一部の情報'));

console.log('PASS: ' + pass + ' / FAIL: ' + fail);
process.exit(fail ? 1 : 0);
