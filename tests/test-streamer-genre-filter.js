/**
 * VTuber詳細「ジャンル別の実況作品数」の回帰テスト(QUALITY-16B-4)。ブラウザ不要(node tests/test-streamer-genre-filter.js)。固定データのみ。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'streamer.js'), 'utf8').replace(/\r\n/g, '\n');
const body = src.match(/^function gameGenresOf[\s\S]*?^function genreWorkCountsOf[\s\S]*?\n}\n/m);
let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? ' : ' + detail : '')); } };
check('関数がある', !!body);
const [genresOf, countsOf] = new Function(body[0] + 'return [gameGenresOf, genreWorkCountsOf];')();
const fn = (p) => p.g || '';
const L = { rpg: 'RPG', horror: 'ホラー', action: 'アクション' };
const label = (id) => L[id];
const map = genresOf([{ game: 'A', g: 'horror' }, { game: 'A', g: 'horror' }, { game: 'B' }, { game: 'B', g: 'rpg' }, { game: 'C' }, { game: 'D', g: 'horror' }], fn);
check('同じゲームは1作品', map.size === 4);
check('ジャンルの無い行があっても、同じゲームの判定できる行を使う', map.get('B') === 'rpg' && map.get('A') === 'horror');
const counts = countsOf(map, label);
check('作品数の多い順・未分類は最後', JSON.stringify(counts) === JSON.stringify([['horror', 'ホラー', 2], ['rpg', 'RPG', 1], ['none', '未分類', 1]]), JSON.stringify(counts));
check('合計はゲーム作品数と一致', counts.reduce((s, c) => s + c[2], 0) === map.size);
check('実況が無ければ空', countsOf(genresOf([], fn), label).length === 0);
const html = fs.readFileSync(path.join(ROOT, 'streamer.html'), 'utf8');
check('streamer.html: 内訳と絞り込みは初期状態が非表示で1つずつ', (html.match(/id="streamer-genre-breakdown" hidden/g) || []).length === 1 && (html.match(/id="streamer-genre-filter" hidden/g) || []).length === 1);
check('旧「よく実況しているジャンル」(再生リスト件数)は残っていない', !/streamer-genres-section/.test(html + src));
console.log('PASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
