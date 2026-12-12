// 取得から29日以上たった YouTube API 由来の項目を data-playlists.js から取り除く(DISCOVER-187F-T)。
//   node purge-expired-api-data.js --data data-playlists.js --record data-fetched.js [--now ISO] [--apply]
// - 既定は確認だけ(書き換えない)。--apply のときだけ書き換える。API・ネットワークは使わない。
// - 対象: videoCount(取得日時 o が29日以上前)/ updatedDate・thumbnailUrl(取得日時 d が29日以上前)。
//   運営者の登録項目(id・title・streamer・game・genre・playlistId・addedDate)には触れない。行の削除だけで、他の行は変えない。
// - 取得日時が不明・不正な項目は削除しない(現在日時で補完しない。表示側の猶予・非表示の規則で扱う)。
// - 書き換え後に読み込めること・再生リスト件数と登録項目が変わらないことを確認し、確認できなければ書き換えない(安全側)。
'use strict';
const fs = require('fs');
const vm = require('vm');
const FA = require('./fetch-age.js');
const { readFetched } = require('./export-fetch-record.js');

// 1件分: `{` の次の行が4字下げの id で始まり、2字下げの `}` で閉じる(`},  {` のように同じ行に続く登録も含む)
const ENTRY_RE = /\{\n( {4}id: [\s\S]*?)\n  \}/g;
const FIELD_LINE = (f) => new RegExp('(?:^|\\n)[ \\t]*' + f + ':[^\\n]*(?=\\n|$)');

function loadPlaylists(js) {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(js + '\nthis.__P = PLAYLISTS;', ctx, { timeout: 20000 });
  return JSON.parse(JSON.stringify(ctx.__P));
}

/** 純粋関数。{ text, removed: { videoCount, updatedDate, thumbnailUrl }, entries } を返す。 */
function purgeText(text, record, nowMs) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lf = text.replace(/\r\n/g, '\n');
  const removed = { videoCount: 0, updatedDate: 0, thumbnailUrl: 0 };
  let entries = 0;
  const items = (record && record.items) || {};
  const out = lf.replace(ENTRY_RE, (whole, body) => {
    entries++;
    const idm = /^\s*id:\s*"([^"]+)"/m.exec(body);
    if (!idm) return whole;
    const stamp = items[idm[1]];
    if (!stamp) return whole;                       // 取得日時の記録なし=不明。削除しない
    let b = body;
    for (const kind of ['o', 'd']) {
      if (FA.classify(stamp[kind], nowMs).state !== 'purge') continue;
      for (const f of FA.VOLATILE_FIELDS[kind]) {
        const re = FIELD_LINE(f);
        if (re.test(b)) { b = b.replace(re, ''); removed[f]++; }
      }
    }
    return b === body ? whole : whole.replace(body, () => b);
  });
  return { text: eol === '\r\n' ? out.replace(/\n/g, '\r\n') : out, removed, entries };
}

/** 書き換え後の安全確認。問題があれば Error。 */
function verify(beforeText, afterText) {
  const a = loadPlaylists(beforeText), b = loadPlaylists(afterText);
  if (a.length !== b.length) throw new Error('再生リスト件数が変わるため書き換えません');
  const keep = ['id', 'title', 'streamer', 'game', 'genre', 'playlistId', 'addedDate'];
  for (let i = 0; i < a.length; i++) for (const k of keep) if (a[i][k] !== b[i][k]) throw new Error('登録項目が変わるため書き換えません: ' + a[i].id);
}

function main(argv) {
  const arg = (n, d = null) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
  const dataPath = arg('--data', 'data-playlists.js'), recPath = arg('--record', 'data-fetched.js');
  const nowIso = arg('--now', new Date().toISOString().replace(/\.\d+Z$/, 'Z'));
  const nowMs = FA.parseUtc(nowIso);
  if (nowMs === null) throw new Error('--now が不正です');
  const record = fs.existsSync(recPath) ? readFetched(fs.readFileSync(recPath, 'utf8')) : readFetched(null);
  const before = fs.readFileSync(dataPath, 'utf8');
  const r = purgeText(before, record, nowMs);
  const total = r.removed.videoCount + r.removed.updatedDate + r.removed.thumbnailUrl;
  console.log(`期限切れ(29日以上)の API 由来項目: 動画数${r.removed.videoCount} 最近更新日${r.removed.updatedDate} サムネイル${r.removed.thumbnailUrl} / 再生リスト${r.entries}件 | ${argv.includes('--apply') ? '削除を実施' : '確認のみ(書き換えません)'}`);
  if (total === 0) return;
  console.log(`::warning title=expired API data::取得から29日以上たった API 由来の項目が ${total} 件あります。` + (argv.includes('--apply') ? '削除します。' : '--apply で削除します。'));
  if (!argv.includes('--apply')) return;
  verify(before, r.text);
  const tmp = dataPath + '.tmp';
  fs.writeFileSync(tmp, r.text);
  fs.renameSync(tmp, dataPath);
}

module.exports = { purgeText, verify, loadPlaylists };
if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (e) { console.error('::error title=expired API data::' + e.message + '(データは変更していません)'); process.exit(1); }
}
