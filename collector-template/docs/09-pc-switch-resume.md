# PC切り替え・作業再開手順書(案)
## 再開(どのPCでも同じ)
1. VS Code を起動 → リポジトリを開く → Claude Code を起動。
2. 再開コマンド(各リポジトリの `.claude/commands/resume.md` として用意する案)を実行。Claude Code が次を行う:
   a. `git fetch`・`git status`・`git worktree list`(読み取りのみ)。
   b. `handoff/current.md`(非公開 collector)と、公開側の作業ブランチを確認。
   c. 未コミット変更・競合・他 worktree の作業があれば**自動で上書きせず停止して報告**(reset/clean/stash はしない)。
   d. 前回の工程・次の工程・承認済み/未承認を要約。
   e. 前回の作業ブランチ(`work/<工程>`)を fetch して続きを提案。
3. 承認が必要な操作(commit/push/workflow 操作)は毎回ユーザーに確認。
## 終了時(PC を離れる前)
1. Claude Code が「未コミット変更の一覧」と「WIP コミット+作業ブランチへの push」を提案(**承認後のみ実行**。main へは反映しない)。
2. `handoff/current.md` を更新(工程・ブランチ・次の一手・残課題。ID・API由来データ・認証情報は書かない)。
3. 別PCで fetch すれば続きから再開できる。PC切り替えのために未完成の変更を main に入れない。
## 失敗時の対応
- 別PCに未push の変更が残っている: そのPCで push する(または放置して WIP を再作成)。上書きしない。
- 競合: マージ(履歴を書き換えない)。force push 禁止。
- 認証が切れた: ブラウザ認証をやり直す(トークン保存なし)。
