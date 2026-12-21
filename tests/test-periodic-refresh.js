// plan-periodic-refresh.js のオフラインテスト(通信なし。一時フォルダだけを使う)
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const S = require('../update-playlist-state.js');
const P = require('../plan-periodic-refresh.js');

let pass = 0, fail = 0;
function check(name, ok) { if (ok) pass++; else { fail++; console.log('  [FAIL] ' + name); } }
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
const NOW = Date.parse('2027-03-01T19:00:00Z');
const entry = (over) => ({ ...S.newEntry(iso(NOW - 100 * DAY)), ...over });
const ok = (days) => entry({ lastDetailAttemptAt: iso(NOW - days * DAY), lastDetailSuccessAt: iso(NOW - days * DAY) });
const state = (playlists) => Object.assign(S.emptyState(), { historyStartedAt: iso(NOW - 100 * DAY), playlists });
const pick = (st, ids, o) => P.selectCandidates(st, ids, iso(NOW), { headroom: 1000, ...o });

const st = state({ never: entry(), young: ok(20.9), exact: ok(21), old: ok(45), older: ok(60) });
let plan = pick(st, ['never', 'young', 'exact', 'old', 'older']);
check('21日未満は対象外、21日ちょうどと超過は対象(DISCOVER-187F-T: 周期30日→21日)', !plan.order.includes('young') && plan.order.includes('exact') && plan.order.includes('old'));
check('対象になった時刻の古い順(未取得→長期未取得)', plan.order.join() === 'never,older,old,exact');
check('未取得・周期超過の件数', plan.neverFetched === 1 && plan.overdue === 3 && plan.due === 4);
check('状態に無い新規登録IDは対象だが、先に待っているIDより後', pick(st, ['new', 'older']).order.join() === 'older,new');
const same = state(Object.fromEntries(['a', 'b', 'c', 'd'].map((i) => [i, entry()])));
check('同じ時刻のIDの順番は入力順によらず一定', pick(same, ['a', 'b', 'c', 'd']).order.join() === pick(same, ['d', 'c', 'b', 'a']).order.join());
check('同じIDの重複登録は1回', pick(same, ['a', 'a']).order.length === 1);

const failing = state({
  f1now: entry({ lastDetailAttemptAt: iso(NOW - 0.5 * DAY), consecutiveDetailFailures: 1 }),
  f1due: entry({ lastDetailAttemptAt: iso(NOW - 1 * DAY), consecutiveDetailFailures: 1 }),
  f4wait: entry({ lastDetailAttemptAt: iso(NOW - 7 * DAY), consecutiveDetailFailures: 4 }),
  f99: entry({ lastDetailAttemptAt: iso(NOW - 30 * DAY), consecutiveDetailFailures: 99 }),
  fresh: entry(),
});
plan = pick(failing, Object.keys(failing.playlists));
check('失敗が続くIDは間隔を空け、待っている未取得IDより前に出ない', plan.order[0] === 'fresh' && !plan.order.includes('f1now') && !plan.order.includes('f4wait') && plan.order.includes('f1due') && plan.order.includes('f99'));

const ids = Array.from({ length: 6811 }, (_, i) => 'id' + i);
check('上限件数は登録件数と周期から決まる', P.selectCandidates(S.emptyState(), ids, iso(NOW)).maxIds === 357);   // 6811 * 1.1 / 21 = 356.8 → 357(周期21日。30日では250)
check('既定の周期は21日で、30日を超えない余裕を持つ', P.DEFAULTS.periodDays === 21 && P.DEFAULTS.warnDays === 25 && P.DEFAULTS.periodDays + 8 === 29);
check('25日以上は警告の件数に数える(失敗や遅延で未更新のものを可視化)', P.selectCandidates(st, ['never', 'young', 'exact', 'old', 'older'], iso(NOW), { headroom: 1000 }).overWarn === 2);
check('周期・余裕・最大件数を変えられる', P.selectCandidates(S.emptyState(), ids, iso(NOW), { periodDays: 7, maxIds: 5000 }).maxIds === 1071 && P.selectCandidates(S.emptyState(), ids, iso(NOW), { maxIds: 100 }).maxIds === 100);
check('不正な設定値は拒否', [{ periodDays: 0 }, { headroom: 0.5 }, { maxIds: -1 }, { periodDays: NaN }].every((o) => { try { pick(st, ['old'], o); return false; } catch { return true; } }));

// 通常取得の成功も周期管理に反映される(同じ状態の更新を通る)
const applied = S.emptyState();
const result = (at, detailOk) => ({ schemaVersion: 1, run: { startedAt: at, status: 'completed', mode: 'full' }, registeredIds: ['a', 'b'], overviewOk: [['a', 1], ['b', 1]], detailOk, problems: [] });
S.applyResult(applied, result(iso(NOW - DAY), ['a']));
check('直近に詳細取得できたIDは選ばない', pick(applied, ['a', 'b']).order.join() === 'b');
const summary = S.summarize(Object.assign(S.emptyState(), { playlists: { a: ok(1), x: entry({ consecutiveOverviewFailures: 3 }), y: entry() } }), iso(NOW));
check('一巡の進捗: 取得不能の未取得を分けて数える', summary.detailNeverUnavailable === 1 && summary.detailAge.unknown === 2);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vgame-periodic-test-'));
try {
  const data = path.join(tmp, 'data.js'), sf = path.join(tmp, 'state.json'), out = path.join(tmp, 'plan.json');
  fs.writeFileSync(data, '  {\r\n    playlistId: "a",\r\n  },\r\n  {\r\n    playlistId: "b",\r\n  }\r\n');
  const script = path.join(__dirname, '..', 'plan-periodic-refresh.js');
  const cli = (extra = []) => cp.spawnSync(process.execPath, [script, '--data', data, '--state', sf, '--out', out, ...extra], { encoding: 'utf8' });
  const read = () => JSON.parse(fs.readFileSync(out, 'utf8'));
  let r = cli();
  check('CLI: 状態が無くても件数は上限まで(急増しない)・IDを表示しない', r.status === 0 && read().maxIds === 1 && read().due === 2 && !/"a"/.test(r.stdout));
  fs.writeFileSync(sf, '{ broken'); r = cli();
  check('CLI: 破損した状態は書き換えず、未取得として扱う', r.status === 0 && read().due === 2 && fs.readFileSync(sf, 'utf8') === '{ broken' && !fs.existsSync(sf + '.corrupt'));
  fs.writeFileSync(sf, JSON.stringify({ schemaVersion: 2, playlists: {} })); fs.rmSync(out); r = cli();
  check('CLI: 計画を作れないときは警告だけ(通常の更新を止めない)', r.status === 0 && /::warning/.test(r.stdout) && !fs.existsSync(out) && !r.stdout.includes(tmp));

  const wf = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'refresh-playlist-meta.yml'), 'utf8').replace(/\r/g, '');
  const names = [...wf.matchAll(/^      - name: (.*)$/gm)].map((m) => m[1].trim());
  const at = (n) => names.indexOf(n);
  check('WF: 状態の復元→対象選定→取得の順', at('取得状態のキャッシュを復元') >= 0 && at('定期詳細再取得の対象を選定') > at('取得状態のキャッシュを復元') && at('定期詳細再取得の対象を選定') < at('再生リスト情報を更新'));
  check('WF: 同じ計画ファイルを渡し、全体の上限は割り当て(最大 786。QUALITY-24B-9B-2B)', /--out "\$\{RUNNER_TEMP\}\/periodic-plan\.json"/.test(wf) && /-PeriodicPlanPath \(Join-Path \$env:RUNNER_TEMP "periodic-plan\.json"\)/.test(wf) && /-MaxUnits \$\{\{ steps\.grant_pl\.outputs\.units \}\} /.test(wf) && /--step playlists --cap 786 /.test(wf));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`PASS: ${pass}  FAIL: ${fail}`);
process.exit(fail ? 1 : 0);
