// 取得から29日以上たった YouTube API 由来の項目を data-playlists.js から取り除く(DISCOVER-187F-T)。
//   node purge-expired-api-data.js --data data-playlists.js --record data-fetched.js [--standalone data-standalone.js --standalone-record data-fetched-s.js] [--now ISO] [--apply | --check]
// - 既定は確認だけ(書き換えない)。--apply のときだけ書き換える。--check は「29日以上の項目が残っていない」ことの検査(残っていれば終了コード3。公開用データの commit の前に使う)。API・ネットワークは使わない。
// - 単発実況(--standalone)は、動画の取得日時(data-fetched-s.js)が29日以上前の動画について、公開日を取り除き、動画のタイトルを「ゲーム名 実況」に置き換える(実況全体の登録名・URL・件数は変えない)。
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
  const removed = { videoCount: 0, updatedDate: 0, thumbnailUrl: 0, title: 0 };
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
    // 再生リストタイトル(t): 由来を確定できないタイトルは API 由来として扱う。独自(own)・サイト作成(site)は対象外。
    // 29日以上たったら「ゲーム名 実況」に置き換え、titleOrigin: "site" を付ける(API の値は残さない。件数・登録関係は変えない)
    if (FA.classify(stamp.t, nowMs).state === 'purge' && !/^[ \t]*titleOrigin:/m.test(b)) {
      const gm = /^[ \t]*game:\s*"((?:[^"\\]|\\.)*)"/m.exec(b);
      const tl = /^([ \t]*)title:[^\n]*$/m.exec(b);
      if (gm && tl) {
        const game = JSON.parse('"' + gm[1] + '"');
        b = b.replace(tl[0], () => tl[1] + 'title: ' + JSON.stringify(game + ' 実況') + ',\n' + tl[1] + 'titleOrigin: "site",');
        removed.title++;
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
  for (let i = 0; i < a.length; i++) for (const k of keep) {
    // 期限切れのタイトルだけは、サイトの表記(ゲーム名 実況 + titleOrigin: "site")に置き換わってよい
    if (k === 'title' && b[i].titleOrigin === 'site' && a[i].titleOrigin !== 'site' && b[i].title === a[i].game + ' 実況') continue;
    if (a[i][k] !== b[i][k]) throw new Error('登録項目が変わるため書き換えません: ' + a[i].id);
  }
}

/** 単発実況: 動画行の title / publishedDate を、取得日時が29日以上前の動画だけ処理する(純粋関数)。 */
const V_LINE = /^(\s*)\{ title: "((?:[^"\\]|\\.)*)", url: "(https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11}))"(?:, publishedDate: "(\d{4}-\d{2}-\d{2})")? \}(,?)[ \t]*$/;
function purgeStandaloneText(text, record, nowMs) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const items = (record && record.items) || {};
  let removed = 0, videos = 0;
  let game = '';
  const out = text.replace(/\r\n/g, '\n').split('\n').map((line) => {
    const gm = /^\s{4}game:\s*"((?:[^"\\]|\\.)*)"/.exec(line);
    if (gm) game = JSON.parse('"' + gm[1] + '"');
    const m = V_LINE.exec(line);
    if (!m) return line;
    videos++;
    if (FA.classify(items[m[4]], nowMs).state !== 'purge') return line;   // 記録なし・29日未満は削除しない
    removed++;
    return m[1] + '{ title: ' + JSON.stringify(game + ' 実況') + ', url: "' + m[3] + '"' + ' }' + m[6];
  }).join('\n');
  return { text: eol === '\r\n' ? out.replace(/\n/g, '\r\n') : out, removed, videos };
}

function main(argv) {
  const arg = (n, d = null) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
  const dataPath = arg('--data', 'data-playlists.js'), recPath = arg('--record', 'data-fetched.js');
  const saPath = arg('--standalone'), saRecPath = arg('--standalone-record', 'data-fetched-s.js');
  const nowIso = arg('--now', new Date().toISOString().replace(/\.\d+Z$/, 'Z'));
  const nowMs = FA.parseUtc(nowIso);
  if (nowMs === null) throw new Error('--now が不正です');
  const apply = argv.includes('--apply'), check = argv.includes('--check');
  if (apply && check) throw new Error('--apply と --check は同時に指定できません');
  const mode = apply ? '削除を実施' : check ? '検査(残っていれば失敗)' : '確認のみ(書き換えません)';

  const record = fs.existsSync(recPath) ? readFetched(fs.readFileSync(recPath, 'utf8')) : readFetched(null);
  const before = fs.readFileSync(dataPath, 'utf8');
  const r = purgeText(before, record, nowMs);
  const total = r.removed.videoCount + r.removed.updatedDate + r.removed.thumbnailUrl + r.removed.title;
  console.log(`期限切れ(29日以上)の API 由来項目: 動画数${r.removed.videoCount} 最近更新日${r.removed.updatedDate} サムネイル${r.removed.thumbnailUrl} タイトル${r.removed.title} / 再生リスト${r.entries}件 | ${mode}`);

  let saTotal = 0, sa = null, saBefore = null;
  if (saPath) {
    const saRec = fs.existsSync(saRecPath) ? readSaRecord(fs.readFileSync(saRecPath, 'utf8')) : { items: {} };
    saBefore = fs.readFileSync(saPath, 'utf8');
    sa = purgeStandaloneText(saBefore, saRec, nowMs);
    saTotal = sa.removed;
    console.log(`期限切れ(29日以上)の単発実況の動画: ${sa.removed}本 / 動画${sa.videos}本 | ${mode}`);
  }

  // 検査では、データが読み込めることも確認する(読めない=期限管理が正しく働いていないので、commit を止める)
  if (check) { loadPlaylists(before); if (saBefore !== null) verifySa(saBefore, saBefore); }
  if (total + saTotal === 0) return;
  console.log(`::warning title=expired API data::取得から29日以上たった API 由来の項目が ${total + saTotal} 件あります。` + (apply ? '削除します。' : check ? '公開用データに含めません(commit を止めます)。' : '--apply で削除します。'));
  if (check) process.exit(3);
  if (!apply) return;
  verify(before, r.text);
  if (sa) verifySa(saBefore, sa.text);
  // 両方の確認が済んでから書く(片方だけ書き換わった状態を残さない)
  const w = (p, t) => { const tmp = p + '.tmp'; fs.writeFileSync(tmp, t); fs.renameSync(tmp, p); };
  if (total > 0) w(dataPath, r.text);
  if (sa && saTotal > 0) w(saPath, sa.text);
}

function readSaRecord(js) {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(js + '\nthis.__F = FETCHED_S;', ctx, { timeout: 5000 });
  const f = JSON.parse(JSON.stringify(ctx.__F));
  if (!f || f.version !== 1 || !f.items || typeof f.items !== 'object') throw new Error('data-fetched-s.js の形式が不正です');
  return f;
}
function verifySa(before, after) {
  const load = (t) => { const c = {}; vm.createContext(c); vm.runInContext(t + '\nthis.__S = STANDALONE_PLAYS;', c, { timeout: 20000 }); return JSON.parse(JSON.stringify(c.__S)); };
  const a = load(before), b = load(after);
  if (a.length !== b.length) throw new Error('実況の件数が変わるため書き換えません');
  a.forEach((e, i) => {
    const strip = (x) => { const c = JSON.parse(JSON.stringify(x)); (c.videos || []).forEach((v) => { delete v.title; delete v.publishedDate; }); return c; };
    if (JSON.stringify(strip(e)) !== JSON.stringify(strip(b[i]))) throw new Error('登録項目が変わるため書き換えません: ' + e.id);
  });
}

module.exports = { purgeText, purgeStandaloneText, verify, verifySa, loadPlaylists };
if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (e) { console.error('::error title=expired API data::' + e.message + '(データは変更していません)'); process.exit(1); }
}
