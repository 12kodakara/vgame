/**
 * 単発実況の登録名と動画タイトルの分離(QUALITY-23D-5B)の回帰テスト。ブラウザ・API 不要(node tests/test-standalone-titles.js)。
 *   1. 見出し: 登録名が「ゲーム名 実況」の single だけ、期限内の動画タイトルを使う。期限切れ・不明の猶予切れ・タイトル無しではサイトの表記
 *   2. 検索: 期限内の動画タイトルで見つかり、期限切れでは見つからない。従来の一致より下に置く
 *   3. 登録データ: 登録名に動画タイトルの写しが無い。元のデータは書き換えない
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail !== undefined ? '\n         ' + String(detail).slice(0, 400) : '')); } }
console.log('=== 単発実況の登録名と動画タイトル ===');

const DAY = 86400000, NOW = Date.now(), ago = (n) => new Date(NOW - n * DAY).toISOString().slice(0, 10);
const url = (id) => 'https://www.youtube.com/watch?v=' + id;
const V = (id, title) => ({ title, url: url(id), publishedDate: '2026-01-01' });
const entry = (id, title, format, videos) => ({ id, title, streamer: '湊あくあ', game: '夜勤事件', genre: 'horror', format, videos, addedDate: '2026-01-01' });
const PLAYS = [
  entry('s1', '夜勤事件 実況', 'single', [V('AAAAAAAAAAA', '架空の題名ぴよ')]),
  entry('s2', '自分で付けた企画名', 'single', [V('BBBBBBBBBBB', '架空の題名ぱお')]),
  entry('m1', '夜勤事件 配信まとめ', 'multi', [V('CCCCCCCCCCC', '架空その一'), V('DDDDDDDDDDD', '架空その二もふ')]),
  entry('s3', '夜勤事件 実況', 'single', [{ url: url('EEEEEEEEEEE') }]),
];
const IDS = ['AAAAAAAAAAA', 'BBBBBBBBBBB', 'CCCCCCCCCCC', 'DDDDDDDDDDD', 'EEEEEEEEEEE'];
function load(items, graceStart) {
  const ctx = { URL, URLSearchParams, document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null } };
  vm.createContext(ctx);
  vm.runInContext(read('data-core.js'), ctx);
  vm.runInContext('const PLAYLISTS = []; const STANDALONE_PLAYS = ' + JSON.stringify(PLAYS) + '; const FETCHED_S = ' + JSON.stringify({ version: 1, graceStart: graceStart || '', graceUntil: '', items }) + ';', ctx);
  vm.runInContext(read('fetch-age.js'), ctx);
  try { vm.runInContext(read('common.js'), ctx); } catch (e) { /* ページ用の処理は使わない */ }
  const all = vm.runInContext('getAllStandalone()', ctx);
  return { ctx, all, get: (id) => all.find((e) => e.id === id),
    score: (id, q) => { ctx.__p = Object.assign({ sourceType: 'standalone' }, all.find((e) => e.id === id)); ctx.__q = q; return vm.runInContext('searchScore(__p, __q)', ctx); } };
}
const stamps = (n) => Object.fromEntries(IDS.map((i) => [i, ago(n)]));

console.log('1. 見出し');
const fresh = load(stamps(2)), old = load(stamps(28)), undated = load({}, ago(22)), grace = load({}, ago(2));
check('1a. サイトの表記の single は、期限内の動画タイトルが見出しになる', fresh.get('s1').title === '架空の題名ぴよ');
check('1b. ほかの登録名と multi は変わらない', fresh.get('s2').title === '自分で付けた企画名' && fresh.get('m1').title === '夜勤事件 配信まとめ');
check('1c. 動画タイトルが無ければサイトの表記', fresh.get('s3').title === '夜勤事件 実況');
check('1d. 28日以上・不明で猶予切れなら、見出しも動画タイトルもサイトの表記になり、元のタイトルはどこにも残らない',
  [old, undated].every((x) => x.get('s1').title === '夜勤事件 実況' && !/架空/.test(JSON.stringify(x.all))), JSON.stringify(old.get('s1')));
check('1e. 不明でも猶予中は動画タイトルを使う', grace.get('s1').title === '架空の題名ぴよ');
check('1f. 登録番号・ゲーム・VTuber・動画の対応と件数は変わらない', [fresh, old].every((x) => x.all.length === PLAYS.length && x.all.every((e, i) => ['id', 'game', 'streamer', 'format', 'addedDate'].every((k) => e[k] === PLAYS[i][k]) && e.videos.every((v, j) => v.url === PLAYS[i].videos[j].url))));
check('1g. 元の登録データは書き換えない', JSON.stringify(vm.runInContext('STANDALONE_PLAYS', fresh.ctx)) === JSON.stringify(PLAYS));
const groupTitle = (x, ids) => { x.ctx.__l = x.all.filter((e) => ids.includes(e.id)); return vm.runInContext('groupStandaloneByGameStreamer(__l)[0].title', x.ctx); };
check('1h. ゲーム詳細・VTuber詳細のカードの見出し(1件だけのとき)も同じ。期限後はサイトの表記', groupTitle(fresh, ['s1']) === '架空の題名ぴよ' && groupTitle(old, ['s1']) === '夜勤事件 実況');

console.log('2. 検索');
check('2a. 期限内の動画タイトルで見つかる(見出しになっていない動画・multi の2本目も)', fresh.score('s1', 'ぴよ') > 0 && fresh.score('s2', 'ぱお') > 0 && fresh.score('m1', 'もふ') > 0);
check('2b. 期限切れの動画タイトルでは見つからない。ゲーム名・VTuber名では見つかる', [['s1', 'ぴよ'], ['s2', 'ぱお'], ['m1', 'もふ']].every(([i, q]) => old.score(i, q) === 0 && undated.score(i, q) === 0) && old.score('s1', '夜勤事件') > 0 && old.score('s1', '湊あくあ') > 0);
check('2c. 見出しになっていない動画タイトルだけの一致は、ほかの一致より下(40点)', fresh.score('m1', 'もふ') === 40 && fresh.score('m1', '配信まとめ') > 40);

console.log('3. 登録データ');
const d = {}; vm.createContext(d); vm.runInContext(read('data-standalone.js'), d);
const REAL = vm.runInContext('STANDALONE_PLAYS', d);
const key = (s) => s.normalize('NFKC').replace(/[\p{P}\p{S}\p{M}\p{Z}\p{C}]/gu, '').toLowerCase();
const site = (e) => e.title === e.game + ' 実況' || e.title === e.game + ' 配信まとめ';
check('3a. 登録名に動画タイトルの写し(記号・空白だけの違いを含む)が無い', REAL.every((e) => site(e) || !e.videos.some((v) => v.title && key(v.title) === key(e.title))));
check('3b. 「ゲーム名 実況」は動画が1本の single だけに使う', REAL.filter((e) => e.title === e.game + ' 実況').every((e) => e.format === 'single' && e.videos.length === 1));
const derived = ['data-home.js', 'data-new.js', 'data-counts.js', 'data-genres.js', 'search-index.js'].filter((f) => fs.existsSync(path.join(ROOT, f)));
const titles = REAL.filter((e) => e.title === e.game + ' 実況').map((e) => e.videos[0].title).filter((t) => t.length >= 12);
check('3c. 一覧用の生成データ(' + derived.length + ' 本)に、単発実況の動画タイトルが入っていない', derived.every((f) => { const t = read(f); return !titles.some((x) => t.includes(x)); }));

console.log('\nPASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
