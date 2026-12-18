/**
 * 「ページ上部へ戻る」ボタン(common.js の initBackToTop。QUALITY-21B-2)のテスト。ブラウザ不要(node tests/test-back-to-top.js)。
 * 最小限の偽の window / document で、スクロールに応じた表示・非表示、押したときの移動、動きを減らす設定、
 * PC幅で作らないこと、フッター・固定広告との重なり回避(持ち上げ)を確かめる。スタイルは style.css の記述を確認する。
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (n, ok, d) => { if (ok) { pass++; console.log('  [PASS] ' + n); } else { fail++; console.log('  [FAIL] ' + n + (d ? '\n         ' + String(d).slice(0, 300) : '')); } };
console.log('=== ページ上部へ戻るボタン テスト ===');

const stub = () => new Proxy(function () {}, { get: (t, k) => (k === 'length' ? 0 : stub()), apply: () => stub() });
const st = { getItem: () => null, setItem() {}, removeItem() {} };
const ctx = { console, localStorage: st, window: { __LIST_DATA_GENERATOR__: true, addEventListener() {}, localStorage: st, location: { href: '', search: '', pathname: '/' } },
  document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => stub(), body: null, head: stub() },
  location: { search: '', href: '', pathname: '/' }, URLSearchParams };
vm.createContext(ctx);
for (const f of ['data-core.js', 'common.js']) vm.runInContext(read(f), ctx, { filename: f });

// 偽の環境を作って initBackToTop を実行する
function setup(opts) {
  const o = Object.assign({ narrow: true, reduce: false, y: 0, vh: 800, footerTop: 5000, anchorTop: null }, opts);
  const env = { scrolls: [], listeners: {}, bodyChildren: [], focused: null, buttons: [] };
  const mk = (matches) => ({ matches, addEventListener(t, fn) { (env.listeners['mq:' + t] = env.listeners['mq:' + t] || []).push(fn); } });
  const win = {
    matchMedia: (q) => (/max-width: 720px/.test(q) ? mk(o.narrow) : mk(o.reduce)),
    pageYOffset: o.y, innerHeight: o.vh,
    scrollTo(arg) { env.scrolls.push(arg); },
    requestAnimationFrame(fn) { fn(); },
    addEventListener(t, fn) { (env.listeners[t] = env.listeners[t] || []).push(fn); },
  };
  const rect = (top, h) => () => ({ top, height: h, bottom: top + h });
  const footer = { getBoundingClientRect: rect(o.footerTop, 120) };
  const anchor = o.anchorTop == null ? null : { getBoundingClientRect: rect(o.anchorTop, 60) };
  const logo = { focus(arg) { env.focused = arg || true; } };
  const doc = {
    body: { appendChild(el) { env.bodyChildren.push(el); } },
    documentElement: { scrollTop: 0, clientHeight: o.vh },
    createElement(tag) {
      const el = { tagName: tag.toUpperCase(), attrs: {}, classes: new Set(), listeners: {}, props: {}, innerHTML: '',
        setAttribute(k, v) { this.attrs[k] = v; },
        addEventListener(t, fn) { this.listeners[t] = fn; },
        classList: null, style: { setProperty(k, v) { el.props[k] = v; } } };
      el.classList = { add: (c) => el.classes.add(c), remove: (c) => el.classes.delete(c), toggle: (c, f) => { if (f === undefined ? !el.classes.has(c) : f) el.classes.add(c); else el.classes.delete(c); }, contains: (c) => el.classes.has(c) };
      env.buttons.push(el);
      return el;
    },
    querySelector(sel) { if (/wiki-footer/.test(sel)) return footer; if (/wiki-banner/.test(sel)) return logo; if (/ins\[data-anchor/.test(sel)) return anchor; return null; },
  };
  ctx.window = win; ctx.document = doc;
  vm.runInContext('initBackToTop()', ctx);
  env.win = win; env.btn = () => env.buttons[0];
  env.scrollTo = (y) => { win.pageYOffset = y; (env.listeners.scroll || []).forEach((fn) => fn()); };
  return env;
}

// 1. 表示・非表示
let e = setup({ y: 0 });
check('1a. 幅720px以下: ボタンが作られ、ページ上部付近(0px)では非表示', !!e.btn() && !e.btn().classes.has('is-visible'));
e.scrollTo(600);
check('1b. 600px ちょうどではまだ表示しない', !e.btn().classes.has('is-visible'));
e.scrollTo(601);
check('1c. 600px を超えると表示する', e.btn().classes.has('is-visible'));
e.scrollTo(120);
check('1d. 上へ戻ってページ上部付近になると非表示に戻る', !e.btn().classes.has('is-visible'));
check('1e. 1つだけ作る(スクロールで増えない)', e.buttons.length === 1 && e.bodyChildren.length === 1);

// 2. 属性(アクセシビリティ)
const b = e.btn();
check('2a. button 要素・type=button・id・class・aria-label(ページ上部へ戻る)', b.tagName === 'BUTTON' && b.type === 'button' && b.id === 'back-to-top' && b.className === 'back-to-top' && b.attrs['aria-label'] === 'ページ上部へ戻る', JSON.stringify(b.attrs));
check('2b. 矢印は SVG(aria-hidden・focusable=false)で、文字を含まない', /<svg[^>]*aria-hidden="true"[^>]*focusable="false"/.test(b.innerHTML) && !/>[^<]+</.test(b.innerHTML.replace(/<[^>]*>/g, '><')) );

// 3. 押したとき
e = setup({ y: 900 });
e.btn().listeners.click();
check('3a. 押すとページ最上部(top: 0)へスムーズスクロール', e.scrolls.length === 1 && e.scrolls[0].top === 0 && e.scrolls[0].behavior === 'smooth', JSON.stringify(e.scrolls));
check('3b. フォーカスもページ上部(ヘッダーのリンク)へ。スクロールは重ねない(preventScroll)', e.focused && e.focused.preventScroll === true);
e = setup({ y: 900, reduce: true });
e.btn().listeners.click();
check('3c. 動きを減らす設定(prefers-reduced-motion)のときは即時(behavior: auto)', e.scrolls[0].behavior === 'auto', JSON.stringify(e.scrolls));

// 4. PC 幅
e = setup({ narrow: false, y: 2000 });
check('4a. 幅720px超(PC)ではボタンを作らない', e.buttons.length === 0 && e.bodyChildren.length === 0);
e.scrollTo(3000);
check('4b. PC 幅でスクロールしても作らない・表示しない', e.buttons.length === 0);
const mqCh = e.listeners['mq:change'] || [];
check('4c. 画面幅の変化(回転・リサイズ)を監視している', mqCh.length === 1);

// 5. フッター・固定広告との重なり回避
e = setup({ y: 1200, footerTop: 5000 });
check('5a. フッターが画面の下に見えていないとき、持ち上げは 0px', e.btn().props['--btt-lift'] === '0px', e.btn().props['--btt-lift']);
e = setup({ y: 1200, footerTop: 680, vh: 800 });
check('5b. フッターが画面の下 120px に見えているとき、その分(120px)持ち上げる', e.btn().props['--btt-lift'] === '120px', e.btn().props['--btt-lift']);
e = setup({ y: 1200, footerTop: 5000, anchorTop: 740, vh: 800 });
check('5c. ページ下部の固定広告(アンカー広告)が見えているとき、その高さ(60px)だけ持ち上げる', e.btn().props['--btt-lift'] === '60px', e.btn().props['--btt-lift']);
e = setup({ y: 1200, footerTop: 680, anchorTop: 740, vh: 800 });
check('5d. フッターと広告の両方があるときは大きい方', e.btn().props['--btt-lift'] === '120px', e.btn().props['--btt-lift']);

// 6. スタイル・ソース
const css = read('style.css');
const i = css.indexOf('QUALITY-21B-2: ページ上部へ戻るボタン');
const bt = css.slice(i);
const base = bt.slice(0, bt.indexOf('@media'));
const media = bt.slice(bt.indexOf('@media (max-width: 720px) {'));
check('6a. PC(720px超)は display: none(基本スタイル)', /\.back-to-top \{ display: none; \}/.test(base));
check('6b. 720px 以下だけ表示(position: fixed・右下)', /@media \(max-width: 720px\) \{[\s\S]*position: fixed/.test(media) && !/position: fixed/.test(base));
check('6c. 操作領域は 44×44px 以上(width/height/min-width/min-height)', /width: 44px; height: 44px; min-width: 44px; min-height: 44px/.test(media));
check('6d. iPhone のセーフエリア(右・下の env(safe-area-inset-*))に対応', /env\(safe-area-inset-right/.test(media) && /env\(safe-area-inset-bottom/.test(media));
check('6e. 既存の配色(var(--accent)・--accent-dark)を使う', /background: var\(--accent\)/.test(media) && /var\(--accent-dark\)/.test(media));
check('6f. 非表示のときは visibility: hidden(キー操作・読み上げの対象外)、is-visible で表示', /opacity: 0; visibility: hidden/.test(media) && /\.back-to-top\.is-visible \{ opacity: 0\.94; visibility: visible/.test(media));
check('6g. prefers-reduced-motion で動きを止める', /prefers-reduced-motion: reduce\) \{\s*\.back-to-top \{ transition: none/.test(css.slice(i)));
check('6h. フッターや広告のための持ち上げ(--btt-lift)を使う', /var\(--btt-lift, 0px\)/.test(media));
check('6i. スタイルに「省略」や行数制限の語を含めない(関連商品のスタイル検査に影響させない)', !/text-overflow|line-clamp/.test(bt));
check('6m. 下側のページ送りは、右端の戻るボタンと重ならないよう右に60px空ける(上側のページ送りは対象外)', /\.pagination:not\(\.pagination-top\) \{ padding-right: 60px; \}/.test(media));
const js = read('common.js');
const fn = js.slice(js.indexOf('function initBackToTop'), js.indexOf('function wikiSearchSubmit'));
check('6j. DOMContentLoaded で初期化している', /initMobileMenu\(\);\s*initBackToTop\(\);/.test(js));
check('6k. GA4 などの計測は送らない', !/gtag|trackEvent|trackSelect|dataLayer/.test(fn));
check('6l. スクロールは passive で、フレームごとに1回だけ処理する(requestAnimationFrame)', /addEventListener\("scroll", schedule, \{ passive: true \}\)/.test(fn) && /requestAnimationFrame\(update\)/.test(fn));

console.log('\nPASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
