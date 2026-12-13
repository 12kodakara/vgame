<#
.SYNOPSIS
  plan-series-registrations.ps1(専用再生リストなし連続実況の登録候補の生成・分類・審査記録・登録案)のテスト。
  固定データだけを一時フォルダで使い、YouTube API・本番の登録データ・rss-state・playlist-state には一切触れない。
    .\test-plan-series-registrations.ps1
#>
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$script:pass = 0; $script:fail = 0
function Check([string]$name, [bool]$ok, [string]$detail = "") {
  if ($ok) { $script:pass++; Write-Output "  [PASS] $name" } else { $script:fail++; Write-Output "  [FAIL] $name"; if ($detail) { Write-Output "         $detail" } }
}
Write-Output "=== 連続実況の登録候補生成(plan-series-registrations.ps1) テスト ==="
$utf8 = New-Object System.Text.UTF8Encoding($false)
$psExe = (Get-Process -Id $PID).Path
$psArgs = @("-NoProfile"); if ($PSVersionTable.PSVersion.Major -lt 6 -or $IsWindows) { $psArgs += @("-ExecutionPolicy", "Bypass") }
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("plan-series-test-" + [guid]::NewGuid().ToString("N")); New-Item -ItemType Directory -Path $tmp | Out-Null
$sb = Join-Path $tmp "sandbox"; New-Item -ItemType Directory -Path $sb | Out-Null
foreach ($f in @("plan-series-registrations.ps1", "standalone-matching.ps1", "game-genre.ps1", "resolve-game-id.ps1")) { Copy-Item -LiteralPath (Join-Path $repo $f) -Destination $sb }
$script:dateKind = ($PSVersionTable.PSVersion.Major -ge 7 -and (Get-Command ConvertFrom-Json).Parameters.ContainsKey("DateKind"))
function ConvertFrom-JsonText([string]$text) { if ($script:dateKind) { return ($text | ConvertFrom-Json -DateKind String) } else { return ($text | ConvertFrom-Json) } }
function Read-J([string]$p) { return (ConvertFrom-JsonText ([IO.File]::ReadAllText($p, $utf8).TrimStart([char]0xFEFF))) }
function Cid([int]$n) { return "UC" + ("pln" + $n).PadRight(22, "x") }

# ---- 固定データ ----
$DATA = Join-Path $tmp "data"; New-Item -ItemType Directory -Path $DATA | Out-Null
# GAMES(ジャンルの正規情報源)。$override で作品ごとの genre 行を差し替える($null は登録しない)
function Write-Core($override = @{}) {
  $g = [ordered]@{ "ゲームA1" = 'genre: "mystery"'; "ゲームA2" = ''; "C2ゲーム" = 'genre: "party"' }
  foreach ($n in @("ゲームE弱", "ゲーム本数のみ", "ゲーム混在", "ゲーム版違い", "連番ゲーム", "既存まとめゲーム", "C1ゲーム", "単発ゲーム", "歌ゲーム", "低一致ゲーム", "登録済みゲーム", "再生リスト収録ゲーム", "状態ゲーム", "古いゲーム", "曖昧ゲーム", "ウォチパゲーム", "ガチャゲーム")) { $g[$n] = 'genre: "action"' }
  foreach ($k in $override.Keys) { $g[$k] = $override[$k] }
  $core = "const GENRES = [`n" + ((@("action", "rpg", "puzzle", "mystery", "party", "other") | ForEach-Object { "  { id: `"$_`", label: `"$_`" },`n" }) -join "") + "];`n"
  $core += "const GAMES = [`n" + ((@($g.Keys) | Where-Object { $null -ne $g[$_] } | ForEach-Object { "  { name: `"$_`", kana: `"`"" + $(if ($g[$_]) { ", " + $g[$_] }) + " },`n" }) -join "") + "];`n"
  [IO.File]::WriteAllText((Join-Path $DATA "data-core.js"), $core, $utf8)
}
function Write-Data {
  Write-Core
  $pl = "const PLAYLISTS = [`n"
  $pl += "  {`n    id: `"pl-1`",`n    streamer: `"甲`",`n    game: `"C1ゲーム`",`n    genre: `"rpg`",`n    playlistId: `"PLfixture0000000000000000000000001`",`n    videoCount: 10,`n    updatedDate: `"2026-11-30`"`n  },`n"
  $pl += "  {`n    id: `"pl-2`",`n    streamer: `"甲`",`n    game: `"C2ゲーム`",`n    genre: `"action`",`n    playlistId: `"PLfixture0000000000000000000000002`",`n    videoCount: 3,`n    updatedDate: `"2026-01-01`"`n  },`n];`n"
  [IO.File]::WriteAllText((Join-Path $DATA "data-playlists.js"), $pl, $utf8)
  $sp = "const STANDALONE_PLAYS = [`n"
  $sp += "  {`n    id: `"single-010`",`n    title: `"登録済みゲーム 単発`",`n    streamer: `"乙`",`n    game: `"登録済みゲーム`",`n    genre: `"other`",`n    format: `"single`",`n    videos: [`n      { title: `"登録済みの動画`", url: `"https://www.youtube.com/watch?v=vidREG00001`", publishedDate: `"2026-11-01`" }`n    ],`n    note: `"専用再生リストなし`",`n    addedDate: `"2026-11-02`"`n  },`n"
  $sp += "  {`n    id: `"single-900`",`n    title: `"既存まとめゲーム 配信まとめ`",`n    streamer: `"甲`",`n    game: `"既存まとめゲーム`",`n    genre: `"puzzle`",`n    format: `"multi`",`n    videos: [`n      { title: `"既存の動画1`", url: `"https://www.youtube.com/watch?v=vidEXI00001`", publishedDate: `"2026-10-01`" },`n      { title: `"既存の動画2`", url: `"https://www.youtube.com/watch?v=vidEXI00002`", publishedDate: `"2026-10-02`" }`n    ],`n    note: `"専用再生リストなし`",`n    addedDate: `"2026-10-03`"`n  },`n"
  $sp += "{`n    id: `"single-901`",`n    title: `"連番ゲーム 実況`",`n    streamer: `"甲`",`n    game: `"連番ゲーム`",`n    genre: `"rpg`",`n    format: `"multi`",`n    videos: [`n      { title: `"【連番ゲーム】実況 #1`", url: `"https://www.youtube.com/watch?v=vidSER00001`", publishedDate: `"2026-10-01`" }`n    ],`n    note: `"専用再生リストなし`",`n    addedDate: `"2026-10-03`"`n  },`n];`n"
  [IO.File]::WriteAllText((Join-Path $DATA "data-standalone.js"), $sp, $utf8)
  $ids = @([ordered]@{ streamer = "甲"; channelId = (Cid 0) }, [ordered]@{ streamer = "乙"; channelId = (Cid 1) }, [ordered]@{ streamer = "丙"; channelId = (Cid 2) })
  [IO.File]::WriteAllText((Join-Path $DATA "streamer-channel-ids.json"), (ConvertTo-Json -InputObject ([object[]]$ids) -Depth 4), $utf8)
}
Write-Data
$script:seq = 0
function Vid { $script:seq++; return "vid" + $script:seq.ToString("00000000") }
function NewC([string]$streamer, [string]$game, [string]$title, [string]$date, [string]$status = "pending", [string]$conf = "MEDIUM", [string]$mt = "bracket-exact", [string]$id = "") {
  if (-not $id) { $id = Vid }
  $ch = if ($streamer -eq "甲") { Cid 0 } elseif ($streamer -eq "乙") { Cid 1 } else { Cid 2 }
  return [ordered]@{ videoId = $id; url = "https://www.youtube.com/watch?v=$id"; streamer = $streamer; channelId = $ch; title = $title; publishedAt = "${date}T10:00:00Z"; publishedDate = $date; game = $game; confidence = $conf; matchType = $mt; matchedAlias = $game; status = $status; source = "rss"; firstSeenAt = "${date}T12:00:00"; reviewCategory = "series" }
}
$C = New-Object System.Collections.Generic.List[object]
foreach ($i in 1..4) { $C.Add((NewC "甲" "ゲームA1" "【ゲームA1】冒険の旅 #$i【甲/テスト】" "2026-12-0$i")) }
foreach ($t in @("のんびりお散歩実況 ～朝～", "のんびりお散歩実況 ～昼～", "のんびりお散歩実況 ～夜～", "のんびりお散歩実況 ～深夜～")) { $C.Add((NewC "乙" "ゲームA2" "【ゲームA2】$t【乙】" ("2026-12-0" + (@("のんびりお散歩実況 ～朝～", "のんびりお散歩実況 ～昼～", "のんびりお散歩実況 ～夜～", "のんびりお散歩実況 ～深夜～").IndexOf($t) + 1)))) }
foreach ($t in @("今日はいい天気", "新作を触ってみる", "ちょっとだけやる")) { $C.Add((NewC "甲" "ゲームE弱" "【ゲームE弱】$t【甲】" "2026-12-03")) }
foreach ($t in @("あれこれ試す", "別の話をする", "続きをなんとなく", "友達の話題", "ご飯の後に", "寝る前に少し")) { $C.Add((NewC "乙" "ゲーム本数のみ" "【ゲーム本数のみ】$t【乙】" "2026-12-05")) }
foreach ($i in 1..3) { $C.Add((NewC "甲" "ゲーム混在" "【ゲーム混在】冒険日記 #$i【甲】" "2026-12-0$i")) }
foreach ($i in 1..3) { $C.Add((NewC "甲" "ゲーム混在" "【ゲーム混在】大会 練習 #$i【甲】" "2026-12-0$($i + 3)")) }
foreach ($i in 1..3) { $C.Add((NewC "乙" "ゲーム版違い" "【ゲーム版違い】リメイク版 #$i【乙】" "2026-12-0$i")) }
foreach ($i in 1..3) { $C.Add((NewC "乙" "ゲーム版違い" "【ゲーム版違い】原作 #$i【乙】" "2026-12-0$($i + 3)")) }
foreach ($i in 2..4) { $C.Add((NewC "甲" "連番ゲーム" "【連番ゲーム】実況 #$i【甲】" "2026-12-0$i")) }   # 既存の連番 multi(#1)の続き
foreach ($i in 1..3) { $C.Add((NewC "甲" "既存まとめゲーム" "【既存まとめゲーム】冒険 #$i【甲】" "2026-12-0$i")) }
foreach ($i in 1..2) { $C.Add((NewC "甲" "C1ゲーム" "【C1ゲーム】第${i}回【甲】" "2026-12-01")) }
foreach ($i in 1..3) { $C.Add((NewC "甲" "C2ゲーム" "【C2ゲーム】第${i}回【甲】" "2026-12-01")) }
$C.Add((NewC "乙" "単発ゲーム" "【単発ゲーム】初見プレイ【乙】" "2026-12-06"))
$C.Add((NewC "甲" "歌ゲーム" "【歌ゲーム】歌ってみた【甲】" "2026-12-06"))
foreach ($i in 1..3) { $C.Add((NewC "乙" "低一致ゲーム" "低一致ゲームのタイトル $i" "2026-12-04" "pending" "LOW" "description")) }
$C.Add((NewC "乙" "登録済みゲーム" "【登録済みゲーム】登録済み動画【乙】" "2026-11-01" "pending" "MEDIUM" "bracket-exact" "vidREG00001"))
$C.Add((NewC "乙" "再生リスト収録ゲーム" "【再生リスト収録ゲーム】収録済み【乙】" "2026-12-02" "pending" "MEDIUM" "bracket-exact" "vidMAP00001"))
foreach ($st in @("held", "rejected", "registered")) { $C.Add((NewC "乙" "状態ゲーム" "【状態ゲーム】$st 動画【乙】" "2026-12-02" $st)) }
foreach ($i in 1..4) { $C.Add((NewC "甲" "古いゲーム" "【古いゲーム】古い連載 #$i【甲】" "2026-09-0$i")) }
# 188C: ゲーム特定が曖昧(共有される名前だけの一致)・ウォチパ・コラボガチャ
foreach ($i in 1..3) { $x = NewC "乙" "曖昧ゲーム" "【曖昧ゲーム】略称だけの実況 #$i【乙】" "2026-12-0$i"; $x.reasons = @("複数ゲームで共有される名前: 略称"); $C.Add($x) }
$C.Add((NewC "甲" "ウォチパゲーム" "【ウォチパゲーム】WATCH PARTY 一緒に見よう【甲】" "2026-12-06"))
foreach ($t in @("大会 本番 前半", "大会 本番 後半")) { $C.Add((NewC "乙" "ガチャゲーム" "【ガチャゲーム】$t【乙】" "2026-12-05")) }
$C.Add((NewC "乙" "ガチャゲーム" "【ガチャゲーム】コラボガチャを引く【乙】" "2026-12-05"))
$cand = [ordered]@{ generatedAt = "2026-12-09T14:24:00"; source = "test"; candidates = [object[]]$C.ToArray(); unknownGames = @() }
$CP = Join-Path $tmp "cand.json"; [IO.File]::WriteAllText($CP, (ConvertTo-Json -InputObject $cand -Depth 8), $utf8)
$mapP = Join-Path $tmp "map.json"; [IO.File]::WriteAllText($mapP, (ConvertTo-Json -InputObject ([ordered]@{ entries = @([ordered]@{ videoId = "vidMAP00001"; playlistId = "PLx" }) }) -Depth 4), $utf8)
$allIds = @($C | ForEach-Object { $_.videoId })
$verP = Join-Path $tmp "verified.json"; [IO.File]::WriteAllText($verP, (ConvertTo-Json -InputObject ([ordered]@{ checkedAt = "2026-12-10"; verified = [object[]]$allIds }) -Depth 4), $utf8)
function New-PState([string]$name, $crawlOverride = @{}, $candidates = @(), $unknown = @(), $entryF = "2026-12-09T00:00:00Z", $fetch = $null, [switch]$NoStore) {
  # 187F-E: Git(playlist-state)には巡回状態だけ。候補・未登録ゲーム候補・チャンネルごとの取得完了日時は期限付きの保存先(<name>-cache)のストアにある
  $d = Join-Path $tmp $name; New-Item -ItemType Directory -Path $d -Force | Out-Null
  $cs = [ordered]@{ schemaVersion = 2; nextIndex = 0; lap = 1; lapStartedAt = $null; waitUntil = $null; nextStartDateJst = $null; lastLapCompletedAt = $null; completedLaps = 0; doneStreamers = @(); retryStreamers = @(); retryCounts = [ordered]@{}; skippedChannels = @(); permanentFailures = @() }
  foreach ($k in $crawlOverride.Keys) { $cs[$k] = $crawlOverride[$k] }
  [IO.File]::WriteAllText((Join-Path $d "playlist-crawl-state.json"), (ConvertTo-Json -InputObject $cs -Depth 6), $utf8)
  if (-not $NoStore) {
    $cf = [ordered]@{}
    if ($null -ne $fetch) { foreach ($k in $fetch.Keys) { $cf[$k] = $fetch[$k] } }
    elseif ([int]$cs.completedLaps -ge 1 -and $cs.lastLapCompletedAt) { foreach ($n in @("甲", "乙", "丙")) { $cf[$n] = $cs.lastLapCompletedAt } }
    elseif ($cs.lapStartedAt -and [int]$cs.nextIndex -gt 0) { $nm = @("甲", "乙", "丙"); for ($i = 0; $i -lt [int]$cs.nextIndex -and $i -lt 3; $i++) { $cf[$nm[$i]] = $cs.lapStartedAt } }
    $en = [ordered]@{}
    foreach ($c in @($candidates)) { $en[[string]$c.playlistId] = [ordered]@{ f = $entryF; ledger = $null; candidate = $c; unknown = $null } }
    foreach ($u in @($unknown)) { $en[[string]$u.playlistId] = [ordered]@{ f = $entryF; ledger = $null; candidate = $null; unknown = $u } }
    $cd = $d + "-cache"; New-Item -ItemType Directory -Path $cd -Force | Out-Null
    [IO.File]::WriteAllText((Join-Path $cd "playlist-discovery-store.json"), (ConvertTo-Json -InputObject ([ordered]@{ schemaVersion = 1; kind = "playlist-discovery-store"; channelFetch = $cf; entries = $en }) -Depth 10), $utf8)
  }
  return $d
}
$psDone = New-PState "ps-done" @{ completedLaps = 1; lastLapCompletedAt = "2026-12-09T00:00:00Z"; nextIndex = 0; lap = 2 }

function Run-Plan([string[]]$extra = @(), [string]$out = "", [string]$now = "2026-12-10T04:00:00Z") {
  $a = @("-RssCandidatesPath", $CP, "-DataDir", $DATA, "-Today", "2026-12-10", "-Now", $now) + $extra
  if ($out) { $a += @("-OutDir", $out) }
  # 187F-E: -PlaylistStateDir を指定したとき、期限付きの保存先(<state>-cache)も同時に渡す(明示した場合はそちらを使う)
  $ix = [Array]::IndexOf($a, "-PlaylistStateDir")
  if ($ix -ge 0 -and $a -notcontains "-PlaylistCacheDir") { $a += @("-PlaylistCacheDir", ([string]$a[$ix + 1] + "-cache")) }
  $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  $o = & $psExe @psArgs -File (Join-Path $sb "plan-series-registrations.ps1") @a 2>&1 | Out-String
  $code = $LASTEXITCODE; $ErrorActionPreference = $old
  $plan = $null; if ($out -and (Test-Path -LiteralPath (Join-Path $out "plan.json"))) { $plan = Read-J (Join-Path $out "plan.json") }
  return [PSCustomObject]@{ Code = $code; Out = $o; Plan = $plan }
}
function Grp($plan, [string]$streamer, [string]$game, [string]$kind = "") { return , @($plan.groups | Where-Object { $_.streamer -eq $streamer -and $_.game -eq $game -and (-not $kind -or $_.kind -like "$kind*") }) }
function Hash([string]$p) { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash }
$protected = @((Join-Path $DATA "data-standalone.js"), (Join-Path $DATA "data-playlists.js"), (Join-Path $DATA "streamer-channel-ids.json"), $CP)
$h0 = ($protected | ForEach-Object { Hash $_ }) -join ","

try {
  # ===== 1) 分類 =====
  Write-Output "-- 分類"
  $o1 = Join-Path $tmp "o1"
  $r = Run-Plan @("-PlaylistVideoMapPath", $mapP) $o1
  Check "実行できる" ($r.Code -eq 0 -and $null -ne $r.Plan) "exit=$($r.Code) $($r.Out)"
  $p = $r.Plan
  $a1 = Grp $p "甲" "ゲームA1"
  Check "話数表記のある連続実況は A1(高信頼・根拠を記録)" ($a1.Count -eq 1 -and $a1[0].classification -eq "A1" -and $a1[0].confidence -eq "high" -and $a1[0].evidence.numberedShare -ge 0.6 -and @($a1[0].reasons).Count -ge 1) "n=$($a1.Count) cls=$($a1[0].classification) conf=$($a1[0].confidence) ev=$($a1[0].evidence.numberedShare) reasons=$(@($a1[0].reasons).Count) p=$($p.groups.Count)"
  $a2 = Grp $p "乙" "ゲームA2"
  Check "話数表記なしでも共通の見出し・期間・ゲーム名の根拠があれば A2(根拠を記録)" ($a2.Count -eq 1 -and $a2[0].classification -eq "A2" -and $a2[0].reasons[0] -match "話数表記なし")
  $e1 = Grp $p "甲" "ゲームE弱"; $e2 = Grp $p "乙" "ゲーム本数のみ"
  Check "根拠が弱い組は E(保留)" ($e1.Count -eq 1 -and $e1[0].classification -eq "E" -and $e1[0].classificationDetail -eq "E:weak-signal")
  Check "動画が6本あっても、見出し・話数の根拠が無ければ連続実況と判定しない(本数だけで判定しない)" ($e2.Count -eq 1 -and $e2[0].evidence.videos -eq 6 -and $e2[0].classification -eq "E")
  $mn = Grp $p "甲" "ゲーム混在" "normal"; $mev = Grp $p "甲" "ゲーム混在" "event"
  Check "通常実況と大会・練習は別のグループに分かれ、混在しない" ($mn.Count -eq 1 -and $mev.Count -eq 1 -and $mn[0].groupId -ne $mev[0].groupId -and $mn[0].evidence.videos -eq 3 -and $mev[0].evidence.videos -eq 3)
  Check "大会・練習の実況も話数があれば登録対象(A1)になる(通常実況とは別の multi)" ($mev[0].classification -eq "A1" -and $mn[0].classification -eq "A1")
  $vr = Grp $p "乙" "ゲーム版違い" "mode"; $vn = Grp $p "乙" "ゲーム版違い" "normal"
  Check "リメイク版と原作は別のグループ(版違いを混在させない)" ($vr.Count -eq 1 -and $vn.Count -eq 1 -and $vr[0].kind -like "mode:remake*")
  $ser = Grp $p "甲" "連番ゲーム"
  Check "既存の連番 multi の続き(#2〜#4)は B(既存 multi への追加・対応する既存エントリを記録)" ($ser.Count -eq 1 -and $ser[0].classification -eq "B" -and $ser[0].existingEntryId -eq "single-901")
  $col = Grp $p "甲" "既存まとめゲーム"
  Check "「配信まとめ」型の既存 multi への追加も B" ($col.Count -eq 1 -and $col[0].classification -eq "B" -and $col[0].existingEntryId -eq "single-900")
  $c1 = Grp $p "甲" "C1ゲーム"; $c2 = Grp $p "甲" "C2ゲーム"
  Check "登録済み再生リストが更新済み → C1(再生リスト優先)" ($c1.Count -eq 1 -and $c1[0].classification -eq "C1" -and @($c1[0].playlistIds).Count -eq 1)
  Check "登録済み再生リストの更新が止まっている → C2(別シリーズの可能性)" ($c2.Count -eq 1 -and $c2[0].classification -eq "C2")
  $d1 = Grp $p "乙" "単発ゲーム"; $f1 = Grp $p "甲" "歌ゲーム"; $lm = Grp $p "乙" "低一致ゲーム"
  Check "1本だけ → D / 非実況 → F / ゲーム名の一致が弱い → E(low-match)" ($d1[0].classification -eq "D" -and $f1[0].classification -eq "F" -and $lm[0].classificationDetail -eq "E:low-match")
  Check "登録済みの動画ID・再生リスト収録済みの動画は対象外(動画IDで照合)" ((Grp $p "乙" "登録済みゲーム").Count -eq 0 -and (Grp $p "乙" "再生リスト収録ゲーム").Count -eq 0 -and $p.summary.excluded.alreadyRegisteredInData -eq 1 -and $p.summary.excluded.inRegisteredPlaylist -eq 1)
  Check "held・rejected・registered の候補はグループにならない(誤復帰しない)" ((Grp $p "乙" "状態ゲーム").Count -eq 0 -and $p.summary.input.notPending.held -eq 1 -and $p.summary.input.notPending.rejected -eq 1 -and $p.summary.input.notPending.registered -eq 1)
  $sumVideos = 0; foreach ($g in $p.groups) { $sumVideos += @($g.videoIds).Count }
  Check "入力件数と分類件数が整合する(pending = 登録済み + 収録 + ゲームなし + グループ化)" ($p.summary.consistency.pendingEquals -eq $true -and $sumVideos -eq $p.summary.groupedVideos -and ($p.summary.input.pending + $p.summary.input.notPending.held + $p.summary.input.notPending.rejected + $p.summary.input.notPending.registered) -eq $p.summary.input.candidates)
  $dup = @($p.groups | ForEach-Object { $_.videoIds } | Group-Object | Where-Object { $_.Count -gt 1 })
  Check "同じ動画IDが複数のグループに入らない" ($dup.Count -eq 0)
  Check "本番データ・入力ファイルを変更しない" ((($protected | ForEach-Object { Hash $_ }) -join ",") -eq $h0)

  # ===== 2) 優先順位 =====
  Write-Output "-- 優先順位"
  $old = Grp $p "甲" "古いゲーム"
  Check "30日以上経過した候補は削除せず、優先確認(overdue)として優先度が上がる" ($old.Count -eq 1 -and $old[0].overdue -eq $true -and $old[0].priorityScore -gt $a1[0].priorityScore -and $a1[0].overdue -eq $false)
  $firstUnrev = @($p.groups | Select-Object -First 5)
  Check "確認順は未確認の中で優先度の高い順(承認済みという意味ではない)" ($firstUnrev[0].priorityScore -ge $firstUnrev[4].priorityScore -and @($p.groups | Where-Object { $_.reviewState -ne "unreviewed" }).Count -eq 0)

  # ===== 3) 再生リスト発見(playlist-state)との連携 =====
  Write-Output "-- playlist-state との連携"
  Check "playlist-state が無いときは再生リストの確認が未完了(登録可能にしない)" ($a1[0].playlistCheck.status -eq "unverified" -and $a1[0].playlistCheck.coverage -eq "not-provided" -and $a1[0].registrable -eq $false -and (@($a1[0].blockers) -join "") -match "再生リストの確認")
  $r2 = Run-Plan @("-PlaylistStateDir", $psDone, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o3")
  $a1b = Grp $r2.Plan "甲" "ゲームA1"
  Check "巡回完了(最新投稿日より後)・候補なし → 確認済み(none-observed)で登録可能になる" ($a1b[0].playlistCheck.status -eq "none-observed" -and $a1b[0].registrable -eq $true -and @($a1b[0].blockers).Count -eq 0)
  $psNot = New-PState "ps-notyet" @{ nextIndex = 0; lap = 1; lapStartedAt = "2026-12-09T00:00:00Z" }
  $r3 = Run-Plan @("-PlaylistStateDir", $psNot, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o3b")
  $a1c = Grp $r3.Plan "甲" "ゲームA1"
  Check "チャンネルの巡回が未完了なら「再生リストの有無は未確認」と明示し、登録可能にしない" ($a1c[0].playlistCheck.coverage -eq "not-crawled-yet" -and $a1c[0].registrable -eq $false)
  $psThis = New-PState "ps-thislap" @{ nextIndex = 2; lap = 1; lapStartedAt = "2026-12-08T00:00:00Z" }
  $r3b = Run-Plan @("-PlaylistStateDir", $psThis, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o3c")
  Check "今回の周回で取得を終えたチャンネル(取得完了日時あり・最新投稿日より後)も確認済みとして扱う" ((Grp $r3b.Plan "甲" "ゲームA1")[0].playlistCheck.coverage -eq "channel-fetched")
  $psCand = New-PState "ps-cand" @{ completedLaps = 1; lastLapCompletedAt = "2026-12-09T00:00:00Z"; lap = 2 } @([ordered]@{ playlistId = "PLnew0000000000000000000000000001"; streamer = "甲"; game = "ゲームA1"; status = "pending"; title = "ゲームA1 全部" })
  $r4 = Run-Plan @("-PlaylistStateDir", $psCand, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o4")
  $a1d = Grp $r4.Plan "甲" "ゲームA1"
  Check "playlist-state に同じVTuber×ゲームの再生リスト候補があれば C1(再生リスト登録を優先)" ($a1d[0].classification -eq "C1" -and $a1d[0].playlistCheck.status -eq "discovered-candidate" -and $a1d[0].registrable -eq $false)
  $psUnk = New-PState "ps-unk" @{ completedLaps = 1; lastLapCompletedAt = "2026-12-09T00:00:00Z"; lap = 2 } @() @([ordered]@{ playlistId = "PLunk0000000000000000000000000001"; streamer = "甲"; title = "ゲームA1 まとめ"; status = "pending" })
  $r5 = Run-Plan @("-PlaylistStateDir", $psUnk, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o5")
  Check "未登録ゲームの再生リスト候補(unknownGames)に同じ名前があれば、登録可能にしない" ((Grp $r5.Plan "甲" "ゲームA1")[0].playlistCheck.status -eq "possible-in-unknown-queue" -and (Grp $r5.Plan "甲" "ゲームA1")[0].registrable -eq $false)
  $bad = Join-Path $tmp "ps-bad"; New-Item -ItemType Directory -Path $bad | Out-Null; [IO.File]::WriteAllText((Join-Path $bad "playlist-crawl-state.json"), "{ broken", $utf8)
  $r6 = Run-Plan @("-PlaylistStateDir", $bad) (Join-Path $tmp "o6")
  Check "playlist-state が不正でも止まらず、確認未完了として警告する" ($r6.Code -eq 0 -and $r6.Plan.summary.playlistState.status -eq "invalid" -and @($r6.Plan.summary.warnings).Count -ge 1 -and (Grp $r6.Plan "甲" "ゲームA1")[0].registrable -eq $false)
  $r7 = Run-Plan @("-PlaylistStateDir", (Join-Path $tmp "no-such-dir")) (Join-Path $tmp "o7")
  Check "playlist-state が欠損(フォルダなし)でも止まらず、確認未完了として扱う" ($r7.Code -eq 0 -and $r7.Plan.summary.playlistState.status -eq "invalid")
  $r8 = Run-Plan @("-PlaylistStateDir", $psDone) (Join-Path $tmp "o8")
  Check "公開状態が未確認の動画があると登録可能にしない" ((Grp $r8.Plan "甲" "ゲームA1")[0].registrable -eq $false -and (@((Grp $r8.Plan "甲" "ゲームA1")[0].blockers) -join "") -match "公開状態")
  # ---- 187F-E: 保存方式 D(候補・タイトル・取得完了日時は期限付きの保存先のストアにだけある)との連携 ----
  $doneC = @{ completedLaps = 1; lastLapCompletedAt = "2026-12-09T00:00:00Z"; lap = 2 }
  $u2 = @([ordered]@{ playlistId = "PLunk0000000000000000000000000002"; streamer = "甲"; status = "pending"; reviewClass = "B"; title = "ゲームA1 まとめ" })
  $p2a = New-PState "ps2-nostore" $doneC @() @() -NoStore
  $r9 = Run-Plan @("-PlaylistStateDir", $p2a, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o9")
  $g9 = (Grp $r9.Plan "甲" "ゲームA1")[0]
  Check "期限付きの保存先にストアが無い(期限切れ・削除)と、候補の有無を確認できないので登録可能にしない(store-unavailable)・安全側に止める" ($r9.Code -eq 0 -and $g9.playlistCheck.coverage -eq "store-unavailable" -and $g9.registrable -eq $false -and $r9.Plan.summary.playlistState.store -eq "missing")
  $p2n = New-PState "ps2-nodir" $doneC
  $r9n = Run-Plan @("-PlaylistStateDir", $p2n, "-PlaylistCacheDir", (Join-Path $tmp "no-such-cache"), "-VerifiedVideosPath", $verP) (Join-Path $tmp "o9n")
  Check "-PlaylistCacheDir に存在しないフォルダを指定しても止まらず、確認未完了(登録可能にしない)" ($r9n.Code -eq 0 -and (Grp $r9n.Plan "甲" "ゲームA1")[0].registrable -eq $false)
  $p2i = New-PState "ps2-badstore" $doneC
  [IO.File]::WriteAllText((Join-Path ($p2i + "-cache") "playlist-discovery-store.json"), "{ broken", $utf8)
  $r9i = Run-Plan @("-PlaylistStateDir", $p2i, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o9i")
  Check "ストアが壊れていても止まらず、警告して確認未完了にする" ($r9i.Code -eq 0 -and $r9i.Plan.summary.playlistState.store -eq "invalid" -and @($r9i.Plan.summary.warnings).Count -ge 1 -and (Grp $r9i.Plan "甲" "ゲームA1")[0].registrable -eq $false)
  $p2b = New-PState "ps2-fresh" $doneC @() $u2
  $r10 = Run-Plan @("-PlaylistStateDir", $p2b, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o10")
  $g10 = (Grp $r10.Plan "甲" "ゲームA1")[0]
  Check "取得29日以内のタイトルが同名なら unknown キューの一致として扱い、登録可能にしない" ($g10.playlistCheck.status -eq "possible-in-unknown-queue" -and @($g10.playlistCheck.unknownQueueMatches).Count -eq 1 -and $g10.registrable -eq $false)
  $u3 = @([ordered]@{ playlistId = "PLunk0000000000000000000000000002"; streamer = "甲"; status = "pending"; reviewClass = "B"; title = "全然別の作品" })
  $p2c = New-PState "ps2-other" $doneC @() $u3
  $r11 = Run-Plan @("-PlaylistStateDir", $p2c, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o11")
  $g11 = (Grp $r11.Plan "甲" "ゲームA1")[0]
  Check "取得29日以内で別作品のタイトルなら、確認済み(none-observed)で登録可能になる(従来と同じ判定)" ($g11.playlistCheck.status -eq "none-observed" -and $g11.playlistCheck.coverage -eq "channel-fetched" -and $g11.registrable -eq $true)
  $p2d = New-PState "ps2-expired" $doneC @() $u2 "2026-11-11T04:00:00Z" ([ordered]@{ "甲" = "2026-11-11T04:00:00Z"; "乙" = "2026-11-11T04:00:00Z"; "丙" = "2026-11-11T04:00:00Z" })
  $r12 = Run-Plan @("-PlaylistStateDir", $p2d, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o12")
  $g12 = (Grp $r12.Plan "甲" "ゲームA1")[0]
  Check "取得から29日を過ぎたストア(2026-11-11T04:00Z は 29日前)は使わず、チャンネルの確認も期限切れ(check-expired)で登録可能にしない" ($g12.playlistCheck.coverage -eq "check-expired" -and $g12.registrable -eq $false)
  $p2e = New-PState "ps2-oldfetch" $doneC @() @() "2026-12-09T00:00:00Z" ([ordered]@{ "甲" = "2026-12-01T00:00:00Z"; "乙" = "2026-12-09T00:00:00Z"; "丙" = "2026-12-09T00:00:00Z" })
  $r13 = Run-Plan @("-PlaylistStateDir", $p2e, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o13")
  $g13 = (Grp $r13.Plan "甲" "ゲームA1")[0]
  Check "チャンネルの取得完了日時が対象の最新投稿日より前なら確認済みにしない(not-crawled-yet)" ($g13.playlistCheck.coverage -eq "not-crawled-yet" -and $g13.registrable -eq $false)
  $p2f = New-PState "ps2-cand" $doneC @([ordered]@{ playlistId = "PLnew0000000000000000000000000002"; streamer = "甲"; game = "ゲームA1"; status = "held"; confidence = "HIGH" }) @()
  $r14 = Run-Plan @("-PlaylistStateDir", $p2f, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o14")
  $g14 = (Grp $r14.Plan "甲" "ゲームA1")[0]
  Check "同じVTuber×ゲームの再生リスト候補があれば(held でも)C1(再生リストを優先)・自動承認しない" ($g14.classification -eq "C1" -and $g14.playlistCheck.status -eq "discovered-candidate" -and $g14.registrable -eq $false)
  $p2g = New-PState "ps2-retry" ($doneC + @{ retryStreamers = @("甲"); retryCounts = [ordered]@{ "甲" = 1 } })
  $r15 = Run-Plan @("-PlaylistStateDir", $p2g, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o15")
  Check "取得を再試行待ちのチャンネル(名前で記録)は確認済みにしない(crawl-retry-pending)" ((Grp $r15.Plan "甲" "ゲームA1")[0].playlistCheck.coverage -eq "crawl-retry-pending" -and (Grp $r15.Plan "甲" "ゲームA1")[0].registrable -eq $false)
  $p2h = New-PState "ps2-skip" ($doneC + @{ skippedChannels = @([ordered]@{ streamer = "甲"; errorType = "x"; lap = 1; at = "2026-12-09T00:00:00Z" }) })
  $r16 = Run-Plan @("-PlaylistStateDir", $p2h, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o16")
  Check "取得をスキップしたチャンネル(名前で記録)は確認済みにしない(crawl-skipped)" ((Grp $r16.Plan "甲" "ゲームA1")[0].playlistCheck.coverage -eq "crawl-skipped" -and (Grp $r16.Plan "甲" "ゲームA1")[0].registrable -eq $false)
  $p2l = New-PState "ps2-legacy" ($doneC + @{ schemaVersion = 1; retryChannelIds = @((Cid 0)) })
  $r17 = Run-Plan @("-PlaylistStateDir", $p2l, "-VerifiedVideosPath", $verP) (Join-Path $tmp "o17")
  Check "旧形式(schemaVersion 1・channelId で再試行を記録)の巡回状態も読め、再試行待ちは確認済みにしない" ((Grp $r17.Plan "甲" "ゲームA1")[0].playlistCheck.coverage -eq "crawl-retry-pending")

  # ===== 4) 審査記録 =====
  Write-Output "-- 審査記録"
  $dec = Join-Path $tmp "decisions.json"; $oD = Join-Path $tmp "od"
  $planArgs = @("-PlaylistStateDir", $psDone, "-VerifiedVideosPath", $verP, "-PlaylistVideoMapPath", $mapP, "-DecisionsPath", $dec)
  $r = Run-Plan ($planArgs + "-SaveDecisions") $oD
  $dj = Read-J $dec
  Check "審査記録が作られ、全グループが未確認で記録される" ($r.Code -eq 0 -and @($dj.groups).Count -eq $r.Plan.summary.groups -and @($dj.groups | Where-Object { $_.state -ne "unreviewed" }).Count -eq 0)
  $g1 = @($dj.groups | Where-Object { $_.streamer -eq "甲" -and $_.game -eq "ゲームA1" })[0]
  Check "記録項目(VTuber・ゲーム・動画ID・分類・根拠・信頼度・再生リスト確認・状態・ルール版・既存エントリ)がある" ($g1.groupId -and $g1.streamer -and $g1.game -and @($g1.videoIds).Count -eq 4 -and $g1.classification -and @($g1.reasons).Count -gt 0 -and $g1.confidence -and $g1.playlistCheck.status -and $g1.state -eq "unreviewed" -and $g1.ruleVersion -eq "series-rules-2" -and $null -ne $g1.PSObject.Properties["existingEntryId"])
  $gid = $g1.groupId
  # 承認
  function Decide([string]$gid, [string]$d, [string]$why, [string[]]$more = @()) { return (Run-Plan ($planArgs + @("-Action", "decide", "-GroupId", $gid, "-Decision", $d, "-Reason", $why) + $more)) }
  $x = Decide $gid "approve" "題名・話数で同一シリーズと確認"
  Check "承認を記録できる(判断理由・日時・承認時の動画構成を保存)" ($x.Code -eq 0 -and (@((Read-J $dec).groups | Where-Object { $_.groupId -eq $gid })[0].state -eq "approved") -and (@((Read-J $dec).groups | Where-Object { $_.groupId -eq $gid })[0].approvedFingerprint)) "exit=$($x.Code) state=$(@((Read-J $dec).groups | Where-Object { $_.groupId -eq $gid })[0].state) fp=$(@((Read-J $dec).groups | Where-Object { $_.groupId -eq $gid })[0].approvedFingerprint) gid=$gid n=$(@((Read-J $dec).groups).Count)"
  $eg = @((Read-J $dec).groups | Where-Object { $_.streamer -eq "甲" -and $_.game -eq "ゲームE弱" })[0]
  $x = Decide $eg.groupId "approve" "無理に承認"
  Check "E(保留)は承認できない" ($x.Code -eq 1 -and (@((Read-J $dec).groups | Where-Object { $_.groupId -eq $eg.groupId })[0].state -eq "unreviewed"))
  $c1g = @((Read-J $dec).groups | Where-Object { $_.streamer -eq "甲" -and $_.game -eq "C1ゲーム" })[0]
  Check "C1(再生リスト優先)・F(対象外)は承認できない" ((Decide $c1g.groupId "approve" "x").Code -eq 1 -and (Decide (@((Read-J $dec).groups | Where-Object { $_.game -eq "歌ゲーム" })[0].groupId) "approve" "x").Code -eq 1)
  $c2g = @((Read-J $dec).groups | Where-Object { $_.streamer -eq "甲" -and $_.game -eq "C2ゲーム" })[0]
  Check "C2 は再生リストを確認した日(playlistCheckedAt)が無いと承認できない" ((Decide $c2g.groupId "approve" "別シリーズ").Code -eq 1 -and (Decide $c2g.groupId "approve" "別シリーズ" @("-PlaylistCheckedAt", "2026-12-10")).Code -eq 0)
  $gA2 = @((Read-J $dec).groups | Where-Object { $_.streamer -eq "乙" -and $_.game -eq "ゲームA2" })[0]
  $gB = @((Read-J $dec).groups | Where-Object { $_.streamer -eq "甲" -and $_.game -eq "連番ゲーム" })[0]
  $gD = @((Read-J $dec).groups | Where-Object { $_.streamer -eq "乙" -and $_.game -eq "単発ゲーム" })[0]
  $gH = @((Read-J $dec).groups | Where-Object { $_.streamer -eq "乙" -and $_.game -eq "ゲーム版違い" -and $_.kind -like "mode*" })[0]
  $gR = @((Read-J $dec).groups | Where-Object { $_.streamer -eq "甲" -and $_.game -eq "ゲーム混在" -and $_.kind -eq "event" })[0]
  $null = Decide $gA2.groupId "approve" "A2を確認して承認"; $null = Decide $gB.groupId "approve" "連番の続き"; $null = Decide $gD.groupId "hold" "単発は様子見"; $null = Decide $gH.groupId "reject" "版違いは対象外"
  $null = Decide $gR.groupId "approve" "大会実況も主体がゲーム実況"
  $x = Decide $gid "approve" ""
  Check "判断の理由が無いと記録しない" ($x.Code -eq 1)
  # 再実行で過去の判断は上書きされない・冪等
  $hDec1 = Hash $dec
  $r = Run-Plan ($planArgs + "-SaveDecisions") $oD
  $dj2 = Read-J $dec
  $st = @{}; foreach ($g in $dj2.groups) { $st[$g.groupId] = $g.state }
  Check "再実行しても承認・保留・却下の判断は維持される" ($st[$gid] -eq "approved" -and $st[$gD.groupId] -eq "held" -and $st[$gH.groupId] -eq "rejected" -and $st[$gA2.groupId] -eq "approved")
  Check "再実行は冪等(同じ入力・同じ時刻では審査記録が変わらない・グループが増えない)" ((Hash $dec) -eq $hDec1 -and @($dj2.groups).Count -eq $r.Plan.summary.groups)
  Check "グループIDは動画が増えても変わらない設計(VTuber・ゲーム・種類で決まる)" ($gid -eq (Grp $r.Plan "甲" "ゲームA1")[0].groupId)
  # 動画が増える → 再確認
  $C.Add((NewC "甲" "ゲームA1" "【ゲームA1】冒険の旅 #5【甲/テスト】" "2026-12-08"))
  [IO.File]::WriteAllText($CP, (ConvertTo-Json -InputObject ([ordered]@{ generatedAt = "2026-12-09T14:24:00"; source = "test"; candidates = [object[]]$C.ToArray(); unknownGames = @() }) -Depth 8), $utf8)
  [IO.File]::WriteAllText($verP, (ConvertTo-Json -InputObject ([ordered]@{ checkedAt = "2026-12-10"; verified = [object[]]@($C | ForEach-Object { $_.videoId }) }) -Depth 4), $utf8)   # 追加した動画も公開確認済みにする
  $r = Run-Plan ($planArgs + "-SaveDecisions") $oD "2026-12-11T04:00:00Z"
  $ga = @((Read-J $dec).groups | Where-Object { $_.groupId -eq $gid })[0]
  Check "承認済みのグループに動画が追加されたら、再確認が必要(needsRecheck)と記録し、承認は無断で引き継がない" ($ga.needsRecheck -eq $true -and $ga.recheckReason -match "動画が変わりました" -and $ga.state -eq "approved" -and @($ga.videoIds).Count -eq 5 -and $ga.approvedFingerprint -ne $ga.fingerprint)
  # 登録案
  Write-Output "-- 登録案"
  $oE = Join-Path $tmp "oe"
  $r = Run-Plan ($planArgs + @("-Action", "emit")) $oE "2026-12-11T04:00:00Z"
  $prop = Read-J (Join-Path $oE "proposals.json")
  Check "再確認が必要な承認済みグループは登録案にしない(blocked に理由つき)" (@($prop.blocked | Where-Object { $_.groupId -eq $gid }).Count -eq 1 -and @($prop.ready | Where-Object { $_.groupId -eq $gid }).Count -eq 0)
  Check "未承認・保留・却下のグループからは登録案を作らない" (@($prop.ready | Where-Object { $_.groupId -in @($gD.groupId, $gH.groupId, $eg.groupId, $c1g.groupId) }).Count -eq 0 -and @($prop.blocked | Where-Object { $_.groupId -in @($gD.groupId, $gH.groupId, $eg.groupId) }).Count -eq 0)
  # 再承認して登録案
  $null = Decide $gid "approve" "#5 を含めて再確認"
  $r = Run-Plan ($planArgs + @("-Action", "emit")) $oE "2026-12-11T04:00:00Z"
  $prop = Read-J (Join-Path $oE "proposals.json")
  $pa1 = @($prop.ready | Where-Object { $_.groupId -eq $gid })
  Check "再承認後は新規 multi の登録案が出る(既存形式: id・title・streamer・game・genre・format=multi・videos・note・addedDate)" ($pa1.Count -eq 1 -and $pa1[0].type -eq "new-multi" -and $pa1[0].entry.format -eq "multi" -and $pa1[0].entry.id -match '^single-\d{3,}$' -and $pa1[0].entry.note -eq "専用再生リストなし" -and $pa1[0].entry.addedDate -eq "2026-12-10" -and $pa1[0].entry.title -eq "ゲームA1 配信まとめ" -and @($pa1[0].entry.videos).Count -eq 5) "n=$($pa1.Count) type=$($pa1[0].type) id=$($pa1[0].entry.id) title=$($pa1[0].entry.title) add=$($pa1[0].entry.addedDate) v=$(@($pa1[0].entry.videos).Count) note=$($pa1[0].entry.note)"
  $vd = @($pa1[0].entry.videos | ForEach-Object { $_.publishedDate })
  Check "動画は投稿日の順に並び、URL と投稿日がある" (($vd -join ",") -eq (($vd | Sort-Object) -join ",") -and @($pa1[0].entry.videos)[0].url -match '^https://www\.youtube\.com/watch\?v=vid\d{8}$')
  $pB = @($prop.ready | Where-Object { $_.groupId -eq $gB.groupId })
  Check "既存 multi への追加は、既存エントリIDと追加する動画だけを出す" ($pB.Count -eq 1 -and $pB[0].type -eq "append-to-multi" -and $pB[0].existingEntryId -eq "single-901" -and @($pB[0].addVideos).Count -eq 3)
  $pR = @($prop.ready | Where-Object { $_.groupId -eq $gR.groupId })
  Check "大会・コラボの実況は別の multi として出る(タイトルで区別)" ($pR.Count -eq 1 -and $pR[0].entry.title -match "大会・コラボ")
  $pC2 = @($prop.ready | Where-Object { $_.groupId -eq $c2g.groupId })
  Check "C2 の登録案には separateSeriesFrom・separateSeriesReason・playlistCheckedAt が付く" ($pC2.Count -eq 1 -and $pC2[0].entry.separateSeriesFrom -eq "pl-2" -and $pC2[0].entry.separateSeriesReason -and $pC2[0].entry.playlistCheckedAt -eq "2026-12-10")
  $newIds = @($prop.ready | Where-Object { $_.type -eq "new-multi" } | ForEach-Object { $_.entry.id })
  Check "新規 multi の id は既存の最大番号(single-901)の続きで重複しない" (($newIds | Select-Object -Unique).Count -eq $newIds.Count -and @($newIds | Where-Object { [int]($_ -replace 'single-', '') -le 901 }).Count -eq 0)
  $js = [IO.File]::ReadAllText((Join-Path $oE "data-standalone-additions.js.txt"), $utf8)
  Check "data-standalone.js 形式の追記用テキストが出る(本番ファイルは変更しない)" ($js -match 'format: "multi"' -and $js -match 'note: "専用再生リストなし"' -and $js -match 'id: "single-902"')
  Check "本番の登録データ(data-standalone.js・data-playlists.js)・入力は変更されない" ((Hash (Join-Path $DATA "data-standalone.js")) -eq (($h0 -split ",")[0]) -and (Hash (Join-Path $DATA "data-playlists.js")) -eq (($h0 -split ",")[1]))
  # ジャンルは GAMES が正(QUALITY-13F-3B)
  $pC2g = @($prop.ready | Where-Object { $_.groupId -eq $c2g.groupId })
  Check "新規 multi の genre は GAMES の値(登録済み再生リストの旧 genre とは違っても GAMES を使う)" ($pa1[0].entry.genre -ceq "mystery" -and $pC2g[0].entry.genre -ceq "party")
  $pa2 = @($prop.ready | Where-Object { $_.groupId -eq $gA2.groupId })
  Check "未分類のゲームは genre キーを持たない登録案になる(other を入れない・登録は止めない)" ($pa2.Count -eq 1 -and -not $pa2[0].entry.PSObject.Properties["genre"] -and ($pa2[0].entry.PSObject.Properties.Name -join ",") -ceq "id,title,streamer,game,format,videos,note,addedDate")
  $blockA2 = [regex]::Match($js, '(?s)game: "ゲームA2",.*?format: "multi"').Value
  Check "追記用テキストも未分類は genre 行なし・分類済みは genre 行あり・other なし" ($blockA2 -and $blockA2 -notmatch 'genre:' -and $js -match 'genre: "mystery",' -and $js -notmatch 'genre: "other"')
  $rv = Read-J (Join-Path $oE "genre-review.json")
  Check "未分類のゲームは要確認の記録に残る(候補は空・needs-review)" (@($rv.records | Where-Object { $_.game -ceq "ゲームA2" -and $_.status -ceq "needs-review" -and -not $_.suggestedGenre }).Count -eq 1)
  Write-Core @{ "ゲームA1" = 'genre: "no_such_genre"'; "ゲームA2" = $null; "C2ゲーム" = 'genre: 5' }
  $oE3 = Join-Path $tmp "oe3"
  $r = Run-Plan ($planArgs + @("-Action", "emit")) $oE3 "2026-12-11T04:00:00Z"
  $prop3 = Read-J (Join-Path $oE3 "proposals.json")
  $b1 = @($prop3.blocked | Where-Object { $_.groupId -eq $gid }); $b2 = @($prop3.blocked | Where-Object { $_.groupId -eq $gA2.groupId }); $b3 = @($prop3.blocked | Where-Object { $_.groupId -eq $c2g.groupId })
  Check "不正ID・型不正は未分類扱いにせず登録案にしない(理由つき)" (($b1.blockers -join " ") -match "ジャンルIDが不正" -and ($b3.blockers -join " ") -match "型が不正" -and @($prop3.ready | Where-Object { $_.groupId -in @($gid, $c2g.groupId) }).Count -eq 0)
  Check "GAMES に無いゲームは genre を省略して通さず、登録案にしない" (($b2.blockers -join " ") -match "GAMES に未登録" -and @($prop3.ready | Where-Object { $_.groupId -eq $gA2.groupId }).Count -eq 0)
  Check "既存 multi への追加(B)はジャンルを持たないので従来どおり出る" (@($prop3.ready | Where-Object { $_.groupId -eq $gB.groupId }).Count -eq 1)
  Write-Core
  Remove-Item -LiteralPath (Join-Path $DATA "data-core.js")
  $r = Run-Plan ($planArgs + @("-Action", "emit")) (Join-Path $tmp "oe4") "2026-12-11T04:00:00Z"
  Check "data-core.js が無ければ登録案を作らず停止する(other で補わない)" ($r.Code -ne 0 -and -not (Test-Path -LiteralPath (Join-Path $tmp "oe4/proposals.json")))
  Write-Core
  Remove-Item -LiteralPath (Join-Path $sb "game-genre.ps1")
  $r = Run-Plan ($planArgs + @("-Action", "emit")) (Join-Path $tmp "oe5") "2026-12-11T04:00:00Z"
  Check "game-genre.ps1 が無い配置(189 の組み立てなど)では理由を出して停止し、登録案を作らない" ($r.Code -ne 0 -and -not (Test-Path -LiteralPath (Join-Path $tmp "oe5/proposals.json")))
  Copy-Item -LiteralPath (Join-Path $repo "game-genre.ps1") -Destination $sb
  # 公開状態が未確認だと登録案は出ない
  $oE2 = Join-Path $tmp "oe2"
  $planArgsNoVer = @("-PlaylistStateDir", $psDone, "-PlaylistVideoMapPath", $mapP, "-DecisionsPath", $dec)
  $r = Run-Plan ($planArgsNoVer + @("-Action", "emit")) $oE2 "2026-12-11T04:00:00Z"
  $prop2 = Read-J (Join-Path $oE2 "proposals.json")
  Check "動画の公開状態が未確認なら承認済みでも登録案にしない" (@($prop2.ready).Count -eq 0 -and @($prop2.blocked).Count -ge 3)
  # 却下・保留の維持
  $r = Run-Plan ($planArgs + "-SaveDecisions") $oD "2026-12-12T04:00:00Z"
  $dj3 = Read-J $dec; $st3 = @{}; foreach ($g in $dj3.groups) { $st3[$g.groupId] = $g.state }
  Check "日付が進んで再実行しても held / rejected が自動で戻らない" ($st3[$gD.groupId] -eq "held" -and $st3[$gH.groupId] -eq "rejected")
  # ===== 4b) E(根拠不足)の人による承認 =====
  Write-Output "-- E の人による承認"
  $evArgs = @("-Evidence", "題名の共通部分・投稿日(12/03)・同一配信者から同一シリーズと確認", "-ConfirmSameGame", "-ConfirmSameStreamer", "-ConfirmSameSeries")
  $egv = @((Read-J $dec).groups | Where-Object { $_.groupId -eq $eg.groupId })[0]
  $two = (@($egv.videoIds)[0] + "," + @($egv.videoIds)[1])
  Check "E は根拠(-Evidence)が無いと承認できない" ((Decide $eg.groupId "approve" "確認した" @("-ApprovedVideoIds", $two, "-ConfirmSameGame", "-ConfirmSameStreamer", "-ConfirmSameSeries")).Code -eq 1)
  Check "E はゲーム・配信者・シリーズの一致確認が1つでも欠けると承認できない" ((Decide $eg.groupId "approve" "確認した" @("-Evidence", "x", "-ApprovedVideoIds", $two, "-ConfirmSameGame", "-ConfirmSameStreamer")).Code -eq 1)
  Check "E は承認する動画IDを2本以上明示しないと承認できない" ((Decide $eg.groupId "approve" "確認した" ($evArgs + @("-ApprovedVideoIds", @($egv.videoIds)[0]))).Code -eq 1 -and (Decide $eg.groupId "approve" "確認した" $evArgs).Code -eq 1)
  Check "E はグループに無い動画IDを承認対象にできない" ((Decide $eg.groupId "approve" "確認した" ($evArgs + @("-ApprovedVideoIds", ($two + ",vidNOTINGROUP")))).Code -eq 1 -and (@((Read-J $dec).groups | Where-Object { $_.groupId -eq $eg.groupId })[0].state -eq "unreviewed"))
  $x = Decide $eg.groupId "approve" "確認した" ($evArgs + @("-ApprovedVideoIds", $two))
  $egr = @((Read-J $dec).groups | Where-Object { $_.groupId -eq $eg.groupId })[0]
  Check "E は理由・根拠・動画ID・一致確認がそろえば承認でき、承認記録に保存される" ($x.Code -eq 0 -and $egr.state -eq "approved" -and @($egr.approvedVideoIds).Count -eq 2 -and $egr.approvalEvidence -match "同一シリーズ" -and $egr.confirmations.sameGame -and $egr.confirmations.sameStreamer -and $egr.confirmations.sameSeries)
  $eAmb = @((Read-J $dec).groups | Where-Object { $_.streamer -eq "乙" -and $_.game -eq "曖昧ゲーム" })[0]
  Check "共有される名前だけで一致したゲームは、連番があっても A1 にならず E:ambiguous-game になる" ($eAmb.classificationDetail -eq "E:ambiguous-game")
  $eLow = @((Read-J $dec).groups | Where-Object { $_.streamer -eq "乙" -and $_.game -eq "低一致ゲーム" })[0]
  $fG = @((Read-J $dec).groups | Where-Object { $_.game -eq "歌ゲーム" })[0]
  $lowIds = (@($eLow.videoIds)[0] + "," + @($eLow.videoIds)[1])
  Check "E:low-match と F は、人の確認の指定があっても承認できない" ((Decide $eLow.groupId "approve" "確認した" ($evArgs + @("-ApprovedVideoIds", $lowIds))).Code -eq 1 -and (Decide $fG.groupId "approve" "確認した" ($evArgs + @("-ApprovedVideoIds", (@($fG.videoIds)[0] + "," + @($fG.videoIds)[0])))).Code -eq 1)
  $ambIds = (@($eAmb.videoIds)[0] + "," + @($eAmb.videoIds)[1] + "," + @($eAmb.videoIds)[2])
  Check "E:ambiguous-game も人の確認(根拠・一致確認・動画ID)で承認できる" ((Decide $eAmb.groupId "approve" "略称のゲームを確認" ($evArgs + @("-ApprovedVideoIds", $ambIds))).Code -eq 0)
  $oEE = Join-Path $tmp "oee"
  $r = Run-Plan ($planArgs + @("-Action", "emit")) $oEE "2026-12-11T04:00:00Z"
  $propE = Read-J (Join-Path $oEE "proposals.json")
  $pE = @($propE.ready | Where-Object { $_.groupId -eq $eg.groupId })
  Check "承認された E は新規 multi の登録案になり、動画は承認した2本だけ" ($pE.Count -eq 1 -and $pE[0].type -eq "new-multi" -and @($pE[0].entry.videos).Count -eq 2 -and $pE[0].entry.format -eq "multi")
  Check "承認された E:ambiguous-game も承認した動画だけで登録案になる" (@($propE.ready | Where-Object { $_.groupId -eq $eAmb.groupId }).Count -eq 1)
  Check "未承認の E・E:low-match・F は登録案にならない" (@($propE.ready | Where-Object { $_.groupId -in @($eLow.groupId, $fG.groupId) }).Count -eq 0)
  $emitIds = @($propE.ready | ForEach-Object { if ($_.type -eq "new-multi") { $_.entry.videos | ForEach-Object { $_.url } } else { $_.addVideos | ForEach-Object { $_.url } } })
  Check "登録案の動画URLに重複がない(同一動画の重複登録なし)" (@($emitIds).Count -eq @($emitIds | Select-Object -Unique).Count)
  $rN = Run-Plan @("-PlaylistStateDir", $psNot, "-VerifiedVideosPath", $verP, "-PlaylistVideoMapPath", $mapP, "-DecisionsPath", $dec, "-Action", "emit") (Join-Path $tmp "oee2") "2026-12-11T04:00:00Z"
  $propN = Read-J (Join-Path $tmp "oee2\proposals.json")
  Check "人の承認があっても、再生リスト確認が未完了なら E は登録案にならない(blocked)" (@($propN.ready | Where-Object { $_.groupId -in @($eg.groupId, $eAmb.groupId) }).Count -eq 0 -and @($propN.blocked | Where-Object { $_.groupId -eq $eg.groupId -and ($_.blockers -join " ") -match "再生リスト" }).Count -eq 1)
  $rN2 = Run-Plan @("-PlaylistStateDir", $psDone, "-PlaylistVideoMapPath", $mapP, "-DecisionsPath", $dec, "-Action", "emit") (Join-Path $tmp "oee3") "2026-12-11T04:00:00Z"
  $propN2 = Read-J (Join-Path $tmp "oee3\proposals.json")
  Check "人の承認があっても、公開状態が未確認なら E は登録案にならない" (@($propN2.ready | Where-Object { $_.groupId -eq $eg.groupId }).Count -eq 0 -and @($propN2.blocked | Where-Object { $_.groupId -eq $eg.groupId -and ($_.blockers -join " ") -match "公開状態" }).Count -eq 1)
  # 候補内容が変わると再承認が必要
  $C.Add((NewC "甲" "ゲームE弱" "【ゲームE弱】あとから増えた動画【甲】" "2026-12-09"))
  [IO.File]::WriteAllText($CP, (ConvertTo-Json -InputObject ([ordered]@{ generatedAt = "2026-12-09T14:24:00"; source = "test"; candidates = [object[]]$C.ToArray(); unknownGames = @() }) -Depth 8), $utf8)
  [IO.File]::WriteAllText($verP, (ConvertTo-Json -InputObject ([ordered]@{ checkedAt = "2026-12-10"; verified = [object[]]@($C | ForEach-Object { $_.videoId }) }) -Depth 4), $utf8)
  $r = Run-Plan ($planArgs + "-SaveDecisions") $oD "2026-12-11T04:00:00Z"
  $egr2 = @((Read-J $dec).groups | Where-Object { $_.groupId -eq $eg.groupId })[0]
  Check "承認後に E の動画が増えたら、再確認が必要になり承認は引き継がれない" ($egr2.needsRecheck -eq $true -and $egr2.state -eq "approved")
  $r = Run-Plan ($planArgs + @("-Action", "emit")) (Join-Path $tmp "oee4") "2026-12-11T04:00:00Z"
  $propR = Read-J (Join-Path $tmp "oee4\proposals.json")
  Check "再確認が必要な E は登録案にならない" (@($propR.ready | Where-Object { $_.groupId -eq $eg.groupId }).Count -eq 0 -and @($propR.blocked | Where-Object { $_.groupId -eq $eg.groupId }).Count -eq 1)
  $null = Decide $eAmb.groupId "hold" "やはり保留"
  $r = Run-Plan ($planArgs + "-SaveDecisions") $oD "2026-12-12T04:00:00Z"
  Check "held にした E は再実行しても自動で承認に戻らない" (@((Read-J $dec).groups | Where-Object { $_.groupId -eq $eAmb.groupId })[0].state -eq "held")
  # 188C 分類の補強
  $rg = Run-Plan @("-PlaylistStateDir", $psDone) (Join-Path $tmp "oeg")
  $wp = @($rg.Plan.groups | Where-Object { $_.game -eq "ウォチパゲーム" })[0]
  Check "WATCH PARTY(同時視聴)は F(対象外)で、単発の登録対象にならない" ($wp.classification -eq "F")
  $gg = @($rg.Plan.groups | Where-Object { $_.game -eq "ガチャゲーム" })
  Check "コラボガチャは大会・コラボの種類に混ぜない(通常グループと分かれる)" ((@($gg | Where-Object { $_.kind -eq "event" }).Count -eq 1) -and (@($gg | Where-Object { $_.kind -eq "event" })[0].videoIds.Count -eq 2))
  # ===== 5) 不正な入力・書き込み禁止 =====
  Write-Output "-- 不正な入力と安全性"
  $bj = Join-Path $tmp "badcand.json"; [IO.File]::WriteAllText($bj, "{ broken", $utf8)
  $o = & $psExe @psArgs -File (Join-Path $sb "plan-series-registrations.ps1") -RssCandidatesPath $bj -DataDir $DATA 2>&1 | Out-String; $code = $LASTEXITCODE
  Check "壊れた候補JSONは安全停止(終了コード1)" ($code -eq 1)
  $dupC = [ordered]@{ candidates = @((NewC "甲" "重複ゲーム" "a #1" "2026-12-01" "pending" "MEDIUM" "bracket-exact" "vidDUP000001"), (NewC "甲" "重複ゲーム" "a #2" "2026-12-02" "pending" "MEDIUM" "bracket-exact" "vidDUP000001")) }
  $dj4 = Join-Path $tmp "dupcand.json"; [IO.File]::WriteAllText($dj4, (ConvertTo-Json -InputObject $dupC -Depth 6), $utf8)
  $o = & $psExe @psArgs -File (Join-Path $sb "plan-series-registrations.ps1") -RssCandidatesPath $dj4 -DataDir $DATA 2>&1 | Out-String
  Check "候補の動画ID重複は安全停止" ($LASTEXITCODE -eq 1)
  $noC = Join-Path $tmp "noc.json"; [IO.File]::WriteAllText($noC, "{ `"x`": 1 }", $utf8)
  $o = & $psExe @psArgs -File (Join-Path $sb "plan-series-registrations.ps1") -RssCandidatesPath $noC -DataDir $DATA 2>&1 | Out-String
  Check "candidates が無い入力は安全停止" ($LASTEXITCODE -eq 1)
  $badDec = Join-Path $tmp "baddec.json"; [IO.File]::WriteAllText($badDec, (ConvertTo-Json -InputObject ([ordered]@{ schemaVersion = 1; groups = @([ordered]@{ groupId = "sg-x"; state = "weird" }) }) -Depth 4), $utf8)
  $r = Run-Plan @("-DecisionsPath", $badDec)
  Check "不正な審査記録(state が不正)は安全停止し、書き換えない" ($r.Code -eq 1)
  $r = Run-Plan @("-DecisionsPath", (Join-Path $DATA "data-standalone.js"))
  Check "本番の登録データ・状態ファイル名への出力は拒否する" ($r.Code -eq 1)
  $r = Run-Plan @() (Join-Path $DATA "out")
  Check "読み取り専用の入力フォルダ(DataDir)の中への出力は拒否する" ($r.Code -eq 1 -and -not (Test-Path -LiteralPath (Join-Path $DATA "out")))
  Check "全工程を通して本番の登録データ・入力ファイルは不変" ((Hash (Join-Path $DATA "data-playlists.js")) -eq (($h0 -split ",")[1]) -and (Hash (Join-Path $DATA "streamer-channel-ids.json")) -eq (($h0 -split ",")[2]))
  # 登録済み情報との対応関係(registered)の記録(DISCOVER-188D)
  $djR = Read-J $dec
  $recA = @($djR.groups | Where-Object { $_.state -eq "approved" })[0]
  $recU = @($djR.groups | Where-Object { $_.state -ne "approved" -and $_.state -ne "registered" })[0]
  $xr = Run-Plan ($planArgs + @("-Action", "decide", "-GroupId", $recU.groupId, "-Decision", "registered", "-Reason", "登録した", "-RegisteredEntryIds", "single-900"))
  Check "approved 以外のグループは registered にできない" ($xr.Code -eq 1 -and (@((Read-J $dec).groups | Where-Object { $_.groupId -eq $recU.groupId })[0].state -eq $recU.state))
  $xr = Run-Plan ($planArgs + @("-Action", "decide", "-GroupId", $recA.groupId, "-Decision", "registered", "-Reason", "登録した"))
  Check "registered には登録済みの id が必要" ($xr.Code -eq 1 -and (@((Read-J $dec).groups | Where-Object { $_.groupId -eq $recA.groupId })[0].state -eq "approved"))
  $xr = Run-Plan ($planArgs + @("-Action", "decide", "-GroupId", $recA.groupId, "-Decision", "registered", "-Reason", "登録した", "-RegisteredEntryIds", "single-99999"))
  Check "registered は登録データに無い id を拒否する" ($xr.Code -eq 1 -and (@((Read-J $dec).groups | Where-Object { $_.groupId -eq $recA.groupId })[0].state -eq "approved"))
  $xr = Run-Plan ($planArgs + @("-Action", "decide", "-GroupId", $recA.groupId, "-Decision", "registered", "-Reason", "登録した"))
  $xr = Run-Plan ($planArgs + @("-Action", "decide", "-GroupId", $recA.groupId, "-Decision", "registered", "-Reason", "登録した", "-RegisteredEntryIds", "single-900"))
  $rr = @((Read-J $dec).groups | Where-Object { $_.groupId -eq $recA.groupId })[0]
  Check "approved のグループを registered として記録できる(id・日時・理由・承認時の構成を保存)" ($xr.Code -eq 0 -and $rr.state -eq "registered" -and @($rr.registeredEntryIds) -contains "single-900" -and $rr.registeredAt -and $rr.stateReason -eq "登録した" -and $rr.approvedFingerprint)
  $hReg = Hash $dec
  $null = Run-Plan ($planArgs + "-SaveDecisions") $oD
  $rr2 = @((Read-J $dec).groups | Where-Object { $_.groupId -eq $recA.groupId })[0]
  Check "再実行しても registered は維持される(自動で戻らない)" ($rr2.state -eq "registered" -and @($rr2.registeredEntryIds) -contains "single-900")
  # dry-run: -SaveDecisions なしでは審査記録を書かない
  $dnew = Join-Path $tmp "newdec.json"
  $r = Run-Plan @("-DecisionsPath", $dnew) (Join-Path $tmp "odry")
  Check "-SaveDecisions を付けない plan は審査記録を作らない" ($r.Code -eq 0 -and -not (Test-Path -LiteralPath $dnew))
}
finally { if (-not $env:KEEP_TEST_TMP) { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue } else { Write-Output "tmp kept: $tmp" } }
Write-Output ""
Write-Output "結果: PASS $($script:pass) / FAIL $($script:fail)"
if ($script:fail -gt 0) { exit 1 }
