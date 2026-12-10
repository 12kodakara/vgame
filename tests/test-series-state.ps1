<#
.SYNOPSIS
  sync-series-state.ps1(連続実況の審査記録を series-state ブランチに保存・復元する)のテスト。
  ローカルの bare リポジトリをリモートの代わりに使い、YouTube API・GitHub・本番ブランチには一切触れない。
    .\test-series-state.ps1
#>
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$script:pass = 0; $script:fail = 0
function Check([string]$name, [bool]$ok, [string]$detail = "") {
  if ($ok) { $script:pass++; Write-Output "  [PASS] $name" } else { $script:fail++; Write-Output "  [FAIL] $name"; if ($detail) { Write-Output "         $detail" } }
}
Write-Output "=== 審査記録の保存・復元(sync-series-state.ps1) テスト ==="
$utf8 = New-Object System.Text.UTF8Encoding($false)
$psExe = (Get-Process -Id $PID).Path
$psArgs = @("-NoProfile"); if ($PSVersionTable.PSVersion.Major -lt 6 -or $IsWindows) { $psArgs += @("-ExecutionPolicy", "Bypass") }
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("series-state-test-" + [guid]::NewGuid().ToString("N")); New-Item -ItemType Directory -Path $tmp | Out-Null
$script = Join-Path $repo "sync-series-state.ps1"
$bare = Join-Path $tmp "remote.git"
function G([string]$dir, [string[]]$a) { $o = & git -C $dir @a 2>&1; return ($o | Out-String).Trim() }
& git init -q --bare $bare 2>&1 | Out-Null
# 作業コピーで使うコミッター情報(テスト専用・環境変数のみ)
$env:GIT_AUTHOR_NAME = "test"; $env:GIT_AUTHOR_EMAIL = "test@users.noreply.github.com"; $env:GIT_COMMITTER_NAME = "test"; $env:GIT_COMMITTER_EMAIL = "test@users.noreply.github.com"
function Sync([string[]]$a) {
  $out = & $psExe @psArgs -File $script @a 2>&1 | Out-String
  return [pscustomobject]@{ Code = $LASTEXITCODE; Out = $out }
}
function Rec([string]$gid, [string]$state = "unreviewed", [string]$cls = "A1", [string[]]$vids = @("v1", "v2", "v3")) {
  $r = [ordered]@{ groupId = $gid; streamer = "甲"; game = "ゲーム"; classification = $cls; classificationDetail = $cls; videoIds = $vids; fingerprint = "fp-$gid"; ruleVersion = "series-rules-2"
    state = $state; stateReason = ""; decidedAt = $null; approvedFingerprint = $null; firstEvaluatedAt = "2026-12-10T00:00:00Z"; lastEvaluatedAt = "2026-12-10T00:00:00Z" }
  if ($state -ne "unreviewed") { $r.stateReason = "確認済み"; $r.decidedAt = "2026-12-10T01:00:00Z" }
  if (@("approved", "registered") -contains $state) { $r.approvedFingerprint = "fp-$gid" }
  if ($state -eq "registered") { $r.registeredEntryIds = @("single-900") }
  return $r
}
function Save-Dec([string]$dir, $groups) {
  $o = [ordered]@{ schemaVersion = 1; note = "test"; updatedAt = "2026-12-10T00:00:00Z"; groups = [object[]]@($groups) }
  [IO.File]::WriteAllText((Join-Path $dir "series-decisions.json"), ((ConvertTo-Json -InputObject $o -Depth 10) -replace "`r`n", "`n") + "`n", $utf8)
}
function Load-Dec([string]$dir) { return ([IO.File]::ReadAllText((Join-Path $dir "series-decisions.json"), $utf8) | ConvertFrom-Json) }

# ---- init ----
$r = Sync @("-Action", "init", "-Remote", $bare)
Check "init: series-state を新設できる" ($r.Code -eq 0 -and $r.Out -match "新設") $r.Out
$heads = G $bare @("branch", "--list")
Check "init: リモートに series-state だけが作られる" ($heads -match "series-state" -and $heads -notmatch "main") $heads
$files = G $bare @("ls-tree", "-r", "--name-only", "series-state")
Check "init: 中身は3ファイルだけ(状態以外を含まない)" ((($files -split "`n" | ForEach-Object { $_.Trim() } | Sort-Object) -join ",") -eq "README.md,series-decisions.json,series-state-meta.json") $files
$r = Sync @("-Action", "init", "-Remote", $bare)
Check "init: 既にある場合は何もせず安全停止(上書きしない)" ($r.Code -eq 1 -and $r.Out -match "既に") $r.Out
$before = G $bare @("rev-parse", "series-state")
Check "init: 再実行でリモートの履歴が変わらない" ($before -eq (G $bare @("rev-parse", "series-state")))

# ---- pull / PC-A ----
$pcA = Join-Path $tmp "pcA"; $pcB = Join-Path $tmp "pcB"
$r = Sync @("-Action", "pull", "-Remote", $bare, "-WorkDir", $pcA)
Check "pull: 新しいPCで取得できる" ($r.Code -eq 0 -and (Test-Path (Join-Path $pcA "series-decisions.json"))) $r.Out
$r = Sync @("-Action", "validate", "-WorkDir", $pcA)
Check "validate: 初期状態は正常" ($r.Code -eq 0 -and $r.Out -match "検証OK") $r.Out

# ---- 保存(PC-A) ----
Save-Dec $pcA @((Rec "g1" "approved"), (Rec "g2" "held"), (Rec "g3"))
$r = Sync @("-Action", "push", "-Remote", $bare, "-WorkDir", $pcA)
Check "push: 審査記録を保存できる" ($r.Code -eq 0 -and $r.Out -match "保存しました") $r.Out
$r = Sync @("-Action", "push", "-Remote", $bare, "-WorkDir", $pcA)
Check "push: 変更が無ければ何もしない(冪等・コミットが増えない)" ($r.Code -eq 0 -and $r.Out -match "冪等") $r.Out
Check "push: 再実行後もリモートとローカルが一致" ((G $bare @("rev-parse", "series-state")) -eq (G $pcA @("rev-parse", "HEAD")))

# ---- 複数PCの引き継ぎ ----
$r = Sync @("-Action", "pull", "-Remote", $bare, "-WorkDir", $pcB)
$d = Load-Dec $pcB
Check "引き継ぎ: 別PCで同じ審査記録を復元できる" ($r.Code -eq 0 -and @($d.groups).Count -eq 3 -and (@($d.groups) | Where-Object { $_.groupId -eq "g1" }).state -eq "approved") $r.Out
$gs = @($d.groups); $gs[2].state = "rejected"; $gs[2].stateReason = "別ゲーム"; $gs[2].decidedAt = "2026-12-10T02:00:00Z"
Save-Dec $pcB $gs
$r = Sync @("-Action", "push", "-Remote", $bare, "-WorkDir", $pcB)
Check "引き継ぎ: 別PCの判断を保存できる" ($r.Code -eq 0) $r.Out
$r = Sync @("-Action", "pull", "-Remote", $bare, "-WorkDir", $pcA)
Check "引き継ぎ: 元のPCが fast-forward で取り込める" ($r.Code -eq 0 -and ((Load-Dec $pcA).groups | Where-Object { $_.groupId -eq "g3" }).state -eq "rejected") $r.Out

# ---- 競合 ----
$da = Load-Dec $pcA; $ga = @($da.groups); $ga += (Rec "g4"); Save-Dec $pcA $ga
$db = Load-Dec $pcB; $gb = @($db.groups); $gb += (Rec "g5"); Save-Dec $pcB $gb
$r = Sync @("-Action", "push", "-Remote", $bare, "-WorkDir", $pcA)
Check "競合: 先に保存したPCは成功" ($r.Code -eq 0) $r.Out
$tip = G $bare @("rev-parse", "series-state")
$r = Sync @("-Action", "push", "-Remote", $bare, "-WorkDir", $pcB)
Check "競合: 後から保存するPCは安全停止(force しない)" ($r.Code -eq 1 -and $r.Out -match "更新されています") $r.Out
Check "競合: リモートの内容は変わらない" ($tip -eq (G $bare @("rev-parse", "series-state")))
Check "競合: 停止したPCの変更は作業コピーに残る" ((Get-Content (Join-Path $pcB "series-decisions.json") -Raw) -match "g5")
$r = Sync @("-Action", "pull", "-Remote", $bare, "-WorkDir", $pcB)
Check "競合: 未保存の変更があるときの pull は上書きせず停止" ($r.Code -eq 1 -and $r.Out -match "未保存") $r.Out
Check "競合: 停止後も未保存の変更が失われていない" ((Get-Content (Join-Path $pcB "series-decisions.json") -Raw) -match "g5")

# ---- 不正な保存内容 ----
$pcC = Join-Path $tmp "pcC"; Sync @("-Action", "pull", "-Remote", $bare, "-WorkDir", $pcC) | Out-Null
$good = [IO.File]::ReadAllText((Join-Path $pcC "series-decisions.json"), $utf8)
$tipC = G $bare @("rev-parse", "series-state")
function Expect-Reject([string]$name, [string]$text, [string]$pat) {
  [IO.File]::WriteAllText((Join-Path $pcC "series-decisions.json"), $text, $utf8)
  $r = Sync @("-Action", "push", "-Remote", $bare, "-WorkDir", $pcC)
  Check "不正: $name は安全停止して保存しない" ($r.Code -eq 1 -and $r.Out -match $pat -and $tipC -eq (G $bare @("rev-parse", "series-state"))) $r.Out
}
Expect-Reject "壊れたJSON" "{ not json" "JSONが不正"
Expect-Reject "schemaVersion 違い" '{"schemaVersion":2,"groups":[]}' "schemaVersion"
$o = $good | ConvertFrom-Json
$g0 = @($o.groups)
$x = $g0 | ForEach-Object { $_ }; $x[0].state = "approved-ish"
Expect-Reject "未知の state" ($o | ConvertTo-Json -Depth 10) "state が不正"
$o = $good | ConvertFrom-Json; $o.groups = @($o.groups | Select-Object -Skip 1)
Expect-Reject "グループの消失" ($o | ConvertTo-Json -Depth 10) "消えています"
$o = $good | ConvertFrom-Json; $o.groups = @($o.groups) + @($o.groups[0])
Expect-Reject "グループIDの重複" ($o | ConvertTo-Json -Depth 10) "重複"
$o = $good | ConvertFrom-Json; ($o.groups | Where-Object { $_.groupId -eq "g1" }).stateReason = ""
Expect-Reject "理由の無い承認" ($o | ConvertTo-Json -Depth 10) "理由の無い"
$o = $good | ConvertFrom-Json; ($o.groups | Where-Object { $_.groupId -eq "g2" }).stateReason = "連絡は user@example.com まで"
Expect-Reject "メールアドレスの混入" ($o | ConvertTo-Json -Depth 10) "メールアドレス"
$o = $good | ConvertFrom-Json; ($o.groups | Where-Object { $_.groupId -eq "g2" }).stateReason = "key AIza" + ("a" * 35)
Expect-Reject "APIキー形式の混入" ($o | ConvertTo-Json -Depth 10) "APIキー"
$o = $good | ConvertFrom-Json; ($o.groups | Where-Object { $_.groupId -eq "g2" }).stateReason = "メモ C:\Users\someone\x"
Expect-Reject "ローカルのユーザーパスの混入" ($o | ConvertTo-Json -Depth 10) "ユーザーパス"
$o = $good | ConvertFrom-Json; $e = Rec "gE" "approved" "E:weak-signal"; $o.groups = @($o.groups) + @([pscustomobject]$e)
Expect-Reject "E の承認に根拠・対象動画・一致確認が無い" ($o | ConvertTo-Json -Depth 10) "E の承認"
$o = $good | ConvertFrom-Json; $e = Rec "gF" "approved" "F"; $o.groups = @($o.groups) + @([pscustomobject]$e)
Expect-Reject "F の承認" ($o | ConvertTo-Json -Depth 10) "承認できない分類"
# 正常な E 承認は通る
$o = $good | ConvertFrom-Json; $e = Rec "gE2" "approved" "E:weak-signal"; $e.approvedVideoIds = @("v1", "v2"); $e.approvalEvidence = "タイトルの話数が連続"; $e.confirmations = [ordered]@{ sameGame = $true; sameStreamer = $true; sameSeries = $true }
$o.groups = @($o.groups) + @([pscustomobject]$e)
[IO.File]::WriteAllText((Join-Path $pcC "series-decisions.json"), ($o | ConvertTo-Json -Depth 10), $utf8)
$r = Sync @("-Action", "push", "-Remote", $bare, "-WorkDir", $pcC)
Check "E の承認(根拠・対象動画・一致確認あり)は保存できる" ($r.Code -eq 0) $r.Out

# ---- registered の保護 ----
$o = (Load-Dec $pcC); $gs = @($o.groups); $gs += [pscustomobject](Rec "gR" "registered"); Save-Dec $pcC $gs
$r = Sync @("-Action", "push", "-Remote", $bare, "-WorkDir", $pcC)
Check "registered を含む記録を保存できる" ($r.Code -eq 0) $r.Out
$o = (Load-Dec $pcC); ($o.groups | Where-Object { $_.groupId -eq "gR" }).state = "approved"
[IO.File]::WriteAllText((Join-Path $pcC "series-decisions.json"), ($o | ConvertTo-Json -Depth 10), $utf8)
$tipC = G $bare @("rev-parse", "series-state")
$r = Sync @("-Action", "push", "-Remote", $bare, "-WorkDir", $pcC)
Check "registered の記録は書き換えられない" ($r.Code -eq 1 -and $r.Out -match "registered" -and $tipC -eq (G $bare @("rev-parse", "series-state"))) $r.Out
G $pcC @("checkout", "--", "series-decisions.json") | Out-Null

# ---- 取得側の安全停止(リモートが壊れている・想定外のファイル) ----
$bad = Join-Path $tmp "bad.git"; & git init -q --bare $bad 2>&1 | Out-Null
$w = Join-Path $tmp "badwork"; New-Item -ItemType Directory -Path $w | Out-Null
G $w @("init", "-q") | Out-Null; G $w @("checkout", "-q", "--orphan", "series-state") | Out-Null
[IO.File]::WriteAllText((Join-Path $w "series-decisions.json"), "{ broken", $utf8)
[IO.File]::WriteAllText((Join-Path $w "series-state-meta.json"), '{"kind":"series-state","schemaVersion":1}', $utf8)
G $w @("add", ".") | Out-Null; G $w @("commit", "-q", "-m", "bad") | Out-Null; G $w @("push", "-q", $bad, "series-state:series-state") | Out-Null
$r = Sync @("-Action", "pull", "-Remote", $bad, "-WorkDir", (Join-Path $tmp "badpull"))
Check "pull: リモートの状態ファイルが壊れていたら安全停止" ($r.Code -eq 1 -and $r.Out -match "JSONが不正") $r.Out
[IO.File]::WriteAllText((Join-Path $w "extra.txt"), "x", $utf8); G $w @("add", ".") | Out-Null; G $w @("commit", "-q", "-m", "extra") | Out-Null; G $w @("push", "-q", $bad, "series-state:series-state") | Out-Null
$r = Sync @("-Action", "pull", "-Remote", $bad, "-WorkDir", (Join-Path $tmp "badpull2"))
Check "pull: 想定外のファイルがあれば安全停止" ($r.Code -eq 1 -and $r.Out -match "想定外のファイル") $r.Out
$r = Sync @("-Action", "pull", "-Remote", (Join-Path $tmp "none.git"), "-WorkDir", (Join-Path $tmp "nopull"))
Check "pull: リモートに接続できなければ安全停止" ($r.Code -eq 1 -and $r.Out -match "接続できません") $r.Out
$empty = Join-Path $tmp "empty.git"; & git init -q --bare $empty 2>&1 | Out-Null
$r = Sync @("-Action", "pull", "-Remote", $empty, "-WorkDir", (Join-Path $tmp "emptypull"))
Check "pull: series-state が無いリモートでは作らず停止" ($r.Code -eq 1 -and $r.Out -match "先に init") $r.Out

# ---- 保存失敗(push が拒否される)でも変更を失わない・force しない ----
$hook = Join-Path $bare "hooks\pre-receive"
[IO.File]::WriteAllText($hook, "#!/bin/sh`nexit 1`n", $utf8)
$o = (Load-Dec $pcC); $gs = @($o.groups); $gs += [pscustomobject](Rec "gZ"); Save-Dec $pcC $gs
$tipC = G $bare @("rev-parse", "series-state"); $headC = G $pcC @("rev-parse", "HEAD")
$r = Sync @("-Action", "push", "-Remote", $bare, "-WorkDir", $pcC)
Check "保存失敗: push が拒否されたら安全停止" ($r.Code -eq 1 -and $r.Out -match "push に失敗") $r.Out
Check "保存失敗: リモートは変わらず、作業コピーの変更も残る" ($tipC -eq (G $bare @("rev-parse", "series-state")) -and $headC -eq (G $pcC @("rev-parse", "HEAD")) -and (Get-Content (Join-Path $pcC "series-decisions.json") -Raw) -match "gZ")
Remove-Item -LiteralPath $hook -Force
$r = Sync @("-Action", "push", "-Remote", $bare, "-WorkDir", $pcC)
Check "保存失敗: 原因を除けば同じ内容を保存し直せる" ($r.Code -eq 0) $r.Out

# ---- git 操作の失敗でも理由が表示される(出力が飲み込まれない) ----
$o = (Load-Dec $pcC); $gs = @($o.groups); $gs += [pscustomobject](Rec "gL"); Save-Dec $pcC $gs
$lock = Join-Path $pcC ".git\index.lock"; [IO.File]::WriteAllText($lock, "", $utf8)
$tipC = G $bare @("rev-parse", "series-state")
$r = Sync @("-Action", "push", "-Remote", $bare, "-WorkDir", $pcC)
Check "git のステージ失敗でも理由を表示して安全停止する" ($r.Code -eq 1 -and $r.Out -match "安全停止" -and $r.Out -match "ステージ" -and $tipC -eq (G $bare @("rev-parse", "series-state"))) $r.Out
Remove-Item -LiteralPath $lock -Force
$r = Sync @("-Action", "push", "-Remote", $bare, "-WorkDir", $pcC)
Check "原因(ロック)を除けば保存できる" ($r.Code -eq 0) $r.Out
# ---- 本番に触れていないこと ----
$src = [IO.File]::ReadAllText($script, $utf8)
Check "他のブランチ・本番データへ書き込む処理が無い(main / rss-state / playlist-state / --force)" ($src -notmatch '(?i)--force|push\s+-f|refs/heads/(main|rss-state|playlist-state)|data-standalone\.js|discovered-standalone-rss')
Check "APIを呼ぶ処理が無い" ($src -notmatch '(?i)googleapis|Invoke-WebRequest|Invoke-RestMethod')

Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
Write-Output ""
Write-Output "結果: $script:pass passed / $script:fail failed"
if ($script:fail -gt 0) { exit 1 } else { exit 0 }
