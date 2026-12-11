# DISCOVER・QUALITY 並行開発手順書
| 項目 | 手順 |
|---|---|
| 役割分担 | QUALITY=公開 `vgame`(サイト・UI)。DISCOVER=コードは公開 `vgame`(`work/<工程>` ブランチ)・実行/データは非公開 `vgame-collector` |
| ブランチ | `quality/*`(QUALITY)/ `work/discover-*`(DISCOVER)/ 工程ごとに1ブランチ。main へは承認済みの完成品だけ |
| worktree | 工程ごとに `git worktree add ../vgame-<task> -b <branch> origin/main`(相対)。メインの作業ツリーは他工程の WIP を置かない。他の worktree は読み取りのみで触らない |
| 複数PC | 1つの工程は同時に1台で作業(handoff の `owner-pc` に記録)。WIP は作業ブランチを push して持ち替える |
| 触ってよいファイル | DISCOVER: `watch-*.ps1`・`plan-*.ps1`・`prune-*.ps1`・`backfill-*.ps1`・`tests/test-*(収集系)`・収集 workflow。QUALITY: サイト HTML/JS/CSS・`data-*.js`(表示)・`generate-*.js`。共有: `data-*.js`・`validate-data.ps1`・`check-site.ps1`・`tests/`・`.github/workflows/`・`CLAUDE.md` |
| 共有ファイルの変更 | 事前に handoff の `shared-touch` に「ファイル・理由・担当」を書き、相手の工程に影響する場合はユーザーに確認 |
| commit・push 前 | `git status`(自分の工程の変更だけか)・`git diff --stat`・テスト・禁止ファイル(discover-53-handoff.json・189系の未コミット)が含まれないことを確認し、**明示承認を得る**。`git add .`/`-A` 禁止 |
| 他工程の変更を巻き込まない | 追跡ファイルを個別指定で add。無関係な未追跡ファイルは触らない |
| 本番反映時の競合 | 作業ブランチに最新 origin/main を**マージ**(rebase・force push しない)。競合は人が解消。reset --hard はバックアップブランチ作成後・承認後のみ |
| ロールバック | 反映前に作業ブランチと main にタグ(例 `pre-<工程>`)。問題があれば該当コミットを `git revert`(履歴を書き換えない)。Pages は revert で再配信 |
| 現状の注意(2026-12-12) | `origin/main` は QUALITY が 7fe1216 へ進んだ。`work/187f-e` は 1コミット遅れ(マージで取り込む)。メインのローカル main は ahead 2/behind 7 のまま(同期は未承認) |
