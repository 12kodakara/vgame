// update-playlist-state.js のオフラインテスト(通信なし。一時フォルダだけを使う)
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const S = require('../update-playlist-state.js');

let pass = 0, fail = 0;
function check(name, ok) { if (ok) pass++; else { fail++; console.log('  [FAIL] ' + name); } }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vgame-state-test-'));
const T = (d, h = 19) => `2026-12-${String(d).padStart(2, '0')}T${h}:00:00Z`;
function result(day, { ids = ['a', 'b'], ok = [], detail = [], problems = [], mode = 'full', status = 'completed' } = {}) {
  return { schemaVersion: 1, run: { runId: String(day), runAttempt: '1', startedAt: T(day), status, abortReason: null, mode }, registeredIds: ids, overviewOk: ok, detailOk: detail, problems };
}
const prob = (playlistId, stage, category, httpStatus = null) => ({ playlistId, stage, category, httpStatus });

try {
  const st = S.emptyState();
  const p = st.playlists;
  S.applyResult(st, result(1, { ok: [['a', 5], ['b', 9]] }));
  check('全件成功', p.a.lastOverviewSuccessAt === T(1) && p.b.lastKnownVideoCount === null && p.a.lastOverviewResult === 'success');
  check('概要の成功は詳細の項目を変えない', p.a.lastDetailAttemptAt === null && p.a.lastDetailSuccessAt === null);
  S.applyResult(st, result(2, { ok: [['a', 6]], detail: ['a'], problems: [prob('b', 'overview', 'missing_in_response')] }));
  check('詳細成功', p.a.lastDetailSuccessAt === T(2) && p.a.consecutiveDetailFailures === 0);
  check('個別の取得不能: 成功日時と本数を保持', p.b.lastOverviewSuccessAt === T(1) && p.b.lastKnownVideoCount === null && p.b.lastFailureAt === T(2) && p.b.lastFailureScope === 'item' && p.b.consecutiveOverviewFailures === 1);
  S.applyResult(st, result(3, { ok: [['a', 6]], problems: [prob('b', 'overview', 'missing_in_response')] }));
  check('連続失敗2回', p.b.consecutiveOverviewFailures === 2 && S.summarize(st, T(3)).overviewFailureStreak.twice === 1);
  const before = JSON.stringify(st);
  check('同一実行の再処理は加算しない', !S.applyResult(st, result(3, { problems: [prob('b', 'overview', 'missing_in_response')] })).applied && JSON.stringify(st) === before);
  check('古い実行で上書きしない', !S.applyResult(st, result(2, { ok: [['b', 1]] })).applied && JSON.stringify(st) === before);
  check('thumbOnly/planOnly は反映しない', !S.applyResult(st, result(4, { mode: 'planOnly', ok: [['b', 1]] })).applied && JSON.stringify(st) === before);
  S.applyResult(st, result(4, { ok: [['a', 6], ['b', 10]] }));
  check('失敗後の成功で回数を0に戻す(失敗日時は残す)', p.b.consecutiveOverviewFailures === 0 && p.b.lastKnownVideoCount === null && p.b.lastFailureAt === T(3));
  // 再試行で復旧した実行は problems に現れず、成功として届く
  S.applyResult(st, result(5, { ok: [['a', 0], ['b', 10]], problems: [prob('a', 'overview', 'zero_count')] }));
  check('0本: 失敗にしない(本数は保存しない)', p.a.lastOverviewResult === 'zero_count' && p.a.lastKnownVideoCount === null && p.a.consecutiveOverviewFailures === 0);
  S.applyResult(st, result(6, { ok: [['b', 10]], problems: [prob('a', 'overview', 'count_invalid')] }));
  check('不正値', p.a.consecutiveOverviewFailures === 1 && p.a.lastKnownVideoCount === null);
  S.applyResult(st, result(7, { ok: [['a', 7], ['b', 11]], problems: [prob('a', 'detail', 'carried_over_limit'), prob('b', 'detail', 'quota_exceeded', 403)] }));
  check('持ち越し: 試行日時・失敗回数を変えない', p.a.lastDetailAttemptAt === T(2) && p.a.consecutiveDetailFailures === 0 && p.a.detailPending);
  check('明細のクォータ超過は全体障害', p.b.consecutiveDetailFailures === 1 && p.b.lastFailureScope === 'global' && p.b.lastOverviewSuccessAt === T(7));
  S.applyResult(st, result(8, { status: 'aborted', problems: [prob('a', 'overview', 'network_error'), prob('b', 'overview', 'network_error')] }));
  check('全体通信障害', p.a.lastFailureScope === 'global' && p.a.lastOverviewSuccessAt === T(7) && S.summarize(st, T(8)).failingGlobal === 2);
  check('未実施のIDは変えない', (() => { S.applyResult(st, result(9, { status: 'aborted', ok: [['a', 7]] })); return p.b.lastOverviewAttemptAt === T(8) && p.b.consecutiveOverviewFailures === 1; })());

  S.applyResult(st, result(10, { ids: ['a', 'b', 'n'], ok: [['a', 7], ['b', 11]] }));
  check('新規登録は未取得から', p.n.firstTrackedAt === T(10) && p.n.lastOverviewSuccessAt === null && S.summarize(st, T(10)).neverSucceeded === 1);
  S.applyResult(st, result(11, { ids: ['a', 'b'], ok: [['a', 7]] }));
  check('登録解除は印を付けて集計から除く', p.n.removedAt === T(11) && S.summarize(st, T(11)).tracked === 2);
  S.applyResult(st, { ...result(12, { ids: ['a', 'b'] }), run: { ...result(12).run, startedAt: '2027-01-20T00:00:00Z' } });
  check('30日を過ぎた登録解除IDは削除', !p.n);
  const many = S.emptyState();
  S.applyResult(many, result(1, { ids: ['a', 'b', 'c', 'd'] }));
  check('半数超の消失は登録解除にしない', S.applyResult(many, result(2, { ids: ['a'] })).removalSkipped === 3 && !many.playlists.d.removedAt);
  check('登録IDが空の結果は反映しない', !S.applyResult(many, result(3, { ids: [] })).applied);

  const dup = S.emptyState();
  S.applyResult(dup, result(1, { ids: ['a'], ok: [['a', 3]], detail: ['a'], problems: [prob('a', 'detail', 'api_error', 500)] }));
  check('同じ実行で明細が失敗後に成功したら失敗に数えない', dup.playlists.a.consecutiveDetailFailures === 0 && dup.playlists.a.lastDetailResult === 'success' && !dup.playlists.a.detailPending && dup.playlists.a.lastFailureAt === null);

  const age = S.emptyState();
  S.applyResult(age, result(1, { ids: ['a'], ok: [['a', 1]] }));
  const at = (iso) => Object.entries(S.summarize(age, iso).overviewAge).find(([, v]) => v === 1)[0];
  check('経過日数の区分', [at(T(2)), at(T(4)), at(T(8)), at(T(31)), at('2027-01-05T00:00:00Z')].join() === 'within1d,d1to3,d3to7,d7to30,over30d');
  check('ISOでない結果は拒否', (() => { try { S.applyResult(age, { ...result(2), run: { startedAt: '2026/12/02', mode: 'full' } }); return false; } catch { return true; } })());

  const file = path.join(tmp, 'state.json');
  check('ファイル欠落は初期化', S.loadState(file).origin === 'initialized');
  S.saveState(file, st);
  const back = S.loadState(file);
  check('保存と読み込み・一時ファイルを残さない', back.origin === 'loaded' && JSON.stringify(back.state) === JSON.stringify(st) && !fs.existsSync(file + '.part'));
  const old = JSON.parse(JSON.stringify(st)); old.playlists.a.lastKnownVideoCount = 6; old.playlists.b.lastKnownVideoCount = 11;
  fs.writeFileSync(file, JSON.stringify(old));
  const oldBack = S.loadState(file);
  check('古い形式の本数(lastKnownVideoCount)は読み込み時に消し、項目は作り直さない(QUALITY-24B-9B-2)', oldBack.reset === 0 && oldBack.state.playlists.a.lastKnownVideoCount === null && oldBack.state.playlists.b.lastKnownVideoCount === null && oldBack.state.playlists.a.firstTrackedAt === st.playlists.a.firstTrackedAt);
  fs.writeFileSync(file, '{ broken');
  check('破損は退避して初期化', S.loadState(file).origin === 'recovered' && fs.existsSync(file + '.corrupt') && !fs.existsSync(file));
  const bad = JSON.parse(JSON.stringify(st)); bad.playlists.a.consecutiveOverviewFailures = -1; bad.playlists.b.lastOverviewSuccessAt = 'yesterday';
  fs.writeFileSync(file, JSON.stringify(bad));
  check('不正な項目は初期化対象', S.loadState(file).reset === 2);
  fs.writeFileSync(file, JSON.stringify({ schemaVersion: 2, playlists: {} }));
  check('新しい schemaVersion は書き換えない', (() => { try { S.loadState(file); return false; } catch { return fs.existsSync(file); } })());

  const script = path.join(__dirname, '..', 'update-playlist-state.js');
  const cli = (r, s) => cp.spawnSync(process.execPath, [script, '--result', r, '--state', s], { encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: path.join(tmp, 'summary.md') } });
  const rp = path.join(tmp, 'result.json');
  fs.writeFileSync(rp, JSON.stringify(result(1, { ok: [['a', 5]], problems: [prob('b', 'overview', 'missing_in_response')] })));
  const s1 = path.join(tmp, 's1.json');
  let r = cli(rp, s1);
  check('CLI: 更新して件数だけを表示(IDは出さない)', r.status === 0 && /管理 2件/.test(r.stdout) && !/"a"|playlistId/.test(r.stdout + fs.readFileSync(path.join(tmp, 'summary.md'), 'utf8')));
  r = cli(path.join(tmp, 'none.json'), s1);
  check('CLI: 結果がなければ状態を変えず失敗', r.status === 1 && fs.existsSync(s1));
  r = cli(rp, path.join(tmp, 'no-dir', 's.json'));
  check('CLI: 保存失敗は終了コード1・パスを出さない', r.status === 1 && !r.stdout.includes(tmp));

  const wf = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'refresh-playlist-meta.yml'), 'utf8').replace(/\r/g, '');
  const steps = wf.split(/^      - name: /m).slice(1).map((x) => ({ name: x.split('\n')[0].trim(), body: x.replace(/^\s*#.*$/gm, '') }));
  const stepAt = (n) => steps.findIndex((x) => x.name === n);
  const body = (n) => (steps[stepAt(n)] || { body: '' }).body;
  const restore = body('取得状態のキャッシュを復元'), save = body('取得状態のキャッシュを保存'), upd = body('取得状態を更新');
  const has = (text, s) => text.includes(s);
  check('WF: 復元→取得→commit→状態更新→状態保存の順', stepAt('取得状態のキャッシュを復元') >= 0 && stepAt('取得状態のキャッシュを復元') < stepAt('再生リスト情報を更新') && stepAt('差分があれば commit して push') < stepAt('取得状態を更新') && stepAt('差分取得キャッシュを保存') < stepAt('取得状態を更新') && stepAt('取得状態を更新') < stepAt('取得状態のキャッシュを保存'));
  check('WF: 状態キャッシュは実行ごとの専用キーで、差分取得キャッシュと別', has(restore, 'key: playlist-state-${{ github.run_id }}-${{ github.run_attempt }}') && /restore-keys: playlist-state-$/m.test(restore) && has(restore, 'path: playlist-state-cache.json') && has(save, 'path: playlist-state-cache.json') && has(save, 'steps.state_cache.outputs.cache-primary-key') && !has(restore + save, 'playlist-meta'));
  check('WF: 保存は状態更新が成功したときだけ', has(save, "if: always() && steps.state.outcome == 'success'") && /id: state$/m.test(upd));
  check('WF: 状態ファイルを commit・artifact の対象にしない', !/playlist-state|playlist-refresh-result/.test(body('差分があれば commit して push') + body('取得結果を要約')) && !/upload-artifact/.test(wf));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`PASS: ${pass}  FAIL: ${fail}`);
process.exit(fail ? 1 : 0);
