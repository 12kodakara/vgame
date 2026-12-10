<#
.SYNOPSIS
  連続実況の審査記録(series-decisions.json)を、独立した series-state ブランチに保存・復元する(DISCOVER-188D)。

.DESCRIPTION
  main・rss-state・playlist-state とは独立した孤立ブランチ(series-state)だけを読み書きする。実況の登録データ・rss-state・playlist-state には触れない。API は使わない。
  ブランチの中身は3ファイルだけ: README.md / series-state-meta.json / series-decisions.json(plan-series-registrations.ps1 の審査記録)。

  -Action:
    init      series-state ブランチを新設する(リモートに既にあれば何もせず停止)。空の審査記録で初期化する
    pull      リモートの series-state を -WorkDir に取得する(既にあれば fast-forward のみ)。取得後に検証する
    validate  -WorkDir の審査記録を検証する(JSON・形式・承認条件・秘密情報/メールアドレスの混入)
    push      -WorkDir の審査記録を検証し、リモートが取得時から動いていないことを確認して通常の push をする(force しない)
    status    -WorkDir の取得元・変更の有無を表示する

  安全停止する条件: 不正なJSON・不正な状態・グループの消失/重複・registered の書き換え・承認条件の欠落・秘密情報らしい文字列・
  リモートの更新(取得後に他のPCが push した)・push の拒否。いずれも何も変更せず終了コード1で止まる。
  複数PCでの利用: 作業の前に pull、作業の後に push。別PCが先に push していたら push は止まるので、pull し直して判断をやり直す。
#>
param(
  [Parameter(Mandatory = $true)][ValidateSet("init", "pull", "validate", "push", "status")][string]$Action,
  [string]$Remote = "",
  [string]$WorkDir = "",
  [string]$Branch = "series-state",
  [string]$Message = ""
)

$ErrorActionPreference = "Stop"
$utf8 = New-Object Text.UTF8Encoding($false)
$DecFile = "series-decisions.json"; $MetaFile = "series-state-meta.json"; $ReadmeFile = "README.md"
$AllowedFiles = @($DecFile, $MetaFile, $ReadmeFile)
$ValidStates = @("unreviewed", "approved", "held", "rejected", "registered")

function Stop-Sync([string]$msg) { Write-Host "[安全停止] $msg"; exit 1 }   # Write-Host: 関数の戻り値に飲み込まれて消えないようにする

function Invoke-Git([string]$dir, [string[]]$gitArgs) {
  $psi = New-Object Diagnostics.ProcessStartInfo
  $psi.FileName = "git"; $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
  $psi.StandardOutputEncoding = $utf8; $psi.StandardErrorEncoding = $utf8
  if ($dir) { $psi.WorkingDirectory = $dir }
  $psi.EnvironmentVariables["GIT_TERMINAL_PROMPT"] = "0"
  $psi.Arguments = (($gitArgs | ForEach-Object { if ($_ -match '[\s"]') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ } }) -join " ")
  $p = [Diagnostics.Process]::Start($psi)
  $so = $p.StandardOutput.ReadToEndAsync(); $se = $p.StandardError.ReadToEndAsync()
  $p.WaitForExit()
  return [pscustomobject]@{ Code = $p.ExitCode; Out = ($so.Result).TrimEnd(); Err = ($se.Result).TrimEnd() }
}
function Invoke-GitOk([string]$dir, [string[]]$gitArgs, [string]$what) {
  $r = Invoke-Git $dir $gitArgs
  if ($r.Code -ne 0) { Stop-Sync "$what に失敗しました(git $($gitArgs[0]) / 終了コード $($r.Code)): $($r.Err)" }
  return $r.Out
}

function Get-Int($v) { $n = 0; if ($null -ne $v -and [int]::TryParse([string]$v, [ref]$n)) { return $n } return 0 }
function Get-Str($v) { if ($null -eq $v) { return "" } return [string]$v }

# ---- 公開リポジトリに置いてよい内容かの確認(秘密情報・メールアドレス) ----
function Test-NoSecrets([string]$text, [string]$label) {
  $pats = @(
    @{ n = "Google APIキー形式"; r = 'AIza[0-9A-Za-z_\-]{30,}' },
    @{ n = "GitHubトークン形式"; r = '(ghp|gho|ghu|ghs|ghr)_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,}' },
    @{ n = "秘密鍵"; r = '-----BEGIN [A-Z ]*PRIVATE KEY-----' },
    @{ n = "メールアドレス"; r = '[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}' },
    @{ n = "認証ヘッダ/キー名"; r = '(?i)(api[_\-]?key\s*[\"'']?\s*[:=]|authorization\s*:|bearer\s+[A-Za-z0-9._\-]{20,})' },
    @{ n = "ローカルのユーザーパス"; r = '(?i)[A-Z]:\\{1,2}Users\\{1,2}[^\\"\s]+' }
  )
  foreach ($p in $pats) { if ([regex]::IsMatch($text, $p.r)) { Stop-Sync "$label に公開できない可能性のある内容($($p.n))が含まれています。保存しません" } }
}

# ---- 審査記録の検証 ----
function ConvertTo-Obj([string]$text, [string]$label) {
  try { return ($text | ConvertFrom-Json) } catch { Stop-Sync "$label のJSONが不正です: $($_.Exception.Message)" }
}
function Test-Decisions([string]$text, [string]$label) {
  if ($text.Length -gt 20MB) { Stop-Sync "$label が大きすぎます" }
  $o = ConvertTo-Obj $text $label
  if ($null -eq $o -or (Get-Int $o.schemaVersion) -ne 1) { Stop-Sync "$label の schemaVersion が 1 ではありません" }
  if ($null -eq $o.groups -and $text -notmatch '"groups"\s*:\s*\[\s*\]') { Stop-Sync "$label に groups がありません" }
  $seen = @{}
  foreach ($r in @($o.groups)) {
    $gid = Get-Str $r.groupId
    if (-not $gid) { Stop-Sync "$label に groupId の無い記録があります" }
    if ($seen.ContainsKey($gid)) { Stop-Sync "$label のグループIDが重複しています: $gid" }
    $seen[$gid] = $true
    $st = Get-Str $r.state
    if ($ValidStates -notcontains $st) { Stop-Sync "$label の state が不正です: $gid / '$st'" }
    if (-not (Get-Str $r.fingerprint)) { Stop-Sync "$label に fingerprint の無い記録があります: $gid" }
    if (-not (Get-Str $r.ruleVersion)) { Stop-Sync "$label に ruleVersion の無い記録があります: $gid" }
    if ($null -eq $r.videoIds -or @($r.videoIds).Count -lt 1) { Stop-Sync "$label に対象動画IDの無い記録があります: $gid" }
    if (@("approved", "held", "rejected", "registered") -contains $st) {
      if (-not (Get-Str $r.stateReason).Trim()) { Stop-Sync "$label に理由の無い判断があります: $gid ($st)" }
      if (-not (Get-Str $r.decidedAt)) { Stop-Sync "$label に審査日時の無い判断があります: $gid ($st)" }
    }
    if (@("approved", "registered") -contains $st) {
      if (-not (Get-Str $r.approvedFingerprint)) { Stop-Sync "$label に承認時の fingerprint の無い承認があります: $gid" }
      if ((Get-Str $r.classificationDetail) -like "E:*") {
        $ap = @($r.approvedVideoIds)
        if ($ap.Count -lt 2) { Stop-Sync "$label の E の承認に対象動画ID(2本以上)がありません: $gid" }
        if (-not (Get-Str $r.approvalEvidence).Trim()) { Stop-Sync "$label の E の承認に根拠がありません: $gid" }
        if (-not ($r.confirmations -and $r.confirmations.sameGame -eq $true -and $r.confirmations.sameStreamer -eq $true -and $r.confirmations.sameSeries -eq $true)) { Stop-Sync "$label の E の承認にゲーム/配信者/シリーズの一致確認がありません: $gid" }
        foreach ($v in $ap) { if (@($r.videoIds) -notcontains $v) { Stop-Sync "$label の E の承認対象がグループの動画に含まれていません: $gid / $v" } }
      }
      if ($st -eq "approved" -and (Get-Str $r.classificationDetail) -match '^(E:low-match|F|C1)') { Stop-Sync "$label に承認できない分類の承認があります: $gid ($($r.classificationDetail))" }
    }
    if ($st -eq "registered" -and @($r.registeredEntryIds).Count -lt 1) { Stop-Sync "$label の registered に登録済み id がありません: $gid" }
  }
  Test-NoSecrets $text $label
  return $o
}

# 取得時の記録(old)から、保存しようとする記録(new)への変化が安全かを確認する(消失・registered の書き換えを防ぐ)
function Test-Transition($old, $new) {
  $nm = @{}; foreach ($r in @($new.groups)) { $nm[(Get-Str $r.groupId)] = $r }
  foreach ($o in @($old.groups)) {
    $gid = Get-Str $o.groupId
    if (-not $nm.ContainsKey($gid)) { Stop-Sync "審査記録からグループが消えています(削除は許可しません): $gid" }
    $n = $nm[$gid]
    if ((Get-Str $o.state) -eq "registered") {
      if ((Get-Str $n.state) -ne "registered" -or ((@($o.registeredEntryIds) | Sort-Object) -join ",") -ne ((@($n.registeredEntryIds) | Sort-Object) -join ",")) { Stop-Sync "registered の記録は書き換えられません: $gid" }
    }
    if ((Get-Str $o.firstEvaluatedAt) -and (Get-Str $o.firstEvaluatedAt) -ne (Get-Str $n.firstEvaluatedAt)) { Stop-Sync "初回評価日時が書き換わっています: $gid" }
  }
}

function Get-RemoteUrl() {
  if ($Remote) { return $Remote }
  $here = $PSScriptRoot
  $u = Invoke-Git $here @("remote", "get-url", "origin")
  if ($u.Code -ne 0 -or -not $u.Out) { Stop-Sync "リモートを特定できません(-Remote を指定してください)" }
  return $u.Out
}
function Assert-WorkDir() {
  if (-not $WorkDir) { Stop-Sync "-WorkDir が必要です" }
  if (-not (Test-Path -LiteralPath (Join-Path $WorkDir ".git"))) { Stop-Sync "-WorkDir は series-state の作業コピーではありません(先に pull してください): $WorkDir" }
  $b = Invoke-GitOk $WorkDir @("rev-parse", "--abbrev-ref", "HEAD") "ブランチの確認"
  if ($b -ne $Branch) { Stop-Sync "作業コピーのブランチが $Branch ではありません($b)" }
}
function Assert-TreeFiles([string]$dir, [string]$rev, [string]$label) {
  $names = @((Invoke-GitOk $dir @("ls-tree", "-r", "--name-only", $rev) "$label のファイル一覧") -split "`n" | Where-Object { $_ })
  foreach ($n in $names) { if ($AllowedFiles -notcontains $n) { Stop-Sync "$label に想定外のファイルがあります: $n" } }
  foreach ($need in @($DecFile, $MetaFile)) { if ($names -notcontains $need) { Stop-Sync "$label に $need がありません" } }
}
function Read-Meta([string]$text, [string]$label) {
  $m = ConvertTo-Obj $text $label
  if ($m.kind -ne "series-state" -or (Get-Int $m.schemaVersion) -ne 1) { Stop-Sync "$label がこのブランチの形式ではありません" }
  return $m
}
function Write-Atomic([string]$path, [string]$text) {
  $tmp = $path + ".tmp" + [Guid]::NewGuid().ToString("N").Substring(0, 6)
  try { [IO.File]::WriteAllText($tmp, $text, $utf8); Move-Item -LiteralPath $tmp -Destination $path -Force }
  catch { if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }; Stop-Sync "ファイルを保存できません: $path ($($_.Exception.Message))" }
}

$ReadmeText = @"
# series-state

連続実況(専用再生リストなしの同一ゲーム実況)の **審査記録** を保存するブランチです(DISCOVER-188D)。
main・rss-state・playlist-state とは独立しています。自動では更新されません(手動実行のみ)。

- ``series-decisions.json`` 審査記録(グループごとの 承認/保留/却下/登録済み・理由・根拠・対象動画ID・審査日時・判定ルールのバージョン)
- ``series-state-meta.json`` この状態ブランチの形式情報

更新は ``sync-series-state.ps1``(main にあります)だけで行います。force push はしません。APIキー・認証情報は保存しません。
"@

# コミッター情報: 環境変数が無ければ、このスクリプトのあるリポジトリの git 設定を使う(取得専用クローンには設定が無いため)。
# 公開リポジトリに残るので noreply 形式以外のメールアドレスは使わず停止する。
if (-not $env:GIT_AUTHOR_EMAIL -and ($Action -in @("init", "push"))) {
  $gn = Invoke-Git $PSScriptRoot @("config", "user.name"); $ge = Invoke-Git $PSScriptRoot @("config", "user.email")
  if ($gn.Code -ne 0 -or $ge.Code -ne 0 -or -not $gn.Out -or -not $ge.Out) { Stop-Sync "コミッター情報(git の user.name / user.email)を特定できません" }
  if ($ge.Out -notmatch '@users\.noreply\.github\.com$') { Stop-Sync "git の user.email が noreply 形式ではありません。公開ブランチに個人のメールアドレスを残さないため停止します(環境変数 GIT_AUTHOR_EMAIL 等で指定してください)" }
  $env:GIT_AUTHOR_NAME = $gn.Out; $env:GIT_COMMITTER_NAME = $gn.Out; $env:GIT_AUTHOR_EMAIL = $ge.Out; $env:GIT_COMMITTER_EMAIL = $ge.Out
}
$now = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")

switch ($Action) {
  "init" {
    $url = Get-RemoteUrl
    $ls = Invoke-Git "" @("ls-remote", "--heads", $url, $Branch)
    if ($ls.Code -ne 0) { Stop-Sync "リモートに接続できません: $($ls.Err)" }
    if ($ls.Out) { Stop-Sync "リモートに $Branch が既にあります。init は何もしません(pull を使ってください)" }
    $tmp = Join-Path ([IO.Path]::GetTempPath()) ("series-init-" + [Guid]::NewGuid().ToString("N").Substring(0, 8))
    New-Item -ItemType Directory -Path $tmp | Out-Null
    try {
      Invoke-GitOk $tmp @("init", "-q") "初期化" | Out-Null
      Invoke-GitOk $tmp @("checkout", "-q", "--orphan", $Branch) "ブランチ作成" | Out-Null
      $dec = [ordered]@{ schemaVersion = 1; note = "連続実況の審査記録(DISCOVER-188B/188D)。rss-state の候補 status とは別管理。"; updatedAt = $now; groups = @() }
      $decText = ((ConvertTo-Json -InputObject $dec -Depth 8) -replace "`r`n", "`n") + "`n"
      $meta = [ordered]@{ kind = "series-state"; schemaVersion = 1; createdAt = $now; files = $AllowedFiles }
      $metaText = ((ConvertTo-Json -InputObject $meta -Depth 4) -replace "`r`n", "`n") + "`n"
      Test-Decisions $decText "初期の審査記録" | Out-Null
      [IO.File]::WriteAllText((Join-Path $tmp $DecFile), $decText, $utf8)
      [IO.File]::WriteAllText((Join-Path $tmp $MetaFile), $metaText, $utf8)
      [IO.File]::WriteAllText((Join-Path $tmp $ReadmeFile), (($ReadmeText -replace "`r`n", "`n") + "`n"), $utf8)
      Invoke-GitOk $tmp @("add", "--", $DecFile, $MetaFile, $ReadmeFile) "ステージ" | Out-Null
      $msg = if ($Message) { $Message } else { "series-state: initial empty state" }
      Invoke-GitOk $tmp @("commit", "-q", "-m", $msg) "コミット" | Out-Null
      $pr = Invoke-Git $tmp @("push", $url, "${Branch}:refs/heads/$Branch")
      if ($pr.Code -ne 0) { Stop-Sync "push に失敗しました(force はしません): $($pr.Err)" }
      Write-Output "series-state を新設しました: $(Invoke-GitOk $tmp @('rev-parse', '--short', 'HEAD') 'rev-parse')"
    } finally { if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue } }
    exit 0
  }
  "pull" {
    $url = Get-RemoteUrl
    if (-not $WorkDir) { Stop-Sync "-WorkDir が必要です" }
    if (-not (Test-Path -LiteralPath $WorkDir)) {
      $ls = Invoke-Git "" @("ls-remote", "--heads", $url, $Branch)
      if ($ls.Code -ne 0) { Stop-Sync "リモートに接続できません: $($ls.Err)" }
      if (-not $ls.Out) { Stop-Sync "リモートに $Branch がありません(先に init が必要です)" }
      $cl = Invoke-Git "" @("clone", "-q", "--single-branch", "--branch", $Branch, $url, $WorkDir)
      if ($cl.Code -ne 0) { Stop-Sync "取得に失敗しました: $($cl.Err)" }
    } else {
      Assert-WorkDir
      $dirty = Invoke-GitOk $WorkDir @("status", "--porcelain") "作業コピーの状態確認"
      if ($dirty) { Stop-Sync "作業コピーに未保存の変更があります。push するか、変更内容を確認してから取り直してください(自動では上書きしません)" }
      Invoke-GitOk $WorkDir @("fetch", "-q", $url, $Branch) "fetch" | Out-Null
      $mg = Invoke-Git $WorkDir @("merge", "--ff-only", "-q", "FETCH_HEAD")
      if ($mg.Code -ne 0) { Stop-Sync "fast-forward できません(作業コピーとリモートが分岐しています): $($mg.Err)" }
    }
    Assert-TreeFiles $WorkDir "HEAD" "取得した状態ブランチ"
    Read-Meta ([IO.File]::ReadAllText((Join-Path $WorkDir $MetaFile), $utf8)) "series-state-meta.json" | Out-Null
    $o = Test-Decisions ([IO.File]::ReadAllText((Join-Path $WorkDir $DecFile), $utf8)) "取得した審査記録"
    Write-Output "取得しました: $(Invoke-GitOk $WorkDir @('rev-parse', '--short', 'HEAD') 'rev-parse') / グループ $(@($o.groups).Count) 件 → $(Join-Path $WorkDir $DecFile)"
    exit 0
  }
  "validate" {
    Assert-WorkDir
    Assert-TreeFiles $WorkDir "HEAD" "作業コピーのコミット"
    Read-Meta ([IO.File]::ReadAllText((Join-Path $WorkDir $MetaFile), $utf8)) "series-state-meta.json" | Out-Null
    $o = Test-Decisions ([IO.File]::ReadAllText((Join-Path $WorkDir $DecFile), $utf8)) "審査記録"
    Write-Output "検証OK: グループ $(@($o.groups).Count) 件"
    exit 0
  }
  "status" {
    Assert-WorkDir
    $ch = Invoke-GitOk $WorkDir @("status", "--porcelain") "状態確認"
    Write-Output "ブランチ $Branch @ $(Invoke-GitOk $WorkDir @('rev-parse', '--short', 'HEAD') 'rev-parse') / 変更: $(if ($ch) { 'あり' } else { 'なし' })"
    exit 0
  }
  "push" {
    $url = Get-RemoteUrl
    Assert-WorkDir
    $others = @((Invoke-GitOk $WorkDir @("status", "--porcelain") "状態確認") -split "`n" | Where-Object { $_ -and ($_ -notmatch ([regex]::Escape($DecFile) + '$')) })
    if ($others.Count -gt 0) { Stop-Sync "$DecFile 以外のファイルが変更されています: $($others -join ' | ')" }
    $newText = [IO.File]::ReadAllText((Join-Path $WorkDir $DecFile), $utf8)
    $new = Test-Decisions $newText "保存する審査記録"
    $oldText = Invoke-GitOk $WorkDir @("show", "HEAD:$DecFile") "取得時の審査記録の読み出し"
    $old = Test-Decisions $oldText "取得時の審査記録"
    Test-Transition $old $new
    # リモートが取得時から動いていないこと
    $head = Invoke-GitOk $WorkDir @("rev-parse", "HEAD") "rev-parse"
    $ls = Invoke-Git "" @("ls-remote", "--heads", $url, $Branch)
    if ($ls.Code -ne 0) { Stop-Sync "リモートに接続できません: $($ls.Err)" }
    $remoteHead = if ($ls.Out) { ($ls.Out -split "\s+")[0] } else { "" }
    if (-not $remoteHead) { Stop-Sync "リモートに $Branch がありません" }
    if ($remoteHead -ne $head) { Stop-Sync "リモートの $Branch が取得時から更新されています(別のPCが先に保存しました)。push しません。変更内容を控えたうえで、作業コピーを取り直して判断をやり直してください" }
    $changed = Invoke-GitOk $WorkDir @("status", "--porcelain", "--", $DecFile) "変更確認"
    if (-not $changed) { Write-Output "変更がないため push しません(冪等)"; exit 0 }
    Invoke-GitOk $WorkDir @("add", "--", $DecFile) "ステージ" | Out-Null
    $cnt = @{}; foreach ($r in @($new.groups)) { $k = Get-Str $r.state; $cnt[$k] = 1 + (Get-Int $cnt[$k]) }
    $summary = (($ValidStates | ForEach-Object { "$_=$(Get-Int $cnt[$_])" }) -join " ")
    $msg = if ($Message) { $Message } else { "series-state: update decisions ($summary)" }
    Invoke-GitOk $WorkDir @("commit", "-q", "-m", $msg) "コミット" | Out-Null
    $pr = Invoke-Git $WorkDir @("push", $url, "${Branch}:refs/heads/$Branch")
    if ($pr.Code -ne 0) {
      # 保存できなかったコミットは取り消し、作業ファイルは残す(変更を失わない)
      Invoke-Git $WorkDir @("reset", "-q", "--soft", $head) | Out-Null
      Stop-Sync "push に失敗しました(force はしません。変更は作業コピーに残っています): $($pr.Err)"
    }
    Write-Output "保存しました: $(Invoke-GitOk $WorkDir @('rev-parse', '--short', 'HEAD') 'rev-parse') ($summary)"
    exit 0
  }
}
