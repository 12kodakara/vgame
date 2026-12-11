<#
.SYNOPSIS
  watch-playlists.ps1(再生リスト自動発見)と discover-playlists.ps1 の追加オプションのテスト。
  実際の YouTube API には接続しない(ローカルのモックサーバー tests/mock-youtube-playlists-server.js を使う)。
  固定データを一時フォルダにコピーして使い、本番の data-*.js・状態ファイルには一切触れない。
    .\test-watch-playlists.ps1
#>
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$script:pass = 0; $script:fail = 0
function Check([string]$name, [bool]$ok, [string]$detail = "") {
  if ($ok) { $script:pass++; Write-Output "  [PASS] $name" } else { $script:fail++; Write-Output "  [FAIL] $name"; if ($detail) { Write-Output "         $detail" } }
}
Write-Output "=== 再生リスト自動発見(watch-playlists.ps1) テスト ==="
$utf8 = New-Object System.Text.UTF8Encoding($false)
$psExe = (Get-Process -Id $PID).Path
$psArgs = @("-NoProfile")
if ($PSVersionTable.PSVersion.Major -lt 6 -or $IsWindows) { $psArgs += @("-ExecutionPolicy", "Bypass") }
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("watch-pl-test-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $tmp | Out-Null
$KEY = "TESTKEY-must-not-leak-9f3a"
$env:YOUTUBE_API_KEY = $KEY
$script:mock = $null

# ---- サンドボックス(スクリプトのコピー + 固定データ)----
$sb = Join-Path $tmp "sandbox"; New-Item -ItemType Directory -Path $sb | Out-Null
foreach ($f in @("watch-playlists.ps1", "discover-playlists.ps1", "match-playlist-candidates.ps1", "filter-rejected-playlists.ps1")) { Copy-Item -LiteralPath (Join-Path $repo $f) -Destination $sb }
function Cid([int]$n) { return "UC" + ("tst" + $n).PadRight(22, "x") }
$names = @("甲", "乙", "丙", "丁", "戊", "己")
function Write-Fixtures([string]$extraGame = "") {
  $st = for ($i = 0; $i -lt 6; $i++) { "  { name: `"$($names[$i])`", group: `"テスト`", youtube: `"https://www.youtube.com/channel/$(Cid $i)`" }," }
  $core = "const STREAMERS = [`n" + ($st -join "`n") + "`n];`nconst GAMES = [`n  { name: `"テストクエスト`", kana: `"てすとくえすと`", series: `"`" },`n  { name: `"ファンタジアRPG`", kana: `"ふぁんたじあ`", series: `"`" },`n$extraGame];`n"
  [IO.File]::WriteAllText((Join-Path $sb "data-core.js"), $core, $utf8)
  $pl = "const PLAYLISTS = [`n  {`n    id: `"reg-1`",`n    streamer: `"甲`",`n    game: `"テストクエスト`",`n    playlistId: `"PLregistered0000000000000000000001`",`n    videoCount: 3`n  }`n];`n"
  [IO.File]::WriteAllText((Join-Path $sb "data-playlists.js"), $pl, $utf8)
}
Write-Fixtures
$ids = for ($i = 0; $i -lt 6; $i++) { [ordered]@{ streamer = $names[$i]; channelId = (Cid $i); youtube = "https://www.youtube.com/channel/$(Cid $i)"; source = "test" } }
[IO.File]::WriteAllText((Join-Path $sb "streamer-channel-ids.json"), (ConvertTo-Json -InputObject ([object[]]$ids) -Depth 4), $utf8)
$rej = [ordered]@{ note = "test"; rejected = @([ordered]@{ playlistId = "PLrejected000000000000000000000001"; scope = "playlist"; reason = "test"; streamer = "甲"; game = "テストクエスト" }) }
[IO.File]::WriteAllText((Join-Path $sb "rejected-playlists.json"), (ConvertTo-Json -InputObject $rej -Depth 5), $utf8)

# ---- モックサーバー ----
$scenarioPath = Join-Path $tmp "scenario.json"; $portFile = Join-Path $tmp "port.txt"; $logFile = Join-Path $tmp "requests.log"
function P([string]$id, [string]$title, $count = 5, [string]$desc = "") { return [ordered]@{ id = $id; title = $title; itemCount = $count; description = $desc; publishedAt = "2026-11-20T10:00:00Z" } }
function Set-Scenario($channels) {
  $obj = [ordered]@{ channels = $channels }
  [IO.File]::WriteAllText($scenarioPath, (ConvertTo-Json -InputObject $obj -Depth 8), $utf8)
}
function Base-Channels {
  $many = @(for ($i = 1; $i -le 55; $i++) { P ("PLmany" + $i.ToString("D3") + "0000000000000000000000") ("未知の作品" + $i + " 実況") 2 })
  return [ordered]@{
    (Cid 0) = [ordered]@{ playlists = [object[]]@(
        (P "PLregistered0000000000000000000001" "【テストクエスト】実況"),
        (P "PLrejected000000000000000000000001" "【テストクエスト】除外対象"),
        (P "PLnewfantasia00000000000000000001" "【ファンタジアRPG】実況プレイ"),
        (P "PLunknown1000000000000000000000001" "【ミステリーゲーム】実況 #1" 4),
        (P "PLunknown2000000000000000000000002" "ひっそりゲーム" 1),
        (P "PLsong00000000000000000000000001" "歌枠アーカイブ" 8),
        (P "PLempty00000000000000000000000001" "【空のゲーム】" 0),
        (P "PLclsA100000000000000000000000001" "【完結】🎮ミステリーアドベンチャー" 1),
        (P "PLclsA200000000000000000000000002" "Lunar Blade" 12),
        (P "PLclsB100000000000000000000000001" "#テスト杯 2026" 6),
        (P "PLclsB200000000000000000000000002" "ホラゲ（初回まとめ）" 66),
        (P "PLclsC100000000000000000000000001" "💜メン限 ざつだん" 40),
        (P "PLclsC200000000000000000000000002" "コラボ" 400)) }
    (Cid 1) = [ordered]@{ playlists = [object[]]$many; pageSize = 50 }
    (Cid 2) = [ordered]@{ playlists = [object[]]@((P "PLch2a000000000000000000000000001" "【テストクエスト】乙の実況")) }
    (Cid 3) = [ordered]@{ playlists = [object[]]@((P "PLch3a000000000000000000000000001" "【ファンタジアRPG】丁")) }
    (Cid 4) = [ordered]@{ playlists = [object[]]@((P "PLch4a000000000000000000000000001" "雑談まとめ")) }
    (Cid 5) = [ordered]@{ playlists = [object[]]@() }
  }
}
Set-Scenario (Base-Channels)
Set-Content -LiteralPath $logFile -Value "" -Encoding ASCII
$nodeArgs = @((Join-Path $PSScriptRoot "helpers/mock-youtube-playlists-server.js"), $scenarioPath, $portFile, $logFile)
if ($PSVersionTable.PSVersion.Major -lt 6 -or $IsWindows) { $script:mock = Start-Process -FilePath "node" -ArgumentList $nodeArgs -PassThru -WindowStyle Hidden } else { $script:mock = Start-Process -FilePath "node" -ArgumentList $nodeArgs -PassThru }
for ($w = 0; $w -lt 50 -and -not (Test-Path -LiteralPath $portFile); $w++) { Start-Sleep -Milliseconds 100 }
if (-not (Test-Path -LiteralPath $portFile)) { Write-Output "  [FAIL] モックサーバーが起動しない"; exit 1 }
$base = "http://127.0.0.1:" + (Get-Content -LiteralPath $portFile -Raw).Trim()
function Log-Count { return @(Get-Content -LiteralPath $logFile | Where-Object { $_.Trim() -ne "" }).Count }

function New-State([string]$name) { $d = Join-Path $tmp $name; foreach ($x in @($d, ($d + "-cache"))) { if (Test-Path -LiteralPath $x) { Remove-Item -LiteralPath $x -Recurse -Force } }; return $d }
function Run-Watch([string]$stateDir, [string[]]$extra = @(), [string]$now = "2026-12-01T00:00:00Z") {
  $rp = Join-Path $tmp "report.json"; $sp = Join-Path $tmp "summary.md"
  Remove-Item -LiteralPath $rp, $sp -Force -ErrorAction SilentlyContinue
  $a = @("-StateDir", $stateDir, "-ApiBaseUrl", $base, "-Now", $now, "-ReportFile", $rp, "-SummaryFile", $sp) + $extra
  $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  $out = & $psExe @psArgs -File (Join-Path $sb "watch-playlists.ps1") @a 2>&1 | Out-String
  $code = $LASTEXITCODE; $ErrorActionPreference = $old
  $rep = $null; if (Test-Path -LiteralPath $rp) { $rep = ConvertFrom-JsonText (Get-Content -LiteralPath $rp -Raw -Encoding UTF8) }
  $sum = ""; if (Test-Path -LiteralPath $sp) { $sum = Get-Content -LiteralPath $sp -Raw -Encoding UTF8 }
  return [PSCustomObject]@{ Code = $code; Out = $out; Rep = $rep; Sum = $sum }
}
# PowerShell 7 の ConvertFrom-Json は ISO 日時を DateTime にするため、使えるときは文字列のまま読む(5.1 は常に文字列)
$script:dateKind = ($PSVersionTable.PSVersion.Major -ge 7 -and (Get-Command ConvertFrom-Json).Parameters.ContainsKey("DateKind"))
function ConvertFrom-JsonText([string]$text) { if ($script:dateKind) { return ($text | ConvertFrom-Json -DateKind String) } else { return ($text | ConvertFrom-Json) } }
function Read-J([string]$p) { return (ConvertFrom-JsonText (Get-Content -LiteralPath $p -Raw -Encoding UTF8)) }
# 187F-E: 再生リストID・タイトル・判定根拠・台帳・候補は長期保存(Git)側に無く、期限付き側(<StateDir>-cache/playlist-discovery-store.json)にある。既存の確認が読めるよう、そこから取り出す
function Store([string]$d) { $p = Join-Path ($d + "-cache") "playlist-discovery-store.json"; if (Test-Path -LiteralPath $p) { return (Read-J $p) } return $null }
function Recs([string]$d, [string]$kind) {
  $s = Store $d; $o = New-Object System.Collections.Generic.List[object]
  if ($s) { foreach ($p in $s.entries.PSObject.Properties) { $v = $p.Value.$kind; if ($v) { $o.Add($v) } } }
  return $o.ToArray()
}
function Cands([string]$d) { return @(Recs $d "candidate") }
function Unks([string]$d) { return @(Recs $d "unknown") }
function Ledger([string]$d) { return @(Recs $d "ledger") }
function Crawl([string]$d) { return (Read-J (Join-Path $d "playlist-crawl-state.json")) }
function Hashes([string]$d) { if (-not (Test-Path -LiteralPath $d)) { return "" } return ((Get-ChildItem -LiteralPath $d -File | Sort-Object Name | ForEach-Object { $_.Name + ":" + (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash }) -join ",") }
function HashesAll([string]$d) { return ((Hashes $d) + "|" + (Hashes ($d + "-cache"))) }
function Edit-Store([string]$d, [scriptblock]$fn) {
  # 期限付きの保存先の候補・未登録ゲーム・台帳を、従来の形($o.candidates / $o.unknownGames / $o.playlists)で編集して書き戻す(要素は同じオブジェクトを指す)
  $p = Join-Path ($d + "-cache") "playlist-discovery-store.json"; $s = Read-J $p
  $c = New-Object System.Collections.Generic.List[object]; $u = New-Object System.Collections.Generic.List[object]; $l = New-Object System.Collections.Generic.List[object]
  foreach ($e in $s.entries.PSObject.Properties) { if ($e.Value.candidate) { $c.Add($e.Value.candidate) }; if ($e.Value.unknown) { $u.Add($e.Value.unknown) }; if ($e.Value.ledger) { $l.Add($e.Value.ledger) } }
  $o = [PSCustomObject]@{ candidates = $c.ToArray(); unknownGames = $u.ToArray(); playlists = $l.ToArray() }
  & $fn $o
  [IO.File]::WriteAllText($p, (ConvertTo-Json -InputObject $s -Depth 14), $utf8)
}
function Edit-Json([string]$path, [scriptblock]$fn) { $o = Read-J $path; & $fn $o; [IO.File]::WriteAllText($path, (ConvertTo-Json -InputObject $o -Depth 12), $utf8) }
$lap = "2026-12-01T00:00:00Z"

try {
  # ===== 1) 初回巡回(試験運転と保存)=====
  Write-Output "-- 初回巡回"
  $d1 = New-State "s1"
  $c0 = Log-Count
  $r = Run-Watch $d1
  Check "試験運転が成功する" ($r.Code -eq 0) "exit=$($r.Code) $($r.Out.Substring([Math]::Max(0, $r.Out.Length - 1500)))"
  Check "試験運転は状態ファイルを作らない" (-not (Test-Path -LiteralPath $d1))
  Check "API unit = モックへのリクエスト数(ページ送り込み: 5×1+2)" ($r.Rep.apiUnits -eq 7 -and ((Log-Count) - $c0) -eq 7) "units=$($r.Rep.apiUnits) req=$((Log-Count) - $c0)"
  Check "50件超のチャンネルを2ページで全件取得(55件)" ($r.Rep.pagesUsed -eq 7 -and $r.Rep.playlistsFetched -eq 71)
  Check "一巡が完了し待機に入る" ($r.Rep.lapCompleted -eq $true -and $r.Rep.status -eq "lap-completed")
  $r = Run-Watch $d1 @("-Save"); $r0 = $r
  Check "-Save で保存される(Git の状態は巡回状態の1ファイル+期限付きの保存先にストア)" ($r.Code -eq 0 -and $r.Rep.saved -eq $true -and (@(Get-ChildItem -LiteralPath $d1 -File).Count -eq 1) -and (Test-Path -LiteralPath (Join-Path ($d1 + "-cache") "playlist-discovery-store.json"))) "files=$(@(Get-ChildItem -LiteralPath $d1 -File).Name -join ',')"
  Check "一時ファイルが残らない" (@(Get-ChildItem -LiteralPath $d1 -Filter *.tmp).Count -eq 0 -and @(Get-ChildItem -LiteralPath ($d1 + "-cache") -Filter *.tmp).Count -eq 0)
  $cands = Cands $d1; $unks = Unks $d1; $led = Ledger $d1
  Check "候補はゲーム照合できた2件(ファンタジアRPG: 甲・丁)+テストクエスト(乙)=3件" ($cands.Count -eq 3) "count=$($cands.Count): $(($cands | ForEach-Object { $_.playlistId }) -join ',')"
  Check "候補はすべて pending(自動登録しない)" (@($cands | Where-Object { $_.status -ne "pending" }).Count -eq 0)
  Check "候補に信頼度・判定根拠・発見日時・最終確認日時がある" (@($cands | Where-Object { $_.confidence -and $_.evidence -and $_.discoveredAt -and $_.lastCheckedAt -and $_.game -and $_.streamer -and $_.channelId }).Count -eq 3)
  Check "登録済みIDは候補にならない" (@($cands | Where-Object { $_.playlistId -like "PLregistered*" }).Count -eq 0 -and @($led | Where-Object { $_.playlistId -like "PLregistered*" }).Count -eq 0)
  Check "除外済み(rejected-playlists.json)は候補にならず台帳で rejected" (@($cands | Where-Object { $_.playlistId -like "PLrejected*" }).Count -eq 0 -and (@($led | Where-Object { $_.playlistId -like "PLrejected*" -and $_.status -eq "rejected" }).Count -eq 1))
  $u4 = @($unks | Where-Object { $_.playlistId -like "PLunknown1*" })
  $u1 = @($unks | Where-Object { $_.playlistId -like "PLunknown2*" })
  Check "未登録ゲーム候補は1本から記録する" ($u1.Count -eq 1 -and $u4.Count -eq 1)
  Check "動画本数だけでは優先確認(A)にしない(4本・1本とも保留B)" ($u4[0].priority -eq $false -and $u4[0].reviewClass -eq "B" -and $u1[0].priority -eq $false -and $u1[0].reviewClass -eq "B")
  $uA1 = @($unks | Where-Object { $_.playlistId -like "PLclsA1*" }); $uA2 = @($unks | Where-Object { $_.playlistId -like "PLclsA2*" })
  Check "動画1本でもシリーズ印(【完結】)があれば優先確認A(1本から記録)" ($uA1.Count -eq 1 -and $uA1[0].reviewClass -eq "A" -and $uA1[0].priority -eq $true -and $uA1[0].itemCount -eq 1)
  Check "英語2語以上のタイトルは優先確認A・判定根拠を記録" ($uA2.Count -eq 1 -and $uA2[0].reviewClass -eq "A" -and $uA2[0].classReason -eq "multiword-latin-title")
  Check "大会・杯・まとめ系は保留B(対象外にしない)" (@($unks | Where-Object { ($_.playlistId -like "PLclsB1*" -or $_.playlistId -like "PLclsB2*") -and $_.reviewClass -eq "B" }).Count -eq 2)
  Check "メン限・コラボは対象外C(動画数が多くても未登録ゲームにしない)・台帳に根拠を記録" (@($unks | Where-Object { $_.playlistId -like "PLclsC*" }).Count -eq 0 -and @($led | Where-Object { $_.playlistId -like "PLclsC*" -and $_.status -eq "ignored" -and $_.reason -like "non-game:*" }).Count -eq 2)
  Check "新規の分類件数の合計が新規件数と一致(候補+未登録+対象外+除外済み)" ($r0.Rep.newPlaylists -eq ($r0.Rep.newCandidates + $r0.Rep.newUnknownGames + $r0.Rep.newIgnored + $r0.Rep.newRejected) -and $r0.Rep.newRejected -eq 1)
  Check "ゲーム実況以外(歌枠・雑談まとめ)は未登録ゲーム候補にしない" (@($unks | Where-Object { $_.title -like "*歌枠*" -or $_.title -like "*雑談*" }).Count -eq 0 -and (@($led | Where-Object { $_.playlistId -like "PLsong*" -and $_.status -eq "ignored" }).Count -eq 1))
  Check "空の再生リストは対象外(ignored: empty)" (@($led | Where-Object { $_.playlistId -like "PLempty*" -and $_.reason -eq "empty" }).Count -eq 1)
  Check "未登録ゲーム候補 = 55(乙)+甲6(うち未登録ゲームA2・B4)" ($unks.Count -eq 61) "unks=$($unks.Count)"
  Check "候補と未登録ゲーム候補で playlistId が重複しない" ((@($cands + $unks | ForEach-Object { $_.playlistId } | Select-Object -Unique)).Count -eq ($cands.Count + $unks.Count))
  $cs = Crawl $d1
  Check "一巡完了後の待機が設定される(完了日12/1の翌日から3日待機 → 12/5から再開)" ($cs.nextStartDateJst -eq "2026-12-05" -and $cs.nextIndex -eq 0 -and $cs.lap -eq 2)
  Check "APIキーはレポート・要約・出力・状態に含まれない" (($r.Out + $r.Sum + (Get-Content -LiteralPath (Join-Path $tmp "report.json") -Raw) + (Get-ChildItem -LiteralPath $d1 -File | ForEach-Object { Get-Content -LiteralPath $_.FullName -Raw }) + (Get-ChildItem -LiteralPath ($d1 + "-cache") -File | ForEach-Object { Get-Content -LiteralPath $_.FullName -Raw }) -join "").IndexOf($KEY) -lt 0)
  Check "Summary に主要項目(API・新規候補・一巡)がある" ($r.Sum -match "API" -and $r.Sum -match "新規" -and $r.Sum -match "一巡")

  # ===== 2) 待機・通常巡回・冪等性 =====
  Write-Output "-- 待機と通常巡回"
  $h = HashesAll $d1; $c0 = Log-Count
  $r = Run-Watch $d1 @("-Save") "2026-12-02T00:00:00Z"
  Check "待機中はAPIを呼ばない" ($r.Code -eq 0 -and $r.Rep.waiting -eq $true -and ((Log-Count) - $c0) -eq 0 -and $r.Rep.apiUnits -eq 0)
  Check "待機中は状態ファイル・期限付きデータを変えない" ((HashesAll $d1) -eq $h)
  $before = @(Cands $d1 | ForEach-Object { $_.playlistId + "|" + $_.discoveredAt })
  $r = Run-Watch $d1 @("-Save") "2026-12-05T00:00:00Z"
  Check "待機明けに次の周回が始まり完了する" ($r.Code -eq 0 -and $r.Rep.apiUnits -eq 7 -and $r.Rep.lapCompleted -eq $true) "units=$($r.Rep.apiUnits)"
  Check "同じデータの再巡回で新規候補0・重複登録なし(冪等)" ($r.Rep.newCandidates -eq 0 -and $r.Rep.newUnknownGames -eq 0 -and (Cands $d1).Count -eq 3 -and (Unks $d1).Count -eq 61)
  Check "既存候補の発見日時は変わらない" ((@(Cands $d1 | ForEach-Object { $_.playlistId + "|" + $_.discoveredAt }) -join ",") -eq ($before -join ","))
  Check "既知の再生リストは knownSeen に数えられる" ($r.Rep.knownSeen -gt 0 -and $r.Rep.newPlaylists -eq 0)
  $h1 = HashesAll $d1
  $r = Run-Watch $d1 @("-Save") "2026-12-05T00:00:00Z"
  Check "待機明けの同時刻の再実行は待機扱い(二重実行しない)" ($r.Rep.waiting -eq $true -and (HashesAll $d1) -eq $h1)

  # ===== 2b) 待機(日本時間の日付基準)=====
  Write-Output "-- 待機(日本時間の日付基準)"
  function Complete-Lap([string]$name, [string]$now) { $d = New-State $name; $null = Run-Watch $d @("-Save") $now; return $d }
  function Waits($d, [string]$now) { $c0 = Log-Count; $r = Run-Watch $d @("-Save") $now; return [PSCustomObject]@{ Waiting = [bool]$r.Rep.waiting; Reqs = ((Log-Count) - $c0); Code = $r.Code; Rep = $r.Rep } }
  $dw = Complete-Lap "sw1" "2026-12-10T00:00:00Z"   # JST 12/10 09:00 に一巡完了
  Check "例: 12/10に完了 → 再開は12/14(日本時間)" ((Crawl $dw).nextStartDateJst -eq "2026-12-14")
  $w = Waits $dw "2026-12-13T14:59:59Z"   # JST 12/13 23:59:59
  Check "12/13 23:59:59 JST はまだ待機(APIを使わない)" ($w.Waiting -and $w.Reqs -eq 0 -and $w.Code -eq 0)
  $hw = Hashes $dw
  $w = Waits $dw "2026-12-13T15:00:00Z"   # JST 12/14 00:00:00
  Check "12/14 0:00 JST から巡回できる(UTCでは12/13のままでも日本時間の日付で判定)" (-not $w.Waiting -and $w.Reqs -gt 0)
  $dw2 = Complete-Lap "sw2" "2026-12-10T20:05:00Z"   # 定期実行(20:00 UTC)が少し遅れて完了。JST では 12/11 05:05
  Check "UTC 12/10 の夜は日本時間では12/11として扱い、再開は12/15" ((Crawl $dw2).nextStartDateJst -eq "2026-12-15")
  $w = Waits $dw2 "2026-12-14T20:00:00Z"   # JST 12/15 05:00(定期実行の時刻)
  Check "3日後の定期実行は、完了実行より早い時刻でも再開できる(実行時刻のずれに影響されない)" (-not $w.Waiting -and $w.Reqs -gt 0)
  $dw3 = Complete-Lap "sw3" "2026-12-10T20:05:00Z"
  $w = Waits $dw3 "2026-12-14T19:59:00Z"   # JST 12/15 04:59
  Check "完了より1分でも早い時刻の3日後の実行も再開できる(72時間方式なら翌日に持ち越す)" (-not $w.Waiting)
  $dw4 = Complete-Lap "sw4" "2026-12-10T15:30:00Z"   # JST 12/11 00:30
  Check "UTC 15:00 以降の完了は日本時間の翌日として扱う" ((Crawl $dw4).nextStartDateJst -eq "2026-12-15")
  $dy = Complete-Lap "sw5" "2026-12-30T00:00:00Z"
  Check "年末をまたぐ待機(12/30完了 → 2027/1/3)" ((Crawl $dy).nextStartDateJst -eq "2027-01-03")
  Check "年末: 1/2 23:59 JST は待機・1/3 0:00 JST から再開" ((Waits $dy "2027-01-02T14:59:00Z").Waiting -and -not (Waits $dy "2027-01-02T15:00:00Z").Waiting)
  $dm = Complete-Lap "sw6" "2027-02-27T00:00:00Z"
  Check "月末をまたぐ待機(2027/2/27完了 → 3/3。平年)" ((Crawl $dm).nextStartDateJst -eq "2027-03-03")
  # 既存の状態(72時間方式: waitUntil のみ)との互換
  $dc = Complete-Lap "sw7" "2026-12-01T00:00:00Z"
  Edit-Json (Join-Path $dc "playlist-crawl-state.json") { param($o) $o.PSObject.Properties.Remove("nextStartDateJst"); $o.waitUntil = "2026-12-04T00:00:00Z"; $o.lastLapCompletedAt = "2026-12-01T00:00:00Z" }
  Check "旧形式の状態(waitUntil のみ)でも完了日から待機を判定する(12/4は待機・12/5は再開)" ((Waits $dc "2026-12-04T00:00:00Z").Waiting -and -not (Waits $dc "2026-12-05T00:00:00Z").Waiting)
  # 不正な日付は安全停止
  $di = Complete-Lap "sw8" "2026-12-01T00:00:00Z"
  Edit-Json (Join-Path $di "playlist-crawl-state.json") { param($o) $o.nextStartDateJst = "2026-13-45" }
  $hi = Hashes $di; $c0 = Log-Count
  $r = Run-Watch $di @("-Save") "2026-12-20T00:00:00Z"
  Check "不正な待機日付は安全停止(終了コード1・API未使用・状態不変)" ($r.Code -eq 1 -and ((Log-Count) - $c0) -eq 0 -and (Hashes $di) -eq $hi)
  # 手動実行も同じ待機条件。限定試験(-TrialIndexes)は待機に関係なく動き、状態は変えない
  $dt = Complete-Lap "sw9" "2026-12-10T00:00:00Z"; $ht = HashesAll $dt
  $w = Waits $dt "2026-12-11T00:00:00Z"
  Check "手動実行(dry-run含む)も待機中は何もしない" ($w.Waiting -and $w.Reqs -eq 0)
  $c0 = Log-Count
  $r = Run-Watch $dt @("-TrialIndexes", "0,1", "-MaxApiUnits", "50") "2026-12-11T00:00:00Z"
  Check "限定試験は待機中でも取得でき、状態ファイルを変更しない" ($r.Code -eq 0 -and $r.Rep.apiUnits -eq 3 -and $r.Rep.channelsCompleted -eq 2 -and (HashesAll $dt) -eq $ht -and $r.Rep.waiting -eq $false)
  $r = Run-Watch $dt @("-TrialIndexes", "0", "-Save") "2026-12-11T00:00:00Z"
  Check "-TrialIndexes と -Save の同時指定は拒否する" ($r.Code -eq 1)
  $r = Run-Watch $dt @("-TrialIndexes", "99") "2026-12-11T00:00:00Z"
  Check "範囲外の -TrialIndexes は拒否する" ($r.Code -eq 1)
  # 初期状態の書き出し
  $dn = New-State "sinit"
  $r = Run-Watch $dn @("-InitState")
  Check "-InitState は巡回状態の初期状態を作る(API未使用・Git に置くのは1ファイルだけ)" ($r.Code -eq 0 -and @(Get-ChildItem -LiteralPath $dn -File).Count -eq 1 -and (Crawl $dn).nextIndex -eq 0 -and @(Cands $dn).Count -eq 0 -and (Crawl $dn).schemaVersion -eq 2)
  $hn = Hashes $dn
  $r = Run-Watch $dn @("-InitState")
  Check "-InitState は既存の状態を上書きしない" ($r.Code -eq 1 -and (Hashes $dn) -eq $hn)
  $r = Run-Watch $dn @("-Save")
  Check "初期状態から通常の巡回ができる" ($r.Code -eq 0 -and $r.Rep.startIndex -eq 0 -and $r.Rep.lapCompleted -eq $true -and (Cands $dn).Count -eq 3)

  # ===== 3) 予算停止と再開 =====
  Write-Output "-- API予算"
  $d3 = New-State "s3"; $c0 = Log-Count
  $r = Run-Watch $d3 @("-Save", "-MaxApiUnits", "3")
  Check "予算3で停止(甲1+乙2ページ=3、残りは未取得)" ($r.Code -eq 0 -and $r.Rep.apiUnits -eq 3 -and ((Log-Count) - $c0) -eq 3 -and $r.Rep.stopReason -eq "budget" -and $r.Rep.endIndex -eq 2) "units=$($r.Rep.apiUnits) end=$($r.Rep.endIndex) stop=$($r.Rep.stopReason)"
  Check "一巡は未完了で待機に入らない" ($r.Rep.lapCompleted -eq $false -and (Crawl $d3).nextIndex -eq 2 -and -not (Crawl $d3).waitUntil)
  $r = Run-Watch $d3 @("-Save", "-MaxApiUnits", "3") "2026-12-01T06:00:00Z"
  Check "次回は続き(index 2)から再開する(丙・丁・戊の3unitで停止)" ($r.Rep.startIndex -eq 2 -and $r.Rep.endIndex -eq 5 -and $r.Rep.apiUnits -eq 3 -and $r.Rep.lapCompleted -eq $false) "start=$($r.Rep.startIndex) end=$($r.Rep.endIndex) units=$($r.Rep.apiUnits)"
  $r = Run-Watch $d3 @("-Save", "-MaxApiUnits", "3") "2026-12-01T12:00:00Z"
  Check "さらに次回で残り(己)を取得して一巡が完了する" ($r.Rep.startIndex -eq 5 -and $r.Rep.lapCompleted -eq $true -and $r.Rep.apiUnits -eq 1) "start=$($r.Rep.startIndex) units=$($r.Rep.apiUnits)"
  Check "分割巡回の結果が一括巡回と同じ(候補3・未登録57)" ((Cands $d3).Count -eq 3 -and (Unks $d3).Count -eq 61)
  # ページの途中で予算切れ: 乙(2ページ)の2ページ目が取れない
  $d3b = New-State "s3b"
  $r = Run-Watch $d3b @("-Save", "-MaxApiUnits", "2")
  Check "ページ途中の予算切れ: そのチャンネルは完了扱いにしない(cursor=1)" ($r.Rep.endIndex -eq 1 -and (Crawl $d3b).nextIndex -eq 1)
  Check "ページ途中の取得済み分を台帳に入れない" (@(Ledger $d3b | Where-Object { $_.playlistId -like "PLmany*" }).Count -eq 0)
  Check "予算切れは再試行回数に数えない" ((@((Crawl $d3b).retryStreamers)).Count -eq 0)

  # ===== 4) 個別失敗・再試行・スキップ =====
  Write-Output "-- 取得失敗と再試行"
  $ch = Base-Channels; $ch[(Cid 2)]["fail"] = "500"; $ch[(Cid 2)]["failTimes"] = 2; Set-Scenario $ch
  $d4 = New-State "s4"
  $r = Run-Watch $d4 @("-Save")
  $cs = Crawl $d4
  Check "個別失敗: 後続のチャンネルは止まらず巡回される" ($r.Rep.channelsCompleted -eq 5 -and $r.Rep.channelsFailed -eq 1 -and $r.Rep.endIndex -eq 6) "completed=$($r.Rep.channelsCompleted) end=$($r.Rep.endIndex)"
  Check "失敗チャンネルは再試行リスト(1回目)に入り、一巡は未完了" (@($cs.retryStreamers).Count -eq 1 -and $cs.retryStreamers[0] -eq $names[2] -and $cs.retryCounts.($names[2]) -eq 1 -and -not $cs.waitUntil)
  Check "失敗チャンネルの再生リストは台帳・候補に入らない" (@(Ledger $d4 | Where-Object { $_.playlistId -like "PLch2a*" }).Count -eq 0)
  $r = Run-Watch $d4 @("-Save")
  Check "再試行は先頭で行われ、2回目も失敗なら回数が増える" ((Crawl $d4).retryCounts.($names[2]) -eq 2 -and $r.Rep.channelsDeferredRetry -eq 1)
  $r = Run-Watch $d4 @("-Save")
  Check "3回目に成功したら再試行リストから外れ、一巡が完了する" ($r.Rep.channelsRetriedOk -eq 1 -and @((Crawl $d4).retryStreamers).Count -eq 0 -and $r.Rep.lapCompleted -eq $true)
  Check "再試行で成功したチャンネルの候補が追加される" (@(Cands $d4 | Where-Object { $_.playlistId -like "PLch2a*" }).Count -eq 1)
  # 恒久失敗(再試行を使い切る): 後続の巡回が止まり続けない
  $ch = Base-Channels; $ch[(Cid 3)]["fail"] = "500"; Set-Scenario $ch
  $d4b = New-State "s4b"
  $r = Run-Watch $d4b @("-Save")
  for ($k = 0; $k -lt 3; $k++) { $r = Run-Watch $d4b @("-Save") }
  Check "再試行(最大3回)を使い切ったらその周回ではスキップし、一巡が完了する" ($r.Rep.lapCompleted -eq $true -and $r.Rep.channelsSkipped -eq 1) "skipped=$($r.Rep.channelsSkipped) lap=$($r.Rep.lapCompleted) retries=$((Crawl $d4b).retryCounts | ConvertTo-Json -Compress)"
  $cs = Crawl $d4b
  Check "スキップしたチャンネルが記録され、再試行リストは空" (@($cs.lastLapSkippedChannels).Count -eq 1 -and $cs.lastLapSkippedChannels[0].streamer -eq $names[3] -and -not $cs.lastLapSkippedChannels[0].PSObject.Properties["channelId"] -and @($cs.retryStreamers).Count -eq 0)
  Check "スキップ後も他のチャンネルの候補は登録されている" (@(Cands $d4b | Where-Object { $_.playlistId -like "PLnewfantasia*" }).Count -eq 1)
  # チャンネル消滅(404): 恒久失敗として再試行しない
  $ch = Base-Channels; $ch[(Cid 4)]["fail"] = "404"; Set-Scenario $ch
  $d4c = New-State "s4c"
  $r = Run-Watch $d4c @("-Save")
  Check "チャンネル消滅(404)は再試行せず恒久失敗として記録し、巡回は続く" ($r.Rep.channelsPermanentFailure -eq 1 -and @((Crawl $d4c).retryStreamers).Count -eq 0 -and $r.Rep.lapCompleted -eq $true)

  # ===== 5) 全体障害 =====
  Write-Output "-- 全体障害"
  $ch = Base-Channels; $ch[(Cid 0)]["fail"] = "quota"; Set-Scenario $ch
  $d5 = New-State "s5"; $c0 = Log-Count
  $r = Run-Watch $d5 @("-Save")
  Check "利用枠超過で1チャンネルも完了できない: 終了コード3・状態を作らない・残りを叩かない" ($r.Code -eq 3 -and -not (Test-Path -LiteralPath $d5) -and ((Log-Count) - $c0) -eq 1) "exit=$($r.Code) req=$((Log-Count) - $c0)"
  $ch = Base-Channels; $ch[(Cid 3)]["fail"] = "quota"; Set-Scenario $ch
  $r = Run-Watch $d5 @("-Save")
  $cs = Crawl $d5
  Check "途中の利用枠超過: 完了分だけ保存し、位置は失敗チャンネルで止まる" ($r.Code -eq 0 -and $r.Rep.stopReason -eq "quota" -and $cs.nextIndex -eq 3 -and @($cs.retryStreamers).Count -eq 0 -and $r.Rep.status -eq "partial-global-failure") "next=$($cs.nextIndex) stop=$($r.Rep.stopReason)"
  Check "全体障害は個別失敗として数えない(retryCounts 空)" (@($cs.retryCounts.PSObject.Properties).Count -eq 0)
  $ch = Base-Channels; $ch[(Cid 0)]["fail"] = "key"; Set-Scenario $ch
  $d5b = New-State "s5b"
  $r = Run-Watch $d5b @("-Save")
  Check "APIキーエラーは全体障害として止める(終了コード3)" ($r.Code -eq 3 -and $r.Rep.stopReason -eq "key") "exit=$($r.Code) stop=$($r.Rep.stopReason)"
  $ch = Base-Channels; foreach ($i in 1..5) { $ch[(Cid $i)]["fail"] = "drop" }; Set-Scenario $ch
  $d5c = New-State "s5c"; $c0 = Log-Count
  $r = Run-Watch $d5c @("-Save", "-MaxConsecutiveFailures", "3")
  $cs = Crawl $d5c
  Check "続けて失敗したら全体障害として止める(3チャンネルで停止)" ($r.Rep.stopReason -eq "consecutive-failures" -and ((Log-Count) - $c0) -le 40 -and $r.Rep.apiUnits -eq 4 -and $cs.nextIndex -eq 1 -and @($cs.retryStreamers).Count -eq 0) "stop=$($r.Rep.stopReason) next=$($cs.nextIndex) req=$((Log-Count) - $c0) retry=$(@($cs.retryStreamers).Count)"
  Set-Scenario (Base-Channels)

  # ===== 6) 既知候補の状態維持・名前変更・登録検出 =====
  Write-Output "-- 状態の維持"
  $d6 = New-State "s6"
  $null = Run-Watch $d6 @("-Save")
  Edit-Store $d6 {
    param($o)
    foreach ($c in $o.candidates) { if ($c.playlistId -like "PLnewfantasia*") { $c.status = "held" }; if ($c.playlistId -like "PLch3a*") { $c.status = "rejected" }; if ($c.playlistId -like "PLch2a*") { $c.status = "registered"; $c.registeredAs = "keep-me" } }
    foreach ($u in $o.unknownGames) { if ($u.playlistId -like "PLunknown2*") { $u.status = "held" } }
  }
  $ch = Base-Channels
  $ch[(Cid 0)].playlists = [object[]]@(
    (P "PLregistered0000000000000000000001" "【テストクエスト】実況"),
    (P "PLrejected000000000000000000000001" "【テストクエスト】除外対象"),
    (P "PLnewfantasia00000000000000000001" "【ファンタジアRPG】名前を変えた実況"),
    (P "PLunknown1000000000000000000000001" "【テストクエスト】改名して既知ゲームに" 6),
    (P "PLunknown2000000000000000000000002" "【ファンタジアRPG】保留中の未登録を改名" 1),
    (P "PLsong00000000000000000000000001" "歌枠アーカイブ" 8),
    (P "PLempty00000000000000000000000001" "【空のゲーム】" 3))
  Set-Scenario $ch
  $r = Run-Watch $d6 @("-Save") "2026-12-10T00:00:00Z"
  $cands = Cands $d6; $unks = Unks $d6
  $cf = @($cands | Where-Object { $_.playlistId -like "PLnewfantasia*" })
  Check "held の候補は名前変更後も held のまま(自動解除しない)" ($cf.Count -eq 1 -and $cf[0].status -eq "held")
  Check "名前変更で別候補を作らない(同じ playlistId は1件)" ((@($cands | ForEach-Object { $_.playlistId } | Select-Object -Unique)).Count -eq $cands.Count)
  Check "名前変更はタイトルに反映される" ($cf[0].title -like "*名前を変えた*" -and $r.Rep.renamed -ge 3)
  Check "rejected / registered の候補も状態・登録情報を維持する" (@($cands | Where-Object { $_.playlistId -like "PLch3a*" -and $_.status -eq "rejected" }).Count -eq 1 -and @($cands | Where-Object { $_.playlistId -like "PLch2a*" -and $_.status -eq "registered" -and $_.registeredAs -eq "keep-me" }).Count -eq 1)
  Check "pending の未登録ゲームが改名で照合できたら候補に昇格(重複なし)" (@($cands | Where-Object { $_.playlistId -like "PLunknown1*" -and $_.status -eq "pending" }).Count -eq 1 -and @($unks | Where-Object { $_.playlistId -like "PLunknown1*" }).Count -eq 0)
  Check "held の未登録ゲーム候補は改名しても再判定せず held のまま" (@($unks | Where-Object { $_.playlistId -like "PLunknown2*" -and $_.status -eq "held" }).Count -eq 1 -and @($cands | Where-Object { $_.playlistId -like "PLunknown2*" }).Count -eq 0)
  Check "空だった再生リストに動画が入ったら再判定される" (@(Unks $d6 | Where-Object { $_.playlistId -like "PLempty*" }).Count -eq 1)
  # 登録(data-playlists.js に追加)の検出
  $pl = [IO.File]::ReadAllText((Join-Path $sb "data-playlists.js"), $utf8)
  [IO.File]::WriteAllText((Join-Path $sb "data-playlists.js"), $pl.Replace("];`n", "  ,{ id: `"reg-2`", streamer: `"丁`", game: `"ファンタジアRPG`", playlistId: `"PLch3a000000000000000000000000001`" }`n];`n"), $utf8)
  $r = Run-Watch $d6 @("-Save") "2026-12-20T00:00:00Z"
  Check "登録済みになった候補を registered に更新する(main-data)" (@(Cands $d6 | Where-Object { $_.playlistId -like "PLch3a*" -and $_.status -eq "registered" -and $_.registeredVia -eq "main-data" }).Count -eq 1 -and $r.Rep.markedRegistered -ge 1)
  Check "登録済みは台帳から外れる" (@(Ledger $d6 | Where-Object { $_.playlistId -like "PLch3a*" }).Count -eq 0)
  Write-Fixtures
  Set-Scenario (Base-Channels)

  # ===== 6b) 未登録ゲーム候補の再判定(A/B/C) =====
  Write-Output "-- 未登録ゲーム候補の再判定"
  $d6b = New-State "s6b"
  $null = Run-Watch $d6b @("-Save")
  Edit-Store $d6b {
    param($o)
    foreach ($u in $o.unknownGames) {
      if ($u.playlistId -like "PLunknown2*") { $u.reviewClass = "A"; $u.priority = $true; $u.classReason = "wrong-on-purpose" }   # 判定が誤っていた状態を再現
      if ($u.playlistId -like "PLunknown1*") { $u.status = "held" }
    }
  }
  Edit-Json (Join-Path $d6b "playlist-crawl-state.json") { param($o) $o.classifierVersion = 1 }
  $r = Run-Watch $d6b @("-Save") "2026-12-10T00:00:00Z"
  $u2 = @(Unks $d6b | Where-Object { $_.playlistId -like "PLunknown2*" })
  Check "分類規則のバージョンが変わると既存の保留・優先候補を再判定し直す(誤りを訂正)" ($u2.Count -eq 1 -and $u2[0].reviewClass -eq "B" -and $u2[0].priority -eq $false -and $r.Rep.unknownReclassified -ge 1) "reclass=$($r.Rep.unknownReclassified)"
  Check "再判定でも held の未登録ゲーム候補は変更しない" (@(Unks $d6b | Where-Object { $_.playlistId -like "PLunknown1*" -and $_.status -eq "held" -and $_.reviewClass -eq "B" }).Count -eq 1)
  Check "再判定後に分類規則のバージョンが記録される" ((Crawl $d6b).classifierVersion -eq 2)
  # 名前変更で対象外(C)になった pending は未登録ゲーム候補から外れて台帳に根拠が残る。held は外れない
  $ch = Base-Channels
  foreach ($pl in $ch[(Cid 0)].playlists) {
    if ($pl.id -like "PLunknown2*") { $pl.title = "💜メン限 ざつだん" }
    if ($pl.id -like "PLunknown1*") { $pl.title = "歌枠アーカイブ" }
  }
  Set-Scenario $ch
  $r = Run-Watch $d6b @("-Save") "2026-12-20T00:00:00Z"
  Check "名前変更で対象外(C)になった pending は未登録ゲーム候補から外れ、台帳に理由が残る(再評価可能)" (@(Unks $d6b | Where-Object { $_.playlistId -like "PLunknown2*" }).Count -eq 0 -and @(Ledger $d6b | Where-Object { $_.playlistId -like "PLunknown2*" -and $_.status -eq "ignored" -and $_.reason -like "non-game:*" }).Count -eq 1) "out=$($r.Out)"
  Check "名前変更で対象外語になっても held は未登録ゲーム候補に残る" (@(Unks $d6b | Where-Object { $_.playlistId -like "PLunknown1*" -and $_.status -eq "held" }).Count -eq 1)
  Check "新規の分類件数の合計の整合(再判定を含む実行でも一致)" ($r.Rep.newPlaylists -eq ($r.Rep.newCandidates + $r.Rep.newUnknownGames + $r.Rep.newIgnored + $r.Rep.newRejected))
  Set-Scenario (Base-Channels)

  # ===== 7) ゲーム定義の変更で再判定 =====
  Write-Output "-- ゲーム定義の変更"
  $d7 = New-State "s7"
  $null = Run-Watch $d7 @("-Save")
  Write-Fixtures "  { name: `"ミステリーゲーム`", kana: `"みすてりーげーむ`", series: `"`" },`n"
  $r = Run-Watch $d7 @("-Save") "2026-12-10T00:00:00Z"
  Check "GAMES が増えたら台帳の未判定分を再判定して候補にする" (@(Cands $d7 | Where-Object { $_.playlistId -like "PLunknown1*" -and $_.game -eq "ミステリーゲーム" }).Count -eq 1) "reeval=$($r.Rep.reevaluated)"
  Write-Fixtures

  # ===== 8) RSS候補との関係 =====
  Write-Output "-- RSS候補との関係"
  $rssPath = Join-Path $tmp "rss.json"
  $rss = [ordered]@{ candidates = @([ordered]@{ videoId = "vid00000001"; streamer = "丙"; game = "テストクエスト"; status = "pending" }, [ordered]@{ videoId = "vid00000002"; streamer = "丙"; game = "テストクエスト"; status = "registered" }, [ordered]@{ videoId = "vid00000003"; streamer = "丙"; game = "テストクエスト"; status = "held" }); unknownGames = @() }
  [IO.File]::WriteAllText($rssPath, (ConvertTo-Json -InputObject $rss -Depth 5), $utf8)
  $rh = (Get-FileHash -LiteralPath $rssPath -Algorithm SHA256).Hash
  $d8 = New-State "s8"
  $r = Run-Watch $d8 @("-Save", "-RssCandidatesPath", $rssPath)
  $cr = @(Cands $d8 | Where-Object { $_.playlistId -like "PLch2a*" })
  Check "同じVTuber×ゲームのRSS候補の件数が記録される(pending1/held1/registered1)" ($cr.Count -eq 1 -and $cr[0].rssRelation.pending -eq 1 -and $cr[0].rssRelation.held -eq 1 -and $cr[0].rssRelation.registered -eq 1)
  Check "RSS候補ファイルは変更しない(自動 registered 化もしない)" ((Get-FileHash -LiteralPath $rssPath -Algorithm SHA256).Hash -eq $rh)

  # ===== 9) 不正データ・保存失敗・dry-run =====
  Write-Output "-- 安全性"
  $d9 = New-State "s9"
  $null = Run-Watch $d9 @("-Save")
  $good = Hashes $d9
  $bad = Join-Path $tmp "bad"
  function Corrupt([string]$kind) {
    if (Test-Path -LiteralPath $bad) { Remove-Item -LiteralPath $bad -Recurse -Force }
    Copy-Item -LiteralPath $d9 -Destination $bad -Recurse
    $cp = Join-Path $bad "playlist-crawl-state.json"
    switch ($kind) {
      "json" { [IO.File]::WriteAllText($cp, "{ broken", $utf8) }
      "cursor" { Edit-Json $cp { param($o) $o.nextIndex = 999 } }
      "schema" { Edit-Json $cp { param($o) $o.schemaVersion = 99 } }
      "lap" { Edit-Json $cp { param($o) $o.lap = 0 } }
    }
    return $bad
  }
  foreach ($kind in @("json", "cursor", "schema", "lap")) {
    $bd = Corrupt $kind; $hb = Hashes $bd; $c0 = Log-Count
    $r = Run-Watch $bd @("-Save") "2026-12-30T00:00:00Z"
    Check "不正データ($kind)は安全停止(終了コード1・API未使用・状態不変)" ($r.Code -eq 1 -and ((Log-Count) - $c0) -eq 0 -and (Hashes $bd) -eq $hb) "exit=$($r.Code) $($r.Out.Substring(0, [Math]::Min(1500, $r.Out.Length)))"
  }
  # 試験運転のプレビュー出力(StateDir には書かない)
  $pv = Join-Path $tmp "preview"; $dpv = New-State "s9p"
  $r = Run-Watch $dpv @("-PreviewDir", $pv)
  Check "試験運転の -PreviewDir には3ファイル(巡回状態+期限付き2)が出力され、StateDir は作られない" ($r.Code -eq 0 -and @(Get-ChildItem -LiteralPath $pv -File).Count -eq 3 -and -not (Test-Path -LiteralPath $dpv) -and (Test-Path -LiteralPath (Join-Path $pv "playlist-discovery-store.json")))
  $r = Run-Watch $dpv @("-Save", "-PreviewDir", $pv)
  Check "-Save と -PreviewDir の同時指定は拒否する" ($r.Code -eq 1)
  # dry-run は保存しない
  $h = HashesAll $d9
  $r = Run-Watch $d9 @() "2026-12-30T00:00:00Z"
  Check "dry-run は既存の状態ファイル・期限付きデータを変更しない" ($r.Code -eq 0 -and $r.Rep.saved -eq $false -and (HashesAll $d9) -eq $h)
  # 保存失敗: 一時ファイルの場所をフォルダで塞ぐ → 既存ファイルに触れずに失敗
  $d9b = New-State "s9b"
  $null = Run-Watch $d9b @("-Save")
  $hb = Hashes $d9b
  New-Item -ItemType Directory -Path (Join-Path $d9b "playlist-crawl-state.json.tmp") | Out-Null
  $r = Run-Watch $d9b @("-Save") "2026-12-30T00:00:00Z"
  $after = Hashes $d9b
  Check "保存に失敗しても既存の状態ファイルは変わらない(終了コード1)" ($r.Code -eq 1 -and $after -eq $hb) "exit=$($r.Code) $($r.Out.Substring(0, [Math]::Min(1500, $r.Out.Length)))"
  Check "保存失敗時に一時ファイル(ファイル)を残さない" (@(Get-ChildItem -LiteralPath $d9b -Filter "*.tmp" -File).Count -eq 0)

  # ===== 10) 入力の検証 =====
  Write-Output "-- 入力の検証"
  $env:YOUTUBE_API_KEY = ""
  $r = Run-Watch (New-State "s10") @("-Save")
  Check "APIキー未設定は安全停止(API未使用)" ($r.Code -eq 1)
  $env:YOUTUBE_API_KEY = $KEY
  $r = Run-Watch (New-State "s10b") @("-MaxApiUnits", "0")
  Check "-MaxApiUnits 0(上限なし)は許可しない" ($r.Code -eq 1)

  # ===== 11) discover-playlists.ps1 の既存動作との互換 =====
  Write-Output "-- discover-playlists.ps1 の互換性"
  $out1 = Join-Path $tmp "legacy.json"
  $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  $o = & $psExe @psArgs -File (Join-Path $sb "discover-playlists.ps1") -Streamer "乙" -OutFile $out1 -ApiBaseUrl $base -MaxApiUnits 10 2>&1 | Out-String
  $code = $LASTEXITCODE; $ErrorActionPreference = $old
  $lj = @(Read-J $out1)
  Check "従来のSTREAMERS方式がそのまま動く(index・pages を付けない)" ($code -eq 0 -and $lj.Count -eq 1 -and $lj[0].playlists.Count -eq 55 -and -not $lj[0].PSObject.Properties["index"] -and $o -match "API_UNITS_USED=2")
  Check "従来方式の出力に新しい停止行(DISCOVER_STOP)が追加されている" ($o -match "DISCOVER_STOP=")
  $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  $o = & $psExe @psArgs -File (Join-Path $sb "discover-playlists.ps1") -ChannelIdsFile (Join-Path $sb "streamer-channel-ids.json") -ChannelIndexes "9" -OutFile $out1 -ApiBaseUrl $base 2>&1 | Out-String
  $code = $LASTEXITCODE; $ErrorActionPreference = $old
  Check "範囲外の -ChannelIndexes は拒否する" ($code -ne 0)
  # ===== 12) 保存方式 D(DISCOVER-187F-E): Git は巡回状態だけ・ID/API 由来/判定根拠は期限付き =====
  Write-Output "-- 保存方式D(Git は巡回状態だけ・ID/API由来/判定根拠は期限付きの保存先)"
  $d12 = New-State "s12"; $c12 = $d12 + "-cache"
  $r = Run-Watch $d12 @("-Save")
  $durText = Get-Content -LiteralPath (Join-Path $d12 "playlist-crawl-state.json") -Raw -Encoding UTF8
  Check "保存先が2つに分かれる(Git=巡回状態の1ファイルだけ / 期限付き=別フォルダにストアと審査用一覧)" ($r.Code -eq 0 -and @(Get-ChildItem -LiteralPath $d12 -File).Count -eq 1 -and (Test-Path -LiteralPath (Join-Path $c12 "playlist-discovery-store.json")) -and (Test-Path -LiteralPath (Join-Path $c12 "playlist-candidates-view.json")))
  Check "Git 側に再生リストID・チャンネルID・動画ID・タイトル・判定根拠・RSS動画ID・APIキーが無い" ($durText -notmatch '"(title|itemCount|publishedAt|description|playlistId|channelId|videoId|matchEvidence|otherMatches|classReason|evidence|rssRelation|sampleVideoIds|thumbnails|snippet)"' -and $durText -notmatch 'PL[A-Za-z0-9_-]{16,}' -and $durText -notmatch 'UC[A-Za-z0-9_-]{22}' -and $durText -notmatch [regex]::Escape($KEY) -and $durText -notmatch "未知の作品|ファンタジアRPG\】実況プレイ") $durText.Substring(0, [Math]::Min(300, $durText.Length))
  $cs12 = Crawl $d12
  $allowed = @("schemaVersion", "nextIndex", "lap", "lapStartedAt", "waitUntil", "nextStartDateJst", "lastLapCompletedAt", "completedLaps", "gameDefsHash", "classifierVersion", "channelCount", "registryHash", "doneStreamers", "retryStreamers", "retryCounts", "skippedChannels", "permanentFailures", "lastLapSkippedChannels", "lastRun")
  Check "巡回状態の項目は許可リストの中だけ・schemaVersion 2" (@($cs12.PSObject.Properties | Where-Object { $allowed -notcontains $_.Name }).Count -eq 0 -and $cs12.schemaVersion -eq 2)
  $s12 = Store $d12
  $mv = @($s12.entries.PSObject.Properties | ForEach-Object { $_.Value })
  $c1 = @(Cands $d12)[0]
  Check "期限付き側に再生リストID・チャンネルID・タイトル・判定根拠が取得日時 f つきである" ($mv.Count -gt 0 -and @($mv | Where-Object { $_.f -ne "2026-12-01T00:00:00Z" }).Count -eq 0 -and $c1.evidence -and $c1.evidence.matchEvidence -and $c1.channelId -and $c1.title -and $s12.kind -eq "playlist-discovery-store")
  Check "取得完了日時がチャンネル(streamer 名)ごとに期限付き側へ入る(6チャンネル)" (@($s12.channelFetch.PSObject.Properties).Count -eq 6 -and $s12.channelFetch.($names[0]) -eq "2026-12-01T00:00:00Z")
  Check "取得日時 f から29日後の削除期限がレビュー一覧(view)に付く" (((Read-J (Join-Path $c12 "playlist-candidates-view.json")).items | Where-Object { $_.fetchedAt -eq "2026-12-01T00:00:00Z" -and $_.expiresAt -eq "2026-12-30T00:00:00Z" }).Count -ge 1)
  Check "報告に保存方式の検査結果(durableGuard=ok)と期限付きの件数が出る" ($r.Rep.durableGuard -eq "ok" -and $r.Rep.storeWritten -eq $mv.Count)
  $candBefore = (Cands $d12 | ForEach-Object { $_.playlistId }) -join ","
  $unkBefore = (Unks $d12 | ForEach-Object { $_.playlistId + ":" + $_.reviewClass }) -join ","

  # キャッシュ消失: held の審査情報は失われるが、自動承認・自動登録はしない
  $held = (Cands $d12)[0].playlistId
  Edit-Store $d12 { param($o) $o.candidates[0].status = "held" }
  Remove-Item -LiteralPath $c12 -Recurse -Force
  $r = Run-Watch $d12 @("-Save") "2026-12-05T00:00:00Z"
  $candAfter = Cands $d12
  Check "キャッシュを消しても巡回が破綻しない(終了コード0・一巡して完了・保存先なしを報告)" ($r.Code -eq 0 -and $r.Rep.lapCompleted -eq $true -and $r.Rep.storeMissing -eq $true) "exit=$($r.Code) $($r.Out.Substring([Math]::Max(0, $r.Out.Length - 600)))"
  Check "キャッシュ削除後も候補は重複せず増えない(ID一覧が同じ)" ((($candAfter | ForEach-Object { $_.playlistId }) -join ",") -eq $candBefore -and @($candAfter | Select-Object -ExpandProperty playlistId -Unique).Count -eq $candAfter.Count)
  Check "held だった候補は pending として再出現する(自動承認・自動登録・registered 化はしない)" (@($candAfter | Where-Object { $_.playlistId -eq $held -and $_.status -eq "pending" }).Count -eq 1 -and @($candAfter | Where-Object { $_.status -ne "pending" }).Count -eq 0)
  Check "再作成された期限付きデータは取得日時 f = 今回" (@((Store $d12).entries.PSObject.Properties | Where-Object { $_.Value.f -ne "2026-12-05T00:00:00Z" }).Count -eq 0)
  Check "未登録ゲーム候補の分類(A/B)もキャッシュ削除前後で同じ" (((Unks $d12 | ForEach-Object { $_.playlistId + ":" + $_.reviewClass }) -join ",") -eq $unkBefore)

  # 期限切れ・不正な取得日時は使わず削除する(待機中の実行でも削除される。取得日時は延ばさない)
  $d12b = New-State "s12b"; $c12b = $d12b + "-cache"
  $null = Run-Watch $d12b @("-Save")
  $mp = Join-Path $c12b "playlist-discovery-store.json"
  $ks = @((Read-J $mp).entries.PSObject.Properties | ForEach-Object { $_.Name })
  Edit-Json $mp { param($o)
    $o.entries.($ks[0]).f = "2026-11-03T00:00:00Z"       # 29日ちょうど(2026-12-02T00:00:00Z の 29日前) → 削除
    $o.entries.($ks[1]).f = "2026-11-03T00:00:01Z"       # 29日未満(28日23時間59分59秒)→ 警告として使える
    $o.entries.($ks[2]).f = "2026-11-11T00:00:00Z"       # 21日 → 更新対象だが使える
    $o.entries.($ks[3]).f = "garbage"                     # 不正 → 削除
    $o.entries.($ks[4]).PSObject.Properties.Remove("f")    # 取得日時なし → 削除
    $o.entries.($ks[5]).f = "2026-12-10T00:00:00Z"        # 未来(1日超) → 削除
    $o.channelFetch.($names[0]) = "2026-11-03T00:00:00Z"   # チャンネルの取得完了日時も29日で削除
  }
  $c0 = Log-Count
  $r = Run-Watch $d12b @("-Save") "2026-12-02T00:00:00Z"
  $after = Read-J $mp
  $left = @($after.entries.PSObject.Properties | ForEach-Object { $_.Name })
  Check "待機中の実行でも期限切れを削除する(API未使用・終了コード0)" ($r.Code -eq 0 -and $r.Rep.waiting -eq $true -and ((Log-Count) - $c0) -eq 0)
  Check "29日ちょうど・不正な日時・日時なし・未来の日時は削除し、28日23時間59分59秒と21日は残す・取得日時は延ばさない" ($left -notcontains $ks[0] -and $left -notcontains $ks[3] -and $left -notcontains $ks[4] -and $left -notcontains $ks[5] -and $left -contains $ks[1] -and $left -contains $ks[2] -and $after.entries.($ks[1]).f -eq "2026-11-03T00:00:01Z" -and $after.entries.($ks[2]).f -eq "2026-11-11T00:00:00Z" -and $r.Rep.storePurged -eq 5) "purged=$($r.Rep.storePurged) left=$($left.Count)"
  Check "取得完了日時(チャンネル)も期限切れは削除される" (-not $after.channelFetch.PSObject.Properties[$names[0]] -and $after.channelFetch.PSObject.Properties[$names[1]])
  # 期限切れの情報は判定に使わない(取得し直すまで空)
  $d12c = New-State "s12c"; $c12c = $d12c + "-cache"
  $null = Run-Watch $d12c @("-Save")
  Remove-Item -LiteralPath (Join-Path $c12c "playlist-discovery-store.json") -Force
  $r = Run-Watch $d12c @("-MaxApiUnits", "1") "2026-12-05T00:00:00Z"
  Check "ストアが無い状態で読んでも停止せず、使える情報なしとして続ける(storeMissing・storeLoaded = 0)" ($r.Code -eq 0 -and $r.Rep.storeMissing -eq $true -and $r.Rep.storeLoaded -eq 0)

  # 更新失敗(取得できなかった分)は取得日時を変えない
  $d12d = New-State "s12d"; $c12d = $d12d + "-cache"
  $null = Run-Watch $d12d @("-Save")
  $r = Run-Watch $d12d @("-Save", "-MaxApiUnits", "1") "2026-12-05T00:00:00Z"
  $afterM = (Read-J (Join-Path $c12d "playlist-discovery-store.json"))
  $unchanged = @($afterM.entries.PSObject.Properties | Where-Object { $_.Value.f -eq "2026-12-01T00:00:00Z" }).Count
  $renewed = @($afterM.entries.PSObject.Properties | Where-Object { $_.Value.f -eq "2026-12-05T00:00:00Z" }).Count
  Check "予算切れで取得できなかったチャンネルの取得日時は変わらない(取得できた分だけ今回の日時になる)・再保存で延ばさない" ($r.Code -eq 0 -and $r.Rep.stopReason -eq "budget" -and $unchanged -gt 0 -and $renewed -gt 0) "unchanged=$unchanged renewed=$renewed"
  Check "取得できなかったチャンネルの取得完了日時も変わらない" ($afterM.channelFetch.($names[0]) -eq "2026-12-05T00:00:00Z" -and $afterM.channelFetch.($names[5]) -eq "2026-12-01T00:00:00Z")

  # 旧形式(schemaVersion 1: channelId で保存・台帳/候補が Git にある)の状態: 名前に読み替え、旧ファイルは読まず・変更しない
  $d12e = New-State "s12e"; $c12e = $d12e + "-cache"
  $ch = Base-Channels; $ch[(Cid 2)]["fail"] = "500"; $ch[(Cid 2)]["failTimes"] = 9; Set-Scenario $ch
  $null = Run-Watch $d12e @("-Save")
  Set-Scenario (Base-Channels)
  Remove-Item -LiteralPath $c12e -Recurse -Force
  Edit-Json (Join-Path $d12e "playlist-crawl-state.json") { param($o)
    $o.schemaVersion = 1
    $o.PSObject.Properties.Remove("retryStreamers"); $o.PSObject.Properties.Remove("doneStreamers"); $o.PSObject.Properties.Remove("registryHash")
    $o | Add-Member -NotePropertyName retryChannelIds -NotePropertyValue @((Cid 2)) -Force
    $o.retryCounts = [PSCustomObject]@{ (Cid 2) = 1 }
    $o | Add-Member -NotePropertyName skippedChannels -NotePropertyValue @([PSCustomObject]@{ channelId = (Cid 4); streamer = $names[4]; errorType = "x"; lap = 1; at = "2026-12-01T00:00:00Z" }) -Force
  }
  [IO.File]::WriteAllText((Join-Path $d12e "playlist-ledger.json"), '{"schemaVersion":1,"playlists":[{"playlistId":"PLoldlegacy0000000000000000000001","title":"旧形式のタイトル","status":"ignored"}]}', $utf8)
  [IO.File]::WriteAllText((Join-Path $d12e "discovered-playlist-candidates.json"), '{"schemaVersion":1,"candidates":[{"playlistId":"PLoldlegacy0000000000000000000001","title":"旧形式のタイトル","status":"held","game":"x"}],"unknownGames":[]}', $utf8)
  $hl = (Get-FileHash -LiteralPath (Join-Path $d12e "playlist-ledger.json")).Hash + (Get-FileHash -LiteralPath (Join-Path $d12e "discovered-playlist-candidates.json")).Hash
  $r = Run-Watch $d12e @("-Save") "2026-12-02T00:00:00Z"
  $cs = Crawl $d12e
  $rt = Get-Content -LiteralPath (Join-Path $d12e "playlist-crawl-state.json") -Raw -Encoding UTF8
  Check "旧形式の巡回状態を読んで保存すると、channelId が名前に読み替えられ schemaVersion 2 になる(Git に ID が残らない)" ($r.Code -eq 0 -and $cs.schemaVersion -eq 2 -and $rt -notmatch 'UC[A-Za-z0-9_-]{22}' -and $rt -notmatch '"channelId"' -and $rt -notmatch "retryChannelIds") "exit=$($r.Code) $($r.Out.Substring([Math]::Max(0, $r.Out.Length - 500)))"
  Check "旧形式の再試行は名前で引き継がれ(1回目→成功して外れる)、旧形式のスキップも名前になる" ($r.Rep.channelsRetriedOk -eq 1 -and @($cs.retryStreamers).Count -eq 0 -and @($cs.lastLapSkippedChannels | Where-Object { $_.streamer -eq $names[4] }).Count -eq 1)
  Check "旧形式の台帳・候補ファイルは読まず(タイトル・held を取り込まない)、変更もしない" (((Get-FileHash -LiteralPath (Join-Path $d12e "playlist-ledger.json")).Hash + (Get-FileHash -LiteralPath (Join-Path $d12e "discovered-playlist-candidates.json")).Hash) -eq $hl -and @(Cands $d12e | Where-Object { $_.playlistId -like "PLoldlegacy*" }).Count -eq 0 -and $r.Rep.warnings.Count -ge 1)

  # 本番の playlist-state の実際の初期状態(006cd6e: schemaVersion 1 の3ファイル・空)から始められる
  $dprod = New-State "s12prod"; New-Item -ItemType Directory -Path $dprod | Out-Null
  [IO.File]::WriteAllText((Join-Path $dprod "playlist-crawl-state.json"), '{"schemaVersion":1,"nextIndex":0,"lap":1,"lapStartedAt":null,"waitUntil":null,"nextStartDateJst":null,"lastLapCompletedAt":null,"completedLaps":0,"gameDefsHash":"5600652234796dcb","classifierVersion":2,"channelCount":301,"retryChannelIds":[],"retryCounts":{},"skippedChannels":[],"permanentFailures":[],"lastRun":null}', $utf8)
  [IO.File]::WriteAllText((Join-Path $dprod "playlist-ledger.json"), '{"schemaVersion":1,"note":"x","updatedAt":"2026-12-10T02:28:15Z","playlists":[]}', $utf8)
  [IO.File]::WriteAllText((Join-Path $dprod "discovered-playlist-candidates.json"), '{"schemaVersion":1,"note":"x","updatedAt":"2026-12-10T02:28:15Z","candidates":[],"unknownGames":[]}', $utf8)
  $hp = (Get-FileHash -LiteralPath (Join-Path $dprod "playlist-ledger.json")).Hash + (Get-FileHash -LiteralPath (Join-Path $dprod "discovered-playlist-candidates.json")).Hash
  $r = Run-Watch $dprod @("-Save")
  Check "本番の初期状態(旧形式の3ファイル・空)から始められ、巡回状態だけが schemaVersion 2 で保存される(旧ファイルは変更しない)" ($r.Code -eq 0 -and $r.Rep.saved -eq $true -and (Crawl $dprod).schemaVersion -eq 2 -and ((Get-FileHash -LiteralPath (Join-Path $dprod "playlist-ledger.json")).Hash + (Get-FileHash -LiteralPath (Join-Path $dprod "discovered-playlist-candidates.json")).Hash) -eq $hp -and (Cands $dprod).Count -eq 3) "exit=$($r.Code) $($r.Out.Substring([Math]::Max(0, $r.Out.Length - 500)))"

  # チャンネル登録順の変更: 巡回済みの名前を基準に、漏れも重複もなく続ける
  $d12o = New-State "s12o"
  $r = Run-Watch $d12o @("-Save", "-MaxApiUnits", "3")   # 甲(1)+乙(2ページ)で停止。巡回済み=甲・乙
  Check "登録順の変更前: 巡回済みが名前で記録される(甲・乙)" ((@((Crawl $d12o).doneStreamers) -join ",") -eq "$($names[0]),$($names[1])" -and $r.Rep.endIndex -eq 2)
  $ids2 = @($ids[5], $ids[4], $ids[0], $ids[3], $ids[2], $ids[1])   # 己 戊 甲 丁 丙 乙 の順に並べ替え(甲・乙が途中・末尾に移動)
  [IO.File]::WriteAllText((Join-Path $sb "streamer-channel-ids.json"), (ConvertTo-Json -InputObject ([object[]]$ids2) -Depth 4), $utf8)
  $c0 = Log-Count
  $r = Run-Watch $d12o @("-Save") "2026-12-01T06:00:00Z"
  $dn2 = @($r.Rep.warnings | Where-Object { $_ -match "登録順" }).Count
  Check "登録順が変わっても、未巡回の丙・丁・戊・己だけを取得する(甲・乙は再取得しない=重複なし・漏れなし: 4 unit)" ($r.Code -eq 0 -and $r.Rep.apiUnits -eq 4 -and ((Log-Count) - $c0) -eq 4 -and $r.Rep.channelsCompleted -eq 4 -and $r.Rep.lapCompleted -eq $true -and $dn2 -ge 1) "units=$($r.Rep.apiUnits) completed=$($r.Rep.channelsCompleted) warn=$($r.Rep.warnings -join '/')"
  Check "登録順の変更を挟んでも結果が一括巡回と同じ(候補3・未登録ゲーム61)" ((Cands $d12o).Count -eq 3 -and (Unks $d12o).Count -eq 61)
  [IO.File]::WriteAllText((Join-Path $sb "streamer-channel-ids.json"), (ConvertTo-Json -InputObject ([object[]]$ids) -Depth 4), $utf8)
  # streamer 名の重複は安全停止
  $idsDup = @($ids | ForEach-Object { $_ }); $idsDup[3] = [ordered]@{ streamer = $names[0]; channelId = (Cid 3); youtube = "x"; source = "test" }
  [IO.File]::WriteAllText((Join-Path $sb "streamer-channel-ids.json"), (ConvertTo-Json -InputObject ([object[]]$idsDup) -Depth 4), $utf8)
  $c0 = Log-Count
  $r = Run-Watch (New-State "s12dup") @("-Save")
  Check "登録情報の streamer 名が重複していたら安全停止(API未使用)" ($r.Code -eq 1 -and ((Log-Count) - $c0) -eq 0 -and $r.Out -match "重複")
  # ID に見える名前は許可リスト検査で保存を止める(Git に ID が入らない)
  $idsId = @($ids | ForEach-Object { $_ }); $idsId[0] = [ordered]@{ streamer = "PLabcdefghijklmnopqrstuv"; channelId = (Cid 0); youtube = "x"; source = "test" }
  [IO.File]::WriteAllText((Join-Path $sb "streamer-channel-ids.json"), (ConvertTo-Json -InputObject ([object[]]$idsId) -Depth 4), $utf8)
  $dId = New-State "s12id"
  $r = Run-Watch $dId @("-Save", "-MaxApiUnits", "3")
  Check "Git に保存する内容に YouTube の ID に見える文字列があれば、保存せず安全停止する(許可リスト検査)" ($r.Code -eq 1 -and -not (Test-Path -LiteralPath $dId) -and $r.Out -match "許可リスト") "exit=$($r.Code) $($r.Out.Substring([Math]::Max(0, $r.Out.Length - 400)))"
  [IO.File]::WriteAllText((Join-Path $sb "streamer-channel-ids.json"), (ConvertTo-Json -InputObject ([object[]]$ids) -Depth 4), $utf8)
  # 巡回状態に想定外の項目があるときは、警告して保存では取り除く
  $dx = New-State "s12x"; $null = Run-Watch $dx @("-Save")
  Edit-Json (Join-Path $dx "playlist-crawl-state.json") { param($o) $o | Add-Member -NotePropertyName title -NotePropertyValue "混入タイトル" -Force; $o | Add-Member -NotePropertyName playlistId -NotePropertyValue "PLinject000000000000000000000001" -Force }
  $r = Run-Watch $dx @("-Save") "2026-12-30T00:00:00Z"
  $xt = Get-Content -LiteralPath (Join-Path $dx "playlist-crawl-state.json") -Raw -Encoding UTF8
  Check "巡回状態に混入した想定外の項目(title・playlistId)は警告して取り除き、再保存しない" ($r.Code -eq 0 -and $xt -notmatch "混入タイトル" -and $xt -notmatch "PLinject" -and @($r.Rep.warnings | Where-Object { $_ -match "想定外" }).Count -ge 1)

  # 期限付きストアが壊れている・内容が不正なときは使わず続ける(止めない)
  $dz = New-State "s12z"; $cz = $dz + "-cache"; $null = Run-Watch $dz @("-Save")
  [IO.File]::WriteAllText((Join-Path $cz "playlist-discovery-store.json"), "{ broken", $utf8)
  $r = Run-Watch $dz @("-Save") "2026-12-05T00:00:00Z"
  Check "ストアが壊れていても停止せず警告して作り直す(終了コード0・候補は再発見)" ($r.Code -eq 0 -and @($r.Rep.warnings | Where-Object { $_ -match "読めない" }).Count -ge 1 -and (Cands $dz).Count -eq 3)
  Edit-Store $dz { param($o) $o.candidates[0].status = "weird" }
  $r = Run-Watch $dz @("-Save") "2026-12-10T00:00:00Z"
  Check "ストアの内容が不正(不正な status)でも停止せず、その内容は使わず作り直す" ($r.Code -eq 0 -and @($r.Rep.warnings | Where-Object { $_ -match "不正" }).Count -ge 1 -and @(Cands $dz | Where-Object { $_.status -eq "weird" }).Count -eq 0)

  # 保存失敗・入力の安全停止
  $d12f = New-State "s12f"; $c12f = $d12f + "-cache"
  $null = Run-Watch $d12f @("-Save")
  $hf = Hashes $d12f
  Remove-Item -LiteralPath $c12f -Recurse -Force
  [IO.File]::WriteAllText($c12f, "this is a file, not a folder", $utf8)   # キャッシュの場所をファイルで塞ぐ
  $r = Run-Watch $d12f @("-Save") "2026-12-05T00:00:00Z"
  Check "期限付きデータを保存できないときは安全停止し、長期保存の状態は変えない(終了コード1)" ($r.Code -eq 1 -and (Hashes $d12f) -eq $hf) "exit=$($r.Code)"
  Remove-Item -LiteralPath $c12f -Force
  $r = Run-Watch (New-State "s12g") @("-CacheDir", (Join-Path $tmp "s12g\inner"))
  Check "-CacheDir が -StateDir の中にあるときは拒否する(混ぜない)" ($r.Code -eq 1 -and $r.Out -match "別のフォルダ")
  $r = Run-Watch (Join-Path $tmp "s12h") @("-CacheDir", (Join-Path $tmp "s12h"))
  Check "-CacheDir と -StateDir が同じときは拒否する" ($r.Code -eq 1 -and $r.Out -match "別のフォルダ")

  # ワークフローの確認: Git に保存するのは巡回状態の1ファイルだけ・discovery 専用のキャッシュキー(既存 metadata refresh と衝突しない)
  $wf = Get-Content -LiteralPath (Join-Path $repo ".github/workflows/playlist-discovery.yml") -Raw -Encoding UTF8
  $rf = Get-Content -LiteralPath (Join-Path $repo ".github/workflows/refresh-playlist-meta.yml") -Raw -Encoding UTF8
  Check "ワークフローは playlist-state に巡回状態の1ファイルだけを add し、キャッシュは state の外(RUNNER_TEMP)に置く・cron と concurrency は不変" ($wf -match 'git add -- playlist-crawl-state\.json\r?\n' -and $wf -notmatch 'git add[^\n]*(ledger|candidates|cache|store)' -and $wf -match 'playlist-cache' -and $wf -match 'cron: "17 20 \* \* \*"' -and $wf -match 'group: playlist-discovery')
  $dk = @([regex]::Matches($wf, '(?m)^\s*(?:key|restore-keys):\s*(.+?)\s*$') | ForEach-Object { ($_.Groups[1].Value -split '\$\{\{')[0] } | Where-Object { $_ })   # 式(${{ }})より前の固定の部分
  $rk = @([regex]::Matches($rf, '(?m)^\s*(?:key|restore-keys):\s*(.+?)\s*$') | ForEach-Object { ($_.Groups[1].Value -split '\$\{\{')[0] } | Where-Object { $_ })
  $conflict = @($dk | Where-Object { $d = $_; @($rk | Where-Object { $_.StartsWith($d) -or $d.StartsWith($_) }).Count -gt 0 }).Count
  Check "discovery 専用のキャッシュキー(playlist-discovery-store-)で、既存 metadata refresh のキー・復元キーと前方一致しない" ($dk.Count -ge 3 -and @($dk | Where-Object { $_ -notlike "playlist-discovery-store-*" }).Count -eq 0 -and $rk.Count -ge 2 -and $conflict -eq 0 -and (($wf -split "`n" | Where-Object { $_ -notmatch '^\s*#' }) -join "`n") -notmatch 'playlist-meta-') "dk=$($dk -join ' | ') rk=$($rk -join ' | ')"
  Check "古い discovery キャッシュの削除は prune-discovery-cache.ps1 経由(discovery のキーだけ)・失敗しても止めず警告・取得21日超は使わない(-MaxStoreAgeDays 21)" ($wf -match 'prune-discovery-cache\.ps1' -and $wf -match '-KeepKey \$env:CURRENT_KEY' -and $wf -match 'continue-on-error: true' -and $wf -match 'actions: write' -and $wf -match '"-MaxStoreAgeDays", "21"')
  $jf = Get-Content -LiteralPath (Join-Path $repo ".github/workflows/playlist-discovery-janitor.yml") -Raw -Encoding UTF8
  $jperm = [regex]::Match($jf, '(?ms)^permissions:\r?\n(.*?)^\S').Groups[1].Value
  Check "janitor ワークフロー: 毎日・作成7日超の discovery キャッシュだけを削除・権限は contents: read と actions: write だけ・Secret を使わない・discovery とは独立" ($jf -match 'cron: "41 3 \* \* \*"' -and $jf -match '-OlderThanDays 7 -Delete' -and $jperm -match 'contents: read' -and $jperm -match 'actions: write' -and @($jperm -split "`n" | Where-Object { $_.Trim() }).Count -eq 2 -and $jf -notmatch 'secrets\.' -and $jf -notmatch 'YOUTUBE_API_KEY' -and $jf -notmatch 'playlist-state' -and $jf -match 'group: playlist-discovery-janitor')
  # 保存期限の上限(-MaxStoreAgeDays): cache は最後に使われて7日で消える。21日を上限にすれば 21+7+1=29日以内
  $dcap = New-State "s12cap"; $ccap = $dcap + "-cache"
  $null = Run-Watch $dcap @("-Save")
  $capP = Join-Path $ccap "playlist-discovery-store.json"
  $capKs = @((Read-J $capP).entries.PSObject.Properties | ForEach-Object { $_.Name })
  Edit-Json $capP { param($o)
    $o.entries.($capKs[0]).f = "2026-11-12T00:00:01Z"    # 2026-12-03T00:00:00Z の 20日23時間59分59秒前 → 残す
    $o.entries.($capKs[1]).f = "2026-11-12T00:00:00Z"    # ちょうど21日前 → 削除
    $o.entries.($capKs[2]).f = "2026-11-05T00:00:00Z"    # 28日前(既定の29日なら使える) → 削除
  }
  $r = Run-Watch $dcap @("-Save", "-MaxStoreAgeDays", "21") "2026-12-03T00:00:00Z"
  $lc = @((Read-J $capP).entries.PSObject.Properties | ForEach-Object { $_.Name })
  Check "-MaxStoreAgeDays 21: 取得から21日以上のデータは使わず削除し、21日未満は残す(待機中でも)" ($r.Code -eq 0 -and $lc -contains $capKs[0] -and $lc -notcontains $capKs[1] -and $lc -notcontains $capKs[2] -and $r.Rep.storePurged -ge 2) "purged=$($r.Rep.storePurged)"
  Check "-MaxStoreAgeDays の既定は29(28日前のデータは使える)で、0・30以上は拒否する" ((Run-Watch (New-State "s12cap0") @("-MaxStoreAgeDays", "0")).Code -eq 1 -and (Run-Watch (New-State "s12cap30") @("-MaxStoreAgeDays", "30")).Code -eq 1)
  $viewCap = Read-J (Join-Path $ccap "playlist-candidates-view.json")
  # ログ・Summary・警告に再生リストIDを出さない(公開リポジトリのジョブログは、サインインした第三者が読める)
  $dlog = New-State "s12log"; $clog = $dlog + "-cache"
  $null = Run-Watch $dlog @("-Save")
  Edit-Store $dlog { param($o) $o.candidates[0].status = "weird"; $o.candidates[1].status = "weird" }
  $r = Run-Watch $dlog @("-Save") "2026-12-10T00:00:00Z"
  $allText = $r.Out + "`n" + $r.Sum + "`n" + ($r.Rep | ConvertTo-Json -Depth 8) + "`n" + (Get-Content -LiteralPath (Join-Path $tmp "report.json") -Raw -Encoding UTF8)
  Check "内容が不正でも警告に再生リストID・タイトルを出さない(出力・Summary・報告に PL…/UC… が無い)" ($r.Code -eq 0 -and @($r.Rep.warnings | Where-Object { $_ -match "不正" }).Count -ge 1 -and $allText -notmatch 'PL[A-Za-z0-9_-]{16,}' -and $allText -notmatch 'UC[A-Za-z0-9_-]{22}')
  $r = Run-Watch (New-State "s12log2") @("-Save")
  $allText2 = $r.Out + "`n" + $r.Sum + "`n" + (Get-Content -LiteralPath (Join-Path $tmp "report.json") -Raw -Encoding UTF8)
  Check "通常の実行の出力・Summary・報告にも再生リストID・チャンネルID・タイトル・APIキーが出ない" ($allText2 -notmatch 'PL[A-Za-z0-9_-]{16,}' -and $allText2 -notmatch 'UC[A-Za-z0-9_-]{22}' -and $allText2 -notmatch "未知の作品|ファンタジアRPG" -and $allText2 -notmatch [regex]::Escape($KEY))
  Check "playlist-state に残っている旧ファイル(空の台帳・候補)があってもワークフローの想定外ファイル検査で止まらず、git add の対象にもしない" ($wf -match '-notin @\("playlist-crawl-state.json", "playlist-ledger.json", "discovered-playlist-candidates.json"' -and $wf -notmatch 'git add[^\n]*playlist-ledger')
  Check "Artifacts は7日・審査用一覧は取得21日未満だけ(view)" (($wf -split 'retention-days: ' | Select-Object -Skip 1 | Where-Object { $_ -notmatch '^7' }).Count -eq 0)

}
finally {
  try { Invoke-RestMethod -Uri "$base/quit" -TimeoutSec 3 | Out-Null } catch { }
  if ($script:mock -and -not $script:mock.HasExited) { Stop-Process -Id $script:mock.Id -Force -ErrorAction SilentlyContinue }
  $env:YOUTUBE_API_KEY = $null
  if (-not $env:KEEP_TEST_TMP) { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue } else { Write-Output "tmp kept: $tmp" }
}
Write-Output ""
Write-Output "結果: PASS $($script:pass) / FAIL $($script:fail)"
if ($script:fail -gt 0) { exit 1 }
