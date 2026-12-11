<#
.SYNOPSIS
  公開リポジトリから取得したスクリプトが、tools.lock.json に記録された検証済みの内容と一致するか確認する(DISCOVER-187F-H)。
  一致しない・lock が未固定・commit が違うときは終了コード1(APIキーを使うステップの前に実行する)。
.PARAMETER ToolsDir  公開リポジトリの checkout
.PARAMETER Sha       実行しようとしている公開 commit(40桁の16進)
.PARAMETER LockFile  既定: ../tools.lock.json
#>
param(
  [Parameter(Mandatory = $true)][string]$ToolsDir,
  [Parameter(Mandatory = $true)][string]$Sha,
  [string]$LockFile = ""
)
$ErrorActionPreference = "Stop"
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Fail([string]$m) { Write-Output "[拒否] $m"; exit 1 }
if (-not $LockFile) { $LockFile = Join-Path (Split-Path -Parent $PSScriptRoot) "tools.lock.json" }
if ($Sha -notmatch '^[0-9a-f]{40}$') { Fail "tools_sha は40桁の16進で指定してください" }
if (-not (Test-Path -LiteralPath $LockFile)) { Fail "tools.lock.json がありません" }
try { $lock = [IO.File]::ReadAllText($LockFile, $utf8).TrimStart([char]0xFEFF) | ConvertFrom-Json } catch { Fail "tools.lock.json を読めません" }
if ($lock.status -ne "locked") { Fail "tools.lock.json が未固定(status=$($lock.status))です。検証済みの commit を固定してから実行してください" }
if ([string]$lock.sha -ne $Sha) { Fail "実行しようとしている commit($($Sha.Substring(0, 12)))が、固定された commit($(([string]$lock.sha).Substring(0, [Math]::Min(12, ([string]$lock.sha).Length))))と違います" }
$root = [IO.Path]::GetFullPath($ToolsDir).TrimEnd([char]92, [char]47)
$bad = 0; $n = 0
foreach ($p in $lock.files.PSObject.Properties) {
  $name = [string]$p.Name
  if ($name -match '[\\/]|\.\.' -or $name.StartsWith(".")) { Fail "lock のファイル名が不正です" }
  $path = Join-Path $root $name
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { Write-Output "[不一致] ファイルがありません: $name"; $bad++; continue }
  $text = [IO.File]::ReadAllText($path, $utf8).Replace("`r`n", "`n")
  $hasher = [Security.Cryptography.SHA256]::Create()
  $h = ([BitConverter]::ToString($hasher.ComputeHash($utf8.GetBytes($text))) -replace '-', '').ToLower()
  if ($h -ne [string]$p.Value) { Write-Output "[不一致] 内容が検証済みと違います: $name"; $bad++ }
  $n++
}
if ($n -eq 0) { Fail "lock にファイルがありません" }
if ($bad -gt 0) { Fail "検証済みでないスクリプトがあるため実行しません($bad 件)" }
Write-Output "検証済み: commit $($Sha.Substring(0, 12)) ・スクリプト $n 件が lock と一致"
exit 0
