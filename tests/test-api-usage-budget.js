// 公開側の API 使用量の管理(api-usage-budget.js。直前24時間で 900 unit)を、偽の GitHub API・偽のログで確かめる(QUALITY-24B-9B-2B)。
// 実際の GitHub・YouTube には接続しない。
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const B = require(path.join(ROOT, 'api-usage-budget.js'));

let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) { pass++; console.log('  [OK] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? '\n        ' + detail : '')); } }

const H = 3600000;
const NOW = Date.parse('2026-12-29T22:10:00Z');
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const TOKEN = 'ghs_FAKE_TOKEN_DO_NOT_LEAK_0123456789';
const marked = (grants, used) => Object.entries(grants).map(([s, u]) => `2026-12-29T22:00:00.0Z [api-budget] grant step=${s} units=${u}`).concat(Object.entries(used).map(([s, u]) => `2026-12-29T22:03:00.0Z [api-usage] step=${s} used=${u}`)).join('\n');

// 偽の GitHub API。runs: [{ id, created(ms, 省略時は最初の attempt の終了の10分前), attempts: [{ status, end(ms), log(text|null) }] }]
// 一覧は作成の新しい順・created>= で絞り・per_page/page でページ分け(GitHub と同じ形)。
function fakeGh(runs, { listStatus = 200, attemptStatus = {}, pageStatus = {}, totalExtra = 0, dupFirstOnPage2 = false } = {}) {
  const st = { calls: [], auth: [], urls: [] };
  const created = (r) => (r.created !== undefined ? r.created : r.attempts[0].end - 600000);
  st.fetch = async (url, init = {}) => {
    const u = new URL(url); st.calls.push(u.pathname); st.urls.push(url); st.auth.push((init.headers || {}).authorization);
    if (/\/actions\/workflows\/[^/]+\/runs$/.test(u.pathname)) {
      const page = Number(u.searchParams.get('page') || 1), per = Number(u.searchParams.get('per_page') || 30);
      if (listStatus !== 200 || (pageStatus[page] && pageStatus[page] !== 200)) return { ok: false, status: pageStatus[page] || listStatus, json: async () => ({}) };
      const m = /^>=(.+)$/.exec(u.searchParams.get('created') || '');
      const from = m ? Date.parse(m[1]) : -Infinity;
      const all = runs.filter((r) => created(r) >= from).sort((a, b) => created(b) - created(a));
      let items = all.slice((page - 1) * per, page * per);
      if (dupFirstOnPage2 && page === 2) items = [all[per - 1]].concat(items);   // 前のページの最後と重なる
      return { ok: true, status: 200, json: async () => ({ total_count: all.length + totalExtra, workflow_runs: items.map((r) => ({ id: r.id, run_attempt: r.attempts.length, status: r.attempts[r.attempts.length - 1].status, created_at: iso(created(r)), updated_at: iso(r.attempts[r.attempts.length - 1].end) })) }) };
    }
    const m = /\/actions\/runs\/(\d+)\/attempts\/(\d+)$/.exec(u.pathname);
    if (m) {
      const r = runs.find((x) => String(x.id) === m[1]); const a = r && r.attempts[Number(m[2]) - 1];
      const s = attemptStatus[m[1] + '/' + m[2]] || 200;
      if (!a || s !== 200) return { ok: false, status: s, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => ({ status: a.status, updated_at: iso(a.end) }) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  st.readLog = async ({ runId, attempt }) => { const r = runs.find((x) => x.id === runId); return r ? r.attempts[attempt - 1].log : null; };
  return st;
}
const usage = (gh, more = {}) => B.collectUsage({ fetchImpl: gh.fetch, readLog: gh.readLog, apiBase: 'https://api.invalid', repo: 'owner/repo', token: TOKEN, workflow: 'refresh-playlist-meta.yml', nowMs: NOW, currentRunId: '900', currentAttempt: '1', ...more });

(async () => {
  // 1. ログの読み取り
  {
    check('1a. 記録の行: 手順ごとに used があれば used、無ければ割り当て(grant)を数える', B.parseAttemptLog(marked({ playlists: 786, icons: 14, standalone: 100 }, { playlists: 571, icons: 7, standalone: 1 })).units === 579);
    check('1b. 途中で止まった手順(used なし)は割り当ていっぱいと数える', B.parseAttemptLog(marked({ playlists: 786, icons: 14 }, { icons: 7 })).units === 793);
    check('1c. 割り当て0の手順は0', B.parseAttemptLog(marked({ playlists: 0, icons: 14, standalone: 100 }, { playlists: 0, icons: 0, standalone: 1 })).units === 1);
    const legacy = ['Run ./refresh-playlist-meta.ps1 -MaxUnits 2000 -ReportPath x', '... | API 578unit(HTTP 590回) | ...', 'VTuberアイコン: 301名 | API 7 unit | 取得 301', '単発実況の動画: 1600本 | API 1 unit | ...', 'echo "API $(x) unit"'].join('\n');
    check('1d. この仕組みより前の実行は「API N unit」の行を合計する(DISCOVER と同じ。$( を含む行は除く)', B.parseAttemptLog(legacy).units === 586 && B.parseAttemptLog(legacy).kind === 'legacy');
    check('1e. 前の形式で取得を実行したのに unit の行が無いログは「確かめられない」', B.parseAttemptLog('Run ./refresh-playlist-meta.ps1 -MaxUnits 2000\nerror').ok === false);
    check('1f. API キーが無く取得しなかった実行(行も手順も無い)は0', B.parseAttemptLog('YOUTUBE_API_KEY 未登録').units === 0);
    check('1g. ログが無い・知らない手順名は「確かめられない」', B.parseAttemptLog(null).ok === false && B.parseAttemptLog('[api-budget] grant step=other units=5').ok === false);
    check('1h. 記録の行がある実行では「API N unit」の行を重ねて数えない', B.parseAttemptLog(marked({ playlists: 786 }, { playlists: 500 }) + '\nAPI 500unit\nAPI 500 unit').units === 500);
  }
  // 2. 直前24時間の集計
  {
    const g = fakeGh([
      { id: 800, attempts: [{ status: 'completed', end: NOW - 24 * H, log: marked({ playlists: 786 }, { playlists: 600 }) }] },            // ちょうど24時間前に終了 → 数えない
      { id: 810, attempts: [{ status: 'completed', end: NOW - 24 * H + 1000, log: marked({ playlists: 786 }, { playlists: 300 }) }] },    // 24時間以内 → 数える
    ]);
    const u = await usage(g);
    check('2a. 24時間の境界: ちょうど24時間前に終わった実行は数えず、それより後は数える', u.ok && u.used === 300 && u.attempts === 1, JSON.stringify(u));
    const g2 = fakeGh([{ id: 820, attempts: [
      { status: 'completed', end: NOW - 5 * H, log: marked({ playlists: 786, icons: 14 }, { playlists: 200, icons: 7 }) },
      { status: 'completed', end: NOW - 4 * H, log: marked({ playlists: 579 }, { playlists: 100 }) },
    ] }]);
    const u2 = await usage(g2);
    check('2b. 再実行: 同じ run の全 attempt を数える(207+100)', u2.used === 307 && u2.attempts === 2, JSON.stringify(u2));
    const g3 = fakeGh([{ id: 900, attempts: [{ status: 'completed', end: NOW - 1 * H, log: marked({ playlists: 786 }, { playlists: 400 }) }, { status: 'in_progress', end: NOW, log: null }] }]);
    const u3 = await usage(g3, { currentRunId: '900', currentAttempt: '2' });
    check('2c. 今の attempt は数えず、同じ run の前の attempt は数える', u3.used === 400 && u3.attempts === 1, JSON.stringify(u3));
    const g4 = fakeGh([{ id: 830, attempts: [{ status: 'in_progress', end: NOW - 60000, log: null }] }]);
    const u4 = await usage(g4);
    check('2d. 実行中の別の実行は上限いっぱい(900)と数える', u4.used === 900 && u4.unknown === 1, JSON.stringify(u4));
    const g5 = fakeGh([{ id: 840, attempts: [{ status: 'completed', end: NOW - 2 * H, log: null }] }]);
    const u5 = await usage(g5);
    check('2e. ログが無い(削除済み・反映遅れ)実行は上限いっぱいと数える', u5.used === 900 && u5.unknown === 1);
    const g6 = fakeGh([{ id: 850, attempts: [{ status: 'completed', end: NOW - 2 * H, log: 'x' }] }], { attemptStatus: { '850/1': 500 } });
    const u6 = await usage(g6);
    check('2f. attempt の情報を取得できなければ上限いっぱいと数える', u6.used === 900);
    const u7 = await usage(fakeGh([], { listStatus: 403 }));
    check('2g. 一覧を取得できなければ「確かめられない」(ok=false)', u7.ok === false && u7.reason === 'list_failed');
    // 50件を超える一覧・ページ分け: 120件(2ページ)をすべて見て、24時間以内の実行だけを数える
    const many = []; for (let i = 0; i < 119; i++) many.push({ id: 1000 + i, created: NOW - 30 * H - i * H, attempts: [{ status: 'completed', end: NOW - 30 * H - i * H + 600000, log: marked({}, { playlists: 50 }) }] });
    many.push({ id: 2000, created: NOW - 2 * H, attempts: [{ status: 'completed', end: NOW - H, log: marked({}, { playlists: 7 }) }] });
    const g8 = fakeGh(many); const u8 = await usage(g8);
    check('2h. 50件を超える一覧(120件・2ページ)もすべて取得し、24時間以内の実行だけを数える', u8.ok && u8.used === 7 && g8.urls.filter((x) => /\/runs\?/.test(x)).length === 2, JSON.stringify(u8));
    check('2h2. 一覧は「作成から35日以内」で絞って取得する(再実行は最初の実行から30日以内に限られるため)', g8.urls.filter((x) => /\/runs\?/.test(x)).every((x) => decodeURIComponent(new URL(x).searchParams.get('created')) === '>=' + iso(NOW - 35 * 24 * H)));
    // 古い実行の再実行: 20日前に作られた実行の attempt 2 が1時間前に終わった → 数える(attempt 1 は20日前に終了 → 数えない)
    const old = { id: 3000, created: NOW - 20 * 24 * H, attempts: [{ status: 'completed', end: NOW - 20 * 24 * H + 600000, log: marked({}, { playlists: 500 }) }, { status: 'completed', end: NOW - H, log: marked({ playlists: 786 }, { playlists: 123 }) }] };
    const fillers = []; for (let i = 0; i < 150; i++) fillers.push({ id: 4000 + i, created: NOW - 26 * H - i * 2 * H, attempts: [{ status: 'completed', end: NOW - 25 * H - i * 2 * H, log: marked({}, { playlists: 9 }) }] });
    const u9b = await usage(fakeGh([old, ...fillers]));
    check('2l. 古い実行(20日前に作成・その後に150件の実行)の再実行も漏れなく数える。最初の attempt は24時間より前なので数えない', u9b.ok && u9b.used === 123 && u9b.attempts === 1, JSON.stringify(u9b));
    const tooOld = { id: 3100, created: NOW - 40 * 24 * H, attempts: [{ status: 'completed', end: NOW - H, log: marked({}, { playlists: 300 }) }] };
    check('2m. 作成から35日を超える実行は一覧に入らない(GitHub では再実行できない)', (await usage(fakeGh([tooOld]))).used === 0);
    const dupRuns = []; for (let i = 0; i < 101; i++) dupRuns.push({ id: 5000 + i, created: NOW - 2 * H - i * 60000, attempts: [{ status: 'completed', end: NOW - H, log: marked({}, { playlists: 1 }) }] });
    const u10 = await usage(fakeGh(dupRuns, { dupFirstOnPage2: true }));
    check('2n. ページの境目で同じ実行が重なって返っても1回だけ数える', u10.ok && u10.used === 101 && u10.attempts === 101, JSON.stringify(u10));
    const u11 = await usage(fakeGh([{ id: 6000, attempts: [{ status: 'completed', end: NOW - H, log: marked({}, { playlists: 5 }) }] }], { totalExtra: 1 }));
    check('2o. 件数(total_count)より少なくしか取得できなければ、確かめられないとして止める', u11.ok === false && u11.reason === 'list_incomplete');
    const huge = []; for (let i = 0; i < 1001; i++) huge.push({ id: 10000 + i, created: NOW - 30 * H - i * 60000, attempts: [{ status: 'completed', end: NOW - 29 * H, log: '' }] });
    const u12 = await usage(fakeGh(huge));
    check('2p. 1,000件を超える(ページの上限)なら止める', u12.ok === false && u12.reason === 'too_many_runs');
    const u13 = await usage(fakeGh(dupRuns, { pageStatus: { 2: 502 } }));
    check('2q. 2ページ目の取得に失敗したら止める', u13.ok === false && u13.reason === 'list_failed');
    const g9 = fakeGh([{ id: 860, attempts: [{ status: 'queued', end: NOW, log: null }] }]);
    check('2i. まだ始まっていない(待機中)の実行は0', (await usage(g9)).used === 0);
    check('2j. トークンは認証ヘッダーにだけ使う', g.auth.every((a) => a === 'Bearer ' + TOKEN) && !g.calls.some((c) => c.includes(TOKEN)));
    check('2k. 入力が欠けていれば確かめられない', (await usage(g, { repo: '' })).ok === false && (await usage(g, { workflow: '../x' })).ok === false);
  }
  // 3. 割り当てと記録(900 の内訳)
  const tmp = fs.mkdtempSync(path.join(process.env.VGAME_QUALITY_WORK || os.tmpdir(), 'budget-'));
  try {
    const bf = path.join(tmp, 'b.json');
    const start = async (others, ok = true) => { const g = fakeGh(ok ? (others ? [{ id: 700, attempts: [{ status: 'completed', end: NOW - H, log: marked({}, { playlists: others }) }] }] : []) : [], { listStatus: ok ? 200 : 500 }); return B.check({ budget: bf, fetchImpl: g.fetch, readLog: g.readLog, apiBase: 'https://api.invalid', repo: 'o/r', token: TOKEN, workflow: 'refresh-playlist-meta.yml', nowMs: NOW, currentRunId: '1', currentAttempt: '1' }); };
    const flow = (plUsed, icUsed, saUsed) => {
      const pl = B.grant(bf, 'playlists', 786, 114); B.spend(bf, 'playlists', plUsed === 'all' ? pl : plUsed);
      const ic = B.grant(bf, 'icons', 14); B.spend(bf, 'icons', icUsed === 'all' ? ic : icUsed);
      const sa = B.grant(bf, 'standalone', 100); B.spend(bf, 'standalone', saUsed === 'all' ? sa : saUsed);
      return { pl, ic, sa, b: B.readBudget(bf) };
    };
    await start(0);
    let f = flow('all', 'all', 'all');
    check('3a. ほかの使用なし: 再生リスト 786 / アイコン 14 / 単発 100、合計ちょうど 900', f.pl === 786 && f.ic === 14 && f.sa === 100 && f.b.used === 900 && f.b.remaining === 0, JSON.stringify(f));
    await start(600);
    f = flow('all', 'all', 'all');
    check('3b. 直前24時間に 600 使用: 残り 300 → 再生リスト 186 / アイコン 14 / 単発 100(合計 900 以内)', f.pl === 186 && f.ic === 14 && f.sa === 100 && 600 + f.b.used === 900, JSON.stringify(f));
    await start(850);
    f = flow('all', 'all', 'all');
    check('3c. 残り 50: 再生リストは 0(取得しない)、アイコン 14・単発 36', f.pl === 0 && f.ic === 14 && f.sa === 36 && 850 + f.b.used === 900, JSON.stringify(f));
    await start(900);
    f = flow('all', 'all', 'all');
    check('3d. 残り 0: すべて 0(API を使わない)', f.pl === 0 && f.ic === 0 && f.sa === 0);
    await start(0, false);
    f = flow('all', 'all', 'all');
    check('3e. 使用量を確かめられない: 残り 0 として、すべて 0', B.readBudget(bf).status === 'unknown' && f.pl === 0 && f.ic === 0 && f.sa === 0);
    await start(0);
    const pl = B.grant(bf, 'playlists', 786, 114); const s1 = B.spend(bf, 'playlists', 580);
    const ic = B.grant(bf, 'icons', 14); const s2 = B.spend(bf, 'icons', null);
    check('3f. 実際の使用量を引く(580)。読み取れない手順は割り当てを全部使ったと数える(14)', pl === 786 && s1.used === 580 && s2.used === 14 && !s2.measured && B.readBudget(bf).remaining === 900 - 594);
    fs.rmSync(bf);
    check('3g. 残りの記録が無ければ割り当ては 0', B.grant(bf, 'playlists', 786, 114) === 0);
    fs.writeFileSync(bf, '{broken');
    check('3h. 残りの記録が壊れていれば割り当ては 0', B.grant(bf, 'icons', 14) === 0);
    // 実際の使用量の読み取り
    const rp = path.join(tmp, 'rep.json');
    fs.writeFileSync(rp, JSON.stringify({ run: { status: 'completed' }, summary: { apiUnits: 571 } }));
    const r1 = B.actualFromReport(rp);
    fs.writeFileSync(rp, JSON.stringify({ run: { status: 'running' }, summary: { apiUnits: 3 } }));
    check('3i. 取得結果の記録から実際の使用量を読む。途中のまま(running)の記録は使わない', r1 === 571 && B.actualFromReport(rp) === null && B.actualFromReport(path.join(tmp, 'none.json')) === null);
    const so = path.join(tmp, 'out.txt');
    fs.writeFileSync(so, 'VTuberアイコン: 301名 | 対象 2 | API 1 unit | 取得 2\n');
    const a1 = B.actualFromStdout(so);
    fs.writeFileSync(so, 'エラー\n');
    check('3j. アイコン・単発の要約の行(1行)から使用量を読む。無ければ読めない', a1 === 1 && B.actualFromStdout(so) === null);
    // CLI: grant の値は標準出力、記録の行は標準エラー。check はどの場合も終了コード0・トークンや「API N unit」を出さない
    const env = Object.assign({}, process.env, { GITHUB_TOKEN: TOKEN, GITHUB_REPOSITORY: '', GITHUB_RUN_ID: '1', GITHUB_RUN_ATTEMPT: '1' });
    const c1 = cp.spawnSync(process.execPath, [path.join(ROOT, 'api-usage-budget.js'), 'check', '--budget', bf], { env, encoding: 'utf8', timeout: 20000 });
    const c2 = cp.spawnSync(process.execPath, [path.join(ROOT, 'api-usage-budget.js'), 'grant', '--budget', bf, '--step', 'playlists', '--cap', '786', '--reserve', '114'], { env, encoding: 'utf8', timeout: 20000 });
    const c3 = cp.spawnSync(process.execPath, [path.join(ROOT, 'api-usage-budget.js'), 'spend', '--budget', bf, '--step', 'playlists', '--report', path.join(tmp, 'none.json')], { env, encoding: 'utf8', timeout: 20000 });
    const all = c1.stdout + c1.stderr + c2.stdout + c2.stderr + c3.stdout + c3.stderr;
    check('3k. CLI: 確かめられないとき check は警告・終了コード0・残り0、grant は 0、spend は記録の行を出す', c1.status === 0 && /::warning title=api budget::/.test(c1.stdout) && c2.stdout === '0' && /\[api-budget\] grant step=playlists units=0/.test(c2.stderr) && /\[api-usage\] step=playlists used=0/.test(c3.stdout), all);
    check('3l. CLI の出力にトークン・「API N unit」の形の行を出さない(DISCOVER の集計に重ならない)', !all.includes(TOKEN) && !/API\s*\d+\s*unit/.test(all), all);
    check('3m. CLI の記録の行を、次の実行の読み取りで数えられる', B.parseAttemptLog(all).ok && B.parseAttemptLog(all).units === 0);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  // 4. 上限の数字と workflow
  {
    const wf = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'refresh-playlist-meta.yml'), 'utf8').replace(/\r\n/g, '\n');
    check('4a. 内訳の上限: 再生リスト 786(アイコン・単発の 114 を残す)+アイコン 14+単発 100 = 900', /--step playlists --cap 786 --reserve 114/.test(wf) && /--step icons --cap 14\b/.test(wf) && /--step standalone --cap 100\b/.test(wf) && 786 + 14 + 100 === 900 && B.LIMIT === 900);
    check('4b. 取得の前に直前24時間の使用量を確かめる(900)。トークンは github.token、API キーは渡さない', /api-usage-budget\.js check --budget "\$\{RUNNER_TEMP\}\/api-budget\.json" --limit 900 --workflow refresh-playlist-meta\.yml/.test(wf) && /id: usage\n        env:\n          GITHUB_TOKEN: \$\{\{ github\.token \}\}\n        run:/.test(wf));
    check('4c. 再生リストの取得は割り当てを上限に渡し、0 なら実行しない', /-MaxUnits \$\{\{ steps\.grant_pl\.outputs\.units \}\}/.test(wf) && /steps\.grant_pl\.outputs\.units != '' && steps\.grant_pl\.outputs\.units != '0'/.test(wf));
    check('4d. 3つの取得とも、使った量を記録する(再生リストは取得結果の記録、アイコン・単発は要約の行)', /--step playlists --report "\$\{RUNNER_TEMP\}\/playlist-refresh-report\.json"/.test(wf) && /--step icons --stdout "\$\{RUNNER_TEMP\}\/icons\.out"/.test(wf) && /--step standalone --stdout "\$\{RUNNER_TEMP\}\/standalone\.out"/.test(wf));
    check('4e. アイコン・単発はパイプの失敗を隠さない(pipefail)。残りが無いアイコンは期限切れの削除だけ(--purge-only)', (wf.match(/set -o pipefail/g) || []).length >= 2 && /mode="--purge-only"/.test(wf));
    check('4f. refresh ジョブの権限は contents: write / pages: write / actions: read だけ', /  refresh:\n    runs-on: ubuntu-latest\n(?:    #.*\n)*    permissions:\n      contents: write\n      pages: write\n      actions: read\n/.test(wf));
  }
  console.log('PASS: ' + pass + '  FAIL: ' + fail);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('[FAIL] 例外: ' + e.stack); process.exit(1); });
