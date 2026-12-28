// DISCOVER-187F-U-1: タイトルの期限管理の影響を、実データの登録(件数・ゲーム・配信者)と、架空の題名・取得日時(メモリ上だけ)で確認する。API は使わない。
// 実データの題名は、期限切れの削除で「ゲーム名 実況」+ titleOrigin: "site" に置き換わる(正常)。件数の試算(1〜6)が実データの状態に左右されないよう、題名は架空のものを使う。
'use strict';
const path = require('path'), fs = require('fs'), vm = require('vm');
const root = path.join(__dirname, '..');
const FA = require(path.join(root, 'fetch-age.js'));
const MT = require(path.join(root, 'mark-title-origin.js'));
let pass = 0, fail = 0;
function check(n, ok, d) { if (ok) { pass++; console.log('  [PASS] ' + n); } else { fail++; console.log('  [FAIL] ' + n + (d ? ' :: ' + d : '')); } }
const DAY = 86400000;
const P = require(path.join(root, 'purge-expired-api-data.js'));
const REAL = MT.load(fs.readFileSync(path.join(root, 'data-playlists.js'), 'utf8'));
const PL = REAL.map((p, i) => { const q = Object.assign({}, p, { title: '架空の題名 ' + i }); delete q.titleOrigin; return q; });
// titleOrigin は、期限切れの削除が付ける "site"(題名が「ゲーム名 実況」のとき)だけが正常。根拠の無い own・題名と合わない site・空の題名は異常
const titleProblems = (list) => list.filter((p) => typeof p.title !== 'string' || !p.title.trim() || ('titleOrigin' in p && !(p.titleOrigin === 'site' && p.title === p.game + ' 実況'))).map((p) => p.id);
const day0 = Date.parse('2026-12-14T00:00:00Z');
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const grace = { start: '2026-12-14', until: '' };
const replaced = (nowMs, stamps, gr) => PL.filter((p) => FA.guardRecord(p, stamps[p.id], nowMs, gr || grace).record.title !== p.title).length;
const bad = titleProblems(REAL);
check('0. 前提: 実データの再生リストは ' + REAL.length + ' 件・titleOrigin は期限切れで置き換えた題名の site だけ(' + REAL.filter((p) => 'titleOrigin' in p).length + ' 件。根拠の無い付与をしていない)', REAL.length === 6799 && bad.length === 0, bad.length + '件 ' + bad.slice(0, 5).join(' / '));
check('1. 移行開始前(全件不明・猶予中): タイトルの置き換え 0 件', replaced(day0 + 5 * DAY, {}) === 0);
const half = {}; PL.forEach((p, i) => { if (i % 2 === 0) half[p.id] = { t: iso(day0 + 1 * DAY) }; });
check('2. 取得確認が半数(猶予中): 置き換え 0 件', replaced(day0 + 11 * DAY, half) === 0);
const full = {}; PL.forEach((p) => { full[p.id] = { t: iso(day0 + 1 * DAY) }; });
check('3. 全件が確認済み(日次で更新され続ける): 猶予が終わっても 0 件', replaced(day0 + 22 * DAY, Object.fromEntries(PL.map((p) => [p.id, { t: iso(day0 + 21 * DAY) }]))) === 0);
check('4. 27日目まで 0 件・28日目に全件(取得確認が28日止まる最悪ケース)。タイトル以外の登録項目は変わらない', replaced(day0 + 1 * DAY + 27 * DAY, full) === 0 && replaced(day0 + 1 * DAY + 28 * DAY, full) === PL.length && PL.every((p) => { const g = FA.guardRecord(p, full[p.id], day0 + 40 * DAY, grace).record; return g.game === p.game && g.streamer === p.streamer && g.playlistId === p.playlistId && g.genre === p.genre; }));
const lost = Object.assign({}, full); PL.slice(0, 11).forEach((p) => { delete lost[p.id]; });
check('5. 猶予終了時に確認できていない 11 件(YouTube 側で題名が変わった想定)だけが置き換わる', replaced(day0 + 22 * DAY, Object.assign({}, lost, Object.fromEntries(PL.filter((p) => lost[p.id]).map((p) => [p.id, { t: iso(day0 + 21 * DAY) }])))) === 11);
const own = PL.slice(0, 11).map((p) => Object.assign({}, p, { titleOrigin: 'own' }));
check('6. 運営者が own を付けた分は、確認が無くても置き換わらない', own.every((p) => FA.guardRecord(p, undefined, day0 + 60 * DAY, grace).record.title === p.title));
// 期限切れの削除 → 復旧(架空の登録だけ。削除は本物の purge-expired-api-data.js の関数を、メモリ上の文字列に使う)
const NOW = Date.parse('2027-03-01T00:00:00Z');
const text = 'const PLAYLISTS = [\n' + ['a', 'b', 'c'].map((id, i) => '  {\n    id: "' + id + '",\n    title: "架空の題名 ' + id + '",\n    streamer: "S' + i + '",\n    game: "G' + i + '",\n    genre: "other",\n    playlistId: "PL' + id + '",\n    addedDate: "2026-01-01",\n  }').join(',\n') + ',\n];\n';
const fresh = '2027-02-28', record = (t) => ({ graceStart: '2026-12-13', items: Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Object.assign({ o: fresh, d: fresh }, v ? { t: v } : {})])) });
const before = MT.load(text), ok7 = P.purgeText(text, record({ a: fresh, b: fresh, c: fresh }), NOW);
check('7. 期限内の題名は置き換えない', ok7.text === text && titleProblems(before).length === 0);
const r8 = P.purgeText(text, record({ a: fresh, b: '2027-01-31', c: '' }), NOW), after = MT.load(r8.text);
const strip = (p) => { const q = Object.assign({}, p); delete q.title; delete q.titleOrigin; return JSON.stringify(q); };
check('8. 29日以上前の1件と取得日時が不明の1件だけを「ゲーム名 実況」+ site に置き換え、正常と判定する。ほかの登録項目は変わらない', r8.removed.title === 2 && r8.unknown.title === 1 && titleProblems(after).length === 0
  && JSON.stringify(after.map((p) => [p.title, p.titleOrigin || ''])) === JSON.stringify([['架空の題名 a', ''], ['G1 実況', 'site'], ['G2 実況', 'site']]) && after.every((p, i) => strip(p) === strip(before[i])), JSON.stringify(after.map((p) => p.title)));
check('9. 置き換え済みの題名は、もう一度処理しても変わらない(表示側も同じ)', P.purgeText(r8.text, record({ a: fresh, b: '2027-01-31', c: '' }), NOW).text === r8.text && after.slice(1).every((p) => FA.guardRecord(p, undefined, NOW, grace).record.title === p.title));
const back = after.map((p) => { const q = Object.assign({}, p, { title: '取り直した題名 ' + p.id }); delete q.titleOrigin; return q; });
check('10. 取り直しに成功して題名が戻った状態も正常と判定する', titleProblems(back).length === 0);
const cases = [['own を根拠なく付けた', { titleOrigin: 'own' }], ['site なのに元の題名が残っている', { titleOrigin: 'site' }], ['別のゲーム名に置き換わった', { titleOrigin: 'site', title: 'G9 実況' }], ['知らない印', { titleOrigin: 'api', title: 'G1 実況' }], ['空の印', { titleOrigin: '' }], ['題名が空', { title: '' }], ['題名が無い', { title: undefined }]];
const missed = cases.filter(([, o]) => titleProblems(before.map((p, i) => (i === 1 ? Object.assign({}, p, o) : p))).join() !== 'b').map((x) => x[0]);
check('11. 異常な題名・印(' + cases.length + '種類)は検出する', missed.length === 0, missed.join(' / '));
const groups = new Map(); PL.forEach((p) => { const k = p.streamer + '|' + p.game; groups.set(k, (groups.get(k) || 0) + 1); });
const dup = [...groups.values()].filter((n) => n > 1);
console.log('  (参考) 全件が置き換わった最悪ケースで、同じ配信者・同じゲームに複数の再生リストがあり同じ表記になる組: ' + dup.length + ' 組・' + dup.reduce((a, b) => a + b, 0) + ' 件');
console.log('');
console.log('PASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
