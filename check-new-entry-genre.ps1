<#
.SYNOPSIS
  新しく追加した実況データ(PLAYLISTS / STANDALONE_PLAYS)の genre が、GAMES(正規情報源)と合っているかを確かめる(QUALITY-13F-4)。
  読み取り専用。API・通信は使わない。

.DESCRIPTION
  validate-data.ps1 は実況側の genre と GAMES の不一致を検査しない(旧データのため)。手作業の登録・管理画面の貼り付け用コード・
  backfill の候補からの登録で、分類済みの作品に "other" などが入っても通るので、追加した分だけをここで照合する。
    分類済み   → genre が GAMES と同じ
    未分類     → genre キーが無い
    不正・未登録 → NG
  単発実況から再生リストへの移行(同じ VTuber × ゲーム × genre の実況が消えて追加される)は、元の genre の引き継ぎを認める。
  既存の実況データは対象にしない(id が比較元に無いものだけを見る)。

.PARAMETER DataDir   確認するデータのフォルダ(既定はこのスクリプトのフォルダ)
.PARAMETER BaseRef   比較元の Git の版(既定 HEAD = 未コミットの追加分を確認)
.PARAMETER BaseDir   比較元を Git ではなくフォルダで指定する場合

.EXAMPLE
  .\check-new-entry-genre.ps1                       # commit 前
.EXAMPLE
  .\check-new-entry-genre.ps1 -BaseRef origin/main  # commit 後・push 前
#>
param(
  [string]$DataDir,
  [string]$BaseRef = "HEAD",
  [string]$BaseDir
)
$ErrorActionPreference = "Stop"
if (-not $DataDir) { $DataDir = $PSScriptRoot }
. (Join-Path $PSScriptRoot "game-genre.ps1")
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Get-BaseText([string]$file) {
  if ($BaseDir) { return [IO.File]::ReadAllText((Join-Path $BaseDir $file), $utf8) }
  $old = [Console]::OutputEncoding
  try {
    [Console]::OutputEncoding = $utf8
    $lines = & git -C $DataDir show "${BaseRef}:$file"
    if ($LASTEXITCODE -ne 0) { throw "比較元を読めません: ${BaseRef}:$file" }
    return ($lines -join "`n")
  } finally { [Console]::OutputEncoding = $old }
}
# 配列の直下のオブジェクトを取り出す(文字列・コメント内の括弧は数えない)
function Get-Entries([string]$text, [string]$arrayName) {
  $start = [regex]::Match($text, '(?m)^const ' + $arrayName + ' = \[')
  if (-not $start.Success) { throw "$arrayName がありません" }
  $tokens = [regex]::new('"(?:\\.|[^"\\\r\n])*"|//[^\r\n]*|/\*[\s\S]*?\*/|[{}\[\]]')
  $depth = 0; $open = -1
  foreach ($m in $tokens.Matches($text, $start.Index + $start.Length)) {
    $v = $m.Value
    if ($v -eq "{" -or $v -eq "[") { if ($depth -eq 0 -and $v -eq "{") { $open = $m.Index }; $depth++ }
    elseif ($v -eq "}" -or $v -eq "]") {
      if ($depth -eq 0) { return }
      $depth--
      if ($depth -eq 0 -and $v -eq "}" -and $open -ge 0) {
        $obj = [regex]::Replace($text.Substring($open, $m.Index - $open + 1), '(?m)^\s*//.*$', '')
        $gm = [regex]::Match($obj, '(?m)(?<![A-Za-z0-9_])genre\s*:\s*("(?:\\.|[^"])*"|[^,}\s]+)')
        [pscustomobject]@{ id = (Get-GgStringField $obj "id"); streamer = (Get-GgStringField $obj "streamer"); game = (Get-GgStringField $obj "game"); hasGenre = $gm.Success; genre = $(if ($gm.Success) { $gm.Groups[1].Value.Trim('"') } else { "" }) }
        $open = -1
      }
    }
  }
}

$table = New-GameGenreTable (Join-Path $DataDir "data-core.js")
$added = New-Object System.Collections.Generic.List[object]
$removed = New-Object System.Collections.Generic.List[object]
foreach ($set in @(@("data-playlists.js", "PLAYLISTS"), @("data-standalone.js", "STANDALONE_PLAYS"))) {
  $now = @(Get-Entries ([IO.File]::ReadAllText((Join-Path $DataDir $set[0]), $utf8)) $set[1])
  $before = @(Get-Entries (Get-BaseText $set[0]) $set[1])
  $beforeIds = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
  foreach ($e in $before) { [void]$beforeIds.Add($e.id) }
  $nowIds = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
  foreach ($e in $now) { [void]$nowIds.Add($e.id); if (-not $beforeIds.Contains($e.id)) { $added.Add($e) } }
  foreach ($e in $before) { if (-not $nowIds.Contains($e.id)) { $removed.Add($e) } }
}

$problems = New-Object System.Collections.Generic.List[string]
foreach ($e in $added) {
  if (@($removed | Where-Object { $_.streamer -ceq $e.streamer -and $_.game -ceq $e.game -and $_.hasGenre -eq $e.hasGenre -and $_.genre -ceq $e.genre }).Count -gt 0) { continue }   # 移行
  $info = Get-GameGenreInfo $table $e.game
  if (-not (Test-GameGenreRegistrable $info)) { $problems.Add("[$($e.id)] " + (Get-GameGenreProblem $info)); continue }
  if ($info.status -ceq "classified") {
    if (-not $e.hasGenre -or $e.genre -cne $info.genre) { $problems.Add("[$($e.id)] $($e.game): genre は GAMES の `"$($info.genre)`" にしてください(現在: $(if ($e.hasGenre) { '"' + $e.genre + '"' } else { 'なし' }))") }
  } elseif ($e.hasGenre) { $problems.Add("[$($e.id)] $($e.game): 未分類の作品なので genre の行を書かないでください(現在: `"$($e.genre)`")") }
}
Write-Output "追加された実況データ: $($added.Count) 件 / 問題: $($problems.Count) 件"
foreach ($p in $problems) { Write-Output "  [NG] $p" }
if ($problems.Count -gt 0) { exit 1 }
exit 0
