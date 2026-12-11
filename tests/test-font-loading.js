/**
 * Webフォント(Google Fonts)読み込みの回帰テスト(QUALITY-09C)。ブラウザ不要(node tests/test-font-loading.js)。
 * - 使っていない太さ(500・900)を取得しない  - フォントCSSで描画を止めない(media=print→onload、noscript で保険)
 * - preconnect と font-display=swap を維持  - スタイルが使う太さは 400/700 だけ
 */
'use strict';
const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, d) => { if (ok) { pass++; console.log('  [PASS] ' + n); } else { fail++; console.log('  [FAIL] ' + n + (d ? '\n         ' + String(d).slice(0, 300) : '')); } };
const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html')).map((f) => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]);
const withFont = pages.filter(([, s]) => s.includes('fonts.googleapis.com/css2'));
const URL = 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700&display=swap';
const FILE_RE = /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2[^"]*"[^>]*>/g;

check('1a. フォントを使うページがある(' + withFont.length + ' ページ)', withFont.length > 0);
check('1b. すべて同じURL(Noto Sans JP 400;700・display=swap)で、500・900は取得しない', withFont.every(([, s]) => (s.match(/fonts\.googleapis\.com\/css2\?[^"]*/g) || []).every((u, i, a) => u === URL.replace('https://', '')) ));
check('1c. フォントCSSは1ページに1か所だけ(+noscript)', withFont.every(([, s]) => (s.match(FILE_RE) || []).length === 2 && s.includes('<noscript><link rel="stylesheet" href="' + URL + '"></noscript>')));
check('1d. 描画を止めない読み込み(media="print" → onload で all)', withFont.every(([, s]) => s.includes('href="' + URL + '" media="print" onload="this.media=\'all\'"')));
check('1e. preconnect(fonts.googleapis.com / fonts.gstatic.com crossorigin)を維持', withFont.every(([, s]) => s.includes('<link rel="preconnect" href="https://fonts.googleapis.com">') && s.includes('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>')));
check('1f. style.css(本体の書体指定)より前にフォントCSSがある順序を維持', withFont.every(([, s]) => s.indexOf('fonts.googleapis.com/css2') < s.indexOf('href="style.css"')));

const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
const weights = new Set((css.match(/font-weight:\s*[a-z0-9]+/g) || []).map((w) => w.replace(/font-weight:\s*/, '')));
check('2a. style.css が指定する太さは 700 と normal だけ(500・900・600 を使っていない)', [...weights].every((w) => w === '700' || w === 'normal'), [...weights].join(','));
check('2b. 書体は従来どおり Noto Sans JP + 日本語のフォールバック', /font-family: "Noto Sans JP", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", system-ui, sans-serif;/.test(css));
console.log('\nPASS: ' + pass + '  FAIL: ' + fail); process.exit(fail ? 1 : 0);
