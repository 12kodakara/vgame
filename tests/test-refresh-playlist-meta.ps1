<#
  refresh-playlist-meta.ps1 の videoCount 反映と、取得失敗・異常値のときの保護を確かめるオフラインテスト。
  - YouTube Data API は呼ばない(Invoke-RestMethod をテスト内の関数に置き換える。キーはダミー)
  - データ・キャッシュは一時フォルダに作り、終わったら消す。リポジトリの data-*.js は変更しない
  使い方: powershell -ExecutionPolicy Bypass -File tests/test-refresh-playlist-meta.ps1
  -ScriptPath : 対象スクリプト(既定はリポジトリのもの。変更前との API 呼び出し比較に使える)
  -CallsOut   : シナリオごとの API 呼び出し一覧を JSON で保存する
#>
param(
  [string]$ScriptPath = (Join-Path (Split-Path $PSScriptRoot -Parent) "refresh-playlist-meta.ps1"),
  [string]$CallsOut
)
$ErrorActionPreference = "Stop"
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("vgame-refresh-test-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $tmp | Out-Null
$repoData = Join-Path (Split-Path $PSScriptRoot -Parent) "data-playlists.js"
$repoHash = (Get-FileHash $repoData).Hash
$utf8 = New-Object System.Text.UTF8Encoding($false)
$pass = 0; $fail = 0
$callLog = [ordered]@{}

function Check([string]$name, [bool]$ok, [string]$detail = "") {
  if ($ok) { $script:pass++; Write-Output "  [PASS] $name" }
  else { $script:fail++; Write-Output "  [FAIL] $name"; if ($detail) { Write-Output "        $detail" } }
}

# ---- API のモック(script より優先される global 関数) ----
$global:RM = $null
function global:Start-Sleep { param([Parameter(Position = 0)]$Seconds, $Milliseconds) }
function global:Invoke-RestMethod {
  param($Uri, $Method, $TimeoutSec)
  $isList = $Uri -match "/v3/playlists\?"
  $kind = if ($isList) { "playlists" } else { "playlistItems" }
  $key = if ($isList) { [regex]::Match($Uri, "[?&]id=([^&]*)").Groups[1].Value } else { [regex]::Match($Uri, "[?&]playlistId=([^&]*)").Groups[1].Value }
  $global:RM.calls.Add("$kind $key")
  $queue = $global:RM.errors[$(if ($isList) { "playlists" } else { $key })]
  if ($queue -and $queue.Count -gt 0) {
    $status = $queue[0]; $queue.RemoveAt(0)
    $ex = New-Object System.Exception "mock error"
    if ($status -ne "network") {
      $code = if ($status -eq "quota") { 403 } else { [int]$status }
      $ex | Add-Member -NotePropertyName Response -NotePropertyValue ([pscustomobject]@{ StatusCode = $code })
    }
    $er = New-Object System.Management.Automation.ErrorRecord($ex, "mock", [System.Management.Automation.ErrorCategory]::NotSpecified, $null)
    if ($status -eq "quota") { $er.ErrorDetails = New-Object System.Management.Automation.ErrorDetails('{"error":{"errors":[{"reason":"quotaExceeded"}]}}') }
    throw $er
  }
  if ($isList) {
    $items = @()
    foreach ($id in $key.Split(",")) {
      foreach ($k in $global:RM.lists.Keys) {
        if ($k -cne $id) { continue }
        $items += '{"id":"' + $k + '","snippet":{"thumbnails":' + $global:RM.listThumb + '}' + $global:RM.lists[$k] + '}'
      }
    }
    return (('{"items":[' + ($items -join ",") + ']}') | ConvertFrom-Json)
  }
  $date = $global:RM.dates[$key]; if (-not $date) { $date = "2026-01-10T00:00:00Z" }
  return (('{"items":[{"snippet":{"publishedAt":"' + $date + '","thumbnails":{"medium":{"url":"https://i.ytimg.com/vi/rep00000000/mqdefault.jpg"}}}}]}') | ConvertFrom-Json)
}
function Reset-Mock($lists) {
  $global:RM = @{ lists = $lists; dates = @{}; errors = @{}; calls = (New-Object System.Collections.Generic.List[string]); listThumb = "{}" }
}
function New-Detail($count) { return ',"contentDetails":{"itemCount":' + $count + '}' }   # count は JSON の値そのもの

function Entry([string]$id, [string]$pl, $count, [string]$date = "2026-01-10", [string]$thumb = "https://i.ytimg.com/vi/keep0000000/mqdefault.jpg") {
  $l = @("  {", "    id: `"$id`",", "    title: `"title $id`",", "    streamer: `"S`",", "    game: `"G`",", "    genre: `"other`",", "    playlistId: `"$pl`",")
  if ($thumb) { $l += "    thumbnailUrl: `"$thumb`"," }
  if ($null -ne $count) { $l += "    videoCount: $count," }
  $l += "    addedDate: `"2026-01-01`","
  if ($date) { $l += "    updatedDate: `"$date`"," }
  $l += "    popularity: 7", "  }"
  return ($l -join "`r`n")
}
$script:n = 0
function New-Case([string[]]$entries) {
  $script:n++
  $d = Join-Path $tmp "c$script:n"; New-Item -ItemType Directory -Path $d | Out-Null
  $data = Join-Path $d "data-playlists.js"
  [IO.File]::WriteAllText($data, "const PLAYLISTS = [`r`n" + ($entries -join ",`r`n") + "`r`n];`r`n", $utf8)
  return @{ data = $data; cache = (Join-Path $d "playlist-meta-cache.json"); before = [IO.File]::ReadAllText($data) }
}
function Invoke-Refresh($case, [string]$name, [hashtable]$extra = @{}) {
  $global:RM.calls.Clear()
  $out = @(); $err = $null
  try { $out = & $ScriptPath -ApiKey "DUMMY" -DataPath $case.data -CachePath $case.cache @extra 3>&1 } catch { $err = $_.Exception.Message }
  $callLog[$name] = @($global:RM.calls)
  return @{ out = ($out | Out-String); err = $err; text = [IO.File]::ReadAllText($case.data); calls = @($global:RM.calls) }
}
function Counts([string]$text) { return (@([regex]::Matches($text, 'videoCount: (\d+)') | ForEach-Object { $_.Groups[1].Value }) -join ",") }
function ChangedLines([string]$a, [string]$b) {
  $x = $a -split "`r?`n"; $y = $b -split "`r?`n"
  if ($x.Count -ne $y.Count) { return @("line count $($x.Count) -> $($y.Count)") }
  return @(for ($i = 0; $i -lt $x.Count; $i++) { if ($x[$i] -cne $y[$i]) { $y[$i].Trim() } })
}
function CacheOf($case, [string]$pl) { if (-not (Test-Path $case.cache)) { return $null }; return (Get-Content -Raw -Encoding UTF8 $case.cache | ConvertFrom-Json).$pl }
function Detail($r) { return @($r.calls | Where-Object { $_ -like "playlistItems *" }).Count }

try {
  Write-Output "1. 本数の増加・減少・変化なし"
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }; $global:RM.dates["PLa"] = "2026-02-03T00:00:00Z"
  $r = Invoke-Refresh $c "up"
  Check "1a. 5本→22本に更新" ((Counts $r.text) -eq "22") $r.out
  Check "1b. 変わる行は videoCount と updatedDate(取得した追加日)だけ" (((ChangedLines $c.before $r.text) -join "|") -eq 'videoCount: 22,|updatedDate: "2026-02-03",') ((ChangedLines $c.before $r.text) -join "|")
  $again = Invoke-Refresh $c "up-again"
  Check "1c. 同じ応答で再実行しても差分なし・明細取得なし" (($again.text -ceq $r.text) -and (Detail $again) -eq 0)
  $c = New-Case @((Entry "a" "PLa" 22)); Reset-Mock @{ PLa = (New-Detail 5) }
  $r = Invoke-Refresh $c "down"
  Check "1d. 22本→5本に更新" ((Counts $r.text) -eq "5") $r.out
  Check "1e. 追加日が同じなら変わる行は videoCount だけ(今日の日付にしない)" (((ChangedLines $c.before $r.text) -join "|") -eq 'videoCount: 5,') ((ChangedLines $c.before $r.text) -join "|")
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 5) }
  $r = Invoke-Refresh $c "same"
  Check "1f. 変化なし: ファイル不変・API は概要の1回だけ" (($r.text -ceq $c.before) -and $r.calls.Count -eq 1)

  Write-Output "2. 0本と本数フィールドの異常"
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 0) }
  $r = Invoke-Refresh $c "zero"
  Check "2a. 正常取得の0本は既存値を保持し、IDを警告に出す" (((Counts $r.text) -eq "5") -and $r.out -match "0本と取得された再生リスト.*PLa" -and $r.out -match "0本のため保留 1") $r.out
  $bad = [ordered]@{ "itemCount欠落" = ',"contentDetails":{}'; "contentDetails欠落" = ''; "null" = (New-Detail 'null'); "負数" = (New-Detail -3); "文字列" = (New-Detail '"22"'); "小数" = (New-Detail 2.5); "真偽値" = (New-Detail 'true') }
  foreach ($k in $bad.Keys) {
    $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = $bad[$k] }
    $r = Invoke-Refresh $c "bad-$k"
    $cached = CacheOf $c "PLa"
    Check "2b. $k : データ不変・明細取得なし・本数を記録しない" (($r.text -ceq $c.before) -and (Detail $r) -eq 0 -and $null -eq $cached.itemCount -and -not $r.err) "$($r.err) $($r.out)"
  }
  $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 5)); Reset-Mock @{ PLa = (New-Detail 8) }
  $r = Invoke-Refresh $c "missing-id"
  Check "2c. 応答に無い再生リストは保持し、他は更新" ((Counts $r.text) -eq "8,5") $r.out
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{}
  $r = Invoke-Refresh $c "empty-items"
  Check "2d. 空の応答はデータ不変" ($r.text -ceq $c.before)

  Write-Output "3. API・通信の失敗"
  foreach ($s in @(@{ n = "quota"; q = @("quota"); calls = 1 }, @{ n = "400"; q = @(400); calls = 1 }, @{ n = "500x3"; q = @(500, 500, 500); calls = 3 }, @{ n = "networkx3"; q = @("network", "network", "network"); calls = 3 })) {
    $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
    $global:RM.errors["playlists"] = [System.Collections.ArrayList]@($s.q)
    $r = Invoke-Refresh $c "overview-$($s.n)"
    Check "3a. 概要 $($s.n): 失敗終了・データ不変・呼び出し $($s.calls) 回" ($r.err -and ($r.text -ceq $c.before) -and $r.calls.Count -eq $s.calls) "$($r.err) calls=$($r.calls.Count)"
  }
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
  $global:RM.errors["playlists"] = [System.Collections.ArrayList]@("network", 503)
  $r = Invoke-Refresh $c "overview-transient"
  Check "3b. 一時的な失敗のあと成功すれば反映" ((-not $r.err) -and (Counts $r.text) -eq "22") "$($r.err) $($r.out)"
  $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 5)); Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail 9) }
  $global:RM.errors["PLb"] = [System.Collections.ArrayList]@(404)
  $r = Invoke-Refresh $c "detail-partial"
  Check "3c. 一部だけ明細失敗: 失敗分は保持・成功分は更新" ((Counts $r.text) -eq "22,5") $r.out
  $r = Invoke-Refresh $c "detail-partial-next"
  Check "3d. 次回実行で失敗分を取り直して反映" ((Counts $r.text) -eq "22,9" -and (Detail $r) -eq 1) $r.out
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
  $global:RM.errors["PLa"] = [System.Collections.ArrayList]@(500, 500, 500)
  $r = Invoke-Refresh $c "detail-nocache-fail"
  $next = Invoke-Refresh $c "detail-nocache-next"
  Check "3e. キャッシュなしで明細失敗: 保持し、次回も明細対象になる" ((Counts $r.text) -eq "5" -and (Detail $next) -eq 1 -and (Counts $next.text) -eq "22") "$($r.out) $($next.out)"
  $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 5)); Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail 120) }
  $r = Invoke-Refresh $c "budget" @{ MaxUnits = 3 }
  Check "3f. 上限で打ち切った分は保持(順序によらず、取得できない大きい方は5本のまま)" ((Counts $r.text) -match "^(22|5),5$") "$(Counts $r.text) $($r.out)"
  $r = Invoke-Refresh $c "budget-next"
  Check "3g. 次回で残りを反映" ((Counts $r.text) -eq "22,120") "$(Counts $r.text)"
  $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 5)); Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail 9) }
  $global:RM.errors["PLa"] = [System.Collections.ArrayList]@("quota"); $global:RM.errors["PLb"] = [System.Collections.ArrayList]@("quota")
  $r = Invoke-Refresh $c "detail-quota"
  Check "3h. 明細でクォータ超過: どちらも保持" ((-not $r.err) -and ($r.text -ceq $c.before)) "$($r.err) $($r.out)"

  Write-Output "4. 同一ID・ID の区別・既存データの保持"
  $c = New-Case @((Entry "a" "PLa" 5), (Entry "a2" "PLa" 5), (Entry "b" "PLb" 3)); Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail 3) }
  $r = Invoke-Refresh $c "dup-id"
  Check "4a. 同じ再生リストIDの複数エントリはすべて同じ本数" ((Counts $r.text) -eq "22,22,3") (Counts $r.text)
  $c = New-Case @((Entry "a" "PLabc" 5)); Reset-Mock @{ PLABC = (New-Detail 22) }
  $r = Invoke-Refresh $c "case-id"
  Check "4b. 大文字小文字だけ違うIDの本数は使わない" ($r.text -ceq $c.before) (Counts $r.text)
  $c = New-Case @((Entry "a" "PLa" $null)); Reset-Mock @{ PLa = (New-Detail 22) }
  $r = Invoke-Refresh $c "no-videocount-line"
  Check "4c. videoCount の無いエントリに行を追加しない" ($r.text -notmatch "videoCount")
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
  '{"PLa":{"itemCount":22,"date":"2026-01-10"}}' | Set-Content -Path $c.cache -Encoding UTF8
  $r = Invoke-Refresh $c "drift-backfill"
  Check "4d. キャッシュは追随済みでデータだけ古い本数は、明細取得なしで反映" ((Counts $r.text) -eq "22" -and (Detail $r) -eq 0) $r.out
  $c = New-Case @((Entry "a" "PLa" 5 "2026-01-10" "")); Reset-Mock @{ PLa = (New-Detail 6) }
  $global:RM.listThumb = '{"medium":{"url":"https://i.ytimg.com/vi/list0000000/mqdefault.jpg"}}'; $global:RM.dates["PLa"] = "2026-03-01T20:00:00Z"
  $r = Invoke-Refresh $c "with-thumb"
  Check "4e. 本数・更新日(JST)・欠落サムネイルを同時に反映" ($r.text -match 'videoCount: 6,' -and $r.text -match 'updatedDate: "2026-03-02"' -and $r.text -match 'thumbnailUrl: "https://i.ytimg.com/vi/list0000000/mqdefault.jpg"' -and $r.text -match 'popularity: 7') $r.text
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 6) }
  $global:RM.listThumb = '{"medium":{"url":"https://i.ytimg.com/vi/other000000/mqdefault.jpg"}}'
  $r = Invoke-Refresh $c "keep-thumb"
  Check "4f. 正常な既存サムネイルは置き換えない" ($r.text -match "keep0000000" -and $r.text -notmatch "other000000")

  Write-Output "5. 実行モード"
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
  '{"PLa":{"itemCount":22,"date":"2026-01-10"}}' | Set-Content -Path $c.cache -Encoding UTF8
  $r = Invoke-Refresh $c "applyonly" @{ ApplyOnly = $true }
  Check "5a. -ApplyOnly はキャッシュの古い本数を反映しない(API 0回)" (($r.text -ceq $c.before) -and $r.calls.Count -eq 0)
  $r = Invoke-Refresh $c "planonly" @{ PlanOnly = $true }
  Check "5b. -PlanOnly はファイルを変えない" ($r.text -ceq $c.before)
  $c = New-Case @((Entry "a" "PLa" 5 "2026-01-10" "")); Reset-Mock @{ PLa = (New-Detail 22) }
  $r = Invoke-Refresh $c "thumbonly" @{ ThumbOnly = $true }
  Check "5c. -ThumbOnly は videoCount を変えない" ((Counts $r.text) -eq "5")
  $many = 1..120 | ForEach-Object { Entry "m$_" "PLm$_" 1 }
  $lists = @{}; 1..120 | ForEach-Object { $lists["PLm$_"] = (New-Detail 1) }
  $c = New-Case $many; Reset-Mock $lists
  $r = Invoke-Refresh $c "batch"
  Check "5d. 120件は50件ずつ3回(追加の呼び出しなし)" ($r.calls.Count -eq 3 -and ($r.text -ceq $c.before)) "calls=$($r.calls.Count)"

  Check "9. リポジトリの data-playlists.js は変更していない" ((Get-FileHash $repoData).Hash -eq $repoHash)
}
finally {
  Remove-Item -Path Function:\global:Invoke-RestMethod, Function:\global:Start-Sleep -ErrorAction SilentlyContinue
  Remove-Variable -Name RM -Scope Global -ErrorAction SilentlyContinue
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}
if ($CallsOut) { [IO.File]::WriteAllText($CallsOut, ($callLog | ConvertTo-Json -Depth 4), $utf8) }
Write-Output "PASS: $pass  FAIL: $fail"
if ($fail -gt 0) { exit 1 }
exit 0
