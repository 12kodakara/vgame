/**
 * 旧ゲーム名のURL転送(data-renames.js / game.html。QUALITY-14A-3)の回帰テスト。ブラウザ不要(node tests/test-game-renames.js)。
 * 本番の対応表は読むだけ。転送の確認は架空の対応表で行う。validate-data.ps1 の確認は一時フォルダのコピーで行う
 * (powershell / pwsh が無い環境では飛ばす)。
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('  [PASS] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? '\n         ' + String(detail).slice(0, 400) : '')); }
}
console.log('=== 旧ゲームURLの転送 回帰テスト ===');

const RENAMES_SRC = read('data-renames.js').replace(/\r\n/g, '\n');
const withTable = (rows) => RENAMES_SRC.replace(/^const GAME_URL_RENAMES = \[\n[\s\S]*?^\];/m,
  () => 'const GAME_URL_RENAMES = [\n' + rows.map((r) => typeof r === 'string' ? r : '  { from: ' + JSON.stringify(r[0]) + ', to: ' + JSON.stringify(r[1]) + ' },').join('\n') + '\n];');

// 14A-2 で決めた旧登録名10件(QUALITY-14B-1 で本番の対応表に登録)
const OLD10 = [
  ['ポケモン ポコピア', 'ぽこ あ ポケモン'],
  ['ポケポケ', 'Pokémon Trading Card Game Pocket'],
  ['ポケモンカードゲーム Pokémon Trading Card Game Pocket', 'Pokémon Trading Card Game Pocket'],
  ['Dave the Diver', 'デイヴ・ザ・ダイバー'],
  ['Black Myth: Wukong', '黒神話：悟空'],
  ['風来のシレン6', '不思議のダンジョン 風来のシレン6 とぐろ島探検録'],
  ['風来のシレン6 とぐろ島探検録', '不思議のダンジョン 風来のシレン6 とぐろ島探検録'],
  ['風来のシレン5+', '不思議のダンジョン 風来のシレン5plus フォーチュンタワーと運命のダイス'],
  ['風来のシレン5plus フォーチュンタワーと運命のダイス', '不思議のダンジョン 風来のシレン5plus フォーチュンタワーと運命のダイス'],
  ['ドラゴンの島', 'Voice of Cards ドラゴンの島'],
];
const NEW_NAMES = [...new Set(OLD10.map((r) => r[1]))];

// ---- 1. 本番の対応表 ----
const core = {}; vm.createContext(core); vm.runInContext(read('data-core.js'), core);
const OFFICIAL = vm.runInContext('GAMES.map((g) => g.name)', core);
const prod = {}; vm.createContext(prod); vm.runInContext(RENAMES_SRC, prod);
const errors = vm.runInContext('vgValidateRenames', prod)(vm.runInContext('GAME_URL_RENAMES', prod), OFFICIAL);
check('1a. data-renames.js の対応表に異常が無い', errors.length === 0, errors.join(' / '));
const table = JSON.parse(vm.runInContext('JSON.stringify(GAME_URL_RENAMES)', prod)).map((e) => [e.from, e.to]);
check('1b. 本番の対応表は承認済みの旧登録名10件と一致し、旧名は GAMES の別名にも残る', JSON.stringify(table.slice().sort()) === JSON.stringify(OLD10.slice().sort())
  && OLD10.every(([from, to]) => vm.runInContext('GAMES.find((g) => g.name === ' + JSON.stringify(to) + ').aliases', core).includes(from)));

// ---- 2. 異常の検出 ----
const validate = vm.runInContext('vgValidateRenames', prod);
const names = ['A', 'B', 'C'];
const has = (list, word) => validate(list, names).some((e) => e.startsWith(word));
const E = (from, to) => ({ from, to });
check('2a. 転送元の重複', has([E('x', 'A'), E('x', 'B')], '転送元の重複'));
check('2b. 転送先の不存在', has([E('x', 'Z')], '転送先が存在しない'));
check('2c. 自己参照', has([E('x', 'x')], '自己参照'));
check('2d. 循環参照', has([E('x', 'y'), E('y', 'x')], '循環参照'));
check('2e. 多段転送', has([E('x', 'y'), E('y', 'A')], '多段転送'));
check('2f. 不正な形式(配列でない・項目が欠ける・文字列でない)', validate({}, names).length === 1 && has([E('x')], '不正な形式') && has([null], '不正な形式') && has([E('x', 1)], '不正な形式'));
check('2g. 現在の正式ゲーム名との衝突', has([E('A', 'B')], '現在の正式ゲーム名と衝突'));
check('2h. 正しい対応表は指摘なし', validate(OLD10.map((r) => E(r[0], r[1])), NEW_NAMES).length === 0);

// ---- 3. 転送の判定(架空の対応表)----
function page(rows, href, opts) {
  opts = opts || {};
  const u = new URL(href);
  const session = opts.session || {}, local = opts.local || {};
  const store = (o) => ({ getItem: (k) => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); }, removeItem: (k) => { delete o[k]; } });
  const replaced = [], appended = [];
  const ctx = {
    URL, URLSearchParams, Date, session, local, replaced, appended,
    document: { referrer: opts.referrer || '', title: '', head: { appendChild: (e) => appended.push(e.src) }, createElement: () => ({}) },
    localStorage: store(local), sessionStorage: store(session),
    location: { href: u.href, hostname: u.hostname, protocol: u.protocol, search: u.search, hash: u.hash, replace: (to) => replaced.push(to) },
  };
  ctx.window = ctx; vm.createContext(ctx);
  // game.html の順に実行する: data-renames.js → head の GA4 → data-core.js → 転送の確認
  vm.runInContext(withTable(rows), ctx);
  const html = read('game.html').replace(/\r\n/g, '\n');
  vm.runInContext(/<script>\n\s*\/\/ 管理者の計測除外[\s\S]*?<\/script>/.exec(html)[0].replace(/<\/?script>/g, ''), ctx);
  const configured = () => ctx.dataLayer.filter((a) => a[0] === 'config');
  const beforeBody = configured().length;
  vm.runInContext('const GAMES = ' + JSON.stringify((opts.games || NEW_NAMES).map((name) => ({ name }))) + ';', ctx);
  vm.runInContext('vgApplyRename();', ctx);
  return { ctx, replaced, appended, configured, beforeBody };
}
const SITE = 'https://vgame-navi.jp/game.html';
const q = (n) => SITE + '?game=' + encodeURIComponent(n);
let ok10 = 0;
for (const [from, to] of OLD10) {
  const a = page(OLD10, q(from), { referrer: 'https://www.google.com/' });
  const dest = a.replaced.length === 1 ? new URL(a.replaced[0], SITE) : null;
  const b = dest && page(OLD10, dest.href, { session: a.ctx.session, referrer: q(from) });
  const good = !!dest && dest.origin === 'https://vgame-navi.jp' && dest.searchParams.get('game') === to
    && a.configured().length === 0 && a.appended.length === 0
    && b.replaced.length === 0 && b.configured().length === 1 && b.configured()[0][2].page_referrer === 'https://www.google.com/';
  if (good) ok10++; else console.log('         NG: ' + from);
}
check('3a. 旧登録名10件: 転送元は page_view なし、転送先で1回だけ(参照元を引き継ぐ)', ok10 === 10, ok10 + '/10');
let r = page(OLD10, SITE + '?utm_source=x&game=Dave+the+Diver&q=secret#list');
check('3b. + 区切りの旧URLも転送し、他のパラメータと # を残す', r.replaced[0] === 'game.html?utm_source=x&game=' + encodeURIComponent('デイヴ・ザ・ダイバー') + '&q=secret#list', r.replaced[0]);
const normal = (x) => x.replaced.length === 0 && x.configured().length === 1 && x.beforeBody === 1;
check('3c. 正式名のURLは転送せず、head で計測を開始する', NEW_NAMES.every((n) => normal(page(OLD10, q(n)))));
check('3d. 存在しない名前・指定なし・似た名前は転送しない', ['存在しない', 'dave the diver', 'Dave the Diver ', '__proto__', 'constructor'].every((n) => normal(page(OLD10, q(n)))) && normal(page(OLD10, SITE)));
r = page([['x', 'https://other.invalid/']], q('x'));
check('3e. 転送先が GAMES に無ければ転送せず、保留した計測を開始する', r.replaced.length === 0 && r.beforeBody === 0 && r.configured().length === 1);
check('3f. 自己参照・循環・多段・重複の行は転送しない', [[['x', 'x']], [['x', 'y'], ['y', 'x']], [['x', 'y'], ['y', NEW_NAMES[0]]], [['x', NEW_NAMES[0]], ['x', NEW_NAMES[1]]]].every((t) => page(t, q('x')).replaced.length === 0));
check('3g. 現在の正式名と衝突する行は転送しない', page([[NEW_NAMES[1], NEW_NAMES[0]]], q(NEW_NAMES[1])).replaced.length === 0);
r = page(OLD10, q('ポケポケ'), { local: { vg_analytics_optout: '1' } });
const r2 = page(OLD10, new URL(r.replaced[0], SITE).href, { local: { vg_analytics_optout: '1' }, session: r.ctx.session });
check('3h. アクセス解析の除外中は、転送元・転送先とも何も送らない', r.replaced.length === 1 && r.appended.length + r2.appended.length === 0 && r.ctx.dataLayer.length + r2.ctx.dataLayer.length === 0);
r = page([], q('Dave the Diver'), { games: ['Dave the Diver'] });
check('3i. 対応表が空なら何も変わらない', normal(r));

// ---- 4. お気に入り・最近見たゲーム ----
const saved = () => ({
  vgame_favorites_v1: JSON.stringify({ game: [{ key: 'Dave the Diver', label: 'Dave the Diver', url: 'game.html?game=Dave%20the%20Diver' }, { key: 'デイヴ・ザ・ダイバー', label: 'デイヴ・ザ・ダイバー', url: 'u' }], streamer: [{ key: 'Dave the Diver' }] }),
});
r = page(OLD10, q('デイヴ・ザ・ダイバー'), { local: saved() });
const fav = JSON.parse(r.ctx.local.vgame_favorites_v1);
check('4a. お気に入りの旧名を読み替え、重複をまとめる(VTuber側は変えない)', fav.game.length === 1 && fav.game[0].key === 'デイヴ・ザ・ダイバー' && fav.game[0].url === 'game.html?game=' + encodeURIComponent('デイヴ・ザ・ダイバー') && fav.streamer.length === 1);
r = page([], q('A'), { local: saved() });
check('4b. 対応表が空なら保存内容を書き換えない', r.ctx.local.vgame_favorites_v1 === saved().vgame_favorites_v1);
const common = read('common.js');
check('4c. localStorage のキー名は common.js と同じ', ['vgame_favorites_v1', 'vgame_recently_viewed_v1'].every((k) => common.includes('"' + k + '"') && RENAMES_SRC.includes('"' + k + '"')));

// ---- 5. ページの組み込み ----
const html = read('game.html');
const at = (s) => html.indexOf(s);
check('5a. 読み込み順: data-renames.js → GA4 → data-core.js → 転送の確認 → game.js',
  at('src="data-renames.js"') > 0 && at('src="data-renames.js"') < at('gtag(\'config\'') && at('src="data-core.js"') < at('vgApplyRename();') && at('vgApplyRename();') < at('src="game.js"'));
check('5b. game.js は転送中に描画・計測しない', /if \(window\.__vgRedirecting\) return;[^\n]*\n\s*const game = getQueryParam\("game"\)/.test(read('game.js')));
check('5c. build-public.ps1 のコピー対象にある', read('build-public.ps1').includes('"data-renames.js"'));
check('5d. 転送先は相対の game.html だけ(外部へは移らない)', /window\.location\.replace\("game\.html" \+ search \+ window\.location\.hash\);/.test(RENAMES_SRC) && (RENAMES_SRC.match(/location\.replace\(/g) || []).length === 1);

// ---- 6. validate-data.ps1 ----
const shell = ['pwsh', 'powershell'].find((s) => spawnSync(s, ['-NoProfile', '-Command', 'exit 0']).status === 0);
if (!shell) console.log('  [SKIP] 6. powershell / pwsh が無いため validate-data.ps1 の確認を飛ばします');
else {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-renames-'));
  try {
    for (const f of ['validate-data.ps1', 'data-core.js', 'data-playlists.js', 'data-standalone.js']) fs.copyFileSync(path.join(ROOT, f), path.join(tmp, f));
    const run = (rows) => {
      fs.writeFileSync(path.join(tmp, 'data-renames.js'), withTable(rows));
      const report = path.join(tmp, 'report.json');
      const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(tmp, 'validate-data.ps1'), '-Json', report];
      const res = spawnSync(shell, args, { encoding: 'utf8' });
      const j = JSON.parse(fs.readFileSync(report, 'utf8').replace(/^﻿/, ''));
      return { code: res.status, keys: Object.keys(j.errors || {}).filter((k) => k.startsWith('転送対応表')) };
    };
    const A = OFFICIAL[0], B = OFFICIAL[1];
    let x = run([]);
    check('6a. 空の対応表はエラーなし', x.code === 0 && x.keys.length === 0, x.keys.join(','));
    x = run([['旧い名前', A]]);
    check('6b. 正しい行はエラーなし', x.code === 0 && x.keys.length === 0, x.keys.join(','));
    const cases = [
      ['転送元の重複', [['x', A], ['x', B]]], ['転送先なし', [['x', '存在しないゲーム']]], ['自己参照', [['x', 'x']]],
      ['循環参照', [['x', 'y'], ['y', 'x']]], ['多段転送', [['x', 'y'], ['y', A]]], ['不正な形式', ['  { from: "x" },']],
      ['正式名と衝突', [[A, B]]],
    ];
    for (const [kind, rows] of cases) {
      x = run(rows);
      check('6. ' + kind + ' はエラー(終了コード1)', x.code === 1 && x.keys.includes('転送対応表:' + kind), x.code + ' ' + x.keys.join(','));
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
