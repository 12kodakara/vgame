<#
.SYNOPSIS
  公開リポジトリ(vgame)の検証済み commit を固定し、実行してよいスクリプトの sha256 を tools.lock.json に記録する(DISCOVER-187F-H)。
.DESCRIPTION
  -ToolsDir に公開リポジトリの checkout(固定したい commit の状態)を指定する。tools.manifest.txt に載るファイルの sha256 を計算して書き出す。
  このスクリプトは API を使わず、認証情報も扱わない。書き出した lock は、このリポジトリで差分を確認してから commit する。
.PARAMETER ToolsDir  公開リポジトリの作業ツリー(固定する commit が checkout 済み)
.PARAMETER Sha       固定する公開 commit(40桁の16進)
.PARAMETER Manifest  実行を許可するファイルの一覧(既定: ../tools.manifest.txt)
.PARAMETER OutFile   出力先(既定: ../tools.lock.json)
#>
param(
  [Parameter(Mandatory = $true)][string]$ToolsDir,
  [Parameter(Mandatory = $true)][string]$Sha,
  [string]$Manifest = "",
  [string]$OutFile = ""
)
$ErrorActionPreference = "Stop"
$utf8 = New-Object System.Text.UTF8Encoding($false)
if ($Sha -notmatch '^[0-9a-f]{40}$') { Write-Output "[中止] -Sha は40桁の16進です"; exit 1 }
if (-not $Manifest) { $Manifest = Join-Path (Split-Path -Parent $PSScriptRoot) "tools.manifest.txt" }
if (-not $OutFile) { $OutFile = Join-Path (Split-Path -Parent $PSScriptRoot) "tools.lock.json" }
$root = [IO.Path]::GetFullPath($ToolsDir).TrimEnd([char]92, [char]47)
$files = [ordered]@{}
foreach ($line in [IO.File]::ReadAllLines($Manifest, $utf8)) {
  $n = $line.Trim()
  if (-not $n -or $n.StartsWith("#")) { continue }
  if ($n -match '[\\/]|\.\.' -or $n.StartsWith(".")) { Write-Output "[中止] 一覧にはファイル名だけを書いてください(パス・..は不可): $n"; exit 1 }
  $p = Join-Path $root $n
  if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { Write-Output "[中止] ファイルがありません: $n"; exit 1 }
  # 改行コードの違い(CRLF/LF)で値が変わらないよう、LF に正規化したバイト列で計算する
  $text = [IO.File]::ReadAllText($p, $utf8).Replace("`r`n", "`n")
  $hasher = [Security.Cryptography.SHA256]::Create()
  $files[$n] = ([BitConverter]::ToString($hasher.ComputeHash($utf8.GetBytes($text))) -replace '-', '').ToLower()
}
if ($files.Count -eq 0) { Write-Output "[中止] 一覧が空です"; exit 1 }
$lock = [ordered]@{ status = "locked"; note = "検証済みの公開 commit とスクリプトの sha256。変更するときはこのリポジトリで差分を確認して commit する"; sha = $Sha; files = $files }
[IO.File]::WriteAllText($OutFile, ((ConvertTo-Json -InputObject $lock -Depth 4) -replace "`r`n", "`n") + "`n", $utf8)
Write-Output "固定しました: commit $($Sha.Substring(0, 12)) ・ファイル $($files.Count) 件"
