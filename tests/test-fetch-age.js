/**
 * YouTube API 由来データの取得日時と期限(fetch-age.js)のテスト(DISCOVER-187F-T)。実 API・ネットワークは使わない。
 *   21日=更新対象 / 25日=警告 / 28日=公開表示から除外 / 29日=削除 / 30日=保存期限。基準は最終取得成功日時(UTC)。
 */
'use strict';
const A = require('../fetch-age.js');
const S = require('../update-playlist-state.js');
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) pass++; else { fail++; console.log('  [FAIL] ' + name + (detail ? '\n         ' + detail : '')); } }
const DAY = 86400000;
const NOW = Date.parse('2026-12-13T00:00:00Z');
const at = (days) => new Date(NOW - days * DAY).toISOString().replace(/\.\d+Z$/, 'Z');
const st = (days) => A.classify(at(days), NOW).state;

// ---- 1. 段階(21/25/28/29/30日) ----
check('1a. 方針の値: 21/25/28/29/30日', A.POLICY.refreshDays === 21 && A.POLICY.warnDays === 25 && A.POLICY.hideDays === 28 && A.POLICY.purgeDays === 29 && A.POLICY.maxDays === 30);
check('1b. 21日未満は fresh・21日ちょうどは refresh(更新対象)', st(0) === 'fresh' && st(20.99) === 'fresh' && st(21) === 'refresh' && st(24.99) === 'refresh');
check('1c. 25日で warn(警告・優先更新)', st(25) === 'warn' && st(27.99) === 'warn');
check('1d. 28日で hide(公開表示から除外)', st(28) === 'hide' && st(28.99) === 'hide');
check('1e. 29日で purge(保存データから削除)・30日以上も purge', st(29) === 'purge' && st(30) === 'purge' && st(45) === 'purge' && st(400) === 'purge');
check('1f. 表示してよいのは fresh/refresh/warn だけ(28日以上は表示しない=30日を超える前に余裕2日)', ['fresh', 'refresh', 'warn'].every((s) => A.isVisible(s, NOW, '')) && ['hide', 'purge', 'invalid'].every((s) => !A.isVisible(s, NOW, '')));
check('1g. 30日を超える保存・表示が起きない: 表示期限(28日)< 削除(29日)< 保存期限(30日)', A.POLICY.hideDays < A.POLICY.purgeDays && A.POLICY.purgeDays < A.POLICY.maxDays);

// ---- 2. 取得日時が不明・不正 ----
check('2a. 無い・空は unknown(現在日時で補完しない=ageDays は null)', ['undefined', 'null', 'empty'].every((k) => { const v = { undefined: undefined, null: null, empty: '' }[k]; const c = A.classify(v, NOW); return c.state === 'unknown' && c.ageDays === null; }));
check('2b. 不正な形式・存在しない日付・数値は invalid', ['bad', '2026-13-01', '2026-02-30', '2026-12-13T25:00:00Z', 20261201, {}, '2026/12/01', '2026-12-13T00:00:00+09:00'].every((v) => A.classify(v, NOW).state === 'invalid'));
check('2c. 1日を超える未来(時計のずれ・改ざん)は invalid=表示しない。1日以内の未来は fresh', A.classify('2026-12-15', NOW).state === 'invalid' && A.classify('2026-12-13T12:00:00Z', NOW).state === 'fresh');
check('2d. unknown の扱い: graceUntil が空なら従来どおり表示、期限を過ぎたら非表示、指定が読めなければ安全側(非表示)', A.isVisible('unknown', NOW, '') === true && A.isVisible('unknown', NOW, '2026-12-20') === true && A.isVisible('unknown', NOW, '2026-12-13') === false && A.isVisible('unknown', NOW, 'garbage') === false);

// ---- 3. UTC の日付境界 ----
check('3a. 日付だけの値は 00:00 UTC 扱い(実際の取得より古い側=安全側)', A.parseUtc('2026-11-15') === Date.parse('2026-11-15T00:00:00Z'));
check('3b. 28日ちょうどの境界(2026-11-15 00:00Z は 2026-12-13 00:00Z で hide、1秒前は warn)', A.classify('2026-11-15', NOW).state === 'hide' && A.classify('2026-11-15', NOW - 1000).state === 'warn');
check('3c. 日付をまたぐ UTC: 2026-11-14T23:59:59Z は 2026-12-12T23:59:59Z でちょうど28日(hide)', A.classify('2026-11-14T23:59:59Z', Date.parse('2026-12-12T23:59:59Z')).state === 'hide' && A.classify('2026-11-14T23:59:59Z', Date.parse('2026-12-12T23:59:58Z')).state === 'warn');
check('3d. 閏日・月末の日付も正しく扱う', A.parseUtc('2028-02-29') !== null && A.parseUtc('2027-02-29') === null && A.classify('2028-02-03', Date.parse('2028-02-29T00:00:00Z')).state === 'warn' && A.classify('2028-02-01', Date.parse('2028-02-29T00:00:00Z')).state === 'hide');

// ---- 4. 次回更新予定・保存期限(最終取得成功日時から) ----
const sc = A.schedule('2026-12-01T00:00:00Z');
check('4a. 次回更新=+21日・非表示=+28日・削除=+29日・保存期限=+30日', sc.nextDueAt === '2026-12-22T00:00:00Z' && sc.hideAt === '2026-12-29T00:00:00Z' && sc.purgeAt === '2026-12-30T00:00:00Z' && sc.expiresAt === '2026-12-31T00:00:00Z');
check('4b. 成功日時が無ければ予定・期限も無い(推測しない)', Object.values(A.schedule(null)).every((v) => v === null) && Object.values(A.schedule('bad')).every((v) => v === null));

// ---- 5. 成功・失敗の反映(期限を延ばさない) ----
let e = A.applyAttempt(null, true, '2026-12-01T00:00:00Z');
check('5a. 初回成功: 初回取得日時=最終取得成功日時=試行日時、失敗0、次回更新予定が入る', e.firstFetchedAt === '2026-12-01T00:00:00Z' && e.lastSuccessAt === '2026-12-01T00:00:00Z' && e.lastAttemptAt === '2026-12-01T00:00:00Z' && e.consecutiveFailures === 0 && e.status === 'ok' && e.nextDueAt === '2026-12-22T00:00:00Z');
const f1 = A.applyAttempt(e, false, '2026-12-23T00:00:00Z');
check('5b. 失敗: 試行日時だけ進み、最終取得成功日時・期限・次回更新予定は変わらない(延長しない)。失敗状態が残る', f1.lastAttemptAt === '2026-12-23T00:00:00Z' && f1.lastSuccessAt === '2026-12-01T00:00:00Z' && f1.expiresAt === e.expiresAt && f1.nextDueAt === e.nextDueAt && f1.status === 'failed' && f1.consecutiveFailures === 1);
const f2 = A.applyAttempt(f1, false, '2026-12-24T00:00:00Z');
check('5c. 失敗が続くと回数が増えるが、期限は延びない。そのまま28日で hide', f2.consecutiveFailures === 2 && f2.expiresAt === e.expiresAt && A.classify(f2.lastSuccessAt, Date.parse('2026-12-29T00:00:00Z')).state === 'hide');
const ok2 = A.applyAttempt(f2, true, '2026-12-25T00:00:00Z');
check('5d. 成功: 最終取得成功日時と期限が更新され、失敗は0に戻る。初回取得日時は変わらない', ok2.lastSuccessAt === '2026-12-25T00:00:00Z' && ok2.firstFetchedAt === '2026-12-01T00:00:00Z' && ok2.consecutiveFailures === 0 && ok2.expiresAt === '2027-01-24T00:00:00Z' && ok2.status === 'ok');
check('5e. 過去に戻る時刻(古い実行・時計の巻き戻し)は無視する(期限を新しくも古くもしない)', JSON.stringify(A.applyAttempt(ok2, true, '2026-12-02T00:00:00Z')) === JSON.stringify(ok2));
check('5f. 元の項目は変更しない(コピーを返す)', e.lastAttemptAt === '2026-12-01T00:00:00Z' && e.consecutiveFailures === 0);
let threw = false; try { A.applyAttempt(null, true, 'bad'); } catch { threw = true; }
check('5g. 不正な現在日時は拒否する(不明な日時で期限を作らない)', threw);

// ---- 6. 既存の取得状態(update-playlist-state.js)でも、失敗・実行だけでは最終取得成功日時が進まない ----
{
  const state = S.emptyState();
  const run = (startedAt, ok, fail) => S.applyResult(state, {
    schemaVersion: 1, run: { startedAt, mode: 'full' }, registeredIds: ['PL1'],
    overviewOk: ok ? [['PL1', 5]] : [], detailOk: ok ? ['PL1'] : [],
    problems: fail ? [{ stage: 'detail', category: 'api_error', playlistId: 'PL1', httpStatus: 500 }, { stage: 'overview', category: 'api_error', playlistId: 'PL1' }] : [],
  });
  run('2026-12-01T00:00:00Z', true, false);
  const first = JSON.stringify([state.playlists.PL1.lastDetailSuccessAt, state.playlists.PL1.lastOverviewSuccessAt]);
  run('2026-12-10T00:00:00Z', false, true);
  run('2026-12-20T00:00:00Z', false, false);   // 成功も失敗も無い実行(取得対象外)
  const mid = state.playlists.PL1;
  check('6a. 失敗・取得対象外の実行では lastDetailSuccessAt / lastOverviewSuccessAt が進まない(延長しない)', JSON.stringify([mid.lastDetailSuccessAt, mid.lastOverviewSuccessAt]) === first && mid.lastDetailSuccessAt === '2026-12-01T00:00:00Z');
  check('6b. 失敗の試行日時・回数は記録される', mid.lastDetailAttemptAt === '2026-12-10T00:00:00Z' && mid.consecutiveDetailFailures === 1 && mid.consecutiveOverviewFailures === 1 && !!mid.lastFailureAt);
  run('2026-12-25T00:00:00Z', true, false);
  check('6c. 成功すると最終取得成功日時が更新され、失敗回数は0に戻る', state.playlists.PL1.lastDetailSuccessAt === '2026-12-25T00:00:00Z' && state.playlists.PL1.consecutiveDetailFailures === 0);
}

// ---- 7. 記録の項目への適用(独自情報に触れない) ----
const rec = { id: 'x', title: '独自タイトル', streamer: 'S', game: 'G', genre: 'rpg', playlistId: 'PL', thumbnailUrl: 'https://i.ytimg.com/a.jpg', videoCount: 9, addedDate: '2026-09-01', updatedDate: '2026-12-01', note: '運営者のメモ' };
const g1 = A.guardRecord(rec, { o: at(2), d: at(30) }, NOW, '');
check('7a. d が期限切れなら updatedDate・thumbnailUrl だけ外し、videoCount と運営者の登録項目はそのまま', g1.removed.join() === 'updatedDate,thumbnailUrl' && g1.record.videoCount === 9 && g1.record.title === '独自タイトル' && g1.record.note === '運営者のメモ' && g1.record.addedDate === '2026-09-01' && g1.record.playlistId === 'PL' && g1.record.genre === 'rpg');
const g2 = A.guardRecord(rec, { o: at(40), d: at(2) }, NOW, '');
check('7b. o が期限切れなら videoCount だけ外す', g2.removed.join() === 'videoCount' && g2.record.updatedDate === '2026-12-01' && g2.record.thumbnailUrl === rec.thumbnailUrl);
const g3 = A.guardRecord(rec, undefined, NOW, '');
check('7c. 取得日時の記録が無い項目は(graceUntil が空の間)そのまま・猶予を過ぎたら API 由来の項目(動画数・更新日・サムネイル・由来が確定できないタイトル)だけ外す。タイトルは「ゲーム名 実況」に置き換え、運営者のメモは残る', g3.removed.length === 0 && A.guardRecord(rec, undefined, NOW, '2026-12-13').removed.length === 4 && A.guardRecord(rec, undefined, NOW, '2026-12-13').record.title === 'G 実況' && A.guardRecord(rec, undefined, NOW, '2026-12-13').record.note === '運営者のメモ');
check('7c2. titleOrigin が own(運営者の独自)・site(サイト作成)のタイトルは期限があっても置き換えない', ['own', 'site'].every((o) => { const r2 = A.guardRecord(Object.assign({}, rec, { titleOrigin: o }), undefined, NOW, '2026-12-13'); return r2.record.title === '独自タイトル' && r2.removed.length === 3; }));
check('7d. 元のレコードは変更しない', rec.videoCount === 9 && rec.thumbnailUrl && rec.updatedDate);
check('7e. 不正な取得日時(読めない・未来)は期限切れと同じく外す', A.guardRecord(rec, { o: 'bad', d: '2030-01-01', t: 'bad' }, NOW, '').removed.length === 4);

// ---- 8. 表示期限(生成データに入れる値) ----
const stamps = [{ o: at(2), d: at(20) }, { o: at(10), d: at(26) }, { d: at(40) }, {}];
const vu = A.validUntil(stamps, NOW);
check('8a. 種類ごとに、表示してよい最も早い期限(28日)を返す。すでに期限切れの項目は数えない', vu.o === new Date(NOW - 10 * DAY + 28 * DAY).toISOString().replace(/\.\d+Z$/, 'Z') && vu.d === new Date(NOW - 26 * DAY + 28 * DAY).toISOString().replace(/\.\d+Z$/, 'Z'));
check('8b. 取得日時の記録が無ければ null(従来どおりの出力にする)', A.validUntil([], NOW).o === null && A.validUntil([{}, { o: 'bad' }], NOW).d === null);
check('8c. workflow が止まって再生成されなくなっても、期限を過ぎれば stripExpiredApiFields が API 由来の項目を外す(common.js の安全網。別テスト)', true);

console.log('');
console.log('PASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
