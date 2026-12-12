<#
.SYNOPSIS
  非公開収集リポジトリのひな形(collector-template/)と、公開側の再開コマンド・手動CIの検査(DISCOVER-187F-H)。Node.js 不要・API 不使用。
  ひな形は「初期状態で定期実行しない・Secret を使うのは1ステップだけ・検証済みの commit 以外は実行しない」ことを検査する。
#>
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$script:pass = 0; $script:fail = 0
function Check([string]$name, [bool]$ok, [string]$detail = "") { if ($ok) { $script:pass++; Write-Output "  [PASS] $name" } else { $script:fail++; Write-Output "  [FAIL] $name"; if ($detail) { Write-Output "         $detail" } } }
Write-Output "=== 収集リポジトリのひな形(collector-template) テスト ==="
$utf8 = New-Object System.Text.UTF8Encoding($false)
$psExe = (Get-Process -Id $PID).Path
$psArgs = @("-NoProfile"); if ($PSVersionTable.PSVersion.Major -lt 6 -or $IsWindows) { $psArgs += @("-ExecutionPolicy", "Bypass") }
$tpl = Join-Path $repo "collector-template"
function Read-Text([string]$p) { return ([IO.File]::ReadAllText($p, $utf8).TrimStart([char]0xFEFF) -replace "`r`n", "`n") }
$wfDir = Join-Path $tpl ".github/workflows"
$wfs = @(Get-ChildItem -LiteralPath $wfDir -Filter *.yml)
Check "ワークフロー(collect-discovery・janitor・verify-setup・verify-mechanics)がある" ($wfs.Count -eq 4 -and @($wfs.Name | Where-Object { $_ -in @("collect-discovery.yml", "janitor.yml", "verify-setup.yml", "verify-mechanics.yml") }).Count -eq 4)
$active = @(); $dangerous = @(); $badPerm = @(); $unpinned = @()
foreach ($w in $wfs) {
  $t = Read-Text $w.FullName
  $lines = $t -split "`n"
  if (@($lines | Where-Object { $_ -match '^\s*schedule:' }).Count -gt 0) { $active += $w.Name }                 # コメントアウトされていない schedule
  if ($t -match 'pull_request_target|workflow_run|^\s*push:|^\s*pull_request:') { $dangerous += $w.Name }
  $perm = [regex]::Match($t, '(?ms)^permissions:\n(.*?)^\S').Groups[1].Value
  foreach ($l in ($perm -split "`n" | Where-Object { $_.Trim() })) { if ($l -notmatch '^\s+(contents: (read|write)|actions: write)\b') { $badPerm += "$($w.Name): $($l.Trim())" } }
  foreach ($u in [regex]::Matches($t, '(?m)^\s*uses:\s*(\S+)')) { if ($u.Groups[1].Value -notmatch '@(v\d+|[0-9a-f]{40})$') { $unpinned += $u.Groups[1].Value } }
}
Check "初期状態で定期実行(schedule)が有効なワークフローがない(コメントの例だけ)" ($active.Count -eq 0) ($active -join ",")
Check "トリガは workflow_dispatch のみ(push・pull_request・pull_request_target・workflow_run なし)" ($dangerous.Count -eq 0 -and @($wfs | Where-Object { (Read-Text $_.FullName) -match '(?m)^on:\n  workflow_dispatch:' }).Count -eq 4)
Check "権限は contents(read/write)と actions: write だけ・使う Action はメジャーバージョンまたは完全な commit SHA で固定" ($badPerm.Count -eq 0 -and $unpinned.Count -eq 0) (($badPerm + $unpinned) -join " | ")
$cd = Read-Text (Join-Path $wfDir "collect-discovery.yml")
$steps = @(); $cur = $null
foreach ($l in ($cd -split "`n")) { if ($l -match '^      - name:\s*(.+)$') { $cur = [ordered]@{ name = $Matches[1].Trim(); text = "" }; $steps += $cur } elseif ($cur) { $cur.text += $l + "`n" } }
$secretSteps = @($steps | Where-Object { $_.text -match 'secrets\.' } | ForEach-Object { $_.name })
Check "Secret を参照するのは2ステップだけ(有無の確認と、API を使う Discover playlists)・他のステップには渡さない" ($secretSteps.Count -eq 2 -and $secretSteps -contains "Check inputs and state branch" -and $secretSteps -contains "Discover playlists") ($secretSteps -join ",")
$disc = $steps | Where-Object { $_.name -eq "Discover playlists" }
Check "APIキーの値(secrets.YOUTUBE_API_KEY)は Discover playlists の env にだけ渡し、echo・出力しない" ($disc.text -match 'YOUTUBE_API_KEY:\s*\$\{\{ secrets\.YOUTUBE_API_KEY \}\}' -and $cd -notmatch '(?i)echo[^\n]*\$\{?YOUTUBE_API_KEY' -and ($cd -split "`n" | Where-Object { $_ -match 'secrets\.YOUTUBE_API_KEY' -and $_ -notmatch '!= ''''' -and $_ -notmatch 'YOUTUBE_API_KEY:' }).Count -eq 0)
$names = @($steps | ForEach-Object { $_.name })
$iVerify = [Array]::IndexOf($names, "Verify pinned code (before using the API key)"); $iDisc = [Array]::IndexOf($names, "Discover playlists"); $iPin = [Array]::IndexOf($names, "Checkout public code (vgame, pinned commit)")
Check "公開コードの取得(固定 commit)→検証→ APIキーを使うステップ、の順になっている" ($iPin -ge 0 -and $iVerify -gt $iPin -and $iDisc -gt $iVerify)
$ver = $steps | Where-Object { $_.name -like "Verify pinned code*" }
Check "検証: 公開 main の履歴にある commit だけ・lock の sha と sha256 が一致するものだけを許可(不一致は throw)" ($ver.text -match 'merge-base --is-ancestor' -and $ver.text -match 'verify-tools-lock\.ps1' -and ([regex]::Matches($ver.text, 'throw')).Count -ge 2)
Check "tools_sha は40桁の16進だけを受け付け、公開コードは tools_sha で checkout する(main の最新を実行しない)" ($cd -match '\[0-9a-f\]\{40\}' -and $cd -match 'ref: \$\{\{ env\.TOOLS_SHA \}\}' -and $cd -match 'repository: 12kodakara/vgame')
$chk = @([regex]::Matches($cd, '(?ms)uses: actions/checkout@\S+(?: # v[\d.]+)?\n        with:\n(.*?)(?=\n      - name:|\n      # )') | ForEach-Object { $_.Groups[1].Value })
Check "checkout は persist-credentials: false(状態ブランチの push 用の1つを除く)" (@($chk | Where-Object { $_ -notmatch 'persist-credentials: false' }).Count -eq 1 -and @($chk | Where-Object { $_ -notmatch 'persist-credentials: false' })[0] -match 'ref: playlist-state')
Check "-MaxStoreAgeDays 21・Artifacts は7日・Git に保存するのは playlist-crawl-state.json だけ・force push しない" ($cd -match '"-MaxStoreAgeDays", "21"' -and @([regex]::Matches($cd, 'retention-days: (\d+)') | Where-Object { $_.Groups[1].Value -ne "7" }).Count -eq 0 -and $cd -match 'git add -- playlist-crawl-state\.json' -and $cd -notmatch 'push[^\n]*(--force|-f\b)')
Check "削除失敗は警告(continue-on-error)・古いキャッシュの削除に prune スクリプトを使う" ($cd -match 'continue-on-error: true' -and $cd -match 'prune-discovery-cache\.ps1')
$jn = Read-Text (Join-Path $wfDir "janitor.yml"); $vs = Read-Text (Join-Path $wfDir "verify-setup.yml")
Check "janitor は Secret を使わず、検証済みコードだけを実行し、作成7日超を削除する" ($jn -notmatch 'secrets\.' -and $jn -match 'verify-tools-lock\.ps1' -and $jn -match '-OlderThanDays 7 -Delete')
Check "verify-setup は API を使わず、Secret の有無だけを表示する(値を出さない)・非公開でなければ失敗する" ($vs -match "secrets\.YOUTUBE_API_KEY != ''" -and $vs -notmatch 'googleapis' -and $vs -match 'private' -and $vs -match 'exit 1')
# ---- lock スクリプトの動作 ----
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("collector-test-" + [guid]::NewGuid().ToString("N")); New-Item -ItemType Directory -Path $tmp | Out-Null
try {
  $tools = Join-Path $tmp "tools"; New-Item -ItemType Directory -Path $tools | Out-Null
  $man = Join-Path $tmp "manifest.txt"; $lockF = Join-Path $tmp "lock.json"
  [IO.File]::WriteAllText($man, "# test`nwatch.ps1`nprune.ps1`n", $utf8)
  [IO.File]::WriteAllText((Join-Path $tools "watch.ps1"), "write-output 'a'`r`nwrite-output 'b'`r`n", $utf8)
  [IO.File]::WriteAllText((Join-Path $tools "prune.ps1"), "write-output 'p'`n", $utf8)
  $SHA = "0123456789abcdef0123456789abcdef01234567"
  function Run-Ps([string]$script, [string[]]$a) { $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"; $o = & $psExe @psArgs -File (Join-Path $tpl "scripts/$script") @a 2>&1 | Out-String; $c = $LASTEXITCODE; $ErrorActionPreference = $old; return [PSCustomObject]@{ Code = $c; Out = $o } }
  $r = Run-Ps "New-ToolsLock.ps1" @("-ToolsDir", $tools, "-Sha", $SHA, "-Manifest", $man, "-OutFile", $lockF)
  Check "lock を作れる(commit と各ファイルの sha256 を記録)" ($r.Code -eq 0 -and (Read-Text $lockF) -match '"status":\s+"locked"' -and (Read-Text $lockF) -match $SHA)
  $r = Run-Ps "verify-tools-lock.ps1" @("-ToolsDir", $tools, "-Sha", $SHA, "-LockFile", $lockF)
  Check "固定どおりの commit・内容なら検証に合格する" ($r.Code -eq 0 -and $r.Out -match "検証済み")
  [IO.File]::WriteAllText((Join-Path $tools "watch.ps1"), "write-output 'a'`nwrite-output 'b'`n", $utf8)   # 改行コードだけ違う(CRLF→LF)
  $r = Run-Ps "verify-tools-lock.ps1" @("-ToolsDir", $tools, "-Sha", $SHA, "-LockFile", $lockF)
  Check "改行コードだけの違い(CRLF/LF)では不一致にしない" ($r.Code -eq 0)
  [IO.File]::WriteAllText((Join-Path $tools "watch.ps1"), "write-output 'a'`nwrite-output 'EVIL'`n", $utf8)
  $r = Run-Ps "verify-tools-lock.ps1" @("-ToolsDir", $tools, "-Sha", $SHA, "-LockFile", $lockF)
  Check "スクリプトの内容が1文字でも違えば拒否する(終了コード1)" ($r.Code -eq 1 -and $r.Out -match "不一致" -and $r.Out -match "watch.ps1")
  [IO.File]::WriteAllText((Join-Path $tools "watch.ps1"), "write-output 'a'`nwrite-output 'b'`n", $utf8)
  $r = Run-Ps "verify-tools-lock.ps1" @("-ToolsDir", $tools, "-Sha", "ffffffffffffffffffffffffffffffffffffffff", "-LockFile", $lockF)
  Check "固定された commit と違う commit は拒否する" ($r.Code -eq 1 -and $r.Out -match "違います")
  Remove-Item -LiteralPath (Join-Path $tools "prune.ps1") -Force
  $r = Run-Ps "verify-tools-lock.ps1" @("-ToolsDir", $tools, "-Sha", $SHA, "-LockFile", $lockF)
  Check "lock にあるファイルが無ければ拒否する" ($r.Code -eq 1 -and $r.Out -match "ありません")
  $r = Run-Ps "verify-tools-lock.ps1" @("-ToolsDir", $tools, "-Sha", "abc", "-LockFile", $lockF)
  Check "commit が40桁の16進でなければ拒否する" ($r.Code -eq 1)
  $r = Run-Ps "verify-tools-lock.ps1" @("-ToolsDir", $tools, "-Sha", $SHA, "-LockFile", (Join-Path $tpl "tools.lock.json"))
  Check "未固定(unlocked)のままのひな形の lock では、どの commit も拒否する(fail-closed)" ($r.Code -eq 1 -and $r.Out -match "未固定")
  [IO.File]::WriteAllText($man, "../evil.ps1`n", $utf8)
  $r = Run-Ps "New-ToolsLock.ps1" @("-ToolsDir", $tools, "-Sha", $SHA, "-Manifest", $man, "-OutFile", (Join-Path $tmp "x.json"))
  Check "一覧にパス(..・/)を書くと lock を作らない(ディレクトリ外のファイルを許可しない)" ($r.Code -eq 1 -and -not (Test-Path -LiteralPath (Join-Path $tmp "x.json")))
}
finally { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
# ---- ひな形の整合: manifest のファイルが公開側にあり、lock の状態が正しい ----
$mf = @((Read-Text (Join-Path $tpl "tools.manifest.txt")) -split "`n" | Where-Object { $_.Trim() -and -not $_.StartsWith("#") })
Check "tools.manifest.txt のファイルはすべて公開側に実在し、パスを含まない" (@($mf | Where-Object { -not (Test-Path -LiteralPath (Join-Path $repo $_)) -or $_ -match '[\\/]' }).Count -eq 0 -and $mf.Count -ge 5 -and $mf -contains "watch-playlists.ps1" -and $mf -contains "prune-discovery-cache.ps1")
$lockJ = (Read-Text (Join-Path $tpl "tools.lock.json")) | ConvertFrom-Json
if ($lockJ.status -eq "locked") {
  $hasher = [Security.Cryptography.SHA256]::Create(); $stale = @()
  foreach ($f in $mf) { $h = ([BitConverter]::ToString($hasher.ComputeHash($utf8.GetBytes((Read-Text (Join-Path $repo $f))))) -replace '-', '').ToLower(); if ([string]$lockJ.files.$f -ne $h) { $stale += $f } }
  Check "固定済みの lock が、公開側の現在のスクリプトと一致している(コードを変えたら lock も更新する)" ($stale.Count -eq 0) ($stale -join ",")
} else { Check "ひな形の lock は未固定(unlocked・sha 空)。公開 main への反映後に検証済み commit を固定する" ($lockJ.status -eq "unlocked" -and -not $lockJ.sha) }
# ---- 資料・コマンドの検査(絶対パス・ユーザー名・認証情報・IDを含まない)----
$docs = @(Get-ChildItem -LiteralPath $tpl -Recurse -File | Where-Object { $_.FullName -notmatch '[\\/]scripts[\\/]' })
$docs += @(Get-Item -LiteralPath (Join-Path $repo ".claude/commands/resume.md"), (Join-Path $repo ".github/workflows/ci-dispatch.yml"))
$txt = ($docs | ForEach-Object { Read-Text $_.FullName }) -join "`n"
Check "ひな形・再開コマンド・CI に PC 固有の絶対パス(ドライブ名・Users\\ユーザー名)がない" ($txt -notmatch '[A-Za-z]:\\' -and $txt -notmatch '/c/Users|/home/[a-z]|tomi0')
Check "APIキー・トークン・ID(PL…/UC…/動画ID)に見える文字列を含まない" ($txt -notmatch 'AIza[0-9A-Za-z_-]{20,}' -and $txt -notmatch 'ghp_[0-9A-Za-z]{20,}|github_pat_' -and $txt -cnotmatch '(?<![A-Za-z0-9_-])(PL|UC|UU)[A-Za-z0-9_-]{20,}')
$rs = Read-Text (Join-Path $repo ".claude/commands/resume.md"); $rsc = Read-Text (Join-Path $tpl ".claude/commands/resume.md")
Check "再開コマンド: 読み取りだけ・未コミット/競合/他worktreeの作業で停止・handoff を読む・禁止事項(force push・reset・clean)を明記" ($rs -match '読み取りだけ' -and $rs -match '停止して報告' -and $rs -match 'handoff/current\.md' -and $rs -match 'force push' -and $rs -match 'reset --hard' -and $rs -match 'git clean' -and $rs -notmatch '(?m)^\s*(git (reset|clean|push|stash)|rm )')
Check "公開側と非公開側の再開コマンドが同じ内容" ($rs -eq $rsc)
$ci = Read-Text (Join-Path $repo ".github/workflows/ci-dispatch.yml")
Check "手動CI: workflow_dispatch のみ・contents: read・Secret なし(会社PCから Node.js なしで実行できる)" ($ci -match '(?m)^on:\n  workflow_dispatch:' -and $ci -notmatch '(?m)^\s*schedule:|^\s*push:|^\s*pull_request' -and $ci -match 'contents: read' -and $ci -notmatch 'secrets\.')
$hand = Read-Text (Join-Path $tpl "handoff/current.md")
Check "handoff に ID・認証情報を含まず、API 由来データを置かない旨が書かれている" ($hand -cnotmatch '(PL|UC)[A-Za-z0-9_-]{20,}' -and (Read-Text (Join-Path $tpl "handoff/README.md")) -match 'ID・API由来データ・認証情報')
Check ".gitignore が期限付きデータ(.local-data)と認証情報ファイルを除外する" ((Read-Text (Join-Path $tpl ".gitignore")) -match '\.local-data/' -and (Read-Text (Join-Path $tpl ".gitignore")) -match '\.env')
Write-Output ""
Write-Output "結果: PASS $($script:pass) / FAIL $($script:fail)"
if ($script:fail -gt 0) { exit 1 }
