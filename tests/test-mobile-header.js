/**
 * スマートフォンのヘッダー検索・メニュー(common.js の initMobileMenu。QUALITY-21C-2)のテスト。ブラウザ不要(node tests/test-mobile-header.js)。
 * 最小限の偽の DOM で、開閉・同時に開かないこと・閉じる操作(再タップ/外側/Esc/項目の選択/Tab/PC幅)・フォーカス・aria を確かめる。
 * スタイルは style.css の記述を確認する。
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
const check = (n, ok, d) => { if (ok) { pass++; console.log('  [PASS] ' + n); } else { fail++; console.log('  [FAIL] ' + n + (d ? '\n         ' + String(d).slice(0, 300) : '')); } };
console.log('=== スマートフォンのヘッダー検索・メニュー テスト ===');

const js = read('common.js'), css = read('style.css');
const src = js.slice(js.indexOf('function initMobileMenu() {'), js.indexOf('const BACK_TO_TOP_SHOW_AFTER'));
const fnSrc = src.slice(0, src.lastIndexOf('/**'));

function setup() {
  const env = { active: null, mq: null, suggestOpen: false };
  const doc = { listeners: {} };
  class El {
    constructor(tag) { this.tag = tag; this.children = []; this.parentNode = null; this.attrs = {}; this.classes = new Set(); this.listeners = {}; this.props = {}; this._html = ''; this.scrollTop = 0;
      this.classList = { toggle: (c, f) => { if (f) this.classes.add(c); else this.classes.delete(c); }, contains: (c) => this.classes.has(c) };
      this.style = { setProperty: (k, v) => { this.props[k] = v; } }; }
    set className(v) { this.classes = new Set(v.split(' ')); }
    set innerHTML(v) { this._html = v; this.children.forEach((c) => { c.parentNode = null; }); this.children = []; // 中身を差し替えると、前の子は外れる
      const add = (t) => { const c = new El(t); c.parentNode = this; this.children.push(c); };
      if (/<input/.test(v)) add('input'); else if (v) add('span'); }
    get innerHTML() { return this._html; }
    setAttribute(k, v) { this.attrs[k] = v; }
    addEventListener(t, fn, capture) { (this.listeners[t] = this.listeners[t] || []).push({ fn, capture: !!capture }); }
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
    insertBefore(c, ref) { c.parentNode = this; this.children.splice(this.children.indexOf(ref), 0, c); return c; }
    contains(x) { for (let e = x; e; e = e.parentNode) if (e === this) return true; return false; }
    matches1(s) { return s[0] === '.' ? this.classes.has(s.slice(1)) : this.tag === s; }
    closest(sel) { const l = sel.split(',').map((s) => s.trim()); for (let e = this; e; e = e.parentNode) if (l.some((s) => e.matches1(s))) return e; return null; }
    querySelector(s) { for (const c of this.children) { if (c.matches1(s)) return c; const r = c.querySelector(s); if (r) return r; } return null; }
    getBoundingClientRect() { return { bottom: 86.8 }; }
    focus() { env.active = this; (doc.listeners.focusin || []).forEach((l) => l.fn({ target: this })); }
    blur() { if (env.active === this) env.active = null; env.blurred = true; }
  }
  const body = new El('body'), banner = new El('header'), inner = new El('div'), toggle = new El('button'), sidebar = new El('aside'), link = new El('a'), outside = new El('a');
  banner.className = 'wiki-banner'; body.appendChild(banner); banner.appendChild(inner); inner.appendChild(toggle); body.appendChild(sidebar); sidebar.appendChild(link); body.appendChild(outside);
  Object.assign(doc, { body, createElement: (t) => new El(t), getElementById: (id) => ({ 'mobile-menu-toggle': toggle, 'wiki-sidebar': sidebar }[id] || null),
    querySelector: (s) => (s === '.wiki-banner' ? banner : /search-suggest-list/.test(s) ? (env.suggestOpen ? {} : null) : null),
    addEventListener(t, fn, c) { (this.listeners[t] = this.listeners[t] || []).push({ fn, capture: !!c }); } });
  const mq = { matches: true, addEventListener(t, fn) { this.fn = fn; } };
  const win = { matchMedia: (q) => { env.mqQuery = q; return mq; }, addEventListener() {} };
  vm.runInNewContext(fnSrc + '\ninitMobileMenu();', { document: doc, window: win, String, Math });
  // capture → target → bubble の順に、押した時点の経路へ届ける
  env.click = (el) => { const p = []; for (let e = el; e; e = e.parentNode) p.push(e); const ev = { target: el };
    const run = (e, c) => (e.listeners.click || []).filter((l) => l.capture === c).forEach((l) => l.fn(ev));
    p.slice().reverse().forEach((e) => run(e, true)); p.forEach((e) => run(e, false)); };
  env.key = (k, extra) => doc.listeners.keydown.forEach((l) => l.fn(Object.assign({ key: k }, extra)));
  const search = inner.children.find((c) => c.classes.has('header-search-toggle')), panel = banner.children.find((c) => c.classes.has('header-search-panel')), backdrop = body.children.find((c) => c.classes.has('header-backdrop'));
  env.state = () => (sidebar.classes.has('is-open') ? 'menu' : '') + (panel.classes.has('is-open') ? 'search' : '') + (backdrop.classes.has('is-open') ? '+幕' : '');
  return Object.assign(env, { doc, mq, banner, inner, toggle, sidebar, link, outside, search, panel, backdrop, input: panel.children[0] });
}

let e = setup();
check('1a. 検索ボタンをメニューボタンの左に作る(最初はどちらも閉じている)', e.inner.children.indexOf(e.search) === e.inner.children.indexOf(e.toggle) - 1 && e.state() === '', e.state());
check('1b. 検索欄は既存の検索候補・送信の仕組みに乗る(.menu-search / wikiSearchSubmit)', /class="menu-search" role="search" onsubmit="return wikiSearchSubmit\(this\)"/.test(e.panel.innerHTML) && /type="search" name="q"/.test(e.panel.innerHTML) && /aria-label=/.test(e.panel.innerHTML));
check('1c. 検索候補の初期化より先に呼ぶ', /initMobileMenu\(\);\n\s*initBackToTop\(\);\n\s*initSearchSuggest\(\);/.test(js));

e.click(e.toggle.children[0]);
check('2a. メニューボタンの中のアイコンを押しても開いたままになる', e.state() === 'menu+幕', e.state());
check('2b. aria-expanded と文言が変わる', e.toggle.attrs['aria-expanded'] === 'true' && e.search.attrs['aria-expanded'] === 'false' && /閉じる/.test(e.toggle.innerHTML));
check('2c. 高さの上限に使うヘッダーの下端を渡す', e.sidebar.props['--menu-top'] === '87px', JSON.stringify(e.sidebar.props));
e.click(e.search.children[0]);
check('3a. 検索を開くとメニューは閉じ、検索欄にフォーカスする', e.state() === 'search+幕' && e.active === e.input, e.state());
check('3b. aria-expanded も入れ替わる', e.toggle.attrs['aria-expanded'] === 'false' && e.search.attrs['aria-expanded'] === 'true' && /メニュー/.test(e.toggle.innerHTML));
e.click(e.toggle);
check('3c. メニューを開くと検索は閉じ、検索欄のフォーカスも外れる', e.state() === 'menu+幕' && e.blurred, e.state());
e.click(e.toggle);
check('4a. 再タップで閉じる(メニュー)', e.state() === '');
e.click(e.search); e.click(e.search);
check('4b. 再タップで閉じる(検索)', e.state() === '');
e.click(e.toggle); e.click(e.backdrop);
check('4c. 外側のタップで閉じる(メニュー)', e.state() === '');
e.click(e.search); e.click(e.backdrop);
check('4d. 外側のタップで閉じる(検索)', e.state() === '');
e.click(e.search); e.click(e.inner);
check('4e. ヘッダーの余白のタップで閉じる', e.state() === '');
e.click(e.search); e.click(e.input);
check('4f. 検索欄の中のタップでは閉じない', e.state() === 'search+幕');
e.suggestOpen = true; e.key('Escape');
check('5a. 入力候補が出ているときの Esc では検索欄を閉じない', e.state() === 'search+幕');
e.suggestOpen = false; e.key('Escape', { isComposing: true });
check('5b. 日本語変換中の Esc では閉じない', e.state() === 'search+幕');
e.key('a'); check('5c. ほかのキーでは閉じない', e.state() === 'search+幕');
e.key('Escape'); check('5d. Esc で検索を閉じ、検索ボタンへフォーカスを戻す', e.state() === '' && e.active === e.search);
e.click(e.toggle); e.key('Escape'); check('5e. Esc でメニューを閉じ、メニューボタンへフォーカスを戻す', e.state() === '' && e.active === e.toggle);
check('5f. Esc は候補側の処理より先に受ける(capture)', e.doc.listeners.keydown[0].capture);
e.click(e.toggle); e.click(e.link); check('6a. 項目を選ぶと閉じる', e.state() === '');
e.click(e.toggle); e.link.focus(); check('6b. メニューの中へのフォーカスでは閉じない', e.state() === 'menu+幕');
e.outside.focus(); check('6c. Tab などで外へフォーカスが出たら閉じる', e.state() === '');
e.click(e.toggle); e.mq.matches = false; e.mq.fn(); check('6d. PC 幅になったら閉じる(720px で切替)', e.state() === '' && /max-width: 720px/.test(e.mqQuery));
check('7a. 計測(GA4)を追加していない', !/trackEvent|gtag/.test(fnSrc));

const block = css.slice(css.indexOf('QUALITY-21C-2: スマホのヘッダー検索'), css.indexOf('QUALITY-21C-2: 実況者一覧'));
const mobile = block.slice(block.indexOf('@media (max-width: 720px)'));
check('8a. PC では検索ボタン・検索欄・幕を出さない', /^\.header-search-toggle, \.header-search-panel, \.header-backdrop \{ display: none; \}/m.test(block));
check('8b. 本文を押し下げない(メニュー・検索欄は absolute)', /\.wiki-sidebar\.is-open \{[^}]*position: absolute/.test(mobile) && /\.header-search-panel\.is-open \{[^}]*position: absolute/.test(mobile));
check('8c. メニューは2列で、画面を超える分は中でスクロール', /repeat\(2, minmax\(0, 1fr\)\)/.test(mobile) && /max-height: calc\(100dvh - var\(--menu-top/.test(mobile) && /overflow-y: auto/.test(mobile));
check('8d. ボタンは 44px 以上', /width: 52px; height: 48px/.test(mobile));
check('8e. セーフエリアの余白', /safe-area-inset-bottom/.test(mobile) && /safe-area-inset-left/.test(mobile));
const z = (sel) => +(css.match(new RegExp(sel.replace(/[.]/g, '\\.') + ' ?\\{[^}]*?z-index: ?(\\d+)')) || [])[1];
check('8f. 重なり順: 候補 > ヘッダー > メニュー > 幕 > 戻るボタン', z('.search-suggest-list') > z('.wiki-banner') && z('.wiki-banner') > z('.wiki-sidebar.is-open') && z('.wiki-sidebar.is-open') > z('.header-backdrop.is-open') && z('.header-backdrop.is-open') > 40, [z('.search-suggest-list'), z('.wiki-banner'), z('.wiki-sidebar.is-open'), z('.header-backdrop.is-open')]);

console.log('結果: 成功 ' + pass + ' / 失敗 ' + fail);
process.exit(fail ? 1 : 0);
