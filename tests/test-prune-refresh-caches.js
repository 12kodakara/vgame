// 更新用キャッシュの古い世代・期限切れの世代の削除(prune-refresh-caches.js)と workflow の構成を、偽の API で確かめる(QUALITY-24B-9B-2・9B-2B)。
// 実際の GitHub API・キャッシュには接続しない。
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const P = require(path.join(ROOT, 'prune-refresh-caches.js'));

let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) { pass++; console.log('  [OK] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? '\n        ' + detail : '')); } }

const MAIN = 'refs/heads/main';
const TOKEN = 'ghs_FAKE_TOKEN_DO_NOT_LEAK_0123456789';
const NOW = Date.parse('2026-12-29T22:10:00Z');
const DAY = 86400000;
const ymd = (ms) => new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');
let nextId = 1000;
const C = (key, day, ref = MAIN) => ({ id: nextId++, key, ref, created_at: `2026-12-${String(day).padStart(2, '0')}T22:05:00Z`, size_in_bytes: 1 });
// 新しい形式のキー: 中の値の最も古い取得日が ageDays 日前
const MK = (ageDays, run, attempt = 1) => `playlist-meta-cache-o${ymd(NOW - ageDays * DAY)}-${run}-${attempt}`;

function fakeApi(caches, { listStatus = 200, deleteStatus = {}, pageSize = 100, badShape = false } = {}) {
  const st = { caches: caches.slice(), deleted: [], calls: [], auth: [] };
  st.fetch = async (url, init = {}) => {
    const u = new URL(url);
    st.calls.push((init.method || 'GET') + ' ' + u.pathname);
    st.auth.push((init.headers || {}).authorization || '');
    if ((init.method || 'GET') === 'GET') {
      if (listStatus !== 200) return { ok: false, status: listStatus, json: async () => ({}) };
      const ref = u.searchParams.get('ref');
      const all = st.caches.filter((c) => !ref || c.ref === ref);
      const page = Number(u.searchParams.get('page') || 1);
      const items = all.slice((page - 1) * pageSize, page * pageSize);
      return { ok: true, status: 200, json: async () => (badShape ? { caches: items } : { total_count: all.length, actions_caches: items }) };
    }
    const id = Number(u.pathname.split('/').pop());
    const s = deleteStatus[id] || 204;
    if (s === 204) { st.deleted.push(id); st.caches = st.caches.filter((c) => c.id !== id); }
    return { ok: s < 300, status: s, json: async () => ({}) };
  };
  return st;
}
const go = (api, keep, more = {}) => P.run({ fetchImpl: api.fetch, apiBase: 'https://api.invalid', repo: 'owner/repo', token: TOKEN, keep, nowMs: NOW, ...more });
const ids = (...cs) => cs.map((c) => c.id).sort().join();
const del = (api) => api.deleted.slice().sort().join();

(async () => {
  // 1. 通常: 今回保存した世代だけを残し、期限内の古い世代を ID で削除。対象外は残す
  {
    const m1 = C(MK(3, 150), 20), m2 = C(MK(2, 200), 21);
    const s1 = C('playlist-state-150-1', 20), s2 = C('playlist-state-200-1', 21);
    const py = C('setup-python-Linux-x64-24.04-Ubuntu-python-3.12-pip-abc', 1), dev = C(MK(1, 90), 18, 'refs/heads/dev');
    const pr = C('playlist-state-120-1', 19, 'refs/pull/5/merge'), odd2 = C('playlist-state-200-1-extra', 3);
    const api = fakeApi([m1, m2, s1, s2, py, dev, pr, odd2]);
    const r = await go(api, { meta: m2.key, state: s2.key });
    check('1a. 期限内の古い世代(差分取得1・取得状態1)だけを ID で削除し、今回保存した最新の1世代を残す', r.status === 'ok' && del(api) === ids(m1, s1) && r.kinds.meta.kept === 1 && r.kinds.state.kept === 1, JSON.stringify(r));
    check('1b. 対象外(setup-python・ほかのブランチ・PR・形の違うキー)は削除しない', [py, dev, pr, odd2].every((c) => !api.deleted.includes(c.id)));
    check('1c. 一覧は main に絞って取得し、削除は1件ずつ ID 指定', api.calls.filter((c) => c.startsWith('GET')).length === 1 && api.calls.filter((c) => c.startsWith('DELETE')).every((c) => /\/actions\/caches\/\d+$/.test(c)));
    check('1d. 結果は件数だけ(キー・ID を含まない)', !/playlist-|setup-python|\b1\d{3}\b/.test(JSON.stringify(r)), JSON.stringify(r));
  }
  // 2. 期限切れ(キーの日付から28日)
  {
    const a27 = C(MK(27, 150), 20), a28 = C(MK(28, 140), 19), keep = C(MK(1, 200), 21);
    const api = fakeApi([a27, a28, keep]);
    const r = await go(api, { meta: keep.key });
    check('2a. 28日の境界: キーの日付から28日の世代は削除、27日の世代は「期限内の古い世代」として削除(保持するのは最新だけ)', del(api) === ids(a27, a28) && r.kinds.meta.expired === 1 && r.kinds.meta.older === 1, JSON.stringify(r.kinds.meta));
    const only = C(MK(28, 300), 21);
    const api2 = fakeApi([only]);
    const r2 = await go(api2, { meta: '' });
    check('2b. 最新の世代でも、期限切れなら保存の成否によらず削除する(保存しなかった実行でも)', del(api2) === ids(only) && r2.kinds.meta.status === 'ok_no_key' && r2.kinds.meta.expired === 1, JSON.stringify(r2.kinds.meta));
    const live = C(MK(27, 300), 21);
    const api3 = fakeApi([live]);
    const r3 = await go(api3, { meta: '' });
    check('2c. 保存しなかった実行では、期限内の最新の世代は残す', api3.deleted.length === 0 && r3.kinds.meta.found === 1);
    const kExp = C(MK(28, 400), 21);
    const api4 = fakeApi([kExp]);
    const r4 = await go(api4, { meta: kExp.key });
    check('2d. 今回保存したキーでも、期限切れなら保護しない', del(api4) === ids(kExp) && r4.kinds.meta.status === 'ok_keep_expired');
  }
  // 3. 古い形式・不正なキー
  {
    const old1 = C('playlist-meta-cache-100-1', 19), old2 = C('playlist-meta-cache-150-1', 20);
    const bad1 = C('playlist-meta-cache-o20261399-160-1', 20), bad2 = C(`playlist-meta-cache-o${ymd(NOW + 3 * DAY)}-170-1`, 20), bad3 = C('playlist-meta-cache-old', 2), keep = C(MK(1, 200), 21);
    const api = fakeApi([old1, old2, bad1, bad2, bad3, keep]);
    const r = await go(api, { meta: keep.key });
    check('3a. 古い形式のキー(取得日時が分からない値を含み得る)は安全とみなさず削除する', del(api) === ids(old1, old2) && r.kinds.meta.legacy === 2, JSON.stringify(r.kinds.meta));
    check('3b. 不正な日付・先の日付・形の合わないキーは削除せず、件数を報告する(要確認)', [bad1, bad2, bad3].every((c) => !api.deleted.includes(c.id)) && r.kinds.meta.invalid === 3 && r.status === 'needs_attention');
    const api2 = fakeApi([C('playlist-meta-cache-100-1', 19)]);
    const r2 = await go(api2, { meta: '' });
    check('3c. 保存に失敗した実行でも、古い形式は削除する', api2.deleted.length === 1 && r2.kinds.meta.status === 'ok_no_key');
  }
  // 4. 保存失敗・保存の確認
  {
    const m1 = C(MK(3, 150), 20), s1 = C('playlist-state-150-1', 20), s2 = C('playlist-state-200-1', 21);
    const api = fakeApi([m1, s1, s2]);
    const r = await go(api, { meta: MK(1, 200), state: s2.key });
    check('4a. 保存を確かめられない差分取得キャッシュ: 期限内の世代は削除しない', r.kinds.meta.status === 'ok_not_saved' && !api.deleted.includes(m1.id));
    check('4b. 保存を確かめられた取得状態は古い世代を削除する', del(api) === ids(s1));
    const t1 = C('playlist-state-150-1', 20);
    const api2 = fakeApi([t1]);
    const r2 = await go(api2, { state: '' });
    check('4c. 取得状態を保存しなかった実行では削除しない', r2.kinds.state.status === 'ok_no_key' && api2.deleted.length === 0);
  }
  // 5. 同時実行・attempt
  {
    const m1 = C(MK(3, 100), 19), m2 = C(MK(2, 200), 21), m3 = C(MK(1, 300), 22), ex = C(MK(29, 50), 18);
    const api = fakeApi([m1, m2, m3, ex]);
    const r = await go(api, { meta: m2.key });
    check('5a. 保持するキーより新しい世代があれば、期限内の世代は削除しない(期限切れは削除する)', r.kinds.meta.status === 'ok_newer_exists' && del(api) === ids(ex), JSON.stringify(r.kinds.meta));
    const a1 = C(MK(2, 200, 1), 21), a2 = C(MK(2, 200, 2), 21);
    const api2 = fakeApi([a1, a2]);
    await go(api2, { meta: a2.key });
    check('5b. 同じ run の再実行(attempt 2)では attempt 1 の世代を削除する', del(api2) === ids(a1));
    const api3 = fakeApi([a1, a2]);
    const r3 = await go(api3, { meta: a1.key });
    check('5c. 古い attempt から見て新しい attempt があれば削除しない', r3.kinds.meta.status === 'ok_newer_exists' && api3.deleted.length === 0);
    const t1 = C('playlist-state-100-1', 19), t2 = C('playlist-state-200-1', 21), t3 = C('playlist-state-300-1', 22);
    const api4 = fakeApi([t1, t2, t3]);
    const r4 = await go(api4, { state: t2.key });
    check('5d. 取得状態も、新しい世代があれば削除しない', r4.kinds.state.status === 'ok_newer_exists' && api4.deleted.length === 0);
  }
  // 6. 想定外
  {
    const m1 = C(MK(3, 100), 25), m2 = C(MK(2, 200), 21);
    const api = fakeApi([m1, m2]);
    const r = await go(api, { meta: m2.key });
    check('6a. 作成日時の並びが合わない(古いキーが新しい)ときは期限内の世代を削除しない', r.kinds.meta.status === 'ok_order_unexpected' && api.deleted.length === 0);
    const m3 = Object.assign(C(MK(3, 100), 19), { id: 'x' }), m4 = C(MK(2, 200), 21), m5 = C(MK(30, 90), 18);
    const api2 = fakeApi([m3, m4, m5]);
    const r2 = await go(api2, { meta: m4.key });
    check('6b. ID が整数でない世代があるときは、その種類は何も削除しない', r2.kinds.meta.status === 'skipped_unexpected' && api2.deleted.length === 0);
  }
  // 7. 404・削除の失敗
  {
    const m1 = C(MK(4, 100), 19), m2 = C(MK(3, 150), 20), m3 = C(MK(2, 200), 21);
    const api = fakeApi([m1, m2, m3], { deleteStatus: { [m1.id]: 404 } });
    const r = await go(api, { meta: m3.key });
    check('7a. 404 は削除済みとして成功扱い', r.status === 'ok' && r.kinds.meta.alreadyGone === 1 && r.kinds.meta.deleted === 1);
    const n1 = C(MK(4, 100), 19), n2 = C(MK(3, 150), 20), n3 = C(MK(2, 200), 21), t1 = C('playlist-state-100-1', 19), t2 = C('playlist-state-200-1', 21);
    const api2 = fakeApi([n1, n2, n3, t1, t2], { deleteStatus: { [n1.id]: 500 } });
    const r2 = await go(api2, { meta: n3.key, state: t2.key });
    check('7b. 削除に失敗(500)したら、その後の削除を止める', r2.status === 'stopped_delete_failed' && api2.deleted.length === 0 && api2.calls.filter((c) => c.startsWith('DELETE')).length === 1 && r2.kinds.state.status === 'stopped');
    check('7c. 保持する世代は失敗時も残る', api2.caches.some((c) => c.id === n3.id) && api2.caches.some((c) => c.id === t2.id));
  }
  // 8. 一覧の失敗
  {
    const m1 = C(MK(30, 100), 19);
    for (const [name, o] of [['403', { listStatus: 403 }], ['形が違う', { badShape: true }]]) {
      const api = fakeApi([m1], o);
      const r = await go(api, { meta: '' });
      check('8. 一覧の取得に失敗(' + name + ')したら何も削除しない', /^stopped_list/.test(r.status) && api.deleted.length === 0);
    }
  }
  // 9. 削除上限 20件
  {
    const list = []; for (let i = 0; i < P.MAX_DELETE_PER_KIND + 1; i++) list.push(C(MK(29 + i, 100 + i), 1 + (i % 20)));
    const api = fakeApi(list);
    const r = await go(api, { meta: '' });
    check('9a. 削除候補が上限(20)を超えたら、期限切れでも何も削除せず、件数と理由を報告する', r.kinds.meta.status === 'skipped_too_many' && r.kinds.meta.candidates === 21 && api.deleted.length === 0 && r.status === 'needs_attention', JSON.stringify(r.kinds.meta));
    const list2 = list.slice(0, 20);
    const api2 = fakeApi(list2);
    const r2 = await go(api2, { meta: '' });
    check('9b. ちょうど20件は削除する', api2.deleted.length === 20 && r2.kinds.meta.status === 'ok_no_key');
    const st = []; for (let i = 0; i < 21; i++) st.push(C('playlist-state-' + (100 + i) + '-1', 1 + (i % 20)));
    const k = C('playlist-state-999-1', 21); st.push(k);
    const api3 = fakeApi(st);
    const r3 = await go(api3, { state: k.key });
    check('9c. 取得状態も上限を超えたら削除しない', r3.kinds.state.status === 'skipped_too_many' && r3.kinds.state.candidates === 21 && api3.deleted.length === 0);
  }
  // 10. ページ分け・dry-run・トークン
  {
    const list = []; for (let i = 0; i < 120; i++) list.push(C('other-cache-' + i, 1));
    const m1 = C(MK(3, 100), 19), m2 = C(MK(2, 200), 21); list.push(m1, m2);
    const api = fakeApi(list, { pageSize: 100 });
    await go(api, { meta: m2.key });
    check('10a. 一覧が複数ページでも全体を見て判断する(ほかのキャッシュ120件は残す)', del(api) === ids(m1) && api.caches.length === 121);
    const api2 = fakeApi([C(MK(30, 1), 1), C(MK(2, 200), 21)]);
    const r2 = await go(api2, { meta: '' }, { dryRun: true });
    check('10b. --dry-run は削除しない(候補の件数だけ)', api2.deleted.length === 0 && r2.kinds.meta.targets === 1);
    check('10c. トークンは認証ヘッダーにだけ使う', api2.auth.every((a) => a === 'Bearer ' + TOKEN) && !JSON.stringify(r2).includes(TOKEN));
  }
  // 11. 保存用のキー(中の値の最も古い取得日)
  {
    const d = (n) => new Date(NOW - n * DAY).toISOString().slice(0, 10);
    const o = P.oldestFetchDate({ a: { itemCount: 5, countAt: d(3), checkedAt: d(10), date: '2026-01-01', videoThumb: 'x' }, b: { playlistThumb: 'y', playlistThumbAt: d(20) }, c: { thumbTriedAt: d(40) } }, NOW);
    check('11a. 最も古い取得日を選ぶ(本数 countAt・明細 checkedAt・概要 playlistThumbAt。API の値でない thumbTriedAt は見ない)', P.metaKey(o, 5, 1) === `playlist-meta-cache-o${ymd(NOW - 20 * DAY)}-5-1`);
    check('11b. 本数の取得日が無い古い形式は checkedAt を使う', P.oldestFetchDate({ a: { itemCount: 5, checkedAt: d(7) } }, NOW) === Date.parse(d(7)));
    check('11c. 取得日時が無い・読めない・先の値があれば保存しない(null)', P.oldestFetchDate({ a: { itemCount: 5 } }, NOW) === null && P.oldestFetchDate({ a: { date: 'x', checkedAt: 'bad' } }, NOW) === null && P.oldestFetchDate({ a: { playlistThumb: 'y', playlistThumbAt: d(-5) } }, NOW) === null);
    check('11d. API 由来の値が無いキャッシュは今日の日付', P.oldestFetchDate({}, NOW) === Date.parse(d(0)));
    check('11e. 作ったキーは「新しい形式」と判定され、28日の数え方が削除と一致する', P.classifyMeta(P.metaKey(Date.parse(d(27)), 9, 1), NOW).ageDays === 27 && P.classifyMeta(P.metaKey(Date.parse(d(28)), 9, 1), NOW).ageDays === 28);
    const tmp = fs.mkdtempSync(path.join(process.env.VGAME_QUALITY_WORK || os.tmpdir(), 'key-'));
    try {
      const cf = path.join(tmp, 'c.json'), out = path.join(tmp, 'out.txt');
      fs.writeFileSync(cf, '\uFEFF' + JSON.stringify({ a: { itemCount: 5, countAt: new Date().toISOString().slice(0, 10) } }));
      const env = Object.assign({}, process.env, { GITHUB_OUTPUT: out });
      cp.spawnSync(process.execPath, [path.join(ROOT, 'prune-refresh-caches.js'), 'oldest', '--cache', cf, '--run', '123', '--attempt', '2'], { env, encoding: 'utf8', timeout: 20000 });
      const t1 = fs.readFileSync(out, 'utf8');
      fs.writeFileSync(cf, JSON.stringify({ a: { itemCount: 5 } })); fs.writeFileSync(out, '');
      const c2 = cp.spawnSync(process.execPath, [path.join(ROOT, 'prune-refresh-caches.js'), 'oldest', '--cache', cf, '--run', '123', '--attempt', '2'], { env, encoding: 'utf8', timeout: 20000 });
      check('11f. CLI oldest: キーと ok=true を出す。取得日時の無い値があれば ok=false と警告', /^ok=true\nkey=playlist-meta-cache-o\d{8}-123-2\n$/.test(t1) && fs.readFileSync(out, 'utf8') === 'ok=false\n' && /::warning title=cache key::/.test(c2.stdout), t1);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  // 12. CLI: 前提が欠けたら何も削除しない
  {
    const env = Object.assign({}, process.env, { GITHUB_TOKEN: TOKEN, GITHUB_REPOSITORY: '', GITHUB_STEP_SUMMARY: '' });
    const out = cp.spawnSync(process.execPath, [path.join(ROOT, 'prune-refresh-caches.js'), '--keep-meta', 'x'], { env, encoding: 'utf8', timeout: 20000 });
    const text = (out.stdout || '') + (out.stderr || '');
    check('12. CLI: 前提が欠けたら何も削除せず警告(終了コード0)。トークン・「API N unit」の行を出さない', out.status === 0 && /::warning title=cache prune::/.test(text) && !text.includes(TOKEN) && !/API\s*\d+\s*unit/.test(text), text);
  }
  // 13. workflow の構成
  {
    const wf = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'refresh-playlist-meta.yml'), 'utf8').replace(/\r\n/g, '\n');
    const job = (wf.split(/\n  prune-caches:\n/)[1] || '');
    const head = wf.split(/\njobs:\n/)[0];
    check('13a. 全体の権限は従来のまま(contents: write / pages: write)', /\npermissions:\n  contents: write\n  pages: write\n\n/.test(head));
    check('13b. 削除ジョブの権限は actions: write と contents: read だけ', /\n    permissions:\n      actions: write\n      contents: read\n    steps:/.test(job) && !/pages:|id-token|packages/.test(job));
    check('13c. 削除ジョブに API キーを渡さない・認証情報を残さない', !/YOUTUBE_API_KEY|secrets\./.test(job) && /persist-credentials: false/.test(job));
    check('13d. 保存に成功したキーだけを渡す(差分取得は日付入りのキー)', /meta_key: \$\{\{ steps\.cache_save\.outcome == 'success' && steps\.cache_key\.outputs\.key \|\| '' \}\}/.test(wf) && /state_key: \$\{\{ steps\.state_save\.outcome == 'success' && steps\.state_cache\.outputs\.cache-primary-key \|\| '' \}\}/.test(wf) && /key: \$\{\{ steps\.cache_key\.outputs\.key \}\}/.test(wf));
    check('13e. 削除ジョブは保存の成否によらず毎回動く(取り消し・API キー未登録を除く)', /if: always\(\) && needs\.refresh\.result != 'cancelled' && needs\.refresh\.outputs\.has_key == 'true'/.test(job));
    check('13f. 削除の対象は main だけ', /--ref refs\/heads\/main/.test(job));
    check('13g. 重複実行の防止(concurrency)は workflow 全体のまま', /\nconcurrency:\n  group: playlist-metadata-refresh\n  cancel-in-progress: false\n/.test(wf));
    check('13h. 保存用のキーは中の値の最も古い取得日から作る。取得しなかった・失敗した実行では保存しない', /prune-refresh-caches\.js oldest --cache playlist-meta-cache\.json --run "\$\{\{ github\.run_id \}\}" --attempt "\$\{\{ github\.run_attempt \}\}"/.test(wf) && /if: success\(\) && steps\.secret\.outputs\.has_key == 'true' && steps\.refresh\.outcome == 'success' && steps\.cache_key\.outputs\.ok == 'true'/.test(wf));
    check('13i. 復元は両方の形式の接頭辞で行う(キーの形は従来のまま)', /restore-keys: playlist-meta-cache-\n/.test(wf) && /restore-keys: playlist-state-\n/.test(wf));
  }
  console.log('PASS: ' + pass + '  FAIL: ' + fail);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('[FAIL] 例外: ' + e.stack); process.exit(1); });
