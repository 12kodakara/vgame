<#
.SYNOPSIS
  対象チャンネルの公開再生リストを順番に巡回し、未登録のゲーム実況再生リストを「確認待ち候補」として蓄積する
  (DISCOVER-187)。自動登録・自動公開は一切しない。data-*.js・rss-state には書き込まない。

.DESCRIPTION
  新しい探索・判定ロジックは持たない薄い連結役。
    discover-playlists.ps1          … playlists.list をページ送りで全件取得(-ChannelIdsFile 指定)
    filter-rejected-playlists.ps1   … 除外済み(rejected-playlists.json)の再生リストを入力から取り除く
    match-playlist-candidates.ps1   … ゲーム名照合・信頼度・非ゲーム語の判定(登録済みIDも除外)
  このスクリプト自身が行うのは、巡回位置・再試行・待機の管理、既知IDとの差分の取り方、
  3つの状態ファイルの検証と保存だけ。

  長期保存の状態(-StateDir。GitHub Actions では playlist-state ブランチ=公開 Git): playlist-crawl-state.json だけ(DISCOVER-187F-E)。
    巡回位置・再試行・待機・直近の実行結果など、運営者の独自管理情報だけを持つ。再試行・スキップ・巡回済みは登録情報の streamer 名で持つ(登録順が変わっても漏れ・重複なく続けられる)。
    許可リスト方式で検査し、想定外の項目・YouTube の ID に見える文字列があるときは保存せず安全停止する。
  期限付きの保存先(-CacheDir。Actions のキャッシュと7日の Artifacts。Git に置かない): playlist-discovery-store.json
    再生リストID・チャンネルID・タイトル・判定根拠(matchEvidence・classReason)・RSS 由来の動画IDなど、API 由来の情報と台帳・候補・未登録ゲーム候補をすべて、
    再生リストごとの取得日時(f)つきで持つ。f から29日で削除する。f は取得し直したときだけ更新し、再保存では延ばさない。
    playlist-candidates-view.json は審査用の一覧(Artifacts 用・取得21日未満だけ)。
  方針:
    - 並び順・更新日時では新規を判断しない。チャンネルの再生リストを全件取得し、登録済みID・台帳・候補との差分で見る
    - 途中で止まったチャンネル(予算切れ・失敗・全体障害)は取得済み扱いにせず、次回その先頭から取り直す
    - 失敗したチャンネルは次回以降に再試行(最大 -MaxRetries 回)し、超えたらその周回ではスキップして後続を止めない
    - 一巡が終わったら、完了した日(日本時間)の翌日から -IntervalDays 日間は何もしない(APIを使わない)。その翌日の実行から再開する
      (例: 12/10 に完了 → 12/11〜13 は待機 → 12/14 から巡回。実行時刻の遅れ・UTC と日本時間の日付境界の影響を受けない日付基準)
    - held / registered / rejected の候補を pending に戻さない。HIGH でも自動登録しない
    - 既定は試験運転(何も保存しない)。-Save を付けたときだけ、検証を通った場合に限り保存する

.PARAMETER StateDir
  状態ファイルのフォルダ(必須。3ファイルが無ければ初回として新規作成する)。

.PARAMETER Save
  指定したときだけ状態ファイルを保存する。

.PARAMETER MaxApiUnits
  1回の実行で使う API unit の上限(既定300。0以下は不可)。ページ送り・失敗した呼び出しも数える。

.PARAMETER ApiBaseUrl
  テスト用: API のベースURL(既定は本物)。

.PARAMETER Now
  テスト用: 現在時刻(ISO 8601)。

.PARAMETER ReportFile
  実行結果(JSON)の出力先。

.PARAMETER SummaryFile
  実行結果(Markdown。GitHub Actions の Summary 用)の出力先。

.PARAMETER InitState
  StateDir に3つの状態ファイルの初期状態を書き出して終了する(APIは使わない)。すでにファイルがあるときは何もせず安全停止する(上書きしない)。

.PARAMETER TrialIndexes
  限定試験用: 取得するチャンネルの index(カンマ区切り)。-Save と同時には使えない。巡回位置・再試行・待機に影響されず、状態も変更しない
  (結果は -ReportFile / -SummaryFile / -PreviewDir にだけ出る)。API 上限(-MaxApiUnits)は 50 以下を推奨。

.PARAMETER PreviewDir
  試験運転のとき、保存されるはずだった3ファイルをこのフォルダに書き出す(StateDir には書かない。Artifacts での確認用)。-Save と同時には使えない。

.PARAMETER DiscoverCopyPath
  試験運転用: discover-playlists.ps1 が取得した結果(公開の再生リスト情報のみ。APIキーは含まない)をこのパスにコピーする。
  同じ取得結果を使った再実行(API不要の再現)に使う。

.PARAMETER CacheDir
  API 由来の情報・ID・判定根拠・台帳・候補を置く期限付きの保存先(既定は -StateDir の隣の「<StateDir>-cache」)。Git に置かない。
  取得日時(f)から 21日で更新対象・25日で優先・28日で警告・29日で削除。取得日時が無い・不正・未来のものは使わず削除する。
  このフォルダを消しても巡回は続けられる(登録済みは data-playlists.js が正本。held / rejected の審査情報は失われ、再度 pending として出る。自動承認・自動登録はしない)。
  -StateDir(長期保存・Git)とは別の、入れ子でないフォルダにする。

.PARAMETER MaxStoreAgeDays
  期限付きデータ(ID・タイトル・判定根拠など)を保存してよい取得からの最大日数(既定29・1〜29)。これ以上古いものは使わず削除する。
  GitHub の Actions cache は最後に使われてから7日で自動削除されるため、cache 経由で長期停止しても30日を超えないように、ワークフローでは21を指定する(21+7+配信遅れ=29日以内)。

.PARAMETER RssCandidatesPath
  読み取り専用: discovered-standalone-rss.json のパス。指定すると、候補ごとに同じVTuber×ゲームのRSS候補の件数を記録する。

.NOTES
  終了コード: 0 = 正常(待機・予算停止・一部失敗を含む) / 1 = 不正なデータ・保存失敗などで安全停止 /
              3 = APIの全体障害(利用枠・キー・通信断)で1チャンネルも完了できなかった
#>
param(
  [Parameter(Mandatory = $true)][string]$StateDir,
  [switch]$Save,
  [int]$MaxApiUnits = 300,
  [string]$ChannelIdsFile = "streamer-channel-ids.json",
  [string]$ApiBaseUrl = "",
  [int]$IntervalDays = 3,
  [int]$MaxRetries = 3,
  [int]$MaxConsecutiveFailures = 5,
  [string]$Now = "",
  [string]$ReportFile = "",
  [string]$SummaryFile = "",
  [string]$RssCandidatesPath = "",
  [string]$PreviewDir = "",
  [switch]$InitState,
  [string]$TrialIndexes = "",
  [string]$DiscoverCopyPath = "",
  [string]$CacheDir = "",
  [int]$MaxStoreAgeDays = 29
)

$ErrorActionPreference = "Stop"
$scriptDir = $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)
$script:SchemaVersion = 2   # 巡回状態(crawl-state)。長期保存(Git)はこれだけ。1(旧形式: channelId で保存)も読める
$script:Warnings = New-Object System.Collections.Generic.List[string]
$script:Errors = New-Object System.Collections.Generic.List[string]

function Stop-Safe([string]$msg) {
  Write-Output "[安全停止] $msg"
  $script:Errors.Add($msg)
  Write-Report "safe-stop" 1
  exit 1
}

# ---- 時刻・JSON の小さな道具 ----
function Get-Stamp($v) {
  # PowerShell 7 の ConvertFrom-Json は ISO 日時を DateTime にするため、保存形式の文字列にそろえる
  if ($null -eq $v) { return $null }
  if ($v -is [datetime]) { return $v.ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss'Z'") }
  if ($v -is [DateTimeOffset]) { return $v.UtcDateTime.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'") }
  $s = [string]$v
  if ($s -eq "") { return $null }
  return $s
}
if ($Now) {
  $nowDto = [DateTimeOffset]::Parse($Now, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::AssumeUniversal)
} else { $nowDto = [DateTimeOffset]::UtcNow }
$nowStr = Get-Stamp $nowDto

# ---- API 由来データの保存期限(DISCOVER-187F-A。189C-1A と同じ 21/25/28/29 日。取得日時から、UTC の瞬間で判定)----
$script:RetDays = [ordered]@{ refresh = 21; priority = 25; warn = 28; purge = 29 }
if ($MaxStoreAgeDays -lt 1 -or $MaxStoreAgeDays -gt 29) { Write-Output "[安全停止] -MaxStoreAgeDays は1〜29を指定してください: $MaxStoreAgeDays"; exit 1 }
$script:RetDays.purge = $MaxStoreAgeDays   # 期限付きデータの削除日数の上限(29未満にすると、更新対象・優先・警告の段階のうち上限以上のものは使えず削除される)
# 長期保存(Git)の状態ファイルに入れてはならない項目名(API 由来の項目・ID・判定根拠)。許可リストの検査に加えて、入れ子の中も検査する(DISCOVER-187F-E)
$script:ForbiddenKeys = @("title", "description", "publishedAt", "itemCount", "thumbnails", "thumbnailUrl", "snippet", "statistics", "viewCount", "videoCount", "channelTitle", "tags", "nextPageToken", "contentDetails", "playlistId", "videoId", "channelId", "matchEvidence", "otherMatches", "classReason", "evidence", "rssRelation", "sampleVideoIds")
# 長期保存(Git)の巡回状態に入れてよい項目(許可リスト)。これ以外の項目・YouTube の ID に見える文字列があれば保存しない
$script:CrawlAllowed = @("schemaVersion", "nextIndex", "lap", "lapStartedAt", "waitUntil", "nextStartDateJst", "lastLapCompletedAt", "completedLaps", "gameDefsHash", "classifierVersion", "channelCount", "registryHash", "doneStreamers", "retryStreamers", "retryCounts", "skippedChannels", "permanentFailures", "lastLapSkippedChannels", "lastRun")
$script:EntryAllowed = @("streamer", "errorType", "lap", "at")
$script:LastRunAllowed = @("at", "startIndex", "endIndex", "apiUnits", "maxApiUnits", "stopReason", "channelsCompleted", "channelsFailed", "playlistsFetched", "newCandidates", "newUnknownGames", "runId")
$script:IdLikeRx = '(?<![A-Za-z0-9_-])(UC|UU|PL|OL|LL|FL|RD)[A-Za-z0-9_-]{16,}'
function Get-MetaState($f) {
  # fresh / refresh / priority / warn / expired / invalid
  $s = Get-Stamp $f
  if (-not $s) { return "invalid" }
  $dt = [DateTimeOffset]::MinValue
  if (-not [DateTimeOffset]::TryParse($s, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::AssumeUniversal, [ref]$dt)) { return "invalid" }
  $age = ($nowDto - $dt).TotalDays
  if ($age -lt -1) { return "invalid" }
  if ($age -ge $script:RetDays.purge) { return "expired" }
  if ($age -ge $script:RetDays.warn) { return "warn" }
  if ($age -ge $script:RetDays.priority) { return "priority" }
  if ($age -ge $script:RetDays.refresh) { return "refresh" }
  return "fresh"
}
function Test-MetaUsable($f) { return (@("fresh", "refresh", "priority", "warn") -contains (Get-MetaState $f)) }
function Add-ForbiddenFindings($o, [string]$path, $list) {
  # 禁止の項目名・YouTube の ID に見える文字列を、入れ子の中まで探す
  if ($null -eq $o) { return }
  if ($o -is [string]) { if ([regex]::IsMatch($o, $script:IdLikeRx)) { $list.Add($path + " (ID に見える文字列)") }; return }
  if ($o -is [ValueType]) { return }
  if ($o -is [System.Collections.IDictionary]) {
    foreach ($k in @($o.Keys)) {
      if ($script:ForbiddenKeys -contains [string]$k) { $list.Add($path + "/" + [string]$k) }
      if ([regex]::IsMatch([string]$k, $script:IdLikeRx)) { $list.Add($path + "/(ID に見えるキー)") }
      Add-ForbiddenFindings $o[$k] ($path + "/" + [string]$k) $list
    }
  } elseif ($o -is [System.Collections.IEnumerable]) {
    foreach ($i in $o) { Add-ForbiddenFindings $i $path $list }
  }
}
function Test-DurableAllowlist($doc) {
  # 長期保存(Git)する巡回状態の検査: 許可された項目だけ・名前は登録情報にあるものだけ・ID や API 由来の項目が無いこと
  $p = New-Object System.Collections.Generic.List[string]
  foreach ($k in @($doc.Keys)) { if ($script:CrawlAllowed -notcontains [string]$k) { $p.Add("許可されていない項目: " + [string]$k) } }
  foreach ($grp in @("skippedChannels", "permanentFailures", "lastLapSkippedChannels")) {
    if (-not $doc.Contains($grp)) { continue }
    foreach ($e in @($doc[$grp])) {
      if ($null -eq $e) { continue }
      foreach ($k in @($e.Keys)) { if ($script:EntryAllowed -notcontains [string]$k) { $p.Add("$grp に許可されていない項目: " + [string]$k) } }
      if (-not $nameIdx.ContainsKey((Get-Str $e.streamer))) { $p.Add("$grp の streamer が登録情報にありません") }
    }
  }
  if ($doc.Contains("lastRun") -and $null -ne $doc.lastRun) { foreach ($k in @($doc.lastRun.Keys)) { if ($script:LastRunAllowed -notcontains [string]$k) { $p.Add("lastRun に許可されていない項目: " + [string]$k) } } }
  $names = New-Object System.Collections.Generic.List[string]
  foreach ($n in @($doc.doneStreamers)) { $names.Add([string]$n) }
  foreach ($n in @($doc.retryStreamers)) { $names.Add([string]$n) }
  foreach ($n in @($doc.retryCounts.Keys)) { $names.Add([string]$n) }
  foreach ($n in $names) { if (-not $nameIdx.ContainsKey($n)) { $p.Add("登録情報にない名前があります") ; break } }
  $f = New-Object System.Collections.Generic.List[string]
  Add-ForbiddenFindings $doc "" $f
  foreach ($x in $f) { $p.Add("禁止された項目・ID: " + $x) }
  return $p
}

function ConvertTo-Hash($o) {
  if ($null -eq $o) { return $null }
  if ($o -is [datetime]) { return (Get-Stamp $o) }
  if ($o -is [string] -or $o -is [ValueType]) { return $o }
  if ($o -is [System.Collections.IDictionary]) {
    $h = [ordered]@{}; foreach ($k in $o.Keys) { $h[[string]$k] = ConvertTo-Hash $o[$k] }; return $h
  }
  if ($o -is [System.Collections.IEnumerable]) { return , @(foreach ($x in $o) { ConvertTo-Hash $x }) }
  $h = [ordered]@{}
  foreach ($p in $o.PSObject.Properties) { $h[$p.Name] = ConvertTo-Hash $p.Value }
  return $h
}
function Read-JsonFile([string]$path) {
  $text = [IO.File]::ReadAllText($path, $utf8).TrimStart([char]0xFEFF)
  return ($text | ConvertFrom-Json)
}
# 待機は日本時間(UTC+9)の日付で判定する
function Get-JstDate([DateTimeOffset]$d) { return $d.ToOffset([TimeSpan]::FromHours(9)).ToString("yyyy-MM-dd", [Globalization.CultureInfo]::InvariantCulture) }
function Test-JstDateText([string]$s) {
  $dt = [datetime]::MinValue
  return [datetime]::TryParseExact($s, "yyyy-MM-dd", [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::None, [ref]$dt)
}
function Add-JstDays([string]$s, [int]$days) { return [datetime]::ParseExact($s, "yyyy-MM-dd", [Globalization.CultureInfo]::InvariantCulture).AddDays($days).ToString("yyyy-MM-dd", [Globalization.CultureInfo]::InvariantCulture) }
function ConvertTo-FlatArray($x) {
  # Windows PowerShell 5.1 は JSON の配列を1つのオブジェクトとして返すため、@() だけでは件数が1になる
  $list = New-Object System.Collections.Generic.List[object]
  foreach ($i in @($x)) { if ($i -is [System.Array]) { foreach ($j in $i) { $list.Add($j) } } elseif ($null -ne $i) { $list.Add($i) } }
  return , $list.ToArray()
}
function ConvertTo-JsonText($obj) {
  return ((ConvertTo-Json -InputObject $obj -Depth 12) -replace "`r`n", "`n") + "`n"
}
function Get-Str($v) { if ($null -eq $v) { return "" } return [string]$v }
function Get-Int($v) { $n = 0; if ($null -ne $v -and [int]::TryParse([string]$v, [ref]$n)) { return $n } return 0 }

# ---- 実行結果(レポート)----
$script:Rep = [PSCustomObject][ordered]@{
  generatedAt = $nowStr; mode = $(if ($Save) { "save" } else { "dry-run" }); status = "running"
  startIndex = $null; endIndex = $null; totalChannels = 0; targetChannels = 0
  channelsCompleted = 0; channelsFailed = 0; channelsRetriedOk = 0; channelsDeferredRetry = 0; channelsSkipped = 0; channelsPermanentFailure = 0; channelsNotReached = 0
  playlistsFetched = 0; pagesUsed = 0; apiUnits = 0; maxApiUnits = $MaxApiUnits; stopReason = ""
  newPlaylists = 0; newCandidates = 0; newByConfidence = [ordered]@{ HIGH = 0; MEDIUM = 0; LOW = 0 }; newUnknownGames = 0; newUnknownPriority = 0; newUnknownHold = 0; newIgnored = 0; newRejected = 0; unknownReclassified = 0
  registeredSeen = 0; rejectedSeen = 0; knownSeen = 0; duplicateSeen = 0; renamed = 0; reevaluated = 0; markedRegistered = 0; promotedFromUnknown = 0
  lapNumber = $null; lapCompleted = $false; waiting = $false; waitUntil = $null; saved = $false; saveResult = "not-requested"
  candidatesTotal = 0; unknownGamesTotal = 0; ledgerTotal = 0
  storeLoaded = 0; storePurged = 0; storeWritten = 0; storeMissing = $false; durableGuard = "not-run"
  skippedChannels = @(); permanentFailures = @(); warnings = @(); errors = @()
}
function Write-Report([string]$status, [int]$exitCode) {
  $script:Rep.status = $status
  $script:Rep.warnings = [object[]]@($script:Warnings)
  $script:Rep.errors = [object[]]@($script:Errors)
  if ($ReportFile) {
    $d = Split-Path -Parent $ReportFile
    if ($d -and -not (Test-Path -LiteralPath $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
    [IO.File]::WriteAllText($ReportFile, (ConvertTo-JsonText $script:Rep), $utf8)
  }
  if ($SummaryFile) {
    $r = $script:Rep
    $lines = @(
      "### 再生リスト発見の結果",
      "- 実行モード: $(if ($r.mode -eq 'save') { '本番(検証を通ったら保存)' } else { '**試験運転**(保存しない)' }) / 結果: **$($r.status)**",
      "- 巡回: 開始位置 $($r.startIndex) → 終了位置 $($r.endIndex)(対象 $($r.totalChannels) チャンネル・今回の取得対象 $($r.targetChannels))",
      "- チャンネル: 完了 $($r.channelsCompleted) / 失敗 $($r.channelsFailed)(再試行で成功 $($r.channelsRetriedOk)・次回再試行 $($r.channelsDeferredRetry)・スキップ $($r.channelsSkipped)・恒久失敗 $($r.channelsPermanentFailure)) / 未到達 $($r.channelsNotReached)",
      "- 取得: 再生リスト $($r.playlistsFetched) 件・API $($r.apiUnits) / 上限 $($r.maxApiUnits) unit(ページ $($r.pagesUsed))" + $(if ($r.stopReason) { "・停止理由 $($r.stopReason)" } else { "" }),
      "- 新規: 再生リスト $($r.newPlaylists) 件 → 候補 $($r.newCandidates)(HIGH $($r.newByConfidence.HIGH) / MEDIUM $($r.newByConfidence.MEDIUM) / LOW $($r.newByConfidence.LOW))・未登録ゲーム候補 $($r.newUnknownGames)(優先確認A $($r.newUnknownPriority) / 保留B $($r.newUnknownHold))・対象外 $($r.newIgnored)・除外済み $($r.newRejected)",
      "- 既知: 登録済み $($r.registeredSeen) / 除外済み $($r.rejectedSeen) / 既知 $($r.knownSeen) / 重複 $($r.duplicateSeen) / 名前変更 $($r.renamed) / 再判定 $($r.reevaluated)",
      "- 一巡: $(if ($r.lapCompleted) { '**完了**(' + $IntervalDays + '日間待機。日本時間 ' + $r.waitUntil + ' から再開)' } elseif ($r.waiting) { '待機中(' + $r.waitUntil + ' まで)' } else { '途中(第' + $r.lapNumber + '周)' })",
      "- 状態の保存: $($r.saveResult) / 合計: 候補 $($r.candidatesTotal)・未登録ゲーム $($r.unknownGamesTotal)・台帳 $($r.ledgerTotal)",
      "- 期限付きデータ(Git に置かない): 読込 $($r.storeLoaded)・期限切れで削除 $($r.storePurged)・保存 $($r.storeWritten)・保存先なし $($r.storeMissing)"
    )
    foreach ($w in $script:Warnings) { $lines += "- 警告: $w" }
    foreach ($e in $script:Errors) { $lines += "- **エラー**: $e" }
    $d = Split-Path -Parent $SummaryFile
    if ($d -and -not (Test-Path -LiteralPath $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
    [IO.File]::WriteAllText($SummaryFile, (($lines -join "`n") + "`n"), $utf8)
  }
}

# ---- 入力の検証・読み込み ----
if ($MaxApiUnits -le 0) { Stop-Safe "-MaxApiUnits は1以上を指定してください(0=上限なしは使えません): $MaxApiUnits" }
if ($TrialIndexes -and ($Save -or $InitState)) { Stop-Safe "-TrialIndexes は -Save / -InitState と同時に指定できません" }
if ($InitState -and ($Save -or $PreviewDir)) { Stop-Safe "-InitState は -Save / -PreviewDir と同時に指定できません" }
if ($Save -and $PreviewDir) { Stop-Safe "-Save と -PreviewDir は同時に指定できません" }
if ($MaxRetries -lt 0 -or $IntervalDays -lt 0) { Stop-Safe "-MaxRetries / -IntervalDays は0以上を指定してください" }
if ([IO.Path]::IsPathRooted($ChannelIdsFile)) { $idsPath = $ChannelIdsFile } else { $idsPath = Join-Path $scriptDir $ChannelIdsFile }
if (-not (Test-Path -LiteralPath $idsPath)) { Stop-Safe "チャンネルID一覧が見つかりません: $idsPath" }
try { $channels = ConvertTo-FlatArray (Read-JsonFile $idsPath) } catch { Stop-Safe "チャンネルID一覧が読めません: $($_.Exception.Message)" }
$total = $channels.Count
if ($total -eq 0) { Stop-Safe "チャンネルID一覧が空です" }
$seenCh = @{}
for ($i = 0; $i -lt $total; $i++) {
  $cid = Get-Str $channels[$i].channelId
  if ($cid -notmatch '^UC[A-Za-z0-9_-]{22}$') { Stop-Safe "チャンネルID一覧の $i 番目のchannelIdが不正です" }
  if ($seenCh.ContainsKey($cid)) { Stop-Safe "チャンネルID一覧に重複があります: $cid" }
  $seenCh[$cid] = $i
}
$script:Rep.totalChannels = $total
# 登録情報の streamer 名(巡回状態はこの名前で持つ。重複・空は安全停止)と、登録順・構成のハッシュ
$nameIdx = @{}
for ($i = 0; $i -lt $total; $i++) {
  $nm = Get-Str $channels[$i].streamer
  if (-not $nm) { Stop-Safe "チャンネルID一覧の $i 番目の streamer が空です" }
  if ($nameIdx.ContainsKey($nm)) { Stop-Safe "チャンネルID一覧の streamer 名が重複しています(巡回状態は名前で管理します): $nm" }
  $nameIdx[$nm] = $i
}
$sha0 = [Security.Cryptography.SHA256]::Create()
$registryHash = ([BitConverter]::ToString($sha0.ComputeHash((New-Object System.Text.UTF8Encoding($false)).GetBytes(((0..($total - 1) | ForEach-Object { Get-Str $channels[$_].streamer }) -join "`n")))) -replace '-', '').Substring(0, 16).ToLower()

$corePath = Join-Path $scriptDir "data-core.js"
$playlistsPath = Join-Path $scriptDir "data-playlists.js"
foreach ($p in @($corePath, $playlistsPath)) { if (-not (Test-Path -LiteralPath $p)) { Stop-Safe "必要なファイルがありません: $p" } }
$coreText = [IO.File]::ReadAllText($corePath, $utf8)
$sha = [Security.Cryptography.SHA256]::Create()
$gameDefsHash = ([BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($coreText.Replace("`r`n", "`n")))) -replace '-', '').Substring(0, 16).ToLower()
$registered = New-Object System.Collections.Generic.HashSet[string]
foreach ($m in [regex]::Matches([IO.File]::ReadAllText($playlistsPath, $utf8), 'playlistId:\s*"([^"]+)"')) { [void]$registered.Add($m.Groups[1].Value) }

$crawlPath = Join-Path $StateDir "playlist-crawl-state.json"   # 長期保存(Git)するのはこの1ファイルだけ(DISCOVER-187F-E)

# ---- 期限付きの保存先(API 由来の情報・ID・判定根拠。Git の状態とは別のフォルダ)----
$stFull = [IO.Path]::GetFullPath($StateDir).TrimEnd([char]92, [char]47)
if (-not $CacheDir) { $CacheDir = $stFull + "-cache" }
$cacheFull = [IO.Path]::GetFullPath($CacheDir).TrimEnd([char]92, [char]47)
$sep = [IO.Path]::DirectorySeparatorChar
if ($cacheFull -eq $stFull -or $cacheFull.StartsWith($stFull + $sep, [StringComparison]::OrdinalIgnoreCase) -or $stFull.StartsWith($cacheFull + $sep, [StringComparison]::OrdinalIgnoreCase)) { Stop-Safe "-CacheDir と -StateDir は別のフォルダにしてください(期限付きのAPIデータを長期保存の状態と混ぜない): $CacheDir" }
$storePath = Join-Path $CacheDir "playlist-discovery-store.json"
$viewPath = Join-Path $CacheDir "playlist-candidates-view.json"
function Write-CacheJson([string]$path, [string]$text) {
  # 一時ファイルに書いて読み戻して検証してから置き換える(失敗しても既存は変わらない)
  $dir = Split-Path -Parent $path
  if ($dir -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  $tmp = $path + ".tmp"
  try { [IO.File]::WriteAllText($tmp, $text, $utf8); $null = Read-JsonFile $tmp; Move-Item -LiteralPath $tmp -Destination $path -Force }
  catch { if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }; Stop-Safe ("期限付きデータを保存できません(長期保存の状態は変更していません): " + $_.Exception.Message) }
}
# 読み込みと期限切れの削除(キャッシュが無い・壊れていても止めない。使える情報が無いだけ。取得日時 f が使えない・29日以上・未来のものは使わず削除する)
$storeEntries = [ordered]@{}
$chanFetch = [ordered]@{}   # チャンネル(streamer 名)ごとの、再生リストを取得し終えた日時(f)。再生リストの確認が済んだ根拠(期限つき)
$storePurged = 0
$storeMissing = -not (Test-Path -LiteralPath $storePath)
if (-not $storeMissing) {
  try {
    $sraw = ConvertTo-Hash (Read-JsonFile $storePath)
    if ($null -eq $sraw -or $sraw.kind -ne "playlist-discovery-store" -or $null -eq $sraw.entries) { throw "形式が不正です" }
    foreach ($k in @($sraw.entries.Keys)) {
      $m = $sraw.entries[$k]
      if ($m -is [System.Collections.IDictionary] -and (Test-MetaUsable $m.f)) { $storeEntries[[string]$k] = $m } else { $storePurged++ }
    }
    if ($sraw.channelFetch -is [System.Collections.IDictionary]) {
      foreach ($k in @($sraw.channelFetch.Keys)) { if ($nameIdx.ContainsKey([string]$k) -and (Test-MetaUsable $sraw.channelFetch[$k])) { $chanFetch[[string]$k] = Get-Stamp $sraw.channelFetch[$k] } else { $storePurged++ } }
    }
  } catch { $script:Warnings.Add("期限付きデータ(playlist-discovery-store.json)を読めないため使いません: $($_.Exception.Message)"); $storeEntries = [ordered]@{}; $chanFetch = [ordered]@{}; $storePurged = -1 }
}
$script:Rep.storePurged = [Math]::Max(0, $storePurged)
$script:Rep.storeLoaded = $storeEntries.Count
$script:Rep.storeMissing = $storeMissing
function New-StoreDoc($entries, $chan) {
  return [ordered]@{ schemaVersion = 1; kind = "playlist-discovery-store"; note = "再生リストID・チャンネルID・タイトル・判定根拠などの API 由来の情報。取得日時 f から29日を超えて保存しない(21日で更新対象)。Git に置かない"; updatedAt = $nowStr; channelFetch = $chan; entries = $entries }
}
function Save-StoreOnly() {
  # 待機中などで取得しないとき、期限切れだけを削除して保存する(f は延ばさない。API 由来データを期限後に残さない)
  if ($Save -and ($storePurged -ne 0) -and (Test-Path -LiteralPath $storePath)) {
    Write-CacheJson $storePath (ConvertTo-JsonText (New-StoreDoc $storeEntries $chanFetch))
  }
}

# ---- 未登録ゲーム候補の分類(DISCOVER-187C-1)----
#   A=優先確認(具体的なゲーム実況の根拠がある) / B=保留(判断材料が不足・曖昧。削除しない) / C=対象外(ゲーム実況ではないことが明確)
#   動画本数は判定材料にしない(大量の動画を持つ「保留」を区別する補助だけ)。単独の語だけでゲーム実況を対象外にしないよう、語を3段階に分ける:
#     強い非ゲーム語(メン限・歌動画・雑談…)→ C / 企画・コラボ → C(ただし【完結】などの印があれば B)
#     大会・杯・イベント系 → B(登録済みの再生リストにも多いため対象外にしない) / 弱い語(配信・動画・歌…)→ B
#   A になるのは【完結】【進行中】【更新中】などのシリーズ印があるとき、または英語タイトルが2語以上のとき
$script:ClassifierVersion = 2
$script:ClsT1 = @("メン限", "メンバー限定", "メンバーシップ", "凸待ち", "歌動画", "歌枠", "歌ってみた", "おうた", "オリジナルソング", "original song", "cover$", "踊ってみた", "ラジオ", "雑談", "ざつだん", "酒雑", "お絵かき", "お絵描き", "ロケ", "ウォチパ", "同時視聴", "同時試聴", "試聴会", "視聴会", "(^| )watch ?party( |$)", "切り抜き", "きりぬき", "(^| )shorts?", "ショート", "short movie", "振り返り", "初配信", "記念配信", "(^| )vlog", "案件", "お披露目", "朗読", "ボイスドラマ", "漫画", "マンガ", "投稿動画", "限定公開", "公式系", "お受け", "ごはん", "お料理", "もぐもぐ", "勉強会", "学び", "練習", "(^| )bgm( |$)", "おはよう", "バンド", "(^| )asmr( |$)", "告知")
$script:ClsT2 = @("コラボ", "企画")
$script:ClsEvent = @("大会", "杯", "showdown", "powered by", "甲子園", "にじ甲", "イベント")
$script:ClsWeak = @("配信", "動画", "歌", "組", "展", "連合", "ユニット", "参加型")
$script:ClsGeneric = @("ゲーム実況", "単発ゲーム", "単発ゲー", "単発系", "ホラーゲーム", "ホラゲ", "ホラー", "詰め合わせ", "ライフシム", "初回", "まとめ", "チルゲー", "静かめゲーム", "ゲーム", "単発", "実況")
function Get-UnknownClass([string]$title) {
  $t = ($title.Normalize([Text.NormalizationForm]::FormKC).ToLowerInvariant() -replace '[^\p{L}\p{N}]+', ' ').Trim()
  $toks = @($t -split ' ' | Where-Object { $_ })
  $hit = @($script:ClsT1 | Where-Object { [regex]::IsMatch($t, $_) })
  if ([regex]::IsMatch($t, '(^| )3d ?(live|ライブ|動画|配信|企画)?( |$)')) { $hit += "3d" }
  if ($toks -contains "pr") { $hit += "pr" }
  if ($hit.Count -gt 0) { return [ordered]@{ cls = "C"; reason = "non-game:" + $hit[0] } }
  $mark = [regex]::IsMatch($title.Normalize([Text.NormalizationForm]::FormKC), '(【完結】|【進行中】|【不定期】|【達成】|完結|進行中|更新中)')
  $t2 = @($script:ClsT2 | Where-Object { $t.Contains($_) })
  if ($t2.Count -gt 0 -and -not $mark) { return [ordered]@{ cls = "C"; reason = "non-game:" + $t2[0] } }
  $ev = @($script:ClsEvent | Where-Object { $t.Contains($_) })
  if ($toks -contains "cup") { $ev += "cup" }
  if ($t2.Count -gt 0) { return [ordered]@{ cls = "B"; reason = "ambiguous:event-word+marker(" + $t2[0] + ")" } }
  if ($ev.Count -gt 0) { return [ordered]@{ cls = "B"; reason = "ambiguous:event-word(" + $ev[0] + ")" } }
  $weak = @($script:ClsWeak | Where-Object { $t.Contains($_) })
  if ($weak.Count -gt 0 -and -not $mark) { return [ordered]@{ cls = "B"; reason = "ambiguous:weak-word(" + $weak[0] + ")" } }
  $core = [regex]::Replace($t, ($script:ClsGeneric -join "|"), "")
  $core = ([regex]::Replace($core, '完結|進行中|更新中|不定期|達成', "") -replace '\s+', '')
  if ($core.Length -eq 0) { return [ordered]@{ cls = "B"; reason = "generic-compilation" } }
  if ($mark) { return [ordered]@{ cls = "A"; reason = "series-marker" } }
  $latin = @($toks | Where-Object { $_ -match '[a-z]' -and $_ -match '^[a-z0-9]+$' })
  if ($latin.Count -ge 2) { return [ordered]@{ cls = "A"; reason = "multiword-latin-title" } }
  return [ordered]@{ cls = "B"; reason = "plain-title" }
}

$validStatus = @("pending", "held", "registered", "rejected")
function Test-CrawlData($crawl) {
  $problems = New-Object System.Collections.Generic.List[string]
  if (@(1, 2) -notcontains (Get-Int $crawl.schemaVersion)) { $problems.Add("playlist-crawl-state.json の schemaVersion が不正です") }
  $ni = $crawl.nextIndex
  if (-not ($ni -is [int] -or $ni -is [long]) -or [int]$ni -lt 0 -or [int]$ni -gt $total) { $problems.Add("nextIndex が範囲外です: $ni") }
  if (-not ($crawl.lap -is [int] -or $crawl.lap -is [long]) -or [int]$crawl.lap -lt 1) { $problems.Add("lap が不正です") }
  if ($crawl.nextStartDateJst -and -not (Test-JstDateText ([string]$crawl.nextStartDateJst))) { $problems.Add("nextStartDateJst が不正な日付です: $($crawl.nextStartDateJst)") }
  return $problems
}
function Test-StoreLists($ledgerList, $candList, $unkList) {
  $problems = New-Object System.Collections.Generic.List[string]
  $ids = @{}
  foreach ($e in $ledgerList) {
    $id = Get-Str $e.playlistId
    if (-not $id) { $problems.Add("台帳に playlistId の無い項目があります"); continue }
    if ($ids.ContainsKey($id)) { $problems.Add("台帳に重複があります (再生リストIDはログに出しません)") }
    $ids[$id] = $true
    if (@("candidate", "unknown", "ignored", "rejected") -notcontains (Get-Str $e.status)) { $problems.Add("台帳の status が不正です (再生リストIDはログに出しません)") }
  }
  $cids = @{}
  foreach ($c in $candList) {
    $id = Get-Str $c.playlistId
    if (-not $id) { $problems.Add("候補に playlistId の無い項目があります"); continue }
    if ($cids.ContainsKey($id)) { $problems.Add("候補に重複があります (再生リストIDはログに出しません)") }
    $cids[$id] = "c"
    if ($validStatus -notcontains (Get-Str $c.status)) { $problems.Add("候補の status が不正です (再生リストIDはログに出しません)") }
    if (-not (Get-Str $c.game)) { $problems.Add("候補に game がありません (再生リストIDはログに出しません)") }
  }
  foreach ($u in $unkList) {
    $id = Get-Str $u.playlistId
    if (-not $id) { $problems.Add("未登録ゲーム候補に playlistId の無い項目があります"); continue }
    if ($cids.ContainsKey($id)) { $problems.Add("候補と未登録ゲーム候補で重複しています (再生リストIDはログに出しません)") }
    $cids[$id] = "u"
    if ($validStatus -notcontains (Get-Str $u.status)) { $problems.Add("未登録ゲーム候補の status が不正です (再生リストIDはログに出しません)") }
  }
  return $problems
}

# 巡回状態の読み込み(長期保存は playlist-crawl-state.json だけ。無ければ初回。壊れている場合は安全停止)
$existCount = $(if (Test-Path -LiteralPath $crawlPath) { 1 } else { 0 })
foreach ($lp in @("playlist-ledger.json", "discovered-playlist-candidates.json")) { if (Test-Path -LiteralPath (Join-Path $StateDir $lp)) { $script:Warnings.Add("旧形式の状態ファイル($lp)は読みません(ID・API 由来の情報は期限付きの保存先で管理します。このファイルは変更しません)") } }
if ($existCount -eq 1) {
  try { $crawl = ConvertTo-Hash (Read-JsonFile $crawlPath) } catch { Stop-Safe "状態ファイルのJSONが読めません: $($_.Exception.Message)" }
  if ($null -eq $crawl) { Stop-Safe "状態ファイルの中身が空です" }
  foreach ($k in @($crawl.Keys)) { if (($script:CrawlAllowed -notcontains [string]$k) -and [string]$k -ne "retryChannelIds") { $script:Warnings.Add("巡回状態に想定外の項目があります(保存では取り除きます): $k") } }
  $pr0 = Test-CrawlData $crawl
  if ($pr0.Count -gt 0) { Stop-Safe ("状態ファイルの検証に失敗しました: " + (($pr0 | Select-Object -First 5) -join " / ")) }
  foreach ($k in @("skippedChannels", "permanentFailures")) { if ($null -eq $crawl[$k]) { $crawl[$k] = @() } }
  if ($null -eq $crawl.retryCounts) { $crawl.retryCounts = [ordered]@{} }
} else {
  $crawl = [ordered]@{
    schemaVersion = $script:SchemaVersion; nextIndex = 0; lap = 1; lapStartedAt = $null; waitUntil = $null; nextStartDateJst = $null; lastLapCompletedAt = $null; completedLaps = 0
    gameDefsHash = $gameDefsHash; classifierVersion = $script:ClassifierVersion; channelCount = $total; registryHash = $registryHash
    doneStreamers = @(); retryStreamers = @(); retryCounts = [ordered]@{}; skippedChannels = @(); permanentFailures = @(); lastRun = $null
  }
}
if ((Get-Int $crawl.channelCount) -ne $total -and $existCount -eq 1) { $script:Warnings.Add("チャンネル数が前回と違います($($crawl.channelCount) → $total)。巡回済みの名前を基準に続けます") }
if ($existCount -eq 1 -and $crawl.registryHash -and [string]$crawl.registryHash -ne $registryHash) { $script:Warnings.Add("チャンネルの登録順・構成が前回と違います。巡回済みのチャンネル名を基準に、残りを続けます(漏れ・重複なし)") }
$crawl.channelCount = $total
$crawl.registryHash = $registryHash
foreach ($k in @("lapStartedAt", "waitUntil", "lastLapCompletedAt")) { $crawl[$k] = Get-Stamp $crawl[$k] }
# 既存の状態(waitUntil だけを持つ72時間方式)との互換: 完了日(日本時間)から nextStartDateJst を導く
if (-not $crawl.nextStartDateJst -and $crawl.waitUntil) {
  try {
    $basis = if ($crawl.lastLapCompletedAt) { [DateTimeOffset]::Parse($crawl.lastLapCompletedAt, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::AssumeUniversal) } else { [DateTimeOffset]::Parse($crawl.waitUntil, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::AssumeUniversal).AddDays(-$IntervalDays) }
    $crawl.nextStartDateJst = Add-JstDays (Get-JstDate $basis) ($IntervalDays + 1)
  } catch { Stop-Safe "待機の日時を解釈できません(waitUntil / lastLapCompletedAt): $($_.Exception.Message)" }
}
$crawl.schemaVersion = $script:SchemaVersion

# 巡回状態の名前(registry の streamer 名)を、内部で使う channelId に読み替える。旧形式(channelId で保存)も読める。登録情報から消えたものは捨てる
$cidToName = @{}; for ($i = 0; $i -lt $total; $i++) { $cidToName[(Get-Str $channels[$i].channelId)] = (Get-Str $channels[$i].streamer) }
function Resolve-ChannelRef([string]$ref) {
  if ($seenCh.ContainsKey($ref)) { return $ref }
  if ($nameIdx.ContainsKey($ref)) { return (Get-Str $channels[$nameIdx[$ref]].channelId) }
  return $null
}
$retryIds = New-Object System.Collections.Generic.List[string]
$retryCounts = [ordered]@{}
foreach ($x in @(@($crawl.retryStreamers) + @($crawl.retryChannelIds))) {
  if ($null -eq $x) { continue }
  $c = Resolve-ChannelRef ([string]$x)
  if ($c -and -not $retryIds.Contains($c)) { $retryIds.Add($c) } elseif (-not $c) { $script:Warnings.Add("再試行リストに登録情報にないチャンネルがありました(捨てます)") }
}
foreach ($k in @($crawl.retryCounts.Keys)) {
  $c = Resolve-ChannelRef ([string]$k)
  if ($c -and (Get-Int $crawl.retryCounts[$k]) -ge 1) { $retryCounts[$c] = Get-Int $crawl.retryCounts[$k] }
}
function ConvertTo-NameEntries($list) {
  # スキップ・恒久失敗の記録は streamer 名で持つ(旧形式の channelId は名前に読み替えて捨てる)
  $out = New-Object System.Collections.Generic.List[object]
  foreach ($e in $list) {   # List でも配列でも(@() で包むと PowerShell 5.1 は型エラーになることがある)
    if ($null -eq $e) { continue }
    $nm = Get-Str $e.streamer
    if (-not $nm -and $e.channelId) { $nm = Get-Str $cidToName[(Get-Str $e.channelId)] }
    if (-not $nameIdx.ContainsKey($nm)) { continue }
    $out.Add([ordered]@{ streamer = $nm; errorType = Get-Str $e.errorType; lap = (Get-Int $e.lap); at = (Get-Stamp $e.at) })
  }
  return $out.ToArray()
}
$crawl.skippedChannels = [object[]]@(ConvertTo-NameEntries $crawl.skippedChannels)
$crawl.permanentFailures = [object[]]@(ConvertTo-NameEntries $crawl.permanentFailures)
if ($null -ne $crawl.lastLapSkippedChannels) { $crawl.lastLapSkippedChannels = [object[]]@(ConvertTo-NameEntries $crawl.lastLapSkippedChannels) }
# 巡回済みの名前(登録順が変わっても、漏れ・重複なく続けるための基準)。旧形式(nextIndex だけ)は先頭から nextIndex 件を巡回済みとみなす
$doneSet = New-Object System.Collections.Generic.HashSet[string]
if ($null -ne $crawl.doneStreamers) { foreach ($n in @($crawl.doneStreamers)) { if ($nameIdx.ContainsKey([string]$n)) { [void]$doneSet.Add([string]$n) } } }
else { $lim = [Math]::Min([int]$crawl.nextIndex, $total); for ($i = 0; $i -lt $lim; $i++) { [void]$doneSet.Add((Get-Str $channels[$i].streamer)) } }

# 期限付きの保存先から、台帳・候補・未登録ゲーム候補を戻す(使えるもの=取得日時 f から29日未満だけ。f は延ばさない)
$ledgerList = New-Object System.Collections.Generic.List[object]
$candList = New-Object System.Collections.Generic.List[object]
$unkList = New-Object System.Collections.Generic.List[object]
$fAt = @{}
foreach ($k in @($storeEntries.Keys)) {
  $e = $storeEntries[$k]
  $fAt[$k] = Get-Stamp $e.f
  if ($e.ledger -is [System.Collections.IDictionary]) { $ledgerList.Add($e.ledger) }
  if ($e.candidate -is [System.Collections.IDictionary]) { $candList.Add($e.candidate) }
  if ($e.unknown -is [System.Collections.IDictionary]) { $unkList.Add($e.unknown) }
}
$spr = Test-StoreLists $ledgerList $candList $unkList
$mism = 0; foreach ($lst in @($ledgerList, $candList, $unkList)) { foreach ($x in $lst) { if ($null -ne $x -and -not $fAt.ContainsKey((Get-Str $x.playlistId))) { $mism++ } } }
if ($spr.Count -gt 0 -or $mism -gt 0) {
  $script:Warnings.Add("期限付きデータの内容が不正なため使いません(次の取得で作り直します): " + (($spr | Select-Object -First 3) -join " / "))
  $ledgerList = New-Object System.Collections.Generic.List[object]; $candList = New-Object System.Collections.Generic.List[object]; $unkList = New-Object System.Collections.Generic.List[object]; $fAt = @{}; $storeEntries = [ordered]@{}; $storePurged = -1
}

# 元の状態(保存前の不変条件チェック用)
$oldStatus = @{}
foreach ($c in $candList) { $oldStatus[(Get-Str $c.playlistId)] = Get-Str $c.status }
foreach ($u in $unkList) { $oldStatus[(Get-Str $u.playlistId)] = Get-Str $u.status }

$script:Rep.lapNumber = [int]$crawl.lap

# ---- 長期保存(Git)する巡回状態の文書。許可リストの項目だけを、登録情報の名前で持つ(ID・API 由来の項目は含めない)----
function New-CrawlDoc($retry, $counts, $skip, $permList, $done) {
  $rn = New-Object System.Collections.Generic.List[string]
  foreach ($cid in $retry) { $rn.Add((Get-Str $channels[$seenCh[[string]$cid]].streamer)) }
  $rc = [ordered]@{}
  foreach ($k in @($counts.Keys)) { $rc[(Get-Str $channels[$seenCh[[string]$k]].streamer)] = (Get-Int $counts[$k]) }
  $dn = New-Object System.Collections.Generic.List[string]
  for ($i = 0; $i -lt $total; $i++) { $nm = Get-Str $channels[$i].streamer; if ($done.Contains($nm)) { $dn.Add($nm) } }
  $doc = [ordered]@{
    schemaVersion = $script:SchemaVersion; nextIndex = $crawl.nextIndex; lap = $crawl.lap; lapStartedAt = $crawl.lapStartedAt; waitUntil = $crawl.waitUntil; nextStartDateJst = $crawl.nextStartDateJst
    lastLapCompletedAt = $crawl.lastLapCompletedAt; completedLaps = $crawl.completedLaps; gameDefsHash = $crawl.gameDefsHash; classifierVersion = $crawl.classifierVersion
    channelCount = $total; registryHash = $registryHash; doneStreamers = [object[]]$dn.ToArray(); retryStreamers = [object[]]$rn.ToArray(); retryCounts = $rc
    skippedChannels = [object[]]@(ConvertTo-NameEntries $skip); permanentFailures = [object[]]@(ConvertTo-NameEntries $permList)
  }
  if ($null -ne $crawl.lastLapSkippedChannels) { $doc.lastLapSkippedChannels = [object[]]@(ConvertTo-NameEntries $crawl.lastLapSkippedChannels) }
  $doc.lastRun = $crawl.lastRun
  return $doc
}
$trial = [bool]$TrialIndexes
if ($InitState) {
  if ($existCount -ne 0) { Stop-Safe "-InitState: 状態ファイルがすでにあります(上書きしません): $StateDir" }
  New-Item -ItemType Directory -Path $StateDir -Force | Out-Null
  $initDoc = New-CrawlDoc @() ([ordered]@{}) @() @() $doneSet
  $ib = @(Test-DurableAllowlist $initDoc)
  if ($ib.Count -gt 0) { Stop-Safe ("初期状態の検査に失敗しました: " + ($ib -join " / ")) }
  [IO.File]::WriteAllText($crawlPath, (ConvertTo-JsonText $initDoc), $utf8)
  $script:Rep.saveResult = "initialized"; $script:Rep.saved = $true; $script:Rep.durableGuard = "ok"
  Write-Output "初期状態を書き出しました: $StateDir"
  Write-Report "initialized" 0
  exit 0
}
# 待機: 一巡完了日(日本時間)の翌日から -IntervalDays 日間は待機し、その翌日の実行から再開する(日本時間の日付で比較)
if ($crawl.nextStartDateJst -and $retryIds.Count -eq 0 -and -not $trial) {
  $todayJst = Get-JstDate $nowDto
  if ([string]::CompareOrdinal($todayJst, [string]$crawl.nextStartDateJst) -lt 0) {
    $script:Rep.waiting = $true; $script:Rep.waitUntil = "$($crawl.nextStartDateJst) (JST)"; $script:Rep.endIndex = [int]$crawl.nextIndex
    $script:Rep.candidatesTotal = $candList.Count; $script:Rep.unknownGamesTotal = $unkList.Count; $script:Rep.ledgerTotal = $ledgerList.Count
    Save-StoreOnly
    $script:Rep.saveResult = "no-change (waiting)"
    Write-Output "一巡完了後の待機中です(日本時間 $($crawl.nextStartDateJst) から再開。今日は $todayJst)。APIは使いません。"
    Write-Report "waiting" 0
    exit 0
  }
}

# ---- 取得対象の組み立て(再試行チャンネル → 巡回位置から最後まで)----
$retryIdx = @(foreach ($cid in $retryIds) { $seenCh[$cid] })
$orderIdx = @(for ($i = 0; $i -lt $total; $i++) { if (-not $doneSet.Contains((Get-Str $channels[$i].streamer))) { $i } })   # 巡回済みの名前を除いたチャンネルを登録順に
$nextIndex = $(if ($orderIdx.Count -gt 0) { [int]$orderIdx[0] } else { $total })
$script:Rep.startIndex = $nextIndex
$allIdx = @($retryIdx + $orderIdx | Select-Object -Unique)
if ($trial) {
  $allIdx = @()
  foreach ($tok in ($TrialIndexes -split ',')) {
    $n = 0
    if (-not [int]::TryParse($tok.Trim(), [ref]$n) -or $n -lt 0 -or $n -ge $total) { Stop-Safe "-TrialIndexes の値が範囲外です: '$tok'" }
    if ($allIdx -notcontains $n) { $allIdx += $n }
  }
}
$script:Rep.targetChannels = $allIdx.Count
if (-not $trial -and $allIdx.Count -gt 0 -and -not $crawl.lapStartedAt) { $crawl.lapStartedAt = $nowStr }

$disc = @()
$apiUnits = 0
$stopReason = ""
$work = Join-Path ([IO.Path]::GetTempPath()) ("watch-pl-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $work | Out-Null
$psExe = (Get-Process -Id $PID).Path
$psArgs = @("-NoProfile")
if ($PSVersionTable.PSVersion.Major -lt 6 -or $IsWindows) { $psArgs += @("-ExecutionPolicy", "Bypass") }
function Invoke-Child([string]$script, [string[]]$a) {
  $oldEap = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  try { $out = & $psExe @psArgs -File (Join-Path $scriptDir $script) @a 2>&1 | Out-String } finally { $ErrorActionPreference = $oldEap }
  return [PSCustomObject]@{ Code = $LASTEXITCODE; Output = $out }
}

try {
  if ($allIdx.Count -gt 0) {
    if (-not $env:YOUTUBE_API_KEY) { Stop-Safe "環境変数 YOUTUBE_API_KEY が設定されていません" }
    $discOut = Join-Path $work "discovered.json"
    $da = @("-ChannelIdsFile", $idsPath, "-ChannelIndexes", ($allIdx -join ","), "-OutFile", $discOut, "-MaxApiUnits", [string]$MaxApiUnits, "-MaxConsecutiveFailures", [string]$MaxConsecutiveFailures)
    if ($ApiBaseUrl) { $da += @("-ApiBaseUrl", $ApiBaseUrl) }
    $res = Invoke-Child "discover-playlists.ps1" $da
    $text = $res.Output
    if ($env:YOUTUBE_API_KEY) { $text = $text.Replace($env:YOUTUBE_API_KEY, "***") }
    $mu = [regex]::Match($text, 'API_UNITS_USED=(\d+)')
    if ($res.Code -ne 0 -or -not $mu.Success -or -not (Test-Path -LiteralPath $discOut)) {
      $tail = ($text.Trim() -split "`n" | Select-Object -Last 4) -join " | "
      Stop-Safe ("discover-playlists.ps1 が正常に終了しませんでした(終了コード $($res.Code)): " + $tail)
    }
    $apiUnits = [int]$mu.Groups[1].Value
    $ms = [regex]::Match($text, 'DISCOVER_STOP=(\S*)'); if ($ms.Success) { $stopReason = $ms.Groups[1].Value }
    if ($DiscoverCopyPath) { Copy-Item -LiteralPath $discOut -Destination $DiscoverCopyPath -Force }
    $disc = ConvertTo-FlatArray (Read-JsonFile $discOut)
  }
  $script:Rep.apiUnits = $apiUnits; $script:Rep.stopReason = $stopReason
  if ($apiUnits -gt $MaxApiUnits) { Stop-Safe "API unit が上限を超えました($apiUnits > $MaxApiUnits)" }

  # ---- 結果の仕分け: 完了 / 失敗 / 未到達 ----
  $byIdx = @{}
  foreach ($d in $disc) { $byIdx[[int]$d.index] = $d }
  $pages = 0; foreach ($d in $disc) { $pages += (Get-Int $d.pages) }
  $script:Rep.pagesUsed = $pages
  $isGlobalStop = ($stopReason -in @("quota", "key", "consecutive-failures"))
  $completed = New-Object System.Collections.Generic.List[object]   # 成功したチャンネルの結果
  $skipped = New-Object System.Collections.Generic.List[object]; foreach ($x in @($crawl.skippedChannels)) { $skipped.Add($x) }
  $perm = New-Object System.Collections.Generic.List[object]; foreach ($x in @($crawl.permanentFailures)) { $perm.Add($x) }

  function Register-Failure($cid, [string]$errType, [string]$name) {
    # 失敗を1回数える。MaxRetries を超えたらその周回ではスキップ(後続を止めない)
    $n = (Get-Int $retryCounts[$cid]) + 1
    if ($n -gt $MaxRetries) {
      $retryCounts.Remove($cid); [void]$retryIds.Remove($cid)
      $skipped.Add([ordered]@{ streamer = $name; errorType = $errType; lap = [int]$crawl.lap; at = $nowStr })
      $script:Rep.channelsSkipped++
    } else {
      $retryCounts[$cid] = $n
      if (-not $retryIds.Contains($cid)) { $retryIds.Add($cid) }
      $script:Rep.channelsDeferredRetry++
    }
    $script:Rep.channelsFailed++
  }

  $doneNow = New-Object System.Collections.Generic.HashSet[string]
  foreach ($n in $doneSet) { [void]$doneNow.Add($n) }
  $p = 0
  if ($trial) {
    # 限定試験: 巡回位置・再試行は扱わず、成功したチャンネルだけを判定する(状態は保存しない)
    $cursor = $nextIndex
    foreach ($idx in $allIdx) {
      if (-not $byIdx.ContainsKey($idx)) { $script:Rep.channelsNotReached++; continue }
      if ($byIdx[$idx].status -eq "success") { $completed.Add($byIdx[$idx]); $script:Rep.channelsCompleted++ } else { $script:Rep.channelsFailed++ }
    }
    $script:Rep.endIndex = $cursor
  } else {
  # 再試行チャンネル(巡回位置より前に処理する)
  foreach ($cid in @($retryIds)) {
    $idx = $seenCh[$cid]; $name = Get-Str $channels[$idx].streamer
    if (-not $byIdx.ContainsKey($idx)) { $script:Rep.channelsNotReached++; continue }
    $r = $byIdx[$idx]
    if ($r.status -eq "success" -and (Get-Str $r.channelId) -eq $cid) {
      $retryCounts.Remove($cid); [void]$retryIds.Remove($cid); $completed.Add($r); $script:Rep.channelsCompleted++; $script:Rep.channelsRetriedOk++
    } elseif ($r.errorType -in @("API_BUDGET_EXCEEDED", "QUOTA_ERROR", "API_KEY_INVALID") -or $stopReason -eq "consecutive-failures") {
      $script:Rep.channelsNotReached++
    } elseif (@("CHANNEL_NOT_FOUND", "API_ERROR_channelNotFound") -contains [string]$r.errorType) {
      $retryCounts.Remove($cid); [void]$retryIds.Remove($cid)
      $perm.Add([ordered]@{ streamer = $name; errorType = "CHANNEL_NOT_FOUND"; lap = [int]$crawl.lap; at = $nowStr }); $script:Rep.channelsPermanentFailure++; $script:Rep.channelsFailed++
    } else { Register-Failure $cid ([string]$r.errorType) $name }
  }

  # 巡回の続き(巡回済みの名前を除いたチャンネルを登録順に。先頭から順に確定し、未確定のところで止める)
  while ($p -lt $orderIdx.Count) {
    $ix = $orderIdx[$p]
    $cid = Get-Str $channels[$ix].channelId; $name = Get-Str $channels[$ix].streamer
    if ($retryIds.Contains($cid) -and -not ($byIdx.ContainsKey($ix))) { [void]$doneNow.Add($name); $p++; continue }   # 再試行リストで管理中
    if (-not $byIdx.ContainsKey($ix)) { break }
    $r = $byIdx[$ix]
    if ($r.status -eq "success" -and (Get-Str $r.channelId) -eq $cid) { $completed.Add($r); $script:Rep.channelsCompleted++; [void]$doneNow.Add($name); $p++; continue }
    if ($r.errorType -in @("API_BUDGET_EXCEEDED", "QUOTA_ERROR", "API_KEY_INVALID")) { break }
    if ($isGlobalStop -and $stopReason -eq "consecutive-failures") { break }   # 全体障害の巻き込みを個別失敗として数えない
    if (@("CHANNEL_NOT_FOUND", "API_ERROR_channelNotFound") -contains [string]$r.errorType) {
      $perm.Add([ordered]@{ streamer = $name; errorType = "CHANNEL_NOT_FOUND"; lap = [int]$crawl.lap; at = $nowStr }); $script:Rep.channelsPermanentFailure++; $script:Rep.channelsFailed++
      [void]$doneNow.Add($name); $p++; continue
    }
    Register-Failure $cid ([string]$r.errorType) $name
    [void]$doneNow.Add($name); $p++
  }
  $script:Rep.channelsNotReached += [Math]::Max(0, $orderIdx.Count - $p)
  $cursor = $total; for ($i = 0; $i -lt $total; $i++) { if (-not $doneNow.Contains((Get-Str $channels[$i].streamer))) { $cursor = $i; break } }
  $script:Rep.endIndex = $cursor
  }

  if ($allIdx.Count -gt 0 -and $isGlobalStop -and $completed.Count -eq 0) {
    $script:Errors.Add("APIの全体障害($stopReason)で1チャンネルも完了できませんでした。状態は変更しません")
    Write-Report "global-failure" 3
    Write-Output "[全体障害] $stopReason。1チャンネルも完了できませんでした(状態は変更しません)。"
    exit 3
  }
  if ($isGlobalStop) { $script:Warnings.Add("APIの全体障害($stopReason)で巡回を途中で止めました。完了分だけ反映します") }
  if ($stopReason -eq "budget") { $script:Warnings.Add("API予算($MaxApiUnits unit)に達したため、途中で止めました。続きは次回です") }

  # ---- 再生リストの差分抽出 ----
  $ledger = @{}; foreach ($e in $ledgerList) { $ledger[(Get-Str $e.playlistId)] = $e }
  $candMap = @{}; foreach ($c in $candList) { $candMap[(Get-Str $c.playlistId)] = $c }
  $unkMap = @{}; foreach ($u in $unkList) { $unkMap[(Get-Str $u.playlistId)] = $u }
  $fetchedIds = @{}
  $toClassify = New-Object System.Collections.Generic.List[object]
  $classifyIds = @{}
  $newIds = @{}
  $hashChanged = ($existCount -eq 1 -and ((Get-Str $crawl.gameDefsHash) -ne $gameDefsHash -or (Get-Int $crawl.classifierVersion) -ne $script:ClassifierVersion))
  function Add-Classify($streamer, $channelId, $id, $title, $desc, $itemCount, $publishedAt) {
    if ($classifyIds.ContainsKey($id)) { return }
    $classifyIds[$id] = $true
    $toClassify.Add([ordered]@{ playlistId = $id; streamer = $streamer; channelId = $channelId; title = $title; description = $desc; itemCount = $itemCount; publishedAt = $publishedAt })
  }
  foreach ($r in $completed) {
    $rsn = Get-Str $r.streamer; if ($nameIdx.ContainsKey($rsn)) { $chanFetch[$rsn] = $nowStr }   # このチャンネルの再生リストを取得し終えた日時(確認済みの根拠。期限つき)
    foreach ($pl in @($r.playlists)) {
      $id = Get-Str $pl.playlistId
      if (-not $id) { continue }
      if ($fetchedIds.ContainsKey($id)) { $script:Rep.duplicateSeen++; continue }
      $fetchedIds[$id] = $true
      $script:Rep.playlistsFetched++
      $title = Get-Str $pl.title; $desc = Get-Str $pl.description; $ic = $pl.itemCount; $pub = Get-Stamp $pl.publishedAt
      $itemCount = if ($null -eq $ic) { $null } else { Get-Int $ic }
      if ($registered.Contains($id)) {
        $script:Rep.registeredSeen++
        foreach ($rec in @($candMap[$id], $unkMap[$id])) {
          if ($rec -and (Get-Str $rec.status) -ne "registered") {
            $rec.status = "registered"; $rec.registeredAt = $nowStr; $rec.registeredVia = "main-data"; $script:Rep.markedRegistered++
          }
        }
        if ($ledger.ContainsKey($id)) { $ledger.Remove($id) }
        continue
      }
      $fAt[$id] = $nowStr   # 取得し直したので取得日時を更新する(取得できなかった分の取得日時は変えない)
      $known = $ledger.ContainsKey($id) -or $candMap.ContainsKey($id) -or $unkMap.ContainsKey($id)
      if ($known) {
        $script:Rep.knownSeen++
        $le = $ledger[$id]
        $oldTitle = if ($le) { Get-Str $le.title } elseif ($candMap[$id]) { Get-Str $candMap[$id].title } else { Get-Str $unkMap[$id].title }
        $oldCount = if ($le) { $le.itemCount } else { $null }
        $renamedNow = ($title -ne $oldTitle)
        if ($renamedNow) { $script:Rep.renamed++ }
        foreach ($rec in @($le, $candMap[$id], $unkMap[$id])) {
          if ($rec) {
            $rec.title = $title; $rec.itemCount = $itemCount; $rec.lastCheckedAt = $nowStr
          }
        }
        if ($le) { $le.lastSeenAt = $nowStr; $le.streamer = Get-Str $r.streamer; $le.channelId = Get-Str $r.channelId }
        # 再判定: 名前が変わった / 空だったplaylistに動画が入った(除外済み・保留・登録済みは対象外)
        $reeval = $le -and (@("ignored", "unknown") -contains (Get-Str $le.status)) -and ($renamedNow -or ($oldCount -eq 0 -and $itemCount -gt 0))
        if ($reeval -and $unkMap.ContainsKey($id) -and (Get-Str $unkMap[$id].status) -ne "pending") { $reeval = $false }
        if ($reeval) { $script:Rep.reevaluated++; Add-Classify (Get-Str $r.streamer) (Get-Str $r.channelId) $id $title $desc $itemCount $pub }
        continue
      }
      $script:Rep.newPlaylists++; $newIds[$id] = $true
      Add-Classify (Get-Str $r.streamer) (Get-Str $r.channelId) $id $title $desc $itemCount $pub
      $ledger[$id] = [ordered]@{ playlistId = $id; streamer = Get-Str $r.streamer; channelId = Get-Str $r.channelId; title = $title; itemCount = $itemCount; publishedAt = $pub; firstSeenAt = $nowStr; lastSeenAt = $nowStr; status = "ignored"; reason = "pending-classification" }
    }
  }
  # ゲーム定義(data-core.js)が変わった: 台帳の ignored / unknown(pendingのみ)を全件再判定する(API不要)
  if ($hashChanged) {
    foreach ($id in @($ledger.Keys)) {
      $le = $ledger[$id]
      if (@("ignored", "unknown") -notcontains (Get-Str $le.status)) { continue }
      if ($unkMap.ContainsKey($id) -and (Get-Str $unkMap[$id].status) -ne "pending") { continue }
      if ($classifyIds.ContainsKey($id)) { continue }
      $script:Rep.reevaluated++
      Add-Classify (Get-Str $le.streamer) (Get-Str $le.channelId) $id (Get-Str $le.title) "" $le.itemCount (Get-Str $le.publishedAt)
    }
  }

  # ---- 判定(既存の除外 → 照合を再利用)----
  $newCands = New-Object System.Collections.Generic.List[object]
  $newUnk = New-Object System.Collections.Generic.List[object]
  if ($toClassify.Count -gt 0) {
    $groups = [ordered]@{}
    foreach ($it in $toClassify) {
      $k = $it.streamer + "|" + $it.channelId
      if (-not $groups.Contains($k)) { $groups[$k] = [ordered]@{ streamer = $it.streamer; group = ""; channelId = $it.channelId; playlists = New-Object System.Collections.Generic.List[object]; status = "success"; errorType = ""; errorDetail = "" } }
      $groups[$k].playlists.Add([ordered]@{ playlistId = $it.playlistId; title = $it.title; description = $it.description; itemCount = $it.itemCount; publishedAt = $it.publishedAt })
    }
    $inJson = Join-Path $work "classify-in.json"; $filtJson = Join-Path $work "classify-filtered.json"; $pairJson = Join-Path $work "pairs.json"; $matchJson = Join-Path $work "matched.json"
    $inArr = @(foreach ($g in $groups.Values) { [ordered]@{ streamer = $g.streamer; group = ""; channelId = $g.channelId; playlists = [object[]]$g.playlists.ToArray(); status = "success"; errorType = ""; errorDetail = "" } })
    [IO.File]::WriteAllText($inJson, (ConvertTo-JsonText $inArr), $utf8)
    $fa = @("-DiscoveredJson", $inJson, "-OutJson", $filtJson, "-PairReport", $pairJson)
    $rj = Join-Path $scriptDir "rejected-playlists.json"
    if (Test-Path -LiteralPath $rj) { $fa += @("-RejectedJson", $rj) } else { $fa += @("-RejectedJson", (Join-Path $work "no-rejected.json")) }
    $fres = Invoke-Child "filter-rejected-playlists.ps1" $fa
    if ($fres.Code -ne 0 -or -not (Test-Path -LiteralPath $filtJson)) { Stop-Safe "filter-rejected-playlists.ps1 が失敗しました(終了コード $($fres.Code))" }
    $kept = @{}
    foreach ($e in (ConvertTo-FlatArray (Read-JsonFile $filtJson))) { foreach ($p in @($e.playlists)) { $kept[(Get-Str $p.playlistId)] = $true } }
    $pairs = @{}
    if (Test-Path -LiteralPath $pairJson) { foreach ($p in (ConvertTo-FlatArray (Read-JsonFile $pairJson))) { if ($p.playlistId) { $pairs[(Get-Str $p.playlistId) + "|" + (Get-Str $p.game)] = $true } } }
    $mres = Invoke-Child "match-playlist-candidates.ps1" @("-DiscoveredJson", $filtJson, "-Json", $matchJson)
    if ($mres.Code -ne 0 -or -not (Test-Path -LiteralPath $matchJson)) { Stop-Safe "match-playlist-candidates.ps1 が失敗しました(終了コード $($mres.Code))" }
    $rows = @((Read-JsonFile $matchJson).candidates)
    $rank = @{ HIGH = 3; MEDIUM = 2; LOW = 1 }
    $best = @{}
    foreach ($row in $rows) {
      $pid2 = Get-Str $row.playlistId
      if ($pairs.ContainsKey($pid2 + "|" + (Get-Str $row.game))) { continue }
      if (-not $best.ContainsKey($pid2) -or $rank[(Get-Str $row.confidence)] -gt $rank[(Get-Str $best[$pid2].confidence)]) { $best[$pid2] = $row }
    }
    $rssLookup = @{}
    if ($RssCandidatesPath -and (Test-Path -LiteralPath $RssCandidatesPath)) {
      try {
        foreach ($rc in @((Read-JsonFile $RssCandidatesPath).candidates)) {
          $k = (Get-Str $rc.streamer) + "|" + (Get-Str $rc.game)
          if (-not $rssLookup.ContainsKey($k)) { $rssLookup[$k] = [ordered]@{ pending = 0; held = 0; registered = 0; sampleVideoIds = New-Object System.Collections.Generic.List[string] } }
          $st = Get-Str $rc.status; if ($st -eq "approved") { $st = "pending" }
          if ($rssLookup[$k].Contains($st)) { $rssLookup[$k][$st]++ }
          if ($st -ne "registered" -and $rssLookup[$k].sampleVideoIds.Count -lt 5) { $rssLookup[$k].sampleVideoIds.Add((Get-Str $rc.videoId)) }
        }
      } catch { $script:Warnings.Add("RSS候補を読めませんでした(関係の記録を省略): $($_.Exception.Message)") }
    }
    $ordered = New-Object System.Collections.Generic.List[object]
    $sIds = [string[]]@($toClassify | ForEach-Object { $_.playlistId }); [Array]::Sort($sIds, [StringComparer]::Ordinal)
    $byId = @{}; foreach ($x in $toClassify) { $byId[$x.playlistId] = $x }
    foreach ($sid in $sIds) { $ordered.Add($byId[$sid]) }
    foreach ($it in $ordered) {
      $id = $it.playlistId
      $le = $ledger[$id]
      if (-not $kept.ContainsKey($id)) {
        if ($le) { $le.status = "rejected"; $le.reason = "rejected-playlists.json" }
        $script:Rep.rejectedSeen++; if ($newIds.ContainsKey($id)) { $script:Rep.newRejected++ }
        continue
      }
      if ($best.ContainsKey($id)) {
        $row = $best[$id]
        $conf = Get-Str $row.confidence
        $ev = [ordered]@{
          matchVia = Get-Str $row.matchVia; matchEvidence = [object[]]@($row.matchEvidence); exactTitle = [bool]$row.exactTitle; cleanBoundary = [bool]$row.cleanBoundary
          weakBoundaryMatch = [bool]$row.weakBoundaryMatch; ambiguousMatch = [bool]$row.ambiguousMatch; otherMatches = [object[]]@($row.otherMatches)
          likelyNonGame = [bool]$row.likelyNonGame; emptyPlaylist = [bool]$row.emptyPlaylist; officialChannelMatch = [bool]$row.officialChannelMatch; warning = Get-Str $row.warning
        }
        $wasUnknown = $unkMap.ContainsKey($id)
        if ($wasUnknown) {
          if ((Get-Str $unkMap[$id].status) -ne "pending") { continue }
          $unkList.Remove($unkMap[$id]) | Out-Null; $unkMap.Remove($id); $script:Rep.promotedFromUnknown++
        }
        $firstSeen = if ($le) { Get-Str $le.firstSeenAt } else { $nowStr }
        $cand = [ordered]@{
          playlistId = $id; streamer = $it.streamer; channelId = $it.channelId; title = $it.title; game = Get-Str $row.game; itemCount = $it.itemCount; publishedAt = $it.publishedAt
          discoveredAt = $firstSeen; lastCheckedAt = $nowStr; confidence = $conf; evidence = $ev; status = "pending"
          rssRelation = $null; registeredAs = $null; registeredAt = $null; registeredVia = $null
        }
        $rk = $it.streamer + "|" + (Get-Str $row.game)
        if ($rssLookup.ContainsKey($rk)) { $cand.rssRelation = [ordered]@{ pending = $rssLookup[$rk].pending; held = $rssLookup[$rk].held; registered = $rssLookup[$rk].registered; sampleVideoIds = [object[]]$rssLookup[$rk].sampleVideoIds.ToArray() } }
        $newCands.Add($cand); $candMap[$id] = $cand
        $le.status = "candidate"; $le.reason = "matched:" + $conf
        if ($newIds.ContainsKey($id) -and -not $wasUnknown) { $script:Rep.newCandidates++; $script:Rep.newByConfidence[$conf]++ }
        continue
      }
      # 照合なし: 空 → 対象外(動画が入ったら再判定) / ゲーム実況以外が明確 → 対象外(C) / それ以外 → 未登録ゲーム候補(A=優先確認・B=保留)
      $isNew = $newIds.ContainsKey($id)
      if ($null -ne $it.itemCount -and [int]$it.itemCount -le 0) {
        $le.status = "ignored"; $le.reason = "empty"; if ($isNew) { $script:Rep.newIgnored++ }
        if ($unkMap.ContainsKey($id) -and (Get-Str $unkMap[$id].status) -eq "pending") { $unkList.Remove($unkMap[$id]) | Out-Null; $unkMap.Remove($id) }
        continue
      }
      $uc = Get-UnknownClass ([string]$it.title)
      if ($uc.cls -eq "C") {
        $le.status = "ignored"; $le.reason = $uc.reason
        if ($isNew) { $script:Rep.newIgnored++ }
        if ($unkMap.ContainsKey($id) -and (Get-Str $unkMap[$id].status) -eq "pending") { $unkList.Remove($unkMap[$id]) | Out-Null; $unkMap.Remove($id); $script:Rep.unknownReclassified++ }
        continue
      }
      if ($unkMap.ContainsKey($id)) {
        $ue = $unkMap[$id]
        if ((Get-Str $ue.status) -eq "pending" -and ((Get-Str $ue.reviewClass) -ne $uc.cls -or (Get-Str $ue.classReason) -ne $uc.reason)) { $script:Rep.unknownReclassified++ }
        $ue.reviewClass = $uc.cls; $ue.classReason = $uc.reason; $ue.priority = ($uc.cls -eq "A"); $le.status = "unknown"; $le.reason = $uc.reason
        continue
      }
      $firstSeen = if ($le) { Get-Str $le.firstSeenAt } else { $nowStr }
      $u = [ordered]@{
        playlistId = $id; streamer = $it.streamer; channelId = $it.channelId; title = $it.title; itemCount = $it.itemCount; publishedAt = $it.publishedAt
        discoveredAt = $firstSeen; lastCheckedAt = $nowStr; priority = ($uc.cls -eq "A"); reviewClass = $uc.cls; classReason = $uc.reason; status = "pending"; reason = "no-game-match"
        registeredAs = $null; registeredAt = $null; registeredVia = $null
      }
      $newUnk.Add($u); $unkMap[$id] = $u
      $le.status = "unknown"; $le.reason = $uc.reason
      if ($isNew) { $script:Rep.newUnknownGames++; if ($u.priority) { $script:Rep.newUnknownPriority++ } else { $script:Rep.newUnknownHold++ } }
    }
  }
  foreach ($c in $newCands) { $candList.Add($c) }
  foreach ($u in $newUnk) { $unkList.Add($u) }
  # RSS候補との関係は pending の候補について毎回更新する(読み取りのみ)
  if ($rssLookup -and $rssLookup.Count -gt 0) {
    foreach ($c in $candList) {
      if ((Get-Str $c.status) -ne "pending") { continue }
      $rk = (Get-Str $c.streamer) + "|" + (Get-Str $c.game)
      if ($rssLookup.ContainsKey($rk)) { $c.rssRelation = [ordered]@{ pending = $rssLookup[$rk].pending; held = $rssLookup[$rk].held; registered = $rssLookup[$rk].registered; sampleVideoIds = [object[]]$rssLookup[$rk].sampleVideoIds.ToArray() } }
    }
  }
  # 台帳に pending-classification が残っていたら(照合結果が無かった)対象外にする
  foreach ($le in $ledger.Values) { if ((Get-Str $le.reason) -eq "pending-classification") { $le.status = "ignored"; $le.reason = "unclassified" } }

  # ---- 巡回位置・一巡完了の更新 ----
  $crawl.skippedChannels = [object[]]$skipped.ToArray()
  $crawl.permanentFailures = [object[]]$perm.ToArray()
  $crawl.nextIndex = $cursor
  $crawl.gameDefsHash = $gameDefsHash
  $crawl.classifierVersion = $script:ClassifierVersion
  if (-not $trial) { $crawl.waitUntil = $null; $crawl.nextStartDateJst = $null }
  if (-not $trial -and $cursor -ge $total -and $retryIds.Count -eq 0) {
    $crawl.completedLaps = (Get-Int $crawl.completedLaps) + 1
    $crawl.lastLapCompletedAt = $nowStr
    $crawl.nextStartDateJst = Add-JstDays (Get-JstDate $nowDto) ($IntervalDays + 1)
    $crawl.waitUntil = Get-Stamp ([DateTimeOffset]::new([datetime]::ParseExact($crawl.nextStartDateJst, "yyyy-MM-dd", [Globalization.CultureInfo]::InvariantCulture), [TimeSpan]::FromHours(9)))   # 参考値(再開する日の 0:00 JST の UTC 表記)
    $crawl.nextIndex = 0
    $doneNow = New-Object System.Collections.Generic.HashSet[string]   # 次の周回は全チャンネルが未巡回
    $crawl.lap = [int]$crawl.lap + 1
    $crawl.lapStartedAt = $null
    $crawl.lastLapSkippedChannels = [object[]]$skipped.ToArray()
    $crawl.skippedChannels = @()
    $script:Rep.lapCompleted = $true; $script:Rep.waitUntil = "$($crawl.nextStartDateJst) (JST)"
  }
  $script:Rep.skippedChannels = [object[]]$skipped.ToArray()
  $script:Rep.permanentFailures = [object[]]$perm.ToArray()
  $crawl.lastRun = [ordered]@{
    at = $nowStr; startIndex = $script:Rep.startIndex; endIndex = $script:Rep.endIndex; apiUnits = $apiUnits; maxApiUnits = $MaxApiUnits; stopReason = $stopReason
    channelsCompleted = $script:Rep.channelsCompleted; channelsFailed = $script:Rep.channelsFailed; playlistsFetched = $script:Rep.playlistsFetched
    newCandidates = $script:Rep.newCandidates; newUnknownGames = $script:Rep.newUnknownGames; runId = $env:GITHUB_RUN_ID
  }

  # ---- 保存用の組み立てと検証 ----
  $ledgerOut = New-Object System.Collections.Generic.List[object]
  $sortedIds = [string[]]@($ledger.Keys); [Array]::Sort($sortedIds, [StringComparer]::Ordinal)
  foreach ($id in $sortedIds) { $ledgerOut.Add($ledger[$id]) }
  # 長期保存(Git)用: 巡回状態だけ。許可リストの項目と登録情報の名前で持ち、ID・API 由来の項目は含めない
  $crawlDoc = New-CrawlDoc $retryIds $retryCounts $skipped $perm $doneNow
  # 期限付きの保存先に置く内容: 台帳・候補・未登録ゲーム候補を、再生リストごとに取得日時 f つきで(f は取得し直したときだけ更新。再保存では延ばさない)
  $candById = @{}; foreach ($x in $candList) { $candById[(Get-Str $x.playlistId)] = $x }
  $unkById = @{}; foreach ($x in $unkList) { $unkById[(Get-Str $x.playlistId)] = $x }
  $allIds = @{}; foreach ($k in $ledger.Keys) { $allIds[$k] = $true }; foreach ($k in $candById.Keys) { $allIds[$k] = $true }; foreach ($k in $unkById.Keys) { $allIds[$k] = $true }
  $aid = [string[]]@($allIds.Keys); [Array]::Sort($aid, [StringComparer]::Ordinal)
  $storeOut = [ordered]@{}
  foreach ($id in $aid) {
    $ff = $fAt[$id]
    if (-not $ff -or -not (Test-MetaUsable $ff)) { $script:Warnings.Add("取得日時が使えないため期限付きデータに残しません"); continue }
    $storeOut[$id] = [ordered]@{ f = $ff; ledger = $ledger[$id]; candidate = $candById[$id]; unknown = $unkById[$id] }
  }
  $chanOut = [ordered]@{}
  for ($i = 0; $i -lt $total; $i++) { $nm = Get-Str $channels[$i].streamer; if ($chanFetch.Contains($nm) -and (Test-MetaUsable $chanFetch[$nm])) { $chanOut[$nm] = $chanFetch[$nm] } }
  $storeDoc = New-StoreDoc $storeOut $chanOut
  $viewItems = New-Object System.Collections.Generic.List[object]
  foreach ($lst in @($candList, $unkList)) {
    foreach ($x in $lst) {
      if (@("pending", "held") -notcontains (Get-Str $x.status)) { continue }
      $ff = $fAt[(Get-Str $x.playlistId)]
      if (-not $ff -or (Get-MetaState $ff) -ne "fresh") { continue }   # 7日の Artifacts に出すのは取得21日未満だけ(21+7=28日で29日の期限内)
      $vi = [ordered]@{ kind = $(if ($x.Contains("game")) { "candidate" } else { "unknownGame" }); playlistId = $x.playlistId; streamer = $x.streamer; status = $x.status; title = $x.title; itemCount = $x.itemCount; publishedAt = $x.publishedAt; fetchedAt = $ff; expiresAt = ([DateTimeOffset]::Parse([string]$ff, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::AssumeUniversal).AddDays($script:RetDays.purge).ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss'Z'")) }
      foreach ($k in @("game", "confidence", "reviewClass", "classReason", "priority")) { if ($x.Contains($k)) { $vi[$k] = $x[$k] } }
      $viewItems.Add($vi)
    }
  }
  $viewDoc = [ordered]@{ schemaVersion = 1; kind = "playlist-candidates-view"; note = "審査用の一覧(API 由来のタイトル等を含む)。取得日時から29日を超えて保存しない。Git に置かない"; updatedAt = $nowStr; items = [object[]]$viewItems.ToArray() }
  $script:Rep.storeWritten = $storeOut.Count
  $script:Rep.candidatesTotal = $candList.Count; $script:Rep.unknownGamesTotal = $unkList.Count; $script:Rep.ledgerTotal = $ledgerOut.Count

  $problems = New-Object System.Collections.Generic.List[string]
  foreach ($pp in (Test-CrawlData $crawl)) { $problems.Add($pp) }
  foreach ($pp in (Test-StoreLists $ledgerOut $candList $unkList)) { $problems.Add($pp) }
  foreach ($id in @($oldStatus.Keys)) {
    $newSt = $null
    if ($candMap.ContainsKey($id)) { $newSt = Get-Str $candMap[$id].status } elseif ($unkMap.ContainsKey($id)) { $newSt = Get-Str $unkMap[$id].status }
    if ($null -eq $newSt) {
      # 再判定で「対象外(C)」になった pending の未登録ゲーム候補だけは、台帳に理由を残して未登録ゲーム候補から外れてよい
      if ($oldStatus[$id] -eq "pending" -and $ledger.ContainsKey($id) -and (Get-Str $ledger[$id].status) -eq "ignored" -and ((Get-Str $ledger[$id].reason) -like "non-game:*" -or (Get-Str $ledger[$id].reason) -eq "empty")) { continue }
      $problems.Add("既存の候補が無くなりました (再生リストIDはログに出しません)"); continue
    }
    $o = $oldStatus[$id]
    if ($newSt -ne $o -and -not ($newSt -eq "registered" -and $registered.Contains($id))) { $problems.Add("候補の状態が変わりました($o → $newSt) (再生リストIDはログに出しません)") }
  }
  foreach ($id in $registered) { if ($candMap.ContainsKey($id) -and (Get-Str $candMap[$id].status) -eq "pending") { $problems.Add("登録済みの再生リストが pending の候補にあります (再生リストIDはログに出しません)") } }
  $sumNew = $script:Rep.newCandidates + $script:Rep.newUnknownGames + $script:Rep.newIgnored + $script:Rep.newRejected
  if ($sumNew -ne $script:Rep.newPlaylists) { $problems.Add("新規の分類件数の合計($sumNew)が新規件数($($script:Rep.newPlaylists))と一致しません") }
  $apiBad = @(Test-DurableAllowlist $crawlDoc)
  if ($apiBad.Count -gt 0) { $problems.Add("長期保存するファイルの検査に失敗しました(許可リスト): " + (($apiBad | Select-Object -First 5) -join ", ")) } else { $script:Rep.durableGuard = "ok" }
  if ($problems.Count -gt 0) { Stop-Safe ("保存前の検証に失敗しました(保存しません): " + (($problems | Select-Object -First 5) -join " / ")) }

  # ---- 保存(試験運転では保存しない)----
  if (-not $Save) {
    $script:Rep.saveResult = "dry-run (not saved)"
    if ($PreviewDir) {
      New-Item -ItemType Directory -Path $PreviewDir -Force | Out-Null
      [IO.File]::WriteAllText((Join-Path $PreviewDir "playlist-crawl-state.json"), (ConvertTo-JsonText $crawlDoc), $utf8)
      # 期限付きの内容(7日で消える Artifacts に置く用。保存期限 29日以内)。取得21日未満の分だけ(21+7=28日)
      $pvEntries = [ordered]@{}; foreach ($k in $storeOut.Keys) { if ((Get-MetaState $storeOut[$k].f) -eq "fresh") { $pvEntries[$k] = $storeOut[$k] } }
      $pvChan = [ordered]@{}; foreach ($k in $chanOut.Keys) { if ((Get-MetaState $chanOut[$k]) -eq "fresh") { $pvChan[$k] = $chanOut[$k] } }
      [IO.File]::WriteAllText((Join-Path $PreviewDir "playlist-discovery-store.json"), (ConvertTo-JsonText (New-StoreDoc $pvEntries $pvChan)), $utf8)
      [IO.File]::WriteAllText((Join-Path $PreviewDir "playlist-candidates-view.json"), (ConvertTo-JsonText $viewDoc), $utf8)
      $script:Rep.saveResult = "dry-run (not saved; preview written)"
    }
  } else {
    if (-not (Test-Path -LiteralPath $StateDir)) { New-Item -ItemType Directory -Path $StateDir -Force | Out-Null }
    # 期限付きデータを先に保存する(失敗したら長期保存の状態には触れずに停止)
    Write-CacheJson $storePath (ConvertTo-JsonText $storeDoc)
    Write-CacheJson $viewPath (ConvertTo-JsonText $viewDoc)
    $tp = $crawlPath + ".tmp"
    try {
      # 一時ファイルに書いて読み戻して検証してから置き換える(失敗したら元のファイルには触れない)
      [IO.File]::WriteAllText($tp, (ConvertTo-JsonText $crawlDoc), $utf8)
      $null = Read-JsonFile $tp
      Move-Item -LiteralPath $tp -Destination $crawlPath -Force
      $script:Rep.saved = $true; $script:Rep.saveResult = "saved"
    } catch {
      if (Test-Path -LiteralPath $tp -PathType Leaf) { Remove-Item -LiteralPath $tp -Force -ErrorAction SilentlyContinue }
      Stop-Safe ("状態ファイルの保存に失敗しました(既存のファイルは変更していません): " + $_.Exception.Message)
    }
  }
  $stat = if ($stopReason -eq "budget") { "budget-stop" } elseif ($isGlobalStop) { "partial-global-failure" } elseif ($script:Rep.lapCompleted) { "lap-completed" } else { "ok" }
  Write-Output ("完了: 取得チャンネル $($script:Rep.channelsCompleted)・再生リスト $($script:Rep.playlistsFetched)・新規候補 $($script:Rep.newCandidates)・未登録ゲーム候補 $($script:Rep.newUnknownGames)・API $apiUnits unit・停止 '$stopReason'・保存: $($script:Rep.saveResult)")
  Write-Report $stat 0
  exit 0
} finally {
  if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
}
