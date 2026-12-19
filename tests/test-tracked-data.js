'use strict';
/**
 * YouTube 由来の調査データ・キャッシュの Git への誤登録と、廃止した処理の復活を検出する(QUALITY-24B-5)。
 *   node tests/test-tracked-data.js
 * 見るのはファイル名と .gitignore だけ(データの中身は読まない・表示しない)。
 */
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; return; }
  fail++; console.log('NG: ' + name + (detail ? ' ' + JSON.stringify(detail) : ''));
}

// Git に入れてはいけない名前(大文字・小文字を区別しない)。架空の sample だけは例外
const SAMPLE = 'discovered-playlists.sample.json';
const FORBIDDEN = [
  /^reports\//i, /^rss-feeds\//i, /(^|\/)(cycle-\d{8}-\d{4}|raw-discover)\//i,
  /(^|\/)discovered-[^/]*\.json$/i, /(^|\/)discover-53-[^/]*\.json$/i, /(^|\/)standalone-candidates[^/]*\.json$/i,
  /(^|\/)(standalone-followups|api-search-candidates|playlist-candidates|video-titles-sample|search-history)\.json$/i,
  /(^|\/)[^/]*-cache\.json$/i, /(^|\/)([^/]*\.)?retention\.json$/i, /(^|\/)retention-log\.jsonl$/i,
];
const forbidden = (f) => f !== SAMPLE && FORBIDDEN.some((re) => re.test(f));

// 1. 検出の決まりそのもの(架空の名前)
const bad = ['reports/a.json', 'reports/playlist-operations/cycle-20260101-0000/summary.json', 'rss-feeds/x.xml', 'discovered-playlists.json', 'sub/discovered-x.json',
  'Discovered-Playlists.JSON', 'discover-53-x.json', 'standalone-candidates.json', 'thumbnails-cache.json', 'data/foo-cache.json', 'discovered-playlists.json.retention.json', 'retention.json', 'tmp/cycle-20260101-0000/candidates.json'];
const good = [SAMPLE, 'data-playlists.js', 'data-fetched.js', 'rejected-playlists.json', 'streamer-channel-ids.json', 'discover-playlists.ps1', 'local-retention.ps1', 'data/index.js'];
check('1a. 調査データの名前を検出する', bad.every(forbidden), bad.filter((f) => !forbidden(f)));
check('1b. サイトのデータ・sample・スクリプトは検出しない', !good.some(forbidden), good.filter(forbidden));

// 2. Git 管理(ステージ済みを含む)のファイルに混じっていないか
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 }).toString('utf8').split('\0').filter(Boolean);
check('2a. Git 管理のファイルを読み取れる', tracked.length > 100 && tracked.includes(SAMPLE), tracked.length);
const hit = tracked.filter(forbidden);
check('2b. 調査データ・キャッシュが Git 管理に入っていない', hit.length === 0, hit.slice(0, 10));

// 3. .gitignore で除外されるか(各PCの個別設定には頼らない)
const ignored = (f) => {
  const r = spawnSync('git', ['-c', 'core.excludesFile=', 'check-ignore', '-v', '--no-index', f], { cwd: ROOT, encoding: 'utf8' });
  return r.status === 0 && /^\.gitignore:\d+:(?!!)/.test(r.stdout);
};
const mustIgnore = ['reports/x.json', 'rss-feeds/x.xml', 'discover-53-x.json', 'discovered-playlists.json', 'discovered-playlists.json.retention.json', 'standalone-candidates.json', 'video-titles-sample.json', 'playlist-meta-cache.json'];
const notIgnored = mustIgnore.filter((f) => !ignored(f));
check('3a. .gitignore が調査データを除外する', notIgnored.length === 0, notIgnored);
check('3b. sample・サイトのデータは除外しない', !ignored(SAMPLE) && !ignored('data-playlists.js'));

// 4. 廃止した処理が戻っていない(コメントの記述は見ない)
const RETIRED = ['fetch-video-titles.ps1', 'fetch-thumbnails.ps1', 'update-dates.ps1', '.github/workflows/rss-crawl.yml', '.github/workflows/rss-pwsh-check.yml',
  '.github/workflows/playlist-discovery.yml', '.github/workflows/playlist-discovery-janitor.yml'];
const back = RETIRED.filter((f) => fs.existsSync(path.join(ROOT, f)));
check('4a. 廃止したスクリプト・ワークフローが無い', back.length === 0, back);
const callRe = /(fetch-video-titles|fetch-thumbnails|update-dates)\.ps1/;
const callers = tracked.filter((f) => /\.(ps1|yml|js)$/.test(f) && !RETIRED.includes(f) && !f.startsWith('tests/') && !f.startsWith('data') && fs.existsSync(path.join(ROOT, f)))
  .filter((f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/<#[\s\S]*?#>/g, '').replace(/\/\*[\s\S]*?\*\//g, '').split(/\r?\n/).some((l) => callRe.test(l.replace(/(^|\s)(#|\/\/).*$/, ''))));
check('4b. 廃止したスクリプトを呼ぶ処理が無い', callers.length === 0, callers);
// 公開サイトの更新と、収集側の使用量の集計が頼る表記
const wfDir = path.join(ROOT, '.github', 'workflows');
const refresh = fs.readFileSync(path.join(wfDir, 'refresh-playlist-meta.yml'), 'utf8');
check('4c. 毎日の更新のワークフロー名(playlist metadata refresh)を変えない', /^name: playlist metadata refresh\s*$/m.test(refresh));
check('4d. 更新処理の「API N unit」の表記を変えない', / API \$\(\$s\.apiUnits\)unit/.test(refresh));

console.log(`PASS: ${pass}  FAIL: ${fail}`);
process.exit(fail ? 1 : 0);
