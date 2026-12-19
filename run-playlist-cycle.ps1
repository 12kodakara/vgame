<#
.SYNOPSIS
  ぶいゲー定常運用の入口コマンド。「探索対象選定 → API探索 → 候補抽出 →
  重複/ゲーム照合 → 自動分類 → dry-run → 人間確認用レポート生成」までを
  1コマンドで実行する。production(data-playlists.js等)は一切変更しない。

.DESCRIPTION
  新しい探索・判定ロジックは実装していません。すべて既存スクリプトを
  子プロセスとして呼び出す薄いオーケストレーターです。

    discover-playlists.ps1        … VTuberの公式チャンネルからplaylistを取得(既存)
    match-playlist-candidates.ps1 … ゲーム名照合・重複除外・confidence判定(既存、
                                     第1サイクルの知見でitemCount=0対応を追加済み)
    data-audit.ps1 / validate-data.ps1 … 状態確認・dry-run検証(既存)

  このスクリプト自身が新たに行うのは、
    - 探索対象VTuberの選定(既存データのカウントだけを使う単純な並び替え)
    - 複数VTuberの discover 結果のJSONマージ(単純な配列結合)
    - HIGH/MEDIUM/LOW を import-ready(A) / manual-review(B) / reject(C) へ
      対応付けること(閾値を緩めない固定ルール)
    - dry-run用の隔離コピーへの一時挿入(本番ファイルには一切書き込まない)
    - レポート・探索履歴の保存
  だけです。判定ロジック自体は match-playlist-candidates.ps1 側にある
  ものをそのまま使い、二重実装していません。

  安全機構:
    - production(data-playlists.js等)への書き込みは一切行わない
    - commit / push / deploy は一切行わない
    - 1回の実行で探索するVTuber数の上限(既定 $script:DefaultMaxVtubers 件、
      -MaxVtubers で変更可)
    - 直近 $script:DefaultSuppressDays 日以内に探索済みのVTuberは既定で除外
      (-Force で無視可能。マジックナンバーにせず下記の名前付き定数で管理)
    - dry-runでERRORが1件でもあれば、該当候補はimport-readyのまま出力しない
      (自動でproductionへ投入する経路はこのスクリプトには存在しない)

.PARAMETER MaxVtubers
  1回の実行で探索するVTuber数の上限。

.PARAMETER SuppressDays
  直近何日以内に探索したVTuberを除外するか。

.PARAMETER Force
  SuppressDaysを無視してVTuberを選び直す(過去の探索履歴を無視する)。

.PARAMETER FetchVideoSamples
  manual-review候補について、代表動画タイトル(最大5件)を追加のAPI呼び出しで
  取得する(既定でON。manual-review件数が少ない前提でquota影響は小さいが、
  -FetchVideoSamples:$false で無効化できる)。

.PARAMETER TestDiscoveredJson
  指定すると、YouTube APIを一切呼び出さず、指定したJSON(discover-playlists.ps1
  と同じ形式)を探索結果として使う動作確認用モード(quota消費ゼロ)。
  取得日時の記録(retention.json)が無いもの・取得から28日以上のものは読み込まない。

.PARAMETER Strategy
  探索対象VTuberの「選び方」を切り替える。探索範囲(登録済みVTuberの公式チャンネル)と
  安全判定は、どちらを選んでも一切変わらない。

    Vtuber (既定) … 従来どおり「既存再生リスト件数が少ない順・長期未探索を優先」で選ぶ。
                    -Strategy を省略した場合はこれになるため、既存運用の動作は変わらない。
    Game          … ゲーム側のplaylist不足状況を起点に選ぶ。まずローカルキャッシュ
                    ($CachePath)を match-playlist-candidates.ps1 で再照合し(API呼び出し
                    ゼロ)、「再生リストが不足しているゲームに、公式チャンネル由来の未登録
                    playlistが実在するVTuber」だけを候補にする。推測(「有名だから実況して
                    いそう」等)は一切使わず、キャッシュ内の実在一致のみを根拠にする。

  YouTube Data API の search.list によるゲーム名の全体検索は、いずれのStrategyでも
  行わない(quota消費が大きく、非公式チャンネル混入・誤登録のリスクがあるため)。

.PARAMETER CacheOnly
  YouTube APIを一切呼び出さず、ローカルキャッシュ($CachePath)だけを探索結果として使う。
  -Strategy Game の第1段階(キャッシュ再照合)だけを実行して結果を確認したい場合に使う。
  quota消費ゼロ。APIを使っていないため探索履歴(search-history.json)は更新せず、
  30日再探索抑制も適用しない(抑制はAPI消費を抑えるための仕組みのため)。

.NOTES
  保存期限(local-retention.ps1): 開始時に、PCに残った調査データのうち取得から28日以上のものを削除する。
  取得日時が不明なデータが残っているときは開始しない。出力フォルダには取得日時の記録 retention.json を書き、
  次回以降の開始時に期限が来ていれば自動で削除する。

.PARAMETER CachePath
  ローカルキャッシュ(discover-playlists.ps1と同じ形式)のパス。既定は
  discovered-playlists.json(update-site.ps1 が取得日時の記録つきで作る)。-Strategy Game と -CacheOnly で使用する。
  取得日時の記録が無いもの・取得から28日以上のものは読み込まない。

.PARAMETER InsufficientMax
  「不足ゲーム」とみなす再生リスト件数の上限(既定2 = 0件/1件/2件)。この範囲で
  -MaxVtubers 人を選べなかった場合にかぎり、自動的に $script:InsufficientFallbackMax
  (既定5 = 3〜5件)まで対象を広げる。

.PARAMETER RssCandidatesJson
  単発実況の候補ファイル(discovered-standalone-rss.json と同じ形式のJSON。収集側の出力)のパス。
  候補ごとの取得日時(fetchedAt。無ければ lastSeenAt・firstSeenAt の古い方)が不明・28日以上のものは使わない。
  指定すると、-Strategy Vtuber の選定(再生リスト件数順)の代わりに、RSS で「同じゲームの続き物が
  $script:RssMinSeriesCount 本以上あり、サイトに同じVTuber×ゲームの再生リストが無い」VTuberを選ぶ
  (続き物の本数が多い順)。チャンネルIDが streamer-channel-ids.json と一致しない候補は使わない。
  探索・照合・重複除外・30日再探索抑制は従来の処理をそのまま使う。入力ファイルは読むだけで変更しない。
  省略時は従来どおり。-Strategy Game / -TestDiscoveredJson とは併用できない。
  -CacheOnly と併用すると、選んだVTuberをAPIで探索せず、ローカルキャッシュ($CachePath)の結果だけを使う
  (キャッシュに無いVTuberは補わずに「キャッシュ無し」と表示する。キャッシュの取得日時も表示する)。

.PARAMETER MaxRssVtubers
  -RssCandidatesJson 指定時に1回で探索するVTuber数の上限(既定 $script:DefaultMaxRssVtubers)。
  -MaxVtubers の代わりに使う。

.PARAMETER SelectOnly
  STEP2(探索対象の選定)まで実行して選定結果を表示し、YouTube APIを呼ばずに終了する。
  APIキー不要。探索履歴(search-history.json)は更新しない。30日再探索抑制は実際の探索と同じく適用する。
  -TestDiscoveredJson / -CacheOnly とは併用できない。

.PARAMETER MaxApiUnits
  1回の実行で使ってよいYouTube APIユニット数の上限(既定10)。channels.list・playlists.list・
  playlistItems.list はどれも1回1ユニット。呼び出す前に残りを確認し、上限を超える呼び出しはしない
  (失敗した呼び出しも1ユニットとして数える)。上限に達したらそこで探索を止め、それまでの結果で続きの
  照合・レポートを行う。上限で探索が途中になったVTuberは探索履歴に記録しない(次回も探索対象に残る)。

.EXAMPLE
  .\run-playlist-cycle.ps1
.EXAMPLE
  # RSS の続き物を持つVTuberを優先して探索する(まず -SelectOnly で対象を確認)
  .\run-playlist-cycle.ps1 -RssCandidatesJson discovered-standalone-rss.json -SelectOnly
  .\run-playlist-cycle.ps1 -RssCandidatesJson discovered-standalone-rss.json -MaxRssVtubers 10
.EXAMPLE
  .\run-playlist-cycle.ps1 -MaxVtubers 10
.EXAMPLE
  .\run-playlist-cycle.ps1 -Force
.EXAMPLE
  .\run-playlist-cycle.ps1 -TestDiscoveredJson reports/playlist-operations/cycle-yyyyMMdd-HHmm/discovered-filtered.json
.EXAMPLE
  # ゲーム不足起点・APIを一切使わない確認(第1段階のみ)
  .\run-playlist-cycle.ps1 -Strategy Game -CacheOnly
.EXAMPLE
  # ゲーム不足起点で対象VTuberを選び、そのVTuberの公式チャンネルだけを実APIで再取得(第2段階)
  .\run-playlist-cycle.ps1 -Strategy Game
#>
param(
  [ValidateSet("Vtuber", "Game")]
  [string]$Strategy = "Vtuber",
  [int]$MaxVtubers = 6,
  [int]$SuppressDays = 30,
  [switch]$Force,
  [bool]$FetchVideoSamples = $true,
  [string]$TestDiscoveredJson,
  [switch]$CacheOnly,
  [string]$CachePath = "discovered-playlists.json",
  [int]$InsufficientMax = 2,
  [string]$RssCandidatesJson,
  [int]$MaxRssVtubers = 10,
  [switch]$SelectOnly,
  [int]$MaxApiUnits = 10
)

$ErrorActionPreference = "Stop"
$scriptDir = $PSScriptRoot
$corePath = Join-Path $scriptDir "data-core.js"
$playlistsPath = Join-Path $scriptDir "data-playlists.js"
$discoverScript = Join-Path $scriptDir "discover-playlists.ps1"
$matchScript = Join-Path $scriptDir "match-playlist-candidates.ps1"
$filterScript = Join-Path $scriptDir "filter-rejected-playlists.ps1"
$auditScript = Join-Path $scriptDir "data-audit.ps1"
$validateScript = Join-Path $scriptDir "validate-data.ps1"
. (Join-Path $scriptDir "local-retention.ps1")

# ---- 名前付き定数(マジックナンバー回避) ----
$script:DefaultMaxVtubers = 6
$script:DefaultSuppressDays = 30
$script:MaxVideoSampleCalls = 10   # manual-review向け追加API呼び出しの安全弁(念のための上限)
$script:InsufficientFallbackMax = 5 # -Strategy Game で候補が足りない場合に広げる上限(3〜5件)
$script:MaxEvidencePerVtuber = 5    # レポートに載せる根拠ゲームの表示上限
$script:DefaultMaxRssVtubers = 10   # -RssCandidatesJson 指定時の探索人数の既定上限
$script:RssMinSeriesCount = 3       # RSS の続き物として扱う最小本数(同じVTuber×ゲームの確認待ち動画)

$opsDir = Join-Path $scriptDir "reports\playlist-operations"
$historyPath = Join-Path $opsDir "search-history.json"
$cycleId = "cycle-" + (Get-Date).ToString("yyyyMMdd-HHmm")
$cycleDir = Join-Path $opsDir $cycleId

if ($TestDiscoveredJson -and $CacheOnly) {
  Write-Error "-TestDiscoveredJson と -CacheOnly は同時に指定できません(探索結果の入力元が二重になるため)。どちらか一方を指定してください。"
  exit 1
}
if ($SelectOnly -and ($TestDiscoveredJson -or $CacheOnly)) {
  Write-Error "-SelectOnly は -TestDiscoveredJson / -CacheOnly と同時に指定できません(選定だけを行うモードのため)。"
  exit 1
}
if ($MaxApiUnits -lt 1) {
  Write-Error "-MaxApiUnits は1以上を指定してください: $MaxApiUnits"
  exit 1
}
if ($RssCandidatesJson -and ($Strategy -eq "Game" -or $TestDiscoveredJson)) {
  Write-Error "-RssCandidatesJson は -Strategy Game / -TestDiscoveredJson と同時に指定できません(選定方法・入力元が二重になるため)。選定の確認は -SelectOnly を使ってください。"
  exit 1
}
if ($RssCandidatesJson -and $MaxRssVtubers -lt 1) {
  Write-Error "-MaxRssVtubers は1以上を指定してください: $MaxRssVtubers"
  exit 1
}

# キャッシュのパスはスクリプトディレクトリ基準で解決する(相対指定を許す)
$cacheFullPath = $CachePath
if (-not [System.IO.Path]::IsPathRooted($cacheFullPath)) { $cacheFullPath = Join-Path $scriptDir $CachePath }
$testFullPath = $(if ($TestDiscoveredJson) { $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($TestDiscoveredJson) } else { "" })

$apiKey = $env:YOUTUBE_API_KEY
# APIを呼び出さないモードは3つ: -TestDiscoveredJson(任意のJSONを入力) と -CacheOnly(ローカルキャッシュを入力)、
# -SelectOnly(選定結果の表示だけで終了)
$usingLiveApi = (-not $TestDiscoveredJson) -and (-not $CacheOnly) -and (-not $SelectOnly)
if ($usingLiveApi -and -not $apiKey) {
  Write-Error "YOUTUBE_API_KEY が環境変数に見つかりません。値を直接指定せず、環境変数を設定するか -TestDiscoveredJson でテストモードを使ってください。"
  exit 1
}
function Get-RedactedMessage([string]$msg) {
  if ($apiKey -and $msg) { return $msg -replace [regex]::Escape($apiKey), "***REDACTED***" }
  return $msg
}

# ---- 保存期限: 期限切れの削除・取得日時が不明なデータの確認(APIを使う前。止めたときは何も作らない) ----
if (-not (Invoke-RetentionGate $scriptDir)) {
  Write-Error "保存期限の確認が必要なため開始しません(APIは使っていません)。"
  exit 1
}
# 出力フォルダの取得日時の記録。APIで取得する実行は開始日時(最初の取得より前)、入力ファイルを使う実行はその取得日時を足す。
# 複数あるときは最も古いものが期限の起点になる。何も取得しない実行は空(API由来なし)
$cycleFetchedAt = New-Object System.Collections.Generic.List[object]
function Add-CycleFetchedAt($at) {
  if ($null -ne $at) { $cycleFetchedAt.Add($at) }
  Write-RetentionRecord $cycleDir "" $cycleFetchedAt.ToArray()
}
# 入力ファイル(キャッシュ・テスト用JSON)は、取得日時が分かり28日未満のときだけ読む
function Confirm-CycleInput([string]$path) {
  $in = Get-RetentionInput $path $scriptDir ([datetime]::UtcNow)
  if (-not $in.usable) { Write-Error $in.message; exit 1 }
  Add-CycleFetchedAt $in.oldest
  return $in
}
New-Item -ItemType Directory -Path $cycleDir -Force | Out-Null
Add-CycleFetchedAt $(if ($usingLiveApi) { [datetime]::UtcNow } else { $null })

Write-Output "=============================="
Write-Output "ぶいゲー 定常データ拡充 (run-playlist-cycle.ps1)"
Write-Output "cycleId: $cycleId"
Write-Output "strategy: $($Strategy.ToLowerInvariant())"
Write-Output "=============================="
Write-Output ""

# ============================================================
# STEP1: 現在状態確認(既存 data-audit.ps1 を子プロセスとして再利用)
# ============================================================
Write-Output "[STEP1] 現在状態を確認しています(data-audit.ps1)..."
$auditJsonPath = Join-Path $cycleDir "pre-audit.json"
& powershell.exe -NoProfile -File $auditScript -Json $auditJsonPath | Out-Null
$preAudit = Get-Content $auditJsonPath -Raw -Encoding UTF8 | ConvertFrom-Json
Remove-Item -LiteralPath $auditJsonPath -Force   # 使うのは件数だけ(summary.json に残る)
Write-Output ("  ゲーム: {0}  VTuber: {1}  再生リスト: {2}  ERROR合計: {3}" -f $preAudit.totals.games, $preAudit.totals.streamers, $preAudit.totals.playlists, $preAudit.errorTotal)
if ($preAudit.errorTotal -gt 0) {
  Write-Error "現在のproductionデータに既にERRORが存在します。安全のためここで停止します(自動修正はしません)。"
  exit 1
}
Write-Output ""

# ============================================================
# パーサ(既存の他スクリプトと同じ手法。判定ロジックの二重実装ではなく
# 「選定に必要な件数集計」だけを行う専用の最小限の読み取り)
# ============================================================
function Get-ArrayInner([string]$name, [string]$text) {
  $marker = "const $name = ["
  $start = $text.IndexOf($marker)
  if ($start -lt 0) { return $null }
  $i = $start + $marker.Length
  $depth = 1; $inString = $false; $escape = $false
  for ($p = $i; $p -lt $text.Length; $p++) {
    $ch = $text[$p]
    if ($inString) {
      if ($escape) { $escape = $false; continue }
      if ($ch -eq '\') { $escape = $true; continue }
      if ($ch -eq '"') { $inString = $false }
      continue
    }
    if ($ch -eq '"') { $inString = $true; continue }
    if ($ch -eq '[') { $depth++ }
    elseif ($ch -eq ']') { $depth--; if ($depth -eq 0) { return $text.Substring($i, $p - $i) } }
  }
  throw "$name 配列の終端が見つかりません。"
}
function Get-Objects([string]$inner) {
  $results = @(); $depth = 0; $start = -1; $inString = $false; $escape = $false
  for ($i = 0; $i -lt $inner.Length; $i++) {
    $ch = $inner[$i]
    if ($inString) {
      if ($escape) { $escape = $false; continue }
      if ($ch -eq '\') { $escape = $true; continue }
      if ($ch -eq '"') { $inString = $false }
      continue
    }
    if ($ch -eq '"') { $inString = $true; continue }
    if ($ch -eq '{') { if ($depth -eq 0) { $start = $i }; $depth++ }
    elseif ($ch -eq '}') { $depth--; if ($depth -eq 0 -and $start -ge 0) { $results += $inner.Substring($start, $i - $start + 1); $start = -1 } }
  }
  return $results
}
function Field([string]$obj, [string]$name) {
  $m = [regex]::Match($obj, [regex]::Escape($name) + '\s*:\s*"((?:\\.|[^"])*)"')
  if ($m.Success) { return ($m.Groups[1].Value -replace '\\"', '"' -replace '\\\\', '\') }
  return ""
}

# ============================================================
# STEP2: 探索対象選定
#   優先順位(シンプルな2キーソートで説明可能にする):
#     1. 再生リスト数が少ない(0件優先)
#     2. 同数なら、最後に探索してからの経過日数が長い(未探索は最優先)
#   -Strategy Game を指定した場合は、この2キーソートの代わりに
#   「ゲーム側のplaylist不足」を起点にした選定(STEP2-G)を使う。
#   ただしそちらも推測は使わず、ローカルキャッシュ内に実在する未登録playlistが
#   不足ゲームに一致したという事実だけを根拠にする。
# ============================================================
Write-Output "[STEP2] 探索対象VTuberを選定しています..."

$coreText = [System.IO.File]::ReadAllText($corePath, [System.Text.Encoding]::UTF8)
$playlistsText = [System.IO.File]::ReadAllText($playlistsPath, [System.Text.Encoding]::UTF8)
$streamerObjs = Get-Objects (Get-ArrayInner "STREAMERS" $coreText)
$playlistObjs = Get-Objects (Get-ArrayInner "PLAYLISTS" $playlistsText)

$playlistCountByStreamer = @{}
foreach ($o in $playlistObjs) {
  $s = Field $o "streamer"
  if ($s) { if (-not $playlistCountByStreamer.ContainsKey($s)) { $playlistCountByStreamer[$s] = 0 }; $playlistCountByStreamer[$s] = $playlistCountByStreamer[$s] + 1 }
}

$history = @{}
if (Test-Path $historyPath) {
  $historyArr = Get-Content $historyPath -Raw -Encoding UTF8 | ConvertFrom-Json
  foreach ($h in $historyArr) { $history[$h.streamerName] = $h }
}

$candidatesForSelection = New-Object System.Collections.Generic.List[object]
foreach ($o in $streamerObjs) {
  $name = Field $o "name"
  if (-not $name) { continue }
  $yt = Field $o "youtube"
  $count = if ($playlistCountByStreamer.ContainsKey($name)) { $playlistCountByStreamer[$name] } else { 0 }
  $daysSince = [double]::MaxValue
  if ($history.ContainsKey($name) -and $history[$name].lastSearchedAt) {
    $last = [DateTime]::Parse($history[$name].lastSearchedAt)
    $daysSince = (Get-Date) - $last | Select-Object -ExpandProperty TotalDays
  }
  $isSuppressed = ((-not $Force) -and ($daysSince -lt $SuppressDays))
  $candidatesForSelection.Add([PSCustomObject]@{ name = $name; youtube = $yt; playlistCount = $count; daysSinceSearch = $daysSince; suppressed = $isSuppressed })
}

# ---- 30日再探索抑制(-SuppressDays)の適用範囲 ----
#   API呼び出しを伴う場合 : 必ず適用する(従来どおり。quota消費を抑えるための仕組み)
#   API呼び出しが無い場合 : 適用しない(-CacheOnly / -TestDiscoveredJson)。
#     quotaを消費せず、探索履歴(search-history.json)も更新しないため、
#     抑制の目的に当たらない。ここで除外すると、せっかく手元にある
#     キャッシュを不必要に読み飛ばすことになる。
#   注意: この環境の Windows PowerShell 5.1 では @($genericList) が
#   ArgumentException("Argument types do not match") を投げるため、
#   List を配列化するときは .ToArray() を使う(パイプライン経由の @(...) は可)。
#   -SelectOnly はAPIを呼ばないが、実際の探索と同じ選定結果を見せるため適用する。
$applySuppression = $usingLiveApi -or $SelectOnly
if ($applySuppression) {
  $selectionPool = @($candidatesForSelection | Where-Object { -not $_.suppressed })
} else {
  $selectionPool = $candidatesForSelection.ToArray()
}

# STEP2-G / レポート用の記録(Vtuber strategyでは0のまま)
$insufficientGamesChecked = 0
$cacheMatchCount = 0
$insufficientThresholdUsed = 0
$vtubersSelectedFromGames = @()

if ($Strategy -eq "Game") {
  # ============================================================
  # STEP2-G: ゲーム不足起点の選定(YouTube APIは呼び出さない)
  #   第1段階: ローカルキャッシュを既存 match-playlist-candidates.ps1 で再照合し、
  #            「過去に公式チャンネルから取得済みだが未登録のplaylist」を洗い出す。
  #   そのうえで「再生リストが不足しているゲームに一致したもの」だけを根拠として、
  #   そのplaylistを持つVTuberを選ぶ。判定ロジックは一切書かず、既存スクリプトの
  #   出力(confidence / game / streamer)をそのまま使う。
  # ============================================================
  Write-Output "  [STEP2-G] ゲーム不足起点(Strategy=Game)。まずローカルキャッシュを再照合します(YouTube API呼び出しなし)..."
  if (-not (Test-Path $cacheFullPath)) {
    Write-Error "ローカルキャッシュが見つかりません: $cacheFullPath  (-CachePath で指定してください)"
    exit 1
  }

  [void](Confirm-CycleInput $cacheFullPath)

  # ゲーム別playlist数(既存PLAYLISTSの単純集計。判定ロジックではない)
  $gamePlaylistCount = @{}
  foreach ($o in $playlistObjs) {
    $gn = Field $o "game"
    if ($gn) {
      if (-not $gamePlaylistCount.ContainsKey($gn)) { $gamePlaylistCount[$gn] = 0 }
      $gamePlaylistCount[$gn] = $gamePlaylistCount[$gn] + 1
    }
  }
  $allGameNames = New-Object System.Collections.Generic.List[string]
  foreach ($o in (Get-Objects (Get-ArrayInner "GAMES" $coreText))) {
    $gn = Field $o "name"
    if ($gn) { $allGameNames.Add($gn) }
  }
  Write-Output ("    ゲームカタログ: {0}件 / 再生リスト: {1}件" -f $allGameNames.Count, $playlistObjs.Count)

  # 既存 match-playlist-candidates.ps1 をそのまま再利用(APIは呼ばれない)
  $cacheMatchPath = Join-Path $cycleDir "cache-match.json"
  & powershell.exe -NoProfile -File $matchScript -DiscoveredJson $cacheFullPath -Json $cacheMatchPath | Out-Null
  $cacheReport = Get-Content $cacheMatchPath -Raw -Encoding UTF8 | ConvertFrom-Json
  $cacheCandidates = @($cacheReport.candidates)
  Remove-Item -LiteralPath $cacheMatchPath -Force   # 選定に使うだけ(件数と根拠のゲーム名は summary.json に残る)
  $cacheMatchCount = $cacheCandidates.Count
  Write-Output ("    キャッシュ再照合: 未登録playlist由来の候補 {0}件 (HIGH {1} / MEDIUM {2} / LOW {3})" -f `
    $cacheMatchCount,
    @($cacheCandidates | Where-Object { $_.confidence -eq "HIGH" }).Count,
    @($cacheCandidates | Where-Object { $_.confidence -eq "MEDIUM" }).Count,
    @($cacheCandidates | Where-Object { $_.confidence -eq "LOW" }).Count)

  # 不足しきい値を段階的に広げる(既定: まず0/1/2件。足りなければ3〜5件まで)
  $thresholds = New-Object System.Collections.Generic.List[int]
  $thresholds.Add($InsufficientMax)
  if ($script:InsufficientFallbackMax -gt $InsufficientMax) { $thresholds.Add($script:InsufficientFallbackMax) }

  $poolByName = @{}
  foreach ($p in $selectionPool) { $poolByName[$p.name] = $p }

  $gameRanked = @()
  foreach ($threshold in $thresholds) {
    $insufficientNames = @{}
    foreach ($gn in $allGameNames) {
      $c = 0
      if ($gamePlaylistCount.ContainsKey($gn)) { $c = $gamePlaylistCount[$gn] }
      if ($c -le $threshold) { $insufficientNames[$gn] = $c }
    }
    $insufficientGamesChecked = $insufficientNames.Count
    $insufficientThresholdUsed = $threshold

    # VTuberごとに「不足ゲームへの一致」を集計する(推測は一切加えない)
    $byStreamer = @{}
    foreach ($c in $cacheCandidates) {
      if (-not $insufficientNames.ContainsKey($c.game)) { continue }
      $sname = $c.streamer
      if (-not $byStreamer.ContainsKey($sname)) {
        $byStreamer[$sname] = [PSCustomObject]@{
          highGames    = New-Object 'System.Collections.Generic.HashSet[string]'
          anyGames     = New-Object 'System.Collections.Generic.HashSet[string]'
          medGames     = New-Object 'System.Collections.Generic.HashSet[string]'
          highCount    = 0
          medCount     = 0
          anyCount     = 0
          minGameCount = [int]::MaxValue
          perGame      = @{}   # ゲーム名 -> @{ count=現playlist数; high=HIGH数; med=MEDIUM数; total=候補数 }
        }
      }
      $e = $byStreamer[$sname]
      [void]$e.anyGames.Add($c.game)
      $e.anyCount++
      if ($c.confidence -eq "HIGH") { [void]$e.highGames.Add($c.game); $e.highCount++ }
      elseif ($c.confidence -eq "MEDIUM") { [void]$e.medGames.Add($c.game); $e.medCount++ }
      $gc = $insufficientNames[$c.game]
      if ($gc -lt $e.minGameCount) { $e.minGameCount = $gc }
      if (-not $e.perGame.ContainsKey($c.game)) { $e.perGame[$c.game] = @{ count = $gc; high = 0; med = 0; total = 0 } }
      $e.perGame[$c.game].total++
      if ($c.confidence -eq "HIGH") { $e.perGame[$c.game].high++ }
      elseif ($c.confidence -eq "MEDIUM") { $e.perGame[$c.game].med++ }
    }

    $ranked = New-Object System.Collections.Generic.List[object]
    foreach ($sname in $byStreamer.Keys) {
      # STREAMERSに実在し、かつ(API使用時は)30日抑制に掛かっていないVTuberだけを対象にする
      if (-not $poolByName.ContainsKey($sname)) { continue }
      $p = $poolByName[$sname]
      $e = $byStreamer[$sname]
      # 根拠の表示はゲーム単位で重複を除き、HIGHを持つゲーム→現playlist数が少ない順に並べる
      $evidenceParts = New-Object System.Collections.Generic.List[string]
      $orderedGames = @($e.perGame.Keys | Sort-Object `
        @{Expression = { if ($e.perGame[$_].high -gt 0) { 0 } elseif ($e.perGame[$_].med -gt 0) { 1 } else { 2 } } }, `
        @{Expression = { $e.perGame[$_].count } }, `
        @{Expression = { $_ } })
      foreach ($gname2 in $orderedGames) {
        if ($evidenceParts.Count -ge $script:MaxEvidencePerVtuber) { break }
        $info = $e.perGame[$gname2]
        $confLabel =
          if ($info.high -gt 0) { "HIGH {0}件" -f $info.high }
          elseif ($info.med -gt 0) { "MEDIUM {0}件" -f $info.med }
          else { "LOWのみ {0}件" -f $info.total }
        $evidenceParts.Add(("{0}(現{1}件/キャッシュ{2})" -f $gname2, $info.count, $confLabel))
      }
      $ranked.Add([PSCustomObject]@{
        name             = $sname
        youtube          = $p.youtube
        playlistCount    = $p.playlistCount
        daysSinceSearch  = $p.daysSinceSearch
        highGameCount    = $e.highGames.Count
        highCount        = $e.highCount
        medGameCount     = $e.medGames.Count
        medCount         = $e.medCount
        anyGameCount     = $e.anyGames.Count
        anyCount         = $e.anyCount
        minGameCount     = $e.minGameCount
        evidence         = ($evidenceParts -join " / ")
      })
    }

    # 並び順(説明可能な固定キー):
    #   1. HIGHで一致した不足ゲームの数が多い(=ゲームを一意に特定できる根拠)
    #   2. HIGH候補の件数が多い
    #   3. MEDIUMで一致した不足ゲームの数が多い(=関連性は確認できるが作品の確定に確認が要る根拠)
    #   4. MEDIUM候補の件数が多い
    #   5. 何らかのconfidenceで一致した不足ゲームの数が多い
    #   6. 一致したゲームの現playlist数が少ない(0件 → 1件 → 2件)
    #   7. 最後に探索してからの経過日数が長い(未探索が最優先)
    #   8. 名前昇順(同点時の再現性確保)
    # LOWだけしか根拠が無いVTuberは1〜4がすべて0になるため、自動的に最下位へ回る。
    # 「不足しているだけで関連根拠が無いゲーム」は、そもそもキャッシュ一致が
    # 発生しないため候補集合に入らない。
    $gameRanked = @($ranked | Sort-Object `
      @{Expression = { -$_.highGameCount } }, `
      @{Expression = { -$_.highCount } }, `
      @{Expression = { -$_.medGameCount } }, `
      @{Expression = { -$_.medCount } }, `
      @{Expression = { -$_.anyGameCount } }, `
      minGameCount, `
      @{Expression = { -$_.daysSinceSearch } }, `
      name)

    Write-Output ("    不足ゲーム(<= {0}件): {1}件 / 根拠を持つVTuber: {2}名" -f $threshold, $insufficientGamesChecked, $gameRanked.Count)
    if ($gameRanked.Count -ge $MaxVtubers) { break }
  }

  $selected = @($gameRanked | Select-Object -First $MaxVtubers)
  $vtubersSelectedFromGames = @($selected | ForEach-Object { $_.name })

  if ($selected.Count -eq 0) {
    Write-Output "  ゲーム不足起点で根拠のあるVTuberが0名でした(キャッシュ内に不足ゲームと一致する未登録playlistがない可能性)。"
    Write-Output "  -MaxVtubers / -InsufficientMax を見直すか、-Strategy Vtuber をご利用ください。"
    Write-Output ""
    Write-Output "=============================="
    Write-Output "本番データは変更していません"
    Write-Output "=============================="
    exit 0
  }

  Write-Output "  選定根拠(キャッシュ内に実在する未登録playlistのみ。推測は使用していません):"
  foreach ($s in $selected) {
    Write-Output ("    - {0}: 不足ゲーム{1}件に一致(HIGH {2}件 / MEDIUM {3}件) … {4}" -f $s.name, $s.anyGameCount, $s.highCount, $s.medCount, $s.evidence)
  }
} elseif ($RssCandidatesJson) {
  # ============================================================
  # STEP2-R: RSS候補起点の選定(YouTube APIは呼び出さない)
  #   収集側(watch-standalone-rss.ps1)が判定済みの候補をそのまま使い、判定ロジックは書かない。
  #   対象: 確認待ち(pending)・続き物(reviewCategory=series)で、同じVTuber×ゲームの確認待ちが
  #   $script:RssMinSeriesCount 本以上あり、サイトに同じVTuber×ゲームの再生リストが無いもの。
  #   VTuber名が STREAMERS に無いもの・チャンネルIDが streamer-channel-ids.json と一致しないものは使わない。
  #   30日再探索抑制は $selectionPool(上で適用済み)を通すことで従来どおり効く。
  # ============================================================
  $rssPath = $RssCandidatesJson
  if (-not [System.IO.Path]::IsPathRooted($rssPath)) { $rssPath = Join-Path $scriptDir $RssCandidatesJson }
  Write-Output "  [STEP2-R] RSS候補起点: $rssPath"
  if (-not (Test-Path -LiteralPath $rssPath)) {
    Write-Error "RSS候補JSONが見つかりません: $rssPath  (収集側の候補ファイルを指定してください)"
    exit 1
  }
  try {
    $rssData = [System.IO.File]::ReadAllText($rssPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
  } catch {
    Write-Error "RSS候補JSONを読み込めません: $rssPath ($($_.Exception.Message))"
    exit 1
  }
  if ($null -eq $rssData -or -not ($rssData.PSObject.Properties.Name -contains "candidates")) {
    Write-Error "RSS候補JSONに candidates がありません(形式が違います): $rssPath"
    exit 1
  }
  $channelIdsPath = Join-Path $scriptDir "streamer-channel-ids.json"
  if (-not (Test-Path -LiteralPath $channelIdsPath)) {
    Write-Error "チャンネル対応表が見つかりません: $channelIdsPath"
    exit 1
  }
  $channelIdByStreamer = @{}
  # Windows PowerShell 5.1 の ConvertFrom-Json は配列を1つのオブジェクトとして流すため、変数に受けてから展開する
  $channelIdRows = [System.IO.File]::ReadAllText($channelIdsPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
  foreach ($r in @($channelIdRows)) {
    if ($r.streamer -and $r.channelId) { $channelIdByStreamer[[string]$r.streamer] = [string]$r.channelId }
  }
  $sitePairs = @{}
  foreach ($o in $playlistObjs) { $sitePairs[(Field $o "streamer") + "`t" + (Field $o "game")] = $true }

  # VTuber×ゲームごとに確認待ちの続き物を数える(同じ動画IDは1回だけ)
  $rssPairVideos = @{}
  $rssSkipped = @{ channel = @{}; sitePlaylist = 0; expired = 0; undated = 0 }
  $rssNow = [datetime]::UtcNow
  $rssOldest = $null
  foreach ($c in @($rssData.candidates)) {
    if ([string]$c.status -ne "pending" -or [string]$c.reviewCategory -ne "series" -or $c.likelyNonGame -eq $true) { continue }
    $sn = [string]$c.streamer; $gn = [string]$c.game
    if (-not $sn -or -not $gn -or -not $c.videoId) { continue }
    $rssDates = $(if ($c.fetchedAt) { $c.fetchedAt } else { @($c.lastSeenAt, $c.firstSeenAt | Where-Object { $_ }) })
    if (-not @($rssDates).Count) { $rssSkipped.undated++; continue }
    $rssAge = Get-RetentionState $rssDates $rssNow
    if ($rssAge.state -eq "expired") { $rssSkipped.expired++; continue }
    if ($rssAge.state -ne "ok") { $rssSkipped.undated++; continue }
    if ($null -eq $rssOldest -or $rssAge.oldest -lt $rssOldest) { $rssOldest = $rssAge.oldest }
    if (-not $channelIdByStreamer.ContainsKey($sn) -or $channelIdByStreamer[$sn] -ne [string]$c.channelId) { $rssSkipped.channel[$sn] = $true; continue }
    $pk = $sn + "`t" + $gn
    if ($sitePairs.ContainsKey($pk)) { $rssSkipped.sitePlaylist++; continue }
    if (-not $rssPairVideos.ContainsKey($pk)) { $rssPairVideos[$pk] = @{} }
    $rssPairVideos[$pk][[string]$c.videoId] = $true
  }
  Add-CycleFetchedAt $rssOldest
  if ($rssSkipped.expired -or $rssSkipped.undated) { Write-Warning ("取得日時のため使わなかった候補: 28日以上 {0}本 / 不明 {1}本" -f $rssSkipped.expired, $rssSkipped.undated) }
  # VTuber単位にまとめる(重複排除)。根拠は続き物の組と本数
  $rssByStreamer = @{}
  foreach ($pk in $rssPairVideos.Keys) {
    $n = $rssPairVideos[$pk].Count
    if ($n -lt $script:RssMinSeriesCount) { continue }
    $sn, $gn = $pk -split "`t", 2
    if (-not $rssByStreamer.ContainsKey($sn)) { $rssByStreamer[$sn] = @{ videos = 0; games = New-Object System.Collections.Generic.List[string] } }
    $rssByStreamer[$sn].videos += $n
    $rssByStreamer[$sn].games.Add("${gn}(${n}本)")
  }
  $poolByName = @{}
  foreach ($p in $selectionPool) { $poolByName[$p.name] = $p }
  $allByName = @{}
  foreach ($p in $candidatesForSelection) { $allByName[$p.name] = $p }
  $rssRanked = New-Object System.Collections.Generic.List[object]
  $rssNotInStreamers = 0; $rssSuppressed = 0
  foreach ($sn in $rssByStreamer.Keys) {
    if (-not $allByName.ContainsKey($sn)) { $rssNotInStreamers++; continue }
    if (-not $poolByName.ContainsKey($sn)) { $rssSuppressed++; continue }
    $p = $poolByName[$sn]
    $rssRanked.Add([PSCustomObject]@{ name = $p.name; youtube = $p.youtube; playlistCount = $p.playlistCount; daysSinceSearch = $p.daysSinceSearch
      rssVideos = $rssByStreamer[$sn].videos; rssGames = $rssByStreamer[$sn].games.Count; evidence = (@($rssByStreamer[$sn].games | Select-Object -First $script:MaxEvidencePerVtuber) -join " / ") })
  }
  $selected = @($rssRanked | Sort-Object @{Expression = { -$_.rssVideos } }, @{Expression = { -$_.rssGames } }, name | Select-Object -First $MaxRssVtubers)
  Write-Output ("    続き物を持つVTuber: {0}名(重複排除後) / 30日以内に探索済みで除外: {1}名 / STREAMERSに無い: {2}名 / チャンネルID不一致で除外: {3}名 / サイトに再生リストがある組の動画: {4}本" -f $rssByStreamer.Count, $rssSuppressed, $rssNotInStreamers, $rssSkipped.channel.Count, $rssSkipped.sitePlaylist)
  Write-Output ("    選定: {0}名(上限 -MaxRssVtubers {1})" -f $selected.Count, $MaxRssVtubers)
  foreach ($s in $selected) {
    Write-Output ("    - {0}: 続き物 {1}本 … {2}" -f $s.name, $s.rssVideos, $s.evidence)
  }
} else {
  $selected = @($selectionPool | Sort-Object playlistCount, @{Expression = { -$_.daysSinceSearch } } | Select-Object -First $MaxVtubers)
}

if ($SelectOnly) {
  # 選定だけを表示して終了する(API呼び出し・探索履歴の更新・候補レポートの作成はしない)
  Write-Output ("  [SelectOnly] 探索対象 {0}名(30日以内に探索済みのVTuberは除外済み):" -f $selected.Count)
  foreach ($s in $selected) {
    $daysLabel = if ($s.daysSinceSearch -eq [double]::MaxValue) { "未探索" } else { "{0:N0}日前に探索" -f $s.daysSinceSearch }
    Write-Output ("    - {0} (既存{1}件、{2})" -f $s.name, $s.playlistCount, $daysLabel)
  }
  Write-Output ""
  Write-Output "=============================="
  Write-Output "SelectOnly: YouTube APIは呼び出していません。本番データ・探索履歴は変更していません"
  Write-Output "=============================="
  exit 0
}

if ($selected.Count -eq 0 -and $usingLiveApi) {
  Write-Output "  探索対象が0件でした(直近${SuppressDays}日以内に対象VTuberが探索済みの可能性)。-Force で再探索するか、対象を増やしてください。"
  Write-Output ""
  Write-Output "=============================="
  Write-Output "本番データは変更していません"
  Write-Output "=============================="
  exit 0
}
Write-Output "  (選定結果はAPI探索/テストモード確定後にまとめて表示します)"
Write-Output ""

# ============================================================
# STEP3: API探索(既存 discover-playlists.ps1 を再利用)
# ============================================================
$rawDir = Join-Path $cycleDir "raw-discover"
# discover-playlists.ps1 は内部で "$scriptDir\$OutFile" のように結合するため、
# -OutFile には絶対パスではなく $scriptDir からの相対パスを渡す必要がある
# (絶対パスを渡すとパス結合が壊れ、コロンがNTFSの代替データストリーム区切りと
# 誤認識されるエラーになることを実機で確認したための対応)。
$rawDirRelative = "reports\playlist-operations\$cycleId\raw-discover"
New-Item -ItemType Directory -Path $rawDir -Force | Out-Null
$allDiscovered = @()
$searchedNames = New-Object System.Collections.Generic.List[string]
$apiCallCount = 0
# APIユニットの使用量(-MaxApiUnits の範囲で数える。失敗した呼び出しも1ユニット)
$apiUnitsUsed = 0
$apiBudgetReached = $false
# streamer名 -> @{ status; errorType; errorDetail }
# 「API探索が成立したVTuber」だけを search-history.json に記録するために使う。
$discoverStatus = @{}

# ---- 探索が成立したかどうかの判定(第5回データ拡充で追加) ----
# discover-playlists.ps1 は各VTuberについて status(success/failed) を返す。
#   success … channels.list / playlists.list が最後まで成功した
#             (取得件数が0件でも「正常に探索した結果0件」なので成立扱い)
#   failed  … API_KEY_INVALID / quota / HTTPエラー / チャンネル解決失敗 /
#             ページング途中での失敗 など、探索そのものが成立しなかった
# status を持たない古い形式のJSONに対しては、channelIdを解決できているかで代替判定する
# (チャンネルIDすら取れていない結果は探索成立とみなさない)。
function Test-DiscoverSucceeded($entry) {
  if ($null -eq $entry) { return $false }
  $hasStatus = $false
  if ($entry.PSObject -and $entry.PSObject.Properties) {
    $hasStatus = @($entry.PSObject.Properties.Name) -contains "status"
  }
  if ($hasStatus -and $entry.status) { return ([string]$entry.status -eq "success") }
  return [bool]$entry.channelId
}

if ($CacheOnly) {
  # 第1段階のみ(APIなし)。STEP2で選定したVTuberぶんのキャッシュだけを探索結果として扱う。
  # -TestDiscoveredJson と違い、選定結果($selected)をそのまま尊重する
  # (-MaxVtubers の上限をキャッシュ利用時にも効かせるため)。
  Write-Output "[STEP3] -CacheOnly: APIを呼び出さず、選定済みVTuberぶんのローカルキャッシュを使用します。"
  Write-Output "  入力: $cacheFullPath"
  if (-not (Test-Path -LiteralPath $cacheFullPath)) {
    Write-Error "ローカルキャッシュが見つかりません: $cacheFullPath  (-CachePath で指定してください)"
    exit 1
  }
  $cacheInput = Confirm-CycleInput $cacheFullPath
  if ($cacheInput.oldest) { Write-Output ("  キャッシュの取得日時: {0}({1:N0}日前)" -f (Format-RetentionUtc $cacheInput.oldest), ([datetime]::UtcNow - $cacheInput.oldest).TotalDays) }
  $cacheAll = Get-Content $cacheFullPath -Raw -Encoding UTF8 | ConvertFrom-Json
  $selectedNameSet = @{}
  foreach ($s in $selected) { $selectedNameSet[$s.name] = $true }
  $allDiscovered = @($cacheAll | Where-Object { $selectedNameSet.ContainsKey($_.streamer) })
  foreach ($e in $allDiscovered) { $searchedNames.Add($e.streamer) }
  # キャッシュに無いVTuberは補わない(推測で結果を作らない)。件数と名前だけを示す
  $cacheMissing = @($selected | Where-Object { -not ($searchedNames -contains $_.name) } | ForEach-Object { $_.name })
  if ($cacheMissing.Count -gt 0) {
    Write-Output ("  キャッシュ無し: {0}名 ({1})。APIで探索しないと結果はありません。" -f $cacheMissing.Count, ($cacheMissing -join ", "))
  }
} elseif (-not $usingLiveApi) {
  Write-Output "[STEP3] テストモード(-TestDiscoveredJson指定): APIを呼び出さず既存JSONを使用します。"
  [void](Confirm-CycleInput $testFullPath)
  $allDiscovered = Get-Content $testFullPath -Raw -Encoding UTF8 | ConvertFrom-Json
  foreach ($e in $allDiscovered) { $searchedNames.Add($e.streamer) }
  # テストモードではSTEP2の選定結果ではなく、実際にテストJSONに含まれる
  # streamerで表示・履歴を揃える(選定リストとテストデータの不一致を防ぐため)。
  $selected = @($searchedNames | Select-Object -Unique | ForEach-Object {
    $n = $_
    $yt = ""
    foreach ($o in $streamerObjs) { if ((Field $o "name") -eq $n) { $yt = Field $o "youtube"; break } }
    [PSCustomObject]@{ name = $n; youtube = $yt; playlistCount = $(if ($playlistCountByStreamer.ContainsKey($n)) { $playlistCountByStreamer[$n] } else { 0 }); daysSinceSearch = [double]::MaxValue }
  })
} else {
  Write-Output ("[STEP3] discover-playlists.ps1でAPI探索しています(APIユニット上限 {0})..." -f $MaxApiUnits)
  $i = 0
  foreach ($s in $selected) {
    $i++
    # 残りのユニットを discover-playlists.ps1 に渡し、その範囲だけで探索させる
    $remainingUnits = $MaxApiUnits - $apiUnitsUsed
    if ($remainingUnits -lt 1) {
      $apiBudgetReached = $true
      Write-Warning ("  APIユニットの上限({0})に達したため探索を止めました。残り {1}名は探索していません(探索履歴に記録しません)。" -f $MaxApiUnits, ($selected.Count - $i + 1))
      break
    }
    $outRelative = "$rawDirRelative\discover-$i.json"
    $out = Join-Path $rawDir "discover-$i.json"
    try {
      $output = & powershell.exe -NoProfile -File $discoverScript -Streamer $s.name -OutFile $outRelative -MaxApiUnits $remainingUnits 2>&1 | Out-String
      $safe = Get-RedactedMessage $output
      # 使ったユニット数は discover-playlists.ps1 の「API_UNITS_USED=n」を読む。読めない場合は
      # 渡した残りをすべて使ったものとして数える(上限を確実に守るため、少なく見積もらない)
      $unitsMatch = [regex]::Match($output, 'API_UNITS_USED=(\d+)')
      $apiUnitsUsed += $(if ($unitsMatch.Success) { [Math]::Min([int]$unitsMatch.Groups[1].Value, $remainingUnits) } else { $remainingUnits })
      $lastLine = ($safe.Trim() -split "`n" | Where-Object { $_ -notmatch '^API_UNITS_USED=' } | Select-Object -Last 1)
      Write-Output ("  [{0}/{1}] {2}: {3}" -f $i, $selected.Count, $s.name, $lastLine)
      $apiCallCount++
      if (Test-Path $out) {
        $data = Get-Content $out -Raw -Encoding UTF8 | ConvertFrom-Json
        $allDiscovered += $data
        foreach ($entry in @($data)) {
          if ($entry.streamer -ne $s.name) { continue }
          if (Test-DiscoverSucceeded $entry) {
            $searchedNames.Add($s.name)
            $discoverStatus[$s.name] = @{ status = "success"; errorType = ""; errorDetail = "" }
          } else {
            $et = if ($entry.errorType) { [string]$entry.errorType } else { "DISCOVER_FAILED" }
            $ed = if ($entry.errorDetail) { Get-RedactedMessage ([string]$entry.errorDetail) } else { "" }
            $discoverStatus[$s.name] = @{ status = "failed"; errorType = $et; errorDetail = $ed }
            Write-Warning ("  [{0}] API探索が成立しませんでした[{1}] {2} … 探索履歴には記録しません(30日再探索抑制の対象外)" -f $s.name, $et, $ed)
          }
        }
        if (-not $discoverStatus.ContainsKey($s.name)) {
          $discoverStatus[$s.name] = @{ status = "failed"; errorType = "NO_RESULT_ENTRY"; errorDetail = "discover結果に該当streamerのエントリがありません" }
          Write-Warning ("  [{0}] discover結果に該当エントリがありません … 探索履歴には記録しません" -f $s.name)
        }
      } else {
        $discoverStatus[$s.name] = @{ status = "failed"; errorType = "NO_OUTPUT_FILE"; errorDetail = "discover-playlists.ps1 の出力ファイルが作成されませんでした" }
        Write-Warning ("  [{0}] discover出力ファイルがありません … 探索履歴には記録しません" -f $s.name)
      }
    } catch {
      $msg = Get-RedactedMessage $_.Exception.Message
      # 何ユニット使ったか分からないため、渡した残りをすべて使ったものとして数える(以降のAPI呼び出しはしない)
      $apiUnitsUsed = $MaxApiUnits
      $discoverStatus[$s.name] = @{ status = "failed"; errorType = "DISCOVER_INVOCATION_FAILED"; errorDetail = $msg }
      Write-Warning ("  [{0}] 取得失敗: {1} … 探索履歴には記録しません" -f $s.name, $msg)
    }
    # API の利用枠超過・キー不正は、残りのVTuberを探索しても同じ失敗になるだけなので、ここで止める
    # (止めたVTuberは探索履歴に記録しないため、次回以降も探索対象に戻る)。
    # -MaxApiUnits の上限に達した場合(API_BUDGET_EXCEEDED)も、ここで正常に止める
    if ($discoverStatus.ContainsKey($s.name) -and $discoverStatus[$s.name].errorType -eq "API_BUDGET_EXCEEDED") { $apiBudgetReached = $true }
    if ($discoverStatus.ContainsKey($s.name) -and @("QUOTA_ERROR", "API_KEY_INVALID", "API_BUDGET_EXCEEDED") -contains $discoverStatus[$s.name].errorType) {
      Write-Warning ("  API探索を停止しました[{0}]。残り {1}名は探索していません。" -f $discoverStatus[$s.name].errorType, ($selected.Count - $i))
      break
    }
  }
  $failedNames = @($discoverStatus.Keys | Where-Object { $discoverStatus[$_].status -ne "success" })
  if ($failedNames.Count -gt 0) {
    Write-Output ("  ※ API探索が成立しなかったVTuber: {0}名 ({1})。search-history.json には記録しないため、次回以降も探索対象になります。" -f $failedNames.Count, ($failedNames -join ", "))
  }
}

$selectionLabel = if ($Strategy -eq "Game") {
  "不足ゲームにキャッシュ内の未登録playlistが一致した順"
} elseif ($RssCandidatesJson) {
  "RSSの続き物(サイト未登録の組)の本数が多い順"
} else {
  "既存再生リスト件数の少ない順・未探索/長期未探索を優先。テストモード時は入力JSONのstreamerに合わせて表示"
}
Write-Output ("  対象{0}名({1}):" -f $selected.Count, $selectionLabel)
foreach ($s in $selected) {
  $daysLabel = if ($s.daysSinceSearch -eq [double]::MaxValue) { "未探索" } else { "{0:N0}日前に探索" -f $s.daysSinceSearch }
  Write-Output ("    - {0} (既存{1}件、{2})" -f $s.name, $s.playlistCount, $daysLabel)
}
Write-Output ""

$mergedPath = Join-Path $cycleDir "discovered-merged.json"
($allDiscovered | ConvertTo-Json -Depth 8) | Set-Content -Path $mergedPath -Encoding UTF8
$totalPlaylistsFound = ($allDiscovered | ForEach-Object { $_.playlists.Count } | Measure-Object -Sum).Sum
if (-not $totalPlaylistsFound) { $totalPlaylistsFound = 0 }

# ============================================================
# STEP4-7: 候補抽出・重複チェック・ゲーム照合・自動分類
#   (既存 match-playlist-candidates.ps1 をそのまま再利用。判定ロジックの
#    二重実装はしていない)
# ============================================================
# ---- 前処理: 人間確認で reject 確定済みのplaylistを入力から間引く ----
#   判定ロジック(match-playlist-candidates.ps1 / resolve-game-id.ps1)には触れず、
#   「既知rejectを入力から除く」だけの独立した前処理として適用する。
#   rejected-playlists.json が無い環境では何も除外せず従来どおり動く。
$filteredPath = $mergedPath
$pairRejectPath = Join-Path $cycleDir "rejected-pairs.json"
if (Test-Path $filterScript) {
  Write-Output "[STEP4-0] 既知reject playlistを除外しています(前処理)..."
  $filteredPath = Join-Path $cycleDir "discovered-filtered.json"
  & powershell.exe -NoProfile -File $filterScript -DiscoveredJson $mergedPath -OutJson $filteredPath -PairReport $pairRejectPath |
    ForEach-Object { Write-Output ("  " + $_) }
  if (-not (Test-Path $filteredPath)) { $filteredPath = $mergedPath }
}

Write-Output "[STEP4-7] match-playlist-candidates.ps1で照合・分類しています..."
$candidatesJsonPath = Join-Path $cycleDir "candidates.json"
& powershell.exe -NoProfile -File $matchScript -DiscoveredJson $filteredPath -Json $candidatesJsonPath | Out-Null
$matchReport = Get-Content $candidatesJsonPath -Raw -Encoding UTF8 | ConvertFrom-Json
$allCandidates = @($matchReport.candidates)

# ---- 前処理の後段: scope=game-assignment の除外(playlistId+game の組だけ落とす) ----
#   同じplaylistの別ゲームへの一致は候補として残すため、候補生成後に適用する。
if (Test-Path $pairRejectPath) {
  $pairRaw = Get-Content $pairRejectPath -Raw -Encoding UTF8 | ConvertFrom-Json
  $pairKeys = @{}
  foreach ($p in @($pairRaw)) { if ($p.playlistId -and $p.game) { $pairKeys["$($p.playlistId)|$($p.game)"] = $true } }
  if ($pairKeys.Count -gt 0) {
    $beforePair = $allCandidates.Count
    $allCandidates = @($allCandidates | Where-Object { -not $pairKeys.ContainsKey("$($_.playlistId)|$($_.game)") })
    $droppedPair = $beforePair - $allCandidates.Count
    if ($droppedPair -gt 0) { Write-Output ("  既知reject(ゲーム割当)を候補から除外: {0} 件" -f $droppedPair) }
  }
}

# HIGH/MEDIUM/LOW を A(import-ready)/B(manual-review)/C(reject) へ対応付ける。
# 判定基準を緩める余地を無くすため、A判定は「confidence=HIGHのみ」に限定する
# (HIGH自体が「公式channel一致・曖昧一致なし・非ゲーム語なし・itemCount>0」を
#  既に満たした場合にのみ付与される値のため、ここでの再判定は行わない)。
$importReady = @($allCandidates | Where-Object { $_.confidence -eq "HIGH" })
$reject = @($allCandidates | Where-Object { $_.likelyNonGame -eq $true })
$manualReview = @($allCandidates | Where-Object { $_.confidence -ne "HIGH" -and $_.likelyNonGame -ne $true })

Write-Output ("  発見playlist(全チャンネル合計): {0}" -f $totalPlaylistsFound)
Write-Output ("  新規候補: {0}  import-ready: {1}  manual-review: {2}  reject: {3}" -f $allCandidates.Count, $importReady.Count, $manualReview.Count, $reject.Count)
Write-Output ""

# ============================================================
# manual-review向け: 代表動画タイトルの取得(既定ON、上限あり)
# ============================================================
$videoSamples = @{}
if ($FetchVideoSamples -and $usingLiveApi -and $manualReview.Count -gt 0) {
  $fetchCount = [Math]::Min($manualReview.Count, $script:MaxVideoSampleCalls)
  Write-Output ("[補足] manual-review候補{0}件について代表動画タイトルを取得しています(上限{1}件)..." -f $manualReview.Count, $script:MaxVideoSampleCalls)
  $n = 0
  foreach ($c in $manualReview) {
    if ($n -ge $fetchCount) { break }
    # playlistItems.list も1ユニット。上限を超えるなら呼び出さずに止める(取得済みの分は使う)
    if (($apiUnitsUsed + 1) -gt $MaxApiUnits) {
      $apiBudgetReached = $true
      Write-Warning ("  APIユニットの上限({0})に達したため、代表動画タイトルの取得を止めました({1}件取得済み)。" -f $MaxApiUnits, $n)
      break
    }
    $n++
    # 失敗した呼び出しも消費として数えるため、呼び出す前に数える
    $apiUnitsUsed++
    try {
      $url = "https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=$($c.playlistId)&maxResults=5&key=$apiKey"
      $resp = Invoke-RestMethod -Uri $url -Method Get -ErrorAction Stop
      $videoSamples[$c.playlistId] = @($resp.items | ForEach-Object { $_.snippet.title })
      $apiCallCount++
    } catch {
      Write-Warning ("  動画タイトル取得失敗({0}): {1}" -f $c.playlistId, (Get-RedactedMessage $_.Exception.Message))
      $videoSamples[$c.playlistId] = @()
    }
  }
  Write-Output ""
}

# ============================================================
# STEP10: dry-run(import-readyのみ。隔離コピー、既存validate-data.ps1を再利用)
# ============================================================
$dryRunPass = $true
$dryRunErrorCount = 0
if ($importReady.Count -gt 0) {
  Write-Output "[STEP10] import-ready候補についてdry-runしています(隔離コピー、production未変更)..."
  $dryDir = Join-Path ([System.IO.Path]::GetTempPath()) ("vgame-cycle-dryrun-" + [Guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Path $dryDir -Force | Out-Null
  Copy-Item $corePath (Join-Path $dryDir "data-core.js")
  Copy-Item $playlistsPath (Join-Path $dryDir "data-playlists.js")
  Copy-Item $validateScript (Join-Path $dryDir "validate-data.ps1")

  $dryPlaylistsPath = Join-Path $dryDir "data-playlists.js"
  $lines = [System.IO.File]::ReadAllLines($dryPlaylistsPath, [System.Text.Encoding]::UTF8)
  $closeIdx = -1
  for ($i = 0; $i -lt $lines.Length; $i++) { if ($lines[$i].Trim() -eq "];") { $closeIdx = $i; break } }

  # ジャンルは GAMES[].genre が正(QUALITY-13F-3B)。未分類は genre を書かない。不正・未登録も書かず、下の検証で ERROR になる。
  . (Join-Path $scriptDir "game-genre.ps1")
  $genreTable = New-GameGenreTable $corePath
  $genreReview = New-Object System.Collections.Generic.List[object]

  $block = New-Object System.Collections.Generic.List[string]
  $seq = 0
  foreach ($c in $importReady) {
    $seq++
    $genreInfo = Get-GameGenreInfo $genreTable $c.game
    if ($genreInfo.status -cne "classified") {
      $genreReview.Add((New-GenreReviewEntry $genreInfo))
      if (-not (Test-GameGenreRegistrable $genreInfo)) { Write-Warning ("  " + (Get-GameGenreProblem $genreInfo)) }
    }
    $block.Add("  {")
    $block.Add('    id: "dryrun-' + $cycleId + '-' + $seq + '",')
    $block.Add('    title: "' + ($c.title -replace '"', '\"') + '",')
    $block.Add('    streamer: "' + ($c.streamer -replace '"', '\"') + '",')
    $block.Add('    game: "' + ($c.game -replace '"', '\"') + '",')
    if ($genreInfo.genre) { $block.Add('    genre: "' + $genreInfo.genre + '",') }
    $block.Add('    playlistId: "' + $c.playlistId + '",')
    $block.Add('    videoCount: ' + [int]$c.itemCount + ',')
    $block.Add('    addedDate: "' + (Get-Date).ToString("yyyy-MM-dd") + '",')
    $block.Add("  },")
  }
  $newLines = $lines[0..($closeIdx - 1)] + $block.ToArray() + $lines[$closeIdx..($lines.Length - 1)]
  [System.IO.File]::WriteAllLines($dryPlaylistsPath, $newLines, (New-Object System.Text.UTF8Encoding($false)))

  $dryResultPath = Join-Path $cycleDir "dryrun-result.json"
  Push-Location $dryDir
  try {
    & powershell.exe -NoProfile -File ".\validate-data.ps1" -Json $dryResultPath | Out-Null
  } finally {
    Pop-Location
  }
  $dryResult = Get-Content $dryResultPath -Raw -Encoding UTF8 | ConvertFrom-Json
  $dryRunErrorCount = 0
  foreach ($p in $dryResult.errors.PSObject.Properties) { $dryRunErrorCount += [int]$p.Value }
  $dryRunPass = ($dryRunErrorCount -eq 0)
  Remove-Item -Recurse -Force $dryDir

  Write-Output ("  dry-run結果: 再生リスト{0}件(投入想定) / ERROR {1}" -f $dryResult.playlistCount, $dryRunErrorCount)
  if ($genreReview.Count -gt 0) {
    $genreReviewPath = Join-Path $cycleDir "genre-review.json"
    try {
      [void](Update-GenreReviewFile $genreReviewPath $genreReview.ToArray())
      Write-Output ("  ジャンルが確定していないゲームあり(genre は省略)。要確認の記録: {0}" -f $genreReviewPath)
    } catch {
      # 記録に失敗しても巡回のレポートは残す。対象は黙って捨てず、ここに出す
      Write-Warning ("  要確認の記録を保存できませんでした。次のゲームを手で控えてください: {0} / {1}" -f (@($genreReview | ForEach-Object { $_.game } | Select-Object -Unique) -join ", "), $_.Exception.Message)
    }
  }
  if (-not $dryRunPass) {
    Write-Warning "  dry-runでERRORを検出したため、import-ready候補はレポート上そのまま提示しますが、production投入には使用しないでください。"
  }
} else {
  Write-Output "[STEP10] import-ready候補が0件のため、dry-runはスキップしました。"
}
Write-Output ""

# ============================================================
# STEP9/11: レポート保存
# ============================================================
$modeLabel = if ($usingLiveApi) { "live-api" } elseif ($CacheOnly) { "cache-only(no-api)" } else { "test-mode(no-api)" }
$summary = [ordered]@{
  cycleId            = $cycleId
  generatedAt        = (Get-Date).ToString("yyyy-MM-ddTHH:mm:sszzz")
  strategy           = $Strategy.ToLowerInvariant()
  mode               = $modeLabel
  # ---- Strategy=game の選定内訳(Vtuber strategyでは0/空) ----
  insufficientGamesChecked = $insufficientGamesChecked
  insufficientThreshold    = $insufficientThresholdUsed
  cacheMatches             = $cacheMatchCount
  vtubersSelectedFromGames = $vtubersSelectedFromGames
  cachePath                = $(if ($Strategy -eq "Game") { $CachePath } else { "" })
  gameStrategyEvidence     = $(if ($Strategy -eq "Game") {
      @($selected | ForEach-Object { [ordered]@{ streamer = $_.name; insufficientGamesMatched = $_.anyGameCount; highCandidates = $_.highCount; mediumCandidates = $_.medCount; evidence = $_.evidence } })
    } else { @() })
  # ---- -RssCandidatesJson 指定時の選定内訳(未指定なら空) ----
  rssCandidatesJson  = $(if ($RssCandidatesJson) { $RssCandidatesJson } else { "" })
  rssStrategyEvidence = $(if ($RssCandidatesJson) {
      @($selected | ForEach-Object { [ordered]@{ streamer = $_.name; seriesVideos = $_.rssVideos; seriesGames = $_.rssGames; evidence = $_.evidence } })
    } else { @() })
  targetVtubers      = @($selected | ForEach-Object { $_.name })
  # ---- API探索の成否(第5回データ拡充で追加) ----
  # failed のVTuberは search-history.json に記録されないため、
  # 30日再探索抑制の対象にはならない(次回以降も探索対象に戻る)。
  discoverResults    = @($selected | ForEach-Object {
      $st = if ($discoverStatus.ContainsKey($_.name)) { $discoverStatus[$_.name] } else { @{ status = $(if ($usingLiveApi) { "not-searched" } else { "no-api" }); errorType = ""; errorDetail = "" } }
      [ordered]@{ streamer = $_.name; status = $st.status; errorType = $st.errorType; errorDetail = $st.errorDetail }
    })
  discoverFailedCount = @($selected | Where-Object { $discoverStatus.ContainsKey($_.name) -and $discoverStatus[$_.name].status -ne "success" }).Count
  playlistsFound     = $totalPlaylistsFound
  newCandidates      = $allCandidates.Count
  importReadyCount   = $importReady.Count
  manualReviewCount  = $manualReview.Count
  rejectCount        = $reject.Count
  dryRunPass         = $dryRunPass
  dryRunErrorCount   = $dryRunErrorCount
  preAudit           = [ordered]@{ games = $preAudit.totals.games; streamers = $preAudit.totals.streamers; playlists = $preAudit.totals.playlists; errorTotal = $preAudit.errorTotal }
  apiCallsUsed       = $apiCallCount
  apiCallsUsedApprox = $apiCallCount   # 旧キー(既存レポートとの互換のため残す)
  apiUnitsUsed       = $apiUnitsUsed   # 使ったAPIユニット数(失敗した呼び出しを含む。読めなかった分は上限まで数える)
  maxApiUnits        = $MaxApiUnits
  apiBudgetReached   = $apiBudgetReached
  searchListUsed     = $false          # search.listによるYouTube全体検索は実装していない
  productionChanged  = $false
}
($summary | ConvertTo-Json -Depth 6) | Set-Content -Path (Join-Path $cycleDir "summary.json") -Encoding UTF8

$classification = [ordered]@{
  importReady   = $importReady
  manualReview  = $manualReview
  reject        = $reject
}
($classification | ConvertTo-Json -Depth 8) | Set-Content -Path (Join-Path $cycleDir "classification.json") -Encoding UTF8

# manual-review.md (人間が読みやすい形式)
$md = New-Object System.Collections.Generic.List[string]
$md.Add("# manual-review候補 ($cycleId)")
$md.Add("")
$md.Add("production未反映。人間による確認・判断が必要な候補一覧です。")
$md.Add("")
if ($manualReview.Count -eq 0) {
  $md.Add("該当なし。")
} else {
  $n = 0
  foreach ($c in $manualReview) {
    $n++
    $md.Add("## $n. $($c.streamer) / $($c.game)")
    $md.Add("")
    $md.Add("- playlistタイトル: $($c.title)")
    $md.Add("- playlist ID: $($c.playlistId)")
    $md.Add("- playlist URL: $($c.playlistUrl)")
    $md.Add("- itemCount: $($c.itemCount)")
    $md.Add("- confidence: $($c.confidence)")
    $md.Add("- manual-review理由: $($c.warning)")
    if ($videoSamples.ContainsKey($c.playlistId) -and $videoSamples[$c.playlistId].Count -gt 0) {
      $md.Add("- 代表動画タイトル:")
      foreach ($t in $videoSamples[$c.playlistId]) { $md.Add("  - $t") }
    } else {
      $md.Add("- 代表動画タイトル: (未取得。手動確認するか -FetchVideoSamples を有効にして再実行してください)")
    }
    $md.Add("")
  }
}
$md -join "`n" | Set-Content -Path (Join-Path $cycleDir "manual-review.md") -Encoding UTF8

# 途中の取得結果のうち、ほかのファイルと重複するものは残さない(残すのは照合に使った1つだけ)
foreach ($f in @(Get-ChildItem -LiteralPath $rawDir -File -Filter "discover-*.json")) { Remove-Item -LiteralPath $f.FullName -Force }
if (-not @(Get-ChildItem -LiteralPath $rawDir -Force).Count) { Remove-Item -LiteralPath $rawDir -Force }
if ($filteredPath -ne $mergedPath) { Remove-Item -LiteralPath $mergedPath -Force }

# ============================================================
# STEP3(探索履歴)の更新
#   テストモード(-TestDiscoveredJson)では実際の探索を行っていないため、
#   履歴を汚さないよう更新をスキップする。
# ============================================================
if (-not $usingLiveApi) {
  $noApiReason = if ($CacheOnly) { "-CacheOnly(API呼び出しゼロ)" } else { "テストモード" }
  Write-Output "[補足] ${noApiReason}のため探索履歴(search-history.json)は更新していません(30日再探索抑制にも影響しません)。"
  Write-Output ""
}
if ($usingLiveApi) {
if (-not (Test-Path $opsDir)) { New-Item -ItemType Directory -Path $opsDir -Force | Out-Null }
$historyArr = @()
# 注意: @(Get-Content ... | ConvertFrom-Json) は、Windows PowerShell 5.1では
# ConvertFrom-Jsonが返す配列そのものが1個のパイプライン要素として渡されるため、
# @() で二重にラップされ [ [6要素配列] ] のような壊れた構造になることを実機で確認した。
# そのため @() を付けず、foreach側でスカラー/配列どちらも安全に扱う。
if (Test-Path $historyPath) {
  $parsed = Get-Content $historyPath -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($null -ne $parsed) { $historyArr = $parsed }
}
$historyList = New-Object System.Collections.Generic.List[object]
foreach ($h in $historyArr) {
  # 過去の不具合で壊れた形式(value/Countプロパティを持つラッパー)が万一残っていた場合の保険
  if ($h.PSObject.Properties.Name -contains "value" -and $h.PSObject.Properties.Name -contains "Count" -and -not ($h.PSObject.Properties.Name -contains "streamerName")) {
    foreach ($inner in $h.value) { $historyList.Add($inner) }
    continue
  }
  # 再探索の抑制に使わなくなった古い行(30日と -SuppressDays の長い方を過ぎたもの)は残さない
  $searchedAt = ConvertTo-RetentionUtc $h.lastSearchedAt
  if ($null -ne $searchedAt -and ([datetime]::UtcNow - $searchedAt).TotalDays -gt [Math]::Max(30, $SuppressDays)) { continue }
  $historyList.Add($h)
}

$historyRecorded = New-Object System.Collections.Generic.List[string]
$historySkipped = New-Object System.Collections.Generic.List[string]
foreach ($s in $selected) {
  # API探索が成立しなかったVTuberは「探索済み」として記録しない。
  # 記録してしまうと lastSearchedAt が更新され、実際には探索できていないのに
  # 30日間再探索対象から外れてしまうため(第5回データ拡充で修正)。
  if (-not ($discoverStatus.ContainsKey($s.name) -and $discoverStatus[$s.name].status -eq "success")) {
    $et = if ($discoverStatus.ContainsKey($s.name)) { $discoverStatus[$s.name].errorType } else { "NOT_SEARCHED" }
    $historySkipped.Add(("{0}({1})" -f $s.name, $et))
    continue
  }
  $historyRecorded.Add($s.name)
  $streamerCandidates = @($allCandidates | Where-Object { $_.streamer -eq $s.name })
  $existing = $historyList | Where-Object { $_.streamerName -eq $s.name } | Select-Object -First 1
  $entry = [ordered]@{
    streamerName     = $s.name
    channelUrl       = $s.youtube
    lastSearchedAt   = (Get-Date).ToString("yyyy-MM-ddTHH:mm:sszzz")
    playlistsFound   = @($allDiscovered | Where-Object { $_.streamer -eq $s.name } | ForEach-Object { $_.playlists.Count } | Measure-Object -Sum).Sum
    newCandidates    = $streamerCandidates.Count
    importReadyCount = @($streamerCandidates | Where-Object { $_.confidence -eq "HIGH" }).Count
    manualReviewCount = @($streamerCandidates | Where-Object { $_.confidence -ne "HIGH" -and $_.likelyNonGame -ne $true }).Count
    rejectCount      = @($streamerCandidates | Where-Object { $_.likelyNonGame -eq $true }).Count
    searchMethod     = "discover-playlists.ps1(official-channel)"
    strategy         = $Strategy.ToLowerInvariant()
    apiUsed          = $usingLiveApi
    cycleId          = $cycleId
  }
  if ($existing) { $historyList.Remove($existing) | Out-Null }
  $historyList.Add([PSCustomObject]$entry)
}
($historyList | ConvertTo-Json -Depth 6) | Set-Content -Path $historyPath -Encoding UTF8
Write-Output ("[履歴] search-history.json に記録: {0}名 ({1})" -f $historyRecorded.Count, $(if ($historyRecorded.Count -gt 0) { $historyRecorded -join ", " } else { "なし" }))
if ($historySkipped.Count -gt 0) {
  Write-Output ("[履歴] 探索が成立しなかったため未記録: {0}名 ({1})" -f $historySkipped.Count, ($historySkipped -join ", "))
}
Write-Output ""
}

# ============================================================
# STEP12: 最終コンソール表示
# ============================================================
Write-Output "=============================="
Write-Output "ぶいゲー 定常データ拡充"
Write-Output "=============================="
Write-Output ""
Write-Output "strategy："
Write-Output "  $($Strategy.ToLowerInvariant())  (mode: $modeLabel)"
Write-Output ""
if ($Strategy -eq "Game") {
  Write-Output "不足ゲーム確認数(<= $insufficientThresholdUsed 件)："
  Write-Output "  $insufficientGamesChecked"
  Write-Output ""
  Write-Output "キャッシュ再照合の候補数："
  Write-Output "  $cacheMatchCount"
  Write-Output ""
}
Write-Output "探索VTuber："
Write-Output "  $($selected.Count)"
Write-Output ""
Write-Output "発見playlist："
Write-Output "  $totalPlaylistsFound"
Write-Output ""
Write-Output "新規候補："
Write-Output "  $($allCandidates.Count)"
Write-Output ""
Write-Output "import-ready："
Write-Output "  $($importReady.Count)"
Write-Output ""
Write-Output "manual-review："
Write-Output "  $($manualReview.Count)"
Write-Output ""
Write-Output "reject："
Write-Output "  $($reject.Count)"
Write-Output ""
Write-Output "dry-run："
Write-Output "  $(if ($importReady.Count -eq 0) { 'N/A(import-ready 0件)' } elseif ($dryRunPass) { 'PASS' } else { 'FAIL' })"
Write-Output ""
Write-Output "API呼び出し回数："
Write-Output "  $apiCallCount  (search.listによるYouTube全体検索: 未使用)"
Write-Output "APIユニット使用量："
Write-Output ("  {0} / 上限 {1}{2}" -f $apiUnitsUsed, $MaxApiUnits, $(if ($apiBudgetReached) { "(上限に達したため途中で止めました)" } else { "" }))
Write-Output ""
Write-Output "audit："
Write-Output "  ERROR $($preAudit.errorTotal)(実行前。本番は今回変更していません)"
Write-Output ""
Write-Output "レポート："
Write-Output "  $cycleDir"
$cycleAge = Get-RetentionState $cycleFetchedAt.ToArray() ([datetime]::UtcNow)
if ($cycleAge.oldest) { Write-Output "  使用期限: $(Format-RetentionUtc $cycleAge.oldest.AddDays($script:RetentionDays))(取得から28日。過ぎたら使わず、次の開始時か prune-local-reports.ps1 -Apply で削除)" }
Write-Output ""
Write-Output "=============================="
Write-Output "本番データは変更していません"
Write-Output "人間確認を行ってください"
Write-Output "=============================="
Write-Output ""
Write-Output "人間確認後に data-playlists.js へ追記したら、そのあとで次を実行してください："
Write-Output "  .\refresh-playlist-meta.ps1 -OnlyMissing"
Write-Output "  追記した再生リストの updatedDate / thumbnailUrl をその場で取得します(数件なら数unit)。"
Write-Output "  実行しない場合、その再生リストは翌日の定期更新(GitHub Actions)で埋まるまでの間、"
Write-Output "  トップページの「最近更新された再生リスト」に実際の更新日ではなくサイト追加日で並びます。"
