/**
 * 実況者一覧の名前での絞り込み(streamers.js。QUALITY-21C-2)のテスト。ブラウザ不要(node tests/test-streamer-filter.js)。
 * 実データ(data-core.js)と偽の DOM で streamers.js をそのまま動かし、件数・事務所ボタンとの併用・解除・0件の案内を確かめる。
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (n, ok, d) => { if (ok) { pass++; console.log('  [PASS] ' + n); } else { fail++; console.log('  [FAIL] ' + n + (d ? '\n         ' + String(d).slice(0, 300) : '')); } };
console.log('=== 実況者一覧の絞り込み テスト ===');

const all = [], byId = {};
let scrolled = [], focused = null, requests = 0;
class El {
  constructor(tag) { this.tag = tag; this.children = []; this.listeners = {}; this.hidden = false; this.value = ''; this.textContent = ''; this.attrs = {}; this.dataset = {}; this.style = {}; all.push(this); }
  set innerHTML(v) { this.html = v; this.children = []; (v.match(/<[^>]*id="[^"]+"[^>]*>/g) || []).forEach((t) => { const c = new El(t.match(/^<(\w+)/)[1]); c.hidden = / hidden/.test(t); byId[t.match(/id="([^"]+)"/)[1]] = c; this.children.push(c); }); }
  appendChild(c) { this.children.push(c); return c; }
  prepend(c) { this.children.unshift(c); }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); }
  fire(t, ev) { (this.listeners[t] || []).forEach((fn) => fn(ev || {})); }
  scrollIntoView() { scrolled.push(this); }
  focus() { focused = this; }
  blur() { if (focused === this) focused = null; }
}
const st = { getItem: () => null, setItem() {}, removeItem() {} };
const doc = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: (id) => byId[id] || null, createElement: (t) => new El(t), createTextNode: (t) => ({ textContent: t }), body: null, head: new El('head') };
const net = () => { requests++; throw new Error('通信'); };
const ctx = { console, localStorage: st, document: doc, URLSearchParams, requestAnimationFrame: (fn) => fn(), fetch: net, XMLHttpRequest: net,
  window: { addEventListener() {}, localStorage: st, location: { href: '', search: '', pathname: '/streamers.html' } }, location: { search: '', href: '', pathname: '/streamers.html' } };
vm.createContext(ctx);
for (const f of ['data-core.js', 'data-counts.js', 'common.js']) vm.runInContext(read(f), ctx, { filename: f });
// 別名(aliases)の照合を確かめるため、テストの中だけで1名に付ける(登録データは変えない)
const names = vm.runInContext('STREAMERS[0].aliases = ["テスト別名X"]; STREAMERS.map((s) => ({ name: s.name, agency: (s.group || "その他").split(" ")[0] }))', ctx);
byId['category-list'] = new El('div');
const before = doc.head.children.length;
vm.runInContext(read('streamers.js'), ctx, { filename: 'streamers.js' });

const is = (c) => (e) => (e.className || '').split(' ').includes(c);
const cards = all.filter(is('streamer-card')), boxes = all.filter(is('agency-box')), sections = all.filter(is('section-box')), nav = all.find(is('streamer-agency-nav'));
const input = byId['streamer-filter-input'], clear = byId['streamer-filter-clear'], status = byId['streamer-filter-status'];
const shown = (l) => l.filter((e) => !e.hidden);
const type = (v) => { input.value = v; input.fire('input'); };
const expect = (q) => names.filter((n) => n.name.includes(q));

check('1a. 最初は全員を表示し、人数を出す(解除ボタンは隠す)', cards.length === names.length && shown(cards).length === names.length && status.textContent === '全' + names.length + '名' && clear.hidden);
check('1b. 絞り込み欄は一覧・事務所ボタンより前', is('streamer-filter')(byId['category-list'].children[0]) && byId['category-list'].children[1] === nav);
check('1c. ラベルと件数の読み上げ(aria-label・role=status)', /aria-label="VTuber名で絞り込み"/.test(byId['category-list'].children[0].html) && /role="status"/.test(byId['category-list'].children[0].html));
type('みこ');
const hit = expect('みこ');
check('2a. 名前の一部で絞り込む', hit.length > 0 && shown(cards).length === hit.length && status.textContent === hit.length + '名が見つかりました', status.textContent);
check('2b. 該当のいない事務所・期と、その事務所ボタンを隠す', shown(boxes).length === new Set(hit.map((n) => n.agency)).size && shown(nav.children).length === shown(boxes).length && shown(sections).length <= hit.length);
check('2c. 解除ボタンが出る', !clear.hidden);
const n1 = shown(cards).length; type('ミコ'); const n2 = shown(cards).length; type(' ﾐｺ '); check('2d. カタカナ・半角・前後の空白でも同じ結果', n1 === n2 && n2 === shown(cards).length);
shown(nav.children)[0].fire('click'); check('3a. 絞り込み中も事務所ボタンで、その事務所の位置へ移動する', scrolled.length === 1 && scrolled[0] === shown(boxes)[0]);
type('テスト別名x'); check('4a. 別名でも見つかる(大文字・小文字は区別しない)', shown(cards).length === 1);
type('さくら みこ'); check('4b. 空白で区切った語は、すべて含むものに絞る', shown(cards).length === names.filter((n) => n.name.includes('さくら') && n.name.includes('みこ')).length && shown(cards).length > 0);
type('該当しない名前zzz'); check('5a. 0件の案内を出し、事務所ボタンの枠も隠す', shown(cards).length === 0 && nav.hidden && /見つかりませんでした/.test(status.textContent));
clear.fire('click'); check('5b. 解除で全員に戻り、入力欄へフォーカスする', input.value === '' && shown(cards).length === names.length && shown(boxes).length === boxes.length && shown(sections).length === sections.length && !nav.hidden && clear.hidden && focused === input);
type('   '); check('5c. 空白だけの入力は条件なしとして扱う', shown(cards).length === names.length && status.textContent === '全' + names.length + '名');
input.focus(); input.fire('keydown', { key: 'Enter', isComposing: true }); const kept = focused === input; input.fire('keydown', { key: 'Enter' }); check('6a. Enter で入力を終える(日本語変換の確定では閉じない)', kept && focused === null);
check('7a. 通信・追加のデータ読み込み・計測をしない', requests === 0 && doc.head.children.length === before && !/fetch|trackEvent|gtag|loadPlaylistsData/.test(read('streamers.js')));

console.log('結果: 成功 ' + pass + ' / 失敗 ' + fail);
process.exit(fail ? 1 : 0);
