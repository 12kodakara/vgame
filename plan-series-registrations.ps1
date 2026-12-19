<#
.SYNOPSIS
  専用再生リストなしの連続実況(同じVTuber×ゲームの実況まとめ)の登録候補を、収集済みの候補から生成・分類・優先順位付けし、
  人の承認を経た分だけ data-standalone.js 形式の登録案にする(DISCOVER-188B)。読み取り専用: 本番の登録データ・rss-state・playlist-state には書き込まない。

.DESCRIPTION
  入力(すべて読み取り専用):
    -RssCandidatesPath  単発実況の候補ファイル(rss-state の discovered-standalone-rss.json と同じ形式の JSON。status = pending の候補だけを対象にする。held / rejected / registered は対象外)
    -DataDir            data-standalone.js / data-playlists.js / streamer-channel-ids.json のあるフォルダ(既定はこのスクリプトのフォルダ)
    -PlaylistStateDir   playlist-state(巡回状態 playlist-crawl-state.json だけ。Git。任意。無い・不正なときは「再生リストの確認が未完了」として扱う)
    -PlaylistCacheDir   期限付きの保存先(playlist-discovery-store.json。DISCOVER-187F-E)。再生リストの候補・未登録ゲーム候補・タイトルと、チャンネルごとの取得完了日時を、ここからだけ読む。
                        取得日時から29日以内のものだけ使う。保存先が無い・不正・期限切れのときは、同名の再生リストがあるか判定できないので「確認未完了」(登録可能にしない)
    -PlaylistVideoMapPath / -VerifiedVideosPath  再生リスト収録動画の対応表(186B 形式)/ 公開状態を確認済みの動画ID(任意)

  動画を「同じVTuber×ゲーム」ごとに、さらに種類(通常 / 大会・コラボ・企画 / 版違い=リメイク・DLC・RTA・2周目 など)ごとのグループに分け、
  動画本数だけでは判定せず、話数表記・共通の見出し・投稿日・ゲーム名の一致・既存登録を根拠にして分類する(判定ルール series-rules-2)。
    A1 新規連続実況(話数表記あり) / A2 新規まとめ型(話数表記なし。根拠を記録) / B 既存 multi への追加 /
    C1 再生リスト優先 / C2 更新が止まった再生リスト(別シリーズの可能性。separateSeriesFrom が必要) / D 単発 / E 保留(理由コード) / F 対象外
  通常実況と大会・コラボ・版違いは別のグループ(別の multi)になり、混在させない。判断が難しいものは E にする。

  審査記録(-DecisionsPath): グループごとの審査状態(unreviewed / approved / held / rejected / registered)を専用ファイルで管理する。
    再実行しても過去の判断は上書きしない。動画が増減したグループは needsRecheck を立てて再確認を求める。held / rejected は自動で戻さない。
  優先順位(priorityScore)は確認の順番であって、承認ではない。30日以上経過した候補は削除せず、経過が長いほど優先度を上げる。

  -Action:
    plan   既定。分類・優先順位付けを行い、-OutDir に plan.json / plan.tsv / summary.json を出力する(-SaveDecisions のときだけ審査記録を保存)
    decide 審査記録に判断(-Decision approve|hold|reject|reset と -GroupId と -Reason)を保存する(approve できるのは A1 / A2 / B / D と、C2(-PlaylistCheckedAt 付き))
    emit   approved で、再確認が不要で、再生リスト・公開状態の確認が済んだグループだけから、登録案(新規 multi / 既存 multi への追加)を -OutDir に出力する
  本番の data-standalone.js へは書き込まない(登録案をリポジトリ外に出すだけ)。API は使わない。
#>
param(
  [Parameter(Mandatory = $true)][string]$RssCandidatesPath,
  [string]$DataDir = "",
  [string]$PlaylistStateDir = "",
  [string]$PlaylistCacheDir = "",
  [string]$PlaylistVideoMapPath = "",
  [string]$VerifiedVideosPath = "",
  [string]$DecisionsPath = "",
  [switch]$SaveDecisions,
  [string]$OutDir = "",
  [ValidateSet("plan", "decide", "emit")][string]$Action = "plan",
  [string]$GroupId = "",
  [ValidateSet("", "approve", "hold", "reject", "reset", "registered")][string]$Decision = "",
  [string[]]$RegisteredEntryIds = @(),
  [string]$Reason = "",
  [string]$PlaylistCheckedAt = "",
  [string]$Evidence = "",
  [string[]]$ApprovedVideoIds = @(),
  [switch]$ConfirmSameGame,
  [switch]$ConfirmSameStreamer,
  [switch]$ConfirmSameSeries,
  [string]$Now = "",
  [string]$Today = ""
)

$ErrorActionPreference = "Stop"
$script:RuleVersion = "series-rules-2"
if (-not $DataDir) { $DataDir = $PSScriptRoot }
$utf8 = New-Object System.Text.UTF8Encoding($false)
$inv = [Globalization.CultureInfo]::InvariantCulture
$script:Warnings = New-Object System.Collections.Generic.List[string]
. (Join-Path $PSScriptRoot "standalone-matching.ps1")

function Stop-Plan([string]$msg) { Write-Output "[安全停止] $msg"; exit 1 }

# ---- 道具 ----
if ($Now) { $nowDto = [DateTimeOffset]::Parse($Now, $inv, [Globalization.DateTimeStyles]::AssumeUniversal) } else { $nowDto = [DateTimeOffset]::UtcNow }
$nowStr = $nowDto.UtcDateTime.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'")
if (-not $Today) { $Today = $nowDto.ToOffset([TimeSpan]::FromHours(9)).ToString("yyyy-MM-dd", $inv) }
$todayDate = [datetime]::ParseExact($Today, "yyyy-MM-dd", $inv)
function Get-Str($v) { if ($null -eq $v) { return "" } return [string]$v }
function Get-Int($v) { $n = 0; if ($null -ne $v -and [int]::TryParse([string]$v, [ref]$n)) { return $n } return 0 }
function Get-Stamp($v) {
  if ($null -eq $v) { return "" }
  if ($v -is [datetime]) { return $v.ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss'Z'") }
  return [string]$v
}
function ConvertFrom-JsonText([string]$text) {
  $text = $text.TrimStart([char]0xFEFF)
  if ($PSVersionTable.PSVersion.Major -ge 7 -and (Get-Command ConvertFrom-Json).Parameters.ContainsKey("DateKind")) { return ($text | ConvertFrom-Json -DateKind String) }
  return ($text | ConvertFrom-Json)
}
function Read-JsonFile([string]$path) { return (ConvertFrom-JsonText ([IO.File]::ReadAllText($path, $utf8))) }
function ConvertTo-FlatArray($x) {
  $list = New-Object System.Collections.Generic.List[object]
  foreach ($i in @($x)) { if ($i -is [System.Array]) { foreach ($j in $i) { $list.Add($j) } } elseif ($null -ne $i) { $list.Add($i) } }
  return , $list.ToArray()
}
function ConvertTo-Hash($o) {
  if ($null -eq $o) { return $null }
  if ($o -is [datetime]) { return (Get-Stamp $o) }
  if ($o -is [string] -or $o -is [ValueType]) { return $o }
  if ($o -is [System.Collections.IDictionary]) { $h = [ordered]@{}; foreach ($k in $o.Keys) { $h[[string]$k] = ConvertTo-Hash $o[$k] }; return $h }
  if ($o -is [System.Collections.IEnumerable]) { return , @(foreach ($x in $o) { ConvertTo-Hash $x }) }
  $h = [ordered]@{}; foreach ($p in $o.PSObject.Properties) { $h[$p.Name] = ConvertTo-Hash $p.Value }; return $h
}
function ConvertTo-JsonText($obj) { return ((ConvertTo-Json -InputObject $obj -Depth 14) -replace "`r`n", "`n") + "`n" }
function Get-ShortHash([string]$s, [int]$len = 12) {
  $sha = [Security.Cryptography.SHA256]::Create()
  return ([BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($s))) -replace '-', '').Substring(0, $len).ToLower()
}
function Write-AtomicText([string]$path, [string]$text) {
  $dir = Split-Path -Parent $path
  if ($dir -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  $tmp = $path + ".tmp"
  try { [IO.File]::WriteAllText($tmp, $text, $utf8); $null = ConvertFrom-JsonText ([IO.File]::ReadAllText($tmp, $utf8)) } catch { if (Test-Path -LiteralPath $tmp -PathType Leaf) { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }; throw }
  Move-Item -LiteralPath $tmp -Destination $path -Force
}
# 本番の登録データ・状態ファイルを出力先にしない(読み取り専用の保証)
$script:ProtectedNames = @("data-standalone.js", "data-playlists.js", "data-core.js", "data-counts.js", "data-home.js", "data-new.js", "data-genres.js", "discovered-standalone-rss.json", "crawl-state.json", "playlist-crawl-state.json", "playlist-ledger.json", "discovered-playlist-candidates.json", "rejected-playlists.json", "streamer-channel-ids.json")
function Assert-WritablePath([string]$path, [string]$label) {
  $full = [IO.Path]::GetFullPath($path)
  if ($script:ProtectedNames -contains ([IO.Path]::GetFileName($full))) { Stop-Plan "$label は本番の登録データ・状態ファイルと同じ名前のため書き込めません: $full" }
  foreach ($in in @($RssCandidatesPath, $VerifiedVideosPath, $PlaylistVideoMapPath)) { if ($in -and ([IO.Path]::GetFullPath($in) -eq $full)) { Stop-Plan "$label が入力ファイルと同じです: $full" } }
  foreach ($d in @($DataDir, $PlaylistStateDir)) { if ($d -and $full.StartsWith(([IO.Path]::GetFullPath($d)).TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { Stop-Plan "$label が読み取り専用の入力フォルダの中です: $full" } }
}
if ($OutDir) { Assert-WritablePath (Join-Path $OutDir "x.json") "-OutDir" }
if ($DecisionsPath) { Assert-WritablePath $DecisionsPath "-DecisionsPath" }

# ---- 入力の読み込み(不正なら安全停止)----
if (-not (Test-Path -LiteralPath $RssCandidatesPath)) { Stop-Plan "候補ファイルが見つかりません: $RssCandidatesPath" }
try { $rss = ConvertTo-Hash (Read-JsonFile $RssCandidatesPath) } catch { Stop-Plan "候補ファイルのJSONが読めません: $($_.Exception.Message)" }
if ($null -eq $rss -or $null -eq $rss.candidates) { Stop-Plan "候補ファイルに candidates がありません" }
$allCands = New-Object System.Collections.Generic.List[object]; foreach ($c in @($rss.candidates)) { $allCands.Add($c) }
$seenVid = @{}
foreach ($c in $allCands) {
  $id = Get-Str $c.videoId
  if ($id -notmatch '^[A-Za-z0-9_-]{11}$') { Stop-Plan "候補に不正な videoId があります: '$id'" }
  if ($seenVid.ContainsKey($id)) { Stop-Plan "候補に動画IDの重複があります: $id" }
  $seenVid[$id] = $true
  foreach ($k in @("streamer", "channelId", "title", "status")) { if (-not (Get-Str $c[$k]) -and $k -ne "title") { Stop-Plan "候補に $k がありません: $id" } }
}

$standalonePath = Join-Path $DataDir "data-standalone.js"; $playlistsPath = Join-Path $DataDir "data-playlists.js"; $idsPath = Join-Path $DataDir "streamer-channel-ids.json"
foreach ($p in @($standalonePath, $playlistsPath)) { if (-not (Test-Path -LiteralPath $p)) { Stop-Plan "必要なファイルがありません: $p" } }
function Convert-JsString([string]$s) { return ($s -replace '\\"', '"' -replace '\\\\', '\') }
function Get-JsField([string]$text, [string]$key) { $m = [regex]::Match($text, '(?m)^\s*' + $key + ':\s*"((?:[^"\\]|\\.)*)"'); if ($m.Success) { return (Convert-JsString $m.Groups[1].Value) } return "" }
# STANDALONE_PLAYS(各要素は2スペースのインデントで始まり終わる形式)
$standaloneText = [IO.File]::ReadAllText($standalonePath, $utf8)
$body = ($standaloneText -split "`r?`n" | Where-Object { $_ -notmatch '^\s*//' }) -join "`n"
$startIdx = $body.IndexOf("const STANDALONE_PLAYS", [StringComparison]::Ordinal)
if ($startIdx -lt 0) { Stop-Plan "data-standalone.js に STANDALONE_PLAYS がありません" }
$plays = New-Object System.Collections.Generic.List[object]
foreach ($m in [regex]::Matches($body.Substring($startIdx), '(?ms)^ {0,2}\{\r?\n(.*?)^ {0,2}\},?[ \t]*\r?$')) {
  $t = $m.Groups[1].Value
  $vids = @(foreach ($v in [regex]::Matches($t, '\{\s*title:\s*"((?:[^"\\]|\\.)*)",\s*url:\s*"([^"]+)"(?:,\s*publishedDate:\s*"([^"]*)")?')) { [ordered]@{ title = (Convert-JsString $v.Groups[1].Value); url = $v.Groups[2].Value; videoId = ([regex]::Match($v.Groups[2].Value, '(?:v=|youtu\.be/)([A-Za-z0-9_-]{11})').Groups[1].Value); publishedDate = $v.Groups[3].Value } })
  $plays.Add([ordered]@{ id = (Get-JsField $t "id"); title = (Get-JsField $t "title"); streamer = (Get-JsField $t "streamer"); game = (Get-JsField $t "game"); genre = (Get-JsField $t "genre"); format = (Get-JsField $t "format"); videos = $vids })
}
$idCount = [regex]::Matches($body.Substring($startIdx), '(?m)^    id:\s*"[^"]+"').Count
if ($plays.Count -ne $idCount -or $plays.Count -eq 0) { Stop-Plan "data-standalone.js の要素を正しく読めません(要素 $($plays.Count) / id $idCount)" }
$registeredIds = Get-StandaloneRegisteredVideoIds $standaloneText
# PLAYLISTS
$playlists = New-Object System.Collections.Generic.List[object]
$plText = [IO.File]::ReadAllText($playlistsPath, $utf8)
$plStart = $plText.IndexOf("const PLAYLISTS", [StringComparison]::Ordinal)
if ($plStart -lt 0) { Stop-Plan "data-playlists.js に PLAYLISTS がありません" }
foreach ($m in [regex]::Matches($plText.Substring($plStart), '\{[^{}]*\}')) {
  $t = $m.Value; $pid2 = Get-JsField $t "playlistId"; if (-not $pid2) { continue }
  $playlists.Add([ordered]@{ id = (Get-JsField $t "id"); streamer = (Get-JsField $t "streamer"); game = (Get-JsField $t "game"); genre = (Get-JsField $t "genre"); playlistId = $pid2; updatedDate = (Get-JsField $t "updatedDate"); videoCount = (Get-Int ([regex]::Match($t, 'videoCount:\s*(\d+)').Groups[1].Value)) })
}
$plByPair = @{}; foreach ($p in $playlists) { $k = $p.streamer + "|" + $p.game; if (-not $plByPair.ContainsKey($k)) { $plByPair[$k] = New-Object System.Collections.Generic.List[object] }; $plByPair[$k].Add($p) }
$multiByPair = @{}; foreach ($s in $plays) { if ($s.format -eq "multi") { $k = $s.streamer + "|" + $s.game; if (-not $multiByPair.ContainsKey($k)) { $multiByPair[$k] = New-Object System.Collections.Generic.List[object] }; $multiByPair[$k].Add($s) } }
$channelIndex = @{}; $channelName = @{}
if (Test-Path -LiteralPath $idsPath) { $i = 0; foreach ($e in (ConvertTo-FlatArray (Read-JsonFile $idsPath))) { $channelIndex[(Get-Str $e.channelId)] = $i; $channelName[(Get-Str $e.channelId)] = (Get-Str $e.streamer); $i++ } }
$playlistVideoMap = @{}
if ($PlaylistVideoMapPath) {
  try { foreach ($e in @((Read-JsonFile $PlaylistVideoMapPath).entries)) { $playlistVideoMap[(Get-Str $e.videoId)] = (Get-Str $e.playlistId) } } catch { Stop-Plan "-PlaylistVideoMapPath を読めません: $($_.Exception.Message)" }
}
$verified = @{}; $verifiedAt = ""
if ($VerifiedVideosPath) {
  try { $vj = Read-JsonFile $VerifiedVideosPath; foreach ($id in @($vj.verified)) { $verified[(Get-Str $id)] = $true }; $verifiedAt = Get-Str $vj.checkedAt } catch { Stop-Plan "-VerifiedVideosPath を読めません: $($_.Exception.Message)" }
}

# API 由来の確認記録の期限(取得日時から29日。DISCOVER-187F-A。189C-1A と同じ基準。未来・不明は使わない)
function Test-PlFresh([string]$at) {
  if (-not $at) { return $false }
  $dt = [DateTimeOffset]::MinValue
  if (-not [DateTimeOffset]::TryParse($at, $inv, [Globalization.DateTimeStyles]::AssumeUniversal, [ref]$dt)) { return $false }
  $age = ($nowDto - $dt).TotalDays
  return ($age -ge -1 -and $age -lt 29)
}
# ---- playlist-state(巡回状態だけ。Git)と、期限付きの保存先(候補・未登録ゲーム候補・チャンネルごとの取得完了日時)。読み取り専用。無い・不正でも止めず「未確認」として扱う(DISCOVER-187F-E)----
$pstate = [ordered]@{ status = "not-provided"; reason = ""; crawl = $null; store = "not-provided"; storeReason = ""; storeExpired = 0; chanFetch = @{}; chanFetchExpired = @{}; candByPair = @{}; unknownByStreamer = @{} }
if ($PlaylistStateDir) {
  $cp = Join-Path $PlaylistStateDir "playlist-crawl-state.json"
  try {
    if (-not (Test-Path -LiteralPath $cp)) { throw "状態ファイルが見つかりません" }
    $cs = ConvertTo-Hash (Read-JsonFile $cp)
    if ($null -eq $cs -or @(1, 2) -notcontains (Get-Int $cs.schemaVersion)) { throw "schemaVersion が不正です" }
    if ($cs.nextIndex -isnot [int] -and $cs.nextIndex -isnot [long]) { throw "nextIndex が不正です" }
    $pstate.crawl = $cs
    $pstate.status = "ok"
  } catch { $pstate.status = "invalid"; $pstate.reason = $_.Exception.Message; $script:Warnings.Add("playlist-state を読めません(再生リストの確認は未完了として扱います): $($_.Exception.Message)") }
}
if ($pstate.status -eq "ok") {
  # 候補・未登録ゲーム候補は Git に無い。期限付きの保存先(-PlaylistCacheDir の playlist-discovery-store.json)から、取得日時が29日以内のものだけ読む。
  # 保存先が無い・不正・期限切れで確認できないときは、同じ名前の再生リストが無いと言えないので「確認未完了」(登録可能にしない)
  if (-not $PlaylistCacheDir) { $pstate.store = "not-provided"; $pstate.storeReason = "期限付きの保存先(-PlaylistCacheDir)が指定されていません" }
  else {
    $sp = Join-Path $PlaylistCacheDir "playlist-discovery-store.json"
    if (-not (Test-Path -LiteralPath $sp)) { $pstate.store = "missing"; $pstate.storeReason = "期限付きの保存先にストアがありません(期限切れで削除された可能性)" }
    else {
      try {
        $sr = ConvertTo-Hash (Read-JsonFile $sp)
        if ($null -eq $sr -or $sr.kind -ne "playlist-discovery-store" -or $null -eq $sr.entries) { throw "形式が不正です" }
        foreach ($k in @($sr.entries.Keys)) {
          $en = $sr.entries[$k]
          if (-not ($en -is [System.Collections.IDictionary]) -or -not (Test-PlFresh (Get-Str $en.f))) { $pstate.storeExpired++; continue }
          if ($en.candidate -is [System.Collections.IDictionary]) { $c = $en.candidate; $kk = (Get-Str $c.streamer) + "|" + (Get-Str $c.game); if (-not $pstate.candByPair.ContainsKey($kk)) { $pstate.candByPair[$kk] = New-Object System.Collections.Generic.List[object] }; $pstate.candByPair[$kk].Add($c) }
          if ($en.unknown -is [System.Collections.IDictionary]) { $u = $en.unknown; $kk = Get-Str $u.streamer; if (-not $pstate.unknownByStreamer.ContainsKey($kk)) { $pstate.unknownByStreamer[$kk] = New-Object System.Collections.Generic.List[object] }; $pstate.unknownByStreamer[$kk].Add($u) }
        }
        if ($sr.channelFetch -is [System.Collections.IDictionary]) { foreach ($k in @($sr.channelFetch.Keys)) { $fv = Get-Str $sr.channelFetch[$k]; if (Test-PlFresh $fv) { $pstate.chanFetch[[string]$k] = $fv } else { $pstate.chanFetchExpired[[string]$k] = $fv } } }
        $pstate.store = "ok"
      } catch { $pstate.store = "invalid"; $pstate.storeReason = $_.Exception.Message; $script:Warnings.Add("期限付きの保存先(playlist-discovery-store.json)を読めません(再生リストの確認は未完了として扱います): $($_.Exception.Message)") }
    }
  }
}
# チャンネルの確認状況(対象の最新投稿日より後に、そのチャンネルの再生リストを取得し終えた記録=取得完了日時が29日以内ならば「再生リストを確認済み」の根拠になる)
function Get-ChannelCoverage([string]$channelId, [string]$newestDate) {
  if ($pstate.status -eq "not-provided") { return [ordered]@{ coverage = "not-provided"; positive = $false } }
  if ($pstate.status -ne "ok") { return [ordered]@{ coverage = "state-invalid"; positive = $false } }
  if (-not $channelIndex.ContainsKey($channelId)) { return [ordered]@{ coverage = "channel-not-in-targets"; positive = $false } }
  if ($pstate.store -ne "ok") { return [ordered]@{ coverage = "store-unavailable"; positive = $false } }
  $cs = $pstate.crawl; $nm = Get-Str $channelName[$channelId]
  if ((@($cs.retryStreamers) -contains $nm) -or (@($cs.retryChannelIds) -contains $channelId)) { return [ordered]@{ coverage = "crawl-retry-pending"; positive = $false } }
  $sk = New-Object System.Collections.Generic.List[object]; foreach ($x in @($cs.skippedChannels)) { $sk.Add($x) }; foreach ($x in @($cs.lastLapSkippedChannels)) { $sk.Add($x) }
  foreach ($x in $sk) { if ($x -and ((Get-Str $x.streamer) -eq $nm -or ((Get-Str $x.channelId) -and (Get-Str $x.channelId) -eq $channelId))) { return [ordered]@{ coverage = "crawl-skipped"; positive = $false } } }
  if ($pstate.chanFetchExpired.ContainsKey($nm)) { return [ordered]@{ coverage = "check-expired"; positive = $false; at = $pstate.chanFetchExpired[$nm] } }   # 取得完了日時が29日を超えた(または不明)ものは確認済みの根拠にしない
  if (-not $pstate.chanFetch.ContainsKey($nm)) { return [ordered]@{ coverage = "not-crawled-yet"; positive = $false } }
  $nd = [datetime]::ParseExact($newestDate, "yyyy-MM-dd", $inv)
  $fv = $pstate.chanFetch[$nm]
  if ([DateTimeOffset]::Parse($fv, $inv, [Globalization.DateTimeStyles]::AssumeUniversal).UtcDateTime.Date -ge $nd.Date) { return [ordered]@{ coverage = "channel-fetched"; positive = $true; at = $fv } }
  return [ordered]@{ coverage = "not-crawled-yet"; positive = $false }
}

# ---- 動画ごとの特徴 ----
$NUMRX = @('(?:#|♯)\s*\d+', '(?i:part|pt|ep|episode|vol)\.?\s*\d+', '第\s*\d+\s*[回話夜章]', '\d+\s*(?:日目|回目|話目|本目)', '(?i)\bday\s*\d+', '[│|]\s*\d{1,3}\b', '【\s*\d{1,3}\s*】', '\b\d+\s*/\s*\d+\b', 'その\s*\d+', '(?:前|中|後)編|最終回|完結|クリア|エンディング', '[①-⑳]')
$EVENTRX = '(?i)大会|杯|cup|カップ|league|リーグ|本番|顔合わせ|スクリム|カスタム|練習|予選|決勝|トーナメント|チーム|コラボ(?!ガチャ)|collab|企画|参加型'
$MODERX = [ordered]@{ remake = '(?i)リメイク|remake|リマスター|remaster|HD-2D'; dlc = '(?i)DLC|追加コンテンツ|拡張'; rta = '(?i)\bRTA\b|タイムアタック'; nextcycle = '(?i)2周目|二周目|周回|ニューゲーム|NG\+'; handicap = '(?i)縛り|ノーダメ|ノーデス' }
$AMBIGRX = '複数ゲームで共有される名前|作品は未特定|短い英数字名が【】の外で一致'
$NONGAMERX = '(?i)ウォッチパーティ|watch ?party|ショート|shorts|切り抜き|歌ってみた|雑談|メン限|メンバー限定|同時視聴|ウォチパ|watchalong|告知|お知らせ|リアクション'
function Get-NormTitle([string]$t) { return $t.Normalize([Text.NormalizationForm]::FormKC) }
function Get-CoreTitle($c) {
  $t = Get-NormTitle (Get-Str $c.title)
  $t = [regex]::Replace($t, '【[^】]*】|〖[^〗]*〗|『[^』]*』|\[[^\]]*\]|［[^］]*］|\([^)]*\)', ' ')
  foreach ($g in @((Get-Str $c.game), (Get-Str $c.matchedAlias))) { if ($g) { $t = $t.Replace((Get-NormTitle $g), ' ') } }
  $t = [regex]::Replace($t, '(?i)[#♯]?\s*\d+|part\s*\d+', '')
  return ([regex]::Replace($t, '[\s\p{P}\p{S}]', '')).ToLowerInvariant()
}
function Get-NumberOf([string]$title) {
  $t = Get-NormTitle $title
  $m = [regex]::Match($t, '(?:#|♯|(?i:part|pt|ep|episode|vol)\.?\s*|第\s*|[│|]\s*)(\d{1,3})'); if ($m.Success) { return [int]$m.Groups[1].Value }
  $m = [regex]::Match($t, '(\d{1,3})\s*(?:日目|回目|話目)'); if ($m.Success) { return [int]$m.Groups[1].Value }
  return $null
}
$script:GenericTags = @("hololive", "ホロライブ", "にじさんじ", "nijisanji", "vspo", "ぶいすぽ", "ぶいすぽっ", "vtuber", "shorts", "ゲーム実況", "実況", "配信", "live", "生配信", "新人vtuber", "ネタバレ注意")
function Get-HashTags($c) {
  $t = Get-NormTitle (Get-Str $c.title); $name = (Get-NormTitle (Get-Str $c.streamer)).ToLowerInvariant() -replace '[\s\p{P}\p{S}]', ''
  $tags = @(); foreach ($m in [regex]::Matches($t, '[#♯]([^\s#♯【】\[\]()（）「」『』〖〗/|｜]+)')) {
    $v = $m.Groups[1].Value.ToLowerInvariant()
    if ($v -match '^\d+$' -or $script:GenericTags -contains $v) { continue }
    if ($name.Length -ge 2 -and $v.Contains($name)) { continue }
    $tags += $v
  }
  return @($tags | Select-Object -Unique)
}
function Get-VideoFeatures($c) {
  $t = Get-NormTitle (Get-Str $c.title)
  $num = $false; foreach ($r in $NUMRX) { if ([regex]::IsMatch($t, $r)) { $num = $true; break } }
  $modes = @(); foreach ($k in $MODERX.Keys) { if ([regex]::IsMatch($t, $MODERX[$k])) { $modes += $k } }
  return [ordered]@{ numbered = $num; event = [regex]::IsMatch($t, $EVENTRX); modes = $modes; nongame = ([regex]::IsMatch($t, $NONGAMERX) -or ((Get-Str $c.reviewCategory) -eq "non-gameplay") -or (Test-StandaloneNonGameTitle (Get-Str $c.title))); core = (Get-CoreTitle $c); tags = (Get-HashTags $c); number = (Get-NumberOf (Get-Str $c.title)) }
}

# ---- 対象動画の振り分け(1本につき必ず1つの行き先)----
$disp = [ordered]@{ pendingTotal = 0; notPending = [ordered]@{}; alreadyRegisteredInData = 0; inRegisteredPlaylist = 0; noGame = 0; bucketed = 0 }
$buckets = [ordered]@{}
foreach ($c in $allCands) {
  $st = Get-Str $c.status
  if ($st -ne "pending") { $disp.notPending[$st] = 1 + [int]$disp.notPending[$st]; continue }
  $disp.pendingTotal++
  $vid = Get-Str $c.videoId
  if ($registeredIds.Contains($vid)) { $disp.alreadyRegisteredInData++; continue }
  if ($playlistVideoMap.ContainsKey($vid)) { $disp.inRegisteredPlaylist++; continue }
  if (-not (Get-Str $c.game)) { $disp.noGame++; continue }
  $f = Get-VideoFeatures $c
  $kind = if ($f.nongame) { "nongame" } elseif ($f.event) { "event" } elseif ($f.modes.Count -gt 0) { "mode:" + (($f.modes | Sort-Object) -join "+") } else { "normal" }
  $key = (Get-Str $c.streamer) + "|" + (Get-Str $c.game) + "|" + $kind
  if (-not $buckets.Contains($key)) { $buckets[$key] = [ordered]@{ streamer = (Get-Str $c.streamer); channelId = (Get-Str $c.channelId); game = (Get-Str $c.game); kind = $kind; items = New-Object System.Collections.Generic.List[object] } }
  $buckets[$key].items.Add([ordered]@{ c = $c; f = $f }); $disp.bucketed++
}

# ---- グループの分類 ----
function Get-CommonPrefixLength([string]$a, [string]$b) { $i = 0; while ($i -lt $a.Length -and $i -lt $b.Length -and $a[$i] -eq $b[$i]) { $i++ }; return $i }
$groups = New-Object System.Collections.Generic.List[object]
foreach ($b in $buckets.Values) {
  $items = $b.items; $n = $items.Count; $pair = $b.streamer + "|" + $b.game
  $ids = @($items | ForEach-Object { Get-Str $_.c.videoId } | Sort-Object { $_ } )
  $dates = @($items | ForEach-Object { Get-Str $_.c.publishedDate } | Sort-Object)
  $first = $dates[0]; $last = $dates[$dates.Count - 1]
  $span = ([datetime]::ParseExact($last, "yyyy-MM-dd", $inv) - [datetime]::ParseExact($first, "yyyy-MM-dd", $inv)).TotalDays
  $numShare = @($items | Where-Object { $_.f.numbered }).Count / $n
  $cores = @($items | ForEach-Object { $_.f.core }); $bestStem = 0
  foreach ($a in $cores) { $k = 0; foreach ($o in $cores) { if ($a.Length -ge 6 -and (Get-CommonPrefixLength $a $o) -ge [Math]::Min(8, $a.Length * 0.6)) { $k++ } }; if ($k -gt $bestStem) { $bestStem = $k } }
  $stemShare = $bestStem / $n
  $tagCount = @{}; foreach ($it in $items) { foreach ($tg in $it.f.tags) { $tagCount[$tg] = 1 + [int]$tagCount[$tg] } }
  $sharedTag = ""; $sharedTagN = 0; foreach ($k in $tagCount.Keys) { if ($tagCount[$k] -gt $sharedTagN) { $sharedTagN = $tagCount[$k]; $sharedTag = $k } }
  $sharedTagShare = $sharedTagN / $n
  $gameTagShare = @($items | Where-Object { (Get-Str $_.c.matchType) -eq "bracket-exact" }).Count / $n
  $ambigShare = @($items | Where-Object { [regex]::IsMatch((@($_.c.reasons) -join ";"), $AMBIGRX) }).Count / $n
  $lowShare = @($items | Where-Object { @("LOW", "NONE") -contains (Get-Str $_.c.confidence) }).Count / $n
  $newestAge = ($todayDate - [datetime]::ParseExact($last, "yyyy-MM-dd", $inv)).TotalDays
  $oldestAge = ($todayDate - [datetime]::ParseExact($first, "yyyy-MM-dd", $inv)).TotalDays
  # 注意: OrderedDictionary は if 式や関数の戻り値で1つずつの要素に展開されるため、代入は文で行う
  $pls = @(); if ($plByPair.ContainsKey($pair)) { $pls = $plByPair[$pair].ToArray() }
  $multis = @(); if ($multiByPair.ContainsKey($pair)) { $multis = $multiByPair[$pair].ToArray() }
  $stCands = @(); if ($pstate.candByPair.ContainsKey($pair)) { $stCands = $pstate.candByPair[$pair].ToArray() }
  $gameNorm = (Get-NormTitle $b.game).ToLowerInvariant() -replace '[\s\p{P}\p{S}]', ''
  $unkMatches = @(); if ($pstate.unknownByStreamer.ContainsKey($b.streamer)) { $unkMatches = @($pstate.unknownByStreamer[$b.streamer] | Where-Object { $gameNorm.Length -ge 3 -and ((Get-NormTitle (Get-Str $_.title)).ToLowerInvariant() -replace '[\s\p{P}\p{S}]', '').Contains($gameNorm) }) }
  $cov = Get-ChannelCoverage $b.channelId $last
  $reasons = New-Object System.Collections.Generic.List[string]
  $class = ""; $sub = ""; $conf = "medium"; $existingId = ""
  if ($b.kind -eq "nongame") { $class = "F"; $reasons.Add("非実況(ショート・切り抜き・雑談・同時視聴等)") }
  elseif ($pls.Count -gt 0 -or $stCands.Count -gt 0) {
    $maxUpd = ($pls | ForEach-Object { $_.updatedDate } | Sort-Object | Select-Object -Last 1)
    if ($stCands.Count -gt 0) { $class = "C1"; $reasons.Add("playlist-state に同じVTuber×ゲームの再生リスト候補がある(再生リストを優先)") }
    elseif ($maxUpd -and ([datetime]::ParseExact($first, "yyyy-MM-dd", $inv) - [datetime]::ParseExact($maxUpd, "yyyy-MM-dd", $inv)).TotalDays -le 3) { $class = "C1"; $reasons.Add("登録済み再生リストの更新日($maxUpd)が候補の初回投稿日以降(収録済みの可能性)") }
    else { $class = "C2"; $reasons.Add("登録済み再生リストの更新が止まっている(最終更新 $maxUpd)。別シリーズ・未収録の可能性。登録には separateSeriesFrom が必要") }
  }
  elseif ($lowShare -ge 0.5) { $class = "E"; $sub = "low-match"; $reasons.Add("ゲーム名の一致が弱い(LOW/NONE が半数以上)。別ゲームの誤照合の可能性") }
  elseif ($ambigShare -ge 0.5) { $class = "E"; $sub = "ambiguous-game"; $reasons.Add("ゲームの特定が曖昧(複数ゲームで共有される名前・シリーズ名の一部・短い英数字名だけの一致が半数以上)。タイトルと登録ゲームが食い違う可能性") }
  elseif ($n -eq 1) { $class = "D"; $reasons.Add("このグループの動画は1本") }
  else {
    $a1 = ($numShare -ge 0.6)
    # 話数表記がない場合は、共通の見出し(題名の共通部分)か共通のハッシュタグという「同じ系列の根拠」が必要。本数と期間だけでは A2 にしない
    $seriesEvidence = (($stemShare -ge 0.6) -or ($sharedTagShare -ge 0.7 -and $n -ge 3))
    $a2 = ((-not $a1) -and $seriesEvidence -and ($gameTagShare -ge 0.8) -and ((($n -ge 3) -and ($span -le 120)) -or (($n -eq 2) -and ($span -le 30))))
    if ($a1) { $class = "A1"; $reasons.Add("話数表記のある動画が " + [int]($numShare * 100) + "%"); if ($n -ge 3 -and $span -le 120) { $conf = "high" } elseif ($n -eq 2) { $conf = "medium" } }
    elseif ($a2) { $class = "A2"; $reasons.Add("話数表記なし。同じゲーム名の表記 " + [int]($gameTagShare * 100) + "%・共通の見出し " + [int]($stemShare * 100) + "%" + $(if ($sharedTag) { "・共通ハッシュタグ #$sharedTag " + [int]($sharedTagShare * 100) + "%" } else { "" }) + "・投稿期間 " + [int]$span + "日・$n 本"); $conf = $(if ($stemShare -ge 0.8 -and $n -ge 3) { "medium" } else { "low" }) }
    else { $class = "E"; $sub = "weak-signal"; $reasons.Add("話数表記・共通の見出し・期間の根拠が足りない(動画本数だけでは系列と判定しない)") }
    if (($class -eq "A1" -or $class -eq "A2") -and $multis.Count -gt 0) {
      $wantWord = if ($b.kind -eq "event") { '大会|コラボ|企画|カップ|杯' } elseif ($b.kind -like "mode:*") { 'リメイク|DLC|RTA|2周目|周回|縛り|リマスター' } else { '' }
      if ($wantWord) { $target = @($multis | Where-Object { $_.title -match $wantWord }) } else { $target = @($multis | Where-Object { $_.title -notmatch '大会|コラボ|企画|カップ|杯' }) }
      if ($target.Count -gt 0) {
        $existingId = $target[0].id
        $isCollection = ($target[0].title -match '配信まとめ')
        if ($isCollection -or $a1) { $class = "B"; $reasons.Add("既存の multi($existingId・" + @($target[0].videos).Count + "本)へ追加") }
        else { $class = "E"; $sub = "series-multi-no-numbering"; $reasons.Add("既存の multi($existingId)は連番の系列だが、候補に話数表記がない") }
      }
    }
  }
  if ($class -eq "D" -and $multis.Count -gt 0 -and $b.kind -eq "normal") { $t0 = @($multis | Where-Object { $_.title -notmatch '大会|コラボ|企画|カップ|杯' }); if ($t0.Count -gt 0) { $class = "B"; $existingId = $t0[0].id; $reasons.Add("既存の multi($existingId)へ追加(1本)") } }
  $classCode = if ($sub) { "$class`:$sub" } else { $class }
  # 再生リストの確認状況
  $plCheck = [ordered]@{ status = "unverified"; coverage = $cov.coverage; registeredPlaylistIds = @($pls | ForEach-Object { $_.playlistId }); stateCandidates = @($stCands | ForEach-Object { Get-Str $_.playlistId }); unknownQueueMatches = @($unkMatches | ForEach-Object { Get-Str $_.playlistId }) }
  if ($pls.Count -gt 0) { $plCheck.status = "registered-playlist" }
  elseif ($stCands.Count -gt 0) { $plCheck.status = "discovered-candidate" }
  elseif ($unkMatches.Count -gt 0) { $plCheck.status = "possible-in-unknown-queue" }
  elseif ($cov.positive) { $plCheck.status = "none-observed"; $plCheck.checkedAt = $cov.at }
  $unverifiedVideos = @($ids | Where-Object { -not $verified.ContainsKey($_) })
  $blockers = New-Object System.Collections.Generic.List[string]
  if ((@("A1", "A2", "B", "D") -contains $class) -or ((@("E:weak-signal", "E:ambiguous-game") -contains $classCode))) {
    if ($plCheck.status -ne "none-observed") { $blockers.Add("再生リストの確認が未完了($($plCheck.status) / $($cov.coverage))") }
    if ($unverifiedVideos.Count -gt 0) { $blockers.Add("動画の公開状態が未確認($($unverifiedVideos.Count)本)") }
  }
  $sgId = "sg-" + (Get-ShortHash ($b.channelId + "|" + $b.game + "|" + $b.kind) 10)
  $score = 0
  switch ($class) { "A1" { $score = 100 } "B" { $score = 95 } "A2" { $score = 80 } "C2" { $score = $(if ($n -ge 3) { 45 } else { 30 }) } "D" { $score = 40 } "C1" { $score = 20 } "E" { $score = 10 } default { $score = 0 } }
  if ($conf -eq "high") { $score += 10 } elseif ($conf -eq "medium") { $score += 5 }
  $score += [Math]::Min($n, 10)
  if ($oldestAge -ge 30) { $score += 20 + [Math]::Min(40, [int][Math]::Floor($oldestAge / 30 - 1) * 10) }
  $groups.Add([ordered]@{
    groupId = $sgId; streamer = $b.streamer; channelId = $b.channelId; game = $b.game; kind = $b.kind
    classification = $class; classificationDetail = $classCode; confidence = $conf; reasons = [object[]]$reasons.ToArray()
    evidence = [ordered]@{ videos = $n; numberedShare = [Math]::Round($numShare, 2); stemShare = [Math]::Round($stemShare, 2); sharedTag = $sharedTag; sharedTagShare = [Math]::Round($sharedTagShare, 2); gameTagShare = [Math]::Round($gameTagShare, 2); lowMatchShare = [Math]::Round($lowShare, 2); spanDays = [int]$span }
    videoIds = [object[]]$ids; firstDate = $first; lastDate = $last; oldestAgeDays = [int]$oldestAge; newestAgeDays = [int]$newestAge; inProgress = ($newestAge -le 14)
    existingEntryId = $existingId; playlistIds = [object[]]@($pls | ForEach-Object { $_.playlistId }); playlistEntryIds = [object[]]@($pls | ForEach-Object { $_.id }); playlistCheck = $plCheck
    blockers = [object[]]$blockers.ToArray(); registrable = (($blockers.Count -eq 0) -and (@("A1", "A2", "B", "D") -contains $class))
    priorityScore = $score; overdue = ($oldestAge -ge 30); fingerprint = (Get-ShortHash (($ids -join ",")) 16); ruleVersion = $script:RuleVersion
  })
}

# ---- 検証: 動画の重複・件数の整合 ----
$seenInGroups = @{}
foreach ($g in $groups) { foreach ($id in $g.videoIds) { if ($seenInGroups.ContainsKey($id)) { Stop-Plan "動画IDが複数のグループに入っています: $id" }; $seenInGroups[$id] = $g.groupId } }
$groupedVideos = ($groups | ForEach-Object { @($_.videoIds).Count } | Measure-Object -Sum).Sum
if ([int]$groupedVideos -ne $disp.bucketed) { Stop-Plan "分類した動画数($groupedVideos)と対象動画数($($disp.bucketed))が一致しません" }
$notPendingTotal = ($disp.notPending.Values | Measure-Object -Sum).Sum
if (([int]$disp.pendingTotal + [int]$notPendingTotal) -ne $allCands.Count) { Stop-Plan "入力件数と振り分け件数が一致しません" }
if (([int]$disp.alreadyRegisteredInData + [int]$disp.inRegisteredPlaylist + [int]$disp.noGame + [int]$disp.bucketed) -ne $disp.pendingTotal) { Stop-Plan "pending の振り分け件数が一致しません" }

# ---- 審査記録との統合(過去の判断は上書きしない)----
$decisions = [ordered]@{ schemaVersion = 1; note = "連続実況の審査記録(DISCOVER-188B)。rss-state の候補 status とは別管理。"; updatedAt = $nowStr; groups = @() }
if ($DecisionsPath -and (Test-Path -LiteralPath $DecisionsPath)) {
  try { $dj = ConvertTo-Hash (Read-JsonFile $DecisionsPath) } catch { Stop-Plan "審査記録のJSONが読めません: $($_.Exception.Message)" }
  if ($null -eq $dj -or (Get-Int $dj.schemaVersion) -ne 1 -or $null -eq $dj.groups) { Stop-Plan "審査記録の形式が不正です(schemaVersion / groups)" }
  $seenG = @{}
  foreach ($r in @($dj.groups)) {
    $gid = Get-Str $r.groupId
    if (-not $gid -or $seenG.ContainsKey($gid)) { Stop-Plan "審査記録のグループIDが不正または重複しています: '$gid'" }
    if (@("unreviewed", "approved", "held", "rejected", "registered") -notcontains (Get-Str $r.state)) { Stop-Plan "審査記録の state が不正です: $gid / $($r.state)" }
    $seenG[$gid] = $true
  }
  $decisions = $dj
}
$decById = @{}; foreach ($r in @($decisions.groups)) { $decById[(Get-Str $r.groupId)] = $r }
$stats = [ordered]@{ newRecords = 0; recheck = 0; autoRegistered = 0; obsolete = 0 }
$currentIds = @{}
foreach ($g in $groups) {
  $currentIds[$g.groupId] = $true
  $allRegistered = $false
  if ($decById.ContainsKey($g.groupId)) {
    $r = $decById[$g.groupId]
    $prevFp = Get-Str $r.fingerprint
    $r.lastEvaluatedAt = $nowStr
    if ($prevFp -ne $g.fingerprint) {
      $old = @($r.videoIds); $added = @($g.videoIds | Where-Object { $old -notcontains $_ }); $removed = @($old | Where-Object { $g.videoIds -notcontains $_ })
      if (@("approved", "held") -contains (Get-Str $r.state) -or (Get-Str $r.state) -eq "rejected") { $r.needsRecheck = $true; $r.recheckReason = "動画が変わりました(追加 $($added.Count)・減少 $($removed.Count))。判断の再確認が必要" ; $stats.recheck++ }
    } elseif ((Get-Str $r.classification) -ne $g.classification -and (Get-Str $r.state) -ne "unreviewed") { $r.needsRecheck = $true; $r.recheckReason = "分類が変わりました($($r.classification) → $($g.classification))"; $stats.recheck++ }
    elseif ((Get-Str $r.ruleVersion) -ne $g.ruleVersion -and (Get-Str $r.state) -ne "unreviewed") { $r.needsRecheck = $true; $r.recheckReason = "判定ルールが変わりました($($r.ruleVersion) → $($g.ruleVersion))"; $stats.recheck++ }
    foreach ($k in @("streamer", "channelId", "game", "kind", "classification", "classificationDetail", "confidence", "reasons", "evidence", "videoIds", "playlistCheck", "existingEntryId", "playlistIds", "playlistEntryIds", "priorityScore", "firstDate", "lastDate")) { $r[$k] = $g[$k] }
    $r.fingerprint = $g.fingerprint; $r.ruleVersion = $g.ruleVersion
  } else {
    $rec = [ordered]@{ groupId = $g.groupId; streamer = $g.streamer; channelId = $g.channelId; game = $g.game; kind = $g.kind; classification = $g.classification; classificationDetail = $g.classificationDetail; confidence = $g.confidence; reasons = $g.reasons; evidence = $g.evidence; videoIds = $g.videoIds; playlistCheck = $g.playlistCheck; existingEntryId = $g.existingEntryId; playlistIds = $g.playlistIds; playlistEntryIds = $g.playlistEntryIds; priorityScore = $g.priorityScore; firstDate = $g.firstDate; lastDate = $g.lastDate; fingerprint = $g.fingerprint; ruleVersion = $g.ruleVersion
      state = "unreviewed"; stateReason = ""; decidedAt = $null; approvedFingerprint = $null; playlistCheckedAt = $null; needsRecheck = $false; recheckReason = ""; firstEvaluatedAt = $nowStr; lastEvaluatedAt = $nowStr }
    $decisions.groups = @(@($decisions.groups) + $rec); $decById[$g.groupId] = $rec; $stats.newRecords++
  }
}
foreach ($r in @($decisions.groups)) { if (-not $currentIds.ContainsKey((Get-Str $r.groupId))) { $r.lastEvaluatedAt = $nowStr; $r.obsolete = $true; $stats.obsolete++ } elseif ($r.Contains("obsolete")) { $r.obsolete = $false } }
foreach ($g in $groups) { $r = $decById[$g.groupId]; $g.reviewState = Get-Str $r.state; $g.needsRecheck = [bool]$r.needsRecheck; $g.recheckReason = Get-Str $r.recheckReason; $g.stateReason = Get-Str $r.stateReason }
$decisions.updatedAt = $nowStr

# ---- 判断の記録(decide)----
function Save-Decisions() {
  if (-not $DecisionsPath) { Stop-Plan "審査記録のパス(-DecisionsPath)が必要です" }
  Write-AtomicText $DecisionsPath (ConvertTo-JsonText $decisions)
}
if ($Action -eq "decide") {
  if (-not $DecisionsPath -or -not $GroupId -or -not $Decision) { Stop-Plan "decide には -DecisionsPath / -GroupId / -Decision が必要です" }
  if (-not $decById.ContainsKey($GroupId)) { Stop-Plan "グループが見つかりません: $GroupId" }
  if (-not $Reason.Trim()) { Stop-Plan "判断の理由(-Reason)が必要です" }
  $r = $decById[$GroupId]
  if ($Decision -eq "registered") {
    # 登録済み情報との対応関係の記録(登録は別工程で承認・実施済みであること。本スクリプトは登録しない)
    if ((Get-Str $r.state) -ne "approved") { Stop-Plan "registered にできるのは approved のグループだけです(現在: $($r.state))" }
    $ids = @($RegisteredEntryIds | ForEach-Object { ([string]$_) -split "," } | ForEach-Object { $_.Trim() } | Where-Object { $_ } | Sort-Object -Unique)
    if ($ids.Count -lt 1) { Stop-Plan "registered には登録済みの multi / 再生リストの id(-RegisteredEntryIds)が必要です" }
    foreach ($eid in $ids) { if (-not ($standaloneText.Contains('id: "' + $eid + '"') -or $plText.Contains('id: "' + $eid + '"'))) { Stop-Plan "登録データに存在しない id です: $eid" } }
    $r.registeredEntryIds = [object[]]$ids; $r.registeredAt = $nowStr; $r.state = "registered"; $r.stateReason = $Reason; $r.decidedAt = $nowStr
    Save-Decisions
    Write-Output "登録済みとして記録しました: $GroupId → $($ids -join ',')"
    exit 0
  }
  $g = $groups | Where-Object { $_.groupId -eq $GroupId } | Select-Object -First 1
  if ($null -eq $g) { Stop-Plan "このグループは現在の候補にありません(古い記録)。判断できません: $GroupId" }
  if ($Decision -eq "approve") {
    $isEWeak = (@("E:weak-signal", "E:ambiguous-game") -contains $g.classificationDetail)
    if (-not $isEWeak -and @("A1", "A2", "B", "D", "C2") -notcontains $g.classification) { Stop-Plan "分類 $($g.classificationDetail) のグループは承認できません(E は分割・再判定、C1 は再生リスト優先、F は対象外)" }
    if ($g.classification -eq "C2") { $chk = [datetime]::MinValue; if (-not [datetime]::TryParseExact($PlaylistCheckedAt, "yyyy-MM-dd", $inv, [Globalization.DateTimeStyles]::None, [ref]$chk)) { Stop-Plan "C2 の承認には、再生リストに対象動画が無いと確認した日(-PlaylistCheckedAt YYYY-MM-DD)が必要です" } }
    $r.Remove("approvedVideoIds"); $r.Remove("approvalEvidence"); $r.Remove("confirmations")
    if ($isEWeak) {
      # E(根拠不足)は人の確認が条件。理由・根拠・承認対象の動画ID・ゲーム/配信者/シリーズの一致確認がすべて必要
      if (-not $Evidence.Trim()) { Stop-Plan "E の承認には根拠(-Evidence)が必要です(どのタイトル・投稿日から同一シリーズと判断したか)" }
      if (-not ($ConfirmSameGame -and $ConfirmSameStreamer -and $ConfirmSameSeries)) { Stop-Plan "E の承認には -ConfirmSameGame -ConfirmSameStreamer -ConfirmSameSeries(ゲーム・配信者・シリーズが一致することの人による確認)がすべて必要です" }
      $want = @($ApprovedVideoIds | ForEach-Object { ([string]$_) -split "," } | ForEach-Object { $_.Trim() } | Where-Object { $_ } | Sort-Object -Unique)
      if ($want.Count -lt 2) { Stop-Plan "E の承認には、承認する動画ID(-ApprovedVideoIds)を2本以上明示してください" }
      $extra = @($want | Where-Object { @($g.videoIds) -notcontains $_ })
      if ($extra.Count -gt 0) { Stop-Plan "承認対象にこのグループに無い動画IDが含まれています: $($extra -join ',')" }
      $r.approvedVideoIds = [object[]]$want; $r.approvalEvidence = $Evidence.Trim(); $r.confirmations = [ordered]@{ sameGame = $true; sameStreamer = $true; sameSeries = $true }
    }
    $r.state = "approved"; $r.approvedFingerprint = $g.fingerprint; $r.needsRecheck = $false; $r.recheckReason = ""; if ($PlaylistCheckedAt) { $r.playlistCheckedAt = $PlaylistCheckedAt }
  } elseif ($Decision -eq "hold") { $r.state = "held" }
  elseif ($Decision -eq "reject") { $r.state = "rejected" }
  elseif ($Decision -eq "reset") { $r.state = "unreviewed"; $r.approvedFingerprint = $null; $r.needsRecheck = $false; $r.recheckReason = "" }
  $r.stateReason = $Reason; $r.decidedAt = $nowStr
  Save-Decisions
  Write-Output "判断を記録しました: $GroupId → $($r.state)($Reason)"
  exit 0
}

# ---- 出力(plan)----
$ordered = @($groups | Sort-Object @{ Expression = { if ($_.reviewState -eq "unreviewed" -or $_.needsRecheck) { 0 } else { 1 } } }, @{ Expression = { $_.priorityScore }; Descending = $true }, @{ Expression = { $_.groupId } })
$byClass = [ordered]@{}
foreach ($g in $groups) { $k = $g.classificationDetail; if (-not $byClass.Contains($k)) { $byClass[$k] = [ordered]@{ groups = 0; videos = 0 } }; $byClass[$k].groups++; $byClass[$k].videos += @($g.videoIds).Count }
$summary = [ordered]@{
  generatedAt = $nowStr; ruleVersion = $script:RuleVersion; input = [ordered]@{ candidates = $allCands.Count; pending = $disp.pendingTotal; notPending = $disp.notPending }
  excluded = [ordered]@{ alreadyRegisteredInData = $disp.alreadyRegisteredInData; inRegisteredPlaylist = $disp.inRegisteredPlaylist; noGame = $disp.noGame }
  groupedVideos = [int]$groupedVideos; groups = $groups.Count; byClassification = $byClass
  a1a2 = [ordered]@{ A1 = ($groups | Where-Object { $_.classification -eq "A1" }).Count; A2 = ($groups | Where-Object { $_.classification -eq "A2" }).Count }
  overdue30 = ($groups | Where-Object { $_.overdue -and $_.reviewState -eq "unreviewed" }).Count; inProgress = ($groups | Where-Object { $_.inProgress }).Count
  registrableNow = ($groups | Where-Object { $_.registrable }).Count; blockedByPlaylistCheck = ($groups | Where-Object { @($_.blockers) -match "再生リストの確認" }).Count
  playlistState = [ordered]@{ status = $pstate.status; reason = $pstate.reason; store = $pstate.store; storeReason = $pstate.storeReason }; decisions = $stats; warnings = [object[]]@($script:Warnings)
  consistency = [ordered]@{ pendingEquals = ([int]$disp.alreadyRegisteredInData + [int]$disp.inRegisteredPlaylist + [int]$disp.noGame + [int]$groupedVideos) -eq $disp.pendingTotal; note = "pending = 登録済み + 再生リスト収録 + ゲームなし + グループ化した動画" }
}
if ($Action -eq "plan") {
  if ($OutDir) {
    New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
    Write-AtomicText (Join-Path $OutDir "plan.json") (ConvertTo-JsonText ([ordered]@{ summary = $summary; groups = [object[]]$ordered }))
    Write-AtomicText (Join-Path $OutDir "summary.json") (ConvertTo-JsonText $summary)
    $rows = @("order`tgroupId`tclass`tconfidence`tstate`trecheck`tregistrable`tpriority`toverdue`tstreamer`tgame`tkind`tvideos`tfirst`tlast`tplaylistCheck`tblockers`treason")
    $o = 0; foreach ($g in $ordered) { $o++; $rows += (@($o, $g.groupId, $g.classificationDetail, $g.confidence, $g.reviewState, $g.needsRecheck, $g.registrable, $g.priorityScore, $g.overdue, $g.streamer, $g.game, $g.kind, @($g.videoIds).Count, $g.firstDate, $g.lastDate, $g.playlistCheck.status, (@($g.blockers) -join " / "), (@($g.reasons) -join " / ")) -join "`t") }
    [IO.File]::WriteAllText((Join-Path $OutDir "plan.tsv"), (($rows -join "`n") + "`n"), $utf8)
  }
  if ($SaveDecisions) { Save-Decisions }
  Write-Output ("分類: " + (($byClass.Keys | ForEach-Object { "$_ $($byClass[$_].groups)組/$($byClass[$_].videos)本" }) -join " / "))
  Write-Output ("入力 $($allCands.Count) 件(pending $($disp.pendingTotal)) → 登録済み $($disp.alreadyRegisteredInData)・再生リスト収録 $($disp.inRegisteredPlaylist)・ゲームなし $($disp.noGame)・グループ化 $groupedVideos 本 / グループ $($groups.Count)")
  exit 0
}

# ---- 登録案(emit)。承認済み・再確認不要・確認済みのグループだけ ----
if (-not $OutDir) { Stop-Plan "emit には -OutDir が必要です" }
# ジャンルの正規情報源(GAMES)。登録案を作るときだけ読む
$corePath = Join-Path $DataDir "data-core.js"
if (-not (Test-Path -LiteralPath $corePath)) { Stop-Plan "必要なファイルがありません: $corePath" }
$genreModule = Join-Path $PSScriptRoot "game-genre.ps1"
if (-not (Test-Path -LiteralPath $genreModule)) { Stop-Plan "game-genre.ps1 がありません(ジャンルを確認できないため登録案は作りません): $genreModule" }
. $genreModule
try { $genreTable = New-GameGenreTable $corePath } catch { Stop-Plan "data-core.js を読めません: $($_.Exception.Message)" }
$genreReview = New-Object System.Collections.Generic.List[object]
New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
$maxNum = 0; foreach ($p in $plays) { $m = [regex]::Match($p.id, '^single-(\d+)$'); if ($m.Success -and [int]$m.Groups[1].Value -gt $maxNum) { $maxNum = [int]$m.Groups[1].Value } }
$candById = @{}; foreach ($c in $allCands) { $candById[(Get-Str $c.videoId)] = $c }
$ready = New-Object System.Collections.Generic.List[object]; $blockedOut = New-Object System.Collections.Generic.List[object]; $newNum = $maxNum
function ConvertTo-JsLiteral([string]$s) { return '"' + ($s -replace '\\', '\\' -replace '"', '\"') + '"' }
$snippet = New-Object System.Text.StringBuilder
# 取得日時の確認(DISCOVER-189F-3B)。無い・読めない・未来(10分超)・28日以上の候補は登録案にしない。現在日時で補わない
function ConvertTo-FetchedUtc($value) {
  if ($value -is [datetime]) { return $value.ToUniversalTime() }
  $dto = [DateTimeOffset]::MinValue; $s = Get-Str $value
  if ($s -and [DateTimeOffset]::TryParse($s, $inv, [Globalization.DateTimeStyles]::RoundtripKind, [ref]$dto)) { return $dto.UtcDateTime }
  return $null
}
function Get-FetchGate($t) {
  if ($null -eq $t) { return "undated" }
  if (($t - $nowDto.UtcDateTime).TotalMinutes -gt 10) { return "future" }
  if (($nowDto.UtcDateTime - $t).TotalDays -ge 28) { return "expired" }
  return "ok"
}
function Get-CandidateFetchedUtc($c) {
  foreach ($k in @("fetchedAt", "lastSeenAt", "firstSeenAt")) { if (Get-Str $c.$k) { return (ConvertTo-FetchedUtc $c.$k) } }
  return $null
}
foreach ($g in ($groups | Sort-Object { $_.groupId })) {
  $r = $decById[$g.groupId]
  if ((Get-Str $r.state) -ne "approved") { continue }   # 未承認・保留・却下からは登録案を作らない
  $bl = New-Object System.Collections.Generic.List[string]
  if ([bool]$r.needsRecheck) { $bl.Add("再確認が必要: " + (Get-Str $r.recheckReason)) }
  if ((Get-Str $r.approvedFingerprint) -ne $g.fingerprint) { $bl.Add("承認後に動画構成が変わっています(再承認が必要)") }
  foreach ($x in @($g.blockers)) { $bl.Add([string]$x) }
  $isEApproved = (@("E:weak-signal", "E:ambiguous-game") -contains $g.classificationDetail)
  if ($isEApproved) {
    $av = @($r.approvedVideoIds)
    if ($av.Count -lt 2 -or -not (Get-Str $r.approvalEvidence).Trim() -or -not ($r.confirmations -and $r.confirmations.sameGame -and $r.confirmations.sameStreamer -and $r.confirmations.sameSeries)) { $bl.Add("E の承認記録(根拠・一致確認・動画ID)が不足しています") }
    if (@($av | Where-Object { @($g.videoIds) -notcontains $_ }).Count -gt 0) { $bl.Add("承認した動画IDが現在の候補にありません") }
    if ($g.existingEntryId) { $bl.Add("同じ配信者×ゲームの既存 multi があります(" + $g.existingEntryId + ")。追加は B として再判定が必要") }
  }
  if (-not $isEApproved -and @("A1", "A2", "B", "D", "C2") -notcontains $g.classification) { $bl.Add("分類が登録対象ではありません($($g.classificationDetail))") }
  if ($g.classification -eq "C2") { if (-not (Get-Str $r.playlistCheckedAt)) { $bl.Add("playlistCheckedAt がありません") }; $u = @($g.videoIds | Where-Object { -not $verified.ContainsKey($_) }); if ($u.Count -gt 0) { $bl.Add("動画の公開状態が未確認($($u.Count)本)") } }
  $useIds = @($g.videoIds); if ($isEApproved) { $useIds = @($r.approvedVideoIds) }
  $vids = @($useIds | ForEach-Object { $candById[$_] } | Sort-Object { Get-Str $_.publishedDate }, { Get-Str $_.publishedAt }, { Get-Str $_.videoId })
  $oldest = $null; $gate = @{ expired = 0; undated = 0; future = 0 }
  foreach ($c in $vids) { $t = Get-CandidateFetchedUtc $c; $state = Get-FetchGate $t; if ($state -ne "ok") { $gate[$state]++ } elseif ($null -eq $oldest -or $t -lt $oldest) { $oldest = $t } }
  if (($gate.expired + $gate.undated + $gate.future) -gt 0) { $bl.Add("取得日時が使えない候補があります(28日以上 $($gate.expired)本・日時なし $($gate.undated)本・未来 $($gate.future)本)。取得し直してください") }
  if ($VerifiedVideosPath) {
    $checked = ConvertTo-FetchedUtc $verifiedAt
    if ((Get-FetchGate $checked) -ne "ok") { $bl.Add("公開状態の確認記録(checkedAt)が28日以上前か、日時がありません。確認し直してください") }
    elseif ($null -ne $oldest -and $checked -lt $oldest) { $oldest = $checked }
  }
  if ($g.classification -eq "C2" -and (Get-Str $r.playlistCheckedAt) -and (Get-FetchGate (ConvertTo-FetchedUtc $r.playlistCheckedAt)) -ne "ok") { $bl.Add("playlistCheckedAt が28日以上前です。再生リストを確認し直してください") }
  $genreInfo = $null
  if ($g.classification -ne "B") {
    # ジャンルは GAMES[].genre が正(QUALITY-13F-3B)。不正・未登録は登録案にしない
    $genreInfo = Get-GameGenreInfo $genreTable $g.game
    if (-not (Test-GameGenreRegistrable $genreInfo)) {
      $problem = Get-GameGenreProblem $genreInfo
      if ($genreInfo.status -ceq "unregistered") { $official = Resolve-OfficialGameName $g.game $corePath; if ($official) { $problem += "(正式名の候補: $official)" } }
      $bl.Add($problem); $genreReview.Add((New-GenreReviewEntry $genreInfo))
    }
  }
  if ($bl.Count -gt 0) { $blockedOut.Add([ordered]@{ groupId = $g.groupId; streamer = $g.streamer; game = $g.game; classification = $g.classificationDetail; blockers = [object[]]$bl.ToArray() }); continue }
  $videoObjs = @($vids | ForEach-Object { [ordered]@{ title = (Get-Str $_.title); url = "https://www.youtube.com/watch?v=" + (Get-Str $_.videoId); publishedDate = (Get-Str $_.publishedDate) } })
  $useBy = if ($null -ne $oldest) { $oldest.AddDays(28).ToString("yyyy-MM-dd'T'HH:mm:ss'Z'") } else { "" }   # この日時を過ぎた登録案は貼らない
  if ($g.classification -eq "B") {
    $ready.Add([ordered]@{ groupId = $g.groupId; type = "append-to-multi"; useBy = $useBy; existingEntryId = $g.existingEntryId; streamer = $g.streamer; game = $g.game; addVideos = [object[]]$videoObjs })
  } else {
    $newNum++; $newId = "single-" + $newNum.ToString("000")
    $suffix = if ($g.kind -eq "event") { " 大会・コラボ 配信まとめ" } elseif ($g.kind -like "mode:*") { " (" + ($g.kind -replace '^mode:', '') + ") 配信まとめ" } else { " 配信まとめ" }
    $entry = [ordered]@{ id = $newId; title = ($g.game + $suffix); streamer = $g.streamer; game = $g.game; format = "multi"; videos = [object[]]$videoObjs; note = "専用再生リストなし"; addedDate = $Today }
    if ($genreInfo.genre) { $entry.Insert(4, "genre", $genreInfo.genre) }   # 未分類は genre を省略する
    if ($genreInfo.status -ceq "unclassified") { $genreReview.Add((New-GenreReviewEntry $genreInfo)) }
    if ($g.classification -eq "C2") { $entry.separateSeriesFrom = (@($g.playlistEntryIds) -join ","); $entry.separateSeriesReason = ("登録済み再生リストの更新が止まった後の別シリーズ(" + $g.reasons[0] + ")"); $entry.playlistCheckedAt = (Get-Str $r.playlistCheckedAt) }
    $ready.Add([ordered]@{ groupId = $g.groupId; type = "new-multi"; useBy = $useBy; entry = $entry })
    [void]$snippet.AppendLine("  {")
    [void]$snippet.AppendLine("    id: " + (ConvertTo-JsLiteral $entry.id) + ","); [void]$snippet.AppendLine("    title: " + (ConvertTo-JsLiteral $entry.title) + ",")
    [void]$snippet.AppendLine("    streamer: " + (ConvertTo-JsLiteral $entry.streamer) + ","); [void]$snippet.AppendLine("    game: " + (ConvertTo-JsLiteral $entry.game) + ",")
    if ($entry.Contains("genre")) { [void]$snippet.AppendLine("    genre: " + (ConvertTo-JsLiteral $entry.genre) + ",") }
    [void]$snippet.AppendLine('    format: "multi",'); [void]$snippet.AppendLine("    videos: [")
    foreach ($v in $videoObjs) { [void]$snippet.AppendLine("      { title: " + (ConvertTo-JsLiteral $v.title) + ", url: " + (ConvertTo-JsLiteral $v.url) + ", publishedDate: " + (ConvertTo-JsLiteral $v.publishedDate) + " },") }
    [void]$snippet.AppendLine("    ],"); [void]$snippet.AppendLine('    note: "専用再生リストなし",')
    if ($entry.Contains("separateSeriesFrom")) { [void]$snippet.AppendLine("    separateSeriesFrom: " + (ConvertTo-JsLiteral $entry.separateSeriesFrom) + ","); [void]$snippet.AppendLine("    separateSeriesReason: " + (ConvertTo-JsLiteral $entry.separateSeriesReason) + ","); [void]$snippet.AppendLine("    playlistCheckedAt: " + (ConvertTo-JsLiteral $entry.playlistCheckedAt) + ",") }
    [void]$snippet.AppendLine("    addedDate: " + (ConvertTo-JsLiteral $entry.addedDate) + ","); [void]$snippet.AppendLine("  },")
  }
}
if ($genreReview.Count -gt 0) {
  try { [void](Update-GenreReviewFile (Join-Path $OutDir "genre-review.json") $genreReview.ToArray() $Today) }
  catch { Stop-Plan ("要確認の記録を保存できないため登録案を出しません(対象: " + (@($genreReview | ForEach-Object { $_.game } | Select-Object -Unique) -join ", ") + "): " + $_.Exception.Message) }
}
Write-AtomicText (Join-Path $OutDir "proposals.json") (ConvertTo-JsonText ([ordered]@{ generatedAt = $nowStr; ruleVersion = $script:RuleVersion; note = "登録案(本番の data-standalone.js には書き込んでいません)。人が確認して反映すること"; ready = [object[]]$ready.ToArray(); blocked = [object[]]$blockedOut.ToArray() }))
[IO.File]::WriteAllText((Join-Path $OutDir "data-standalone-additions.js.txt"), $snippet.ToString(), $utf8)
Write-Output "登録案: 出力可能 $($ready.Count) グループ / 保留(確認未完了) $($blockedOut.Count) → $OutDir"
exit 0
