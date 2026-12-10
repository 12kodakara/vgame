# series-state

連続実況(専用再生リストなしの同一ゲーム実況)の **審査記録** を保存するブランチです(DISCOVER-188D)。
main・rss-state・playlist-state とは独立しています。自動では更新されません(手動実行のみ)。

- `series-decisions.json` 審査記録(グループごとの 承認/保留/却下/登録済み・理由・根拠・対象動画ID・審査日時・判定ルールのバージョン)
- `series-state-meta.json` この状態ブランチの形式情報

更新は `sync-series-state.ps1`(main にあります)だけで行います。force push はしません。APIキー・認証情報は保存しません。
