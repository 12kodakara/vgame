// DISCOVER-187F-U: 再生リストタイトルの取得確認・期限管理のテスト(実 API・ネットワークは使わない)。
'use strict';
const path = require('path');
const vm = require('vm');
const fs = require('fs');
const root = path.join(__dirname, '..');
const A = require(path.join(root, 'fetch-age.js'));
const ST = require(path.join(root, 'update-playlist-state.js'));
const EX = require(path.join(root, 'export-fetch-record.js'));
const PU = require(path.join(root, 'purge-expired-api-data.js'));
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? ' :: ' + detail : '')); } }
const DAY = 86400000;
const NOW = Date.parse('2026-12-13T00:00:00Z');
const at = (n) => new Date(NOW - n * DAY).toISOString().slice(0, 10);

// ---- 1. 状態: タイトルの取得確認(titleOk)は一致した再生リストだけ・失敗では動かない ----
const mkResult = (startedAt, titleOk, extra) => Object.assign({ schemaVersion: 1, run: { startedAt, status: 'success', mode: 'full' }, registeredIds: ['PLa', 'PLb'], overviewOk: [['PLa', 5], ['PLb', 6]], detailOk: [], titleOk, problems: [] }, extra || {});
{
  const s = ST.loadState('/nonexistent-' + Date.now(), { quarantine: false }).state;
  ST.applyResult(s, mkResult('2026-12-01T00:00:00Z', ['PLa']));
  check('1a. 一致した再生リストだけ lastTitleConfirmedAt が入る(概要が成功しても不一致のタイトルは入らない)', s.playlists.PLa.lastTitleConfirmedAt === '2026-12-01T00:00:00Z' && s.playlists.PLb.lastTitleConfirmedAt === null);
  ST.applyResult(s, mkResult('2026-12-02T00:00:00Z', [], { overviewOk: [], problems: [{ playlistId: 'PLa', stage: 'overview', category: 'api_error', httpStatus: 500 }] }));
  check('1b. 取得失敗・確認なしの実行では日時を延ばさない', s.playlists.PLa.lastTitleConfirmedAt === '2026-12-01T00:00:00Z');
  const old = JSON.parse(JSON.stringify(s.playlists.PLa)); delete old.lastTitleConfirmedAt;
  const f = path.join(require('os').tmpdir(), 'tg-state-' + process.pid + '.json');
  fs.writeFileSync(f, JSON.stringify({ schemaVersion: 1, historyStartedAt: null, lastRun: null, playlists: { PLa: old } }));
  const l = ST.loadState(f, { quarantine: false });
  fs.unlinkSync(f);
  check('1c. この項目が無い従来の状態ファイルもそのまま読める(初期化されない)', l.reset === 0 && !!l.state.playlists.PLa);
}

// ---- 2. 記録: t は7日単位に切り下げ・前回より延ばさない・登録外は載せない ----
{
  const playlists = [{ id: 'x1', playlistId: 'PLa' }, { id: 'x2', playlistId: 'PLb' }];
  const state = { playlists: { PLa: { lastTitleConfirmedAt: '2026-12-10T05:00:00Z' }, PLb: {} } };
  const r1 = EX.buildRecord({ state, playlists, prev: null, nowIso: '2026-12-13T00:00:00Z' });
  check('2a. 確認できた再生リストだけに t が入り、確認の無いものは不明のまま(現在日時で補完しない)', !!r1.record.items.x1.t && !r1.record.items.x2 && r1.stats.withT === 1);
  const old = r1.record.items.x1.t;
  const r2 = EX.buildRecord({ state: { playlists: { PLa: { lastTitleConfirmedAt: '2026-11-01T00:00:00Z' } } }, playlists, prev: r1.record, nowIso: '2026-12-20T00:00:00Z' });
  check('2b. 状態が古くなっても(復元された古い日時でも)前回の記録より後ろには戻らず、延びもしない', r2.record.items.x1.t === old);
  const r3 = EX.buildRecord({ state: { playlists: {} }, playlists, prev: r1.record, nowIso: '2026-12-20T00:00:00Z' });
  check('2c. 状態が消えても前回の記録は残る(max)', r3.record.items.x1.t === old);
  const text = EX.renderRecord(r1.record);
  check('2d. 記録に API の値(タイトル・YouTube ID)は入らない', !/PLa|PLb|title/.test(text.replace(/t=タイトル[^\n]*/g, '')) && /"t":/.test(text));
}

// ---- 3. 期限ガード: 28日で「ゲーム名 実況」に置き換え。独自(own)・サイト作成(site)は対象外 ----
{
  const rec = { id: 'x', title: '元のタイトル', game: 'ゲームG', streamer: 'S' };
  const f = (stamp, r) => A.guardRecord(r || rec, stamp, NOW, { start: '2026-01-01', until: '' });
  check('3a. 27日: 表示のまま', f({ t: at(27) }).record.title === '元のタイトル');
  check('3b. 28日: 「ゲーム名 実況」に置き換わる', f({ t: at(28) }).record.title === 'ゲームG 実況');
  check('3c. 記録なしで猶予が終わっていれば置き換える', f(undefined).record.title === 'ゲームG 実況');
  check('3d. titleOrigin: own は置き換えない', f({ t: at(40) }, Object.assign({}, rec, { titleOrigin: 'own' })).record.title === '元のタイトル');
  check('3e. titleOrigin: site は置き換えない(すでにサイトの表記)', f({ t: at(40) }, Object.assign({}, rec, { title: 'ゲームG 実況', titleOrigin: 'site' })).record.title === 'ゲームG 実況');
  check('3f. 元のレコードは変更しない・件数や関係の項目は残る', rec.title === '元のタイトル' && f({ t: at(40) }).record.streamer === 'S');
  const v = A.validUntil([{ t: at(3) }, { t: at(40) }], NOW);
  check('3g. validUntil が t の期限を返す(取得日時の無い種類は null)', !!v.t && v.o === null && v.d === null);
}

// ---- 4. 削除(29日): 置き換え + titleOrigin: site。不明・独自・サイト作成は削除しない。検証は件数・登録関係が不変 ----
{
  const entry = (id, extra) => '  {\n    id: "' + id + '",\n    title: "API のタイトル ' + id + '",\n' + (extra || '') + '    streamer: "S",\n    game: "ゲーム \\"G\\"",\n    genre: "rpg",\n    playlistId: "PL' + id + '",\n    addedDate: "2026-09-01",\n  }';
  const text = 'const PLAYLISTS = [\n' + [entry('a'), entry('b'), entry('c', '    titleOrigin: "own",\n'), entry('d'), entry('e')].join(',\n') + ',\n];\n';
  const record = { items: { a: { t: at(29) }, b: { t: at(20) }, c: { t: at(40) }, e: { t: at(40) } } };   // d は不明
  const r = PU.purgeText(text, record, NOW);
  const list = PU.loadPlaylists(r.text);
  const m = Object.fromEntries(list.map((p) => [p.id, p]));
  check('4a. 29日以上のタイトルだけが「ゲーム名 実況」+ titleOrigin: site に置き換わる(a・e)', m.a.title === 'ゲーム "G" 実況' && m.a.titleOrigin === 'site' && m.e.title === 'ゲーム "G" 実況' && r.removed.title === 2);
  check('4b. 29日未満(b)・独自(c)・取得日時が不明(d)は削除しない', m.b.title === 'API のタイトル b' && m.c.title === 'API のタイトル c' && m.d.title === 'API のタイトル d');
  let ok = true; try { PU.verify(text, r.text); } catch (e) { ok = false; }
  check('4c. 書き換え後の検証(件数・登録項目)が通る', ok && list.length === 5);
  const again = PU.purgeText(r.text, record, NOW);
  check('4d. 2回目は何も変えない(冪等)', again.text === r.text && again.removed.title === 0);
  let bad = false; try { PU.verify(text, r.text.replace('streamer: "S"', 'streamer: "X"')); } catch (e) { bad = true; }
  check('4e. 登録項目が変わった書き換えは検証が拒否する', bad);
}

// ---- 5. common.js: 期限切れの marker で置き換わる・読み込み失敗時は安全側 ----
{
  const src = fs.readFileSync(path.join(root, 'common.js'), 'utf8');
  const ctx = { console, window: {}, document: { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, getElementById() { return null; }, createElement() { return { style: {}, classList: { add() {} }, setAttribute() {} }; }, head: { appendChild() {} }, body: { appendChild() {} } }, location: { search: '', pathname: '/' }, localStorage: { getItem() { return null; }, setItem() {} } };
  vm.createContext(ctx);
  try { vm.runInContext(src, ctx, { timeout: 20000 }); } catch (e) { /* DOM 依存の初期化は無視 */ }
  const strip = ctx.stripExpiredApiFields;
  if (typeof strip === 'function') {
    const recs = [{ id: 'a', title: 'T', game: 'G', videoCount: 3 }, { id: 'b', title: 'O', game: 'G', titleOrigin: 'own' }];
    const out = strip(recs, { t: new Date(NOW - DAY).toISOString() }, NOW);
    check('5a. 期限(t)を過ぎたら API 由来のタイトルを「ゲーム名 実況」にする(独自は残す・元は変更しない)', out[0].title === 'G 実況' && out[1].title === 'O' && recs[0].title === 'T');
    check('5b. 期限前は何も変えない', strip(recs, { t: new Date(NOW + DAY).toISOString() }, NOW) === recs);
  } else check('5. common.js を読み込めた', false, 'stripExpiredApiFields なし');
}

// ---- 6. 配線: refresh は状態更新→記録→削除→検査の順(既存)で、タイトルは書き換えない ----
{
  const ps = fs.readFileSync(path.join(root, 'refresh-playlist-meta.ps1'), 'utf8');
  check('6a. refresh は titleOk を結果に書き、タイトルを書き換える処理を持たない', /titleOk = \[string\[\]\]@\(\$report\.titleOk\)/.test(ps) && !/title:\s*`"|-replace[^\n]*title:/.test(ps.replace(/#[^\n]*/g, '')));
  check('6b. titleOrigin: own は対象から外す', /TitleOwn/.test(ps) && /titleOrigin/.test(ps));
}

console.log('');
console.log('PASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);

// QUALITY-15B-3B-2: temporary intentional failure (to be reverted)
console.log("FAIL: [QUALITY-15B-3B-2] intentional failure to verify CI failure detection");
process.exit(1);
