/**
 * 一部の登録が取得から28日に達しても、ほかの登録の情報が隠れないことの回帰テスト(未解決事項 #45)。ブラウザ不要(node tests/test-publish-cutoff.js)。
 *   1. 生成のときの判定時刻(fetch-age.js の publishCutoffMs)
 *   2. 架空の登録で本物の生成スクリプト4本を動かし、生成物を common.js の期限処理(stripExpiredApiFields)に通して、時刻ごとの表示を確認する
 * 実データ・API は使わない。書き込みは一時フォルダだけ。失敗が1件でもあれば終了コード1。
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const { execFileSync } = require('child_process');
const A = require('../fetch-age.js');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? '\n         ' + String(detail).slice(0, 400) : '')); }
}
const HOUR = 3600000, DAY = 24 * HOUR, T = Date.parse;

// ---- 1. 判定時刻 ----
const cut = A.publishCutoffMs;
check('1a. 更新日の2日後。次の更新まで(同じ日・翌日・翌々日の0時まで)変わらない', ['2027-01-03T00:00:00Z', '2027-01-03T22:00:00Z', '2027-01-04T21:00:00Z', '2027-01-05T00:00:00Z'].every((s) => cut('2027-01-03', T(s)) === T('2027-01-05T00:00:00Z')));
check('1b. 更新が止まって2日を過ぎたら現在の時刻(28日以上の項目を入れない)', cut('2027-01-03', T('2027-01-09T05:00:00Z')) === T('2027-01-09T05:00:00Z'));
check('1c. 更新日が無い・不正・未来でも、現在から2日後まで(現在より前には決してならない)', ['', undefined, 'bad', '2030-01-01'].every((s) => cut(s, T('2027-01-03T05:00:00Z')) === T('2027-01-05T05:00:00Z')));
check('1d. 28日で非表示・29日で削除・30日の上限は変わらない', A.POLICY.hideDays === 28 && A.POLICY.purgeDays === 29 && A.POLICY.maxDays === 30);

// ---- 2. 生成 → 表示 ----
const cctx = {}; vm.createContext(cctx);
try { vm.runInContext(read('common.js'), cctx); } catch (e) { /* ページ用の処理は document が無いと動かないが、関数定義だけ使う */ }
const strip = vm.runInContext('stripExpiredApiFields', cctx);
const core = {}; vm.createContext(core); vm.runInContext(read('data-core.js') + '\nthis.G = GAMES; this.S = STREAMERS;', core);
const GAME = core.G.find((g) => g.genre === 'horror').name, WHO = core.S.filter((s) => s.name !== '博衣こより').slice(0, 12).map((s) => s.name);
const TODAY = Math.floor(Date.now() / DAY) * DAY, ymd = (n) => new Date(TODAY - n * DAY).toISOString().slice(0, 10);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vgame-cutoff-'));
/** ages = 登録ごとの取得からの日数(null=記録なし)。返り値: ページの種類ごとの { until, list } */
function generate(ages, { updated = 0, graceStart = 40 } = {}) {
  const rec = (i) => ({ id: 'r' + i, title: '架空の題名 ' + i, streamer: WHO[i], game: GAME, genre: 'horror', playlistId: 'PLr' + i, thumbnailUrl: 'https://example.invalid/' + i + '.jpg', videoCount: 7, addedDate: '2026-01-01', updatedDate: '2026-02-' + String(20 - i).padStart(2, '0') });
  const items = {}; ages.forEach((a, i) => { if (a !== null) items['r' + i] = { o: ymd(a), d: ymd(a), t: ymd(a) }; });
  const put = (f, t) => fs.writeFileSync(path.join(tmp, f), t);
  put('data-playlists.js', 'const PLAYLISTS = ' + JSON.stringify(ages.map((_, i) => rec(i))) + ';\n');
  put('data-standalone.js', 'const STANDALONE_PLAYS = [];\n');
  put('data-fetched.js', 'const FETCHED = ' + JSON.stringify({ version: 1, updatedAt: ymd(updated), graceStart: ymd(graceStart), graceUntil: '', items }) + ';\n');
  for (const g of ['home', 'list', 'genre', 'detail']) execFileSync(process.execPath, [path.join(tmp, 'generate-' + g + '-data.js')], { cwd: tmp, stdio: 'pipe' });
  const load = (f, name) => { const c = {}; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(tmp, f), 'utf8') + '\nthis.X = ' + name + ';', c); return JSON.parse(JSON.stringify(c.X)); };
  const h = load('data-home.js', 'HOME_SUMMARY'), n = load('data-new.js', 'NEW_LIST'), g = load('data-genres.js', 'GENRE_PAGES');
  const out = { トップ: { until: h.apiValidUntil, list: h.recentUpdated }, 新着: { until: n.apiValidUntil, list: n.items }, ジャンル: { until: g.apiValidUntil, list: g.genres.horror.recent } };
  for (const [kind, label] of [['games', 'ゲーム詳細'], ['streamers', 'VTuber詳細']]) {
    out[label] = { until: null, list: [] };
    for (const f of fs.readdirSync(path.join(tmp, 'data', kind))) {
      const c = { registerDetailShard: (k, i, v, e, u) => { out[label].until = u; Object.values(e).forEach((x) => out[label].list.push(...JSON.parse(JSON.stringify(x.playlists)))); } };
      vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(tmp, 'data', kind, f), 'utf8'), c);
    }
  }
  return out;
}
const full = (p) => p.videoCount === 7 && !!p.updatedDate && !!p.thumbnailUrl && p.title.startsWith('架空の題名');
const bare = (p) => !('videoCount' in p) && !('updatedDate' in p) && !('thumbnailUrl' in p) && p.title === GAME + ' 実況';
/** hours 時間後(今日の0時 UTC から)に、want(登録番号) が 'full' / 'bare' のとおりに見えないページと登録。 */
const wrong = (out, hours, want) => Object.entries(out).flatMap(([page, d]) => strip(d.list, d.until, TODAY + hours * HOUR).filter((p) => !(want(Number(p.id.slice(1))) === 'full' ? full : bare)(p)).map((p) => page + ':' + p.id));
try {
  for (const f of ['data-core.js', 'common.js', 'fetch-age.js', 'home.js', 'new.js', 'genre.js', 'generate-home-data.js', 'generate-list-data.js', 'generate-genre-data.js', 'generate-detail-data.js']) fs.copyFileSync(path.join(ROOT, f), path.join(tmp, f));
  const N = 12, at = (over) => Array.from({ length: N }, (_, i) => (i in over ? over[i] : 1));
  const window48 = [0, 12, 23, 24, 25, 36, 47, 48, 60, 71];   // 今日の更新から、翌々日の終わりまで(更新の遅れ・1回の失敗を含む)

  // 1件だけ27日(明日の0時に28日へ達する)
  const one = generate(at({ 3: 27 }));
  check('2a. 1件が28日に達しても、次の更新(遅れ・1回の失敗を含む)まで、ほかの登録は全ページで情報が残る。該当の1件だけが隠れる', window48.every((h) => wrong(one, h, (i) => (i === 3 ? 'bare' : 'full')).length === 0), window48.map((h) => h + 'h:' + wrong(one, h, (i) => (i === 3 ? 'bare' : 'full')).length).join(' '));
  check('2b. 登録は減らない(詳細 12件・新着 12件)', one['ゲーム詳細'].list.length === N && one['VTuber詳細'].list.length === N && one['新着'].list.length === N);
  // 境界: 25日は出す・26日から除く・28〜30日・記録なし
  const many = generate(at({ 0: 25, 1: 26, 2: 27, 3: 28, 4: 29, 5: 30, 6: null }));
  check('2c. 複数件: 25日までは出し、26〜30日と取得日の記録なし(猶予切れ)だけを除く', wrong(many, 0, (i) => (i >= 1 && i <= 6 ? 'bare' : 'full')).length === 0, wrong(many, 0, (i) => (i >= 1 && i <= 6 ? 'bare' : 'full')).join(' '));
  // 更新が止まった場合: 残した項目が28日に達したら、従来どおり隠れる(25日 → 3日後の0時)
  check('2d. 更新が止まっても、28日に達した項目は表示しない(直前まで表示・到達したら隠す)', wrong(many, 71.9, (i) => (i >= 1 && i <= 6 ? 'bare' : 'full')).length === 0 && Object.values(many).every((d) => strip(d.list, d.until, TODAY + 72 * HOUR).every(bare)));
  // 更新の記録が古いまま再生成した場合: 現在の時刻で判定する
  const stopped = generate(at({ 0: 27, 1: 28 }), { updated: 10 });
  check('2e. 記録の更新が10日止まったまま再生成しても、28日以上の項目は入れない', wrong(stopped, (Date.now() - TODAY) / HOUR, (i) => (i === 1 ? 'bare' : 'full')).length === 0);
  // 猶予中の記録なし
  check('2f. 取得日の記録なしは、猶予の終わりが2日より先なら出し、2日以内なら除く', wrong(generate(at({ 5: null }), { graceStart: 18 }), 0, () => 'full').length === 0 && wrong(generate(at({ 5: null }), { graceStart: 19 }), 0, (i) => (i === 5 ? 'bare' : 'full')).length === 0);
  // 全件が期限切れ・復旧
  const all = generate(at({}).map(() => 28));
  check('2g. 全件が28日以上なら全件を除く(登録は残る)', wrong(all, 0, () => 'bare').length === 0 && all['ゲーム詳細'].list.length === N);
  const back = generate(at({ 3: 0 }));
  check('2h. 取り直しに成功すると全件が戻る', window48.every((h) => wrong(back, h, () => 'full').length === 0));
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

console.log('\nPASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
