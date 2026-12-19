// 期限の過ぎた YouTube API 由来の項目を、保存データ(data-playlists.js・data-standalone.js)から取り除く(DISCOVER-187F-T・QUALITY-23D-2B)。
//   node purge-expired-api-data.js --data data-playlists.js --record data-fetched.js [--standalone data-standalone.js --standalone-record data-fetched-s.js] [--max-unknown 200] [--now ISO] [--apply | --check]
// - 既定は確認だけ(書き換えない)。--apply のときだけ書き換える。--check は「期限の過ぎた項目が残っていない」ことの検査(残っていれば終了コード3。公開用データの commit の前に使う)。API・ネットワークは使わない。
// - 対象は次の2つ。どちらも videoCount(取得日時 o)/ updatedDate・thumbnailUrl(同 d)は行を削除し、タイトル(同 t)は「ゲーム名 実況」(titleOrigin: "site")に置き換える。
//     1) 取得から29日以上たった項目。
//     2) 取得日時が不明(記録なし)・不正な項目で、移行のための表示猶予(fetch-age.js の graceEndMs)が終わったもの。
//   猶予はサイトが決めた移行期間で、規約上の保存期限(取得から30日)ではない。不明な項目は、猶予中でもすでに30日を超えている可能性がある。取得日時を現在日時などで補うことはしない。
// - 単発実況(--standalone)は動画ごとに判定し、公開日を取り除き、動画のタイトルを「ゲーム名 実況」に置き換える(実況全体の登録名・URL・件数は変えない)。
// - 再生リスト・実況の登録そのものと、運営者の登録項目(id・streamer・game・genre・playlistId・addedDate、titleOrigin: "own" のタイトルなど)は変えない。再取得に成功すれば、毎日の更新が元に戻す。
// - 大量削除の防止: 2) の対象が --max-unknown 件(登録・動画の数)を超えるとき、または取得日時の記録が無い・空・猶予の日付が読めないときは、1) も含めて何も書き換えず失敗にする。
// - 書き換え後に、全項目が「期限の規則どおりに変えた結果」と完全に一致することを確認し、違えば書き換えない(対象外の変化・消し残しの両方を検出する)。
'use strict';
const fs = require('fs');
const vm = require('vm');
const FA = require('./fetch-age.js');
const { readFetched } = require('./export-fetch-record.js');

// 1件分: `{` の次の行が4字下げの id で始まり、2字下げの `}` で閉じる(`},  {` のように同じ行に続く登録も含む)
const ENTRY_RE = /\{\n( {4}id: [\s\S]*?)\n  \}/g;
// 取得日時が不明な項目を1回に処理してよい件数の上限(2026-12-20 の定期更新の結果を見て確定。1日の取り直し件数より小さくし、取得日時の記録の異常で止まるようにする)
const MAX_UNKNOWN_DEFAULT = 200;
const FIELD_LINE = (f) => new RegExp('(?:^|\\n)[ \\t]*' + f + ':[^\\n]*(?=\\n|$)');

function loadPlaylists(js) {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(js + '\nthis.__P = PLAYLISTS;', ctx, { timeout: 20000 });
  return JSON.parse(JSON.stringify(ctx.__P));
}

/** 取得日時が不明な項目の猶予の終わり(UTC ms)。記録の日付が読めなければ null(=判断できない。削除しない)。 */
function graceEnd(record) { return FA.graceEndMs((record && record.graceStart) || '', (record && record.graceUntil) || ''); }
/** 保存データから取り除く対象か。'dated'(29日以上)/ 'unknown'(不明・不正で猶予が終わった)/ null(残す)。 */
function dueKind(stamp, nowMs, end) {
  const st = FA.classify(stamp, nowMs).state;
  if (st === 'purge') return 'dated';
  if ((st === 'unknown' || st === 'invalid') && end !== null && nowMs >= end) return 'unknown';
  return null;
}
const exemptTitle = (origin) => origin === 'own' || origin === 'site';   // それ以外の値は、表示側(guardRecord)と同じく API 由来として扱う
const newStats = () => ({ removed: { videoCount: 0, updatedDate: 0, thumbnailUrl: 0, title: 0 }, unknown: { videoCount: 0, updatedDate: 0, thumbnailUrl: 0, title: 0 }, unknownEntries: 0 });

/** 純粋関数。removed は取り除いた項目の数、unknown はそのうち取得日時が不明なもの。{ text, removed: { videoCount, updatedDate, thumbnailUrl }, entries } を返す。 */
function purgeText(text, record, nowMs) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lf = text.replace(/\r\n/g, '\n');
  const { removed, unknown } = newStats();
  const end = graceEnd(record);
  let unknownEntries = 0;
  let entries = 0;
  const items = (record && record.items) || {};
  const out = lf.replace(ENTRY_RE, (whole, body) => {
    entries++;
    const idm = /^\s*id:\s*"([^"]+)"/m.exec(body);
    if (!idm) return whole;
    const stamp = items[idm[1]] || {};              // 記録なし=不明
    let b = body, hitUnknown = false;
    const count = (f, due) => { removed[f]++; if (due === 'unknown') { unknown[f]++; hitUnknown = true; } };
    for (const kind of ['o', 'd']) {
      const due = dueKind(stamp[kind], nowMs, end);
      if (!due) continue;
      for (const f of FA.VOLATILE_FIELDS[kind]) {
        const re = FIELD_LINE(f);
        if (re.test(b)) { b = b.replace(re, ''); count(f, due); }
      }
    }
    // 再生リストタイトル(t): 由来を確定できないタイトルは API 由来として扱う。独自(own)・サイト作成(site)は対象外。
    // 期限が過ぎたら「ゲーム名 実況」に置き換え、titleOrigin: "site" を付ける(API の値は残さない。件数・登録関係は変えない)
    const om = /^[ \t]*titleOrigin:[ \t]*"([^"]*)"/m.exec(b);
    const tdue = exemptTitle(om && om[1]) ? null : dueKind(stamp.t, nowMs, end);
    if (tdue) {
      const gm = /^[ \t]*game:\s*"((?:[^"\\]|\\.)*)"/m.exec(b);
      if (om) b = b.replace(FIELD_LINE('titleOrigin'), '');
      const tl = /^([ \t]*)title:[^\n]*$/m.exec(b);
      if (gm && tl) {
        const game = JSON.parse('"' + gm[1] + '"');
        b = b.replace(tl[0], () => tl[1] + 'title: ' + JSON.stringify(FA.fallbackTitle({ game })) + ',\n' + tl[1] + 'titleOrigin: "site",');
        count('title', tdue);
      }
    }
    if (hitUnknown) unknownEntries++;
    return b === body ? whole : whole.replace(body, () => b);
  });
  return { text: eol === '\r\n' ? out.replace(/\n/g, '\r\n') : out, removed, unknown, unknownEntries, entries };
}

const canon = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));
/** 期限の規則どおりに変えた結果(読み込んだ値から計算する。文字列の書き換えとは別に作り、突き合わせる)。 */
function expectedPlaylists(list, record, nowMs) {
  const items = (record && record.items) || {}, end = graceEnd(record);
  return list.map((p) => {
    const q = Object.assign({}, p), stamp = items[p.id] || {};
    for (const kind of ['o', 'd']) if (dueKind(stamp[kind], nowMs, end)) for (const f of FA.VOLATILE_FIELDS[kind]) delete q[f];
    if (!exemptTitle(p.titleOrigin) && dueKind(stamp.t, nowMs, end)) { q.title = FA.fallbackTitle(p); q.titleOrigin = 'site'; }
    return q;
  });
}
/** 登録の並び以外(コメント・区切り)が変わっていないことを比べるための文字列。 */
const outside = (t) => t.replace(/\r\n/g, '\n').replace(ENTRY_RE, '{}');

/** 書き換え後の安全確認。問題があれば Error。record と nowMs を渡すと、全項目が規則どおりの結果と一致することまで確認する。 */
function verify(beforeText, afterText, record, nowMs) {
  const a = loadPlaylists(beforeText), b = loadPlaylists(afterText);
  if (a.length !== b.length) throw new Error('再生リスト件数が変わるため書き換えません');
  const keep = ['id', 'title', 'streamer', 'game', 'genre', 'playlistId', 'addedDate'];
  for (let i = 0; i < a.length; i++) for (const k of keep) {
    // 期限切れのタイトルだけは、サイトの表記(ゲーム名 実況 + titleOrigin: "site")に置き換わってよい
    if (k === 'title' && b[i].titleOrigin === 'site' && a[i].titleOrigin !== 'site' && b[i].title === a[i].game + ' 実況') continue;
    if (a[i][k] !== b[i][k]) throw new Error('登録項目が変わるため書き換えません: ' + a[i].id);
  }
  if (record === undefined) return;
  if (outside(beforeText) !== outside(afterText)) throw new Error('登録以外の部分が変わるため書き換えません');
  expectedPlaylists(a, record, nowMs).forEach((e, i) => { if (canon(e) !== canon(b[i])) throw new Error('期限の規則と異なる変化、または処理できない項目があるため書き換えません: ' + e.id); });
}

/** 単発実況: 動画行の title / publishedDate を、期限の過ぎた動画だけ処理する(純粋関数)。すでに処理済みの行は数えない。 */
const V_LINE = /^(\s*)\{ title: "((?:[^"\\]|\\.)*)", url: "(https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11}))"(?:, publishedDate: "(\d{4}-\d{2}-\d{2})")? \}(,?)[ \t]*$/;
function purgeStandaloneText(text, record, nowMs) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const items = (record && record.items) || {};
  const end = graceEnd(record);
  let removed = 0, unknown = 0, videos = 0;
  let game = '';
  const out = text.replace(/\r\n/g, '\n').split('\n').map((line) => {
    const gm = /^\s{4}game:\s*"((?:[^"\\]|\\.)*)"/.exec(line);
    if (gm) game = JSON.parse('"' + gm[1] + '"');
    const m = V_LINE.exec(line);
    if (!m) return line;
    videos++;
    const due = dueKind(items[m[4]], nowMs, end);
    if (!due) return line;
    const next = m[1] + '{ title: ' + JSON.stringify(FA.fallbackTitle({ game })) + ', url: "' + m[3] + '"' + ' }' + m[6];
    if (JSON.parse('"' + m[2] + '"') === FA.fallbackTitle({ game }) && !m[5]) return line;   // 処理済み
    removed++;
    if (due === 'unknown') unknown++;
    return next;
  }).join('\n');
  return { text: eol === '\r\n' ? out.replace(/\n/g, '\r\n') : out, removed, unknown, videos };
}

function main(argv) {
  const arg = (n, d = null) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
  const dataPath = arg('--data', 'data-playlists.js'), recPath = arg('--record', 'data-fetched.js');
  const saPath = arg('--standalone'), saRecPath = arg('--standalone-record', 'data-fetched-s.js');
  const nowIso = arg('--now', new Date().toISOString().replace(/\.\d+Z$/, 'Z'));
  const nowMs = FA.parseUtc(nowIso);
  if (nowMs === null) throw new Error('--now が不正です');
  const apply = argv.includes('--apply'), check = argv.includes('--check');
  const maxUnknown = Number(arg('--max-unknown', String(MAX_UNKNOWN_DEFAULT)));
  if (!Number.isInteger(maxUnknown) || maxUnknown < 0) throw new Error('--max-unknown が不正です');
  if (apply && check) throw new Error('--apply と --check は同時に指定できません');
  const mode = apply ? '削除を実施' : check ? '検査(残っていれば失敗)' : '確認のみ(書き換えません)';

  const record = fs.existsSync(recPath) ? readFetched(fs.readFileSync(recPath, 'utf8')) : readFetched(null);
  const before = fs.readFileSync(dataPath, 'utf8');
  const r = purgeText(before, record, nowMs);
  const total = r.removed.videoCount + r.removed.updatedDate + r.removed.thumbnailUrl + r.removed.title;
  // 登録の抽出に漏れがあると、期限の過ぎた項目を見落とす
  if (loadPlaylists(before).length !== r.entries) throw new Error('登録の抽出件数がデータの件数と一致しません');
  console.log(`期限切れ(29日以上・猶予が終わった不明)の API 由来項目: 動画数${r.removed.videoCount} 最近更新日${r.removed.updatedDate} サムネイル${r.removed.thumbnailUrl} タイトル${r.removed.title} / 再生リスト${r.entries}件 | ${mode}`);

  let saTotal = 0, sa = null, saBefore = null, saRec = null;
  if (saPath) {
    saRec = fs.existsSync(saRecPath) ? readSaRecord(fs.readFileSync(saRecPath, 'utf8')) : { items: {} };
    saBefore = fs.readFileSync(saPath, 'utf8');
    sa = purgeStandaloneText(saBefore, saRec, nowMs);
    saTotal = sa.removed;
    if (countVideos(saBefore) !== sa.videos) throw new Error('単発実況の動画の抽出件数がデータの件数と一致しません');
    console.log(`期限切れ(29日以上・猶予が終わった不明)の単発実況の動画: ${sa.removed}本 / 動画${sa.videos}本 | ${mode}`);
  }

  // 取得日時が不明な項目の扱い。期限(猶予の終わり)・件数だけを出す(ID・タイトルは公開の実行ログに出さない)
  const unknownTotal = r.unknownEntries + (sa ? sa.unknown : 0);
  for (const [name, rec, data] of [['再生リスト', record, true], ['単発実況', saRec, saRec !== null]]) {
    if (!data) continue;
    const end = graceEnd(rec);
    if (end === null) throw new Error(name + 'の取得日時の記録にある猶予の日付を読めません');
    // 記録が失われると全件が不明に見える。猶予が終わっていれば全件の削除になるため、処理しない
    if (nowMs >= end && (!rec.graceStart || Object.keys(rec.items).length === 0) && (name === '再生リスト' ? r.unknownEntries : sa.unknown) > 0) throw new Error(name + 'の取得日時の記録が無い・空のため、不明な項目を処理しません');
  }
  if (unknownTotal > 0) {
    const u = r.unknown;
    console.log(`うち取得日時が不明: 登録${r.unknownEntries}件(動画数${u.videoCount} 最近更新日${u.updatedDate} サムネイル${u.thumbnailUrl} タイトル${u.title})・単発実況の動画${sa ? sa.unknown : 0}本 | 上限 ${maxUnknown}`);
    if (unknownTotal > maxUnknown && !check) throw new Error(`取得日時が不明な項目の処理が ${unknownTotal} 件で、上限 ${maxUnknown} 件を超えています。取得日時の記録に異常がないか確認してください`);
  } else {
    // 猶予の終わりの7日前から、その時点で処理される件数を予告する
    const soon = (rec) => { const end = graceEnd(rec); return end !== null && nowMs < end && end - nowMs <= 7 * FA.DAY ? end : null; };
    const pe = soon(record), se = saRec ? soon(saRec) : null;
    const pn = pe === null ? 0 : purgeText(before, record, pe).unknownEntries, sn = se === null ? 0 : purgeStandaloneText(saBefore, saRec, se).unknown;
    if (!check && pn + sn > 0) console.log(`::${pn + sn > maxUnknown ? 'warning' : 'notice'} title=undated API data::取得日時が不明な項目が、登録${pn}件・単発実況の動画${sn}本に残っています。${new Date(Math.min(pe || Infinity, se || Infinity)).toISOString().slice(0, 10)}(UTC)以降の更新で削除・置き換えをします。` + (pn + sn > maxUnknown ? `上限 ${maxUnknown} 件を超えているため、このままでは更新が止まります。` : ''));
  }

  // 検査では、データが読み込めることも確認する(読めない=期限管理が正しく働いていないので、commit を止める)
  if (check) { loadPlaylists(before); if (saBefore !== null) verifySa(saBefore, saBefore); }
  if (total + saTotal === 0) return;
  console.log(`::warning title=expired API data::期限の過ぎた API 由来の項目が ${total + saTotal} 件あります。` + (apply ? '削除します。' : check ? '公開用データに含めません(commit を止めます)。' : '--apply で削除します。'));
  if (check) process.exit(3);
  if (!apply) return;
  verify(before, r.text, record, nowMs);
  if (sa) verifySa(saBefore, sa.text, saRec, nowMs);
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
function loadSa(t) { const c = {}; vm.createContext(c); vm.runInContext(t + '\nthis.__S = STANDALONE_PLAYS;', c, { timeout: 20000 }); return JSON.parse(JSON.stringify(c.__S)); }
const countVideos = (t) => loadSa(t).reduce((n, e) => n + (e.videos || []).length, 0);
/** record と nowMs を渡すと、動画のタイトル・公開日も規則どおりの結果と一致することを確認する。 */
function verifySa(before, after, record, nowMs) {
  const a = loadSa(before), b = loadSa(after);
  const items = (record && record.items) || {}, end = record === undefined ? null : graceEnd(record);
  if (a.length !== b.length) throw new Error('実況の件数が変わるため書き換えません');
  a.forEach((e, i) => {
    const strip = (x) => { const c = JSON.parse(JSON.stringify(x)); (c.videos || []).forEach((v) => { delete v.title; delete v.publishedDate; }); return c; };
    if (JSON.stringify(strip(e)) !== JSON.stringify(strip(b[i]))) throw new Error('登録項目が変わるため書き換えません: ' + e.id);
    if (record === undefined) return;
    (e.videos || []).forEach((v, j) => {
      const id = (/[?&]v=([\w-]{11})/.exec(v.url || '') || [])[1];
      const want = Object.assign({}, v);
      if (dueKind(items[id], nowMs, end)) { want.title = FA.fallbackTitle(e); delete want.publishedDate; }
      if (canon(want) !== canon(b[i].videos[j])) throw new Error('期限の規則と異なる変化があるため書き換えません: ' + e.id);
    });
  });
}

module.exports = { MAX_UNKNOWN_DEFAULT, dueKind, purgeText, purgeStandaloneText, verify, verifySa, loadPlaylists };
if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (e) { console.error('::error title=expired API data::' + e.message + '(データは変更していません)'); process.exit(1); }
}
