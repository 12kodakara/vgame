# 引き継ぎ(現在) — ID・API由来データ・認証情報は書かない
更新: (作業を離れるたびに更新)
## 工程
- 現在: DISCOVER-187F-H(非公開収集リポジトリの構築・移行準備)
- 次: DISCOVER-187F-I(本番導入・最終判断)→ 187E(自動収集の再開)→ 188E → 189D
## 作業ブランチ / 担当PC
- 公開 vgame: `work/187f-e`(未 push)。担当PC: (記入)
## 承認済み
- 非公開リポジトリ vgame-collector の作成、APIキーの Secret 登録準備、手動承認方式、187F-E/F の commit
## 未承認
- 本番の自動収集の再開、実 API の使用、公開 main への反映、規約問い合わせの送信、rss crawl の停止・移行
## 残課題
- 公開 rss-state への新規蓄積の停止(承認待ち)、規約回答、30日削除の絶対保証不可、actionlint 未実施
## 状態
- workflow: collect-discovery・janitor・verify-setup は手動実行のみ(schedule なし)。公開側 playlist discovery は手動無効のまま。
- API 消費(累計の工程内): 0 unit
