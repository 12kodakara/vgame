// 「最近見た実況」の保存と期限(QUALITY-23D-3A)。架空の履歴だけを使う(通信・実際のブラウザの履歴は使わない)。
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? ' :: ' + String(detail).slice(0, 400) : '')); } }

const KEY = 'vgame_recently_viewed_v1', DAY = 86400000, NOW = Date.parse('2030-06-30T12:00:00Z');
const G1 = 'ゲームA', G2 = 'ゲーム ／ B', S1 = '配信者1', S2 = '配信者2';
const CORE = 'const GENRES = []; const GAMES = ' + JSON.stringify([{ name: G1 }, { name: G2 }]) + '; const STREAMERS = ' + JSON.stringify([{ name: S1 }, { name: S2 }]) + ';';
const COMMON = read('common.js');
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === 'length' ? 0 : stub()), apply: () => stub() });
const PL = { id: 'a-1', playlistId: 'PL' + 'x'.repeat(32), title: '秘密の題名', streamer: S1, game: G1, thumbnailUrl: 'https://example.invalid/t.jpg' };

/** common.js を読み込む。mode: ok / denied(読み書きとも例外)/ readonly(書き込みだけ例外) */
function open(saved, o = {}) {
  const store = saved === undefined ? {} : { [KEY]: typeof saved === 'string' ? saved : JSON.stringify(saved) };
  const consent = { agreed: o.agreed !== false };
  let now = o.now || NOW;
  const deny = () => { throw new Error('denied'); };
  const ls = o.mode === 'denied' ? { getItem: deny, setItem: deny, removeItem: deny }
    : { getItem: (k) => (k in store ? store[k] : null), setItem: o.mode === 'readonly' ? deny : (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
  const ctx = { console, Date: FakeDate, URL, URLSearchParams, localStorage: ls,
    window: { __LIST_DATA_GENERATOR__: true, addEventListener() {}, localStorage: ls, location: { href: '' }, vgConsent: { isAgreed: () => consent.agreed } },
    document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => stub(), body: null, head: stub() } };
  vm.createContext(ctx);
  vm.runInContext(CORE, ctx); vm.runInContext(COMMON, ctx);
  const run = (code, arg) => { ctx.__a = arg; return vm.runInContext(code, ctx); };
  return { store, consent, run, tick: (ms) => { now += ms; }, saved: () => (KEY in store ? JSON.parse(store[KEY]) : null),
    list: () => JSON.parse(JSON.stringify(run('getRecentlyViewed()'))), view: (p) => run('recordRecentlyViewed("playlist", playlistRecentEntry(__a))', p), rec: (t, e) => run('recordRecentlyViewed(__a[0], __a[1])', [t, e]) };
}
const API = /秘密|youtube|PLx|https?:|thumb/i;
const oldPl = (key, viewedAt, sub) => ({ key, label: '秘密の題名', url: 'https://www.youtube.com/playlist?list=' + PL.playlistId, sub: sub === undefined ? S1 + ' ／ ' + G1 : sub, viewedAt });
const form = (o) => ({ game: [], streamer: [], playlist: [], ...o });

console.log('1. 保存する内容');
{
  const p = open();
  p.view(PL); p.tick(1000); p.rec('game', { key: G1, label: G1, url: 'game.html?game=x' }); p.tick(1000); p.rec('streamer', { key: S1, label: S1, url: 'u' });
  const d = p.saved();
  check('1a. 再生リストはサイト内の id・VTuber名・ゲーム名・閲覧日時だけ', JSON.stringify(d.playlist) === JSON.stringify([{ key: 'a-1', streamer: S1, game: G1, viewedAt: NOW }]), JSON.stringify(d.playlist));
  check('1b. ゲーム・VTuberは名前と閲覧日時だけ', JSON.stringify(d.game[0]) === JSON.stringify({ key: G1, viewedAt: NOW + 1000 }) && Object.keys(d.streamer[0]).join() === 'key,viewedAt');
  check('1c. YouTube のタイトル・ID・URL・サムネイルを保存しない', !API.test(p.store[KEY]), p.store[KEY]);
  const l = p.list();
  check('1d. 新しく見た順に並び、表示にも YouTube のタイトルを使わない', l.map((x) => x.type).join() === 'streamer,game,playlist' && l[2].label === G1 + ' 実況' && l[2].sub === S1 && !API.test(JSON.stringify(l)));
  p.tick(1000); p.view(PL);
  check('1e. もう一度見ると先頭に移り、重複しない', p.list()[0].type === 'playlist' && p.saved().playlist.length === 1);
  for (let i = 0; i < 25; i++) { p.tick(1); p.view({ ...PL, id: 'b-' + i }); }
  check('1f. 種類ごとに最大20件', p.saved().playlist.length === 20 && p.saved().playlist[0].key === 'b-24');
  p.view({ ...PL, id: undefined });
  check('1g. サイト内の id がないものは記録しない(タイトルや再生リストIDで代用しない)', !API.test(p.store[KEY]) && p.saved().playlist[0].key === 'b-24');
}

console.log('2. 28日');
{
  const at = (age) => open(form({ game: [{ key: G1, viewedAt: NOW - age }], streamer: [{ key: S1, viewedAt: NOW - age }], playlist: [{ key: 'a-1', streamer: S1, game: G1, viewedAt: NOW - age }] }));
  check('2a. 28日の1ミリ秒前は残る', at(28 * DAY - 1).list().length === 3);
  check('2b. ちょうど28日で3種類とも消え、保存項目も消える', at(28 * DAY).saved() === null && at(400 * DAY).saved() === null);
  const p = open(form({ game: [{ key: G1, viewedAt: NOW - 27 * DAY }] }));
  p.tick(DAY);
  check('2c. ページを開いたままでも、期限を過ぎたものは表示しない', p.list().length === 0);
  p.rec('streamer', { key: S1 });
  check('2d. 次に記録するときにも期限切れを消す', p.saved().game.length === 0 && p.saved().streamer.length === 1);
  const bad = [undefined, null, '', 0, -1, '2030-06-30', NaN, {}, NOW + 6 * 60000, 1e300];
  check('2e. 日時が無い・読めない・未来のものは残さない(現在の日時で補わない)', bad.every((v) => open(form({ game: [{ key: G1, viewedAt: v }], playlist: [oldPl('a-1', v)] })).saved() === null));
  check('2f. 時計の小さなずれ(5分以内)では消えない', open(form({ game: [{ key: G1, viewedAt: NOW + 60000 }] })).list().length === 1);
}

console.log('3. 旧形式からの移行');
{
  const old = form({
    game: [{ key: G1, label: G1, url: 'game.html?game=A', sub: '', viewedAt: NOW - DAY }],
    streamer: [{ key: S2, label: S2, url: 'streamer.html', sub: '', viewedAt: NOW - 2 * DAY }],
    playlist: [oldPl('a-1', NOW - 3 * DAY), oldPl('a-2', NOW - 4 * DAY, S2 + ' ／ ' + G2), oldPl('a-3', NOW - 5 * DAY, S1 + ' ／ 無い作品'),
      oldPl('a-4', NOW - 28 * DAY), oldPl('a-5', undefined), oldPl('a-6', NOW - DAY, ''), oldPl('a-7', NOW - DAY, '知らない人 ／ ' + G1), oldPl(PL.playlistId, NOW - DAY), oldPl('秘密の題名', NOW - DAY)],
  });
  for (const agreed of [true, false]) {
    const p = open(old, { agreed }), d = p.saved(), tag = agreed ? '同意済み' : '未同意';
    check('3a. [' + tag + '] 読み込んだだけで、タイトル・URL・再生リストIDが消える', !API.test(p.store[KEY]), p.store[KEY]);
    check('3b. [' + tag + '] 期限内で登録と対応するものは、閲覧日時を変えずに引き継ぐ', d.playlist.map((x) => x.key).join() === 'a-1,a-2,a-3' && d.playlist[0].viewedAt === NOW - 3 * DAY && d.game.length === 1 && d.streamer.length === 1);
  }
  const p = open(old), d = p.saved();
  check('3c. 区切り文字を含むゲーム名も正しく読む。登録に無いゲーム名は残さない', d.playlist[1].game === G2 && d.playlist[2].game === '' && p.list().some((x) => x.key === 'a-3' && x.label === '実況'));
  const again = open(p.store[KEY]);
  check('3d. 移行後にもう一度読み込んでも変わらない', again.store[KEY] === p.store[KEY]);
  check('3e. 余分な項目が付いていても、決まった項目だけを残す', !API.test(open(form({ playlist: [{ key: 'a-1', streamer: S1, game: '秘密', title: '秘密', label: '秘密', viewedAt: NOW }] })).store[KEY]));
}

console.log('4. 壊れた内容・保存できない環境');
{
  check('4a. 壊れた内容は項目ごと消し、落ちない', ['{broken', 'null', '[]', '1', '"秘密"', '{"playlist":"秘密"}', '{"playlist":[null,1,"秘密",{}],"game":{}}'].every((s) => { const p = open(s); return p.saved() === null && p.list().length === 0; }));
  const e = open(); check('4b. 履歴が無ければ何も書かない', !(KEY in e.store) && e.list().length === 0);
  const d = open(undefined, { mode: 'denied' }); d.view(PL);
  check('4c. 保存領域が使えなくても落ちない', d.list().length === 0);
  const r = open(form({ playlist: [oldPl('a-1', NOW)] }), { mode: 'readonly' });
  check('4d. 書き込めないときは、旧形式を残さず消す', !(KEY in r.store));
  const u = open(form({ game: [{ key: '消えた作品', viewedAt: NOW }, { key: '__proto__', viewedAt: NOW }], streamer: [{ key: 'constructor', viewedAt: NOW }], playlist: [{ key: 'a-1', streamer: '消えた人', game: G1, viewedAt: NOW }] }));
  check('4e. 登録に無いゲーム・VTuberは表示しない', u.list().length === 0);
}

console.log('5. 同意');
{
  const p = open(form({ playlist: [oldPl('a-1', NOW - DAY), oldPl('a-2', NOW - 27 * DAY)] }));
  p.consent.agreed = false;
  const before = p.store[KEY]; p.view({ ...PL, id: 'z-1' }); p.rec('game', { key: G1 });
  check('5a. 取り消した後は記録しない', p.store[KEY] === before);
  p.tick(DAY); const q = open(p.store[KEY], { agreed: false, now: NOW + DAY });
  check('5b. 取り消した後も、28日を過ぎたものは消える', q.saved().playlist.map((x) => x.key).join() === 'a-1');
  const n = open(undefined, { agreed: false }); n.view(PL);
  check('5c. 同意前は何も保存しない', !(KEY in n.store));
}

console.log('5-2. 履歴の削除・同意の取り消し(QUALITY-23D-3B)');
{
  const OTHERS = { vgame_favorites_v1: '{"game":[{"key":"' + G1 + '"}],"streamer":[]}', vg_analytics_optout: '1', other: 'x' };
  const p = open(form({ game: [{ key: G1, viewedAt: NOW }], playlist: [oldPl('a-1', NOW)] }));
  Object.assign(p.store, OTHERS);
  check('5d. 「履歴を消す」は閲覧履歴だけを消す', p.run('clearRecentlyViewed()') === true && JSON.stringify(p.store) === JSON.stringify(OTHERS) && p.list().length === 0);
  p.view(PL);
  check('5e. 消した後に見たものは、新しく記録される', p.list().length === 1);
  check('5f. 消せない環境では false を返す(消えたと表示しない)', open(undefined, { mode: 'denied' }).run('clearRecentlyViewed()') === false);

  // consent.js を小さな DOM で動かし、取り消し・再同意を確かめる
  const consentPage = (store, writable = true) => {
    const els = {}, win = {};
    const el = () => ({ hidden: false, style: { setProperty() {} }, classList: { toggle() {} }, setAttribute() {}, append() {}, addEventListener(t, f) { this[t] = f; }, querySelector: () => null });
    const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { if (!writable) throw new Error('denied'); store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
    const ctx = { console, Date, URL, document: { documentElement: el(), body: { insertBefore() {} }, createElement: el, querySelector: () => null, querySelectorAll: () => [], getElementById: (id) => els[id] || (els[id] = el()) },
      window: { location: { pathname: '/privacy.html' }, localStorage: ls, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, addEventListener(t, f) { win[t] = f; } } };
    vm.createContext(ctx); vm.runInContext(read('consent.js'), ctx);
    return { agree: () => els['consent-status-agree'].click(), withdraw: () => els['consent-status-withdraw'].click(), agreed: () => ctx.window.vgConsent.isAgreed() };
  };
  for (const [tag, hist] of [['新形式', form({ playlist: [{ key: 'a-1', streamer: S1, game: G1, viewedAt: NOW }] })], ['旧形式', form({ playlist: [oldPl('a-1', NOW)] })]]) {
    const store = { ...OTHERS }, c = consentPage(store);
    c.agree(); store[KEY] = JSON.stringify(hist); c.withdraw();
    check('5g. [' + tag + '] 同意を取り消すと、閲覧履歴と同意の記録だけがすぐに消える', JSON.stringify(store) === JSON.stringify(OTHERS) && !c.agreed(), JSON.stringify(store));
    c.agree();
    check('5h. [' + tag + '] 再同意しても履歴は戻らない', c.agreed() && !(KEY in store));
  }
  const shared = {}, a = consentPage(shared), b = consentPage(shared);
  a.agree(); b.withdraw();
  check('5i. 別のページで取り消したら、先に同意したページも同意前に戻る', !a.agreed());
  const m = consentPage({}, false); m.agree();
  check('5j. 保存できない環境では、開いている間だけ同意が有効(従来どおり)', m.agreed() && (m.withdraw(), !m.agreed()));
}

(async () => {
  console.log('6. 現在の登録データとの照合');
  const p = open();
  const find = (entry, result) => { p.run('loadDetailEntry = __a', () => result); return p.run('findRecentPlaylist(__a)', entry); };
  const hit = await find({ key: 'a-1', streamer: S1 }, Promise.resolve({ playlists: [{ id: 'a-0' }, PL] }));
  check('6a. サイト内の id で現在の登録を見つける', hit === PL);
  check('6b. 登録やVTuberの欄が無くなっていれば null', await find({ key: 'a-9', streamer: S1 }, Promise.resolve({ playlists: [PL] })) === null && await find({ key: 'a-1', streamer: S1 }, Promise.resolve(null)) === null);
  check('6c. 読み込めないときは「登録なし」と区別する(reject)', await find({ key: 'a-1', streamer: S1 }, Promise.reject(new Error('x'))).then(() => false, () => true));

  console.log('7. ページ・方針の記載');
  const home = read('home.js'), privacy = read('privacy.html'), index = read('index.html');
  check('7a. 表示は10件のまま。欄は同意するまで隠す', /RECENT_VIEWED_SHOWN = 10;/.test(home) && /class="section-box api-content" id="recent-viewed-section" hidden/.test(index));
  check('7e. 「履歴を消す」は欄の見出しの横にあり、確認してから消す', /<h2>🕒 最近見た実況<\/h2>\s*<button type="button"[^>]*id="recent-viewed-clear"/.test(index) && /window\.confirm\([^\n]*\)\) return;\s*if \(!clearRecentlyViewed\(\)\)/.test(home));
  check('7f. 任意の削除・取り消し時の即時削除を、プライバシーポリシーに書いている', /「履歴を消す」でいつでも削除/.test(privacy) && /取り消すと、[^\n]*「最近見た実況」の履歴を、すぐに削除します/.test(privacy));
  check('7g. 消すキーは consent.js と common.js で同じ', read('consent.js').includes('HISTORY_KEY = "' + KEY + '"') && COMMON.includes('RECENTLY_VIEWED_KEY = "' + KEY + '"'));
  check('7b. 「再生リストのタイトル」の出典を出さない(使っていないため)', !index.includes('再生リストのタイトル'));
  check('7c. プライバシーポリシーの期限・件数が実装と同じ', /RECENTLY_VIEWED_MAX_AGE_MS = 28 \*/.test(COMMON) && /<strong>最近見た実況<\/strong>[^\n]*最大20件[^\n]*28日/.test(privacy) && !/自動削除はありません/.test(privacy));
  // 実際の登録データでも、id が旧形式の引き継ぎ・保存の条件を満たすこと
  const c = vm.createContext({}); vm.runInContext(read('data-core.js') + read('data-playlists.js'), c);
  check('7d. 登録データの id・VTuber名・ゲーム名は、すべて保存の条件を満たす', vm.runInContext('(() => { const s = new Set(STREAMERS.map((x) => x.name)), g = new Set(GAMES.map((x) => x.name)); return PLAYLISTS.every((p) => /^[\\w-]{1,64}$/.test(p.id) && !/^PL[\\w-]{16,}$/.test(p.id) && s.has(p.streamer) && !p.streamer.includes(" ／ ") && g.has(p.game)); })()', c));
  console.log(`PASS: ${pass}  FAIL: ${fail}`);
  process.exit(fail ? 1 : 0);
})();
