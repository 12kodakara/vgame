/**
 * 生成データ(トップ・新着・ジャンル・詳細)に入っているべき再生リストのレコードを、fetch-age.js・common.js を使わずに計算する(テストの期待値用)。
 *   取得から28日以上の項目、データの更新日(updatedAt)の2日後までに28日へ達する項目は入れない。タイトルは「ゲーム名 実況」にする。
 *   o=動画数 / d=最近更新日・サムネイル / t=タイトル。取得日の記録が無い項目は、猶予(graceStart から21日。最終期限 2027-01-31)で判定する。
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const DAY = 86400000, HIDE_DAYS = 28, AHEAD_DAYS = 2, GRACE_DAYS = 21, UNKNOWN_LIMIT = Date.parse('2027-01-31T00:00:00Z');

/** fetched = { updatedAt, graceStart, graceUntil, items }。元の配列・レコードは変えない。 */
function publishable(playlists, fetched, now) {
  const upd = Date.parse(fetched.updatedAt), limit = Math.max(now, (isNaN(upd) ? now : Math.min(upd, now)) + AHEAD_DAYS * DAY);
  const graceEnd = Math.min(UNKNOWN_LIMIT, fetched.graceStart ? Date.parse(fetched.graceStart) + GRACE_DAYS * DAY : Infinity, fetched.graceUntil ? Date.parse(fetched.graceUntil) : Infinity);
  const hidden = (s) => { if (!s) return limit >= graceEnd; const t = Date.parse(s); return !(t <= now + DAY && t + HIDE_DAYS * DAY > limit); };
  return playlists.map((p) => {
    const s = fetched.items[p.id] || {}, q = Object.assign({}, p);
    if (hidden(s.o)) delete q.videoCount;
    if (hidden(s.d)) { delete q.updatedDate; delete q.thumbnailUrl; }
    if (p.titleOrigin !== 'own' && p.titleOrigin !== 'site' && hidden(s.t)) q.title = p.game + ' 実況';
    return q;
  });
}
function readFetchedRecord(root) {
  const c = {}; vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(root, 'data-fetched.js'), 'utf8') + '\nthis.F = FETCHED;', c);
  return JSON.parse(JSON.stringify(c.F));
}
module.exports = { publishable, readFetchedRecord };
