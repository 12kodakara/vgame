<#
  refresh-playlist-meta.ps1 の videoCount 反映、取得失敗・異常値のときの保護、取得結果の記録を確かめるオフラインテスト。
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
  [void]$global:RM.urls.Add([string]$Uri)
  $queue = $global:RM.errors[$(if ($isList) { "playlists" } else { $key })]
  if ($global:RM.failBatch -and $key.StartsWith($global:RM.failBatch)) { $queue = [System.Collections.ArrayList]@(404) }
  if ($queue -and $queue.Count -gt 0) {
    $status = $queue[0]; $queue.RemoveAt(0)
    if ($status -eq "badshape") { return "<html>unexpected</html>" }
    if ($status -eq "timeout") { throw (New-Object System.Threading.Tasks.TaskCanceledException "mock error") }
    $ex = New-Object System.Exception ("mock error " + $global:RM.noise)
    if ($status -ne "network") {
      $code = if ($status -eq "quota") { 403 } else { [int]$status }
      $ex | Add-Member -NotePropertyName Response -NotePropertyValue ([pscustomobject]@{ StatusCode = $code })
    }
    $er = New-Object System.Management.Automation.ErrorRecord($ex, "mock", [System.Management.Automation.ErrorCategory]::NotSpecified, $null)
    if ($status -eq "quota") { $er.ErrorDetails = New-Object System.Management.Automation.ErrorDetails('{"error":{"errors":[{"reason":"quotaExceeded"}],"message":"' + $global:RM.noise + '"}}') }
    elseif ($global:RM.noise) { $er.ErrorDetails = New-Object System.Management.Automation.ErrorDetails($global:RM.noise) }
    throw $er
  }
  if ($isList) {
    $items = @()
    foreach ($id in $key.Split(",")) {
      foreach ($k in $global:RM.lists.Keys) {
        if ($k -cne $id) { continue }
        $tt = ""; if ($global:RM.titles -and $global:RM.titles.ContainsKey($k)) { $tt = '"title":"' + $global:RM.titles[$k] + '",' }
        $items += '{"id":"' + $k + '","snippet":{' + $tt + '"thumbnails":' + $global:RM.listThumb + '}' + $global:RM.lists[$k] + '}'
      }
    }
    return (('{"items":[' + ($items -join ",") + ']}') | ConvertFrom-Json)
  }
  if ($global:RM.pageItems -and $global:RM.pageItems[$key]) {
    $pg = [int]([regex]::Match($Uri, '[?&]pageToken=(\d+)').Groups[1].Value)
    $global:RM.partSeen = [regex]::Match($Uri, '[?&]part=([^&]*)').Groups[1].Value
    $np = $global:RM.pageItems[$key]; $nx = ''
    if ($pg + 1 -lt $np.Count) { $nx = ',"nextPageToken":"' + ($pg + 1) + '"' }
    return (('{"items":[' + ($np[$pg] -join ",") + ']' + $nx + '}') | ConvertFrom-Json)
  }
  $date = $global:RM.dates[$key]; if ($global:RM.pageDates) { $date = $global:RM.pageDates[[int]([regex]::Match($Uri, '[?&]pageToken=(\d+)').Groups[1].Value)] }; if (-not $date) { $date = "2026-01-10T00:00:00Z" }
  $next = ''
  if ($global:RM.pages[$key]) { $n = 1 + [int]([regex]::Match($Uri, '[?&]pageToken=(\d+)').Groups[1].Value); if ($n -lt $global:RM.pages[$key]) { $next = ',"nextPageToken":"' + $n + '"' } }
  return (('{"items":[{"snippet":{"publishedAt":"' + $date + '","thumbnails":{"medium":{"url":"https://i.ytimg.com/vi/rep00000000/mqdefault.jpg"}}}}]' + $next + '}') | ConvertFrom-Json)
}
function Reset-Mock($lists) {
  $global:RM = @{ lists = $lists; dates = @{}; errors = @{}; calls = (New-Object System.Collections.Generic.List[string]); urls = (New-Object System.Collections.ArrayList); listThumb = "{}"; pages = @{} }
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
  $params = @{ ApiKey = "DUMMY"; DataPath = $case.data; CachePath = $case.cache }; foreach ($k in $extra.Keys) { $params[$k] = $extra[$k] }
  try { $out = & $ScriptPath @params 3>&1 } catch { $err = $_.Exception.Message }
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
  Check "2a. 正常取得の0本は既存値を保持し、警告は件数だけ(IDを出さない)" (((Counts $r.text) -eq "5") -and ($r.out -match "0本と取得された再生リスト.*: 1 件" -and $r.out -cnotmatch "PLa") -and $r.out -match "0本のため保留 1") $r.out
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
  Check "4c. videoCount の無いエントリには、取得できた本数の行を addedDate の前に追加する(期限切れで削除された動画数を戻せる。DISCOVER-187F-T-1)" ($r.text -match "videoCount: 22," -and $r.text -match "(?s)videoCount: 22,\s+addedDate:" -and ([regex]::Matches($r.text, "videoCount")).Count -eq 1)
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
  ('{"PLa":{"itemCount":22,"countAt":"' + [datetime]::UtcNow.ToString("yyyy-MM-dd") + '","date":"2026-01-10"}}') | Set-Content -Path $c.cache -Encoding UTF8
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

  Write-Output "6. 取得結果の記録(-ReportPath)"
  function Invoke-Reported($case, [string]$name, [hashtable]$extra = @{}) {
    $rp = Join-Path (Split-Path $case.data -Parent) "report.json"
    Remove-Item $rp -ErrorAction SilentlyContinue
    $p = @{ ReportPath = $rp }; foreach ($k in $extra.Keys) { $p[$k] = $extra[$k] }
    $r = Invoke-Refresh $case $name $p
    $r.raw = if (Test-Path $p.ReportPath) { [IO.File]::ReadAllText($p.ReportPath) } else { $null }
    $r.report = if ($r.raw) { $r.raw | ConvertFrom-Json } else { $null }
    return $r
  }
  function Rec($r, [string]$pl) { return , @($r.report.records | Where-Object { $_.playlistId -ceq $pl }) }   # 5.1 でも常に配列
  function Cats($rec) { return (@($rec.issues | ForEach-Object { "$($_.stage)/$($_.category)" }) -join ",") }

  $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 9)); Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail 9) }
  $env:GITHUB_RUN_ID = "12345"; $env:GITHUB_RUN_ATTEMPT = "2"
  try { $r = Invoke-Reported $c "rep-ok" @{ CommitSha = "abc123" } } finally { Remove-Item Env:GITHUB_RUN_ID, Env:GITHUB_RUN_ATTEMPT -ErrorAction SilentlyContinue }
  $s = $r.report.summary
  Check "6a. 全件正常: completed・記録0件・失敗0件と判別できる" ($r.report.run.status -eq "completed" -and $r.raw -match '"records":\[\]' -and $s.recordedIds -eq 0 -and $s.overview.targetIds -eq 2 -and $s.overview.succeededIds -eq 2 -and $s.overview.failedIds -eq 0 -and $s.overview.notAttemptedIds -eq 0 -and $s.detail.succeededIds -eq 1 -and $s.detail.failedIds -eq 0) $r.raw
  Check "6b. 実行ID・commit・UTC日時・反映件数・API回数" ($r.report.run.runId -eq "12345" -and $r.report.run.runAttempt -eq "2" -and $r.report.run.commit -eq "abc123" -and $r.raw -match '"startedAt":"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ"' -and $s.videoCountEntries.increased -eq 1 -and $s.apiUnits -eq 2 -and $s.httpAttempts -eq 2 -and $r.report.run.dataWritten) $r.raw
  $withCalls = $r.calls -join "|"
  $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 9)); Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail 9) }
  $plain = Invoke-Refresh $c "rep-off"
  Check "6c. 記録の有無で API 呼び出しと出力データが同じ・省略時はファイルを作らない" (($plain.calls -join "|") -eq $withCalls -and $plain.text -ceq $r.text -and @(Get-ChildItem (Split-Path $c.data -Parent) -Filter "report*").Count -eq 0)

  $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 5)); Reset-Mock @{ PLa = (New-Detail 8) }
  $r = Invoke-Reported $c "rep-missing"; $x = Rec $r "PLb"
  Check "6d. 応答に無いID: missing_in_response・既存値保持・他は更新" ((Counts $r.text) -eq "8,5" -and $x.Count -eq 1 -and (Cats $x[0]) -eq "overview/missing_in_response" -and $x[0].finalResult -eq "unavailable" -and $x[0].existingVideoCount -eq 5 -and $null -eq $x[0].fetchedVideoCount -and $x[0].existingValueKept -and -not $x[0].retryNextRun -and (Rec $r "PLa").Count -eq 0 -and $r.report.run.status -eq "completed_with_issues" -and $r.report.summary.missingInResponseIds -eq 1) $r.raw

  $kinds = [ordered]@{ "itemCount欠落" = @(',"contentDetails":{}', "count_missing"); "contentDetails欠落" = @('', "count_missing"); "null" = @((New-Detail 'null'), "count_invalid"); "負数" = @((New-Detail -3), "count_invalid"); "文字列" = @((New-Detail '"22"'), "count_invalid"); "小数" = @((New-Detail 2.5), "count_invalid") }
  foreach ($k in $kinds.Keys) {
    $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = $kinds[$k][0] }
    $r = Invoke-Reported $c "rep-bad-$k"; $x = Rec $r "PLa"
    Check "6e. $k : $($kinds[$k][1])・取得本数は null・保持" (($r.text -ceq $c.before) -and (Cats $x[0]) -eq "overview/$($kinds[$k][1])" -and $null -eq $x[0].fetchedVideoCount -and $x[0].finalResult -eq "unavailable" -and $r.report.summary.invalidCountIds -eq 1) $r.raw
  }
  $c = New-Case @((Entry "a" "PLa" 5), (Entry "a2" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 0) }
  $r = Invoke-Reported $c "rep-zero"; $x = Rec $r "PLa"
  Check "6f. 0本: held_zero・取得0・既存5を保持・同一IDは1件に整理" (($r.text -ceq $c.before -or (Counts $r.text) -eq "5,5") -and $x.Count -eq 1 -and $x[0].finalResult -eq "held_zero" -and $x[0].fetchedVideoCount -eq 0 -and $x[0].existingVideoCount -eq 5 -and $x[0].existingValueKept -and $r.report.summary.zeroCountIds -eq 1 -and $r.report.summary.registeredEntries -eq 2 -and $r.report.summary.uniquePlaylistIds -eq 1 -and $r.report.summary.overview.succeededIds -eq 1) $r.raw
  Check "6f2. 0本: 出力は件数だけ(再生リストIDを出さない)" ($r.out -match "要確認\): 1 件" -and $r.out -cnotmatch "PLa") $r.out

  foreach ($s_ in @(@{ n = "network"; q = @("network", "network", "network"); cat = "network_error"; http = $null; att = 3; why = "overview_failed" }, @{ n = "timeout"; q = @("timeout", "timeout", "timeout"); cat = "timeout"; http = $null; att = 3; why = "overview_failed" }, @{ n = "api404"; q = @(404); cat = "api_error"; http = 404; att = 1; why = "overview_failed" }, @{ n = "api503"; q = @(503, 503, 503); cat = "api_error"; http = 503; att = 3; why = "overview_failed" }, @{ n = "quota"; q = @("quota"); cat = "quota_exceeded"; http = 403; att = 1; why = "overview_quota" })) {
    $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
    $global:RM.errors["playlists"] = [System.Collections.ArrayList]@($s_.q)
    $r = Invoke-Reported $c "rep-overview-$($s_.n)"; $x = Rec $r "PLa"; $i = $x[0].issues[0]
    Check "6g. 概要 $($s_.n): 失敗終了のまま記録(aborted)・$($s_.cat)" ($r.err -and ($r.text -ceq $c.before) -and $r.report.run.status -eq "aborted" -and $r.report.run.abortReason -eq $s_.why -and $r.report.run.phase -eq "overview" -and -not $r.report.run.dataWritten -and $i.category -eq $s_.cat -and $i.httpStatus -eq $s_.http -and $i.attempts -eq $s_.att -and $i.retries -eq ($s_.att - 1) -and $x[0].finalResult -eq "failed" -and $x[0].existingValueKept) "$($r.err) $($r.raw)"
  }
  $lists = @{}; 1..120 | ForEach-Object { $lists["PLm$_"] = (New-Detail 2) }
  $c = New-Case (1..120 | ForEach-Object { Entry "m$_" "PLm$_" 2 }); Reset-Mock $lists
  $second = (51..100 | ForEach-Object { "PLm$_" }) -join ","
  $global:RM.errors["playlists"] = [System.Collections.ArrayList]@()
  $global:RM.failBatch = "PLm51,"
  $r = Invoke-Reported $c "rep-batch-fail"; $global:RM.failBatch = $null
  $s = $r.report.summary
  Check "6h. 2番目のバッチが失敗: 成功50・失敗50・未実施20を区別" ($r.err -and $s.overview.targetIds -eq 120 -and $s.overview.succeededIds -eq 50 -and $s.overview.failedIds -eq 50 -and $s.overview.notAttemptedIds -eq 20 -and $s.recordedIds -eq 50) "$($r.err) $($s | ConvertTo-Json -Depth 4 -Compress)"

  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
  $global:RM.errors["playlists"] = [System.Collections.ArrayList]@("network"); $global:RM.errors["PLa"] = [System.Collections.ArrayList]@(500, "timeout")
  $r = Invoke-Reported $c "rep-recover"
  Check "6i. 再試行で復旧: 失敗に数えず復旧件数だけ(再試行も unit に数える。QUALITY-24B-9B-2)" ((Counts $r.text) -eq "22" -and $r.report.run.status -eq "completed" -and $r.report.summary.recordedIds -eq 0 -and $r.report.summary.recoveredByRetryRequests -eq 2 -and $r.report.summary.apiUnits -eq 5 -and $r.report.summary.httpAttempts -eq 5) $r.raw

  $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 5)); Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail 9) }
  $global:RM.errors["PLb"] = [System.Collections.ArrayList]@(500, 500, 500)
  $r = Invoke-Reported $c "rep-detail-fail"; $x = Rec $r "PLb"
  Check "6j. 明細失敗: failed・次回再試行・取得9は未反映。成功分は更新" ((Counts $r.text) -eq "22,5" -and (Cats $x[0]) -eq "detail/api_error" -and $x[0].finalResult -eq "failed" -and $x[0].retryNextRun -and $x[0].fetchedVideoCount -eq 9 -and $x[0].existingValueKept -and $r.report.summary.detail.succeededIds -eq 1 -and $r.report.summary.detail.failedIds -eq 1 -and $r.report.summary.detail.deferredIds -eq 0 -and (Rec $r "PLa").Count -eq 0) $r.raw
  Check "6j2. 明細失敗: 出力に再生リストIDを出さず、分類と件数が分かる" ($r.out -match "明細の取得に失敗した再生リストがあります \(api_error / HTTP 500\)" -and $r.out -match "失敗 1 件" -and $r.out -cnotmatch "PLa|PLb") $r.out

  $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 5)); Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail 9) }
  $global:RM.errors["PLa"] = [System.Collections.ArrayList]@("quota"); $global:RM.errors["PLb"] = [System.Collections.ArrayList]@("quota")
  $r = Invoke-Reported $c "rep-detail-quota"; $s = $r.report.summary
  $all = (@($r.report.records | ForEach-Object { Cats $_ }) | Sort-Object) -join ";"
  Check "6k. 明細クォータ超過: 失敗1と持ち越し1を区別" ((-not $r.err) -and $s.detail.failedIds -eq 1 -and $s.detail.deferredIds -eq 1 -and $all -eq "detail/carried_over_quota;detail/quota_exceeded" -and @($r.report.records | Where-Object { $_.retryNextRun }).Count -eq 2) $r.raw

  $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 5)); Reset-Mock @{ PLa = (New-Detail 120); PLb = (New-Detail 130) }
  $r = Invoke-Reported $c "rep-budget" @{ MaxUnits = 1 }; $s = $r.report.summary
  Check "6l. 上限で持ち越し: deferred(失敗ではない)・応答の取得は発生しない" ($s.detail.targetIds -eq 2 -and $s.detail.deferredIds -eq 2 -and $s.detail.failedIds -eq 0 -and @($r.report.records | Where-Object { $_.finalResult -eq "deferred" -and (Cats $_) -eq "detail/carried_over_limit" -and $null -eq $_.issues[0].attempts }).Count -eq 2 -and (Detail $r) -eq 0) $r.raw

  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
  $global:RM.errors["PLa"] = [System.Collections.ArrayList]@("badshape")
  $r = Invoke-Reported $c "rep-detail-shape"; $x = Rec $r "PLa"
  Check "6m. 明細の応答が想定外の形式: invalid_response・本数は反映しない" ((Counts $r.text) -eq "5" -and (Cats $x[0]) -eq "detail/invalid_response" -and $x[0].finalResult -eq "failed") $r.raw
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
  $global:RM.errors["playlists"] = [System.Collections.ArrayList]@("badshape")
  $r = Invoke-Reported $c "rep-overview-shape"
  Check "6n. 概要の応答がすべて想定外の形式: 正常終了にしない" ($r.err -and ($r.text -ceq $c.before) -and $r.report.run.status -eq "aborted" -and $r.report.run.abortReason -eq "invalid_response" -and (Cats (Rec $r "PLa")[0]) -eq "overview/invalid_response") "$($r.err) $($r.raw)"

  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 0) }
  $global:RM.errors["PLa"] = [System.Collections.ArrayList]@(404)
  $r = Invoke-Reported $c "rep-multi-issue"; $x = Rec $r "PLa"
  Check "6o. 同一IDの複数の問題は1件にまとめる" ($x.Count -eq 1 -and (Cats $x[0]) -eq "overview/zero_count,detail/api_error" -and $x[0].finalResult -eq "failed" -and $x[0].fetchedVideoCount -eq 0) $r.raw

  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
  $r = Invoke-Refresh $c "rep-unwritable" @{ ReportPath = (Join-Path $tmp "no-such-dir\report.json") }
  Check "6p. 記録を書けなくても更新は完了し、警告を出す" ((-not $r.err) -and (Counts $r.text) -eq "22" -and $r.out -match "取得結果の記録を書き出せませんでした" -and $r.out -match "記録に失敗しました") "$($r.err) $($r.out)"

  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
  [IO.File]::WriteAllText($c.cache, "{ broken", $utf8)
  $r = Invoke-Reported $c "rep-crash-cache"
  Check "6q. 異常終了(キャッシュ破損): aborted・データ不変" ($r.err -and ($r.text -ceq $c.before) -and $r.report.run.status -eq "aborted" -and $r.report.run.abortReason -eq "unexpected_error" -and $r.report.run.phase -eq "load") "$($r.err) $($r.raw)"
  $broken = (Entry "a" "PLa" 5 "") -replace 'addedDate', 'xxxDate'
  $c = New-Case @($broken); Reset-Mock @{ PLa = (New-Detail 22) }
  $r = Invoke-Reported $c "rep-crash-apply"; $s = $r.report.summary
  Check "6r. 反映中の異常終了: aborted(apply)・データ不変" ($r.err -and ($r.text -ceq $c.before) -and $r.report.run.status -eq "aborted" -and $r.report.run.phase -eq "apply" -and -not $r.report.run.dataWritten -and $s.overview.succeededIds -eq 1) "$($r.err) $($r.raw)"
  Check "6r2. 反映中の異常終了: 例外に再生リストIDを出さない" ("$($r.err)" -match "addedDate が見つからない" -and "$($r.err) $($r.out)" -cnotmatch "PLa") "$($r.err)"
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{}
  $r = Invoke-Reported $c "rep-nokey" @{ ApiKey = "" }
  Check "6s. APIキーなし: aborted(missing_api_key)・API 0回" ($r.err -and $r.report.run.abortReason -eq "missing_api_key" -and $r.calls.Count -eq 0) "$($r.err) $($r.raw)"

  $leak = @()
  foreach ($q in @(@("network", "network", "network"), @(403))) {
    $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
    $global:RM.errors["playlists"] = [System.Collections.ArrayList]@($q)
    $r = Invoke-Reported $c "rep-secret" @{ ApiKey = "SECRETKEY0123456789" }
    $leak += $r.raw
  }
  Check "6t0. 指定したキーが実際に API の呼び出しに使われている(検査の前提)" (($global:RM.urls -join "") -match "key=SECRETKEY0123456789")
  Check "6t. 記録にAPIキー・URL・例外メッセージ・応答本文が無い" ($leak.Count -eq 2 -and ($leak -join "") -notmatch "SECRETKEY|googleapis|https?://|key=|mock error|quotaExceeded")
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
  $r = Invoke-Reported $c "rep-planonly" @{ PlanOnly = $true }
  Check "6u. -PlanOnly も記録でき、データは不変" (($r.text -ceq $c.before) -and $r.report.run.mode -eq "planOnly" -and $r.report.run.status -eq "completed" -and $r.report.summary.detail.targetIds -eq 1) $r.raw

  Write-Output "7. 公開する記録の安全性とワークフローの順序・条件"
  # すべて架空の値(実際の秘密情報は使わない)
  $fakes = @("FAKEAPIKEY_AIzaSy000000000000", "ghp_FAKE0000000000000000", "Authorization: Bearer FAKEBEARER123", "https://user:FAKEPASS@example.invalid/x?key=FAKEURLKEY", "C:/Users/fakeuser/secret.txt", "fake.person@example.invalid", "FAKE_UNPUBLISHED_PLcandidate")
  $noise = $fakes -join " "
  $texts = @(); $recorded = @()
  foreach ($q in @("network", "timeout", "403", "quota", "badshape", "fields")) {
    $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 9))
    Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail ('"' + $noise + '"')); PLunregistered = (New-Detail 3) }
    $global:RM.noise = $noise
    if ($q -ne "fields") { $global:RM.errors["PLa"] = [System.Collections.ArrayList]@($q, $q, $q) }
    $r = Invoke-Reported $c "rep-noise-$q" @{ ApiKey = $fakes[0] }
    $texts += $r.raw; $texts += $r.out
    $recorded += @($r.report.records | ForEach-Object { $_.playlistId })
    $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }; $global:RM.noise = $noise
    $global:RM.errors["playlists"] = [System.Collections.ArrayList]@($(if ($q -eq "fields") { "badshape" } else { $q }), "403", "403")
    if ($q -eq "network" -or $q -eq "timeout") { $global:RM.errors["playlists"] = [System.Collections.ArrayList]@($q, $q, $q) }
    $r = Invoke-Reported $c "rep-noise-ov-$q" @{ ApiKey = $fakes[0] }
    $texts += $r.raw; $texts += $r.out
    $recorded += @($r.report.records | ForEach-Object { $_.playlistId })
  }
  $all = $texts -join "`n"
  $hit = @($fakes + @("FAKE", "ghp_", "Bearer", "https?://", "key=", "mock error", $tmp) | Where-Object { $all -match $(if ($_ -eq "https?://") { $_ } else { [regex]::Escape($_) }) })
  Check "7a. 記録と出力に架空のキー・トークン・認証ヘッダー・URL・パス・メール・例外/応答本文が無い" ($hit.Count -eq 0 -and $texts.Count -ge 12) ($hit -join ",")
  Check "7b. 記録されるIDは登録データにある再生リストだけ" (@($recorded).Count -gt 0 -and @($recorded | Where-Object { "PLa", "PLb" -cnotcontains $_ }).Count -eq 0) (($recorded | Select-Object -Unique) -join ",")
  Check "7c. 記録の項目名が決められた範囲だけ" ((@($texts | Where-Object { $_ -like '{*' } | ForEach-Object { [regex]::Matches($_, '"([A-Za-z_]+)":') | ForEach-Object { $_.Groups[1].Value } } | Sort-Object -Unique) | Where-Object { "abortReason apiUnits attempts category commit dataWritten deferredIds detail decreased existingValueKept existingVideoCount failedIds fetchedVideoCount finalResult httpAttempts httpStatus increased invalidCountIds issues maxUnits missingInResponseIds mode notAttemptedIds occurredAt overview phase playlistId recordedIds records recoveredByRetryRequests registeredEntries retries retryNextRun run runAttempt runId schemaVersion stage startedAt status succeededIds summary targetIds uniquePlaylistIds updatedAt videoCountEntries zeroCountIds periodic enabled due overlapWithNormal skippedUnavailable selectedIds succeededIds failedIds notReachedIds units invalidDateIds".Split(" ") -cnotcontains $_ }).Count -eq 0)

  $wf = [IO.File]::ReadAllText((Join-Path (Split-Path $PSScriptRoot -Parent) ".github/workflows/refresh-playlist-meta.yml")) -replace "`r", ""
  $steps = @{}; $order = @()
  # 手順の検査は refresh ジョブだけを対象にする(後ろの prune-caches ジョブは QUALITY-24B-9B-2 で追加。別のテストで検査)
  foreach ($part in ((($wf -split "(?m)^  prune-caches:")[0]) -split "(?m)^      - name: " | Select-Object -Skip 1)) { $name = ($part -split "`n")[0].Trim(); $steps[$name] = ($part -replace "(?m)^\s*#.*$", ""); $order += $name }
  function At([string]$name) { return [array]::IndexOf($order, $name) }
  $save = $steps["差分取得キャッシュを保存"]; $restore = $steps["差分取得キャッシュを復元"]; $sum = $steps["取得結果を要約"]; $res = $steps["データ更新と記録保存の結果を表示"]
  Check "7d. キャッシュ保存は commit の後・取得結果の要約より前" ((At "差分があれば commit して push") -ge 0 -and (At "差分取得キャッシュを保存") -gt (At "差分があれば commit して push") -and (At "取得結果を要約") -gt (At "差分取得キャッシュを保存")) ($order -join " / ")
  Check "7e. キャッシュは前の手順がすべて成功したときだけ保存(always を使わない)" ($save -match "if: success\(\) && steps\.secret\.outputs\.has_key == 'true'" -and $save -notmatch "always\(\)|failure\(\)" -and $save -match "actions/cache/save@v5" -and $save -match "steps\.cache_key\.outputs\.key" -and $wf -notmatch "uses: actions/cache@")
  Check "7f. 復元キーは実行ID+再実行番号、同じ接頭辞で過去分を復元" ($restore -match "actions/cache/restore@v5" -and $restore -match 'key: playlist-meta-cache-\$\{\{ github\.run_id \}\}-\$\{\{ github\.run_attempt \}\}' -and $restore -match "restore-keys: playlist-meta-cache-")
  Check "7g. 記録を artifact に保存しない・要約は件数だけ(公開リポジトリに API 由来の個別データを残さない。QUALITY-24)・失敗時も要約する" ($wf -notmatch "upload-artifact|playlist-refresh-report-" -and $sum -match "if: always\(\)" -and $sum -match 'playlist-refresh-report\.json' -and $sum -notmatch "playlistId|VideoCount\b|Artifacts")
  Check "7j. 想定外の差分は行数だけを出す(差分の本文をログに出さない)" ($steps["差分を検査"] -match 'wc -l' -and $steps["差分を検査"] -notmatch 'unexpected\}" \| head')
  Check "7k. API 使用量の表記「API N unit」・workflow 名を維持(DISCOVER の集計が使う)" ($wf -match "(?m)^name: playlist metadata refresh$" -and $sum -match 'API \$\(\$s\.apiUnits\)unit')
  Check "7h. 失敗を隠す設定は「取得日時の記録」「単発実況の取り直し」「アイコンの取り直し」の3か所だけ(失敗は結果の表示に出す。期限切れの検査は失敗を隠さない)で、結果の区別を表示する" (([regex]::Matches($wf, "continue-on-error")).Count -eq 3 -and $steps["VTuberのアイコンを取り直す"] -match "continue-on-error: true" -and $steps["VTuberのアイコンを取り直す"] -match "--step icons --cap 14" -and $steps["VTuberのアイコンを取り直す"] -match "--period-days 14 " -and $res -match "steps\.icons\.outcome" -and $steps["取得日時の記録を更新し、29日以上の API 由来の項目を削除"] -match "continue-on-error: true" -and $steps["単発実況の動画を取り直す"] -match "continue-on-error: true" -and $steps["期限切れの API 由来データが残っていないことを確認"] -notmatch "continue-on-error" -and $res -match "steps\.record\.outcome" -and $res -match "steps\.expiry_check\.outcome" -and (At "データ更新と記録保存の結果を表示") -eq ($order.Count - 1) -and $res -match "steps\.summary\.outcome" -and $wf -notmatch "steps\.upload\." -and $res -match "steps\.commit\.outcome")
  Check "7i. 実行時刻・権限は従来のまま、commit と再生成は差分があるときだけ" ($wf -match 'cron: "0 19 \* \* \*"' -and $wf -match "permissions:\n  contents: write\n  pages: write\n\n" -and $steps["差分があれば commit して push"] -match "if: \$\{\{ !cancelled\(\) && steps\.expiry_check\.outcome == 'success' && steps\.diff\.outcome == 'success' && steps\.generate\.outcome != 'failure' && \(steps\.diff\.outputs\.changed == 'true' \|\| steps\.record\.outputs\.changed == 'true' \|\| steps\.icons\.outputs\.changed == 'true'\) \}\}" -and $steps["差分があれば commit して push"] -match "git add [^\n]*\bdata-icons\.js\b" -and $steps["GitHub Pages のビルドを要求"] -match "if: \$\{\{ !cancelled\(\) && steps\.commit\.outcome == 'success' \}\}" -and $steps["差分があれば commit して push"] -notmatch "report")

  Write-Output "8. 取得状態の入力(-ResultPath)"
  $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 9), (Entry "z" "PLz" 3)); Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail 0) }
  $res = Join-Path (Split-Path $c.data -Parent) "result.json"
  $r = Invoke-Refresh $c "result" @{ ResultPath = $res; ApiKey = "SECRETKEY0123456789" }
  $raw = [IO.File]::ReadAllText($res); $o = $raw | ConvertFrom-Json
  $ok = @{}; foreach ($p in $o.overviewOk) { $ok[$p[0]] = $p[1] }
  Check "8a. 成功ID・本数・明細成功・問題を ID 別に書き出す" ($ok.Count -eq 2 -and $ok["PLa"] -eq 22 -and $ok["PLb"] -eq 0 -and @($o.registeredIds).Count -eq 3 -and @($o.detailOk) -contains "PLa" -and @($o.problems | Where-Object { $_.playlistId -ceq "PLz" -and $_.category -eq "missing_in_response" }).Count -eq 1 -and $o.run.status -eq "completed_with_issues" -and $o.run.mode -eq "full") $raw
  Check "8b. キー・URLを含まない" ($raw -notmatch "SECRETKEY|googleapis|https?://|key=")
  $c2 = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 9), (Entry "z" "PLz" 3)); Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail 0) }
  $r2 = Invoke-Refresh $c2 "result-off"
  Check "8c. 指定の有無で API 呼び出しと出力データが同じ" (($r2.calls -join "|") -eq ($r.calls -join "|") -and $r2.text -ceq $r.text)
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }; $res = Join-Path (Split-Path $c.data -Parent) "result.json"
  $global:RM.errors["playlists"] = [System.Collections.ArrayList]@("quota")
  $r = Invoke-Refresh $c "result-quota" @{ ResultPath = $res }
  $o = Get-Content -Raw -Encoding UTF8 $res | ConvertFrom-Json
  Check "8d. 中断した実行も aborted として書き出す" ($r.err -and $o.run.status -eq "aborted" -and @($o.overviewOk).Count -eq 0 -and $o.problems[0].category -eq "quota_exceeded") "$($r.err)"

  Write-Output "8e. タイトルの取得確認(DISCOVER-187F-U)"
  $own = (Entry "z" "PLz" 3).Replace("    streamer:", "    titleOrigin: `"own`",`r`n    streamer:")
  $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 9), $own); Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail 4); PLz = (New-Detail 3) }
  $global:RM.titles = @{ PLa = "title a"; PLb = "別の題名"; PLz = "title z" }
  $res = Join-Path (Split-Path $c.data -Parent) "result.json"
  $r = Invoke-Refresh $c "result-title" @{ ResultPath = $res }
  $raw = [IO.File]::ReadAllText($res); $o = $raw | ConvertFrom-Json
  Check "8e. 概要の応答が登録タイトルと一致した再生リストだけ titleOk に入る(不一致・独自(titleOrigin: own)は入らない)" (@($o.titleOk).Count -eq 1 -and @($o.titleOk) -contains "PLa") ($o.titleOk -join ",")
  Check "8f. 登録データのタイトルは書き換えない・API のタイトルを結果に書かない" ($r.text -match 'title: "title a"' -and $r.text -match 'title: "title b"' -and $raw -notmatch "別の題名|title z")
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }
  $res = Join-Path (Split-Path $c.data -Parent) "result.json"
  $r = Invoke-Refresh $c "result-notitle" @{ ResultPath = $res }
  $o = Get-Content -Raw -Encoding UTF8 $res | ConvertFrom-Json
  Check "8g. 応答にタイトルが無ければ確認しない(titleOk は空)" (@($o.titleOk).Count -eq 0)

  Write-Output "8k. 登録と異なるタイトルの受け渡し(-TitlesPath。QUALITY-23D-2A)"
  $q = (Entry "q" "PLq" 3).Replace('title: "title q"', 'title: "\"夜\"シリーズ \u007bA\u007d"')
  $site = (Entry "s" "PLs" 3).Replace("    streamer:", "    titleOrigin: `"site`",`r`n    streamer:")
  $c = New-Case @((Entry "a" "PLa" 3), (Entry "b" "PLb" 3), $own, $q, $site, (Entry "n" "PLn" 3), (Entry "m" "PLm" 3))
  Reset-Mock @{ PLa = (New-Detail 3); PLb = (New-Detail 3); PLz = (New-Detail 3); PLq = (New-Detail 3); PLs = (New-Detail 3); PLn = (New-Detail 3) }
  $global:RM.titles = @{ PLa = "title a"; PLb = "新しい題名"; PLz = "API の題名"; PLq = '\"夜\"シリーズ {A}'; PLs = "元の題名" }
  $res = Join-Path (Split-Path $c.data -Parent) "result.json"; $tp = Join-Path (Split-Path $c.data -Parent) "titles.json"
  $r = Invoke-Refresh $c "titles" @{ ResultPath = $res; TitlesPath = $tp }
  $raw = [IO.File]::ReadAllText($res); $o = $raw | ConvertFrom-Json; $t = [IO.File]::ReadAllText($tp) | ConvertFrom-Json
  $map = @{}; foreach ($p in $t.titles) { $map[$p[0]] = $p[1] }
  Check "8k. 引用符・波かっこを含むタイトルも一致と判定する" ((@($o.titleOk | Sort-Object) -join ",") -eq "PLa,PLq") ($o.titleOk -join ",")
  Check "8l. 受け渡すのは不一致とサイト表記だけ(一致・独自・タイトルなし・応答なしは含めない)" ($map.Count -eq 2 -and $map["PLb"] -ceq "新しい題名" -and $map["PLs"] -ceq "元の題名" -and $t.startedAt -eq $o.run.startedAt) (($map.Keys | Sort-Object) -join ",")
  Check "8l2. 独自タイトル(own)の応答は、誤設定の確認用に ownTitles に分けて渡す(titles・titleOk には入れない。QUALITY-23D-2B)" (@($t.ownTitles).Count -eq 1 -and $t.ownTitles[0][0] -ceq "PLz" -and $t.ownTitles[0][1] -ceq "API の題名")
  Check "8m. 登録データは変えず、ログ・取得結果にタイトルとIDを出さない" ($r.text -ceq $c.before -and $r.out -notmatch "題名|シリーズ|PL[abqs]" -and $raw -notmatch "題名|シリーズ" -and $r.out -match "登録と異なるタイトル: 2 件") $r.out
  Check "8n. 追加の API 呼び出しはない(概要の1回だけ)" ($r.calls.Count -eq 1) ($r.calls -join "|")
  Remove-Item $tp; $global:RM.errors["playlists"] = [System.Collections.ArrayList]@("quota")
  $r = Invoke-Refresh $c "titles-quota" @{ ResultPath = $res; TitlesPath = $tp }
  Check "8o. 取得に失敗した実行ではタイトルを書き出さない" ($r.err -and -not (Test-Path $tp))

  Write-Output "8h. 差分取得キャッシュの期限管理(DISCOVER-187F-U)"
  $c = New-Case @((Entry "a" "PLa" 22), (Entry "b" "PLb" 22), (Entry "c" "PLc" 22)); Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail 22); PLc = (New-Detail 22) }
  $yest = (Get-Date).AddDays(-1).ToString("yyyy-MM-dd")
  $cj = '{"PLa":{"itemCount":22,"checkedAt":"2020-01-01","date":"2020-01-01","playlistThumb":"https://i.ytimg.com/vi/old/mqdefault.jpg","playlistThumbAt":"2020-01-01"},"PLb":{"itemCount":22,"checkedAt":"' + $yest + '","date":"2026-01-10"},"PLc":{"itemCount":22}}'
  [IO.File]::WriteAllText($c.cache, $cj, $utf8)
  $r = Invoke-Refresh $c "cache-expiry"
  Check "8h. 取得から28日以上たったキャッシュの値(a: 本数・明細・サムネイルの3種類)は使わず取り除く" ($r.out -match "28日以上たった API 由来の値を 3 件分取り除き") $r.out
  Check "8i. 取得日時が無い値(c)は現在日時で補完せず取り除く。28日未満(b)は取り除かない(QUALITY-24B-9B-2)" ($r.out -match "取得日時が不明の値を 1 件分取り除き" -and $null -eq (CacheOf $c "PLc").date -and (CacheOf $c "PLb").checkedAt -eq $yest -and (CacheOf $c "PLb").date -eq "2026-01-10") $r.out
  Check "8j. 期限切れの値を取り除いたあとも、実行はエラーなく完了する" ($r.err -eq $null) $r.err

  Write-Output "10. 定期詳細再取得(-PeriodicPlanPath)"
  function New-Plan($case, [string[]]$order, [int]$max = 10) {
    $p = Join-Path (Split-Path $case.data -Parent) "plan.json"
    [IO.File]::WriteAllText($p, ([ordered]@{ schemaVersion = 1; maxIds = $max; order = $order } | ConvertTo-Json -Compress), $utf8)
    return $p
  }
  function Run-Periodic($case, [string]$name, [string[]]$order, [int]$max = 10, [hashtable]$more = @{}) {
    $d = Split-Path $case.data -Parent
    $extra = @{ PeriodicPlanPath = (New-Plan $case $order $max); ReportPath = (Join-Path $d "rep.json"); ResultPath = (Join-Path $d "res.json") }
    foreach ($k in $more.Keys) { $extra[$k] = $more[$k] }
    $x = Invoke-Refresh $case $name $extra
    $x.rep = Get-Content -Raw -Encoding UTF8 $extra.ReportPath | ConvertFrom-Json
    $x.res = Get-Content -Raw -Encoding UTF8 $extra.ResultPath | ConvertFrom-Json
    $x.detail = @($x.calls | Where-Object { $_ -like "playlistItems *" } | ForEach-Object { $_.Substring(14) })
    return $x
  }
  $three = @((Entry "a" "PLa" 5), (Entry "b" "PLb" 5), (Entry "c" "PLc" 5))
  function Same3 { Reset-Mock @{ PLa = (New-Detail 5); PLb = (New-Detail 5); PLc = (New-Detail 5) } }

  $c = New-Case $three; Same3; $global:RM.dates["PLb"] = "2026-03-05T00:00:00Z"
  $r = Run-Periodic $c "p-order" @("PLc", "PLb", "PLa") 2
  Check "10a. 変化が無くても計画の順に上限件数まで取り直す" (($r.detail -join ",") -eq "PLc,PLb" -and $r.rep.summary.periodic.succeededIds -eq 2 -and @($r.res.detailOk).Count -eq 2) "$($r.detail -join ',') $($r.err) $($r.out)"
  Check "10b. 通常の詳細件数に数えない・持ち越し記録を作らない" ($r.rep.summary.detail.targetIds -eq 0 -and $r.rep.summary.detail.succeededIds -eq 0 -and $r.rep.summary.detail.deferredIds -eq 0 -and $r.rep.run.status -eq "completed" -and @($r.res.problems).Count -eq 0)
  Check "10c. 更新日だけを反映し、本数は変えない" ((Counts $r.text) -eq "5,5,5" -and $r.text -match '2026-03-05')

  $c = New-Case $three; Reset-Mock @{ PLa = (New-Detail 8); PLb = (New-Detail 5) }
  $r = Run-Periodic $c "p-overlap" @("PLa", "PLc", "PLb", "PLb")
  Check "10d. 通常対象・重複指定を2回取らず、概要を取得できないIDは除く" (($r.detail -join ",") -eq "PLa,PLb" -and $r.rep.summary.periodic.overlapWithNormal -eq 2 -and $r.rep.summary.periodic.skippedUnavailable -eq 1 -and $r.rep.summary.detail.succeededIds -eq 1 -and $r.rep.summary.periodic.succeededIds -eq 1) "$($r.detail -join ',') $($r.rep.summary.periodic | ConvertTo-Json -Compress)"

  $c = New-Case $three; Same3; $global:RM.errors["PLa"] = [System.Collections.ArrayList]@(404)
  $r = Run-Periodic $c "p-fail" @("PLa", "PLb")
  Check "10e. 定期分の失敗: 既存値を保持して次へ進み、失敗に1件" ((($r.detail -join ",") -eq "PLa,PLb") -and $r.rep.summary.periodic.failedIds -eq 1 -and $r.rep.summary.periodic.succeededIds -eq 1 -and $r.rep.summary.detail.failedIds -eq 0 -and $r.text -ceq $c.before -and (CacheOf $c "PLa").checkedAt -eq $null) "$($r.detail -join ',') $($r.out)"
  $c = New-Case $three; Same3; $global:RM.errors["PLa"] = [System.Collections.ArrayList]@(500)
  $r = Run-Periodic $c "p-retry" @("PLa")
  Check "10f. 再試行で成功すれば成功1件(重複取得に数えない)" ($r.rep.summary.periodic.succeededIds -eq 1 -and $r.rep.summary.periodic.units -eq 2 -and $r.detail.Count -eq 2) "$($r.out)"
  $c = New-Case $three; Same3; $global:RM.errors["PLa"] = [System.Collections.ArrayList]@("quota")
  $r = Run-Periodic $c "p-quota" @("PLa", "PLb")
  Check "10g. クォータ超過で止め、残りは失敗にしない" ($r.detail.Count -eq 1 -and $r.rep.summary.periodic.failedIds -eq 1 -and $r.rep.summary.periodic.notReachedIds -eq 1 -and @($r.res.problems | Where-Object { $_.playlistId -ceq "PLb" }).Count -eq 0 -and -not $r.err) "$($r.out)"

  $big = @((Entry "a" "PLa" 120), (Entry "b" "PLb" 5), (Entry "c" "PLc" 5))
  function Big3 { Reset-Mock @{ PLa = (New-Detail 120); PLb = (New-Detail 5); PLc = (New-Detail 5) }; $global:RM.pages["PLa"] = 3 }
  $c = New-Case $big; Big3
  $r = Run-Periodic $c "p-pages" @("PLa", "PLb")
  Check "10h. 大きい再生リストは全ページを取り、unit に数える" ($r.detail.Count -eq 4 -and $r.rep.summary.periodic.units -eq 4 -and $r.rep.summary.apiUnits -eq 5) "$($r.detail.Count) $($r.rep.summary.apiUnits)"
  $c = New-Case $big; Big3
  $r = Run-Periodic $c "p-budget" @("PLb", "PLa", "PLc") 10 @{ PeriodicMaxUnits = 2 }
  Check "10i. 定期分の unit 上限に収まらないものは飛ばして続ける" (($r.detail -join ",") -eq "PLb,PLc") ($r.detail -join ",")
  $c = New-Case $big; Big3
  $r = Run-Periodic $c "p-bighead" @("PLa", "PLb") 10 @{ PeriodicMaxUnits = 2 }
  Check "10j. 先頭が定期分の上限より大きくても取得する(永久に残さない)" ($r.rep.summary.periodic.succeededIds -eq 1 -and $r.detail.Count -eq 3) "$($r.detail -join ',')"
  $c = New-Case $big; Big3; $global:RM.pages["PLa"] = 9
  $r = Run-Periodic $c "p-maxunits" @("PLa") 10 @{ MaxUnits = 4 }
  Check "10k. 見積もりよりページが多くても MaxUnits を超えず、失敗にしない" ($r.rep.summary.apiUnits -eq 4 -and $r.rep.summary.periodic.failedIds -eq 0 -and $r.rep.summary.periodic.notReachedIds -eq 1 -and @($r.res.problems).Count -eq 0 -and @($r.res.detailOk).Count -eq 0 -and $r.text -ceq $c.before) "$($r.rep.summary.apiUnits) $($r.out)"

  $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 5), (Entry "c" "PLc" 5), (Entry "d" "PLd" 5))
  Reset-Mock @{ PLa = (New-Detail 6); PLb = (New-Detail 6); PLc = (New-Detail 6); PLd = (New-Detail 5) }
  $r = Run-Periodic $c "p-reserve" @("PLd") 10 @{ MaxUnits = 4; PeriodicReserveUnits = 1 }
  Check "10l. 通常更新が多くても定期分の枠を残し、通常の残りは持ち越し" ($r.detail.Count -eq 3 -and $r.detail[2] -ceq "PLd" -and $r.rep.summary.detail.deferredIds -eq 1 -and $r.rep.summary.periodic.succeededIds -eq 1 -and @((Counts $r.text) -split "," | Where-Object { $_ -eq "6" }).Count -eq 2) "$($r.detail -join ',') $(Counts $r.text)"

  $c = New-Case $three; Same3; $bad = Join-Path (Split-Path $c.data -Parent) "bad.json"; "{ broken" | Set-Content $bad
  $r = Invoke-Refresh $c "p-badplan" @{ PeriodicPlanPath = $bad }
  $r2 = Invoke-Refresh $c "p-noplan" @{ PeriodicPlanPath = (Join-Path $tmp "none.json") }
  Check "10m. 計画が壊れている・無いときは従来どおり" (-not $r.err -and -not $r2.err -and $r.calls.Count -eq 1 -and $r2.calls.Count -eq 1)
  $c = New-Case $three; Same3
  $r = Run-Periodic $c "p-planonly" @("PLa") 10 @{ PlanOnly = $true }
  Check "10n. -PlanOnly は定期分も取得しない" ($r.detail.Count -eq 0 -and $r.text -ceq $c.before)

  Write-Output "11. 更新日の根拠と不要な差分"
  function Date-Of([string]$text) { return (@([regex]::Matches($text, 'updatedDate: "([^"]*)"') | ForEach-Object { $_.Groups[1].Value }) -join ",") }
  $one = @((Entry "a" "PLa" 5 "2026-03-10"))
  foreach ($k in @(@{ n = "older"; v = "2026-02-01T00:00:00Z"; want = "2026-02-01" }, @{ n = "jst-next-day"; v = "2026-03-10T15:00:00Z"; want = "2026-03-11" }, @{ n = "jst-same-day"; v = "2026-03-10T14:59:59Z"; want = "2026-03-10" })) {
    $c = New-Case $one; Reset-Mock @{ PLa = (New-Detail 5) }; $global:RM.dates["PLa"] = $k.v
    $r = Run-Periodic $c "d-$($k.n)" @("PLa")
    Check "11a. 定期取得 $($k.n): 追加日の最大値を JST の日付で反映($($k.want))" ((Date-Of $r.text) -eq $k.want -and (Counts $r.text) -eq "5") "$(Date-Of $r.text) $($r.err)"
  }
  $c = New-Case $one; Reset-Mock @{ PLa = (New-Detail 5) }; $global:RM.dates["PLa"] = "2026-03-10T00:00:00Z"
  $stamp = (Get-Item $c.data).LastWriteTimeUtc
  $r = Run-Periodic $c "d-same" @("PLa"); $r2 = Run-Periodic $c "d-same-again" @("PLa")
  Check "11b. 同じ更新日なら取得に成功してもデータを書き換えない(再実行も同じ・今日の日付にしない)" ($r.text -ceq $c.before -and $r2.text -ceq $c.before -and (Get-Item $c.data).LastWriteTimeUtc -eq $stamp -and @($r.res.detailOk) -contains "PLa" -and -not $r.rep.run.dataWritten)
  foreach ($bad in @("", "not-a-date", "1970-01-01T00:00:00Z", "2999-01-01T00:00:00Z")) {
    $c = New-Case $one; Reset-Mock @{ PLa = (New-Detail 5); PLb = (New-Detail 5) }; $global:RM.dates["PLa"] = $(if ($bad) { $bad } else { " " })
    $r = Run-Periodic $c "d-bad-$bad" @("PLa")
    Check "11c. 欠落・不正な日時「$bad」: 中断せず更新日を保持し、件数に数える" (-not $r.err -and $r.text -ceq $c.before -and $r.rep.summary.invalidDateIds -eq 1 -and $r.rep.run.status -eq "completed") "$($r.err) $(Date-Of $r.text)"
  }
  $c = New-Case @((Entry "a" "PLa" 120 "2026-03-10")); Reset-Mock @{ PLa = (New-Detail 120) }; $global:RM.pages["PLa"] = 3
  $global:RM.pageDates = @("2026-04-01T00:00:00Z", "bad", "2026-02-01T00:00:00Z")
  $r = Run-Periodic $c "d-onebad" @("PLa")
  Check "11d. 一部の項目だけ不正でも、不完全な最大値は使わない" ((Date-Of $r.text) -eq "2026-03-10" -and $r.rep.summary.invalidDateIds -eq 1)
  $c = New-Case $one; Reset-Mock @{ PLa = (New-Detail 5) }; $global:RM.errors["PLa"] = [System.Collections.ArrayList]@(404)
  $r = Run-Periodic $c "d-fail" @("PLa")
  Check "11e. 取得失敗で更新日を消さない" ($r.text -ceq $c.before)
  $c = New-Case @((Entry "a" "PLa" 120)); Reset-Mock @{ PLa = (New-Detail 120) }; $global:RM.pages["PLa"] = 3
  $global:RM.errors["PLa"] = [System.Collections.ArrayList]@(503, 503)
  $r = Run-Periodic $c "u-retry" @("PLa")
  Check "11f. 再試行も unit に数える(HTTP 試行回数と同じ。QUALITY-24B-9B-2)" ($r.rep.summary.apiUnits -eq 6 -and $r.rep.summary.httpAttempts -eq 6) "$($r.rep.summary.apiUnits) $($r.rep.summary.httpAttempts)"

  Write-Output "12. 最新動画のサムネイル(QUALITY-04B)"
  function Thumbs([string]$v, [bool]$maxres = $false) { $t = '{"medium":{"url":"https://i.ytimg.com/vi/' + $v + '/mqdefault.jpg"}'; if ($maxres) { $t += ',"maxres":{"url":"https://i.ytimg.com/vi/' + $v + '/maxresdefault.jpg"}' }; return $t + '}' }
  function VItem([string]$v, [string]$pub, [string]$title = "t", [bool]$maxres = $false) {
    $cd = '"videoId":"' + $v + '"'; if ($pub) { $cd += ',"videoPublishedAt":"' + $pub + '"' }
    return '{"snippet":{"title":"' + $title + '","publishedAt":"2026-05-01T00:00:00Z","thumbnails":' + (Thumbs $v $maxres) + '},"contentDetails":{' + $cd + '}}'
  }
  $OLD = "https://i.ytimg.com/vi/keep0000000/mqdefault.jpg"
  function Thumb-Of([string]$text) { return [regex]::Match($text, 'thumbnailUrl: "([^"]*)"').Groups[1].Value }
  function Run-Latest([string[][]]$pages, [string]$name, [string]$cur = $OLD, [int]$count = 5, [int]$newCount = 6) {
    $script:lc = New-Case @((Entry "a" "PLa" $count "2026-01-10" $cur)); Reset-Mock @{ PLa = (New-Detail $newCount) }
    $global:RM.pageItems = @{ PLa = $pages }
    return (Invoke-Refresh $script:lc $name)
  }
  # 並び順(先頭が最古)と公開日時が違う: 公開日時が最大の動画を選ぶ(追加日時 snippet.publishedAt は使わない)
  $r = Run-Latest @(,@((VItem "aaaaaaaaaaa" "2026-01-01T00:00:00Z"), (VItem "bbbbbbbbbbb" "2026-03-01T00:00:00Z"), (VItem "ccccccccccc" "2026-02-01T00:00:00Z"))) "l-order"
  Check "12a. 並び順と公開日時が違っても公開日時が最新の動画を選ぶ" ((Thumb-Of $r.text) -ceq "https://i.ytimg.com/vi/bbbbbbbbbbb/mqdefault.jpg") (Thumb-Of $r.text)
  Check "12b. detail は part=snippet,contentDetails(API回数は従来どおり概要1+明細1)" ($global:RM.partSeen -eq "snippet,contentDetails" -and $r.calls.Count -eq 2) "$($global:RM.partSeen) $($r.calls -join ';')"
  Check "12c. 変わる行は videoCount / updatedDate / thumbnailUrl だけ" ((((ChangedLines $script:lc.before $r.text) -replace '^(videoCount|updatedDate|thumbnailUrl):.*$', 'OK') | Where-Object { $_ -ne 'OK' }).Count -eq 0 -and $r.text -match 'popularity: 7') ((ChangedLines $script:lc.before $r.text) -join "|")
  # 複数ページ: 最新が最終ページ
  $r = Run-Latest @(,@((VItem "aaaaaaaaaaa" "2026-01-01T00:00:00Z"))) "l-p1"
  $r = Run-Latest @(@((VItem "aaaaaaaaaaa" "2026-01-01T00:00:00Z")), @((VItem "bbbbbbbbbbb" "2026-02-01T00:00:00Z")), @((VItem "ddddddddddd" "2026-04-01T00:00:00Z"))) "l-pages"
  Check "12d. 複数ページの最終ページにある最新動画を選ぶ(3ページ=明細3回)" ((Thumb-Of $r.text) -ceq "https://i.ytimg.com/vi/ddddddddddd/mqdefault.jpg" -and (Detail $r) -eq 3) "$(Thumb-Of $r.text) $(Detail $r)"
  # 明細取得が途中で失敗
  $script:lc = New-Case @((Entry "a" "PLa" 5 "2026-01-10" $OLD)); Reset-Mock @{ PLa = (New-Detail 6) }
  $global:RM.pageItems = @{ PLa = @(,@((VItem "aaaaaaaaaaa" "2026-01-01T00:00:00Z"))) }; $global:RM.errors["PLa"] = [System.Collections.ArrayList]@(404)
  $r = Invoke-Refresh $script:lc "l-fail"
  Check "12e. 明細取得に失敗したら既存の画像・本数を維持" ($r.text -ceq $script:lc.before)
  # 非公開・削除・未来・不正ID・日時不明
  $r = Run-Latest @(,@((VItem "aaaaaaaaaaa" "2026-01-01T00:00:00Z"), (VItem "pppppppppp1" "" "Private video"), (VItem "dddddddddd1" "" "Deleted video"), (VItem "fffffffffff" "2999-01-01T00:00:00Z"), (VItem "bad" "2026-06-01T00:00:00Z"))) "l-excl"
  Check "12f. 非公開・削除済み・未来・不正なvideoIdを除外して公開済みの最新を選ぶ" ((Thumb-Of $r.text) -ceq "https://i.ytimg.com/vi/aaaaaaaaaaa/mqdefault.jpg") (Thumb-Of $r.text)
  foreach ($bad in @("", "not-a-date")) {
    $r = Run-Latest @(,@((VItem "aaaaaaaaaaa" "2026-01-01T00:00:00Z"), (VItem "bbbbbbbbbbb" $bad "t"))) "l-baddate-$bad"
    Check "12g. 公開日時が不明・不正「$bad」な動画があれば確定せず既存の画像を維持" ((Thumb-Of $r.text) -ceq $OLD -and -not (CacheOf $script:lc "PLa").latestThumb) (Thumb-Of $r.text)
  }
  $r = Run-Latest @(,@((VItem "pppppppppp1" "" "Private video"))) "l-none"
  Check "12h. 有効な動画が1本もなければ既存の画像を維持" ((Thumb-Of $r.text) -ceq $OLD)
  # 最新が同じ・追加
  $same = "https://i.ytimg.com/vi/bbbbbbbbbbb/mqdefault.jpg"
  $r = Run-Latest @(,@((VItem "aaaaaaaaaaa" "2026-01-01T00:00:00Z"), (VItem "bbbbbbbbbbb" "2026-03-01T00:00:00Z"))) "l-same" $same
  Check "12i. 最新動画が前回と同じなら thumbnailUrl の行は変わらない" ((Thumb-Of $r.text) -ceq $same -and (@(ChangedLines $script:lc.before $r.text) | Where-Object { $_ -like 'thumbnailUrl*' }).Count -eq 0)
  $r2 = Invoke-Refresh $script:lc "l-same-again"
  Check "12j. 再実行しても差分なし・明細取得なし" ($r2.text -ceq $r.text -and (Detail $r2) -eq 0)
  $r = Run-Latest @(,@((VItem "aaaaaaaaaaa" "2026-01-01T00:00:00Z"), (VItem "bbbbbbbbbbb" "2026-03-01T00:00:00Z"), (VItem "eeeeeeeeeee" "2026-05-01T00:00:00Z"))) "l-new" $same
  Check "12k. 最新動画が追加されたら新しい動画の画像に更新" ((Thumb-Of $r.text) -ceq "https://i.ytimg.com/vi/eeeeeeeeeee/mqdefault.jpg") (Thumb-Of $r.text)
  # 高画質: maxres があれば採用、無ければ medium
  $r = Run-Latest @(,@((VItem "aaaaaaaaaaa" "2026-01-01T00:00:00Z" "t" $true))) "l-maxres"
  Check "12l. API が maxres を返した動画は maxresdefault を採用" ((Thumb-Of $r.text) -ceq "https://i.ytimg.com/vi/aaaaaaaaaaa/maxresdefault.jpg") (Thumb-Of $r.text)
  $r = Run-Latest @(,@((VItem "aaaaaaaaaaa" "2026-01-01T00:00:00Z" "t" $false))) "l-nomaxres"
  Check "12m. maxres が無い動画は mqdefault(URLを推測して作らない)" ((Thumb-Of $r.text) -ceq "https://i.ytimg.com/vi/aaaaaaaaaaa/mqdefault.jpg")
  # OnlyMissing: 欠落分だけ対象。新規登録も同じ選定
  $script:lc = New-Case @((Entry "a" "PLa" 5 "" "")); Reset-Mock @{ PLa = (New-Detail 5) }
  $global:RM.pageItems = @{ PLa = @(,@((VItem "aaaaaaaaaaa" "2026-01-01T00:00:00Z"), (VItem "bbbbbbbbbbb" "2026-03-01T00:00:00Z"))) }
  $r = Invoke-Refresh $script:lc "l-onlymissing" @{ OnlyMissing = $true }
  Check "12n. -OnlyMissing でも同じ選定で欠落を補う(概要1+明細1)" ((Thumb-Of $r.text) -ceq "https://i.ytimg.com/vi/bbbbbbbbbbb/mqdefault.jpg" -and $r.calls.Count -eq 2) "$(Thumb-Of $r.text) $($r.calls -join ';')"
  $r = Run-Latest @(,@((VItem "aaaaaaaaaaa" "2026-01-01T00:00:00Z"))) "l-thumbonly-pre"
  $script:lc = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 5) }; $global:RM.pageItems = $null
  $r = Invoke-Refresh $script:lc "l-thumbonly" @{ ThumbOnly = $true }
  Check "12o. -ThumbOnly は明細を取得しない(thumbnailUrl 既存ならデータ不変)" ((Detail $r) -eq 0 -and $r.text -ceq $script:lc.before)
  $global:RM.pageItems = $null

  Check "9. リポジトリの data-playlists.js は変更していない" ((Get-FileHash $repoData).Hash -eq $repoHash)
}
finally {
  Remove-Item -Path Function:\global:Invoke-RestMethod, Function:\global:Start-Sleep -ErrorAction SilentlyContinue
  Remove-Variable -Name RM -Scope Global -ErrorAction SilentlyContinue
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
  # ---- 13. QUALITY-24B-9B-2: キャッシュの期限(28日)・取得日時不明・登録外の除外、再試行込みの使用量上限 ----
  Write-Output "13. キャッシュの期限管理と使用量上限(QUALITY-24B-9B-2)"
  $d27 = [datetime]::UtcNow.AddDays(-27).ToString("yyyy-MM-dd"); $d28 = [datetime]::UtcNow.AddDays(-28).ToString("yyyy-MM-dd"); $d10 = [datetime]::UtcNow.AddDays(-10).ToString("yyyy-MM-dd")
  $fut = [datetime]::UtcNow.AddDays(5).ToString("yyyy-MM-dd")
  $c = New-Case @((Entry "a" "PLa" 22), (Entry "b" "PLb" 22)); Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail 22) }
  $cj = '{"PLa":{"itemCount":22,"countAt":"' + $d27 + '","checkedAt":"' + $d27 + '","date":"2026-01-10","videoThumb":"https://i.ytimg.com/vi/aaa/mqdefault.jpg"},"PLb":{"itemCount":22,"countAt":"' + $d28 + '","checkedAt":"' + $d28 + '","date":"2026-01-10","videoThumb":"https://i.ytimg.com/vi/bbb/mqdefault.jpg"}}'
  [IO.File]::WriteAllText($c.cache, $cj, $utf8)
  $r = Invoke-Refresh $c "c28-boundary"
  $ca = CacheOf $c "PLa"; $cb = CacheOf $c "PLb"
  Check "13a. 28日の境界: 取得から27日の値は残し、28日の値(本数・明細の2種類)は取り除く" ($r.out -match "28日以上たった API 由来の値を 2 件分取り除き" -and $ca.date -eq "2026-01-10" -and $ca.videoThumb -and $null -eq $cb.date -and $null -eq $cb.videoThumb -and $null -eq $cb.checkedAt) $r.out
  Check "13b. 復元・再保存だけでは取得日時を延ばさない(明細の取得日 checkedAt は27日前のまま)" ($ca.checkedAt -eq $d27 -and (Detail $r) -eq 0) "$($ca.checkedAt)"
  Check "13c. 期限切れの本数は使わず、登録データの本数と比べる(同数なら明細を取り直さない)" ((Detail $r) -eq 0 -and $r.text -ceq $c.before) $r.out
  # 取得日時が不明・不正・未来の値は取り除き、比較には登録データを使う(大量の再取得にならない)
  $c = New-Case @((Entry "a" "PLa" 22), (Entry "b" "PLb" 22), (Entry "c" "PLc" 22)); Reset-Mock @{ PLa = (New-Detail 22); PLb = (New-Detail 22); PLc = (New-Detail 22) }
  $cj = '{"PLa":{"itemCount":22,"date":"2026-01-10"},"PLb":{"itemCount":22,"checkedAt":"bad","date":"2026-01-10"},"PLc":{"itemCount":22,"countAt":"' + $fut + '","checkedAt":"' + $fut + '","date":"2026-01-10"},"PLz":{"itemCount":3,"checkedAt":"' + $d10 + '"}}'
  [IO.File]::WriteAllText($c.cache, $cj, $utf8)
  $r = Invoke-Refresh $c "c-unknown"
  $j = Get-Content -Raw -Encoding UTF8 $c.cache | ConvertFrom-Json
  Check "13d. 取得日時の無い・読めない・未来の値は取り除く(現在日時で補完しない)" ($r.out -match "取得日時が不明の値を 6 件分取り除き" -and $null -eq $j.PLa.date -and $null -eq $j.PLb.date -and $null -eq $j.PLc.date -and $null -eq $j.PLb.checkedAt -and $null -eq $j.PLc.checkedAt) $r.out
  Check "13e. 取得日時不明の値を除いても、登録データと同じ本数なら明細を取り直さない(大量再取得にならない)" ((Detail $r) -eq 0 -and $r.text -ceq $c.before -and $null -eq $r.err) $r.out
  Check "13f. 登録にない再生リストの値は取り除き、保存したキャッシュにも残さない" ($r.out -match "登録にない再生リストの値を 1 件分取り除き" -and $null -eq $j.PLz) $r.out
  Check "13g. 保存したキャッシュの本数には取得日時(countAt)が付く" ($j.PLa.countAt -and $j.PLa.itemCount -eq 22) ($j | ConvertTo-Json -Compress)
  # 取得に失敗した場合は取得日時を進めない
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 22) }; $global:RM.errors["PLa"] = [System.Collections.ArrayList]@(404)
  [IO.File]::WriteAllText($c.cache, ('{"PLa":{"itemCount":5,"countAt":"' + $d10 + '","checkedAt":"' + $d10 + '","date":"2026-01-10"}}'), $utf8)
  $r = Invoke-Refresh $c "c-apifail"
  $ca = CacheOf $c "PLa"
  Check "13h. 明細の取得に失敗したら checkedAt・本数・更新日を進めない" ($ca.checkedAt -eq $d10 -and $ca.itemCount -eq 5 -and $ca.date -eq "2026-01-10" -and $r.text -ceq $c.before) ($ca | ConvertTo-Json -Compress)
  # 使用量の上限: 再試行も送るたびに数え、上限に達したら送らずに翌日へ回す(失敗にしない)
  $src = [IO.File]::ReadAllText($ScriptPath)
  Check "13i. 既定の上限は 786 unit(公開側 900 の再生リスト分。QUALITY-24B-9B-2B)" ($src -match '\[int\]\$MaxUnits = 786,')
  $c = New-Case @((Entry "a" "PLa" 5), (Entry "b" "PLb" 5), (Entry "c" "PLc" 5)); Reset-Mock @{ PLa = (New-Detail 6); PLb = (New-Detail 6); PLc = (New-Detail 6) }
  foreach ($k in @("PLa", "PLb", "PLc")) { $global:RM.errors[$k] = [System.Collections.ArrayList]@(503) }
  $r = Invoke-Reported $c "u-boundary" @{ MaxUnits = 3 }; $s = $r.report.summary
  Check "13j. 上限ちょうど(3)まで送り、超える分は送らない(概要1 + 最初の対象 2回[再試行1])" ($s.apiUnits -eq 3 -and $s.httpAttempts -eq 3 -and $global:RM.calls.Count -eq 3 -and @(($global:RM.calls | Select-Object -Skip 1) | Sort-Object -Unique).Count -eq 1 -and ((Counts $r.text).Split(",") | Where-Object { $_ -eq "6" }).Count -eq 1) "$($s.apiUnits) $($s.httpAttempts) $($global:RM.calls -join ';') $(Counts $r.text)"
  Check "13k. 上限で送れなかった対象は持ち越し(失敗に数えない・翌日に回す)" ($s.detail.deferredIds -eq 2 -and $s.detail.failedIds -eq 0 -and @($r.report.records | Where-Object { (Cats $_) -eq "detail/carried_over_limit" }).Count -eq 2) $r.raw
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 6) }; $global:RM.errors["PLa"] = [System.Collections.ArrayList]@(503, 503)
  [IO.File]::WriteAllText($c.cache, ('{"PLa":{"itemCount":5,"countAt":"' + $d10 + '","checkedAt":"' + $d10 + '","date":"2026-01-10"}}'), $utf8)
  $r = Invoke-Reported $c "u-retry-cut" @{ MaxUnits = 2 }; $s = $r.report.summary
  Check "13l. 再試行の途中で上限に達したら、それ以上再試行せず持ち越し(取得日時・本数は進めない)" ($s.apiUnits -eq 2 -and $global:RM.calls.Count -eq 2 -and $s.detail.deferredIds -eq 1 -and $s.detail.failedIds -eq 0 -and (CacheOf $c "PLa").checkedAt -eq $d10 -and $r.text -ceq $c.before) "$($s.apiUnits) $($global:RM.calls.Count) $($s.detail.deferredIds) $($s.detail.failedIds)"
  $c = New-Case @((Entry "a" "PLa" 5)); Reset-Mock @{ PLa = (New-Detail 6) }
  $r = Invoke-Refresh $c "u-zero" @{ MaxUnits = 0 }
  Check "13m. 上限0なら概要も送らずに止め、データを変えない" ($r.err -and $global:RM.calls.Count -eq 0 -and $r.text -ceq $c.before) "$($r.err)"
  $c = New-Case $three; Same3; $global:RM.errors["PLa"] = [System.Collections.ArrayList]@(500, 500)
  $r = Run-Periodic $c "p-budget" @("PLa", "PLb") 10 @{ MaxUnits = 3; PeriodicReserveUnits = 0 }
  Check "13n. 定期再取得も再試行を数え、合計が上限を超えない" ($r.rep.summary.apiUnits -le 3 -and $r.calls.Count -le 3 -and $r.rep.summary.periodic.units -eq ($r.rep.summary.apiUnits - 1) -and $r.rep.summary.periodic.failedIds -eq 0) "$($r.rep.summary.apiUnits) $($r.rep.summary.periodic.units) $($r.rep.summary.periodic.failedIds)"
}
if ($CallsOut) { [IO.File]::WriteAllText($CallsOut, ($callLog | ConvertTo-Json -Depth 4), $utf8) }
Write-Output "PASS: $pass  FAIL: $fail"
if ($fail -gt 0) { exit 1 }
exit 0
