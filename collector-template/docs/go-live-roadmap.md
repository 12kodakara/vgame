# 定期収集の開始までの残工程(DISCOVER-187F-K 時点)— ID・API由来データ・認証情報は書かない

## 実機検証の結果(#3 commit 313dd4d 成功・49秒 / SHA 固定後の #4 commit e8ff7f5 成功・46秒・Node 20 警告なし)
検証済み: 固定 commit 417dfdd96229 の取得と sha256 照合 / 実データ cache なしの確認 / cache の保存・復元 / 古い mock cache の削除と新しい cache の保持 / janitor の7日ルール(新しい cache を削除しない)/ Artifact の保存期間 7.0日 / 出力に ID 形式の文字列なし / 後始末。
未検証(実機で未確認): 実データ cache の自動削除の実際のタイミング(GitHub 側の eviction)/ 21日の更新・25日の優先・28日の警告・29日の削除(単体テストのみ)/ janitor の schedule 実行(手動のみ)/ 削除失敗時の警告(単体テストのみ)/ Secret のログ伏せ字(API を使う実行でしか確認できない)/ 公開データ取得後の実収集。

## Actions の固定
- 非公開側: checkout v5.1.0・cache v5.1.0・upload-artifact v7.0.2 を完全な commit SHA で固定(いずれも Node 24)。Node 20 の警告の原因は cache@v4 の 2 件。
- 更新するときは、公式リポジトリのリリースで新しい版の action.yml(using: node24)と SHA を確認してから変える。
- 公開 vgame 側(playlist-discovery 等)は cache@v4 が残っている。公開 main への反映は別途承認が必要。
- 公開 collector-template は非公開側より古い。次に公開 main へ反映するときに非公開側から同期する(同期元は非公開側)。

## 定期収集の開始までの残工程(承認が必要なもの)
1. 公開 vgame の cache@v4 を v5 に更新(公開 main への push の承認)
2. 公開 `rss crawl` の停止の可否(承認。再開は Enable で可能。既存の rss-state の履歴は消さない)
3. 規約問い合わせ 17 項目の送信可否(未送信。回答を待つ項目: ID・証拠の長期保存可否、保存期限の解釈)
4. 実 API を使う最初の試験(上限 unit・日時を決めて承認。dry_run でも実 API を使う)
5. schedule の有効化(承認)
6. 公開側 playlist discovery の扱い(無効のまま維持 → 非公開側へ移行後に廃止するか判断)
