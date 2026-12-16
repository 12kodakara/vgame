/**
 * ゲーム詳細「事務所別の実況VTuber」の回帰テスト(QUALITY-16B-2)。ブラウザ不要(node tests/test-game-agency.js)。固定データのみ。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8').replace(/\r\n/g, '\n');
const body = src.match(/^function agencyCountsOf[\s\S]*?^function agencyBreakdownText[\s\S]*?\n}\n/m);
let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? ' : ' + detail : '')); } };
check('関数がある', !!body);
const text = new Function(body[0] + 'return agencyBreakdownText;')();
const AG = { a: 'ホロライブ', b: 'にじさんじ', c: 'にじさんじ', d: 'ぶいすぽ' };
const of = (n) => AG[n] || 'その他';
const P = '事務所別の実況VTuber(掲載分): ';
const eq = (name, got, want) => check(name, got === want, got);
eq('人数の多い順・同数は名前順', text(['a', 'b', 'c', 'd'], of), P + 'にじさんじ 2組・ぶいすぽ 1組・ホロライブ 1組'.replace('ぶいすぽ 1組・ホロライブ 1組', ['ぶいすぽ', 'ホロライブ'].sort((x, y) => x.localeCompare(y, 'ja')).map((s) => s + ' 1組').join('・')));
eq('同じ実況者の重複は1組', text(['b', 'b', 'b'], of), P + 'にじさんじ 1組');
eq('Set を渡しても同じ', text(new Set(['b', 'c']), of), P + 'にじさんじ 2組');
eq('未登録は「その他」で最後', text(['x', 'y', 'z', 'a'], of), P + 'ホロライブ 1組・その他 3組');
eq('名前の欠けた行は数えない', text(['', undefined, null, 'a'], of), P + 'ホロライブ 1組');
eq('実況者がいなければ空(欄を出さない)', text([], of), '');
const html = fs.readFileSync(path.join(ROOT, 'game.html'), 'utf8');
check('game.html に非表示の欄が1つ', (html.match(/id="game-agency-breakdown" hidden/g) || []).length === 1);
console.log('PASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
