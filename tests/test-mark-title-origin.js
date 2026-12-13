// DISCOVER-187F-U-1: titleOrigin: "own" 付与ツールのテスト(実データは変更しない)。
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), cp = require('child_process');
const M = require(path.join(__dirname, '..', 'mark-title-origin.js'));
const FA = require(path.join(__dirname, '..', 'fetch-age.js'));
let pass = 0, fail = 0;
function check(n, ok, d) { if (ok) { pass++; console.log('  [PASS] ' + n); } else { fail++; console.log('  [FAIL] ' + n + (d ? ' :: ' + d : '')); } }
const ent = (id, extra) => '  {\n    id: "' + id + '",\n    title: "題名 ' + id + '",\n' + (extra || '') + '    streamer: "S",\n    game: "G",\n    genre: "rpg",\n    playlistId: "PL' + id + '",\n    addedDate: "2026-09-01",\n  }';
const text = 'const PLAYLISTS = [\n' + ent('a') + ',  ' + ent('b').trimStart() + ',\n' + ent('c', '    titleOrigin: "own",\n') + ',\n' + ent('d') + ',\n];\n';
{
  const r = M.mark(text, ['a', 'b', 'c']);
  const l = Object.fromEntries(M.load(r.text).map((p) => [p.id, p]));
  check('1a. 指定した id(a・b。b は `},  {` で続く登録)だけに own が付き、c(すでに付与)は変えず、d は触らない', l.a.titleOrigin === 'own' && l.b.titleOrigin === 'own' && l.c.titleOrigin === 'own' && !('titleOrigin' in l.d) && r.marked === 2 && r.already.length === 1);
  check('1b. タイトルの文字列は変えない', l.a.title === '題名 a' && l.b.title === '題名 b');
  let ok = true; try { M.verify(text, r.text, ['a', 'b', 'c']); } catch (e) { ok = false; }
  check('1c. 書き換え後の検証(titleOrigin 以外が不変)が通る', ok);
  check('1d. 2回目は何も変えない(冪等)', M.mark(r.text, ['a', 'b', 'c']).text === r.text);
  check('1e. 存在しない id は missing に出る', M.mark(text, ['zzz']).missing[0] === 'zzz');
  let bad = false; try { M.verify(text, r.text.replace('streamer: "S"', 'streamer: "X"'), ['a', 'b', 'c']); } catch (e) { bad = true; }
  check('1f. titleOrigin 以外が変わっていれば検証が拒否する', bad);
  check('1g. own を付けたタイトルは期限切れでも置き換わらない(期限管理との連携)', FA.guardRecord(l.a, undefined, Date.parse('2026-12-13T00:00:00Z'), { start: '2026-01-01', until: '' }).record.title === '題名 a' && FA.guardRecord(l.d, undefined, Date.parse('2026-12-13T00:00:00Z'), { start: '2026-01-01', until: '' }).record.title === 'G 実況');
}
{
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mto-'));
  const data = path.join(d, 'data.js'), ids = path.join(d, 'ids.txt');
  fs.writeFileSync(data, text); fs.writeFileSync(ids, '# コメント\na\n');
  const run = (extra) => cp.spawnSync(process.execPath, [path.join(__dirname, '..', 'mark-title-origin.js'), '--data', data, '--ids', ids].concat(extra), { encoding: 'utf8' });
  const r1 = run([]);
  check('2a. 既定は確認だけで、ファイルを書き換えない', r1.status === 0 && fs.readFileSync(data, 'utf8') === text);
  const r2 = run(['--apply']);
  check('2b. --apply で書き換わる', r2.status === 0 && /titleOrigin: "own"/.test(fs.readFileSync(data, 'utf8')));
  const r3 = run(['--origin', 'site']);
  check('2c. own 以外の値は付けられない', r3.status === 1);
  fs.writeFileSync(ids, 'nothing\n');
  const before = fs.readFileSync(data, 'utf8');
  const r4 = run(['--apply']);
  check('2d. 存在しない id があれば何も変更しない', r4.status === 1 && fs.readFileSync(data, 'utf8') === before);
}
console.log('');
console.log('PASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
