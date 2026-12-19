// QUALITY-23D-2A: 再生リストのタイトルを最新に合わせる処理のテスト(架空のデータだけ。実 API・ネットワークは使わない)。
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');
const root = path.join(__dirname, '..');
const AP = require(path.join(root, 'apply-playlist-titles.js'));
const ST = require(path.join(root, 'update-playlist-state.js'));
const EX = require(path.join(root, 'export-fetch-record.js'));
const PU = require(path.join(root, 'purge-expired-api-data.js'));
const FA = require(path.join(root, 'fetch-age.js'));
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? ' :: ' + detail : '')); } }

const entry = (id, title, origin) => ['  {', `    id: "${id}",`, `    title: ${AP.titleLiteral(title)},`]
  .concat(origin ? [`    titleOrigin: "${origin}",`] : [])
  .concat(['    streamer: "架空の配信者",', '    game: "架空ゲーム",', '    genre: "other",', `    playlistId: "PL${id}",`, '    videoCount: 5,', '    addedDate: "2026-01-01",', '    popularity: 7', '  }']).join('\n');
const data = (list, eol) => ('const PLAYLISTS = [\n' + list.join(',\n') + '\n];\n').replace(/\n/g, eol || '\n');
const load = (js) => { const c = {}; vm.createContext(c); vm.runInContext(js + '\nthis.P = PLAYLISTS;', c); return JSON.parse(JSON.stringify(c.P)); };
const titleOf = (js, id) => load(js).find((p) => p.id === id).title;
const others = (js) => JSON.stringify(load(js).map((p) => { delete p.title; delete p.titleOrigin; return p; }));

console.log('1. 反映');
{
  for (const eol of ['\n', '\r\n']) {
    const src = data([entry('a', '同じ題名'), entry('b', '古い題名'), entry('o', '独自の題名', 'own'), entry('s', '架空ゲーム 実況', 'site'), entry('n', '応答なし')], eol);
    const special = '"夜"の\\シリーズ {A} $1 $& 🎮';
    const r = AP.applyTitles(src, new Map([['PLa', '同じ題名'], ['PLb', special], ['PLo', 'API の題名'], ['PLs', '元の題名']]), 200);
    const name = eol === '\n' ? 'LF' : 'CRLF';
    check(`1a. 不一致は最新に更新(引用符・円記号・波かっこ・$・絵文字もそのまま)${name}`, titleOf(r.text, 'b') === special && r.stats.renamed === 1);
    check(`1b. 独自タイトル(own)は上書きせず、取得日も付けない ${name}`, titleOf(r.text, 'o') === '独自の題名' && load(r.text).find((p) => p.id === 'o').titleOrigin === 'own' && !r.confirmed.includes('PLo') && r.stats.own === 1);
    check(`1c. サイト表記(site)は元に戻し、印を外す ${name}`, titleOf(r.text, 's') === '元の題名' && !('titleOrigin' in load(r.text).find((p) => p.id === 's')) && r.stats.restored === 1);
    check(`1d. 応答が無い再生リストは変えず、取得日も付けない ${name}`, titleOf(r.text, 'n') === '応答なし' && !r.confirmed.includes('PLn'));
    check(`1e. 確認済みは反映後に一致したものだけ ${name}`, r.confirmed.slice().sort().join() === 'PLa,PLb,PLs', r.confirmed.join());
    check(`1f. ゲーム・VTuber・再生リストID・本数などは変わらない、改行コードも維持 ${name}`, others(src) === others(r.text) && (eol === '\n' ? !r.text.includes('\r') : !/[^\r]\n/.test(r.text)));
    check(`1g. 登録の読み取り({〜} の範囲の数)を壊さない ${name}`, (r.text.match(/\{[^{}]*\}/g) || []).length === 5);
    const again = AP.applyTitles(r.text, new Map([['PLb', special], ['PLs', '元の題名']]), 200);
    check(`1h. もう一度反映しても変わらない ${name}`, again.text === r.text);
  }
  const dup = data([entry('a', '題名A'), entry('b', '題名B', 'own')]).replace('PLb', 'PLa');
  const d = AP.applyTitles(dup, new Map([['PLa', '新題名']]), 200);
  check('1i. 同じ再生リストの登録が独自と API 由来の両方でも、独自側は変えない', titleOf(d.text, 'a') === '新題名' && titleOf(d.text, 'b') === '題名B' && d.confirmed.join() === 'PLa');
}

console.log('2. 異常値・大量変更');
{
  const src = data([entry('a', '題名A')]);
  const bad = { 空文字: '', 空白だけ: ' \u3000', 見えない文字だけ: '\u200b\u200d', 改行: 'a\nb', タブ: 'a\tb', NUL: 'a\0', 行区切り: 'a\u2028b', 文字化け: 'a\ufffd', 壊れた絵文字: 'a\ud83c', 長すぎる: 'a'.repeat(301), null: null, 数値: 5, 配列: ['x'], オブジェクト: {} };
  for (const [k, v] of Object.entries(bad)) {
    const r = AP.applyTitles(src, new Map([['PLa', v]]), 200);
    check(`2a. ${k} は採用せず、取得日も付けない`, r.text === src && r.confirmed.length === 0 && r.stats.rejected === 1);
  }
  const many = []; for (let i = 0; i < 6; i++) many.push(entry('m' + i, '題名' + i));
  many.push(entry('s', '架空ゲーム 実況', 'site'));
  const msrc = data(many);
  const titles = new Map(many.slice(0, 6).map((_, i) => ['PLm' + i, '別' + i])); titles.set('PLs', '元の題名');
  const held = AP.applyTitles(msrc, titles, 5);
  check('2b. 上限を超えたら1件も書き換えず取得日も付けない(サイト表記の復旧は行う)', held.stats.held === 6 && held.stats.renamed === 0 && held.confirmed.join() === 'PLs' && titleOf(held.text, 'm0') === '題名0' && titleOf(held.text, 's') === '元の題名');
  check('2c. 上限ちょうどまでは書き換える', AP.applyTitles(msrc, titles, 6).stats.renamed === 6);
  let err = ''; try { AP.applyTitles(src.replace('    id: "a"', '  id: "a"'), new Map([['PLa', '新']]), 200); } catch (e) { err = e.message; }
  check('2d. 登録の形を読み取れないデータは書き換えずに失敗する', /抽出件数/.test(err), err);
}

console.log('3. コマンド実行(一時ファイルの受け渡し・出力・期限管理とのつながり)');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vgame-titles-'));
try {
  const f = (n) => path.join(dir, n);
  const START = '2026-12-20T22:00:00Z';
  const put = (over, titles, startedAt) => {
    fs.writeFileSync(f('data.js'), data([entry('a', '同じ題名'), entry('b', '古い題名'), entry('o', '独自の題名', 'own'), entry('n', '応答なし')]));
    fs.writeFileSync(f('result.json'), JSON.stringify({ schemaVersion: 1, run: Object.assign({ startedAt: START, status: 'completed', mode: 'full' }, over), registeredIds: ['PLa', 'PLb', 'PLo', 'PLn'], overviewOk: [['PLa', 5], ['PLb', 5], ['PLo', 5]], detailOk: [], titleOk: ['PLa'], problems: [{ playlistId: 'PLn', stage: 'overview', category: 'missing_in_response' }] }));
    fs.writeFileSync(f('titles.json'), titles === undefined ? JSON.stringify({ schemaVersion: 1, startedAt: startedAt || START, titles: [['PLb', '新しい題名']] }) : titles);
  };
  const run = () => spawnSync(process.execPath, [path.join(root, 'apply-playlist-titles.js'), '--titles', f('titles.json'), '--result', f('result.json'), '--data', f('data.js')], { encoding: 'utf8' });
  const okIds = () => JSON.parse(fs.readFileSync(f('result.json'), 'utf8')).titleOk.join();
  put({});
  const before = fs.readFileSync(f('data.js'), 'utf8');
  const r = run(); const after = fs.readFileSync(f('data.js'), 'utf8');
  check('3a. 反映して titleOk に加える', r.status === 0 && titleOf(after, 'b') === '新しい題名' && okIds() === 'PLa,PLb', r.stdout + r.stderr);
  check('3b. 出力は件数だけ(タイトル・再生リストIDを出さない)', !/題名|PL[abon]/.test(r.stdout + r.stderr) && /更新 1 /.test(r.stdout));

  const applied = ST.applyResult(ST.emptyState(), JSON.parse(fs.readFileSync(f('result.json'), 'utf8')));
  const state = ST.emptyState(); ST.applyResult(state, JSON.parse(fs.readFileSync(f('result.json'), 'utf8')));
  const prev = { version: 1, graceStart: '2026-12-13', graceUntil: '', items: {} };
  const rec = EX.buildRecord({ state, playlists: load(after), prev, nowIso: START }).record;
  check('3c. 取得日は更新できた再生リストだけに付く(独自・応答なしは不明のまま)', applied.applied && !!rec.items.a.t && !!rec.items.b.t && !(rec.items.o || {}).t && !(rec.items.n || {}).t, JSON.stringify(rec.items));
  check('3d. 取得日は実際の取得日を超えない(7日単位の切り下げ)', FA.parseUtc(rec.items.b.t) <= FA.parseUtc(START) && rec.graceStart === '2026-12-13');
  const GONE = FA.parseUtc('2027-01-04T22:00:00Z');
  const g = { start: rec.graceStart, until: '' };
  const guard = (id) => FA.guardRecord(load(after).find((p) => p.id === id), rec.items[id], GONE, g).record.title;
  check('3e. 猶予の終了後も更新済みは表示され、不明のままのものはサイト表記になる', guard('b') === '新しい題名' && guard('n') === '架空ゲーム 実況' && guard('o') === '独自の題名');
  const late = PU.purgeText(after, rec, FA.parseUtc('2027-02-01T00:00:00Z'));
  check('3f. 更新されないまま29日たてば既存の削除処理が置き換え、次の取得で元に戻せる', titleOf(late.text, 'b') === '架空ゲーム 実況' && titleOf(AP.applyTitles(late.text, new Map([['PLb', '新しい題名']]), 200).text, 'b') === '新しい題名');

  const same = (label, over, titles, startedAt) => {
    put(over, titles, startedAt);
    const x = run();
    check(label, x.status === 1 && fs.readFileSync(f('data.js'), 'utf8') === before && okIds() === 'PLa' && !/題名|PL[abon]/.test(x.stdout + x.stderr), x.stdout + x.stderr);
  };
  same('3g. 別の実行のタイトルは使わない', {}, undefined, '2026-12-19T22:00:00Z');
  same('3h. 途中で失敗した実行では反映せず、取得日も進めない', { status: 'aborted' });
  same('3i. 壊れた一時ファイルでは何も変えず、内容を出力しない', {}, '{"titles":[["PLb","新しい題名"');
  put({}); fs.unlinkSync(f('titles.json')); const x = run();
  check('3j. 一時ファイルが無いときは何も変えない', x.status === 1 && fs.readFileSync(f('data.js'), 'utf8') === before && okIds() === 'PLa');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }

console.log('4. 配線');
{
  const wf = fs.readFileSync(path.join(root, '.github/workflows/refresh-playlist-meta.yml'), 'utf8').replace(/\r\n/g, '\n');
  const i = (s) => wf.indexOf(s);
  check('4a. 差分の検査の後・取得状態と取得日の記録の前に反映する', i('- name: 差分を検査') > 0 && i('node apply-playlist-titles.js') > i('- name: 差分を検査') && i('node apply-playlist-titles.js') < i('node update-playlist-state.js'));
  check('4b. 一時ファイルは RUNNER_TEMP だけに置く', (wf.match(/playlist-titles\.json/g) || []).length === 2 && /Join-Path \$env:RUNNER_TEMP "playlist-titles\.json"/.test(wf) && /"\$\{RUNNER_TEMP\}\/playlist-titles\.json"/.test(wf));
  check('4c. 反映に失敗しても後の記録・削除を止めず、警告を出す', /--data data-playlists\.js \|\| echo "::warning title=playlist titles::/.test(wf));
  const js = fs.readFileSync(path.join(root, 'apply-playlist-titles.js'), 'utf8');
  check('4d. ネットワーク・API キーを使わない', !/fetch\(|https?:\/\/|YOUTUBE_API_KEY|require\('https?'\)/.test(js));
}

console.log('');
console.log('PASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
