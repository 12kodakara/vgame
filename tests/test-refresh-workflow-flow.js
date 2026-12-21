// refresh-playlist-meta.yml の refresh ジョブで、どの手順が動くかを場面ごとに模擬する(QUALITY-24B-9B-2B #24)。
// GitHub Actions の if の評価(成功・失敗・continue-on-error・暗黙の success())を小さく再現し、
// 取得の失敗・使用量の上限・使用量の確認の失敗・キャッシュ復元の失敗・更新対象0件でも、期限切れの削除と検査が動くことを確かめる。
// workflow は実行しない。
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) { pass++; console.log('  [OK] ' + name); } else { fail++; console.log('  [FAIL] ' + name + (detail ? '\n        ' + detail : '')); } }

const wf = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'refresh-playlist-meta.yml'), 'utf8').replace(/\r\n/g, '\n');
const job = wf.split(/\n  refresh:\n/)[1].split(/\n  prune-caches:\n/)[0];
const steps = job.split(/\n      - name: /).slice(1).map((b) => {
  const name = b.split('\n')[0].trim();
  const id = (/\n        id: (\S+)/.exec(b) || [])[1] || name;
  const cond = ((/\n        if: (.*)/.exec(b) || [])[1] || '').trim();
  return { name, id, cond, coe: /\n        continue-on-error: true/.test(b) };
});

// if の式を JS に置き換えて評価する(この workflow で使う形だけ)
function compile(cond) {
  let e = cond.replace(/^\$\{\{\s*/, '').replace(/\s*\}\}$/, '');
  const hasStatus = /\b(always|success|failure|cancelled)\(\)/.test(e);
  e = e.replace(/steps\.([\w-]+)\.outcome/g, 'O("$1")').replace(/steps\.([\w-]+)\.outputs\.([\w-]+)/g, 'OUT("$1","$2")')
    .replace(/always\(\)/g, 'true').replace(/!cancelled\(\)/g, 'true').replace(/cancelled\(\)/g, 'false').replace(/success\(\)/g, 'S()').replace(/failure\(\)/g, '!S()')
    .replace(/==/g, '===').replace(/!===/g, '!==');
  if (!e) e = 'true';
  if (!hasStatus) e = `S() && (${e})`;
  return new Function('O', 'OUT', 'S', `return (${e});`);
}

// scenario: { outcome: { id: 'failure' }, outputs: { id: { key: value } } } 。動いた手順は既定で success
function simulate(scenario) {
  const outcome = {}, outputs = {}, ran = [];
  let failed = false;   // continue-on-error でない手順の失敗があったか
  for (const s of steps) {
    const fn = compile(s.cond);
    const run = fn((id) => outcome[id] || '', (id, k) => (outputs[id] && outputs[id][k] !== undefined ? outputs[id][k] : ''), () => !failed);
    if (!run) { outcome[s.id] = 'skipped'; outputs[s.id] = {}; continue; }
    ran.push(s.id);
    outcome[s.id] = (scenario.outcome && scenario.outcome[s.id]) || 'success';
    outputs[s.id] = Object.assign({}, (scenario.outputs && scenario.outputs[s.id]) || {});
    if (outcome[s.id] === 'failure' && !s.coe) failed = true;
  }
  return { ran, outcome };
}
const base = { outputs: { secret: { has_key: 'true' }, grant_pl: { units: '786' }, diff: { changed: 'false' }, record: { changed: 'true' }, icons: { changed: 'false' }, cache_key: { ok: 'true', key: 'k' } } };
const merge = (o) => ({ outcome: o.outcome || {}, outputs: Object.assign({}, base.outputs, ...Object.entries(o.outputs || {}).map(([k, v]) => ({ [k]: Object.assign({}, base.outputs[k] || {}, v) }))) });
const has = (r, ...ids) => ids.every((i) => r.ran.includes(i));
const not = (r, ...ids) => ids.every((i) => !r.ran.includes(i));

check('0. 手順を読み取れる(record・expiry_check・commit・cache_save・icons・standalone がある)', ['record', 'expiry_check', 'commit', 'cache_save', 'icons', 'standalone', 'usage', 'grant_pl', 'refresh'].every((i) => steps.some((s) => s.id === i)));

let r = simulate(merge({}));
check('1. 通常: 取得・期限の削除と検査・commit・キャッシュ保存・状態の保存', has(r, 'usage', 'grant_pl', 'refresh', 'icons', 'standalone', 'record', 'expiry_check', 'generate', 'commit', 'cache_key', 'cache_save', 'state', 'state_save', 'summary'), r.ran.join());

r = simulate(merge({ outcome: { refresh: 'failure' } }));
check('2. API 取得の失敗: 期限の削除・検査・アイコン・単発は動き、期限の削除の変更は commit する。キャッシュは保存しない', has(r, 'icons', 'standalone', 'record', 'expiry_check', 'generate', 'commit', 'state', 'summary') && not(r, 'cache_key', 'cache_save'), r.ran.join());

r = simulate(merge({ outputs: { grant_pl: { units: '0' } } }));
check('3. 使用量の上限(割り当て0): 取得はせず、期限の削除・検査・commit は動く。キャッシュ・取得状態は保存しない', not(r, 'refresh', 'cache_key', 'cache_save', 'state', 'state_save') && has(r, 'icons', 'standalone', 'record', 'expiry_check', 'commit', 'summary'), r.ran.join());

r = simulate(merge({ outcome: { usage: 'failure' } }));
check('4. 使用量の確認の失敗(想定外にステップが失敗): 割り当て・取得をせず、期限の削除・検査は動く', not(r, 'grant_pl', 'refresh', 'cache_save') && has(r, 'record', 'expiry_check', 'commit'), r.ran.join());

r = simulate(merge({ outcome: { cache: 'failure' } }));
check('5. キャッシュの復元の失敗: 期限の削除・検査は動く(取得は行わない)', has(r, 'record', 'expiry_check', 'commit') && not(r, 'refresh', 'cache_save'), r.ran.join());

r = simulate(merge({ outputs: { record: { changed: 'false' } } }));
check('6. 更新対象0件(差分なし): 期限の検査は動き、commit はしない。キャッシュは保存する', has(r, 'record', 'expiry_check', 'cache_save') && not(r, 'generate', 'commit'), r.ran.join());

r = simulate(merge({ outcome: { expiry_check: 'failure' } }));
check('7. 期限切れの検査に失敗: 再生成・commit・キャッシュと状態の保存をしない(安全側に停止)', not(r, 'generate', 'commit', 'cache_key', 'cache_save', 'state_save'), r.ran.join());

r = simulate(merge({ outcome: { diff: 'failure' } }));
check('8. 差分の検査に失敗(想定外の差分): commit しない', not(r, 'generate', 'commit', 'cache_save'), r.ran.join());

r = simulate(merge({ outcome: { generate: 'failure' } }));
check('9. 派生データの再生成に失敗: commit しない', not(r, 'commit', 'cache_save'), r.ran.join());

r = simulate(merge({ outcome: { record: 'failure' }, outputs: { record: { changed: 'false' } } }));
check('10. 期限の削除の手順が失敗(continue-on-error)しても、検査は動く(残っていれば検査が止める)', has(r, 'expiry_check'), r.ran.join());

r = simulate(merge({ outputs: { secret: { has_key: 'false' } } }));
check('11. API キー未登録: 従来どおり何もしない(取得・削除・commit なし)', not(r, 'usage', 'refresh', 'record', 'expiry_check', 'commit'), r.ran.join());

r = simulate(merge({ outputs: { cache_key: { ok: 'false' } } }));
check('12. 保存用のキーを作れない(取得日時の無い値): キャッシュを保存しない', not(r, 'cache_save') && has(r, 'commit'), r.ran.join());

// 期限の削除の手順: 取得が成功しなかったときは記録を延ばさず、削除だけ
const rec = job.split(/\n      - name: /).find((b) => /\n        id: record\n/.test(b)) || '';
check('13. 期限の削除の手順: 取得が成功したときだけ取得日時の記録を更新し、削除はいつも行う', /if \[ "\$\{REFRESH_OUTCOME\}" = "success" \]; then\n[\s\S]*update-playlist-state\.js[\s\S]*export-fetch-record\.js[\s\S]*\n          else\n[\s\S]*\n          fi\n          node purge-expired-api-data\.js [^\n]*--apply --max-unknown "\$\{max_unknown\}"/.test(rec));
check('14. 期限の既定(不明の上限 200)・検査のコマンドは変えていない', /max_unknown="\$\{MAX_UNKNOWN_INPUT:-200\}"/.test(rec) && /purge-expired-api-data\.js --data data-playlists\.js --record data-fetched\.js --standalone data-standalone\.js --standalone-record data-fetched-s\.js --check/.test(job));

console.log('PASS: ' + pass + '  FAIL: ' + fail);
process.exit(fail ? 1 : 0);
