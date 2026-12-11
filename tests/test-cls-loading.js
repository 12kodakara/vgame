/**
 * 初回描画後のレイアウトのずれ(CLS)抑制の回帰テスト(QUALITY-09D)。ブラウザ不要(node tests/test-cls-loading.js)。
 */
'use strict';
const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (n, ok, d) => { if (ok) { pass++; console.log('  [PASS] ' + n); } else { fail++; console.log('  [FAIL] ' + n + (d ? '\n         ' + String(d).slice(0, 300) : '')); } };
const NS = '<noscript><style>body.is-loading *{visibility:visible!important}</style></noscript>';
const pages = { 'search.html': 'search.js', 'playlists.html': 'playlists.js', 'new.html': 'new.js', 'singles.html': 'singles.js', 'index.html': 'home.js' };
for (const [html, js] of Object.entries(pages)) {
  const h = read(html), j = read(js);
  check(html + ': <body> に is-loading と、JSなし用の noscript 解除がある', /<body[^>]*class="[^"]*\bis-loading\b/.test(h) && h.includes(NS));
  check(js + ': 初回の描画後に markContentReady() を呼ぶ', /markContentReady\(\);/.test(j));
}
const c = read('common.js'), css = read('style.css');
check('common.js: markContentReady は is-loading を外し、3秒後にも外す保険がある', /function markContentReady\(\)[\s\S]{0,200}classList\.remove\("is-loading"\)/.test(c) && /setTimeout\(markContentReady, 3000\)/.test(c));
const rule = css.slice(css.indexOf('body.is-loading .wiki-footer'));
check('style.css: 動的領域とフッターは visibility:hidden(場所は確保・高さ固定はしない)', /visibility: hidden/.test(rule) && !/min-height|height:\s*\d/.test(rule.slice(0, rule.indexOf('}') + 1)));
check('style.css: 検索欄(入力部品)は隠さない', !/body\.is-loading[^{,]*(#q\b|search-box-large|hero-search|#search-input)/.test(rule.slice(0, rule.indexOf('}'))));
const others = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html') && !(f in pages));
check('他のページ(ゲーム詳細・VTuber詳細・一覧など)には is-loading を付けていない(対象外は変更しない)', others.every((f) => !/is-loading/.test(read(f))));
console.log('\nPASS: ' + pass + '  FAIL: ' + fail); process.exit(fail ? 1 : 0);
