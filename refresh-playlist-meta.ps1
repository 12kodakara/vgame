<#
.SYNOPSIS
  data-playlists.js の videoCount(動画数)・updatedDate(最近更新の日付)・欠けている
  thumbnailUrl を YouTube Data API v3 で「変化があった再生リストだけ」差分更新します。

.DESCRIPTION
  update-dates.ps1 は一度キャッシュした再生リストを -Force なしでは再取得しないため、
  初回取得(2026-09-10頃)以降の更新が反映されず、また後から追加した再生リストには
  updatedDate / thumbnailUrl が入りませんでした。このスクリプトはその差分を埋めます。

    1. 概要フェーズ: playlists.list?part=snippet,contentDetails を 50件ずつ呼び、
       全再生リストの itemCount(収録数)と再生リスト固有サムネイルを取得します。
       6,562件で 132 unit。
    2. 明細フェーズ: 次のいずれかに当たる再生リストだけ playlistItems.list を
       全ページ取得します(1ページ 1 unit)。
         - updatedDate が無い(後から追加した再生リスト)
         - itemCount が前回値(初回は data-playlists.js の videoCount)から変わった
         - thumbnailUrl が無い/YouTubeの no_thumbnail で、固有サムネイルも取れない
       updatedDate は update-dates.ps1 と同じ定義(再生リストに動画が追加された日時
       snippet.publishedAt の最大値、ローカル日付)です。
       代表動画サムネイルは、再生リスト先頭から見て最初に画像を持つ動画(非公開・削除済みは
       画像が無いので自然に除外される)のものを使います。
    3. 反映フェーズ: updatedDate を書き換え/追加し、thumbnailUrl は
       「無い、または no_thumbnail のもの」だけを 固有サムネイル → 代表動画サムネイル の順で
       補います。表示中の正常なサムネイル・その他の項目には触れません。
       videoCount は、今回の概要フェーズで取得した itemCount(登録時の videoCount と同じ
       contentDetails.itemCount)が異なる場合に書き換えます(増加・減少とも。追加の API 消費なし)。
       次の場合は既存の値を残します。
         - 取得できなかった(レスポンスに無い)再生リスト
         - itemCount が無い・null・整数でない・負数(取得失敗とみなし、明細フェーズの対象にもしない)
         - itemCount が 0(正常に取得できても書き換えず、該当IDをログに出して人が確認する)
         - 明細フェーズの対象なのに明細取得が終わっていない(失敗・上限・クォータ超過。次回に反映)
         - videoCount の行が無いエントリには、今回取得できた本数(1以上)の行を addedDate の前に追加します
           (取得から29日以上たって期限切れで削除された動画数を、再び取得できたときに戻すため。DISCOVER-187F-T-1)
       -ApplyOnly(キャッシュのみ)と -ThumbOnly では videoCount を変更しません。
       videoCount の変化だけでは updatedDate は変えません。

  -MaxUnits を超えそうになったら明細フェーズを打ち切り、残りは次回実行に回します
  (キャッシュは保存済みなので続きから再開します)。APIキーはファイル・ログに出力しません。

.PARAMETER ApiKey
  YouTube Data API v3 のAPIキー。省略時は環境変数 YOUTUBE_API_KEY。
.PARAMETER DataPath
  書き換える data-playlists.js。既定はスクリプトと同じフォルダ。
.PARAMETER CachePath
  差分判定用キャッシュ。既定はスクリプトと同じフォルダの playlist-meta-cache.json。
.PARAMETER MaxUnits
  1回の実行で使うAPI unit の上限(既定 786。再試行を含む実際の送信回数で数え、上限に達したら送らずに翌日へ回す。
  workflow では、直前24時間の公開側の使用量 900 unit から残りを割り当てた値を渡す(api-usage-budget.js。
  内訳は再生リスト 786・アイコン 14・単発 100。DISCOVER は別枠 200。QUALITY-24B-9B-2・9B-2B)。
.PARAMETER PlanOnly
  概要フェーズ(132 unit)だけ実行し、明細フェーズの対象件数と予定 unit を表示します。
  ファイルは一切書き換えません。
.PARAMETER OnlyMissing
  updatedDate が未設定、または thumbnailUrl が未設定/no_thumbnail の再生リストだけを
  対象にします。概要フェーズも対象分しか呼ばないため、数件なら 2〜3 unit で済みます。
  新しく再生リストを data-playlists.js に追記した直後は、これを実行してください
  (付け忘れると「最近更新された再生リスト」に、実際の更新日ではなく
  サイト追加日で並んだ項目が出てしまいます)。
.PARAMETER ReportPath
  指定すると、取得できなかった・保留した再生リストと件数の集計を JSON で書き出します(省略時は書きません)。
  成功した再生リストは件数だけを数え、IDごとの記録は残しません。APIキー・URL・応答本文・例外メッセージは書きません。
  途中で異常終了した場合も、その時点までの内容を status = "aborted" で残します
  (強制終了された場合は status = "running" の途中経過が残ります)。書き込みに失敗しても更新処理は続けます。
  追加の API 呼び出しはありません。
.PARAMETER CommitSha
  記録に残す対象 commit。省略時は環境変数 GITHUB_SHA。
.PARAMETER ResultPath
  指定すると、再生リストIDごとの今回の取得結果(取得状態の更新用・成功分を含む)を JSON で書き出します(省略時は書きません)。
  update-playlist-state.js の入力にする一時ファイルで、artifact やサイトには公開しません。追加の API 呼び出しはありません。
.PARAMETER TitlesPath
  指定すると、概要フェーズの応答のタイトルが登録と異なる再生リストについて、最新のタイトルを JSON で書き出します(省略時は書きません)。
  apply-playlist-titles.js の入力にする一時ファイルで、artifact・キャッシュ・サイトには公開しません。取得が完了したときだけ書きます。
  titleOrigin: "own"(独自タイトル)の登録は titles に含めず、誤設定の確認用に ownTitles に分けます(登録の書き換えには使いません)。追加の API 呼び出しはありません。
.PARAMETER PeriodicPlanPath
  指定すると、plan-periodic-refresh.js の計画に従い、変化が無い再生リストの明細も古い順に取り直します
  (通常実行のみ。省略時・計画を読めないときは従来どおり)。通常の明細対象の後に処理し、
  今回の概要を取得できなかった再生リストは対象にしません。上限件数は計画の maxIds です。
.PARAMETER PeriodicMaxUnits
  定期再取得に使う unit の上限(-MaxUnits の内数)。
.PARAMETER PeriodicReserveUnits
  通常の明細対象が多い日にも定期再取得が止まらないように、-MaxUnits のうち残しておく unit。
.PARAMETER ApplyOnly
  API通信をせず、キャッシュの内容だけを data-playlists.js に反映します。
.PARAMETER ThumbOnly
  thumbnailUrl が未設定/no_thumbnail の再生リストだけを対象に、概要フェーズで取れる
  再生リスト固有サムネイルだけを反映します。明細フェーズ(動画数・updatedDate の判定)は行わず、
  updatedDate・videoCount とキャッシュの itemCount / date は変更しません(50件ごとに 1 unit)。
  固有サムネイルが無い再生リストは空のまま残します(代表動画サムネイルは日次更新で補います)。

.EXAMPLE
  .\refresh-playlist-meta.ps1 -PlanOnly
.EXAMPLE
  .\refresh-playlist-meta.ps1
.EXAMPLE
  .\refresh-playlist-meta.ps1 -OnlyMissing
  再生リストを追記した直後に、その分だけ updatedDate / thumbnailUrl を取得する
#>
param(
  [string]$ApiKey = $env:YOUTUBE_API_KEY,
  [string]$DataPath = (Join-Path $PSScriptRoot "data-playlists.js"),
  [string]$CachePath = (Join-Path $PSScriptRoot "playlist-meta-cache.json"),
  [int]$MaxUnits = 786,
  [switch]$PlanOnly,
  [switch]$OnlyMissing,
  [switch]$ApplyOnly,
  [switch]$ThumbOnly,
  [string]$ReportPath,
  [string]$ResultPath,
  [string]$TitlesPath,
  [string]$PeriodicPlanPath,
  [int]$PeriodicMaxUnits = 900,
  [int]$PeriodicReserveUnits = 300,
  [string]$CommitSha = $env:GITHUB_SHA
)

$ErrorActionPreference = "Stop"
$placeholderRe = '^https?://i\.ytimg\.com/img/no_thumbnail\.jpg$'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

# ---- 取得結果の記録(-ReportPath を指定したときだけファイルに書く) ----
# 記録は再生リストID単位。同じIDの問題は1件の records にまとめ、issues に積む。
function Get-UtcNow { return (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ", [System.Globalization.CultureInfo]::InvariantCulture) }
function New-IdSet { return , (New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)) }
$report = @{
  startedAt = (Get-UtcNow); phase = "load"; abortReason = $null; dataWritten = $false; writeFailed = $false
  records = (New-Object 'System.Collections.Generic.Dictionary[string,object]' ([System.StringComparer]::Ordinal))
  existing = (New-Object 'System.Collections.Generic.Dictionary[string,object]' ([System.StringComparer]::Ordinal))
  applied = (New-IdSet)
  entries = 0; overviewTarget = 0; detailTarget = 0
  overviewOk = (New-IdSet); overviewNg = (New-IdSet)
  titleOk = (New-IdSet); detailOk = (New-IdSet); detailNg = (New-IdSet); detailDeferred = (New-IdSet)
  okCounts = (New-Object 'System.Collections.Generic.Dictionary[string,int]' ([System.StringComparer]::Ordinal))
  httpAttempts = 0; recoveredByRetry = 0; units = 0; countUp = 0; countDown = 0; invalidDateIds = 0
  periodic = [ordered]@{ enabled = $false; due = 0; overlapWithNormal = 0; skippedUnavailable = 0; selectedIds = 0; succeededIds = 0; failedIds = 0; notReachedIds = 0; units = 0 }
}
function Add-Issue([string]$id, [string]$stage, [string]$category, $httpStatus = $null, $attempts = $null, $fetched = $null) {
  $rec = $null
  if (-not $report.records.TryGetValue($id, [ref]$rec)) {
    $rec = @{ fetched = $null; issues = (New-Object System.Collections.ArrayList) }
    $report.records[$id] = $rec
  }
  if ($null -ne $fetched) { $rec.fetched = $fetched }
  foreach ($i in $rec.issues) { if ($i.stage -eq $stage -and $i.category -eq $category) { return } }
  $retries = if ($null -ne $attempts) { $attempts - 1 } else { $null }
  [void]$rec.issues.Add([ordered]@{ stage = $stage; category = $category; httpStatus = $httpStatus; attempts = $attempts; retries = $retries; occurredAt = (Get-UtcNow) })
}
# 取得状態(update-playlist-state.js)の入力。ID と分類・本数だけを書き、APIキー・URL・応答本文は書かない。
function Save-Result([string]$status) {
  if (-not $ResultPath) { return }
  try {
    $problems = New-Object System.Collections.ArrayList
    foreach ($id in $report.records.Keys) {
      foreach ($i in $report.records[$id].issues) { [void]$problems.Add([ordered]@{ playlistId = $id; stage = $i.stage; category = $i.category; httpStatus = $i.httpStatus }) }
    }
    $obj = [ordered]@{
      schemaVersion = 1
      run = [ordered]@{
        runId = $env:GITHUB_RUN_ID; runAttempt = $env:GITHUB_RUN_ATTEMPT; startedAt = $report.startedAt; updatedAt = (Get-UtcNow)
        status = $status; abortReason = $report.abortReason; mode = $(if ($ApplyOnly) { "applyOnly" } elseif ($ThumbOnly) { "thumbOnly" } elseif ($PlanOnly) { "planOnly" } elseif ($OnlyMissing) { "onlyMissing" } else { "full" })
      }
      registeredIds = [string[]]@($report.existing.Keys)
      overviewOk = @(foreach ($k in $report.okCounts.Keys) { , @($k, $report.okCounts[$k]) })
      detailOk = [string[]]@($report.detailOk)
      titleOk = [string[]]@($report.titleOk)
      problems = @($problems.ToArray())
    }
    $path_ = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($ResultPath)
    [System.IO.File]::WriteAllText("$path_.part", ($obj | ConvertTo-Json -Depth 5 -Compress), $utf8NoBom)
    Move-Item -LiteralPath "$path_.part" -Destination $path_ -Force
  } catch {
    Write-Warning "取得状態の入力を書き出せませんでした($($_.Exception.GetType().Name))。更新処理は続けます。"
  }
}
function Save-Report([string]$status) {
  Save-Result $status
  if (-not $ReportPath) { return }
  try {
    $list = New-Object System.Collections.ArrayList
    $count = @{ zero_count = 0; count_invalid = 0; count_missing = 0; missing_in_response = 0 }
    $ids_ = [string[]]@($report.records.Keys)
    [Array]::Sort($ids_, [System.StringComparer]::Ordinal)
    foreach ($id in $ids_) {
      $rec = $report.records[$id]
      $cats = @($rec.issues | ForEach-Object { $_.category } | Select-Object -Unique)
      foreach ($k in $cats) { $count[$k] = 1 + [int]$count[$k] }
      # failed: 通信・API・応答の失敗 / deferred: 上限・クォータで未着手 / held_zero: 0本を保留 / unavailable: 応答は得たが本数を使えない
      $result = if ($report.detailNg.Contains($id)) { "failed" }
        elseif ($report.detailDeferred.Contains($id)) { "deferred" }
        elseif (@($cats | Where-Object { "network_error", "timeout", "api_error", "quota_exceeded", "invalid_response" -contains $_ }).Count) { "failed" }
        elseif ($cats -contains "zero_count") { "held_zero" }
        else { "unavailable" }
      $old = $null; [void]$report.existing.TryGetValue($id, [ref]$old)
      [void]$list.Add([ordered]@{
          playlistId = $id; existingVideoCount = $old; fetchedVideoCount = $rec.fetched
          existingValueKept = (-not ($report.dataWritten -and $report.applied.Contains($id)))
          retryNextRun = ($report.detailNg.Contains($id) -or $report.detailDeferred.Contains($id))
          finalResult = $result; issues = @($rec.issues.ToArray())
        })
    }
    $notAttempted = [Math]::Max(0, $report.overviewTarget - $report.overviewOk.Count - $report.overviewNg.Count)
    $mode = if ($ApplyOnly) { "applyOnly" } elseif ($ThumbOnly) { "thumbOnly" } elseif ($PlanOnly) { "planOnly" } elseif ($OnlyMissing) { "onlyMissing" } else { "full" }
    $obj = [ordered]@{
      schemaVersion = 1
      run = [ordered]@{
        runId = $env:GITHUB_RUN_ID; runAttempt = $env:GITHUB_RUN_ATTEMPT; commit = $(if ($CommitSha) { $CommitSha } else { $null })
        mode = $mode; startedAt = $report.startedAt; updatedAt = (Get-UtcNow); status = $status; phase = $report.phase; abortReason = $report.abortReason
        maxUnits = $MaxUnits; dataWritten = $report.dataWritten
      }
      summary = [ordered]@{
        registeredEntries = $report.entries; uniquePlaylistIds = $report.existing.Count
        overview = [ordered]@{ targetIds = $report.overviewTarget; succeededIds = $report.overviewOk.Count; failedIds = $report.overviewNg.Count; notAttemptedIds = $notAttempted }
        # detail は通常の明細対象だけ。定期再取得の分は periodic に数える(二重計上しない)
        detail = [ordered]@{ targetIds = $report.detailTarget; succeededIds = ($report.detailOk.Count - $report.periodic.succeededIds); failedIds = ($report.detailNg.Count - $report.periodic.failedIds); deferredIds = $report.detailDeferred.Count }
        periodic = $report.periodic
        invalidDateIds = $report.invalidDateIds
        zeroCountIds = $count["zero_count"]; invalidCountIds = ($count["count_invalid"] + $count["count_missing"]); missingInResponseIds = $count["missing_in_response"]
        recoveredByRetryRequests = $report.recoveredByRetry; httpAttempts = $report.httpAttempts; apiUnits = $report.units
        videoCountEntries = [ordered]@{ increased = $report.countUp; decreased = $report.countDown }
        recordedIds = $list.Count
      }
      records = @($list.ToArray())
    }
    $json = $obj | ConvertTo-Json -Depth 8 -Compress
    if ($ApiKey -and $json.Contains($ApiKey)) { throw "記録にAPIキーが含まれるため書き出しません。" }
    $path_ = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($ReportPath)
    [System.IO.File]::WriteAllText("$path_.part", $json, $utf8NoBom)
    Move-Item -LiteralPath "$path_.part" -Destination $path_ -Force
  } catch {
    $report.writeFailed = $true
    Write-Warning "取得結果の記録を書き出せませんでした($($_.Exception.GetType().Name))。更新処理は続けます。"
  }
}
# 途中で異常終了しても、その時点までの記録を残す(例外メッセージはURLを含み得るので記録しない)
trap {
  if (-not $report.abortReason) { $report.abortReason = "unexpected_error" }
  Save-Report "aborted"
  break
}
Save-Report "running"

# ---- data-playlists.js を読み込み、PLAYLISTS 配列の各オブジェクトを抽出(update-dates.ps1 と同じ方式) ----
$full = [System.IO.File]::ReadAllText($DataPath, [System.Text.Encoding]::UTF8)
$marker = "const PLAYLISTS = ["
$markerIdx = $full.IndexOf($marker)
if ($markerIdx -lt 0) { throw "data-playlists.js 内に `"$marker`" が見つかりません。" }
$bodyStart = $markerIdx + $marker.Length
$rest = $full.Substring($bodyStart)
$closeIdx = $rest.IndexOf("`n];")
if ($closeIdx -lt 0) { throw "PLAYLISTS 配列の終端が見つかりません。" }
$arrayInner = $rest.Substring(0, $closeIdx)
$footer = $rest.Substring($closeIdx)
$header = $full.Substring(0, $bodyStart)
$nl = if ($full.Contains("`r`n")) { "`r`n" } else { "`n" }

$objectMatches = [regex]::Matches($arrayInner, '\{[^{}]*\}')
$idLineCount = [regex]::Matches($arrayInner, '(?m)^\s*id:\s*"').Count
if ($objectMatches.Count -ne $idLineCount) {
  throw "再生リストの抽出件数($($objectMatches.Count))と id 行の数($idLineCount)が一致しません。中断します。"
}
Write-Output "検出したプレイリスト件数: $($objectMatches.Count)"
$report.entries = $objectMatches.Count

function Get-Field([string]$block, [string]$name) {
  $m = [regex]::Match($block, "(?m)^\s*$($name):\s*`"((?:[^`"\\]|\\.)*)`"")
  if (-not $m.Success) { return $null }
  $v = $m.Groups[1].Value
  # \" や \u007b などのエスケープを元の文字に戻す(戻さないと、引用符を含むタイトルが API の値と一致しない)
  if ($v.Contains('\')) { try { return [string](ConvertFrom-Json ('{"v":"' + $v + '"}')).v } catch { return $v } }
  return $v
}

$entries = foreach ($m in $objectMatches) {
  $vc = [regex]::Match($m.Value, '(?m)^\s*videoCount:\s*(\d+)')
  [PSCustomObject]@{
    PlaylistId   = Get-Field $m.Value "playlistId"
    UpdatedDate  = Get-Field $m.Value "updatedDate"
    ThumbnailUrl = Get-Field $m.Value "thumbnailUrl"
    Title        = Get-Field $m.Value "title"
    TitleOwn     = ((Get-Field $m.Value "titleOrigin") -eq "own")
    TitleSite    = ((Get-Field $m.Value "titleOrigin") -eq "site")
    VideoCount   = if ($vc.Success) { [int]$vc.Groups[1].Value } else { -1 }
  }
}
foreach ($e in $entries) {
  if ($e.PlaylistId -and -not $report.existing.ContainsKey($e.PlaylistId)) {
    $report.existing[$e.PlaylistId] = $(if ($e.VideoCount -ge 0) { $e.VideoCount } else { $null })
  }
}

# 再生リストタイトルの取得確認(DISCOVER-187F-U): 概要フェーズの応答(snippet.title)が登録タイトルと一致したときだけ、
# そのタイトルを「YouTube から取得して確認できた」と記録する。このスクリプトは登録データのタイトルを書き換えない。
# 一致しないものは $newTitles に集めて -TitlesPath に書き、apply-playlist-titles.js が反映してから取得日を進める(QUALITY-23D-2A)。
# titleOrigin: "own" の登録(運営者が明示した独自タイトル)は対象外。API の値そのものは記録・ログに出さない。
$registeredTitles = New-Object 'System.Collections.Generic.Dictionary[string,object]' ([System.StringComparer]::Ordinal)
foreach ($e in $entries) {
  if (-not $e.PlaylistId -or $e.TitleOwn -or -not $e.Title) { continue }
  if (-not $registeredTitles.ContainsKey($e.PlaylistId)) { $registeredTitles[$e.PlaylistId] = (New-IdSet) }
  [void]$registeredTitles[$e.PlaylistId].Add([string]$e.Title)
}
$siteTitleIds = New-IdSet
foreach ($e in $entries) { if ($e.PlaylistId -and $e.TitleSite) { [void]$siteTitleIds.Add($e.PlaylistId) } }
$newTitles = New-Object System.Collections.ArrayList
$ownTitleIds = New-IdSet
foreach ($e in $entries) { if ($e.PlaylistId -and $e.TitleOwn) { [void]$ownTitleIds.Add($e.PlaylistId) } }
$ownTitles = New-Object System.Collections.ArrayList

# 収録動画がすべて非公開・削除済みなどで、サムネイルをどうやっても取得できない
# 再生リストがある。毎回取りにいくと無駄なので、一度空振りしたら30日は再試行しない。
function Test-ThumbRetryDue($c) {
  if (-not $c) { return $true }
  $last = $c["thumbTriedAt"]
  if (-not $last) { return $true }
  try { return ([datetime]::ParseExact([string]$last, "yyyy-MM-dd", $null) -lt (Get-Date).AddDays(-30)) } catch { return $true }
}

function Test-NeedsThumb($e) {
  return (-not $e.ThumbnailUrl) -or ($e.ThumbnailUrl -match $placeholderRe)
}

# maxres > medium > standard > high > default。no_thumbnail は採用しない。
# maxres(1280x720)は API が返したときだけ使う(URL の組み立てによる推測はしない)。
# medium(320x180)は 16:9 のまま。standard / high は 4:3 で上下に黒帯が入るため、medium が無いときだけ使う。
function Select-Thumb($thumbs) {
  if (-not $thumbs) { return $null }
  foreach ($k in @("maxres", "medium", "standard", "high", "default")) {
    $t = $thumbs.$k
    if ($t -and $t.url -and ($t.url -notmatch $placeholderRe)) { return [string]$t.url }
  }
  return $null
}

# 再生リストの代表動画(最新の公開動画)を playlistItems の全ページから決める。
# 公開日時は contentDetails.videoPublishedAt だけを使う(snippet.publishedAt は「リストへの追加日時」、並び順も公開日と無関係)。
# 戻り値: @{ ok = 確定できたか; videoId; thumb }。確定できないとき(公開日時が読めない動画がある、有効な動画が1本もない)は
# ok = false を返し、呼び出し側は既存のサムネイルを維持する。
#   除外(確定の妨げにならない): 非公開・削除済み(タイトルが Private video / Deleted video)、videoId が不正、公開日時が未来
#   不明(確定できない): 上記以外で videoPublishedAt が無い・読めない動画
function Select-LatestVideo($items) {
  $best = $null; $bestUtc = $null; $uncertain = $false
  foreach ($item in @($items)) {
    $title = [string]$item.snippet.title
    if ($title -eq "Private video" -or $title -eq "Deleted video") { continue }
    $vid = [string]$item.contentDetails.videoId
    if ($vid -notmatch '^[A-Za-z0-9_-]{11}$') { continue }
    $raw = $item.contentDetails.videoPublishedAt
    $utc = $null
    try {
      if ($raw -is [datetime]) { $utc = ([datetime]$raw).ToUniversalTime() }
      elseif ($raw) { $utc = [datetimeoffset]::Parse([string]$raw, [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::RoundtripKind).UtcDateTime }
    } catch { $utc = $null }
    if (-not $utc -or $utc.Year -lt 2005) { $uncertain = $true; continue }
    if ($utc -gt [datetime]::UtcNow) { continue }   # 配信予定など未来の公開日時
    $t = Select-Thumb $item.snippet.thumbnails
    if (-not $t) { continue }                        # 画像を取れない動画は代表にしない
    if (-not $bestUtc -or $utc -gt $bestUtc) { $bestUtc = $utc; $best = @{ videoId = $vid; thumb = $t } }
  }
  if ($uncertain -or -not $best) { return @{ ok = $false } }
  return @{ ok = $true; videoId = $best.videoId; thumb = $best.thumb }
}

# ---- キャッシュ ----
$cache = @{}
if (Test-Path $CachePath) {
  $loaded = Get-Content -Raw -Encoding UTF8 $CachePath | ConvertFrom-Json
  foreach ($p in $loaded.PSObject.Properties) {
    $h = @{}
    foreach ($q in $p.Value.PSObject.Properties) { $h[$q.Name] = $q.Value }
    $cache[$p.Name] = $h
  }
  Write-Output "既存キャッシュ: $($cache.Count) 件"
}
# 差分取得キャッシュの期限管理(DISCOVER-187F-U・QUALITY-24B-9B-2): 取得日時(countAt=本数の取得 / checkedAt=明細の取得 /
# playlistThumbAt=概要の取得)から28日以上たった API 由来の値(本数・更新日・サムネイル・最新動画ID)は、キャッシュを復元しても
# 使わず取り除く。取得日時が読めない・無い値も使わない(現在日時で補完しない)。登録にない再生リストの値も残さない。
# 取得日時は復元・再保存では延びない(保存された日付のまま。成功した取得のときだけ今日の日付になる)。
# 本数(itemCount)の取得日時は countAt。古い形式(countAt なし)は checkedAt を使う。公開データの期限管理(28日で非表示・29日で削除)は別。
$CacheMaxAgeDays = 28
$registeredIds = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
foreach ($e in $entries) { [void]$registeredIds.Add([string]$e.PlaylistId) }
function Remove-ExpiredCacheValues([switch]$Quiet) {
  $now = [datetime]::UtcNow; $dropped = 0; $unknown = 0; $unregistered = 0
  $specs = @(
    @{ at = "countAt"; fallback = "checkedAt"; fields = @("itemCount") },
    @{ at = "checkedAt"; fields = @("date", "videoThumb", "latestThumb", "latestVideoId") },
    @{ at = "playlistThumbAt"; fields = @("playlistThumb") }
  )
  foreach ($k in @($cache.Keys)) {
    if (-not $registeredIds.Contains([string]$k)) { [void]$cache.Remove($k); $unregistered++; continue }
    $c = $cache[$k]
    foreach ($s in $specs) {
      $has = $false; foreach ($f in $s.fields) { if ($c.ContainsKey($f)) { $has = $true } }
      if (-not $has) { continue }
      $at = [string]$c[$s.at]
      if (-not $at -and $s.fallback) { $at = [string]$c[$s.fallback] }
      $d = [datetime]::MinValue
      $ok = [datetime]::TryParseExact($at, "yyyy-MM-dd", [System.Globalization.CultureInfo]::InvariantCulture, ([System.Globalization.DateTimeStyles]::AssumeUniversal -bor [System.Globalization.DateTimeStyles]::AdjustToUniversal), [ref]$d)
      $age = ($now - $d).TotalDays
      if (-not $ok -or $age -lt -1) { foreach ($f in $s.fields) { [void]$c.Remove($f) }; if ($c.ContainsKey($s.at)) { [void]$c.Remove($s.at) }; $unknown++; continue }
      if ($age -ge $CacheMaxAgeDays) {
        foreach ($f in $s.fields) { [void]$c.Remove($f) }
        [void]$c.Remove($s.at)
        $dropped++
      }
    }
  }
  if (-not $Quiet) {
    if ($dropped -gt 0) { Write-Output "差分取得キャッシュ: 取得から${CacheMaxAgeDays}日以上たった API 由来の値を $dropped 件分取り除きました。" }
    if ($unknown -gt 0) { Write-Output "差分取得キャッシュ: 取得日時が不明の値を $unknown 件分取り除きました(現在日時で補完していません。比較には登録データを使います)。" }
    if ($unregistered -gt 0) { Write-Output "差分取得キャッシュ: 登録にない再生リストの値を $unregistered 件分取り除きました。" }
  }
  $script:lastCachePurgeCount = $dropped + $unknown + $unregistered
}
# 保存してよいか(期限切れ・取得日時不明・登録外の値が1件も残っていないか)。Remove-ExpiredCacheValues の直後は必ず 0 件になる。
function Test-CacheClean {
  $copy = @{}; foreach ($k in $cache.Keys) { $h = @{}; foreach ($q in $cache[$k].Keys) { $h[$q] = $cache[$k][$q] }; $copy[$k] = $h }
  $saved = $script:cache; $script:cache = $copy
  try { Remove-ExpiredCacheValues -Quiet; $n = $script:lastCachePurgeCount } finally { $script:cache = $saved }
  return ($n -eq 0)
}
Remove-ExpiredCacheValues
# 保存の直前にも期限を確かめる。残っていれば保存しない(前回の保存のまま。値の期限は次の読み込みで再び確かめる)。
function Save-Cache {
  Remove-ExpiredCacheValues -Quiet
  if (-not (Test-CacheClean)) { Write-Warning "差分取得キャッシュ: 期限の検査に合わない値が残っているため保存しません。"; return }
  ($cache | ConvertTo-Json -Depth 5 -Compress) | Set-Content -Path $CachePath -Encoding UTF8
}

# タイムアウトかどうか(5.1 は WebException の Status、7 は TaskCanceledException など)
function Test-TimeoutError($ex) {
  while ($ex) {
    if ($ex -is [System.OperationCanceledException] -or $ex -is [System.TimeoutException]) { return $true }
    if ($ex -is [System.Net.WebException] -and $ex.Status -eq [System.Net.WebExceptionStatus]::Timeout) { return $true }
    $ex = $ex.InnerException
  }
  return $false
}

# YouTube の一覧応答の形をしているか(items も kind も無い応答は取得できていない扱い)
function Test-ListResponse($resp) {
  if ($resp -isnot [System.Management.Automation.PSCustomObject]) { return $false }
  return [bool]($resp.PSObject.Properties["items"] -or $resp.PSObject.Properties["kind"])
}

# API呼び出し。例外メッセージにはURL(APIキー入り)が含まれ得るため、外へは
# HTTPステータスだけを返す。429 / 5xx / タイムアウト / ネットワーク障害のような
# 一時的な失敗のみ、間隔を空けて最大3回試す(400/403/404は再試行しない)。
# Windows PowerShell 5.1 と PowerShell 7 の両方で動くように例外の読み方を分けている。
# 使用量(QUALITY-24B-9B-2): 再試行を含め、実際に送るたびに1 unit と数える。送る前に上限を確かめ、上限に達していれば送らない
# (budget=$true。呼び出し側は翌日へ回す)。sent は実際に送った回数。
function Invoke-YouTube([string]$url) {
  $attempt = 0
  while ($true) {
    if ($script:units -ge $MaxUnits) { return @{ ok = $false; status = $null; quota = $false; budget = $true; attempts = $attempt; sent = $attempt; category = "unit_limit" } }
    $attempt++
    $script:units++
    $report.units = $script:units
    $report.httpAttempts++
    try {
      $got = Invoke-RestMethod -Uri $url -Method Get -TimeoutSec 60
      if ($attempt -gt 1) { $report.recoveredByRetry++ }
      return @{ ok = $true; resp = $got; attempts = $attempt; sent = $attempt }
    } catch {
      $status = $null; $body = ""
      $resp = $_.Exception.Response
      if ($resp) {
        try { $status = [int]$resp.StatusCode } catch {}
        if ($_.ErrorDetails -and $_.ErrorDetails.Message) {
          $body = [string]$_.ErrorDetails.Message           # PowerShell 7
        } elseif ($resp | Get-Member -Name GetResponseStream -MemberType Method -ErrorAction SilentlyContinue) {
          try {                                             # Windows PowerShell 5.1
            $s = $resp.GetResponseStream(); $s.Position = 0
            $body = (New-Object System.IO.StreamReader($s)).ReadToEnd()
          } catch {}
        }
      }
      $quota = ($status -eq 403) -and ($body -match "quotaExceeded|dailyLimitExceeded")
      $retryable = (-not $quota) -and (($null -eq $status) -or ($status -eq 429) -or ($status -ge 500))
      if ($retryable -and $attempt -lt 3) {
        Start-Sleep -Seconds (5 * $attempt)
        continue
      }
      $category = if ($quota) { "quota_exceeded" } elseif ($null -ne $status) { "api_error" } elseif (Test-TimeoutError $_.Exception) { "timeout" } else { "network_error" }
      return @{ ok = $false; status = $status; quota = $quota; retryable = $retryable; attempts = $attempt; sent = $attempt; category = $category }
    }
  }
}

# publishedAt(UTC)を日本時間の日付にする。PowerShell 7 の ConvertFrom-Json は
# 日時文字列を DateTime に変換してしまうため、実行環境のタイムゾーン(GitHub
# Actions は UTC)に左右されないよう、必ずUTCを経由して +9時間で日付を決める。
# 欠落・解釈できない値・あり得ない値(YouTube 開始前や未来)は $null を返し、更新日の根拠に使わない。
function ConvertTo-JstDate($value) {
  try {
  if ($value -is [datetime]) {
    $utc = ([datetime]$value).ToUniversalTime()
  } elseif ($value -is [datetimeoffset]) {
    $utc = ([datetimeoffset]$value).UtcDateTime
  } else {
    $utc = [datetimeoffset]::Parse([string]$value, [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::RoundtripKind).UtcDateTime
  }
  if ($utc.Year -lt 2005 -or $utc -gt [datetime]::UtcNow.AddDays(2)) { return $null }
  return $utc.AddHours(9).ToString("yyyy-MM-dd", [System.Globalization.CultureInfo]::InvariantCulture)
  } catch { return $null }
}

# contentDetails.itemCount が「正常に取得できた本数」かを判定する。0以上の整数だけを返し、
# 欠落・null・文字列・小数・負数は $null(取得できていない扱い。0 と混同しない)。
function Get-ValidItemCount($contentDetails) {
  if ($null -eq $contentDetails) { return $null }
  $v = $contentDetails.itemCount
  if (-not (($v -is [int]) -or ($v -is [long]))) { return $null }
  if ($v -lt 0 -or $v -gt [int]::MaxValue) { return $null }
  return [int]$v
}

$units = 0
$today = (Get-Date).ToString("yyyy-MM-dd")

# videoCount の反映に使う「今回の API 取得で確認できた本数」(再生リストIDは大文字小文字を区別する)。
# キャッシュの itemCount は過去の値の可能性があるため反映には使わない。
$freshCounts = New-Object 'System.Collections.Generic.Dictionary[string,int]' ([System.StringComparer]::Ordinal)

if (-not $ApplyOnly) {
  $report.phase = "overview"
  if (-not $ApiKey) { $report.abortReason = "missing_api_key"; throw "APIキーがありません。-ApiKey か環境変数 YOUTUBE_API_KEY を設定してください。" }

  # ---- 1. 概要フェーズ ----
  # 既定は全件(132 unit)。-OnlyMissing のときは updatedDate 未設定 / サムネイル欠落の
  # 再生リストだけに絞る(取り込み直後に数 unit で埋めるための入口)。
  $info = @{}
  if ($ThumbOnly) {
    $ids = @($entries | Where-Object { Test-NeedsThumb $_ } | ForEach-Object { $_.PlaylistId } | Select-Object -Unique)
    Write-Output "[ThumbOnly] サムネイル欠落の $($ids.Count) 件だけを対象にします(明細フェーズなし・updatedDate は変更しません)。"
    if ($ids.Count -eq 0) {
      Write-Output "対象がありません。APIを呼ばずに終了します(data-playlists.js は変更していません)。"
      Save-Report "completed"
      exit 0
    }
  } elseif ($OnlyMissing) {
    $ids = @($entries | Where-Object { (-not $_.UpdatedDate) -or ((Test-NeedsThumb $_) -and (Test-ThumbRetryDue $cache[$_.PlaylistId])) } | ForEach-Object { $_.PlaylistId } | Select-Object -Unique)
    Write-Output "[OnlyMissing] updatedDate 未設定 / サムネイル欠落の $($ids.Count) 件だけを対象にします。"
    if ($ids.Count -eq 0) {
      Write-Output "対象がありません。APIを呼ばずに終了します(data-playlists.js は変更していません)。"
      Save-Report "completed"
      exit 0
    }
  } else {
    $ids = @($entries | ForEach-Object { $_.PlaylistId } | Select-Object -Unique)
  }
  $report.overviewTarget = $ids.Count
  $validBatches = 0
  for ($i = 0; $i -lt $ids.Count; $i += 50) {
    $batch = @($ids[$i..([Math]::Min($i + 49, $ids.Count - 1))])
    $url = "https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&maxResults=50&id=$($batch -join ',')&key=$ApiKey"
    $r = Invoke-YouTube $url
    if (-not $r.ok) {
      foreach ($id in $batch) { [void]$report.overviewNg.Add([string]$id); Add-Issue $id "overview" $r.category $r.status $r.attempts }
      $report.abortReason = if ($r.quota) { "overview_quota" } elseif ($r.budget) { "overview_unit_limit" } else { "overview_failed" }
      if ($r.budget) { throw "API の使用量の上限($MaxUnits unit)に達したため中断しました(概要フェーズ)。data-playlists.js は変更していません。" }
      if ($r.quota) { throw "APIクォータ上限のため中断しました(概要フェーズ)。data-playlists.js は変更していません。" }
      throw "playlists.list が HTTP $($r.status) で失敗しました。data-playlists.js は変更していません。"
    }
    $valid = Test-ListResponse $r.resp
    if ($valid) { $validBatches++ }
    $returned = New-Object 'System.Collections.Generic.Dictionary[string,object]' ([System.StringComparer]::Ordinal)
    foreach ($it in $r.resp.items) {
      $count = Get-ValidItemCount $it.contentDetails
      $info[$it.id] = @{ itemCount = $count; thumb = (Select-Thumb $it.snippet.thumbnails) }
      if ($null -ne $count -and -not $ThumbOnly) { $freshCounts[[string]$it.id] = $count }
      if ($it.id) { $returned[[string]$it.id] = $it }
    }
    # このバッチで要求したIDごとの結果を分類する(応答に無いだけでは非公開・削除と判断しない)
    foreach ($id in $batch) {
      $id = [string]$id
      $it = $null
      if (-not $returned.TryGetValue($id, [ref]$it)) {
        [void]$report.overviewNg.Add($id)
        Add-Issue $id "overview" $(if ($valid) { "missing_in_response" } else { "invalid_response" }) $null $r.attempts
        continue
      }
      $count = Get-ValidItemCount $it.contentDetails
      if ($null -eq $count) {
        [void]$report.overviewNg.Add($id)
        $absent = ($null -eq $it.contentDetails) -or (-not $it.contentDetails.PSObject.Properties["itemCount"])
        Add-Issue $id "overview" $(if ($absent) { "count_missing" } else { "count_invalid" }) $null $r.attempts
      } else {
        [void]$report.overviewOk.Add($id)
        $report.okCounts[$id] = $count
        $known = $null
        if (-not $ThumbOnly -and $registeredTitles.TryGetValue($id, [ref]$known) -and $it.snippet -and $it.snippet.title -is [string]) {
          # 同じ再生リストの登録がすべて応答と同じタイトルで、サイトの表記("site")でもないときだけ確認済みにする
          if ($known.Count -eq 1 -and $known.Contains($it.snippet.title) -and -not $siteTitleIds.Contains($id)) { [void]$report.titleOk.Add($id) }
          else { [void]$newTitles.Add(@($id, $it.snippet.title)) }
        }
        if (-not $ThumbOnly -and $ownTitleIds.Contains($id) -and $it.snippet -and $it.snippet.title -is [string]) { [void]$ownTitles.Add(@($id, $it.snippet.title)) }
        if ($count -eq 0 -and -not $ThumbOnly) { Add-Issue $id "overview" "zero_count" $null $r.attempts 0 }
      }
    }
  }
  if ($validBatches -eq 0) {
    $report.abortReason = "invalid_response"
    throw "playlists.list の応答がすべて想定外の形式でした。data-playlists.js は変更していません。"
  }
  $notFound = @($ids | Where-Object { -not $info.ContainsKey($_) })
  $invalidCount = @($info.Keys | Where-Object { $null -eq $info[$_].itemCount }).Count
  Write-Output "概要フェーズ完了: $($info.Count) 件取得 / 見つからない $($notFound.Count) 件 / 本数を取得できない $invalidCount 件 / $units unit"

  # ---- 明細フェーズの対象を決める ----
  $targets = New-Object System.Collections.ArrayList
  foreach ($e in $entries) {
    $pid_ = $e.PlaylistId
    if (-not $info.ContainsKey($pid_)) { continue }
    $inf = $info[$pid_]
    $c = $cache[$pid_]
    if (-not $c) { $c = @{}; $cache[$pid_] = $c }
    if ($inf.thumb) { $c["playlistThumb"] = $inf.thumb; $c["playlistThumbAt"] = $today }
    # ThumbOnly: 明細フェーズの対象にせず、itemCount も記録しない(日次更新の動画数変化の検知を妨げないため)
    if ($ThumbOnly) { continue }
    # 本数を取得できていない応答は正常取得とみなさない(0 として比較・記録しない)
    if ($null -eq $inf.itemCount) { continue }
    $baseline = if ($null -ne $c["itemCount"]) { [int]$c["itemCount"] } else { $e.VideoCount }
    $reasons = @()
    if (-not $e.UpdatedDate -and -not $c["date"]) { $reasons += "noDate" }
    if ($inf.itemCount -ne $baseline) { $reasons += "count" }
    if ((Test-NeedsThumb $e) -and -not $inf.thumb -and -not $c["videoThumb"] -and (Test-ThumbRetryDue $c)) { $reasons += "thumb" }
    if ($reasons.Count -gt 0) {
      $pri = if ($reasons -contains "noDate" -or $reasons -contains "thumb") { 0 } else { 1 }
      [void]$targets.Add([PSCustomObject]@{ PlaylistId = $pid_; ItemCount = $inf.itemCount; Reasons = ($reasons -join ","); Pri = $pri })
    } else {
      $c["itemCount"] = $inf.itemCount
      $c["countAt"] = $today
    }
  }
  $targets = @($targets | Sort-Object Pri)
  $planned = ($targets | ForEach-Object { [Math]::Max(1, [Math]::Ceiling($_.ItemCount / 50)) } | Measure-Object -Sum).Sum
  if (-not $planned) { $planned = 0 }
  $byReason = $targets | Group-Object Reasons | ForEach-Object { "$($_.Name)=$($_.Count)" }
  Write-Output "明細フェーズ対象: $($targets.Count) 件 ($($byReason -join ' ')) / 予定 $planned unit / 上限 $MaxUnits unit"

  $report.detailTarget = @($targets | ForEach-Object { $_.PlaylistId } | Select-Object -Unique).Count

  # ---- 定期詳細再取得の対象(通常の明細対象と重複させない) ----
  $periodic = New-Object System.Collections.ArrayList
  $periodicPlanned = 0
  if ($PeriodicPlanPath -and -not $OnlyMissing -and -not $ThumbOnly) {
    $plan = $null
    try {
      $plan = Get-Content -Raw -Encoding UTF8 $PeriodicPlanPath | ConvertFrom-Json
      if ($plan.schemaVersion -ne 1 -or $null -eq $plan.order -or -not ($plan.maxIds -ge 0)) { $plan = $null }
    } catch { $plan = $null }
    if (-not $plan) {
      Write-Warning "定期詳細再取得の計画を読めないため、通常の更新だけを行います。"
    } else {
      $report.periodic.enabled = $true
      $seen = New-IdSet
      foreach ($t in $targets) { [void]$seen.Add([string]$t.PlaylistId) }
      foreach ($id in @($plan.order)) {
        $id = [string]$id
        if (-not $id) { continue }
        $report.periodic.due++
        if ($seen.Contains($id)) { $report.periodic.overlapWithNormal++; continue }
        if (-not $freshCounts.ContainsKey($id)) { $report.periodic.skippedUnavailable++; continue }
        if ($periodic.Count -ge $plan.maxIds) { continue }
        $need = [Math]::Max(1, [Math]::Ceiling($freshCounts[$id] / 50))
        # 先頭の1件は定期分の上限より大きくても対象にする(大きい再生リストが永久に残らないように)
        if ($periodic.Count -gt 0 -and $periodicPlanned + $need -gt $PeriodicMaxUnits) { continue }
        $periodicPlanned += $need
        [void]$seen.Add($id)
        [void]$periodic.Add([PSCustomObject]@{ PlaylistId = $id; ItemCount = $freshCounts[$id]; Periodic = $true })
      }
      $report.periodic.selectedIds = $periodic.Count
      $report.periodic.notReachedIds = $periodic.Count
      Write-Output "定期詳細再取得: 対象時期 $($report.periodic.due) 件 / 通常と重複 $($report.periodic.overlapWithNormal) / 取得不能で除外 $($report.periodic.skippedUnavailable) / 今回 $($periodic.Count) 件・予定 $periodicPlanned unit"
    }
  }
  $reserve = [Math]::Max(0, [Math]::Min($PeriodicReserveUnits, [Math]::Min($periodicPlanned, $PeriodicMaxUnits)))

  if ($PlanOnly) {
    Save-Report "completed"
    Write-Output "[PlanOnly] ここで終了します。ファイルは変更していません。使用 $units unit"
    exit 0
  }

  # ---- 2. 明細フェーズ ----
  $done = 0; $failed = 0; $stopped = $false; $quotaStop = $false
  $doneIds = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
  $report.phase = "detail"
  $stopReason = "carried_over_limit"
  Save-Report "running"
  foreach ($t in (@($targets) + @($periodic.ToArray()))) {
    $isPeriodic = [bool]$t.Periodic
    $need = [Math]::Max(1, [Math]::Ceiling($t.ItemCount / 50))
    if ($isPeriodic) {
      if ($units + $need -gt $MaxUnits) { continue }   # 試していない定期分は次回の計画で再び先頭になる
    } else {
      if ($stopped -or $units + $need -gt ($MaxUnits - $reserve)) { $stopped = $true; continue }
    }
    $latest = $null; $rep = $null; $allItems = New-Object System.Collections.ArrayList; $pageToken = $null; $ok = $true; $cut = $false; $badDate = $false
    do {
      # 本数の見積もりよりページが多くても、定期再取得では上限を超えない
      if ($isPeriodic -and ($units -ge $MaxUnits -or ($need -le $PeriodicMaxUnits -and $report.periodic.units -ge $PeriodicMaxUnits))) { $ok = $false; $cut = $true; break }
      $url = "https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=$([uri]::EscapeDataString($t.PlaylistId))&key=$ApiKey"
      if ($pageToken) { $url += "&pageToken=$([uri]::EscapeDataString($pageToken))" }
      $r = Invoke-YouTube $url
      if ($isPeriodic) { $report.periodic.units += [int]$r.sent }
      # 上限で送れなかったときは失敗にせず、翌日へ回す(持ち越し)
      if ($r.budget) { $ok = $false; $cut = $true; $stopped = $true; break }
      if ($r.ok -and -not (Test-ListResponse $r.resp)) { $r = @{ ok = $false; status = $null; quota = $false; attempts = $r.attempts; category = "invalid_response" } }
      if (-not $r.ok) {
        $ok = $false
        [void]$report.detailNg.Add([string]$t.PlaylistId)
        Add-Issue $t.PlaylistId "detail" $r.category $r.status $r.attempts $t.ItemCount
        if ($isPeriodic) { $report.periodic.failedIds++; $report.periodic.notReachedIds-- }
        if ($r.quota) { $quotaStop = $true; $stopReason = "carried_over_quota" }
        # 公開の実行ログに残るため、再生リストIDは出さない(件数は最後の「明細フェーズ」「定期詳細再取得」の行)
        Write-Warning "明細の取得に失敗した再生リストがあります ($($r.category) / HTTP $($r.status))"
        break
      }
      foreach ($item in $r.resp.items) {
        $d = ConvertTo-JstDate $item.snippet.publishedAt
        if (-not $d) { $badDate = $true } elseif (-not $latest -or $d -gt $latest) { $latest = $d }
        if (-not $rep) { $rep = Select-Thumb $item.snippet.thumbnails }
        [void]$allItems.Add($item)
      }
      $pageToken = $r.resp.nextPageToken
    } while ($pageToken)
    if ($quotaStop) { break }
    if ($cut) { continue }
    if (-not $ok) { if (-not $isPeriodic) { $failed++ }; continue }
    $c = $cache[$t.PlaylistId]
    $c["itemCount"] = $t.ItemCount
    $c["countAt"] = $today
    $c["checkedAt"] = $today
    # 日時を読めない項目があると最大値が確定しないため、その再生リストの更新日は変えない
    if ($badDate) { $report.invalidDateIds++ }
    elseif ($latest) { $c["date"] = $latest }   # 既に "yyyy-MM-dd"(JST)
    if ($rep) { $c["videoThumb"] = $rep }
    # 全ページを取得できたときだけ最新の公開動画を確定する。確定できなければ前回の値も消し、既存の画像を維持する。
    $lv = Select-LatestVideo $allItems
    if ($lv.ok) { $c["latestThumb"] = $lv.thumb; $c["latestVideoId"] = $lv.videoId }
    else { [void]$c.Remove("latestThumb"); [void]$c.Remove("latestVideoId") }
    # サムネイルを埋められなかった再生リストは、30日間は再試行しない(上の Test-ThumbRetryDue)
    if (-not $rep -and -not $c["playlistThumb"]) { $c["thumbTriedAt"] = $today }
    [void]$doneIds.Add([string]$t.PlaylistId)
    [void]$report.detailOk.Add([string]$t.PlaylistId)
    if ($isPeriodic) { $report.periodic.succeededIds++; $report.periodic.notReachedIds-- } else { $done++ }
    $total = $done + $report.periodic.succeededIds
    if ($total % 50 -eq 0) { Save-Cache; Save-Report "running"; Write-Output "  $total/$($targets.Count + $periodic.Count) 件  $units unit" }
  }
  # 上限・クォータで打ち切ったため試していない対象は「持ち越し」(取得失敗とは区別する)
  foreach ($t in $targets) {
    $id = [string]$t.PlaylistId
    if ($report.detailOk.Contains($id)) { [void]$report.detailNg.Remove($id); continue }
    if ($report.detailNg.Contains($id)) { continue }
    [void]$report.detailDeferred.Add($id)
    Add-Issue $id "detail" $stopReason $null $null $t.ItemCount
  }
  # 明細取得が終わっていない再生リストは videoCount も既存のまま残し、次回まとめて反映する
  # (キャッシュが無い場合の変化検知は data-playlists.js の videoCount が基準になるため、先に書き換えない)
  foreach ($t in $targets) {
    if (-not $doneIds.Contains([string]$t.PlaylistId)) { [void]$freshCounts.Remove([string]$t.PlaylistId) }
  }
  Save-Cache
  if ($report.invalidDateIds) { Write-Warning "日時を読めない項目があったため更新日を変えなかった再生リスト: $($report.invalidDateIds) 件" }
  Write-Output "明細フェーズ: 完了 $done 件 / 失敗 $failed 件 / 残り $($targets.Count - $done - $failed) 件(次回実行で再開) / 合計 $units unit"
  if ($report.periodic.enabled) { Write-Output "定期詳細再取得: 成功 $($report.periodic.succeededIds) / 失敗 $($report.periodic.failedIds) / 未着手 $($report.periodic.notReachedIds) / $($report.periodic.units) unit" }
}

# ---- 3. 反映フェーズ ----
$report.phase = "apply"
$sb = New-Object System.Text.StringBuilder
$prevEnd = 0
$stat = @{ dateChanged = 0; dateAdded = 0; thumbReplaced = 0; thumbAdded = 0; thumbFromVideo = 0; thumbLatest = 0; countUp = 0; countDown = 0 }
$zeroIds = New-Object System.Collections.Generic.List[string]
foreach ($m in $objectMatches) {
  [void]$sb.Append($arrayInner.Substring($prevEnd, $m.Index - $prevEnd))
  $block = $m.Value
  $pid_ = Get-Field $block "playlistId"
  if ($pid_ -and $freshCounts.ContainsKey($pid_)) {
    $new = $freshCounts[$pid_]
    $vm_ = [regex]::Match($block, '(?m)^\s*videoCount:\s*(\d+)')
    if (-not $vm_.Success -and $new -gt 0) {
      # 期限切れで削除された(または元から無かった)動画数を、取得できた本数で戻す。行は addedDate の直前に入れる
      $am_ = [regex]::Match($block, '(?m)^([ \t]*)addedDate:')
      if ($am_.Success) {
        $block = $block.Substring(0, $am_.Index) + $am_.Groups[1].Value + "videoCount: $new," + $nl + $block.Substring($am_.Index)
        [void]$report.applied.Add([string]$pid_)
        $stat.countUp++
      }
    } elseif ($vm_.Success -and [long]$vm_.Groups[1].Value -ne $new) {
      if ($new -eq 0) {
        if (-not $zeroIds.Contains($pid_)) { $zeroIds.Add($pid_) }
      } else {
        $g = $vm_.Groups[1]
        if ($new -gt [long]$g.Value) { $stat.countUp++ } else { $stat.countDown++ }
        $block = $block.Substring(0, $g.Index) + $new + $block.Substring($g.Index + $g.Length)
        [void]$report.applied.Add([string]$pid_)
      }
    }
  }
  $c = $cache[$pid_]
  if ($c) {
    if ($c["date"] -and -not $ThumbOnly) {
      $um = [regex]::Match($block, 'updatedDate:\s*"([^"]*)"')
      if ($um.Success) {
        $g = $um.Groups[1]
        if ($g.Value -ne $c["date"]) {
          $block = $block.Substring(0, $g.Index) + $c["date"] + $block.Substring($g.Index + $g.Length)
          $stat.dateChanged++
        }
      } else {
        $am = [regex]::Match($block, 'addedDate:\s*"[^"]*",')
        if (-not $am.Success) { throw "addedDate が見つからない登録項目があります。" }
        $at = $am.Index + $am.Length
        $block = $block.Substring(0, $at) + "$nl    updatedDate: `"$($c["date"])`"," + $block.Substring($at)
        $stat.dateAdded++
      }
    }
    $cur = Get-Field $block "thumbnailUrl"
    $needs = (-not $cur) -or ($cur -match $placeholderRe)
    # 最新の公開動画を確定できているときは、その画像を代表にする(現在値と同じなら何も書かない)。
    # 確定できていないときは従来どおり、欠落・no_thumbnail の場合だけ補う。
    $latestThumb = [string]$c["latestThumb"]
    if ($latestThumb -and ($latestThumb -match $placeholderRe)) { $latestThumb = "" }
    if ($latestThumb -and -not $ThumbOnly -and $cur -cne $latestThumb) {
      $tm = [regex]::Match($block, 'thumbnailUrl:\s*"([^"]*)"')
      if ($tm.Success) {
        $g = $tm.Groups[1]
        $block = $block.Substring(0, $g.Index) + $latestThumb + $block.Substring($g.Index + $g.Length)
        $stat.thumbReplaced++; $stat.thumbLatest++
      } else {
        $pm = [regex]::Match($block, 'playlistId:\s*"[^"]*",')
        $at = $pm.Index + $pm.Length
        $block = $block.Substring(0, $at) + "$nl    thumbnailUrl: `"$latestThumb`"," + $block.Substring($at)
        $stat.thumbAdded++; $stat.thumbLatest++
      }
    } elseif ($needs) {
      $newThumb = if ($c["playlistThumb"]) { $c["playlistThumb"] } else { $c["videoThumb"] }
      if ($newThumb) {
        if (-not $c["playlistThumb"]) { $stat.thumbFromVideo++ }
        # 値が空("")でも行がある場合は置換する(行の有無で判定しないと thumbnailUrl 行が重複する)
        $tm = [regex]::Match($block, 'thumbnailUrl:\s*"([^"]*)"')
        if ($tm.Success) {
          $g = $tm.Groups[1]
          $block = $block.Substring(0, $g.Index) + $newThumb + $block.Substring($g.Index + $g.Length)
          $stat.thumbReplaced++
        } else {
          $pm = [regex]::Match($block, 'playlistId:\s*"[^"]*",')
          $at = $pm.Index + $pm.Length
          $block = $block.Substring(0, $at) + "$nl    thumbnailUrl: `"$newThumb`"," + $block.Substring($at)
          $stat.thumbAdded++
        }
      }
    }
  }
  [void]$sb.Append($block)
  $prevEnd = $m.Index + $m.Length
}
[void]$sb.Append($arrayInner.Substring($prevEnd))
$newFull = $header + $sb.ToString() + $footer
if ($newFull -ne $full) {
  [System.IO.File]::WriteAllText($DataPath, $newFull, $utf8NoBom)
  $report.dataWritten = $true
}
$report.countUp = $stat.countUp; $report.countDown = $stat.countDown
Write-Output ("反映: updatedDate 更新 {0} / 追加 {1}、thumbnailUrl 置換 {2} / 追加 {3}(うち代表動画 {4} / 最新動画への更新 {5})" -f $stat.dateChanged, $stat.dateAdded, $stat.thumbReplaced, $stat.thumbAdded, $stat.thumbFromVideo, $stat.thumbLatest)
Write-Output ("反映: videoCount 増加 {0} / 減少 {1} / 0本のため保留 {2}" -f $stat.countUp, $stat.countDown, $zeroIds.Count)
if ($zeroIds.Count -gt 0) { Write-Warning "0本と取得された再生リスト(videoCount は変更していません。要確認): $($zeroIds.Count) 件" }
$report.phase = "done"
$status = if ($report.records.Count -gt 0) { "completed_with_issues" } else { "completed" }
Save-Report $status
if ($TitlesPath -and -not $ApplyOnly -and -not $ThumbOnly) {
  try {
    $path_ = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($TitlesPath)
    $obj = [ordered]@{ schemaVersion = 1; startedAt = $report.startedAt; titles = @($newTitles.ToArray()); ownTitles = @($ownTitles.ToArray()) }
    [System.IO.File]::WriteAllText($path_, ($obj | ConvertTo-Json -Depth 4 -Compress), $utf8NoBom)
    Write-Output "登録と異なるタイトル: $($newTitles.Count) 件"
  } catch { Write-Warning "取得したタイトルを書き出せませんでした($($_.Exception.GetType().Name))。更新処理は続けます。" }
}
if ($ReportPath) {
  if ($report.writeFailed) { Write-Warning "取得結果の記録に失敗しました。" }
  else { Write-Output "取得結果の記録: $status / 記録した再生リスト $($report.records.Count) 件" }
}
