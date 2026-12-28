/**
 * ゲーム一覧(games-row.html)・ゲーム名検索(games.html)の24件ずつのページ分けの回帰テスト。ブラウザ不要(node tests/test-games-pagination.js)。
 *
 * games-row.js / games.js を最小限の DOM の上で実際に動かし、次を確かめる。
 *   1. ページ分けの計算(pageRange・pageNumberItems)
 *   2. ゲーム一覧(行別): 文字単位の絞り込み(ページ送りなし)・初期表示の案内・0件の文字・URL の ?kana=・戻る/進む・旧URL(?page= / #kana-)の互換
 *   3. ゲーム名検索: 24件ずつ・並び順(関連度順/件数順)の維持・条件を変えたら1ページ目・URL の q/sort/page からの復元・戻る/進む
 *   4. 既存のページ切り替え(引数2つの呼び出し)は URL を変えない
 *   5. 単発実況の一覧(singles.html): 20件ずつ・全件を重複・欠落なく・URL と戻る・検索で1ページ目・ページ指定・遅延読み込み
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
  if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? '\n         ' + String(detail).slice(0, 400) : '')); }
}
console.log('=== ゲーム一覧・ゲーム名検索 24件ページ分け 回帰テスト ===');

// ---- 最小限の DOM(test-streamer-games.js と同じもの) ----
class El {
  constructor(tag, doc) { this.tagName = String(tag).toUpperCase(); this.children = []; this.attrs = {}; this.listeners = {}; this.parent = null; this.hidden = false; this.open = false; this._text = ''; this.style = {}; this.dataset = {}; this.doc = doc;
    const cls = new Set(); this.classList = { add: (...c) => c.forEach((x) => cls.add(x)), remove: (...c) => c.forEach((x) => cls.delete(x)), toggle: (c, f) => { const on = f === undefined ? !cls.has(c) : f; if (on) cls.add(c); else cls.delete(c); return on; }, contains: (c) => cls.has(c) }; }
  get className() { return this.attrs.class || ''; } set className(v) { this.attrs.class = String(v); }
  get id() { return this.attrs.id || ''; } set id(v) { this.attrs.id = v; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); } set textContent(v) { this._text = String(v); this.children = []; }
  get innerText() { return this.textContent; }
  set innerHTML(v) { if (v === '') { this.children = []; this._text = ''; } }
  get innerHTML() { return ''; }
  get href() { return this.attrs.href || ''; } set href(v) { this.attrs.href = String(v); }
  get firstChild() { return this.children[0] || null; }
  appendChild(c) { if (c && c.parent) c.remove(); if (c) { c.parent = this; this.children.push(c); } return c; }
  append(...cs) { cs.forEach((c) => this.appendChild(typeof c === 'string' ? Object.assign(new El('#text', this.doc), { _text: c }) : c)); }
  prepend(c) { c.parent = this; this.children.unshift(c); }
  insertBefore(c, ref) { const i = this.children.indexOf(ref); c.parent = this; if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); return c; }
  replaceChildren(...cs) { this.children = []; this.append(...cs); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this); this.parent = null; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; } removeAttribute(k) { delete this.attrs[k]; } hasAttribute(k) { return k in this.attrs; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); } removeEventListener() {}
  all() { const out = []; const walk = (e) => { for (const c of e.children) { out.push(c); walk(c); } }; walk(this); return out; }
  querySelectorAll(sel) { const tag = /^[a-z]+$/i.test(sel) ? sel.toUpperCase() : null; return tag ? this.all().filter((e) => e.tagName === tag) : []; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  closest() { return null; } matches() { return false; } contains() { return false; }
  getBoundingClientRect() { return { top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0 }; } getClientRects() { return []; }
  focus() {} blur() {} scrollIntoView() { this.scrolled = (this.scrolled || 0) + 1; } click() { (this.listeners.click || []).forEach((f) => f({ preventDefault() {}, target: this })); }
  cloneNode() { return new El(this.tagName, this.doc); }
}
function makeDocument(html) {
  const doc = { byId: {}, title: '', listeners: {} };
  doc.createElement = (t) => new El(t, doc);
  doc.createTextNode = (t) => Object.assign(new El('#text', doc), { _text: String(t) });
  doc.createDocumentFragment = () => new El('#fragment', doc);
  doc.head = new El('head', doc); doc.body = new El('body', doc); doc.documentElement = new El('html', doc);
  doc.body.classList.contains = () => false;
  for (const m of html.matchAll(/<([a-z0-9]+)([^>]*)\sid="([^"]+)"([^>]*)>/g)) {
    const e = new El(m[1], doc); e.id = m[3]; const attrs = m[2] + m[4];
    e.hidden = /\shidden(\s|$|>)/.test(attrs + ' '); const cls = /class="([^"]*)"/.exec(attrs); if (cls) e.className = cls[1];
    doc.byId[m[3]] = e;
  }
  doc.getElementById = (id) => doc.byId[id] || null;
  doc.querySelector = (sel) => (/^#[\w-]+$/.test(sel) ? doc.getElementById(sel.slice(1)) : null);
  doc.querySelectorAll = () => [];
  doc.addEventListener = (t, f) => { (doc.listeners[t] = doc.listeners[t] || []).push(f); };
  doc.readyState = 'complete';
  doc.activeElement = null;
  return doc;
}

// ---- ページを動かす(URL・履歴・戻る/進むも最小限で再現する) ----
function openPage(html, script, href, extraData) {
  const doc = makeDocument(html ? read(html) : '');
  const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const timers = [], listeners = {};
  const stack = [href]; let pos = 0;
  const loc = {};
  const setLoc = (h) => { const u = new URL(h); loc.href = u.href; loc.search = u.search; loc.hash = u.hash; loc.pathname = u.pathname; };
  setLoc(href);
  const history = {
    pushState(_s, _t, url) { stack.splice(pos + 1); stack.push(new URL(url, loc.href).href); pos = stack.length - 1; setLoc(stack[pos]); },
    replaceState(_s, _t, url) { stack[pos] = new URL(url, loc.href).href; setLoc(stack[pos]); },
  };
  const ctx = {
    console, document: doc, localStorage: storage, sessionStorage: storage, navigator: { userAgent: 'node' }, URLSearchParams, URL, encodeURIComponent, decodeURIComponent,
    location: loc, history, setTimeout: (f) => { timers.push(f); return timers.length; }, clearTimeout() {}, requestAnimationFrame: () => 0,
    matchMedia: () => ({ matches: false, addEventListener() {} }), IntersectionObserver: class { observe() {} disconnect() {} }, scrollTo() {}, innerWidth: 1366, innerHeight: 900,
  };
  ctx.window = ctx;
  ctx.window.addEventListener = (t, f) => { (listeners[t] = listeners[t] || []).push(f); };
  vm.createContext(ctx);
  for (const f of ['data-core.js', 'data-counts.js', ...(extraData || []), 'common.js']) vm.runInContext(read(f), ctx, { filename: f });
  if (script) vm.runInContext(read(script), ctx, { filename: script });
  const go = (d) => { pos += d; setLoc(stack[pos]); (listeners.popstate || []).forEach((f) => f({})); };
  return { doc, ctx, loc, back: () => go(-1), forward: () => go(1), flush: () => { while (timers.length) timers.shift()(); }, stackLen: () => stack.length };
}
const liTexts = (el) => el.querySelectorAll('li').map((li) => li.querySelector('a').textContent);
const pageParam = (loc) => new URL(loc.href).searchParams.get('page');
const qParam = (loc, k) => new URL(loc.href).searchParams.get(k);
const numButtons = (doc) => doc.getElementById('page-numbers').children.filter((c) => c.tagName === 'BUTTON');
const clickNum = (doc, n) => numButtons(doc).find((b) => b.textContent === String(n)).click();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- 1. ページ分けの計算 ----
const L = openPage(null, null, 'https://vgame-navi.jp/');
const J = (e) => JSON.parse(JSON.stringify(vm.runInContext(e, L.ctx)));
check('1a. pageRange: 236件・24件ずつは10ページ。1ページ目は0〜24、最終ページは216〜236(20件)', same(J('pageRange(236, 1, 24)'), { page: 1, totalPages: 10, start: 0, end: 24 }) && same(J('pageRange(236, 10, 24)'), { page: 10, totalPages: 10, start: 216, end: 236 }));
check('1b. pageRange: 範囲外・不正なページは1〜最終ページに収める。0件でも1ページ', J('pageRange(236, 99, 24)').page === 10 && J('pageRange(236, 0, 24)').page === 1 && J('pageRange(236, "x", 24)').page === 1 && J('pageRange(0, 1, 24)').totalPages === 1);
check('1c. pageNumberItems: 先頭・末尾・現在の前後2ページ。間は「…」、1ページだけ空く所は番号', same(J('pageNumberItems(6, 12)'), [1, '…', 4, 5, 6, 7, 8, '…', 12]) && same(J('pageNumberItems(1, 10)'), [1, 2, 3, '…', 10]) && same(J('pageNumberItems(4, 10)'), [1, 2, 3, 4, 5, 6, '…', 10]) && same(J('pageNumberItems(1, 1)'), [1]));

// ---- 2. ゲーム一覧(行別): 文字単位の絞り込み。ページ送りなし ----
const ROWS = J('KANA_ROW_GROUPS');
const allGroups = J('groupGamesByKana()');
const namesOfKana = (k) => ((allGroups.find((g) => g.row === k) || { names: [] }).names).map((n) => J('gameDisplayName(' + JSON.stringify(n) + ')'));
const rowUrlOf = (row) => 'https://vgame-navi.jp/games-row.html?row=' + encodeURIComponent(row);
const kanaUrlOf = (row, k) => rowUrlOf(row) + '&kana=' + encodeURIComponent(k);
let p;
const body = () => p.doc.getElementById('category-list').children[2];
const subBtns = () => p.doc.getElementById('category-list').children[1].querySelectorAll('a');
const activeBtns = () => subBtns().filter((a) => a.classList.contains('active')).map((a) => a.textContent);
const shown = () => liTexts(body());
const guideText = () => (body().children[0] && body().children[0].textContent) || '';
let allOk = true, countOk = true, dupOk = true, initOk = true, urlOk = true, rowTotal = 0, maxN = 0, maxK = '', zeros = [];
for (const r of ROWS) {
  p = openPage('games-row.html', 'games-row.js', rowUrlOf(r.row));
  if (!(body().children.length === 1 && guideText() === '文字を選択してください。' && activeBtns().length === 0 && body().querySelectorAll('li').length === 0 && subBtns().map((a) => a.textContent).join('') === r.members.join(''))) initOk = false;
  for (const k of r.members) {
    const exp = namesOfKana(k);
    p.doc.getElementById('category-list').children[1].querySelectorAll('a').find((a) => a.textContent === k).click();
    const got = shown();
    if (!same(got, exp)) allOk = false;
    if (new Set(got).size !== got.length) dupOk = false;
    if (!same(activeBtns(), [k])) allOk = false;
    if (qParam(p.loc, 'kana') !== k || qParam(p.loc, 'row') !== r.row) urlOk = false;
    const counts = body().querySelectorAll('li').map((li) => li.querySelector('span').textContent);
    if (counts.length !== exp.length) countOk = false;
    if (!exp.length) { zeros.push(k); if (!(body().querySelectorAll('div').length >= 0 && body().textContent.includes('この文字のゲームはまだ登録されていません。'))) allOk = false; }
    if (body().querySelectorAll('li').length && p.doc.getElementById('pagination')) allOk = false;
    rowTotal += got.length; if (got.length > maxN) { maxN = got.length; maxK = k; }
  }
}
check('2a. 全10行の初期表示は文字ボタンと「文字を選択してください。」だけ(ゲーム一覧なし・自動選択なし・「すべて」なし)', initOk);
check('2b. 全文字: 選んだ文字のゲームだけが、既存の並び順・欠落/混入なしで表示され、選択中の文字だけ強調される', allOk);
check('2c. 全文字の表示件数の合計は登録の全ゲーム数と一致し、重複なし(合計 ' + rowTotal + ')', rowTotal === J('GAMES.length') && dupOk && countOk);
check('2d. 0件の文字(' + zeros.join('') + ')も選べて、「この文字のゲームはまだ登録されていません。」を表示する', zeros.length > 0 && allOk);
check('2e. 最多の文字(' + maxK + ' ' + maxN + '件)は1ページに全件表示し、ページ送りの部品はない', maxN === 80 && !p.doc.getElementById('pagination') && !/id="pagination"/.test(read('games-row.html')));
check('2f. 文字を選ぶと URL は ?row=◯&kana=◯(行を保つ)', urlOk);

const HA = 'は';
p = openPage('games-row.html', 'games-row.js', rowUrlOf(HA));
const clickKana = (k) => p.doc.getElementById('category-list').children[1].querySelectorAll('a').find((a) => a.textContent === k).click();
clickKana('ふ'); clickKana('ほ');
check('2g. 履歴に積み(2回選んで履歴3件)、文字を切り替えると前の文字は消える', p.stackLen() === 3 && same(shown(), namesOfKana('ほ')));
p.back();
check('2h. 戻るで前の文字(ふ)、さらに戻ると行の初期表示', same(shown(), namesOfKana('ふ')) && qParam(p.loc, 'kana') === 'ふ');
p.back();
check('2i. 行の初期表示に戻ると選択は解除', guideText() === '文字を選択してください。' && activeBtns().length === 0);
p.forward(); p.forward();
check('2j. 進むで ふ → ほ を復元する', same(shown(), namesOfKana('ほ')) && same(activeBtns(), ['ほ']));
clickKana('ほ');
check('2k. すでに選択中の文字を押しても履歴は増えない', p.stackLen() === 3);
p = openPage('games-row.html', 'games-row.js', kanaUrlOf(HA, 'ふ'));
check('2l. ?kana= 付きURLへの直接アクセス・再読み込みで、その文字を表示する', same(shown(), namesOfKana('ふ')) && same(activeBtns(), ['ふ']));
p = openPage('games-row.html', 'games-row.js', kanaUrlOf(HA, 'る'));
check('2m. その行に属さない文字・不正な値は、行の初期表示に戻す', guideText() === '文字を選択してください。' && activeBtns().length === 0);
p = openPage('games-row.html', 'games-row.js', rowUrlOf(HA) + '&kana=' + encodeURIComponent('<x>'));
check('2n. 不正な文字列でもエラーにならず行の初期表示', guideText() === '文字を選択してください。');
p = openPage('games-row.html', 'games-row.js', rowUrlOf(HA) + '&page=3');
check('2o. 旧URLの ?page=3 はエラーにせず、行の初期表示', guideText() === '文字を選択してください。');
p = openPage('games-row.html', 'games-row.js', kanaUrlOf(HA, 'ほ') + '&page=3');
check('2p. ?kana= と ?page= が両方あっても、その文字だけを全件表示する', same(shown(), namesOfKana('ほ')));
p = openPage('games-row.html', 'games-row.js', rowUrlOf(HA) + '#kana-' + encodeURIComponent('ふ'));
check('2q. 旧URLの #kana-ふ は、ふの選択として扱い、?kana= に置き換える(履歴は増やさない)', same(shown(), namesOfKana('ふ')) && qParam(p.loc, 'kana') === 'ふ' && p.stackLen() === 1);
p = openPage('games-row.html', 'games-row.js', 'https://vgame-navi.jp/games-row.html?row=' + encodeURIComponent('x'));
check('2r. 不正な行は従来どおり(行の案内だけ・noindex)', p.doc.getElementById('category-list').children.length === 1);
{
  const src = read('games-row.js');
  check('2s. 行のリンクは ?row=◯ のみ(別の行を選ぶと文字の選択は外れる)・canonical は行単位(kana を含めない)', /a\.href = "games-row\.html\?row=" \+ encodeURIComponent\(r\.row\)/.test(src) && /"\/games-row\.html\?row=" \+ encodeURIComponent\(rowGroup\.row\)\s*\n?\s*\)/.test(src.replace(/\r\n/g, '\n')) && !/canonical[^\n]*kana/.test(src));
  check('2t. ピックアップの差し込み口(getRowPicks)は何も返さず、画面にも何も出さない', /function getRowPicks\(row\) \{ return null; \}/.test(src) && (p = openPage('games-row.html', 'games-row.js', rowUrlOf('は'))) && body().children.length === 1);
}

// ---- 3. ゲーム名検索 ----
const Q = 'の';
const nameByLabel = Object.fromEntries(J('GAMES').map((g) => [J('gameDisplayName(' + JSON.stringify(g.name) + ')'), g.name]));
const countOfLabel = (t) => J('listingCountOfGame(' + JSON.stringify(nameByLabel[t]) + ')');
p = openPage('games.html', 'games.js', 'https://vgame-navi.jp/games.html');
const input = p.doc.getElementById('game-search-input'), sort = p.doc.getElementById('game-sort-select'), results = p.doc.getElementById('game-search-results');
sort.value = 'relevance';
const typeQuery = (v) => { input.value = v; (input.listeners.input || []).forEach((f) => f({})); p.flush(); };
check('3a. 検索前はページ切り替えを出さない', p.doc.getElementById('pagination').hidden && results.hidden);
typeQuery(Q);
const total = J('GAMES.filter((g) => gameSearchText(g.name).includes(normalizeSearchText(' + JSON.stringify(Q) + '))).length');
check('3b. 検索結果は24件ずつ(全' + total + '件)。URL に q を残し、page は付けない', total > 48 && liTexts(results).length === 24 && qParam(p.loc, 'q') === Q && pageParam(p.loc) === null && !p.doc.getElementById('pagination').hidden);
const relFirst = liTexts(results);
p.doc.getElementById('page-next').click();
check('3c. 次へで2ページ目。検索条件(q)を保ったまま ?page=2', pageParam(p.loc) === '2' && qParam(p.loc, 'q') === Q && !same(liTexts(results), relFirst) && liTexts(results).length === 24);
sort.value = 'count'; (sort.listeners.change || []).forEach((f) => f({}));
const counts = liTexts(results).map(countOfLabel);
check('3d. 並び順を変えると1ページ目に戻り(page なし・sort=count)、件数の多い順で並ぶ', pageParam(p.loc) === null && qParam(p.loc, 'sort') === 'count' && counts.every((c, i) => i === 0 || counts[i - 1] >= c));
clickNum(p.doc, 2);
const counts2 = liTexts(results).map(countOfLabel);
check('3e. 件数順のまま2ページ目に移れる(1ページ目の最後の件数以下が並ぶ)', pageParam(p.loc) === '2' && qParam(p.loc, 'sort') === 'count' && counts2.every((c) => c <= counts[counts.length - 1]));
typeQuery(Q + 'あ');
check('3f. 検索語を変えると1ページ目に戻る(page を外す)', pageParam(p.loc) === null && qParam(p.loc, 'q') === Q + 'あ');
typeQuery(Q);
p.doc.getElementById('page-next').click(); p.doc.getElementById('page-next').click();
p.back();
check('3g. 戻るで直前のページと検索条件を復元する', pageParam(p.loc) === '2' && input.value === Q && liTexts(results).length === 24 && p.doc.getElementById('page-indicator').textContent.startsWith('2 / '));
p = openPage('games.html', 'games.js', 'https://vgame-navi.jp/games.html?q=' + encodeURIComponent(Q) + '&sort=count&page=2');
check('3h. URL の q・sort・page から検索結果の2ページ目を復元する', p.doc.getElementById('game-search-input').value === Q && p.doc.getElementById('game-sort-select').value === 'count' && p.doc.getElementById('page-indicator').textContent.startsWith('2 / ') && liTexts(p.doc.getElementById('game-search-results')).length === 24);
p = openPage('games.html', 'games.js', 'https://vgame-navi.jp/games.html?q=' + encodeURIComponent('マインクラフト'));
check('3i. 結果が24件以下ならページ切り替えを出さない', p.doc.getElementById('pagination').hidden && liTexts(p.doc.getElementById('game-search-results')).length >= 1);

// ---- 5. 単発実況の一覧(singles.html) ----
const SA = (() => { const c = {}; vm.createContext(c); vm.runInContext(read('data-standalone.js'), c); return JSON.parse(JSON.stringify(vm.runInContext('STANDALONE_PLAYS', c))); })();
// 初期表示は更新日(最新の動画の公開日)の新しい順。同じ日は追加日の新しい順・登録順
// 期限切れの削除(purge-expired-api-data.js)で公開日が無くなった動画は正常。1本でも公開日が無い実況の日付は不明(null・表示は「—」)で、並びは昇順・降順とも末尾
const realDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
const posted = (x) => (x.videos.length && x.videos.every((v) => realDate(v.publishedDate)) ? x.videos.map((v) => v.publishedDate).sort().slice(-1)[0] : null);
const orderOf = (list) => list.map((x, i) => ({ x, i, d: posted(x) })).sort((a, b) => (a.d === null) - (b.d === null) || (a.d === null ? 0 : b.d.localeCompare(a.d)) || (b.x.addedDate || '').localeCompare(a.x.addedDate || '') || a.i - b.i).map((o) => o.x.id);
{
  // 期待値の計算そのものの確認(架空のデータ): 新しい順 → 公開日の無いもの(追加日の新しい順・登録順)
  const x = (id, dates, addedDate) => ({ id, addedDate, videos: dates.map((d) => (d ? { publishedDate: d } : {})) });
  const order = orderOf([x('none', [null], '2026-01-01'), x('old', ['2025-01-01'], '2026-01-09'), x('part', ['2026-09-09', null], '2026-01-05'), x('new', ['2026-01-01', '2026-05-05'], '2026-01-01'), x('bad', ['2026-02-30'], '2026-01-01')]).join();
  check('5z. 期待する並び: 公開日が1本でも無い・不正な実況は末尾(追加日の新しい順・登録順)', order === 'new,old,part,none,bad', order);
}
const shownIds = orderOf(SA);
const sPages = Math.ceil(SA.length / 20);
p = openPage('singles.html', 'singles.js', 'https://vgame-navi.jp/singles.html', ['data-standalone.js']);
const rowsOnPage = () => p.doc.getElementById('grid').children.flatMap((c) => (c.tagName === '#FRAGMENT' ? c.children : [c])).filter((c) => /\bsingles-row\b/.test(c.className));
// タイトルのリンク(動画URLは単発実況ごとに異なる)から、どの単発実況かを特定する
const idOfRow = (row) => { const url = row.querySelectorAll('a').find((a) => a.className === 'title-link').href; return SA.find((x) => (x.videos[0] || {}).url === url).id; };
const perPage = [], seen = [];
for (let i = 0; i < sPages; i++) { perPage.push(rowsOnPage().length); seen.push(...rowsOnPage().map(idOfRow)); if (i < sPages - 1) p.doc.getElementById('page-next').click(); }
const expCounts = Array.from({ length: sPages }, (_, i) => Math.min(20, SA.length - i * 20));
check('5a. 単発実況 ' + SA.length + ' 件を20件ずつ ' + sPages + ' ページに分けて表示する', same(perPage, expCounts) && p.doc.getElementById('page-next').disabled && p.doc.getElementById('result-count').textContent.startsWith(SA.length + ' 件'));
check('5b. 全ページを通して、更新日(最新の動画投稿日)の新しい順のまま重複・欠落なく全件が並ぶ', seen.length === SA.length && new Set(seen).size === SA.length && same(seen, shownIds));
check('5c. ページを移ると URL に ?page= を残し、戻るで直前のページを復元する', pageParam(p.loc) === String(sPages) && (p.back(), pageParam(p.loc) === String(sPages - 1) && same(rowsOnPage().map(idOfRow), shownIds.slice((sPages - 2) * 20, (sPages - 1) * 20))));
const jump = p.doc.getElementById('page-jump-input');
jump.value = '3'; (p.doc.getElementById('page-jump-form').listeners.submit || []).forEach((f) => f({ preventDefault() {} }));
const jumped = pageParam(p.loc) === '3' && same(rowsOnPage().map(idOfRow), shownIds.slice(40, 60));
const size = p.doc.getElementById('pagesize-select');
size.value = '50'; (size.listeners.change || []).forEach((f) => f({}));
check('5d. ページ番号の指定で移動でき、表示件数を変えると1ページ目に戻る(page を外す)', jumped && pageParam(p.loc) === null && rowsOnPage().length === 50);
const sInput = p.doc.getElementById('search-input');
sInput.value = '熱千めら'; (sInput.listeners.input || []).forEach((f) => f({})); p.flush();
check('5e. 検索語を変えると1ページ目に戻り(page を外して q を残す)', pageParam(p.loc) === null && qParam(p.loc, 'q') === '熱千めら' && rowsOnPage().length > 0 && p.doc.getElementById('page-indicator').textContent.startsWith('1 / '));
p = openPage('singles.html', 'singles.js', 'https://vgame-navi.jp/singles.html?page=' + sPages, ['data-standalone.js']);
const lastImgs = rowsOnPage().map((c) => c.querySelectorAll('img')[0]).filter(Boolean);
check('5f. URL の ?page= から最終ページを表示し、2ページ目以降のサムネイルは遅延読み込みのまま', same(rowsOnPage().map(idOfRow), shownIds.slice((sPages - 1) * 20)) && lastImgs.length > 0 && lastImgs.every((img) => img.loading === 'lazy'), p.doc.getElementById('page-indicator').textContent);

// ---- 4. 既存のページ切り替え(引数2つで呼ぶページ)は URL を変えない ----
check('4a. URL への記録は urlParam を渡したときだけ。既存の呼び出し(new/ranking/game/streamer)は渡していない', /if \(opts\.urlParam\) writePageToUrl/.test(read('common.js')) && ['new.js', 'ranking.js', 'game.js', 'streamer.js'].every((f) => !/urlParam/.test(read(f))));

console.log('\nPASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
