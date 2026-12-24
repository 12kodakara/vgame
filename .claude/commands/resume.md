---
description: 作業を再開する(Git状態・作業ブランチ・進捗・承認事項・残課題を確認する。読み取りのみ)
---
どのPCでも同じ手順で作業を再開します。**読み取りだけ**を行い、変更・commit・push・reset・clean・stash は承認なしに実行しません。PC ごとにフォルダの名前・配置が違うので、リポジトリは**フォルダの名前ではなく origin の URL で見分けます**。

1. 場所の確認(読み取りのみ。PowerShell 5.1 でも動く): 次を実行し、結果をそのまま使います。

   ```powershell
   try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
   $top = git rev-parse --show-toplevel 2>$null
   if (-not $top) { "種類: リポジトリの外(停止。開いたフォルダを報告する)"; return }
   $isRepo = { param($u, $n) [string]$u -match "[/:]12kodakara/$n(\.git)?/?$" }
   $origin = [string](git remote get-url origin 2>$null)
   $kind = if (& $isRepo $origin 'vgame-collector') { 'DISCOVER' } elseif (& $isRepo $origin 'vgame') { '公開側' } else { '対象外' }
   $branch = [string](git branch --show-current)
   $work = switch ($kind) { '公開側' { $branch -match '^(quality|work)/.' } 'DISCOVER' { $branch -match '^discover-' } default { $false } }
   $mainTop = Split-Path -Parent (Resolve-Path -LiteralPath (git rev-parse --git-common-dir)).Path
   $sib = @(Get-ChildItem -LiteralPath (Split-Path -Parent $mainTop) -Directory -Force | ForEach-Object {
       if (Test-Path -LiteralPath (Join-Path $_.FullName '.git')) { [pscustomobject]@{ Name = $_.Name; Origin = [string](git -C $_.FullName remote get-url origin 2>$null); Branch = [string](git -C $_.FullName branch --show-current 2>$null) } }
       elseif (Test-Path -LiteralPath (Join-Path $_.FullName 'tools/verify/work-dir.js')) { [pscustomobject]@{ Name = $_.Name; Origin = '(引継フォルダ)'; Branch = '' } } })
   $hand = @($sib | Where-Object { $_.Origin -eq '(引継フォルダ)' } | ForEach-Object { $_.Name })
   $col = @($sib | Where-Object { & $isRepo $_.Origin 'vgame-collector' } | ForEach-Object { "$($_.Name)[$($_.Branch)]" })
   "種類: $kind / ブランチ: $(if ($branch) { $branch } else { '(なし)' }) / 作業ブランチ: $(if ($work) { 'はい' } else { 'いいえ' })"
   "引継フォルダ: $($hand.Count)件 $($hand -join ', ')"
   "collector の候補: $($col.Count)件 $($col -join ', ')"
   ```

   - 種類が「リポジトリの外」「対象外」のとき、またはエラーが出たときは、ここで止めて報告します(推測で別のフォルダを使わない)。
   - 続けて `git fetch`、`git status -sb`、`git worktree list`、`git log --oneline -5`、`git log --oneline HEAD..origin/main` を実行します。
2. 次の場合は**停止して報告**します(自動で解消しない):
   - 未コミットの変更がある / 追跡ファイルに競合がある / 他の worktree に未コミットの変更がある(他工程の作業中。触らない)。
   - 「作業ブランチ: いいえ」(`main` のときも同じ)。作業ブランチは、公開側なら `quality/*`・`work/*`、DISCOVER なら `discover-*`。`git worktree list` にある作業ブランチを候補として示しますが、勝手に選ばず、切り替えもしません。
3. 引き継ぎの確認:
   - 公開側: 「collector の候補」が**1件だけ**なら、その `handoff/current.md`。0件なら、無いことだけ報告します。2件以上なら、候補とブランチを示して、どれを読むか確かめます(勝手に選ばない)。
   - DISCOVER: このリポジトリの `handoff/current.md`。
   - 引継フォルダ(`tools/verify/work-dir.js` を含むフォルダ)が1件なら、その名前を資料と work-dir check の場所として報告します。0件・2件以上なら、そのことを報告し、勝手に選びません。
4. 次を日本語で要約します: 現在の工程と作業ブランチ / 完了済み・作業中・次の工程 / 承認済み・未承認の事項 / 残課題 / 最新のテスト結果と API 消費量 / workflow の状態(Actions 画面で確認が必要なものは「要確認」と書く) / 禁止事項(下記)。
5. 続きの提案をして、ユーザーの指示を待ちます(次の工程を勝手に始めません)。

守ること:
- APIキー・トークンを表示・保存・要求しません。実 API は承認なしに使いません。
- `git add .` / `-A`、force push、無断の `reset --hard`、`git clean`、Git 履歴の書き換えはしません。他の工程・他の worktree の変更を削除・復元・移動しません。
- 手元に API 由来の期限付きデータ(ID・タイトル・判定根拠)がある場合、公開側では、取得から28日以上たったものと取得日時が分からないものを使わず、残しません。ここでは削除せず、対象を報告して削除の承認を求めます。期限は、ファイルの更新日時ではなく、データに記録された取得日時で判断します。DISCOVER では、そのリポジトリの CLAUDE.md の期限に従います。
- Node.js が無いPC(会社PCなど)では、Node.js が必要なテスト・work-dir check を手元で実行せず、「未実施」と報告します。workflow の手動実行は、その回の承認があるときだけです。
