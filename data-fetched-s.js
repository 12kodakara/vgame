/**
 * 単発・専用再生リストなし実況(data-standalone.js)の動画について、YouTube API で取得に成功した日の公開記録(DISCOVER-187F-T-1)。
 * API の値(タイトル・公開日)は含まない(動画ID と UTC の日付だけ)。refresh-standalone-meta.js が、取得に成功した日だけを記録する。
 * 記録の無い動画は「取得日時不明」で、現在日時で補完しない。不明な動画の表示猶予は graceStart(最初の記録の日)から21日までで、
 * 設定では延ばせない(fetch-age.js の UNKNOWN_HARD_LIMIT が最終の上限)。
 */
const FETCHED_S = {
  version: 1,
  updatedAt: "",
  graceStart: "",
  graceUntil: "",
  items: {},
};
