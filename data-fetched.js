/**
 * YouTube API 由来の項目の「取得日時」の公開記録(DISCOVER-187F-T)。API の値そのものは含まない(サイト内 id と日付だけ)。
 * playlist metadata refresh が、取得に成功した日だけを記録する(export-fetch-record.js)。失敗・試行では更新しない。
 * 記録の無い再生リストは「取得日時不明」として扱い、現在日時で補完しない(件数は export-fetch-record.js が報告する)。
 *
 *   items["<サイト内の再生リストid>"] = { o: "YYYY-MM-DD"(概要の取得=動画数。7日単位に切り下げ), d: "YYYY-MM-DD"(明細の取得=最近更新日・サムネイル) }
 *   日付は UTC の日付(実際の取得より古い側へ丸める=安全側)。
 *   graceUntil: 取得日時が不明な項目を表示し続けてよい期限(UTC の日付。空なら従来どおり表示。過ぎたら非表示)。運営者が判断して設定する。
 */
const FETCHED = {
  version: 1,
  updatedAt: "",
  graceUntil: "",
  items: {},
};
