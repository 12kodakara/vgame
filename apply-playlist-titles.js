// 再生リストのタイトルを、毎日の概要取得(playlists.list)ですでに受け取っている最新のタイトルに合わせる(QUALITY-23D-2A)。
//   node apply-playlist-titles.js --titles <refresh-playlist-meta.ps1 -TitlesPath の出力> --result <同 -ResultPath の出力> --data data-playlists.js [--max-renames 200]
// - API・ネットワークは使わない(追加の API 消費なし)。入力は実行中だけの一時ファイル(RUNNER_TEMP)で、commit・artifact・キャッシュの対象にしない。
// - 区別: titleOrigin: "own"(運営者の独自タイトル)は変えない / "site"(期限切れでサイトが付けた表記)は取得できたら元に戻す / 印なしは API 由来として更新する。
// - 変えるのは title の行と、"site" を戻すときの titleOrigin の行だけ。反映後に全項目を比べ、それ以外が変わっていれば何も書かない。
// - 空・改行などの制御文字・文字化け・長すぎるタイトルは採用しない(既存のまま・取得日も進めない)。
// - 印なしの書き換えが上限(--max-renames)を超えたら、取得側の異常を疑って1件も書き換えない("site" を戻す処理は行う)。
// - 取得日は、データへの反映を終えた再生リストだけを --result の titleOk に加えて進める(日付は update-playlist-state.js が取得した実行の日時を使う)。
// - 出力は件数だけ(再生リストID・タイトルは公開の実行ログに出さない)。
'use strict';
const fs = require('fs');
const vm = require('vm');

const ENTRY_RE = /\{\n( {4}id: [\s\S]*?)\n  \}/g;
const TITLE_RE = /^([ \t]*)title:[ \t]*"((?:[^"\\]|\\.)*)"(,?)[ \t]*$/m;
const MAX_LENGTH = 300;   // YouTube の再生リスト名は150文字まで。余裕を見た上限

/** 採用してよいタイトルか。前後の空白なども含めて応答のまま使う(次回の一致確認のため加工しない)。 */
function isUsableTitle(t) {
  if (typeof t !== 'string' || t.length > MAX_LENGTH) return false;
  if (/[\p{Cc}\p{Cs}\u2028\u2029\ufffd]/u.test(t)) return false;   // 制御文字・壊れたサロゲート・行区切り・文字化け
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(t);                          // 空・空白や見えない文字だけ
}
/** データ用の文字列。波かっこは、登録の読み取り(`{`〜`}` の範囲で数える処理)を壊さないようエスケープする。 */
const titleLiteral = (t) => JSON.stringify(t).replace(/[{}]/g, (c) => (c === '{' ? '\\u007b' : '\\u007d'));

function load(js) {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(js + '\nthis.__P = PLAYLISTS;', ctx, { timeout: 20000 });
  return JSON.parse(JSON.stringify(ctx.__P));
}

/** 見た目の違い(全角半角・大文字小文字・記号・絵文字・空白・よくある付け足し)を除いた文字列。手直しだけのタイトルを見つけるために使う。 */
const loose = (t) => String(t).normalize('NFKC').toLowerCase().replace(/[\[(【](?:完|完結|終|end)[\])】]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
/**
 * 独自タイトル(own)の誤設定の疑いを数える: YouTube の現在のタイトルと同じ、または手直しだけの違い(QUALITY-23D-2B)。
 * own は期限の対象外なので、API 由来のタイトルに付けると無期限に残る。自動では直さず、件数だけを警告に出す(1件ずつ運営者が確認する)。
 */
function countSuspiciousOwn(text, ownTitles) {
  const got = new Map(ownTitles);
  return load(text).filter((p) => p.titleOrigin === 'own' && got.has(p.playlistId))
    .filter((p) => { const y = got.get(p.playlistId); return typeof y === 'string' && (p.title === y || (loose(y) !== '' && loose(p.title) === loose(y))); }).length;
}

/** 純粋関数。titles = Map(playlistId → 最新タイトル)。{ text, confirmed: [playlistId], stats } を返す。 */
function applyTitles(text, titles, maxRenames) {
  const before = load(text);
  const stats = { received: titles.size, renamed: 0, restored: 0, rejected: 0, own: 0, held: 0, unwritable: 0 };
  const usable = new Map();
  for (const [pid, t] of titles) { if (isUsableTitle(t)) usable.set(pid, t); else stats.rejected++; }

  const want = new Map();        // サイト内 id → 新しいタイトル
  const renames = [];
  for (const p of before) {
    if (!usable.has(p.playlistId)) continue;
    if (p.titleOrigin === 'own') { stats.own++; continue; }
    const t = usable.get(p.playlistId);
    if (p.titleOrigin === 'site') want.set(p.id, t);
    else if (p.title !== t) { want.set(p.id, t); renames.push(p.id); }
  }
  if (renames.length > maxRenames) { stats.held = renames.length; renames.forEach((id) => want.delete(id)); }

  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  let entries = 0;
  const lf = text.replace(/\r\n/g, '\n').replace(ENTRY_RE, (whole, body) => {
    entries++;
    const idm = /^\s*id:\s*"([^"]+)"/.exec(body);
    if (!idm || !want.has(idm[1])) return whole;
    const next = body
      .replace(TITLE_RE, (line, indent, old, comma) => indent + 'title: ' + titleLiteral(want.get(idm[1])) + comma)
      .replace(/^[ \t]*titleOrigin:[ \t]*"site",?[ \t]*\n/m, '');
    return whole.replace(body, () => next);
  });
  if (entries !== before.length) throw new Error('登録の抽出件数がデータの件数と一致しません');
  const out = want.size ? (eol === '\r\n' ? lf.replace(/\n/g, '\r\n') : lf) : text;

  // 書き換え後の確認: 件数・順序・対象外の項目(ゲーム・VTuber・再生リストID など)が変わっていないこと
  const after = load(out);
  if (after.length !== before.length) throw new Error('再生リスト件数が変わるため書き換えません');
  const rest = (p) => { const c = Object.assign({}, p); delete c.title; delete c.titleOrigin; return JSON.stringify(c); };
  const pending = new Set();
  before.forEach((a, i) => {
    const b = after[i];
    if (rest(a) !== rest(b)) throw new Error('タイトル以外の項目が変わるため書き換えません');
    const changed = a.title !== b.title || a.titleOrigin !== b.titleOrigin;
    if (changed && (!want.has(a.id) || a.titleOrigin === 'own' || b.title !== want.get(a.id) || 'titleOrigin' in b)) throw new Error('対象外のタイトルが変わるため書き換えません');
    if (changed) stats[a.titleOrigin === 'site' ? 'restored' : 'renamed']++;
    else if (want.has(a.id)) stats.unwritable++;
    // 同じ再生リストの登録がすべて最新のタイトルになったときだけ、取得を確認できたとみなす
    if (b.titleOrigin !== 'own' && usable.has(b.playlistId) && (b.title !== usable.get(b.playlistId) || b.titleOrigin === 'site')) pending.add(b.playlistId);
  });
  const confirmed = [...new Set(after.filter((p) => p.titleOrigin !== 'own' && usable.has(p.playlistId) && !pending.has(p.playlistId)).map((p) => p.playlistId))];
  return { text: out, confirmed, stats };
}

const writeAtomic = (p, t) => { const tmp = p + '.tmp'; fs.writeFileSync(tmp, t); fs.renameSync(tmp, p); };

function main(argv) {
  const arg = (n, d = null) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
  const titlesPath = arg('--titles'), resultPath = arg('--result'), dataPath = arg('--data', 'data-playlists.js');
  const maxRenames = Number(arg('--max-renames', '200'));
  if (!titlesPath || !resultPath) throw new Error('--titles と --result を指定してください');
  if (!Number.isInteger(maxRenames) || maxRenames < 0) throw new Error('--max-renames が不正です');
  if (!fs.existsSync(titlesPath)) throw new Error('取得したタイトルの一時ファイルがありません');
  const got = JSON.parse(fs.readFileSync(titlesPath, 'utf8'));
  const result = JSON.parse(fs.readFileSync(resultPath, 'utf8'));
  if (!got || got.schemaVersion !== 1 || !Array.isArray(got.titles) || !result || !result.run || !Array.isArray(result.titleOk)) throw new Error('入力の形式が不正です');
  // 別の実行の一時ファイルを使うと、取得していない日付が付くため使わない
  if (!got.startedAt || got.startedAt !== result.run.startedAt) throw new Error('タイトルと取得結果が同じ実行のものではありません');
  if (!/^completed/.test(result.run.status || '')) throw new Error('取得が完了していない実行のため反映しません');

  const before = fs.readFileSync(dataPath, 'utf8');
  const own = Array.isArray(got.ownTitles) ? countSuspiciousOwn(before, got.ownTitles) : 0;
  if (own) console.log(`::warning title=playlist titles::独自タイトル(titleOrigin: "own")のうち ${own}件が、YouTube のタイトルと同じか手直しだけの違いです。運営者が自分で考えたタイトルでなければ、印を外してください。`);
  const r = applyTitles(before, new Map(got.titles), maxRenames);
  // データ → 取得結果の順に書く(途中で失敗しても、反映していないタイトルの取得日は進まない)
  if (r.text !== before) writeAtomic(dataPath, r.text);
  const add = r.confirmed.filter((id) => !result.titleOk.includes(id));
  if (add.length) { result.titleOk = result.titleOk.concat(add); writeAtomic(resultPath, JSON.stringify(result)); }
  const s = r.stats;
  const line = `登録と異なるタイトル ${s.received}件 | 更新 ${s.renamed} / サイト表記から復旧 ${s.restored} | 不採用(空・異常値) ${s.rejected} / 上限超過で保留 ${s.held} / 書き換え不可 ${s.unwritable}`;
  console.log(`::${s.rejected || s.held || s.unwritable ? 'warning' : 'notice'} title=playlist titles::${line}`);
}

module.exports = { countSuspiciousOwn, isUsableTitle, titleLiteral, applyTitles };
if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (e) {
    // 自分で投げたもの以外は、入力の一部(タイトルなど)を含み得るため種類だけを出す
    console.log('::error title=playlist titles::タイトルを反映できませんでした(' + (e && e.constructor === Error && !e.code ? e.message : e && e.name) + ')');
    process.exit(1);
  }
}
