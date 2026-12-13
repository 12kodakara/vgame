<#
.SYNOPSIS
  新規ゲームのジャンル候補や未分類の作品を、要確認の記録(管理台帳 13F-2 の形式)にローカルで書き出す(QUALITY-13F-3B)。

.DESCRIPTION
  ・data-core.js(GAMES)は書き換えない。候補は記録するだけで、確定は人が行う。API・通信は使わない。
  ・出力先は Git の作業フォルダの外にする(台帳の正式な保存先は後の工程で決める。公開リポジトリに置かない)。
    -OutPath を省くと、環境変数 GENRE_LEDGER のフォルダの pending.json に書く(PC ごとの絶対パスをコードに持たない)。
  ・別名で指定したゲームは resolve-game-id.ps1 で一意に決まる場合だけ正式名で記録する。

.EXAMPLE
  .\record-genre-candidate.ps1 -Game "正式ゲーム名" -SuggestedGenre rpg -Confidence medium -Basis "ターン制の戦闘が中心" -OutPath C:\work\genre-review.json
.EXAMPLE
  # GAMES にある未分類の作品をまとめて記録する
  .\record-genre-candidate.ps1 -ListUnclassified -OutPath C:\work\genre-review.json
#>
param(
  [string]$Game,
  [string]$SuggestedGenre,
  [ValidateSet("high", "medium", "low")][string]$Confidence = "low",
  [string]$Basis,
  [string[]]$Source,
  [switch]$ListUnclassified,
  [string]$OutPath,
  [string]$CorePath
)
$ErrorActionPreference = "Stop"
if (-not $CorePath) { $CorePath = Join-Path $PSScriptRoot "data-core.js" }
. (Join-Path $PSScriptRoot "game-genre.ps1")

if (-not $OutPath) {
  if (-not $env:GENRE_LEDGER) { throw "-OutPath か環境変数 GENRE_LEDGER を指定してください。" }
  $OutPath = Join-Path $env:GENRE_LEDGER "pending.json"
}
$full = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutPath)
for ($d = Split-Path -Parent $full; $d; $d = Split-Path -Parent $d) {
  if (Test-Path -LiteralPath (Join-Path $d ".git")) { throw "出力先が Git の作業フォルダの中です(公開リポジトリに台帳を置かないため): $full" }
}
if (-not $ListUnclassified -and -not $Game) { throw "-Game か -ListUnclassified を指定してください。" }

$table = New-GameGenreTable $CorePath
$records = New-Object System.Collections.Generic.List[object]
if ($ListUnclassified) {
  foreach ($i in $table.Games.Values) { if ($i.status -cne "classified") { $records.Add((New-GenreReviewEntry $i)) } }
}
if ($Game) {
  $info = Get-GameGenreInfo $table $Game
  $alias = @()
  if ($info.status -ceq "unregistered") {
    $official = Resolve-OfficialGameName $Game $CorePath
    if ($official) { $alias = @($Game); $info = Get-GameGenreInfo $table $official }
  }
  if ($info.status -ceq "classified") { Write-Output "分類済みのゲームです(記録しません): $($info.game) = $($info.genre)"; if (-not $ListUnclassified) { exit 0 } }
  else {
    if ($SuggestedGenre) {
      if (-not $table.GenreIds.Contains($SuggestedGenre)) { throw "GENRES に無いジャンルIDです: $SuggestedGenre" }
      if (-not $Basis) { throw "ジャンル候補には根拠(-Basis)が必要です。" }
    }
    $e = New-GenreReviewEntry $info
    $e.suggestedGenre = $SuggestedGenre; $e.confidence = $(if ($SuggestedGenre) { $Confidence }); $e.basis = $Basis; $e.aliases = $alias; $e.sources = @($Source | Where-Object { $_ })
    $records.Add($e)
  }
}
$n = Update-GenreReviewFile $full $records.ToArray()
Write-Output "要確認の記録: $($records.Count) 件を反映しました(合計 $n 件)→ $full"
