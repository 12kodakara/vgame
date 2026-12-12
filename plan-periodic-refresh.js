// 全再生リストの定期詳細再取得の対象を選び、順に並べた計画を書き出す。
//   node plan-periodic-refresh.js --data data-playlists.js --state <状態ファイル> --out <計画ファイル>
//        [--period-days 30] [--headroom 1.1] [--max-ids 750]
// 通信・状態ファイルの書き換えはしない。実際に取得するかは refresh-playlist-meta.ps1 が
// 今回の概要取得の結果・通常の明細対象・API 上限を見て決める。
// 21日周期(DISCOVER-187F-T。取得から30日を超えない余裕を8日確保する)。周期はあくまで目標で、実行の遅延・欠落・取得失敗・API 上限があると超える。
// 超えた分は fetch-age.js の規則で扱う: 25日以上=警告・最優先(古い順に取るため自然に先頭になる)/ 28日以上=公開表示から除外 / 29日以上=保存データから削除。
'use strict';
const fs = require('fs');
const S = require('./update-playlist-state.js');

const DAY = 86400000;
const DEFAULTS = { periodDays: 21, headroom: 1.1, maxIds: 750, warnDays: 25 };

// 同じ時刻に対象になったIDの順番。状態を作り直すたびに順番が変わり、実行内・実行間では変わらない
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// 対象になる時刻(ミリ秒)。この古い順に取得するので、失敗の多いIDや新規登録で他が後回しにされ続けない
function dueSince(entry, now, periodDays) {
  if (!entry) return now; // 状態に無いID(新規登録・状態の消失)
  if (entry.consecutiveDetailFailures > 0 && entry.lastDetailAttemptAt) {
    // 失敗が続くIDは 1,2,4,8,16日…(最長は周期)空けてから再び対象にする
    const wait = Math.min(2 ** Math.min(entry.consecutiveDetailFailures - 1, 20), periodDays);
    return Date.parse(entry.lastDetailAttemptAt) + wait * DAY;
  }
  if (entry.lastDetailSuccessAt) return Date.parse(entry.lastDetailSuccessAt) + periodDays * DAY;
  return Date.parse(entry.firstTrackedAt) || now;
}

function selectCandidates(state, ids, nowIso, options = {}) {
  const o = { ...DEFAULTS, ...options };
  if (!(o.periodDays >= 1) || !(o.headroom >= 1) || !Number.isInteger(o.maxIds) || o.maxIds < 0) throw new Error('設定値が不正です。');
  const now = Date.parse(nowIso);
  const unique = [...new Set(ids.filter(Boolean))];
  const salt = state.historyStartedAt || '';
  const due = [];
  let neverFetched = 0, overdue = 0, overWarn = 0;
  for (const id of unique) {
    const e = state.playlists[id] || null;
    if (!e || !e.lastDetailSuccessAt) neverFetched++;
    else {
      const age = now - Date.parse(e.lastDetailSuccessAt);
      if (age >= o.periodDays * DAY) overdue++;
      if (age >= o.warnDays * DAY) overWarn++;   // 25日以上: 警告対象(古い順に取るので自然に先頭になる)
    }
    const at = dueSince(e, now, o.periodDays);
    if (at <= now) due.push({ id, at, tie: hash(salt + id) });
  }
  due.sort((a, b) => a.at - b.at || a.tie - b.tie || (a.id < b.id ? -1 : 1));
  const maxIds = Math.min(o.maxIds, Math.ceil(unique.length * o.headroom / o.periodDays));
  return {
    schemaVersion: 1, createdAt: nowIso, periodDays: o.periodDays, maxIds,
    registered: unique.length, neverFetched, overdue, overWarn, due: due.length,
    order: due.map((x) => x.id),
  };
}

function readIds(dataPath) {
  return [...fs.readFileSync(dataPath, 'utf8').matchAll(/^\s*playlistId:\s*"([^"]+)"/gm)].map((m) => m[1]);
}

function main(argv) {
  const arg = (name, fallback = null) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : fallback; };
  const dataPath = arg('--data'), statePath = arg('--state'), outPath = arg('--out');
  if (!dataPath || !statePath || !outPath) throw new Error('--data --state --out を指定してください。');
  const options = {
    periodDays: Number(arg('--period-days', DEFAULTS.periodDays)),
    warnDays: Number(arg('--warn-days', DEFAULTS.warnDays)),
    headroom: Number(arg('--headroom', DEFAULTS.headroom)),
    maxIds: Number(arg('--max-ids', DEFAULTS.maxIds)),
  };
  const ids = readIds(dataPath);
  if (!ids.length) throw new Error('再生リストIDを読み取れません。');
  // 破損していても退避はしない(退避と警告は取得後の状態更新が行う)
  const { state, origin } = S.loadState(statePath, { quarantine: false });
  const plan = selectCandidates(state, ids, new Date().toISOString().replace(/\.\d+Z$/, 'Z'), options);
  fs.writeFileSync(outPath, JSON.stringify(plan));
  console.log(`定期詳細再取得の計画: 読込=${origin} 周期 ${plan.periodDays}日 上限 ${plan.maxIds}件 | 対象時期 ${plan.due}件 | 詳細未取得 ${plan.neverFetched}件 周期超過 ${plan.overdue}件 | 25日以上(警告) ${plan.overWarn}件`);
  if (plan.overWarn > 0) console.log(`::warning title=periodic refresh::明細を最後に取得してから25日以上たった再生リストが ${plan.overWarn} 件あります(28日で公開表示から外れ、29日で保存データから削除されます)。`);
}

module.exports = { DEFAULTS, dueSince, selectCandidates, readIds };

if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (e) {
    console.log(`::warning title=periodic refresh plan::定期詳細再取得の計画を作れませんでした(${e.constructor.name})。通常の更新だけを行います。`);
    // ここで失敗しても通常の更新は止めない(警告の注釈で分かる)
    process.exit(0);
  }
}
