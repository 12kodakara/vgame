<#
.SYNOPSIS
  YouTube Data API v3 を使って、STREAMERS に登録されている実況者の
  YouTubeチャンネルが持つ再生リスト一覧を取得し、確認用のJSONファイルに
  書き出します(data-core.js への追加はこのスクリプトでは行いません)。

.DESCRIPTION
  STREAMERS の youtube フィールド(https://www.youtube.com/channel/UCxxxx 形式、
  または https://www.youtube.com/@handle 形式)からチャンネルを特定し、各チャンネルの
  playlists.list を呼び出して再生リストのタイトル・件数・説明文などを
  discovered-playlists.json に出力します。@handle 形式の場合は channels.list で
  チャンネルIDに解決してから取得します。ゲーム別・ジャンル別の仕分けは人の目で
  確認して data-core.js に手動(またはAIに依頼して)追加してください。

.PARAMETER ApiKey
  YouTube Data API v3 のAPIキー。省略時は環境変数 YOUTUBE_API_KEY を使用します。

.PARAMETER Group
  STREAMERS の group が指定した値と一致する実況者だけを対象にします(例: "ぶいすぽ")。

.PARAMETER Streamer
  指定した実況者名だけを対象にします。

.PARAMETER OutFile
  出力先JSONファイル名。省略時は discovered-playlists.json。

.PARAMETER MaxApiUnits
  このスクリプト1回で使ってよいAPIユニット数の上限(0 = 上限なし。既定は0で従来どおり)。
  channels.list・playlists.list はどちらも1回1ユニット。呼び出す前に上限を確認し、超える呼び出しはしない。
  失敗した呼び出しも1ユニットとして数える。上限で止まったVTuberは errorType=API_BUDGET_EXCEEDED(探索不成立)。
  使ったユニット数は最後に「API_UNITS_USED=n」の1行で出力する(run-playlist-cycle.ps1 が読み取る)。

.PARAMETER ChannelIdsFile
  streamer-channel-ids.json 形式(streamer / channelId の配列)のファイルを指定すると、STREAMERS ではなく
  このファイルのチャンネルを対象にする(watch-playlists.ps1 用。channels.list を使わない)。
  指定時は data-core.js を読まない。結果には index(ファイル内の0始まりの位置)と pages(そのチャンネルで使ったページ数)が付く。

.PARAMETER ChannelIndexes
  -ChannelIdsFile と一緒に使う。巡回するチャンネルの index をカンマ区切りで指定する(指定した順に巡回。重複は1回だけ)。
  省略時はファイルの全チャンネル。

.PARAMETER ApiBaseUrl
  YouTube Data API v3 のベースURL。既定は本物のURL。テストでモックサーバーに向けるときだけ変更する。

.PARAMETER MaxConsecutiveFailures
  全体障害と判断して巡回を止める「続けて取得に失敗したチャンネル数」(0 = 止めない。既定は0で従来どおり)。
  利用枠超過(QUOTA_ERROR)・APIキーエラー(API_KEY_INVALID)は、この指定に関係なくその場で止める。
  止めた理由は「DISCOVER_STOP=...」の1行で出力する(quota / key / consecutive-failures / budget)。

.EXAMPLE
  .\discover-playlists.ps1 -ApiKey "AIza..." -Group "ぶいすぽ"
#>
param(
  [string]$ApiKey = $env:YOUTUBE_API_KEY,
  [string]$Group,
  [string]$Streamer,
  [string]$OutFile = "discovered-playlists.json",
  [int]$MaxApiUnits = 0,
  [string]$ChannelIdsFile,
  [string]$ChannelIndexes,
  [string]$ApiBaseUrl = "https://www.googleapis.com/youtube/v3",
  [int]$MaxConsecutiveFailures = 0
)

$ErrorActionPreference = "Stop"

# ---- エラー情報のヘルパー(第5回データ拡充で追加) ----
# APIキーがメッセージに混入するのを防ぐため、必ず伏せ字にしてから扱う。
function Get-RedactedText([string]$text) {
  if ($ApiKey -and $text) { return ($text -replace [regex]::Escape($ApiKey), "***REDACTED***") }
  return $text
}

# 例外から、レポートに残す errorType を機械的に決める。
# 個別のメッセージ文字列に依存しすぎないよう、HTTPステータスとGoogle APIの
# reason を優先し、どちらも取れない場合のみ汎用の分類にする。
function Get-ApiErrorType($errorRecord) {
  $body = ""
  $httpStatus = 0
  try {
    $resp = $errorRecord.Exception.Response
    if ($resp) {
      try { $httpStatus = [int]$resp.StatusCode } catch { $httpStatus = 0 }
      $sr = New-Object System.IO.StreamReader($resp.GetResponseStream())
      $body = $sr.ReadToEnd()
    }
  } catch { }
  # PowerShell 7 では応答本文が ErrorDetails に入る(Response から読めない)
  if (-not $body -and $errorRecord.ErrorDetails -and $errorRecord.ErrorDetails.Message) { $body = [string]$errorRecord.ErrorDetails.Message }
  if ($body) {
    # 実際のAPIキーエラーは reason が badRequest で、details 側に API_KEY_INVALID が入る。先に全体を見て判別する
    if ($body -match 'API_KEY_INVALID' -or $body -match 'API key not valid') { return "API_KEY_INVALID" }
    if ($body -match '"reason"\s*:\s*"([A-Za-z_]+)"') {
      $reason = $Matches[1]
      switch -Regex ($reason) {
        '^API_KEY_INVALID$'            { return "API_KEY_INVALID" }
        '^(quotaExceeded|dailyLimitExceeded|rateLimitExceeded|userRateLimitExceeded)$' { return "QUOTA_ERROR" }
        default                        { return "API_ERROR_$reason" }
      }
    }
    if ($body -match 'API key not valid') { return "API_KEY_INVALID" }
  }
  if ($httpStatus -ge 400) { return "HTTP_$httpStatus" }
  if ($errorRecord.Exception -is [System.Management.Automation.RuntimeException] -and $errorRecord.Exception.Message -match 'JSON|Json') { return "JSON_PARSE_ERROR" }
  return "API_REQUEST_FAILED"
}

if (-not $ApiKey) {
  Write-Error "APIキーが指定されていません。-ApiKey パラメータか環境変数 YOUTUBE_API_KEY を設定してください。"
  exit 1
}
if ($MaxApiUnits -lt 0) {
  Write-Error "-MaxApiUnits は0(上限なし)以上を指定してください: $MaxApiUnits"
  exit 1
}

# ---- APIユニットの上限管理 ----
# 呼び出しの直前に1ユニットを予約する(失敗した呼び出しも消費として数えるため、結果を見る前に数える)。
# 予約できなければ false を返し、呼び出し側はその呼び出しをしない。
$script:apiUnitsUsed = 0
$script:apiBudgetExceeded = $false
function Request-ApiUnit {
  if ($MaxApiUnits -gt 0 -and ($script:apiUnitsUsed + 1) -gt $MaxApiUnits) { $script:apiBudgetExceeded = $true; return $false }
  $script:apiUnitsUsed++
  return $true
}

$scriptDir = $PSScriptRoot
$dataPath = Join-Path $scriptDir "data-core.js"
if ([System.IO.Path]::IsPathRooted($OutFile)) { $outPath = $OutFile } else { $outPath = Join-Path $scriptDir $OutFile }
$script:stopReason = ""
$ApiBaseUrl = $ApiBaseUrl.TrimEnd('/')

if ($ChannelIndexes -and -not $ChannelIdsFile) { Write-Error "-ChannelIndexes は -ChannelIdsFile と一緒に指定してください。"; exit 1 }
$fileMode = [bool]$ChannelIdsFile
if ($fileMode) {
  # チャンネルID一覧ファイルから対象を作る(STREAMERS・channels.list は使わない)
  if ([System.IO.Path]::IsPathRooted($ChannelIdsFile)) { $idsPath = $ChannelIdsFile } else { $idsPath = Join-Path $scriptDir $ChannelIdsFile }
  if (-not (Test-Path -LiteralPath $idsPath)) { Write-Error "チャンネルID一覧が見つかりません: $idsPath"; exit 1 }
  $idRaw = Get-Content -LiteralPath $idsPath -Raw -Encoding UTF8 | ConvertFrom-Json
  $idList = @(foreach ($x in @($idRaw)) { if ($x -is [System.Array]) { foreach ($y in $x) { $y } } else { $x } })
  $order = @()
  if ($ChannelIndexes) {
    foreach ($tok in ($ChannelIndexes -split ',')) {
      $n = 0
      if (-not [int]::TryParse($tok.Trim(), [ref]$n) -or $n -lt 0 -or $n -ge $idList.Count) { Write-Error "-ChannelIndexes の値が範囲外です: '$tok' (0〜$($idList.Count - 1))"; exit 1 }
      if ($order -notcontains $n) { $order += $n }
    }
  } else { $order = @(0..($idList.Count - 1)) }
  $streamers = foreach ($n in $order) {
    $e = $idList[$n]
    [PSCustomObject]@{ Name = [string]$e.streamer; Group = ""; Youtube = "https://www.youtube.com/channel/" + [string]$e.channelId; Index = $n }
  }
  $streamers = @($streamers | Where-Object { $_.Youtube -match '/channel/UC[A-Za-z0-9_-]+' })
} else {
$full = [System.IO.File]::ReadAllText($dataPath, [System.Text.Encoding]::UTF8)

$marker = "const STREAMERS = ["
$markerIdx = $full.IndexOf($marker)
if ($markerIdx -lt 0) { Write-Error "STREAMERS 配列が見つかりません。"; exit 1 }
$bodyStart = $markerIdx + $marker.Length
$rest = $full.Substring($bodyStart)
$closeIdx = $rest.IndexOf("`n];")
if ($closeIdx -lt 0) { Write-Error "STREAMERS 配列の終端が見つかりません。"; exit 1 }
$inner = $rest.Substring(0, $closeIdx)

$streamers = foreach ($m in [regex]::Matches($inner, '\{[^{}]*\}')) {
  $nameMatch = [regex]::Match($m.Value, 'name:\s*"([^"]*)"')
  $groupMatch = [regex]::Match($m.Value, 'group:\s*"([^"]*)"')
  $ytMatch = [regex]::Match($m.Value, 'youtube:\s*"([^"]*)"')
  if ($nameMatch.Success) {
    [PSCustomObject]@{
      Name    = $nameMatch.Groups[1].Value
      Group   = $groupMatch.Groups[1].Value
      Youtube = $ytMatch.Groups[1].Value
    }
  }
}

if ($Group) { $streamers = $streamers | Where-Object { $_.Group -eq $Group } }
if ($Streamer) { $streamers = $streamers | Where-Object { $_.Name -eq $Streamer } }
$streamers = $streamers | Where-Object { $_.Youtube -match '/channel/UC[A-Za-z0-9_-]+' -or $_.Youtube -match '/@([^/?"]+)' }
}

Write-Output "対象実況者数(チャンネル特定済みのみ): $($streamers.Count)"
if ($streamers.Count -eq 0) {
  Write-Warning "対象が0件です。-Group / -Streamer の指定、または STREAMERS の youtube フィールド(channel/UCxxxx または @handle 形式)を確認してください。"
  exit 0
}

$results = @()
$i = 0
$consecutiveFailures = 0
foreach ($s in $streamers) {
  $i++
  $unitsAtStart = $script:apiUnitsUsed

  # status / errorType は「API探索が成立したか」を呼び出し側(run-playlist-cycle.ps1)が
  # 判別するための情報。探索が成立しなかったVTuberを「探索済み」として
  # search-history.json に記録しない(=30日再探索抑制の対象にしない)ために使う。
  $status = "success"
  $errorType = ""
  $errorDetail = ""

  $channelId = $null
  if ($s.Youtube -match '/channel/(UC[A-Za-z0-9_-]+)') {
    $channelId = $Matches[1]
  } elseif ($s.Youtube -match '/@([^/?"]+)') {
    $handle = $Matches[1]
    if (-not (Request-ApiUnit)) {
      $status = "failed"; $errorType = "API_BUDGET_EXCEEDED"
      $errorDetail = "APIユニットの上限($MaxApiUnits)に達したため、channels.list を呼び出していません"
      Write-Warning "[$i/$($streamers.Count)] $($s.Name): $errorDetail"
    } else { try {
      $resolveUrl = "$ApiBaseUrl/channels?part=id&forHandle=$([uri]::EscapeDataString('@' + $handle))&key=$ApiKey"
      $resolveResp = Invoke-RestMethod -Uri $resolveUrl -Method Get
      if ($resolveResp.items -and $resolveResp.items.Count -gt 0) {
        $channelId = $resolveResp.items[0].id
      } else {
        Write-Warning "[$i/$($streamers.Count)] $($s.Name) (@$handle): チャンネルが見つかりませんでした。"
        $status = "failed"; $errorType = "CHANNEL_NOT_FOUND"
        $errorDetail = "channels.list(forHandle)が0件を返しました"
      }
    } catch {
      $status = "failed"; $errorType = Get-ApiErrorType $_
      $errorDetail = Get-RedactedText $_.Exception.Message
      Write-Warning "[$i/$($streamers.Count)] $($s.Name) (@$handle) のチャンネルID解決に失敗[$errorType]: $errorDetail"
    } }
  } else {
    $status = "failed"; $errorType = "NO_CHANNEL_URL"
    $errorDetail = "youtubeフィールドから channel/UCxxxx も @handle も取り出せませんでした"
    Write-Warning "[$i/$($streamers.Count)] $($s.Name): $errorDetail"
  }

  if (-not $channelId) {
    if ($status -eq "success") { $status = "failed"; $errorType = "CHANNEL_RESOLVE_FAILED"; $errorDetail = "チャンネルIDを解決できませんでした" }
    $rec = [PSCustomObject]@{ streamer = $s.Name; group = $s.Group; channelId = $null; playlists = @(); status = $status; errorType = $errorType; errorDetail = $errorDetail }
    if ($fileMode) { $rec | Add-Member -NotePropertyName index -NotePropertyValue $s.Index; $rec | Add-Member -NotePropertyName pages -NotePropertyValue ($script:apiUnitsUsed - $unitsAtStart) }
    $results += $rec
    if ($script:apiBudgetExceeded) { $script:stopReason = "budget"; break }
    continue
  }

  Write-Output "[$i/$($streamers.Count)] $($s.Name) ($channelId) の再生リストを取得中..."

  $playlists = @()
  $pageToken = $null
  try {
    do {
      # 上限に達したら次のページは取得しない(取得済みの分は残すが、不完全なので探索不成立とする)
      if (-not (Request-ApiUnit)) {
        $status = "failed"; $errorType = "API_BUDGET_EXCEEDED"
        $errorDetail = "APIユニットの上限($MaxApiUnits)に達したため、playlists.list の続きを取得していません(取得済み $($playlists.Count) 件)"
        Write-Warning "$($s.Name): $errorDetail"
        break
      }
      $url = "$ApiBaseUrl/playlists?part=snippet,contentDetails&channelId=$channelId&maxResults=50&key=$ApiKey"
      if ($pageToken) { $url += "&pageToken=$([uri]::EscapeDataString($pageToken))" }
      $resp = Invoke-RestMethod -Uri $url -Method Get
      foreach ($item in $resp.items) {
        $playlists += [PSCustomObject]@{
          playlistId  = $item.id
          title       = $item.snippet.title
          description = if ($item.snippet.description.Length -gt 200) { $item.snippet.description.Substring(0,200) } else { $item.snippet.description }
          itemCount   = $item.contentDetails.itemCount
          publishedAt = $item.snippet.publishedAt
        }
      }
      $pageToken = $resp.nextPageToken
    } while ($pageToken)
  } catch {
    # ページングの途中で失敗した場合、取得済みの分は不完全なので
    # 「成立した探索」として扱わない(部分的な結果で探索済み扱いにしない)。
    $status = "failed"; $errorType = Get-ApiErrorType $_
    $errorDetail = Get-RedactedText $_.Exception.Message
    Write-Warning "$($s.Name) の再生リスト取得に失敗[$errorType]: $errorDetail"
  }

  if ($status -eq "success") {
    Write-Output "  -> $($playlists.Count) 件の再生リストを取得"
  } else {
    Write-Output "  -> 取得失敗($errorType)。このVTuberは探索成立扱いにしません。"
  }
  $rec = [PSCustomObject]@{
    streamer  = $s.Name
    group     = $s.Group
    channelId = $channelId
    playlists = $playlists
    status    = $status
    errorType = $errorType
    errorDetail = $errorDetail
  }
  if ($fileMode) { $rec | Add-Member -NotePropertyName index -NotePropertyValue $s.Index; $rec | Add-Member -NotePropertyName pages -NotePropertyValue ($script:apiUnitsUsed - $unitsAtStart) }
  $results += $rec
  if ($script:apiBudgetExceeded) { $script:stopReason = "budget"; break }
  # 利用枠超過・APIキーエラーは全体障害。残りのチャンネルを叩かずに止める
  if ($errorType -eq "QUOTA_ERROR") { $script:stopReason = "quota"; Write-Warning "APIの利用枠エラーのため巡回を止めました。"; break }
  if ($errorType -eq "API_KEY_INVALID") { $script:stopReason = "key"; Write-Warning "APIキーのエラーのため巡回を止めました。"; break }
  # 続けて失敗したら全体障害(通信断など)とみなして止める(CHANNEL_NOT_FOUND はそのチャンネル固有なので数えない)
  if ($status -eq "success") { $consecutiveFailures = 0 }
  elseif ($errorType -ne "CHANNEL_NOT_FOUND") {
    $consecutiveFailures++
    if ($MaxConsecutiveFailures -gt 0 -and $consecutiveFailures -ge $MaxConsecutiveFailures) {
      $script:stopReason = "consecutive-failures"
      Write-Warning "$consecutiveFailures チャンネル続けて取得に失敗したため巡回を止めました。"
      break
    }
  }
}

if ($script:apiBudgetExceeded) {
  Write-Warning "APIユニットの上限($MaxApiUnits)に達したため、ここで探索を止めました(残りの実況者は探索していません)。"
}
($results | ConvertTo-Json -Depth 6) | Set-Content -Path $outPath -Encoding UTF8
Write-Output "`n完了しました。結果を書き出しました: $outPath"
Write-Output "DISCOVER_STOP=$($script:stopReason)"
Write-Output "API_UNITS_USED=$($script:apiUnitsUsed)"
