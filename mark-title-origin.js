// 運営者が「独自のタイトル」と確認した再生リストに titleOrigin: "own" を付ける(DISCOVER-187F-U-1)。
//   node mark-title-origin.js --data data-playlists.js --ids own-ids.txt [--apply]
// - ids.txt は1行に1つのサイト内 id(# 以降はコメント)。既定は確認だけ(書き換えない)。--apply で書き換える。
// - 付けるのは "own" だけ。根拠の無い付与を防ぐため、一覧に無い id・存在しない id・すでに付いている id は変更しない(存在しない id は失敗)。
// - タイトルの文字列は変えない。書き換え後に件数・全項目(titleOrigin 以外)が変わらないことを確認し、確認できなければ書き換えない。API・ネットワークは使わない。
'use strict';
const fs = require('fs');
const vm = require('vm');

const ENTRY_RE = /\{\n( {4}id: [\s\S]*?)\n  \}/g;
function load(js) {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(js + '\nthis.__P = PLAYLISTS;', ctx, { timeout: 20000 });
  return JSON.parse(JSON.stringify(ctx.__P));
}
function mark(text, ids) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const want = new Set(ids), done = new Set(), already = [];
  const out = text.replace(/\r\n/g, '\n').replace(ENTRY_RE, (whole, body) => {
    const idm = /^\s*id:\s*"([^"]+)"/m.exec(body);
    if (!idm || !want.has(idm[1])) return whole;
    if (/^[ \t]*titleOrigin:/m.test(body)) { already.push(idm[1]); done.add(idm[1]); return whole; }
    const tl = /^([ \t]*)title:[^\n]*$/m.exec(body);
    if (!tl) return whole;
    done.add(idm[1]);
    return whole.replace(body, () => body.replace(tl[0], () => tl[0] + '\n' + tl[1] + 'titleOrigin: "own",'));
  });
  const missing = ids.filter((i) => !done.has(i));
  return { text: eol === '\r\n' ? out.replace(/\n/g, '\r\n') : out, marked: done.size - already.length, already, missing };
}
function verify(before, after, ids) {
  const a = load(before), b = load(after);
  if (a.length !== b.length) throw new Error('件数が変わります');
  const set = new Set(ids);
  a.forEach((x, i) => {
    const y = Object.assign({}, b[i]);
    if (set.has(x.id) && !('titleOrigin' in x)) { if (y.titleOrigin !== 'own') throw new Error('付与できていません: ' + x.id); delete y.titleOrigin; }
    if (JSON.stringify(x) !== JSON.stringify(y)) throw new Error('titleOrigin 以外が変わります: ' + x.id);
  });
}
function main(argv) {
  const arg = (n, d = null) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
  const dataPath = arg('--data', 'data-playlists.js'), idsPath = arg('--ids');
  if (!idsPath) throw new Error('--ids を指定してください');
  if (argv.includes('--origin') && arg('--origin') !== 'own') throw new Error('付けられるのは own だけです');
  const ids = [...new Set(fs.readFileSync(idsPath, 'utf8').split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter(Boolean))];
  if (!ids.length) throw new Error('id が1件もありません');
  const before = fs.readFileSync(dataPath, 'utf8');
  const r = mark(before, ids);
  if (r.missing.length) throw new Error('存在しない id があるため何も変更しません: ' + r.missing.join(','));
  console.log(`titleOrigin: "own" を付ける ${r.marked}件(すでに付いている ${r.already.length}件) | ${argv.includes('--apply') ? '書き換え' : '確認のみ(--apply で書き換え)'}`);
  if (!argv.includes('--apply') || r.marked === 0) return;
  verify(before, r.text, ids);
  const tmp = dataPath + '.tmp'; fs.writeFileSync(tmp, r.text); fs.renameSync(tmp, dataPath);
}
module.exports = { mark, verify, load };
if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (e) { console.error('エラー: ' + e.message + '(データは変更していません)'); process.exit(1); }
}
