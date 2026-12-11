# vgame-collector(非公開)
公開サイト「ぶいゲー」(12kodakara/vgame)の収集・候補管理・審査・保存期限管理を行う非公開リポジトリ。
- コードとテストは公開 `vgame` で管理し、ここは公開 main の**検証済み commit**(`tools.lock.json`)を read-only で取得して実行する。
- 初期状態では定期実行しない(手動実行のみ)。APIキーは GitHub Secrets(`YOUTUBE_API_KEY`)だけで管理し、ファイル・ログ・資料に書かない。
- API 由来のデータ・ID・判定根拠は Git に置かない(Actions の cache/Artifacts に取得日時つきで置き、期限を超えたら使わず削除する)。
- このリポジトリのブランチ: `main`(ワークフロー・docs・handoff)/ `playlist-state`(巡回位置だけ)。

## ワークフロー(すべて workflow_dispatch のみ)
| 名前 | 内容 |
|---|---|
| verify setup | 初期設定の確認(非公開か・Secret の有無・lock の状態・schedule の有無)。API 不使用 |
| collect discovery | 再生リスト収集(要 tools_sha。承認後に実行) |
| janitor | 古い API データのキャッシュ削除 |
作業の再開: Claude Code で `/resume`。手順書は `docs/`。
