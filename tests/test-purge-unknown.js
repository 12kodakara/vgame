// 取得日時が不明な API 由来の項目の削除・置き換え(QUALITY-23D-2B)。架空データだけを使う(実 API・ネットワークは使わない。リポジトリのデータは書き換えない)。
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const root = path.join(__dirname, '..');
const FA = require(path.join(root, 'fetch-age.js'));
const P = require(path.join(root, 'purge-expired-api-data.js'));
const E = require(path.join(root, 'export-fetch-record.js'));
const R = require(path.join(root, 'refresh-standalone-meta.js'));
const AP = require(path.join(root, 'apply-playlist-titles.js'));
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? ' :: ' + String(detail).slice(0, 400) : '')); } }
const throws = (f, re) => { try { f(); return false; } catch (e) { return !re || re.test(e.message); } };

const START = '2030-01-01', END = Date.parse('2030-01-22T00:00:00Z');   // 猶予の終わり = 開始 + 21日
// コードで固定した最終期限より前の日付で試すため、架空の日付も期限内に置く
const S0 = '2026-12-13', G = Date.parse('2027-01-03T00:00:00Z');
const day = (n) => new Date(G + n * 86400000).toISOString().slice(0, 10);
const entry = (id, o = {}) => ['  {', `    id: "${id}",`, `    title: ${JSON.stringify(o.title || 'API題名-' + id)},`].concat(o.origin ? [`    titleOrigin: "${o.origin}",`] : [])
  .concat(['    streamer: "配信者",', `    game: ${JSON.stringify(o.game || 'ゲームA')},`, '    genre: "rpg",', `    playlistId: "PL${id}",`, '    thumbnailUrl: "https://example.invalid/t.jpg",', '    videoCount: 12,', '    addedDate: "2026-09-01",', '    updatedDate: "2026-12-01",', '    note: "メモ {1}",', '  }']).join('\n');
const data = (list) => '/** 見出し */\nconst PLAYLISTS = [\n' + list.join(',\n') + '\n];\n';
const rec = (items, start = S0, until = '') => ({ version: 1, updatedAt: S0, graceStart: start, graceUntil: until, items });
const ok = { o: day(-3), d: day(-3), t: day(-3) };
const by = (t) => Object.fromEntries(P.loadPlaylists(t).map((p) => [p.id, p]));
const video = (id, title, date) => `      { title: ${JSON.stringify(title)}, url: "https://www.youtube.com/watch?v=${id}"${date ? `, publishedDate: "${date}"` : ''} }`;
const V1 = 'A'.repeat(11), V2 = 'B'.repeat(11), V3 = 'C'.repeat(11);
const sa = 'const STANDALONE_PLAYS = [\n  {\n    id: "m1",\n    title: "登録名",\n    streamer: "配信者",\n    game: "ゲーム\\"B\\"",\n    genre: "rpg",\n    format: "multi",\n    videos: [\n' + [video(V1, '動画1', '2026-01-01'), video(V2, '動画2', '2026-01-02'), video(V3, '動画3', '2026-01-03')].join(',\n') + '\n    ],\n    addedDate: "2026-09-30"\n  },\n];\n';

console.log('1. 猶予の前後・日付の種類');
{
  const src = data([entry('good'), entry('none'), entry('notitle'), entry('bad'), entry('own', { origin: 'own' }), entry('site', { origin: 'site', title: 'ゲームA 実況' }), entry('odd', { origin: 'OWN' })]);
  const r = rec({ good: ok, notitle: { o: ok.o, d: ok.d }, bad: { o: 'x', d: '2099-01-01', t: '2026/12/01' }, own: { o: ok.o, d: ok.d }, site: { o: ok.o, d: ok.d }, odd: { o: ok.o, d: ok.d } });
  check('1a. 猶予が終わる1秒前は、不明・不正のどれも変えない', P.purgeText(src, r, G - 1000).text === src);
  const x = P.purgeText(src, r, G), b = by(x.text);
  check('1b. 猶予が終わったら、不明な項目だけを削除・置き換える', !('videoCount' in b.none) && !('updatedDate' in b.none) && !('thumbnailUrl' in b.none) && b.none.title === 'ゲームA 実況' && b.none.titleOrigin === 'site' && b.notitle.title === 'ゲームA 実況' && b.notitle.videoCount === 12 && b.notitle.updatedDate === '2026-12-01');
  check('1c. 読めない日付・未来の日付も不明と同じに扱う', !('videoCount' in b.bad) && !('updatedDate' in b.bad) && b.bad.title === 'ゲームA 実況');
  check('1d. 取得日時のある登録は変わらない', JSON.stringify(b.good) === JSON.stringify(by(src).good));
  check('1e. own・site のタイトルは変えない。決まった値以外の titleOrigin は API 由来として扱う', b.own.title === 'API題名-own' && b.own.titleOrigin === 'own' && b.site.title === 'ゲームA 実況' && b.odd.title === 'ゲームA 実況' && b.odd.titleOrigin === 'site');
  check('1f. 登録は1件も減らず、運営者の登録項目・メモは残る', P.loadPlaylists(x.text).length === 7 && P.loadPlaylists(x.text).every((p, i) => ['id', 'streamer', 'game', 'genre', 'playlistId', 'addedDate', 'note'].every((k) => p[k] === P.loadPlaylists(src)[i][k])));
  check('1g. 件数は登録の数で数える(項目の数も出す)', x.unknownEntries === 4 && x.unknown.title === 4 && x.unknown.videoCount === 2 && x.unknown.updatedDate === 2 && x.removed.title === 4, JSON.stringify(x.unknown));
  check('1h. もう一度処理しても変わらない', P.purgeText(x.text, r, G + 86400000).text === x.text);
  check('1i. CRLF を保ち、結果は同じ', P.purgeText(src.replace(/\n/g, '\r\n'), r, G).text === x.text.replace(/\n/g, '\r\n'));
  const late = P.purgeText(src, rec(r.items, S0, '2099-01-01'), G), short = (ms) => P.purgeText(data([entry('none')]), rec({}, S0, '2026-12-25'), ms).unknownEntries, cut = Date.parse('2026-12-25T00:00:00Z');
  check('1j. graceUntil で猶予は延ばせず、短くはできる', late.unknownEntries === 4 && short(cut - 1000) === 0 && short(cut) === 1);
  check('1k. 猶予の日付が読めないときは、不明を理由に消さない', P.purgeText(src, rec(r.items, 'こわれた日付'), G).unknownEntries === 0);
  // 画面で隠す規則と、保存データから消す規則が同じであること
  const same = P.loadPlaylists(src).every((p) => { const g = FA.guardRecord(p, r.items[p.id], G, { start: S0, until: '' }).record, q = b[p.id]; return ['title', 'videoCount', 'updatedDate', 'thumbnailUrl'].every((k) => g[k] === q[k]); });
  check('1l. 猶予後の保存データは、画面の期限ガードの結果と一致する', same);
  check('1m. 架空の遠い開始日でも、コードで固定した最終期限を超えて残さない', END > Date.parse(FA.UNKNOWN_HARD_LIMIT) && P.purgeText(src, rec(r.items, START), Date.parse(FA.UNKNOWN_HARD_LIMIT + 'T00:00:00Z')).unknownEntries === 4);
}

console.log('2. 単発実況');
{
  const r = rec({ [V1]: day(-2), [V2]: day(-40) });
  const before = P.purgeStandaloneText(sa, r, G - 1000), x = P.purgeStandaloneText(sa, r, G);
  check('2a. 猶予中は29日以上の動画だけ、猶予後は不明な動画も処理する', before.removed === 1 && before.unknown === 0 && x.removed === 2 && x.unknown === 1 && x.text.includes('動画1') && !x.text.includes('動画2') && !x.text.includes('動画3'));
  check('2b. 実況の登録名・URL・本数は変わらない', x.text.includes('title: "登録名"') && (x.text.match(/watch\?v=/g) || []).length === 3 && !throws(() => P.verifySa(sa, x.text, r, G)));
  check('2c. 引用符を含むゲーム名でも読み込める', x.text.includes('title: "ゲーム\\"B\\" 実況"'));
  const again = P.purgeStandaloneText(x.text, r, G + 86400000);
  check('2d. 処理済みの動画は、日付が古いままでも次の日に数えない(検査が止まり続けない)', again.removed === 0 && again.text === x.text);
  const back = R.applyReturned(x.text, { [V3]: { title: '最新の題名', publishedAt: '2026-01-03T00:00:00Z' } });
  check('2e. 再取得に成功した動画は元の形に戻り、新しい取得日があれば残る', back.text.includes('"最新の題名"') && back.text.includes('publishedDate: "2026-01-03"') && P.purgeStandaloneText(back.text, rec({ [V1]: day(-2), [V2]: day(-40), [V3]: day(0) }), G).text === back.text);
}

console.log('3. 対象外の変化の検出');
{
  const src = data([entry('good'), entry('none')]), r = rec({ good: ok }), x = P.purgeText(src, r, G).text;
  const bad = (t) => throws(() => P.verify(src, t, r, G));
  check('3a. 規則どおりの結果は通る', !bad(x));
  check('3b. メモ・本数・取得日のある登録など、対象外の項目が変われば止まる', bad(x.replace('note: "メモ {1}"', 'note: "別"')) && bad(x.replace('videoCount: 12', 'videoCount: 13')) && bad(x.replace('    updatedDate: "2026-12-01",\n', '')) && bad(x.replace('API題名-good', '別の題名')));
  check('3c. 消し残しがあれば止まる', bad(src));
  check('3d. 登録以外の部分(見出し)が変われば止まる', bad(x.replace('見出し', '別の見出し')));
  check('3e. 登録が減れば止まる', bad(x.replace(/,\n  \{\n    id: "none"[\s\S]*?\n  \}/, '')));
  const sr = rec({ [V1]: day(-2), [V2]: day(-2) }), sx = P.purgeStandaloneText(sa, sr, G).text;
  check('3f. 単発実況も、対象外の動画の変化・消し残しで止まる', !throws(() => P.verifySa(sa, sx, sr, G)) && throws(() => P.verifySa(sa, sx.replace('動画1', '別'), sr, G)) && throws(() => P.verifySa(sa, sa, sr, G)));
}

console.log('4. 実行(上限・記録の異常・検査・復旧)');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pu-'));
try {
  const f = (n) => path.join(tmp, n);
  const setup = (n, items, start, saItems) => {
    fs.writeFileSync(f('p.js'), data([entry('good')].concat(Array.from({ length: n }, (_, i) => entry('u' + i)))));
    fs.writeFileSync(f('r.js'), E.renderRecord(rec(items || { good: ok }, start)));
    fs.writeFileSync(f('s.js'), sa); fs.writeFileSync(f('sr.js'), R.renderRecord(rec(saItems || { [V1]: day(-2), [V2]: day(-2) })));
    return fs.readFileSync(f('p.js'), 'utf8');
  };
  const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
  const run = (args, now = G) => { const x = cp.spawnSync(process.execPath, [path.join(root, 'purge-expired-api-data.js'), '--data', f('p.js'), '--record', f('r.js'), '--standalone', f('s.js'), '--standalone-record', f('sr.js'), '--now', iso(now), ...args], { encoding: 'utf8' }); return { code: x.status, out: x.stdout + x.stderr }; };
  const unchanged = (p) => fs.readFileSync(f('p.js'), 'utf8') === p && fs.readFileSync(f('s.js'), 'utf8') === sa;

  let src = setup(4);
  let x = run([]);
  check('4a. 既定は確認だけ', x.code === 0 && unchanged(src) && /取得日時が不明: 登録4件/.test(x.out), x.out);
  check('4b. 検査(--check)は、猶予が終わった不明が残っていれば 3 で止める', run(['--check']).code === 3 && unchanged(src));
  check('4c. 猶予中の検査は通る', run(['--check'], G - 1000).code === 0);
  x = run(['--apply', '--max-unknown', '4']);
  check('4d. 上限(登録4+動画1=5件に対して4)を超えたら、両方のファイルを変えずに失敗する', x.code === 1 && unchanged(src) && /上限 4 件を超えて/.test(x.out), x.out);
  x = run(['--apply', '--max-unknown', '5']);
  check('4e. 上限ちょうどなら処理し、その後の検査は通る', x.code === 0 && !unchanged(src) && run(['--check']).code === 0 && run(['--check'], G + 5 * 86400000).code === 0, x.out);
  check('4f. 表示に ID・タイトル・ゲーム名を出さない', !/u0|PL|API題名|動画[0-9]"|ゲーム[AB]|AAAAA|CCCCC/.test(x.out), x.out);
  src = setup(P.MAX_UNKNOWN_DEFAULT + 1);
  x = run(['--apply']);
  check('4g. 既定の上限は200件(201件以上は処理しない)', P.MAX_UNKNOWN_DEFAULT === 200 && x.code === 1 && unchanged(src));
  src = setup(3, {});
  check('4h. 取得日時の記録が空なら、上限内でも処理しない', run(['--apply', '--max-unknown', '999']).code === 1 && unchanged(src));
  src = setup(3); fs.unlinkSync(f('r.js'));
  check('4i. 記録のファイルが無ければ処理しない(最終期限のあとでも)', run(['--apply', '--max-unknown', '999'], Date.parse('2027-03-01T00:00:00Z')).code === 1 && unchanged(src));
  src = setup(3, null, 'こわれた日付');
  check('4j. 猶予の日付が読めなければ処理しない。検査も失敗する', run(['--apply']).code === 1 && run(['--check']).code === 1 && unchanged(src));
  src = setup(3); fs.writeFileSync(f('r.js'), 'const FETCHED = {broken');
  check('4k. 記録が壊れていれば処理しない', run(['--apply']).code === 1 && unchanged(src));
  src = setup(3); fs.writeFileSync(f('s.js'), sa.replace('{ title: "動画3"', '{  title: "動画3"'));
  check('4l. 読み取れない形の動画行があれば、見落とさずに止まる', run(['--apply']).code === 1 && run(['--check']).code === 1 && fs.readFileSync(f('p.js'), 'utf8') === src);
  src = setup(3);
  check('4m. 不正な上限は拒否する', run(['--apply', '--max-unknown', 'abc']).code === 1 && run(['--apply', '--max-unknown', '-1']).code === 1 && unchanged(src));
  x = run([], G - 3 * 86400000);
  check('4n. 猶予の終わりの7日前から件数を予告し、上限を超える見込みなら警告する', /::notice title=undated/.test(x.out) && /登録3件・単発実況の動画1本/.test(x.out) && /::warning title=undated/.test(run(['--max-unknown', '2'], G - 3 * 86400000).out) && !/undated/.test(run([], G - 8 * 86400000).out), x.out);

  // 復旧: 削除 → 次の概要取得でタイトルが戻る → 取得日が付けば、その後は消えない
  src = setup(2); run(['--apply']);
  const purged = fs.readFileSync(f('p.js'), 'utf8');
  const a = AP.applyTitles(purged, new Map([['PLu0', '最新の題名']]), 200);
  check('4o. タイトルは次の取得の成功で自動的に戻る(取得できないものは置き換えたまま)', by(a.text).u0.title === '最新の題名' && !('titleOrigin' in by(a.text).u0) && by(a.text).u1.titleOrigin === 'site' && a.confirmed.join() === 'PLu0');
  check('4p. 取得日が付いた登録は、その後の処理で消えない', by(P.purgeText(a.text, rec({ good: ok, u0: { o: day(0), d: day(0), t: day(0) } }), G + 86400000).text).u0.title === '最新の題名');
  // 新しい登録(取得日なし)を猶予後に加えた場合
  const fresh = data([entry('good'), entry('new')]);
  check('4q. 猶予後の新しい登録: 同じ実行で取得できていれば変わらず、取得できなければ項目だけを消して登録は残す', P.purgeText(fresh, rec({ good: ok, new: { o: day(0), d: day(0), t: day(0) } }), G).text === fresh && by(P.purgeText(fresh, rec({ good: ok }), G).text).new.playlistId === 'PLnew');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

console.log('5. 独自タイトル(own)の誤設定');
{
  const own = (id, title) => entry(id, { origin: 'own', title });
  const src = data([own('a', '【完】ゲームA 実況まとめ！'), own('b', 'ゲームa 実況まとめ'), own('c', '初見で挑む 長い旅の記録'), own('d', '応答なし'), entry('e')]);
  const n = (list) => AP.countSuspiciousOwn(src, list);
  check('5a. YouTube と同じタイトルを見つける', n([['PLa', '【完】ゲームA 実況まとめ！']]) === 1);
  check('5b. 記号・絵文字・空白・【完】・全角半角の手直しだけのタイトルも見つける', n([['PLa', 'ゲームＡ　実況まとめ🎮'], ['PLb', '【ゲームA】実況まとめ!!']]) === 2);
  check('5c. 自分で考えたタイトル・応答が無いもの・own でない登録は数えない', n([['PLc', 'ゲームA 実況'], ['PLe', 'API題名-e']]) === 0 && n([]) === 0 && n([['PLa', '🎮']]) === 0);
  // 登録データの印が決まった値だけであること(誤字は API 由来として扱われる)
  const real = P.loadPlaylists(fs.readFileSync(path.join(root, 'data-playlists.js'), 'utf8'));
  check('5d. 登録データの titleOrigin は own / site だけ。site のタイトルは「ゲーム名 実況」', real.every((p) => !('titleOrigin' in p) || p.titleOrigin === 'own' || (p.titleOrigin === 'site' && p.title === FA.fallbackTitle(p))));
}

console.log('6. 毎日の更新の配線');
{
  const wf = fs.readFileSync(path.join(root, '.github/workflows/refresh-playlist-meta.yml'), 'utf8').replace(/\r\n/g, '\n');
  check('6a. 上限は手動実行の入力で変えられ、数値以外は200に戻す(式の埋め込みをしない)', /max_unknown:\n/.test(wf) && /MAX_UNKNOWN_INPUT: \$\{\{ inputs\.max_unknown \}\}/.test(wf) && /max_unknown="\$\{MAX_UNKNOWN_INPUT:-200\}"/.test(wf) && /--apply --max-unknown "\$\{max_unknown\}"/.test(wf));
  check('6b. タイトルの反映 → 取得日の記録 → 削除 → 検査 → 派生データの順', ['node apply-playlist-titles.js', 'node export-fetch-record.js', '--apply --max-unknown', '--check\n', 'node generate-home-data.js'].map((s) => wf.indexOf(s)).every((v, i, l) => v > 0 && (i === 0 || v > l[i - 1])));
  check('6c. workflow 名・使用量の表記・Artifact なしは変えない', /^name: playlist metadata refresh$/m.test(wf) && wf.includes('API $($s.apiUnits)unit') && !/upload-artifact/.test(wf));
  check('6d. 削除処理は通信しない', !/fetch\(|https?\.request|require\('(http|https|net|child_process)'\)/.test(fs.readFileSync(path.join(root, 'purge-expired-api-data.js'), 'utf8')));
}
console.log(`PASS: ${pass}  FAIL: ${fail}`);
process.exit(fail ? 1 : 0);
