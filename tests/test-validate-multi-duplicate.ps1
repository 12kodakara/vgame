<#
.SYNOPSIS
  validate-data.ps1 の「同じ VTuber×ゲームの連続実況の重複の可能性」WARNING のテスト(DISCOVER-189F-3B)。
  一時フォルダに validate-data.ps1 と data-core.js をコピーし、GAMES を架空作品に差し替えて、架空の実況だけで確かめる。
  本番の実況データは読まない。API・通信は使わない。Windows / Linux の PowerShell で動く。
#>
param()
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)
$script:pass = 0; $script:fail = 0
function Check([string]$name, [bool]$ok, [string]$detail = "") {
  if ($ok) { $script:pass++; Write-Output "  [PASS] $name" } else { $script:fail++; Write-Output "  [FAIL] $name"; if ($detail) { Write-Output "         $detail" } }
}
$psExe = (Get-Process -Id $PID).Path
$psArgs = @("-NoProfile"); if ($PSVersionTable.PSVersion.Major -lt 6 -or $IsWindows) { $psArgs += @("-ExecutionPolicy", "Bypass") }
$work = Join-Path ([IO.Path]::GetTempPath()) ("vgame-multi-dup-" + [guid]::NewGuid().ToString("N").Substring(0, 8)); New-Item -ItemType Directory $work | Out-Null
try {
  Copy-Item -LiteralPath (Join-Path $repo "validate-data.ps1") -Destination $work
  $core = [IO.File]::ReadAllText((Join-Path $repo "data-core.js"), $utf8)
  $names = @([regex]::Matches(([regex]::Match($core, '(?s)const STREAMERS = \[(.*?)\r?\n\];')).Groups[1].Value, 'name:\s*"([^"]+)"') | ForEach-Object { $_.Groups[1].Value })
  $who = $names[0]; $other = $names[1]
  $gameNames = @("重なり作品", "分割作品", "季節作品", "理由作品", "単発併存作品", "別人作品", "同一動画作品")
  $gl = @($gameNames | ForEach-Object { "  { name: `"$_`", kana: `"か`", series: `"`", genre: `"action`" }," }) -join "`n"
  [IO.File]::WriteAllText((Join-Path $work "data-core.js"), [regex]::Replace($core, '(?s)(const GAMES = \[)(.*?)(\r?\n\];)', { param($m) $m.Groups[1].Value + "`n" + $gl + $m.Groups[3].Value }), $utf8)
  [IO.File]::WriteAllText((Join-Path $work "data-playlists.js"), "const PLAYLISTS = [`n];`n", $utf8)
  $script:n = 0
  function E($id, $streamer, $game, $titles, $format = "multi", $extra = "", $videoIds = $null) {
    $i = 0
    $v = @($titles | ForEach-Object { $script:n++; $vid = if ($videoIds) { $videoIds[$i] } else { "dup" + $script:n.ToString("00000000") }; $i++; "      { title: `"$_`", url: `"https://www.youtube.com/watch?v=$vid`", publishedDate: `"2026-10-01`" }," }) -join "`n"
    return "  {`n    id: `"$id`",`n    title: `"$game $(if ($format -eq 'single') { '実況' } else { '配信まとめ' })`",`n    streamer: `"$streamer`",`n    game: `"$game`",`n    genre: `"action`",`n    format: `"$format`",`n    videos: [`n$v`n    ],`n$extra    note: `"専用再生リストなし`",`n    addedDate: `"2026-10-02`"`n  },"
  }
  function Run($entries) {
    [IO.File]::WriteAllText((Join-Path $work "data-standalone.js"), "const STANDALONE_PLAYS = [`n$($entries -join "`n")`n];`n", $utf8)
    $j = Join-Path $work "report.json"; if (Test-Path -LiteralPath $j) { Remove-Item -LiteralPath $j }
    & $psExe @psArgs -File (Join-Path $work "validate-data.ps1") -Json $j | Out-Null
    $code = $LASTEXITCODE
    $r = [IO.File]::ReadAllText($j, $utf8).TrimStart([char]0xFEFF) | ConvertFrom-Json
    return [pscustomobject]@{ code = $code; warn = @($r.warnings.PSObject.Properties | ForEach-Object { $_.Name }); err = @($r.errors.PSObject.Properties | ForEach-Object { $_.Name }); detail = (@($r.warningDetails) -join "`n") }
  }
  $base = Run @()
  $r = Run @(
    (E "single-901" $who "重なり作品" @("【重なり作品】#1", "【重なり作品】#2")),
    (E "single-902" $who "重なり作品" @("【重なり作品】#2", "【重なり作品】#3")),
    (E "single-903" $who "分割作品" @("【分割作品】#1", "【分割作品】#2")),
    (E "single-904" $who "分割作品" @("【分割作品】#3", "【分割作品】#4")),
    (E "single-905" $who "季節作品" @("【季節作品】#1")),
    (E "single-906" $who "季節作品" @("【季節作品】シーズン2 #1")),
    (E "single-907" $who "季節作品" @("【季節作品】リメイク版 #1")),
    (E "single-908" $who "理由作品" @("【理由作品】#1")),
    (E "single-909" $who "理由作品" @("【理由作品】#1 別の回") "multi" "    separateSeriesReason: `"二周目の実況`",`n"),
    (E "single-910" $who "単発併存作品" @("【単発併存作品】#1")),
    (E "single-911" $who "単発併存作品" @("【単発併存作品】お試し") "single"),
    (E "single-912" $who "別人作品" @("【別人作品】#1")),
    (E "single-913" $other "別人作品" @("【別人作品】#1"))
  )
  $d = $r.detail
  Check "話数が重なる2件は WARNING" ($d -match "\[単発:single-901\] \[単発:single-902\].*話数が重なる") $d
  Check "続きの話数で分かれた2件は「判別できない」WARNING" ($d -match "\[単発:single-903\] \[単発:single-904\].*判別できない") $d
  Check "シーズン違い・リメイクは別シリーズ(警告なし)" ($d -notmatch "single-90[567]\]") $d
  Check "separateSeriesReason を書いた別シリーズは警告なし(「不要な例外」も出ない)" ($d -notmatch "single-90[89]\]") $d
  Check "単発と連続、別の配信者は対象外" ($d -notmatch "single-91[0-3]\]") $d
  Check "WARNING は ERROR と終了コードを増やさない(公開は止まらない)" (($r.err -join ",") -eq ($base.err -join ",") -and $r.code -eq $base.code) (($r.err -join ",") + " code=" + $r.code)
  $r = Run @(
    (E "single-914" $who "同一動画作品" @("【同一動画作品】#1") "multi" "" @("samevideo01")),
    (E "single-915" $who "同一動画作品" @("【同一動画作品】シーズン2 #1") "multi" "" @("samevideo01"))
  )
  Check "同じ動画の重複は従来どおり ERROR(表記が違っても)" ($r.err -contains "単発:video ID重複" -and $r.code -eq 1) ($r.err -join ",")
  $r = Run @((E "single-916" $who "理由作品" @("【理由作品】#1") "multi" "    separateSeriesReason: `"理由`",`n"))
  Check "同じ組に他の multi が無ければ、従来の「不要な例外」WARNING のまま" ($r.warn -contains "単発:不要な別シリーズ例外") ($r.warn -join ",")
} finally {
  Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
}
Write-Output ""
Write-Output "結果: PASS $($script:pass) / FAIL $($script:fail)"
if ($script:fail -gt 0) { exit 1 }
exit 0
