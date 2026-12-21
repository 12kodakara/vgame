// VTuber アイコンの取得日・期限・代替表示(QUALITY-23D-4A)。架空の VTuber と、この PC の中だけの模擬サーバーを使う(YouTube API は使わない)。
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), http = require('http');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const R = require(path.join(ROOT, 'refresh-channel-icons.js')), FA = require(path.join(ROOT, 'fetch-age.js'));
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? ' :: ' + String(detail).slice(0, 400) : '')); } }
const throws = (f) => { try { f(); return false; } catch (e) { return true; } };

const NOW = '2030-03-01T22:30:00Z', nowMs = FA.parseUtc(NOW);
const day = (n) => new Date(Date.parse('2030-03-01T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const ch = (i) => 'UC' + String(i).padStart(22, '0'), nm = (i) => '架空' + i;
const url = (i, v = 'a') => `https://yt3.ggpht.com/${v}${i}=s800-c-k-c0x00ffffff-no-rj`;
const core = (n, icon) => 'const GENRES = [];\nconst STREAMERS = [\n' + Array.from({ length: n }, (_, i) => `  { name: "${nm(i)}", group: "架空 1期", ${icon ? `icon: "${url(i, 'old')}", ` : ''}youtube: "https://www.youtube.com/channel/${ch(i)}", x: "https://x.com/a${i}" },`).join('\n') + '\n];\nconst GAMES = [];\n';

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ic-')), f = (n) => path.join(tmp, n);
  const reqs = []; let mode = 'ok', version = 'a', absent = new Set(), failBatch = null;
  const server = http.createServer((q, s) => {
    const u = new URL(q.url, 'http://x'), ids = (u.searchParams.get('id') || '').split(','); const k = reqs.push({ path: u.pathname, ids, part: u.searchParams.get('part') }) - 1;
    const send = (c, o) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(typeof o === 'string' ? o : JSON.stringify(o)); };
    if (mode === '500' || (mode === 'once' && k === 0)) return send(500, {});
    if (mode === 'quota') return send(403, { error: { errors: [{ reason: 'quotaExceeded' }] } });
    if (mode === 'broken' || failBatch === ids[0]) return send(200, '{broken');
    const bad = { badurl: 'https://example.invalid/x.png', http: 'http://yt3.ggpht.com/x=s88', inject: 'https://yt3.ggpht.com/x"><script>' }[mode];
    send(200, { items: ids.filter((i) => !absent.has(i)).map((i) => ({ id: i, snippet: { title: '秘密の名前', thumbnails: { ...(bad ? {} : { default: { url: 'https://yt3.ggpht.com/small=s88' } }), high: { url: bad || url(Number(i.slice(2)), version) } } } })) });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  process.env.YOUTUBE_API_KEY = 'dummy-key';
  const setup = (n, items) => { fs.writeFileSync(f('core.js'), core(n)); fs.writeFileSync(f('ch.json'), '\uFEFF' + JSON.stringify(Array.from({ length: n }, (_, i) => ({ streamer: nm(i), channelId: ch(i) })))); fs.writeFileSync(f('icons.js'), R.renderIcons({ updatedAt: '', items: items || {} }, Array.from({ length: n }, (_, i) => nm(i)))); reqs.length = 0; };
  const run = async (o = {}) => { reqs.length = 0; return R.run({ ...R.parseArgs([]), core: f('core.js'), channels: f('ch.json'), icons: f('icons.js'), apiBase: base, now: NOW, backoffMs: 0, ...o }); };
  const saved = () => R.readIcons(fs.readFileSync(f('icons.js'), 'utf8')).items;

  try {
    console.log('1. 正常な取得・使用量');
    setup(301); let r = await run();
    check('1a. 301名を50件ずつ7回(7 unit)で取得し、取得日を記録する', r.summary.units === 7 && reqs.length === 7 && reqs.every((q) => q.path === '/channels' && q.part === 'snippet' && q.ids.length <= 50) && Object.keys(saved()).length === 301 && Object.values(saved()).every((e) => e.fetchedAt === day(0)), JSON.stringify(r.summary));
    check('1b. 保存するのは URL と取得日だけ(チャンネル名・ID は書かない)', !/秘密|UC0/.test(fs.readFileSync(f('icons.js'), 'utf8')) && Object.keys(saved()[nm(0)]).join() === 'url,fetchedAt' && saved()[nm(5)].url === url(5));
    let before = fs.readFileSync(f('icons.js'), 'utf8');
    r = await run({ now: day(13) + 'T22:30:00Z' });
    check('1c. 13日後は取得せず、ファイルも変わらない(0 unit)', r.summary.units === 0 && !r.wrote && fs.readFileSync(f('icons.js'), 'utf8') === before);
    version = 'b'; r = await run({ now: day(14) + 'T22:30:00Z' });
    check('1d. 14日後に取り直し、新しい URL と取得日になる(7 unit)', r.summary.units === 7 && r.summary.changed === 301 && saved()[nm(0)].url === url(0, 'b') && saved()[nm(0)].fetchedAt === day(14));
    let units = 0; setup(301); for (let d = 0; d < 56; d++) units += (await run({ now: day(d) + 'T22:30:00Z' })).summary.units;
    check('1e. 毎日動かして56日で28 unit(14日に1回。30日あたり約15 unit)', units === 28, units);

    console.log('2. 失敗');
    const keep = () => ({ [nm(0)]: { url: url(0, 'k'), fetchedAt: day(-20) }, [nm(1)]: { url: url(1, 'k'), fetchedAt: day(-27) }, [nm(2)]: { url: url(2, 'k'), fetchedAt: day(-28) } });
    for (const m of ['500', 'quota', 'broken', 'badurl', 'http', 'inject']) {
      mode = m; setup(3, keep()); r = await run(); const s = saved();
      check(`2a. [${m}] 取得日を更新しない。28日たったものだけ消える`, r.summary.ok === 0 && s[nm(0)].fetchedAt === day(-20) && s[nm(1)].url === url(1, 'k') && !(nm(2) in s), JSON.stringify(r.summary));
    }
    mode = '500'; setup(301); r = await run();
    check('2b. 失敗が続いても1回の上限(14 unit)を超えて送らない', r.summary.units === 14 && reqs.length === 14, r.summary.units);
    mode = 'quota'; setup(301); r = await run();
    check('2c. 利用枠・キーの問題なら1回で止める', r.summary.units === 1 && r.summary.stopped && r.summary.failed === 301);
    mode = 'once'; setup(3); r = await run();
    check('2d. 一時的な失敗は再試行で戻る(使用量は送った回数)', r.summary.ok === 3 && r.summary.units === 2);
    mode = 'ok'; failBatch = ch(50); setup(120); r = await run(); failBatch = null;
    check('2e. 一部の束だけ失敗したら、ほかは記録する', r.summary.ok === 70 && r.summary.failed === 50 && Object.keys(saved()).length === 70);
    r = await run();
    check('2f. 次の日は、失敗した分だけを取り直す', reqs.length === 1 && r.summary.ok === 50 && Object.keys(saved()).length === 120);
    absent = new Set([ch(1)]); setup(3, keep()); r = await run(); absent = new Set();
    check('2g. 応答に無いチャンネルは取得日を進めない(ほかは更新)', r.summary.missing === 1 && saved()[nm(1)].fetchedAt === day(-27) && saved()[nm(0)].fetchedAt === day(0));
    delete process.env.YOUTUBE_API_KEY; setup(3, keep()); r = await run(); process.env.YOUTUBE_API_KEY = 'dummy-key';
    check('2h. キーが無いときは取得せず、期限切れの削除だけ行う', r.noKey && reqs.length === 0 && Object.keys(saved()).length === 2);

    check('2i. 大きい画像の URL が使えなければ、次の大きさを使う', R.pickIconUrl({ snippet: { thumbnails: { high: { url: 'x' }, default: { url: url(1) } } } }) === url(1) && R.pickIconUrl({}) === null && R.pickIconUrl(undefined) === null);

    console.log('3. 期限・取得日不明・復帰');
    const odd = { [nm(0)]: { url: url(0), fetchedAt: '' }, [nm(1)]: { url: url(1), fetchedAt: '2030/02/28' }, [nm(2)]: { url: url(2), fetchedAt: day(5) }, [nm(3)]: { url: url(3), fetchedAt: day(-27) }, 登録外: { url: url(9), fetchedAt: day(0) } };
    const p = R.purge(odd, [0, 1, 2, 3].map(nm), nowMs);
    check('3a. 取得日が無い・読めない・未来のもの、登録から外れたものは削除する(現在日時で補わない)', Object.keys(p.items).join() === nm(3) && p.expired === 3 && p.removed === 1);
    setup(3, keep()); r = await run({ purgeOnly: true });
    check('3b. 削除だけの実行は通信しない', reqs.length === 0 && r.summary.expired === 1 && r.wrote);
    r = await run();
    check('3c. 削除された後でも、取得に成功すれば復帰する', saved()[nm(2)].url === url(2, 'b') && saved()[nm(2)].fetchedAt === day(0));
    before = fs.readFileSync(f('icons.js'), 'utf8'); fs.writeFileSync(f('icons.js'), 'const CHANNEL_ICONS = {broken');
    check('3d. 記録・登録データが壊れていれば、何も書かずに止まる', await run().then(() => false, () => true) && fs.readFileSync(f('icons.js'), 'utf8') === 'const CHANNEL_ICONS = {broken' && throws(() => R.readNames('const STREAMERS = [];')));
    fs.writeFileSync(f('icons.js'), before);
    r = await run({ dryRun: true, now: day(40) + 'T00:00:00Z' });
    check('3e. 確認のみの実行は通信も書き込みもしない', reqs.length === 0 && !r.wrote && r.summary.due === 3 && fs.readFileSync(f('icons.js'), 'utf8') === before);

    console.log('4. 取得日不明の既存アイコンの移行(data-core.js)');
    const old = core(4, true), st = R.stripCoreIcons(old);
    check('4a. icon だけを取り除き、ほかの登録項目は変えない', st.count === 4 && st.text === core(4, false));
    check('4b. もう一度実行しても変わらない・CRLF も保つ', R.stripCoreIcons(st.text).text === st.text && R.stripCoreIcons(old.replace(/\n/g, '\r\n')).text === st.text.replace(/\n/g, '\r\n'));
    check('4c. 取り除けない形の icon があれば止まる', throws(() => R.stripCoreIcons(old.replace('icon: "', "icon: '").replace('rj", youtube', "rj', youtube"))));
  } finally { server.close(); server.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true }); }

  console.log('5. 画面');
  class El {
    constructor(t) { this.tagName = String(t).toUpperCase(); this.children = []; this.on = {}; this.className = ''; }
    appendChild(c) { c.parent = this; this.children.push(c); return c; }
    prepend(c) { c.parent = this; this.children.unshift(c); }
    remove() { this.parent.children = this.parent.children.filter((x) => x !== this); }
    addEventListener(t, fn) { this.on[t] = fn; }
    set innerHTML(v) { this.children = []; }
    all(p) { return this.children.flatMap((c) => [...(p(c) ? [c] : []), ...c.all(p)]); }
  }
  const stub = () => new Proxy(function () {}, { get: (t, k) => (k === 'length' ? 0 : stub()), apply: () => stub() });
  const page = (items, coreText) => {
    const ls = { getItem: () => null, setItem() {}, removeItem() {} };
    const ctx = { console, window: { __LIST_DATA_GENERATOR__: true, addEventListener() {}, localStorage: ls, location: { href: '' } }, document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => stub(), body: null, head: stub() } };
    vm.createContext(ctx); vm.runInContext(coreText || core(3, true), ctx);
    if (items) vm.runInContext(R.renderIcons({ updatedAt: '', items }, [0, 1, 2].map(nm)), ctx);
    vm.runInContext(read('common.js'), ctx); ctx.document.createElement = (t) => new El(t);
    return (code) => vm.runInContext(code, ctx);
  };
  const today = new Date().toISOString().slice(0, 10);
  const run0 = page({ [nm(0)]: { url: url(0), fetchedAt: today } });
  const icon = (name, at) => run0(`CHANNEL_ICONS.items[${JSON.stringify(name)}] = { url: ${JSON.stringify(url(0))}, fetchedAt: ${JSON.stringify(at)} }, streamerIconUrl(${JSON.stringify(name)}, ${nowMs})`);
  const dates = [...Array.from({ length: 60 }, (_, i) => day(5 - i)), '', null, undefined, 'x', '2030/02/28', '2030-02-30', '2030-02-28T00:00:00Z'];
  check('5a. 画面の判定は、28日・未来・不正な日付とも fetch-age.js の規則と同じ', run0('ICON_MAX_AGE_DAYS') === FA.POLICY.hideDays && dates.every((d) => { const c = FA.classify(d, nowMs).state, v = ['fresh', 'refresh', 'warn'].includes(c); return (icon(nm(1), d) !== null) === (/^\d{4}-\d{2}-\d{2}$/.test(d) && v); }));
  const img = (e) => e.all((c) => c.tagName === 'IMG'), ph = (e, cls) => e.all((c) => c.className.includes(cls));
  let c = run0(`createStreamerCard(${JSON.stringify(nm(0))}, 1)`);
  check('5b. カード: 有効なアイコンを表示する', img(c).length === 1 && img(c)[0].src.includes('a0=s128'));
  img(c)[0].on.error();
  check('5c. カード: 画像が読めなければ頭文字', img(c).length === 0 && ph(c, 'streamer-card-icon--placeholder')[0].textContent === '架');
  c = run0(`createStreamerCard(${JSON.stringify(nm(2))}, 1)`);
  check('5d. カード: 取得日のある記録が無ければ、data-core.js に icon があっても使わず頭文字', img(c).length === 0 && ph(c, 'streamer-card-icon--placeholder').length === 1);
  const none = page(null);
  check('5e. data-icons.js を読み込めなくても頭文字で表示できる', none(`streamerIconUrl(${JSON.stringify(nm(0))})`) === null && img(none(`createStreamerCard(${JSON.stringify(nm(0))}, 1)`)).length === 0);
  const th = (n) => run0(`createPlaylistThumbnail({ streamer: ${JSON.stringify(nm(n))} }, { width: 120, placeholderClass: "ph" })`);
  check('5f. サムネイルの代わりのアイコンも同じ規則', img(th(0)).length === 1 && img(th(2)).length === 0 && ph(th(2), 'ph')[0].textContent === '架');
  check('5g. 危険な名前(__proto__ など)・YouTube 以外の URL は使わない', run0('streamerIconUrl("__proto__")') === null && run0(`CHANNEL_ICONS.items.z = { url: "https://example.invalid/a", fetchedAt: "${today}" }, streamerIconUrl("z")`) === null);
  const js = ['common.js', 'search.js', 'streamer.js', 'streamers.js', 'home.js', 'game.js', 'genre.js', 'series.js', 'singles.js', 'playlists.js', 'ranking.js', 'new.js', 'consent.js'].map(read).join('\n').replace(/^\s*(\/\/|\*).*$/gm, '');
  check('5h. data-core.js の icon を画面で使う箇所が残っていない', !/\b(s|streamer|roster)\.icon\b/.test(js));
  const pages = ['index', 'game', 'genre', 'new', 'playlists', 'ranking', 'search', 'series', 'streamer', 'streamers'];
  check('5i. アイコンを出す全ページが data-icons.js を common.js より前に読み込む', pages.every((x) => { const h = read(x + '.html'), a = h.indexOf('src="data-icons.js"'); return a > 0 && a < h.indexOf('src="common.js"'); }) && read('build-public.ps1').includes('"data-icons.js"'));

  console.log('6. 公開データ・定期更新');
  const names = R.readNames(read('data-core.js')), chs = R.readChannels(read('streamer-channel-ids.json')), rec = R.readIcons(read('data-icons.js'));
  check('6a. 全 VTuber のチャンネルIDがある', names.every((n) => chs.has(n)));
  check('6b. data-icons.js は、読めて、登録のある VTuber の正しい形の記録だけ', Object.keys(rec.items).every((n) => names.includes(n) && R.isUsable(rec.items[n], FA.parseUtc(rec.items[n].fetchedAt))));
  check('6c. 1回の使用量は上限14 unit に収まる(再試行を除く)', Math.ceil(names.length / 50) <= 14);
  const wf = read('.github/workflows/refresh-playlist-meta.yml'), step = /- name: VTuberのアイコンを取り直す\n([\s\S]*?)\n\n/.exec(wf)[1];
  check('6d. 失敗しても更新を止めず、キーはこのステップだけに渡す。再生リストの取得が失敗・中止の日も動く(期限切れの削除。QUALITY-24B-9B-2B)', /continue-on-error: true/.test(step) && /YOUTUBE_API_KEY: \$\{\{ secrets/.test(step) && /if: \$\{\{ !cancelled\(\) && steps\.secret\.outputs\.has_key == 'true' \}\}/.test(step) && /--step icons --cap 14\b/.test(step) && /--max-units "\$\{units\}" --period-days 14/.test(step));
  check('6e. アイコンだけが変わった日も commit と Pages の更新を行う(Pages は commit の成功で要求)', (wf.match(/steps\.icons\.outputs\.changed == 'true'/g) || []).length === 1 && /git add [^\n]*data-icons\.js/.test(wf) && /if: \$\{\{ !cancelled\(\) && steps\.commit\.outcome == 'success' \}\}/.test(wf));
  check('6f. workflow 名・API の表記は従来どおり。Artifact・アイコンのキャッシュを作らない', /^name: playlist metadata refresh$/m.test(wf) && wf.includes('API $($s.apiUnits)unit') && !/upload-artifact/.test(wf) && !/path: .*icon/.test(wf));
  const src = read('refresh-channel-icons.js');
  check('6g. 使用量の表記は1行だけ(DISCOVER の合計に1回だけ入る)。ログに名前・ID・URL を出さない', (src.match(/API \$\{s\.units\} unit/g) || []).length === 1 && src.split('\n').filter((l) => /console\.(log|error)/.test(l)).every((l) => !/\.url|channelId|names\[|\bn\}/.test(l)));
  console.log(`PASS: ${pass}  FAIL: ${fail}`);
  process.exit(fail ? 1 : 0);
})();
