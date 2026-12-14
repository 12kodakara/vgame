<#
.SYNOPSIS
  plan-series-registrations.ps1 の emit が、取得日時の使えない候補と古い公開確認記録を登録案にしないことのテスト(DISCOVER-189F-3B)。
  架空の入力だけを一時フォルダで使う。YouTube API・通信・実データの登録はしない。Windows / Linux の PowerShell で動く。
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
function Put([string]$p, [string]$t) { [IO.File]::WriteAllText($p, $t, $utf8) }
function Put-J([string]$p, $o) { Put $p (ConvertTo-Json -InputObject $o -Depth 10) }
function Read-J([string]$p) { return ([IO.File]::ReadAllText($p, $utf8).TrimStart([char]0xFEFF) | ConvertFrom-Json) }
$CH = "UC" + "frs1".PadRight(22, "x"); $WHO = "甲"

$tmp = Join-Path ([IO.Path]::GetTempPath()) ("cand-fresh-test-" + [guid]::NewGuid().ToString("N")); New-Item -ItemType Directory -Path $tmp | Out-Null
try {
  Write-Output "=== 登録案の取得日時の確認(基準 2026-12-14T00:00:00Z) ==="
  $genres = [regex]::Match([IO.File]::ReadAllText((Join-Path $repo "data-core.js"), $utf8), '(?s)const GENRES = \[.*?\r?\n\];').Value
  # ゲーム名 → 候補に持たせる日時
  $cases = [ordered]@{
    "期限内ゲーム" = @{ lastSeenAt = "2026-11-17T00:00:00Z" }
    "取得日時優先ゲーム" = @{ fetchedAt = "2026-12-12T00:00:00Z"; lastSeenAt = "2026-09-01T00:00:00Z" }
    "初回日時だけゲーム" = @{ firstSeenAt = "2026-12-12T00:00:00Z" }
    "日時なしゲーム" = @{}
    "不正日時ゲーム" = @{ fetchedAt = "not-a-date"; lastSeenAt = "2026-12-12T00:00:00Z" }
    "未来日時ゲーム" = @{ lastSeenAt = "2026-12-15T00:00:00Z" }
    "二十八日ゲーム" = @{ lastSeenAt = "2026-11-16T00:00:00Z" }
    "古い取得ゲーム" = @{ fetchedAt = "2026-10-01T00:00:00Z"; lastSeenAt = "2026-12-12T00:00:00Z" }
  }
  $gl = @($cases.Keys | ForEach-Object { "  { name: `"$_`", kana: `"か`", series: `"`", genre: `"action`" }," }) -join "`n"
  $data = Join-Path $tmp "data"; New-Item -ItemType Directory -Path $data | Out-Null
  Put (Join-Path $data "data-core.js") ($genres + "`n`nconst STREAMERS = [`n  { name: `"$WHO`", kana: `"こう`" },`n];`n`nconst GAMES = [`n$gl`n];`n")
  Put (Join-Path $data "data-playlists.js") "const PLAYLISTS = [`n];`n"
  Put (Join-Path $data "data-standalone.js") "const STANDALONE_PLAYS = [`n  {`n    id: `"single-001`",`n    title: `"固定の単発`",`n    streamer: `"$WHO`",`n    game: `"固定ゲーム`",`n    genre: `"action`",`n    format: `"single`",`n    videos: [`n      { title: `"固定`", url: `"https://www.youtube.com/watch?v=fixedAAAA01`", publishedDate: `"2026-01-01`" },`n    ],`n    addedDate: `"2026-01-02`"`n  },`n];`n"
  Put-J (Join-Path $data "streamer-channel-ids.json") ([object[]]@([ordered]@{ streamer = $WHO; channelId = $CH }))
  $cands = New-Object System.Collections.Generic.List[object]; $n = 0
  foreach ($game in $cases.Keys) {
    $n++
    foreach ($i in 1..2) {
      $id = "frs" + $n.ToString("00") + "v" + $i.ToString("00000")
      $o = [ordered]@{ videoId = $id; url = "https://www.youtube.com/watch?v=$id"; streamer = $WHO; channelId = $CH; title = "【$game】冒険の旅 #$i"; publishedAt = "2026-09-0${i}T10:00:00Z"; publishedDate = "2026-09-0$i"; game = $game; confidence = "MEDIUM"; matchType = "bracket-exact"; matchedAlias = $game; status = "pending"; source = "rss"; reviewCategory = "series" }
      foreach ($k in $cases[$game].Keys) { $o[$k] = $cases[$game][$k] }
      $cands.Add($o)
    }
  }
  $cp = Join-Path $tmp "cand.json"; Put-J $cp ([ordered]@{ generatedAt = "2026-12-12T00:00:00Z"; source = "test"; candidates = [object[]]$cands.ToArray(); unknownGames = @() })
  $ids = @($cands | ForEach-Object { $_.videoId })
  $ver = Join-Path $tmp "verified.json"; Put-J $ver ([ordered]@{ checkedAt = "2026-12-12"; verified = [object[]]$ids })
  $st = Join-Path $tmp "state"; $cache = Join-Path $tmp "cache"; New-Item -ItemType Directory -Path $st, $cache | Out-Null
  Put-J (Join-Path $st "playlist-crawl-state.json") ([ordered]@{ schemaVersion = 2; nextIndex = 0; lap = 2; lapStartedAt = $null; waitUntil = $null; nextStartDateJst = $null; lastLapCompletedAt = "2026-12-13T00:00:00Z"; completedLaps = 1; doneStreamers = @(); retryStreamers = @(); retryCounts = @{}; skippedChannels = @(); permanentFailures = @() })
  $fetch = [ordered]@{}; $fetch[$WHO] = "2026-12-13T00:00:00Z"
  Put-J (Join-Path $cache "playlist-discovery-store.json") ([ordered]@{ schemaVersion = 1; kind = "playlist-discovery-store"; channelFetch = $fetch; entries = @{} })
  $dec = Join-Path $tmp "decisions.json"
  function Run([string[]]$a, [string]$verified = $ver) {
    $all = @("-RssCandidatesPath", $cp, "-DataDir", $data, "-PlaylistStateDir", $st, "-PlaylistCacheDir", $cache, "-VerifiedVideosPath", $verified, "-DecisionsPath", $dec, "-Today", "2026-12-14", "-Now", "2026-12-14T00:00:00Z") + $a
    $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"
    try { $o = & $psExe @psArgs -File (Join-Path $repo "plan-series-registrations.ps1") @all 2>&1 | Out-String; $code = $LASTEXITCODE } finally { $ErrorActionPreference = $old }
    return [pscustomobject]@{ Code = $code; Out = $o }
  }
  $r = Run @("-SaveDecisions", "-OutDir", (Join-Path $tmp "plan"))
  Check "plan は日時に関係なく全候補を分類する(審査の対象は変えない)" ($r.Code -eq 0 -and @((Read-J $dec).groups).Count -eq $cases.Count) $r.Out
  foreach ($g in @((Read-J $dec).groups)) { $d = Run @("-Action", "decide", "-GroupId", $g.groupId, "-Decision", "approve", "-Reason", "テスト"); if ($d.Code -ne 0) { throw "承認に失敗: $($d.Out)" } }
  $out = Join-Path $tmp "emit"
  $r = Run @("-Action", "emit", "-OutDir", $out)
  Check "登録案の出力が正常終了する" ($r.Code -eq 0) $r.Out
  $prop = Read-J (Join-Path $out "proposals.json")
  $ready = @{}; foreach ($x in @($prop.ready)) { $ready[$x.entry.game] = $x }
  $blocked = @{}; foreach ($x in @($prop.blocked)) { $blocked[$x.game] = ($x.blockers -join " ") }
  $js = [IO.File]::ReadAllText((Join-Path $out "data-standalone-additions.js.txt"), $utf8)
  Check "27日前の候補は登録案になる" ([bool]$ready["期限内ゲーム"])
  Check "取得日時は fetchedAt を優先し、初回日時だけでも使える" ($ready["取得日時優先ゲーム"] -and $ready["初回日時だけゲーム"])
  foreach ($p in @(@("日時なしゲーム", "日時なし 2本"), @("不正日時ゲーム", "日時なし 2本"), @("未来日時ゲーム", "未来 2本"), @("二十八日ゲーム", "28日以上 2本"), @("古い取得ゲーム", "28日以上 2本"))) {
    Check "$($p[0]) は登録案にしない($($p[1]))" (-not $ready[$p[0]] -and $blocked[$p[0]] -match $p[1] -and $js -notmatch $p[0]) $blocked[$p[0]]
  }
  Check "登録案に使用期限(取得日時+28日)が付く" (([datetimeoffset]$ready["期限内ゲーム"].useBy).UtcDateTime.ToString("yyyy-MM-dd") -eq "2026-12-15") ([string]$ready["期限内ゲーム"].useBy)
  Check "使用期限は公開確認記録の期限も超えない" (([datetimeoffset]$ready["初回日時だけゲーム"].useBy).UtcDateTime -le [datetime]"2027-01-09T00:00:00")
  foreach ($bad in @(@("古い", "2026-11-01"), @("日時なし", ""), @("未来の", "2027-01-01"))) {
    $v2 = Join-Path $tmp ("verified-" + [guid]::NewGuid().ToString("N") + ".json"); Put-J $v2 ([ordered]@{ checkedAt = $bad[1]; verified = [object[]]$ids })
    $o2 = Join-Path $tmp ("emit-" + [guid]::NewGuid().ToString("N"))
    $r = Run @("-Action", "emit", "-OutDir", $o2) $v2
    $p2 = Read-J (Join-Path $o2 "proposals.json")
    Check "$($bad[0])公開確認記録は再利用しない" ($r.Code -eq 0 -and @($p2.ready).Count -eq 0 -and (@($p2.blocked | ForEach-Object { $_.blockers }) -join " ") -match "公開状態の確認記録") $r.Out
  }
} finally {
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
Write-Output ""
Write-Output "結果: PASS $($script:pass) / FAIL $($script:fail)"
if ($script:fail -gt 0) { exit 1 }
exit 0
