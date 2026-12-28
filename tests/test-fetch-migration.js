/**
 * 期限管理の追加修正(DISCOVER-187F-T-1)のテスト: 猶予の上限・単発実況の再取得と期限・公開失敗時の取得日時・移行途中の影響。
 * 実 API は使わない(モックの HTTP サーバーを 127.0.0.1 に立てる)。実データ(data-standalone.js 等)は読むだけで変更しない。
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const http = require('http');
const cp = require('child_process');
const A = require('../fetch-age.js');
const E = require('../export-fetch-record.js');
const P = require('../purge-expired-api-data.js');
const R = require('../refresh-standalone-meta.js');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) pass++; else { fail++; console.log('  [FAIL] ' + name + (detail ? '\n         ' + detail : '')); } }
const DAY = 86400000;
const NOW = Date.parse('2026-12-13T05:00:00Z');
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const ago = (d) => iso(NOW - d * DAY);

(async () => {
  // ---- 1. 猶予(取得日時が不明な項目の表示)は延ばせない ----
  const N = (s) => Date.parse(s);
  check('1a. 猶予の最終日 = graceStart + 21日(graceUntil を遠い日付にしても延びない)', A.graceEndMs('2026-12-14', '2099-01-01') === N('2027-01-04T00:00:00Z'));
  check('1b. graceUntil は短くはできる', A.graceEndMs('2026-12-14', '2026-12-20') === N('2026-12-20T00:00:00Z'));
  check('1c. graceStart が空でも、コードの最終期限(UNKNOWN_HARD_LIMIT)で打ち切られる(無期限に表示しない)', A.graceEndMs('', '') === N(A.UNKNOWN_HARD_LIMIT + 'T00:00:00Z') && A.graceEndMs('', '2099-01-01') === N(A.UNKNOWN_HARD_LIMIT + 'T00:00:00Z'));
  check('1d. graceStart・graceUntil が読めなければ猶予なし(安全側)', A.graceEndMs('bad', '') === null && A.graceEndMs('2026-12-14', 'bad') === null);
  const inGrace = (now, gi) => A.isVisible('unknown', now, gi);
  check('1e. 不明な項目の表示: 猶予中は表示、猶予の最終日で非表示、設定を延ばしても戻らない', inGrace(N('2026-12-20T00:00:00Z'), { start: '2026-12-14', until: '' }) && !inGrace(N('2027-01-04T00:00:00Z'), { start: '2026-12-14', until: '2099-01-01' }) && !inGrace(N('2027-02-15T00:00:00Z'), { start: '', until: '2099-01-01' }));
  check('1f. 猶予中でも、取得日時のある項目の期限(28日)は猶予で延びない', A.isVisible(A.classify('2026-10-01', N('2026-12-13T00:00:00Z')).state, N('2026-12-13T00:00:00Z'), { start: '2026-12-13', until: '' }) === false);

  // ---- 2. 単発実況の再取得(モックの videos.list) ----
  const sample = `const STANDALONE_PLAYS = [
  {
    id: "single-001",
    title: "実況A(運営者の登録名)",
    streamer: "S1",
    game: "ゲームA",
    genre: "horror",
    format: "single",
    videos: [
      { title: "旧タイトルA【S1】", url: "https://www.youtube.com/watch?v=AAAAAAAAAAA", publishedDate: "2026-01-01" }
    ],
    addedDate: "2026-09-30"
  },
  {
    id: "multi-001",
    title: "実況B",
    streamer: "S2",
    game: "ゲームB",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "B その1", url: "https://www.youtube.com/watch?v=BBBBBBBBBBB", publishedDate: "2026-02-01" },
      { title: "B その2", url: "https://www.youtube.com/watch?v=CCCCCCCCCCC", publishedDate: "2026-02-02" }
    ],
    addedDate: "2026-09-30"
  },
];
`;
  check('2a. モックの単発実況データから動画行を3本読める', R.listVideos(sample).length === 3 && R.listVideos(sample).map((v) => v.id).join() === 'AAAAAAAAAAA,BBBBBBBBBBB,CCCCCCCCCCC');
  check('2b. 公開日は日本時間の日付(UTC 15:00 = 翌日)', R.jstDate('2026-01-01T15:00:00Z') === '2026-01-02' && R.jstDate('2026-01-01T14:59:59Z') === '2026-01-01' && R.jstDate('x') === null);
  const pl = R.planIds(['AAAAAAAAAAA', 'BBBBBBBBBBB', 'CCCCCCCCCCC', 'AAAAAAAAAAA'], { BBBBBBBBBBB: ago(30).slice(0, 10), CCCCCCCCCCC: ago(5).slice(0, 10) }, NOW, 21);
  check('2c. 対象: 記録なし(不明)→ 古い順。21日未満は対象外・重複は1回', pl.join() === 'AAAAAAAAAAA,BBBBBBBBBBB');
  const a1 = R.applyReturned(sample, { AAAAAAAAAAA: { title: '新タイトルA "引用" \\ 記号', publishedAt: '2026-01-01T16:00:00Z' } });
  check('2d. 返ってきた動画だけ title・publishedDate を書き換える(エスケープ済み)。他の動画・実況全体の登録名は変えない', /title: "新タイトルA \\"引用\\" \\\\ 記号", url: "https:\/\/www\.youtube\.com\/watch\?v=AAAAAAAAAAA", publishedDate: "2026-01-02"/.test(a1.text) && a1.text.includes('title: "実況A(運営者の登録名)"') && a1.text.includes('B その1') && a1.stats.titleChanged === 1 && a1.stats.dateChanged === 1);
  let vthrew = false; try { R.verifyStandalone(sample, a1.text); } catch { vthrew = true; }
  let v2 = false; try { R.verifyStandalone(sample, a1.text.replace('url: "https://www.youtube.com/watch?v=BBBBBBBBBBB"', 'url: "https://www.youtube.com/watch?v=ZZZZZZZZZZZ"')); } catch { v2 = true; }
  check('2e. 書き換え後の確認: 登録項目・URL・件数が同じなら通り、URL が変わったら拒否する', !vthrew && v2);
  check('2f. 公開日が外れた行(期限切れ)も、取得できれば公開日つきに戻せる', R.applyReturned(sample.replace(', publishedDate: "2026-02-01"', ''), { BBBBBBBBBBB: { title: 'B その1', publishedAt: '2026-02-01T00:00:00Z' } }).text.includes('v=BBBBBBBBBBB", publishedDate: "2026-02-01"'));

  // モックの HTTP サーバー(キーが URL に入っていることも確認。応答は呼び出しごとに切り替える)
  let mode = 'ok';
  const calls = [];
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    calls.push({ path: u.pathname, ids: (u.searchParams.get('id') || '').split(','), hasKey: !!u.searchParams.get('key') });
    if (mode === 'quota') { res.writeHead(403, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { errors: [{ reason: 'quotaExceeded' }], message: 'quota' } })); return; }
    if (mode === 'error') { res.writeHead(500); res.end('x'); return; }
    if (mode === 'invalid') { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"nothing":true}'); return; }
    const ids = (u.searchParams.get('id') || '').split(',');
    const items = ids.filter((id) => id !== 'CCCCCCCCCCC').map((id) => ({ id, snippet: { title: id === 'AAAAAAAAAAA' ? '更新後A' : 'B その1', publishedAt: id === 'AAAAAAAAAAA' ? '2026-01-01T16:00:00Z' : '2026-02-01T00:00:00Z' } }));   // C は返らない(非公開・削除)
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ items }));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/youtube/v3';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-'));
  const dp = path.join(tmp, 'data-standalone.js'), rp = path.join(tmp, 'data-fetched-s.js');
  const resetFiles = () => { fs.writeFileSync(dp, sample); fs.writeFileSync(rp, R.renderRecord({ version: 1, updatedAt: '', graceStart: '', graceUntil: '', items: {} })); };
  const opts = (over) => Object.assign({ data: dp, record: rp, apiBase: base, maxUnits: 100, periodDays: 21, now: iso(NOW), dryRun: false, retries: 1, backoffMs: 0 }, over || {});
  process.env.YOUTUBE_API_KEY = 'TESTKEY_0123456789_DO_NOT_LEAK';
  try {
    resetFiles(); calls.length = 0; mode = 'ok';
    let r = await R.run(opts());
    const after = fs.readFileSync(dp, 'utf8'), rec = R.readRecord(fs.readFileSync(rp, 'utf8'));
    check('2g. 初回(全件不明): 1回の呼び出しで3本をまとめて取得(1 unit)、返った2本だけ更新・記録。返らなかった C は記録しない(期限が延びない)', calls.length === 1 && calls[0].ids.length === 3 && calls[0].hasKey && r.summary.units === 1 && r.summary.ok === 2 && r.summary.missing === 1 && rec.items.AAAAAAAAAAA === '2026-12-13' && rec.items.BBBBBBBBBBB === '2026-12-13' && !('CCCCCCCCCCC' in rec.items));
    check('2h. データ: A の title・公開日が更新され、C は変わらない。graceStart は最初の記録の日', after.includes('title: "更新後A"') && after.includes('publishedDate: "2026-01-02"') && after.includes('B その2') && rec.graceStart === '2026-12-13');
    check('2i. 記録に動画タイトル・公開日などの API の値が入らない(動画IDと日付だけ)', !/更新後A|publishedDate|title/.test(fs.readFileSync(rp, 'utf8').replace(/\/\*[\s\S]*?\*\//, '')));
    // 再実行(同日): 取得済みの動画は21日未満で対象外、C(不明)だけ再試行される
    calls.length = 0; r = await R.run(opts({ now: iso(NOW + 1000) }));
    check('2j. 再実行: 取得済みの A・B は対象外で、返らなかった C だけを再試行する(失敗した動画の取得日時は進まない)', calls.length === 1 && calls[0].ids.join() === 'CCCCCCCCCCC' && !('CCCCCCCCCCC' in R.readRecord(fs.readFileSync(rp, 'utf8')).items));
    // 21日後: A・B が更新対象に戻る
    calls.length = 0; r = await R.run(opts({ now: iso(NOW + 22 * DAY) }));
    check('2k. 21日後: 取得済みの動画も再び対象になり、成功すると取得日が新しくなる(graceStart は変わらない)', calls[0].ids.includes('AAAAAAAAAAA') && R.readRecord(fs.readFileSync(rp, 'utf8')).items.AAAAAAAAAAA === ago(-22).slice(0, 10) && R.readRecord(fs.readFileSync(rp, 'utf8')).graceStart === '2026-12-13');
    // 失敗: HTTP 500(再試行のあと失敗)・クォータ・不正な応答 → データも取得日も変えない
    for (const m of ['error', 'invalid']) {
      resetFiles(); mode = m; calls.length = 0;
      r = await R.run(opts());
      check('2l-' + m + '. API が失敗(' + m + ')しても、データ・記録を変更しない(取得成功日を進めない)。再試行は設定回数まで', fs.readFileSync(dp, 'utf8') === sample && Object.keys(R.readRecord(fs.readFileSync(rp, 'utf8')).items).length === 0 && r.summary.failedBatches === 1 && r.wrote === false && (m === 'error' ? calls.length === 2 : calls.length === 1));
    }
    resetFiles(); mode = 'quota'; r = await R.run(opts());
    check('2m. クォータ上限: 途中で止まり(quota=true)、データ・記録は変えない', r.summary.quota === true && fs.readFileSync(dp, 'utf8') === sample && r.wrote === false);
    // --dry-run は API を呼ばない
    resetFiles(); mode = 'ok'; calls.length = 0; r = await R.run(opts({ dryRun: true }));
    check('2n. --dry-run は API を使わない(0 unit)で、対象件数だけを数える', calls.length === 0 && r.summary.units === 0 && r.summary.targeted === 3 && r.summary.unknown === 3 && r.wrote === false);
    // API キーが無いとき
    const saved = process.env.YOUTUBE_API_KEY; delete process.env.YOUTUBE_API_KEY;
    resetFiles(); let noKey = false; try { await R.run(opts()); } catch (e) { noKey = /YOUTUBE_API_KEY/.test(e.message); }
    process.env.YOUTUBE_API_KEY = saved;
    check('2o. API キーが無ければ何もせずエラー(データは変更しない)', noKey && fs.readFileSync(dp, 'utf8') === sample);
    // CLI: キーが出力に出ない
    resetFiles(); mode = 'error';
    // 同じプロセスのモックサーバーが応答できるよう、非同期で子プロセスを実行する(spawnSync だと固まる)
    const cli = await new Promise((resolve) => { const c = cp.spawn(process.execPath, [path.join(ROOT, 'refresh-standalone-meta.js'), '--data', dp, '--record', rp, '--api-base', base, '--now', iso(NOW), '--retries', '0', '--backoff-ms', '0'], { env: Object.assign({}, process.env) }); let out = '', err = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { err += d; }); c.on('close', (code) => resolve({ status: code, stdout: out, stderr: err })); });
    check('2p. CLI の出力・エラーに API キーの値が出ない', !(cli.stdout + cli.stderr).includes('TESTKEY_0123456789') && /失敗した束 1/.test(cli.stdout));
    // 移行途中の停止: 100本を超える対象でも、上限(max-units)で止まり、続きは次回(取得済みは対象外)
    const many = 'const STANDALONE_PLAYS = [\n  {\n    id: "m",\n    title: "m",\n    streamer: "S",\n    game: "G",\n    genre: "other",\n    format: "multi",\n    videos: [\n' + Array.from({ length: 120 }, (_, i) => '      { title: "t' + i + '", url: "https://www.youtube.com/watch?v=' + String(i).padStart(11, 'x') + '", publishedDate: "2026-01-01" }').join(',\n') + '\n    ],\n    addedDate: "2026-09-30"\n  },\n];\n';
    fs.writeFileSync(dp, many); fs.writeFileSync(rp, R.renderRecord({ version: 1, updatedAt: '', graceStart: '', graceUntil: '', items: {} }));
    server.removeAllListeners('request');
    server.on('request', (req, res) => { const ids = (new URL(req.url, 'http://x').searchParams.get('id') || '').split(','); res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ items: ids.map((id) => ({ id, snippet: { title: 'n' + id, publishedAt: '2026-01-01T00:00:00Z' } })) })); });
    r = await R.run(opts({ maxUnits: 1 }));
    let rec2 = R.readRecord(fs.readFileSync(rp, 'utf8'));
    check('2q. 移行の途中で上限に達しても(1 unit=50本)、取得できた50本だけが記録され、残り70本は不明のまま(補完しない)', r.summary.ok === 50 && Object.keys(rec2.items).length === 50 && r.summary.unknown === 120);
    r = await R.run(opts({ maxUnits: 1, now: iso(NOW + DAY) }));
    check('2r. 翌日の続き: 取得済みの50本を飛ばして、未取得の続きから取る(累計100本)', r.summary.ok === 50 && Object.keys(R.readRecord(fs.readFileSync(rp, 'utf8')).items).length === 100);
    r = await R.run(opts({ maxUnits: 1, now: iso(NOW + 2 * DAY) }));
    check('2s. 3日目に残り20本が済み、全120本が記録される(約3 unit。1本あたり0.02 unit)', r.summary.ok === 20 && Object.keys(R.readRecord(fs.readFileSync(rp, 'utf8')).items).length === 120);
  } finally { server.close(); fs.rmSync(tmp, { recursive: true, force: true }); }

  // ---- 3. 単発実況の期限(削除・表示) ----
  const rec3 = { items: { AAAAAAAAAAA: ago(40).slice(0, 10), BBBBBBBBBBB: ago(5).slice(0, 10) } };   // C は記録なし(不明)
  const pu = P.purgeStandaloneText(sample, rec3, NOW);
  check('3a. 29日以上の動画だけ: 公開日を外し、動画タイトルを「ゲーム名 実況」に置き換える。5日の B と記録なしの C は触れない。実況全体の登録名は変えない', pu.removed === 1 && /title: "ゲームA 実況", url: "https:\/\/www\.youtube\.com\/watch\?v=AAAAAAAAAAA" \}/.test(pu.text) && pu.text.includes('B その1') && pu.text.includes('B その2') && pu.text.includes('title: "実況A(運営者の登録名)"'));
  let sv = false; try { P.verifySa(sample, pu.text); } catch { sv = true; }
  check('3b. 削除後の確認(実況の件数・登録項目)を通る', !sv);
  check('3c. 削除したあとも、動画行は再取得で戻せる(公開日なしの行も対象)', R.listVideos(pu.text).length === 3 && R.applyReturned(pu.text, { AAAAAAAAAAA: { title: '戻った', publishedAt: '2026-01-01T00:00:00Z' } }).text.includes('title: "戻った", url: "https://www.youtube.com/watch?v=AAAAAAAAAAA", publishedDate: "2026-01-01"'));
  check('3d. 記録がまったく無ければ何も削除しない(不明を期限切れ扱いにしない)', P.purgeStandaloneText(sample, { items: {} }, NOW).removed === 0 && P.purgeStandaloneText(sample, { items: {} }, NOW).text === sample);

  // 表示(common.js の getAllStandalone)
  const stub = () => new Proxy(function () {}, { get: (t, k) => (k === 'length' ? 0 : stub()), apply: () => stub() });
  const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const loadC = (extra) => {
    const ctx = { console, localStorage: storage, window: { __LIST_DATA_GENERATOR__: true, addEventListener() {}, localStorage: storage, location: { href: '' } }, document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => stub(), body: null, head: stub() } };
    vm.createContext(ctx);
    vm.runInContext(read('data-core.js'), ctx);
    vm.runInContext(sample, ctx);
    for (const c of extra) vm.runInContext(c, ctx);
    vm.runInContext(read('common.js'), ctx, { filename: 'common.js' });
    return ctx;
  };
  const rec = (items, gs, gu) => 'const FETCHED_S = ' + JSON.stringify({ version: 1, updatedAt: '', graceStart: gs || '', graceUntil: gu || '', items }) + ';';
  const at = (ctx, ms, expr) => { ctx.__t = ms; return JSON.parse(JSON.stringify(vm.runInContext('(function () { const _n = Date.now; Date.now = () => __t; try { return ' + expr + '; } finally { Date.now = _n; } })()', ctx))); };
  const fresh = { AAAAAAAAAAA: ago(2).slice(0, 10), BBBBBBBBBBB: ago(2).slice(0, 10), CCCCCCCCCCC: ago(2).slice(0, 10) };
  let ctx = loadC([A && read('fetch-age.js'), rec(fresh)]);
  let all = at(ctx, NOW, 'getAllStandalone()');
  check('3e. 全動画が新しければ元の配列のまま(変更なし)', vm.runInContext('getAllStandalone() === STANDALONE_PLAYS', ctx));
  ctx = loadC([read('fetch-age.js'), rec(Object.assign({}, fresh, { BBBBBBBBBBB: ago(30).slice(0, 10) }))]);
  all = at(ctx, NOW, 'getAllStandalone()');
  const b = all.find((e) => e.id === 'multi-001'), a = all.find((e) => e.id === 'single-001');
  check('3f. 動画が1本でも28日以上なら、その実況の動画の公開日を外し、動画タイトルを「ゲーム名 実況」にする(件数・実況全体の登録名・URL・他の実況は変わらない)', all.length === 2 && b.videos.length === 2 && b.videos.every((v) => !('publishedDate' in v) && v.title === 'ゲームB 実況' && v.url) && b.title === '実況B' && a.videos[0].publishedDate === '2026-01-01' && a.videos[0].title.includes('旧タイトルA'));
  ctx = loadC([read('fetch-age.js'), rec({ AAAAAAAAAAA: ago(2).slice(0, 10) }, ago(0).slice(0, 10))]);   // B・C が不明、猶予開始=今日
  all = at(ctx, NOW + 10 * DAY, 'getAllStandalone()');
  check('3g. 不明な動画: 猶予中(開始から21日以内)は表示、記録のある実況は新しい', all.find((e) => e.id === 'multi-001').videos[0].title === 'B その1' && all.find((e) => e.id === 'single-001').videos[0].publishedDate);
  all = at(loadC([read('fetch-age.js'), rec({ AAAAAAAAAAA: ago(2).slice(0, 10) }, ago(0).slice(0, 10))]), NOW + 22 * DAY, 'getAllStandalone()');   // 同じ画面の中では結果を使い回すので、時刻を変えるときは読み込み直す
  check('3h. 猶予(21日)を過ぎた不明な動画は、graceUntil を延ばしても非表示になる', (() => { const c = loadC([read('fetch-age.js'), rec({ AAAAAAAAAAA: ago(-21).slice(0, 10) }, ago(0).slice(0, 10), '2099-01-01')]); const r2 = at(c, NOW + 22 * DAY, 'getAllStandalone()'); return r2.find((e) => e.id === 'multi-001').videos.every((v) => v.title === 'ゲームB 実況' && !('publishedDate' in v)); })() && all.find((e) => e.id === 'multi-001').videos.every((v) => v.title === 'ゲームB 実況'));
  check('3i. 規則・記録が読み込まれていない環境では従来どおり(元の配列)', vm.runInContext('getAllStandalone() === STANDALONE_PLAYS', loadC([])));

  // ---- 4. 公開失敗時の取得日時・期限管理の失敗時の挙動(ワークフローの配線) ----
  const wf = read('.github/workflows/refresh-playlist-meta.yml').replace(/\r\n/g, '\n');
  check('4a. 期限切れの検査(--check)は継続扱いにせず、失敗したら派生データの再生成・commit・取得状態の保存を行わない', /id: expiry_check\n\s+run: node purge-expired-api-data\.js[^\n]*--check/.test(wf) && !/id: expiry_check\n\s+continue-on-error/.test(wf) && /steps\.expiry_check\.outcome != 'failure' && \(steps\.diff\.outputs\.changed == 'true'/.test(wf) && /steps\.commit\.outcome != 'failure' && steps\.expiry_check\.outcome != 'failure'/.test(wf));
  check('4b. 検査は記録・削除のあと、再生成と commit の前にある', wf.indexOf('期限切れの API 由来データが残っていないことを確認') > wf.indexOf('取得日時の記録を更新し、29日以上') && wf.indexOf('期限切れの API 由来データが残っていないことを確認') < wf.indexOf('派生データ(トップ・詳細・ランキング・新着)を再生成'));
  check('4c. 単発実況の取り直しと記録・削除に data-standalone.js / data-fetched-s.js を含め、commit にも含める。API キーは取り直しのステップ(再生リスト・単発実況・アイコン)だけ', /refresh-standalone-meta\.js --data data-standalone\.js --record data-fetched-s\.js --max-units 100/.test(wf) && /--standalone data-standalone\.js --standalone-record data-fetched-s\.js --apply/.test(wf) && /git add [^\n]*data-standalone\.js data-fetched-s\.js/.test(wf) && (wf.match(/YOUTUBE_API_KEY: \$\{\{ secrets/g) || []).length === 4);
  check('4d. 移行期の取得量は手動実行の入力(periodic_headroom)で上げられ、数値以外は1.1に戻す(式の埋め込みをしない)', /periodic_headroom:/.test(wf) && /HEADROOM_INPUT: \$\{\{ inputs\.periodic_headroom \}\}/.test(wf) && /\^\[0-9\]\+\(\\\.\[0-9\]\+\)\?\$/.test(wf) && /--headroom "\$\{headroom\}"/.test(wf));
  // 検査モード(CLI): 期限切れが残っていれば終了コード3
  const t2 = fs.mkdtempSync(path.join(os.tmpdir(), 'fm2-'));
  try {
    const pdata = path.join(t2, 'p.js'), prec = path.join(t2, 'r.js'), sdata = path.join(t2, 's.js'), srec = path.join(t2, 'sr.js');
    const plist = `const PLAYLISTS = [\n  {\n    id: "a",\n    title: "t",\n    streamer: "S",\n    game: "G",\n    genre: "other",\n    playlistId: "PLxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",\n    thumbnailUrl: "u",\n    videoCount: 3,\n    addedDate: "2026-09-01",\n    updatedDate: "2026-11-01",\n  },\n];\n`;
    fs.writeFileSync(pdata, plist); fs.writeFileSync(sdata, sample); fs.writeFileSync(srec, R.renderRecord({ version: 1, updatedAt: '', graceStart: '', graceUntil: '', items: {} }));
    fs.writeFileSync(prec, E.renderRecord({ version: 1, updatedAt: '2026-12-13', graceStart: '', graceUntil: '', items: { a: { o: ago(40).slice(0, 10), d: ago(2).slice(0, 10) } } }));
    const chk = (args) => cp.spawnSync(process.execPath, [path.join(ROOT, 'purge-expired-api-data.js'), '--data', pdata, '--record', prec, '--standalone', sdata, '--standalone-record', srec, '--now', iso(NOW), ...args], { encoding: 'utf8' });
    let c1 = chk(['--check']);
    check('4e. 検査: 29日以上の項目が残っていれば終了コード3(データは変更しない)', c1.status === 3 && fs.readFileSync(pdata, 'utf8') === plist);
    check('4f. --apply と --check の同時指定は拒否する', chk(['--apply', '--check']).status === 1);
    chk(['--apply']);
    check('4g. 削除したあとの検査は成功(終了コード0)', chk(['--check']).status === 0);
    // 期限管理処理の失敗(登録データが読めない)でも、検査は失敗して commit を止める
    fs.writeFileSync(pdata, plist.replace('const PLAYLISTS', 'const BROKEN'));
    check('4h. 登録データが読めないときは検査もエラー(終了コード1)で、commit を止める', chk(['--check']).status === 1);
  } finally { fs.rmSync(t2, { recursive: true, force: true }); }

  // ---- 5. 実データの規模での影響の試算(読むだけ。合成した取得日時で件数を数える) ----
  const pctx = {}; vm.createContext(pctx);
  vm.runInContext(read('data-core.js') + '\n' + read('data-playlists.js') + '\n' + read('data-standalone.js'), pctx);
  const REAL = JSON.parse(JSON.stringify(vm.runInContext('PLAYLISTS', pctx)));
  // 実データの API 由来の項目は、期限切れの削除で無くなることがある(正常)。試算が実データの状態に左右されないよう、登録だけ実データを使い、API 由来の項目は架空の値にそろえる
  const PL = REAL.map((p, i) => { const q = Object.assign({}, p, { title: '架空の題名 ' + i, videoCount: 1, updatedDate: '2026-12-01', thumbnailUrl: 'https://example.invalid/' + i + '.jpg' }); delete q.titleOrigin; return q; });
  // 実データで項目が無いのは、取得日の記録が無い・不正、または取得から29日以上のときだけ(期限内の値が消えていれば異常)
  const lostFields = (list, items, now) => list.filter((p) => [['o', 'videoCount'], ['d', 'updatedDate'], ['d', 'thumbnailUrl']].some(([k, f]) => { if (f in p) return false; const age = (now - Date.parse((items[p.id] || {})[k] || '')) / DAY; return age >= -1 && age < 29; })).map((p) => p.id);
  const SA = JSON.parse(JSON.stringify(vm.runInContext('STANDALONE_PLAYS', pctx)));
  const count = (now, stamps, gs) => {
    let hiddenO = 0, hiddenD = 0, unknownShown = 0;
    for (const p of PL) {
      const g = A.guardRecord(p, stamps[p.id], now, { start: gs, until: '' });
      if (!('videoCount' in g.record)) hiddenO++;
      if (!('thumbnailUrl' in g.record)) hiddenD++;
      if (!stamps[p.id]) unknownShown += g.removed.length === 0 ? 1 : 0;
    }
    return { hiddenO, hiddenD, unknownShown, shown: PL.length - Math.max(hiddenO, hiddenD) };
  };
  const day0 = Date.parse('2026-12-14T00:00:00Z');
  const none = {};
  const s0 = count(day0, none, '2026-12-14');
  check('5a. 移行開始前(全件不明・猶予中): 非表示 0 件(全 ' + PL.length + ' 件が表示のまま。取得日時を補完しない)', s0.hiddenO === 0 && s0.hiddenD === 0 && PL.length === 6799);
  // 移行の途中(11日目): 半分が取得済み(10日前〜今日)、残りは不明のまま
  const half = {}; PL.forEach((p, i) => { if (i % 2 === 0) half[p.id] = { o: iso(day0 + 11 * DAY).slice(0, 10), d: iso(day0 + 10 * DAY).slice(0, 10) }; });
  const mid = count(day0 + 11 * DAY, half, '2026-12-14');
  check('5b. 移行途中(11日目・半数取得済み): 非表示 0 件。猶予中の不明が約半数', mid.hiddenO === 0 && mid.hiddenD === 0 && PL.filter((p) => !half[p.id]).length === 3399);
  // 完了後(猶予を過ぎても全件記録済み): 非表示 0
  const full = {}; PL.forEach((p) => { full[p.id] = { o: iso(day0 + 20 * DAY).slice(0, 10), d: iso(day0 + 19 * DAY).slice(0, 10) }; });
  const done = count(day0 + 22 * DAY, full, '2026-12-14');
  check('5c. 移行完了後(全件に取得日時): 猶予が終わっても非表示 0 件', done.hiddenO === 0 && done.hiddenD === 0);
  // 取得失敗が続いた場合: 28日間更新されない
  const stale = {}; PL.forEach((p) => { stale[p.id] = { o: iso(day0 + 20 * DAY).slice(0, 10), d: iso(day0 + 19 * DAY).slice(0, 10) }; });
  const failed = count(day0 + 20 * DAY + 29 * DAY, stale, '2026-12-14');
  check('5d. 取得が全件失敗して28日たった場合(最悪ケース): 動画数・最近更新日・サムネイルが全 ' + PL.length + ' 件で非表示(タイトルは「ゲーム名 実況」に置き換わり、ゲーム・配信者は残り、一覧・検索・詳細ページの登録関係は変わらない)', failed.hiddenO === PL.length && failed.hiddenD === PL.length && PL.every((p) => { const g = A.guardRecord(p, stale[p.id], day0 + 49 * DAY, { start: '2026-12-14', until: '' }).record; return g.title === p.game + ' 実況' && g.game === p.game && g.streamer === p.streamer && g.playlistId === p.playlistId && g.genre === p.genre; }));
  // 猶予の終了時: 一部が最後まで不明(取得失敗が続く再生リスト)
  const lost = Object.assign({}, full); PL.slice(0, 40).forEach((p) => { delete lost[p.id]; });
  const grace = count(day0 + 22 * DAY, lost, '2026-12-14');
  check('5e. 猶予の終了時に不明のまま残った40件だけが API 由来の項目を非表示にする(残りは影響なし)', grace.hiddenO === 40 && grace.hiddenD === 40);
  const lostReal = lostFields(REAL, E.readFetched(read('data-fetched.js')).items, Date.now());
  check('5g. 実データで動画数・最近更新日・サムネイルが無い再生リストは、期限切れ(29日以上)か取得日の記録が無いものだけ', lostReal.length === 0, lostReal.length + '件 ' + lostReal.slice(0, 5).join(' / '));
  {
    const base = { id: 'a', videoCount: 1, updatedDate: '2026-01-01', thumbnailUrl: 'u' }, t = Date.parse('2027-03-01T12:00:00Z'), at = (n) => iso(t - n * DAY);
    const lack = (f, stamp) => { const p = Object.assign({}, base); delete p[f]; return lostFields([p], stamp ? { a: stamp } : {}, t).length; };
    check('5h. 欠落の判定: 29日以上・記録なしの欠落は正常、期限内(28日を含む)の欠落は3項目とも異常として検出する', ['videoCount', 'updatedDate', 'thumbnailUrl'].every((f) => lack(f, { o: at(29), d: at(29) }) === 0 && lack(f, null) === 0 && lack(f, { o: at(1), d: at(1) }) === 1 && lack(f, { o: at(28.5), d: at(28.5) }) === 1) && lostFields([base], { a: { o: at(1), d: at(1) } }, t).length === 0);
  }
  // 単発実況
  const saStamps = (n, ago_) => { const m = {}; let k = 0; SA.forEach((e) => (e.videos || []).forEach((v) => { if (k++ < n) { const id = (/[?&]v=([\w-]{11})/.exec(v.url) || [])[1]; if (id) m[id] = ago_; } })); return m; };
  const saCtx = {}; vm.createContext(saCtx);
  const saHidden = (now, stamps, gs) => SA.filter((e) => { let oldest = null, unknown = false; (e.videos || []).forEach((v) => { const st = stamps[(/[?&]v=([\w-]{11})/.exec(v.url) || [])[1]]; if (!st) unknown = true; else if (oldest === null || st < oldest) oldest = st; }); return A.guardStandalone(e, unknown ? undefined : oldest, now, { start: gs, until: '' }).hidden; }).length;
  check('5f. 単発実況(605件): 移行前は非表示0、全動画が取得済みで新しければ0、記録が28日以上古ければ全605件(登録関係・件数は変わらない)', saHidden(day0, {}, '2026-12-14') === 0 && saHidden(day0, saStamps(99999, '2026-12-13'), '2026-12-14') === 0 && saHidden(day0, saStamps(99999, '2026-10-01'), '2026-12-14') === SA.length && SA.length === 605);

  console.log('');
  console.log('PASS: ' + pass + '  FAIL: ' + fail);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
