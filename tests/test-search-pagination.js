/**
 * 検索結果のページネーション・並び替え(QUALITY-08C)の回帰テスト。ブラウザ不要(node tests/test-search-pagination.js)。
 * 実データ(再生リスト・単発実況)で、総件数・並び替えの正確性・日付不明の扱い・ページ分割の欠落/重複を確認する。
 */
'use strict';
const fs = require('fs'); const path = require('path'); const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
const check = (n, ok, d) => { if (ok) { pass++; console.log('  [PASS] ' + n); } else { fail++; console.log('  [FAIL] ' + n + (d ? '\n         ' + String(d).slice(0, 400) : '')); } };
function stub() { return new Proxy(function () {}, { get: (t, k) => (k === 'length' ? 0 : stub()), apply: () => stub() }); }
const storage = { getItem: () => null, setItem() {}, removeItem() {} };
const ctx = { console, localStorage: storage, window: { __LIST_DATA_GENERATOR__: true, addEventListener() {}, location: { href: '' }, localStorage: storage },
  document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => stub(), body: null, head: stub() } };
vm.createContext(ctx);
for (const f of ['data-core.js', 'data-counts.js', 'data-playlists.js', 'data-standalone.js', 'common.js']) vm.runInContext(read(f), ctx, { filename: f });
const run = (code, vars) => { Object.assign(ctx, vars || {}); return vm.runInContext(code, ctx); };
const matches = (q) => run('allPlayEntries().map((p) => ({ p, score: searchScore(p, __q) })).filter((x) => x.score).sort((a, b) => b.score - a.score).map((x) => x.p)', { __q: q });
const sorted = (list, mode) => run('sortSearchEntries(__l, __m)', { __l: list, __m: mode });
const pls = (q) => matches(q).filter((p) => p.sourceType === 'playlist');
const sas = (q) => matches(q).filter((p) => p.sourceType === 'standalone');

console.log('1. 総件数(打ち切りなし)');
const apexPl = pls('Apex'), apexSa = sas('Apex');
check('1a. 「Apex」の再生リストは20件・50件を超える全件(116)、単発も全件(12)が結果に含まれる', apexPl.length === 116 && apexSa.length === 12, apexPl.length + '/' + apexSa.length);
check('1b. 「Minecraft」の再生リスト368・単発36(従来の上限50を超える)', pls('Minecraft').length === 368 && sas('Minecraft').length === 36);
check('1c. search.js に件数の打ち切り(slice(0, limit)・pagesize-select)が残っていない', !/const limit = pageSize\(\)/.test(read('search.js')) && !/pagesize-select/.test(read('search.html')) && !/pagesize-select/.test(read('search.js')));

console.log('2. ページ分割(欠落・重複なし。0・1・10・11・100・101・116件)');
let splitOk = true;
[0, 1, 10, 11, 100, 101, 116].forEach((n) => [10, 20, 50, 100].forEach((size) => {
  const items = Array.from({ length: n }, (_, i) => i);
  const seen = []; let page = 1, pages = 0;
  for (;;) { const r = run('pageRange(__n, __p, __s)', { __n: n, __p: page, __s: size }); seen.push(...items.slice(r.start, r.end)); pages++; if (page >= r.totalPages) break; page++; }
  const last = run('pageRange(__n, 9999, __s)', { __n: n, __s: size });
  if (!(seen.length === n && new Set(seen).size === n && last.page === last.totalPages && (n === 0 || last.end - last.start === (n % size || size)))) { splitOk = false; check('2. n=' + n + ' size=' + size, false, JSON.stringify({ seen: seen.length, last })); }
}));
check('2a. 0・1・10・11・100・101・116件×10/20/50/100件の全組み合わせで、全ページを通して欠落・重複がなく、範囲外ページは最終ページに収まり、最終ページの件数が正しい', splitOk);
check('2b. 検索結果のページ送りは種類ごとに独立した createResultPager(ゲーム・VTuber・再生リスト・単発)で、10/20/50/100件・初期10件',
  (read('search.js').match(/createResultPager\(\{/g) || []).length === 4 && /PAGE_SIZES = \[10, 20, 50, 100\]/.test(read('search.js')) && /initPagination\(/.test(read('search.js')));

console.log('3. 並び替え');
const upd = (p) => p.updatedDate;
const ids = (l) => l.map((p) => p.id + '|' + p.title);
check('3a. 関連度順は渡された順のまま', JSON.stringify(ids(sorted(apexPl, 'relevance'))) === JSON.stringify(ids(apexPl)) && JSON.stringify(ids(sorted(apexPl, 'unknown-mode'))) === JSON.stringify(ids(apexPl)));
const ud = sorted(apexPl, 'updated-desc'), ua = sorted(apexPl, 'updated-asc');
const dt = (p) => new Date(String(p.updatedDate).replace(/\//g, '-')).getTime();
check('3b. 更新日が新しい順(全116件が日付降順、件数・内容は同じ)', ud.length === 116 && ud.every((p, i) => i === 0 || dt(ud[i - 1]) >= dt(p)) && new Set(ids(ud)).size === 116, ud.slice(0, 3).map(upd));
check('3c. 更新日が古い順(全件が日付昇順)', ua.every((p, i) => i === 0 || dt(ua[i - 1]) <= dt(p)));
const vd = sorted(apexPl, 'videos-desc');
check('3d. 動画数が多い順(全件が降順)', vd.every((p, i) => i === 0 || vd[i - 1].videoCount >= p.videoCount) && vd[0].videoCount === Math.max(...apexPl.map((p) => p.videoCount)));
const tie = [{ sourceType: 'playlist', updatedDate: '2026-01-01', videoCount: 5, id: 'a' }, { sourceType: 'playlist', updatedDate: '2026-01-01', videoCount: 5, id: 'b' }, { sourceType: 'playlist', updatedDate: '2026-01-01', videoCount: 5, id: 'c' }];
check('3e. 同じ値は渡された順のまま(安定)', ['updated-desc', 'updated-asc', 'videos-desc'].every((m) => sorted(tie, m).map((x) => x.id).join('') === 'abc'));
const unk = [{ sourceType: 'playlist', id: 'x' }, { sourceType: 'playlist', updatedDate: '2020-05-01', id: 'old', videoCount: 2 }, { sourceType: 'playlist', updatedDate: 'ふせい', id: 'bad' }, { sourceType: 'playlist', updatedDate: '2026-05-01', id: 'new', videoCount: 9 }];
check('3f. 日付・動画数が不明/不正なものは昇順・降順とも末尾(日付を推測しない)', sorted(unk, 'updated-desc').map((x) => x.id).join() === 'new,old,x,bad' && sorted(unk, 'updated-asc').map((x) => x.id).join() === 'old,new,x,bad' && sorted(unk, 'videos-desc').map((x) => x.id).slice(0, 2).join() === 'new,old');
const sa = sas('マイクラ');
const rng = (p) => run('standaloneDateRange(__p)', { __p: p });
const pd = sorted(sa, 'posted-desc'), pa = sorted(sa, 'posted-asc');
const known = (l) => l.filter((p) => rng(p).oldest);
check('3g. 単発の投稿日(最古の動画投稿日)の新しい順・古い順。日付が確定しないものは末尾', known(pd).every((p, i, a) => i === 0 || rng(a[i - 1]).oldest >= rng(p).oldest) && known(pa).every((p, i, a) => i === 0 || rng(a[i - 1]).oldest <= rng(p).oldest)
  && pd.slice(known(pd).length).every((p) => !rng(p).oldest) && pa.slice(known(pa).length).every((p) => !rng(p).oldest) && pd.length === sa.length, sa.length);
check('3h. 再生リストには投稿日の定義が無いので「投稿日」順は順序を変えない(日付を捏造しない)', JSON.stringify(ids(sorted(apexPl, 'posted-desc'))) === JSON.stringify(ids(apexPl)));
const sd = sorted(sa, 'updated-desc');
check('3i. 単発の更新日(最新の動画投稿日)順・動画数順も全件を保つ', sd.length === sa.length && sorted(sa, 'videos-desc').every((p, i, a) => i === 0 || run('standalonePlayCount(__p)', { __p: a[i - 1] }) >= run('standalonePlayCount(__p)', { __p: p })));
check('3j. 08B の複数キーワード・単一語の検索結果の集合は並び替えで変わらない', ['apex える', 'VALORANT ホロライブ'].every((q) => { const m = matches(q); return ['updated-desc', 'videos-desc', 'posted-asc'].every((mode) => sorted(m, mode).length === m.length && new Set(ids(sorted(m, mode))).size === new Set(ids(m)).size); }));

console.log('4. 画面側(search.js / search.html)');
const sj = read('search.js'), sh = read('search.html');
check('4a. 再生リスト・単発に並び順の選択肢(関連度順が初期値)。ゲーム・VTuberには並び替えを追加しない', /sorts: \[\["relevance", "関連度順"\], \["updated-desc"/.test(sj) && (sj.match(/sorts: \[/g) || []).length === 2);
check('4b. 検索語が変わると各種類を先頭ページから描画し直す(setItems)', /gamePager\.setItems\(games\)/.test(sj) && /streamerPager\.setItems\(sts\)/.test(sj) && /applyPlaylistSort\(\)/.test(sj) && /applyStandaloneSort\(\)/.test(sj));
check('4c. 列見出しの並び替えと選んだ並び順が競合しない(選択時は列の並び替えを解除)', /resetColumnSort\.reset\(\)/.test(sj) && /initColumnSort[\s\S]*trigger\.reset/.test(read('common.js').replace(/\n/g, '\n')) || /trigger\.reset = /.test(read('common.js')));
check('4d0. ページ送り・件数選択は style.display で隠す(.pagination は display:flex で hidden 属性が効かない)', /bar\.style\.display = total <= size/.test(sj) && /controls\.style\.display/.test(sj));
check('4d. 全件を描画せず、表示するページ分だけを描画する(renderItems はページの items)', /initPagination\(\(pageItems, start\) => \{\s*o\.renderItems\(pageItems\)/.test(sj));
check('4e. 検索語・URL(q)の保持方法は従来どおり(replaceState)', /history\.replaceState\(null, "", "search\.html\?q="/.test(sj));
console.log('\nPASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
