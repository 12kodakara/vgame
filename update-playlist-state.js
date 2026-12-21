// 再生リストごとの取得状態(最終取得日時・連続失敗回数)を更新する。
//   node update-playlist-state.js --result <refresh-playlist-meta.ps1 -ResultPath の出力> --state <状態ファイル>
// 状態ファイルは公開しない(GitHub Actions のキャッシュに置く)。API 呼び出し・登録データの読み書きはしない。
// 状態が消えた場合、過去の取得日時は復元できない(null から管理し直す)。
'use strict';
const fs = require('fs');

const SCHEMA = 1;
const REMOVED_KEEP_DAYS = 30;
const DAY = 86400000;
const TIME_FIELDS = ['firstTrackedAt', 'lastOverviewAttemptAt', 'lastOverviewSuccessAt', 'lastDetailAttemptAt', 'lastDetailSuccessAt', 'lastFailureAt', 'removedAt'];
const COUNT_FIELDS = ['consecutiveOverviewFailures', 'consecutiveDetailFailures'];
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/;

function newEntry(at) {
  return {
    firstTrackedAt: at,
    lastOverviewAttemptAt: null, lastOverviewSuccessAt: null,
    lastDetailAttemptAt: null, lastDetailSuccessAt: null,
    lastFailureAt: null, lastFailureCategory: null, lastFailureScope: null,
    lastOverviewResult: null, lastDetailResult: null,
    consecutiveOverviewFailures: 0, consecutiveDetailFailures: 0,
    lastKnownVideoCount: null, detailPending: false, removedAt: null,
    lastTitleConfirmedAt: null,
  };
}

function validEntry(e) {
  return !!e && typeof e === 'object' &&
    typeof e.firstTrackedAt === 'string' &&
    (e.lastTitleConfirmedAt === undefined || e.lastTitleConfirmedAt === null || (typeof e.lastTitleConfirmedAt === 'string' && ISO.test(e.lastTitleConfirmedAt))) &&
    TIME_FIELDS.every((f) => e[f] === null || (typeof e[f] === 'string' && ISO.test(e[f]))) &&
    COUNT_FIELDS.every((f) => Number.isInteger(e[f]) && e[f] >= 0) &&
    (e.lastKnownVideoCount === null || (Number.isInteger(e.lastKnownVideoCount) && e.lastKnownVideoCount > 0));
}

function emptyState() {
  return { schemaVersion: SCHEMA, historyStartedAt: null, lastRun: null, playlists: Object.create(null) };
}

// origin: loaded / initialized(ファイルなし) / recovered(破損。.corrupt に退避して作り直す)
function loadState(path, { quarantine = true } = {}) {
  if (!fs.existsSync(path)) return { state: emptyState(), origin: 'initialized', reset: 0 };
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(path, 'utf8'));
    if (!raw || !Number.isInteger(raw.schemaVersion) || !raw.playlists || typeof raw.playlists !== 'object' || Array.isArray(raw.playlists)) throw new Error('shape');
  } catch {
    if (quarantine) fs.renameSync(path, path + '.corrupt');
    return { state: emptyState(), origin: 'recovered', reset: 0 };
  }
  // 新しい形式のファイルは書き換えない
  if (raw.schemaVersion !== SCHEMA) throw new Error(`状態ファイルの schemaVersion ${raw.schemaVersion} には対応していません。`);
  const state = { ...emptyState(), historyStartedAt: raw.historyStartedAt || null, lastRun: raw.lastRun || null };
  let reset = 0;
  for (const [id, e] of Object.entries(raw.playlists)) {
    // 本数(API 由来の値)は状態ファイルに保存しない(QUALITY-24B-9B-2)。古い形式の値は読み込み時に消す。
    if (validEntry(e)) { e.lastKnownVideoCount = null; state.playlists[id] = e; }
    else reset++; // 不正な項目は捨て、登録中なら未取得として作り直す
  }
  return { state, origin: 'loaded', reset };
}

// 一時的・全体的な失敗(global)と、その再生リストだけの問題(item)を分ける
function failureScope(p) {
  if (p.category === 'missing_in_response' || p.category === 'count_missing' || p.category === 'count_invalid') return 'item';
  if (p.stage === 'detail' && p.category === 'api_error' && (p.httpStatus === 403 || p.httpStatus === 404)) return 'item';
  return 'global';
}

function applyResult(state, result) {
  if (!result || result.schemaVersion !== 1 || !result.run || !ISO.test(result.run.startedAt || '') ||
      !Array.isArray(result.registeredIds) || !Array.isArray(result.overviewOk) || !Array.isArray(result.detailOk) || !Array.isArray(result.problems)) {
    throw new Error('取得結果の形式が不正です。');
  }
  const run = result.run;
  const at = run.startedAt;
  if (run.mode !== 'full' && run.mode !== 'onlyMissing') return { applied: false, reason: 'mode' };
  // 同じ結果の再処理と、反映済みより古い実行は取り込まない
  if (state.lastRun && at <= state.lastRun.startedAt) return { applied: false, reason: 'not_newer' };
  const ids = new Set(result.registeredIds.filter((x) => typeof x === 'string' && x));
  if (ids.size === 0) return { applied: false, reason: 'no_registered_ids' }; // 登録データを読む前に失敗した実行

  const known = Object.keys(state.playlists).filter((id) => !state.playlists[id].removedAt);
  const missing = known.filter((id) => !ids.has(id));
  // 一度に半数超が消えるのは読み込み異常とみなし、登録解除の扱いにしない
  const trustRemoval = missing.length <= known.length / 2;

  let added = 0;
  for (const id of ids) {
    if (!state.playlists[id]) { state.playlists[id] = newEntry(at); added++; }
    else state.playlists[id].removedAt = null;
  }
  if (trustRemoval) {
    for (const id of missing) state.playlists[id].removedAt = at;
    for (const id of Object.keys(state.playlists)) {
      const r = state.playlists[id].removedAt;
      if (r && Date.parse(at) - Date.parse(r) > REMOVED_KEEP_DAYS * DAY) delete state.playlists[id];
    }
  }

  const entry = (id) => (ids.has(id) ? state.playlists[id] : null);
  for (const [id, count] of result.overviewOk) {
    const e = entry(id);
    if (!e || !Number.isInteger(count) || count < 0) continue;
    e.lastOverviewAttemptAt = e.lastOverviewSuccessAt = at;
    e.lastOverviewResult = count === 0 ? 'zero_count' : 'success';
    e.consecutiveOverviewFailures = 0;
    // 本数は保存しない(API 由来の値の保存期限を状態ファイルで管理しないため。QUALITY-24B-9B-2)
  }
  for (const id of result.detailOk) {
    const e = entry(id);
    if (!e) continue;
    e.lastDetailAttemptAt = e.lastDetailSuccessAt = at;
    e.lastDetailResult = 'success';
    e.consecutiveDetailFailures = 0;
    e.detailPending = false;
  }
  // タイトルの取得確認(DISCOVER-187F-U): 概要の応答が登録タイトルと一致した再生リストだけ。失敗・不一致では動かさない
  for (const id of Array.isArray(result.titleOk) ? result.titleOk : []) {
    const e = entry(id);
    if (e) e.lastTitleConfirmedAt = at;
  }
  const detailOk = new Set(result.detailOk);
  for (const p of result.problems) {
    // 同じ再生リストが複数登録されていると、同じ実行で失敗のあと成功することがある。成功を最終結果にする
    if (p.stage === 'detail' && detailOk.has(p.playlistId)) continue;
    const e = entry(p.playlistId);
    if (!e || p.category === 'zero_count' || (p.stage !== 'overview' && p.stage !== 'detail')) continue;
    if (p.category === 'carried_over_limit' || p.category === 'carried_over_quota') {
      e.lastDetailResult = p.category; // 未試行: 日時と失敗回数は変えない
      e.detailPending = true;
      continue;
    }
    if (p.stage === 'overview') {
      e.lastOverviewAttemptAt = at;
      e.lastOverviewResult = p.category;
      e.consecutiveOverviewFailures++;
    } else {
      e.lastDetailAttemptAt = at;
      e.lastDetailResult = p.category;
      e.consecutiveDetailFailures++;
      e.detailPending = true;
    }
    e.lastFailureAt = at;
    e.lastFailureCategory = p.category;
    e.lastFailureScope = failureScope(p);
  }
  state.historyStartedAt = state.historyStartedAt || at;
  state.lastRun = { runId: run.runId || null, runAttempt: run.runAttempt || null, startedAt: at, status: run.status, abortReason: run.abortReason || null };
  return { applied: true, added, removed: trustRemoval ? missing.length : 0, removalSkipped: trustRemoval ? 0 : missing.length };
}

// 監視用の集計(件数だけ。自動削除や強制再取得の条件には使わない)
function summarize(state, now) {
  const bucket = () => ({ within1d: 0, d1to3: 0, d3to7: 0, d7to30: 0, over30d: 0, unknown: 0 });
  const streak = () => ({ once: 0, twice: 0, threeOrMore: 0 });
  const s = {
    tracked: 0, removed: 0, neverSucceeded: 0, overviewAge: bucket(), detailAge: bucket(),
    overviewFailureStreak: streak(), detailFailureStreak: streak(), detailPending: 0, failingGlobal: 0, failingItem: 0, detailNeverUnavailable: 0,
  };
  const age = (b, t) => {
    if (!t) { b.unknown++; return; }
    const d = (Date.parse(now) - Date.parse(t)) / DAY;
    b[d <= 1 ? 'within1d' : d <= 3 ? 'd1to3' : d <= 7 ? 'd3to7' : d <= 30 ? 'd7to30' : 'over30d']++;
  };
  const run = (b, n) => { if (n > 0) b[n === 1 ? 'once' : n === 2 ? 'twice' : 'threeOrMore']++; };
  for (const e of Object.values(state.playlists)) {
    if (e.removedAt) { s.removed++; continue; }
    s.tracked++;
    if (!e.lastOverviewSuccessAt && !e.lastDetailSuccessAt) s.neverSucceeded++;
    age(s.overviewAge, e.lastOverviewSuccessAt);
    age(s.detailAge, e.lastDetailSuccessAt);
    run(s.overviewFailureStreak, e.consecutiveOverviewFailures);
    run(s.detailFailureStreak, e.consecutiveDetailFailures);
    if (e.detailPending) s.detailPending++;
    // 詳細未取得のうち、概要を取得できないため一巡の対象にできないもの
    if (!e.lastDetailSuccessAt && e.consecutiveOverviewFailures) s.detailNeverUnavailable++;
    if (e.consecutiveOverviewFailures || e.consecutiveDetailFailures) s[e.lastFailureScope === 'global' ? 'failingGlobal' : 'failingItem']++;
  }
  return s;
}

function saveState(path, state) {
  const tmp = path + '.part';
  fs.writeFileSync(tmp, JSON.stringify(state));
  JSON.parse(fs.readFileSync(tmp, 'utf8'));
  fs.renameSync(tmp, path);
}

function main(argv) {
  const arg = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : null; };
  const resultPath = arg('--result');
  const statePath = arg('--state');
  if (!resultPath || !statePath) throw new Error('--result と --state を指定してください。');
  if (!fs.existsSync(resultPath)) throw new Error('取得結果がないため、状態は更新しません。');
  const result = JSON.parse(fs.readFileSync(resultPath, 'utf8'));
  const { state, origin, reset } = loadState(statePath);
  const applied = applyResult(state, result);
  if (applied.applied) saveState(statePath, state);
  const s = summarize(state, result.run.startedAt);
  const line = `読込=${origin} 反映=${applied.applied ? 'した' : 'しない(' + applied.reason + ')'} 管理 ${s.tracked}件` +
    ` | 概要の成功日時不明 ${s.overviewAge.unknown} 詳細の成功日時不明 ${s.detailAge.unknown}` +
    ` | 連続失敗(概要) 1回 ${s.overviewFailureStreak.once} 2回 ${s.overviewFailureStreak.twice} 3回以上 ${s.overviewFailureStreak.threeOrMore}` +
    ` | 概要が7日超成功なし ${s.overviewAge.d7to30 + s.overviewAge.over30d} 詳細持ち越し・未完了 ${s.detailPending}` +
    ` | 全体障害による失敗中 ${s.failingGlobal} 個別の失敗中 ${s.failingItem}` +
    ` | 詳細取得済み ${s.tracked - s.detailAge.unknown}/${s.tracked - s.detailNeverUnavailable}(取得不能の未取得を除く) 詳細30日超 ${s.detailAge.over30d}` +
    (reset ? ` | 不正な項目を初期化 ${reset}` : '') + (applied.removalSkipped ? ` | 大量の登録解除を保留 ${applied.removalSkipped}` : '');
  const level = origin === 'recovered' || reset || applied.removalSkipped ? 'warning' : 'notice';
  console.log(`::${level} title=playlist state::${line}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const note = origin === 'loaded' ? '' : '\n前回の状態がないため、過去の取得日時は引き継いでいません。\n';
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### 再生リストの取得状態\n\n${line}\n${note}\n`);
  }
}

module.exports = { newEntry, emptyState, loadState, applyResult, summarize, saveState, failureScope };

if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (e) {
    // 例外の内容(パスや入力値を含み得る)は出さず、状態ファイルは書き換えない
    console.log(`::warning title=playlist state::取得状態を更新できませんでした(${e.constructor.name})。登録データには影響しません。`);
    process.exit(1);
  }
}
