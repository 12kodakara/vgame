<#
.SYNOPSIS
  データ更新に関わる各スクリプトをまとめて実行する統合スクリプトです。

.DESCRIPTION
  以下の順番で実行します。
    1. 新規再生リスト取得   (discover-playlists.ps1)  … 確認用JSON出力のみ。data-playlists.js は変更しません。
    2. 件数再集計           (generate-counts.ps1)      … data-counts.js を再生成します。
    3. sitemap再生成        (generate-sitemap.ps1)     … sitemap.xml と robots.txt を更新します。
    4. データ検証           (validate-data.ps1)        … 最後に整合性をチェックして結果を表示します。

  1は「新しく追加すべき再生リストの下調べ」をJSONに書き出すだけで、
  data-playlists.js への反映は行いません(既存の実況をAIやレビューなしに
  自動で追加しないための安全策です)。実際に追加する場合は、出力されたJSONを
  確認したうえで手動でdata-playlists.jsに追記してください。
  1の前に、PCに残った調査データの保存期限を確認し、取得から28日以上のものを削除します
  (prune-local-reports.ps1 と同じ)。取得日時が不明なものが残っているときは1を実行しません。

  タイトル・サムネイル・更新日の取得は、毎日の自動更新(GitHub Actions)と
  refresh-playlist-meta.ps1 が取得日時つきで行います(再生リストを追記した直後は
  .\refresh-playlist-meta.ps1 -OnlyMissing)。このスクリプトでは行いません。

  各ステップは子プロセス(powershell.exe -File)として実行します。各スクリプトは
  エラー時に exit で終了しますが、そのまま `&` で呼び出すとこのスクリプト自身の
  セッションまで終了してしまうため、子プロセスに分離して終了コードだけを
  受け取るようにしています。あるステップが失敗しても他のステップの実行は
  継続し、最後に「どのステップが失敗したか」をまとめて表示します。

.PARAMETER ApiKey
  YouTube Data API v3 のAPIキー。省略時は環境変数 YOUTUBE_API_KEY を使用します。
  API通信が必要なステップ(1)で使う場合のみ必要です。このスクリプトは
  APIキーをファイルへ保存せず、ログにも出力しません(子プロセスへは環境変数
  経由で渡すため、コマンドライン引数には含まれません)。

.PARAMETER SkipDiscover
.PARAMETER SkipCounts
.PARAMETER SkipSitemap
.PARAMETER SkipValidate
  それぞれのステップをスキップします。

.EXAMPLE
  .\update-site.ps1
  APIキーが環境変数にあれば全ステップを実行します。無ければ1は自動スキップします。

.EXAMPLE
  .\update-site.ps1 -SkipDiscover
  API を使わず、件数再集計・sitemap再生成・データ検証だけを実行します。
#>
param(
  [string]$ApiKey = $env:YOUTUBE_API_KEY,
  [switch]$SkipDiscover,
  [switch]$SkipCounts,
  [switch]$SkipSitemap,
  [switch]$SkipValidate
)

$ErrorActionPreference = "Stop"
$scriptDir = $PSScriptRoot
. (Join-Path $scriptDir "local-retention.ps1")

# 子プロセスにだけAPIキーを渡す(このプロセス自身のコマンドライン引数には
# APIキーを含めない。子プロセスは各スクリプト側の `$env:YOUTUBE_API_KEY` 既定値で
# 自動的に読み取る)。
if ($ApiKey) { $env:YOUTUBE_API_KEY = $ApiKey }
$hasApiKey = [bool]$ApiKey

$results = New-Object System.Collections.Generic.List[object]

function Invoke-Step {
  param(
    [string]$Name,
    [string]$ScriptFile,
    [string[]]$ScriptArgs = @()
  )
  Write-Output ""
  Write-Output "===== $Name ====="
  $scriptPath = Join-Path $scriptDir $ScriptFile
  if (-not (Test-Path $scriptPath)) {
    Write-Warning "$ScriptFile が見つかりません。スキップします。"
    $results.Add([PSCustomObject]@{ Step = $Name; Status = "MISSING" })
    return
  }
  try {
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $scriptPath @ScriptArgs
    if ($LASTEXITCODE -ne 0) {
      throw "終了コード $LASTEXITCODE"
    }
    $results.Add([PSCustomObject]@{ Step = $Name; Status = "OK" })
  } catch {
    $results.Add([PSCustomObject]@{ Step = $Name; Status = "FAILED"; Detail = $_.Exception.Message })
    Write-Warning "[$Name] でエラーが発生しました: $($_.Exception.Message)"
  }
}

function Add-Skipped {
  param([string]$Name, [string]$Reason)
  Write-Output ""
  Write-Output "===== $Name ====="
  Write-Output "(スキップ: $Reason)"
  $results.Add([PSCustomObject]@{ Step = $Name; Status = "SKIP"; Detail = $Reason })
}

# ---- 1. 新規再生リスト取得(確認用JSON出力のみ) ----
if ($SkipDiscover) {
  Add-Skipped "1. 新規再生リスト取得" "-SkipDiscover"
} elseif (-not $hasApiKey) {
  Add-Skipped "1. 新規再生リスト取得" "APIキー未指定のため実行不可"
} elseif (-not (Invoke-RetentionGate $scriptDir)) {
  Write-Warning "[1. 新規再生リスト取得] 保存期限の確認で止めました(API は使っていません)。"
  $results.Add([PSCustomObject]@{ Step = "1. 新規再生リスト取得"; Status = "FAILED"; Detail = "保存期限の確認が必要" })
} else {
  # 取得を始めた日時を記録する(出力ファイルの更新日時は使わない)。失敗したときは記録しない = 古い出力は元の記録のまま
  $discoverStartedAt = [datetime]::UtcNow
  Invoke-Step "1. 新規再生リスト取得" "discover-playlists.ps1"
  if ($results[$results.Count - 1].Status -eq "OK") { Write-RetentionRecord "" (Join-Path $scriptDir "discovered-playlists.json") @($discoverStartedAt) }
}

# ---- 2. 件数再集計 ----
if ($SkipCounts) {
  Add-Skipped "2. 件数再集計" "-SkipCounts"
} else {
  Invoke-Step "2. 件数再集計" "generate-counts.ps1"
}

# ---- 3. sitemap再生成 ----
if ($SkipSitemap) {
  Add-Skipped "3. sitemap再生成" "-SkipSitemap"
} else {
  Invoke-Step "3. sitemap再生成" "generate-sitemap.ps1"
}

# ---- 4. データ検証 ----
if ($SkipValidate) {
  Add-Skipped "4. データ検証" "-SkipValidate"
} else {
  Invoke-Step "4. データ検証" "validate-data.ps1"
}

# ---- 実行結果まとめ ----
Write-Output ""
Write-Output "===== 実行結果まとめ ====="
foreach ($r in $results) {
  $detail = if ($r.Detail) { " - $($r.Detail)" } else { "" }
  Write-Output ("{0,-20} {1}{2}" -f $r.Step, $r.Status, $detail)
}

$failed = @($results | Where-Object { $_.Status -eq "FAILED" })
if ($failed.Count -gt 0) {
  Write-Output ""
  Write-Warning "失敗したステップがあります:"
  foreach ($f in $failed) { Write-Warning ("  [$($f.Step)] $($f.Detail)") }
  exit 1
}

Write-Output ""
Write-Output "すべてのステップが完了しました(SKIPを除く)。"
exit 0
