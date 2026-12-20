<#
.SYNOPSIS
  単発実況(STANDALONE_PLAYS)を通常の再生リスト(PLAYLISTS)へ、人の承認を経て移行する。
  既定はすべて「確認だけ」。データを書き換えるのは -Action apply -Apply のときだけ。

.DESCRIPTION
  候補検出 → 内容確認 → 人の承認 → 安全性の再検証 → 移行の適用(判定・適用の中身は standalone-migration-approval.ps1)

    1. 候補検出: report-standalone-followups.ps1 で reports\standalone-followups.json を作る(YouTube API・キャッシュつき)
    2. -Action init    : レポートから候補を作り、状態ファイルに取り込む(新しい候補は pending)
    3. -Action list    : 候補・状態・適用できるか(理由)を表示する(reports\standalone-migration\candidates.md にも書く)
    4. -Action approve -Id <候補>  : 承認する(状態ファイルだけを変える)。適用できない候補は承認できない
       -Action reject  -Id <候補>  : 却下する / -Action reset -Id <候補>: pending に戻す
    5. -Action check   : 適用前の確認(API を使わない。データ・状態ファイルを変えない)。approved の候補(-Id を付ければ状態を問わず指定の候補)の
                         データとの整合・重複・書き換えのシミュレーションと、実行すると変わるファイルを表示する。対象が0件なら「適用対象なし」で正常終了
       -Action apply   : approved の候補を再検証して、適用できるかを表示する(dry-run。データは変えない)
       -Action apply -Apply : 再検証に通った approved の候補だけを適用する(1件ずつ。失敗したらそこで止めて元に戻す)

  状態(状態ファイルの status): pending(未確認)/ approved(承認済み)/ rejected(却下)/ applied(適用済み)/ error(適用時のエラー)
  名前・動画数・可否の理由は画面にだけ表示する(-Action list)。
  -Id は候補のキー(<単発実況ID>|<type>|<再生リストID>)か、候補が1つだけの単発実況ID。

  -Apply の条件(どれかを満たさなければ何も書き換えない):
    YouTube APIキーがある(移行先の再生リストの中身・所有チャンネルを適用直前に取り直す)/
    data-playlists.js・data-standalone.js に未コミットの変更が無い(適用結果を git diff で確認・取り消せるように)

  適用後: 1件以上を正常に適用したときだけ、派生データを既存の生成コマンドで作り直す
    (generate-counts.ps1・node generate-home-data.js / generate-detail-data.js / generate-list-data.js / generate-genre-data.js と各 --check)。
    新しい再生リストの addedDate(新着・NEW の基準)は単発実況の addedDate を引き継ぐ(移行した日を新着日にしない)。
  その後にすること(このスクリプトは行わない):
    refresh-playlist-meta.ps1 -OnlyMissing(新しい再生リストのサムネイル・更新日)、validate-data.ps1・check-site.ps1 → git diff を確認して commit
  取り消し: git checkout -- data-playlists.js data-standalone.js(commit 前。派生データは生成コマンドで作り直す)。
    適用中のバックアップは、適用・復元を確かめたら消す(公開データの写しを残さないため)。復元を確かめられないときだけ残し、場所を表示する

  書き込む場所: reports\standalone-migration\(git 管理外・公開対象外)。
    approvals.json・log.jsonl・candidates.md: 承認の判断だけ。YouTube から取得した名前・動画数は入れない(-Note にも動画・再生リストの名前を書かない)
    candidate-details.json: 判断に使う YouTube 由来の詳細。取得から28日で使わず、削除する(prune-local-reports.ps1 と、承認・却下などの保存時)。
    28日を過ぎた候補は承認・適用できない。レポートを作り直して init すると、以前の承認は pending に戻る
  APIキーは表示・保存しない。

.EXAMPLE
  .\report-standalone-followups.ps1
  .\migrate-standalone.ps1 -Action init
  .\migrate-standalone.ps1 -Action list
  .\migrate-standalone.ps1 -Action approve -Id single-001 -Note "動画タイトルで同じ実況と確認"
  .\migrate-standalone.ps1 -Action apply           # dry-run
  .\migrate-standalone.ps1 -Action apply -Apply    # 適用
#>
param(
  [ValidateSet('init', 'list', 'approve', 'reject', 'reset', 'check', 'apply')]
  [string]$Action = 'list',
  [string[]]$Id = @(),
  [string]$Note = '',
  [string]$Report = 'reports\standalone-followups.json',
  [string]$WorkDir = 'reports\standalone-migration',
  [switch]$Apply,
  [switch]$Offline,
  [int]$MaxUnits = 50,
  [string]$ApiKey = $env:YOUTUBE_API_KEY
)
$ErrorActionPreference = 'Stop'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $scriptDir 'standalone-matching.ps1')
. (Join-Path $scriptDir 'standalone-followups.ps1')
. (Join-Path $scriptDir 'standalone-migration-approval.ps1')

# ---- 書き込み先の確認(リポジトリ内なら reports\ の下だけ) ----
$rootFull = [IO.Path]::GetFullPath($scriptDir).TrimEnd('\')
$sep = [IO.Path]::DirectorySeparatorChar
function Resolve-RepoPath([string]$p) { return [IO.Path]::GetFullPath($(if ([IO.Path]::IsPathRooted($p)) { $p } else { Join-Path $scriptDir $p })) }
$workFull = Resolve-RepoPath $WorkDir
$reportsFull = Join-Path $rootFull 'reports'
if ($workFull.StartsWith($rootFull + $sep, [StringComparison]::OrdinalIgnoreCase) -and -not $workFull.StartsWith($reportsFull + $sep, [StringComparison]::OrdinalIgnoreCase)) {
  Write-Error "-WorkDir はリポジトリ内なら reports\ の下にしてください(git 管理外・公開対象外の場所): $WorkDir"; exit 1
}
$stateFile = Join-Path $workFull 'approvals.json'
$logFile = Join-Path $workFull 'log.jsonl'
$now = Get-Date
if ($Apply -and $Action -ne 'apply') { Write-Error '-Apply は -Action apply のときだけ使えます'; exit 1 }

function Find-Candidate($state, [string]$idOrKey) {
  $c = @($state.candidates | Where-Object { $_.key -eq $idOrKey })
  if ($c.Count -eq 1) { return $c[0] }
  $c = @($state.candidates | Where-Object { $_.standaloneId -eq $idOrKey })
  if ($c.Count -eq 1) { return $c[0] }
  if ($c.Count -gt 1) { throw "単発実況 $idOrKey の候補が $($c.Count) つあります。キーで指定してください: $(@($c | ForEach-Object { $_.key }) -join ' / ')" }
  throw "候補が見つかりません: $idOrKey"
}

# 状態を読む。詳細の取得日時が分からないときは、使わずに件数を出して止める(自動では削除しない)
function Open-MigrationState {
  $state = Read-MigrationState $stateFile $now.ToUniversalTime()
  if ($state.details -eq 'unknown') { Write-Error "候補の詳細の取得日時が分からないため中止しました(1件。使わず、自動では削除しません)。人が確認してください: $(Get-MigrationDetailsPath $stateFile)"; exit 1 }
  $lost = @($state.candidates | Where-Object { $_.status -ne 'applied' -and -not ($_.PSObject.Properties['target'] -and $_.target) }).Count
  if ($lost) { Write-Warning "候補 $lost 件は、詳細が無いか取得から28日以上たったため承認・適用できません。report-standalone-followups.ps1 でレポートを作り直して -Action init してください" }
  return $state
}

function Write-CandidateList($state) {
  $order = @{ approved = 0; error = 1; pending = 2; rejected = 3; applied = 4 }
  $md = New-Object System.Text.StringBuilder
  [void]$md.AppendLine("<!-- migration-record v$($script:MigrationRecordVersion) -->")
  [void]$md.AppendLine('# 単発実況 → 再生リスト 移行候補(承認状態)')
  [void]$md.AppendLine('')
  [void]$md.AppendLine("- 更新: $($state.updatedAt) / 元のレポート: $($state.reportGeneratedAt)")
  [void]$md.AppendLine('- 状態: ' + ((@('pending', 'approved', 'rejected', 'applied', 'error') | ForEach-Object { $s = $_; "$s $(@($state.candidates | Where-Object { $_.status -eq $s }).Count)" }) -join ' / '))
  [void]$md.AppendLine('- 名前・動画数・可否の理由は YouTube 由来の情報を含むため、ここには書かない。migrate-standalone.ps1 -Action list の画面で確認する')
  [void]$md.AppendLine('- 承認しても、適用(-Action apply -Apply)するまでデータは変わらない。適用前に YouTube API で再検証する')
  Write-Output ("候補 {0} 件 / " -f @($state.candidates).Count + ((@('pending', 'approved', 'rejected', 'applied', 'error') | ForEach-Object { $s = $_; "$s $(@($state.candidates | Where-Object { $_.status -eq $s }).Count)" }) -join ' / '))
  foreach ($c in @($state.candidates | Sort-Object { $order[$_.status] }, standaloneId)) {
    $okText = $(if ($c.status -eq 'applied') { '適用済み' } elseif ($c.eligible) { '適用可(承認・再検証が必要)' } else { '適用不可(要確認)' })
    $mdLines = @(
      "## [$($c.status)] $($c.key)"
      "- VTuber: $($c.streamer) / ゲーム: $($c.game)$(if ($c.inLatestReport -eq $false) { ' / ※最新のレポートに無い' })"
      "- 移行先: https://www.youtube.com/playlist?list=$($c.playlistId)"
      "- 可否: $okText"
    )
    if ($c.error) { $mdLines += "  - エラー: $($c.error)" }
    foreach ($l in $mdLines) { [void]$md.AppendLine($l) }
    [void]$md.AppendLine('')
    $sa = $c.standalone
    $lines = @("## [$($c.status)] $($c.key)")
    if ($c.status -ne 'applied') { $lines += @(
      "- VTuber: $($c.streamer) / ゲーム: $($c.game) / ランク: $($c.rank)$(if ($c.inLatestReport -eq $false) { ' / ※最新のレポートに無い' })"
      "- 現在の単発実況: $($c.standaloneId)「$($sa.title)」 format=$($sa.format) / 動画 $(@($sa.videoIds).Count) 本: $(@($sa.videoIds) -join ', ')"
      "- 移行先: $(if ($c.type -eq 'new-playlist') { '新規登録 ' + $c.newPlaylistId } else { '登録済み ' + $c.target.registeredId }) / 再生リストID $($c.playlistId)「$($c.target.title)」 / 動画数 $(if ($null -ne $c.target.count) { $c.target.count } else { '不明' }) / 既存の動画: $(if ($c.target.videoInPlaylist -eq $true) { 'あり(レポート時点)' } else { '未確認' })"
      "- 重複: $(@($c.duplicates) -join ' / ')"
      "- 企画の疑い: $(if (@($c.blockers | Where-Object { $_ -match '企画' }).Count) { @($c.blockers | Where-Object { $_ -match '企画' }) -join ' / ' } else { 'なし' })"
      "- 可否: $okText"
    ) }
    foreach ($b in @($c.blockers)) { $lines += "  - 理由: $b" }
    foreach ($w in @($c.warnings)) { $lines += "  - 注意: $w" }
    if ($c.error) { $lines += "  - エラー: $($c.error)" }
    if ($c.PSObject.Properties['appliedRecord'] -and $c.appliedRecord) {
      $rec = $c.appliedRecord; $sa0 = $rec.before.standalone
      $lines += "  - 移行記録($($rec.appliedAt)): 移行前 単発実況 $($sa0.id)(動画 $(@($sa0.videos).Count) 本)→ 移行後 $(if ($rec.after.addedPlaylist) { '再生リスト ' + $rec.after.addedPlaylist.id + '(' + $rec.after.playlistId + ')を追加' } else { '登録済みの再生リスト ' + $rec.after.registeredPlaylist + ' に整理' }) / 単発実況 $(@($rec.counts.standalone) -join '→') 件・再生リスト $(@($rec.counts.playlists) -join '→') 件$(if ($rec.backupDir) { " / バックアップ $($rec.backupDir)" })"
    }
    foreach ($l in $lines) { Write-Output $l }
    Write-Output ''
  }
  if (-not (Test-Path -LiteralPath $workFull)) { New-Item -ItemType Directory -Path $workFull -Force | Out-Null }
  [IO.File]::WriteAllText((Join-Path $workFull 'candidates.md'), $md.ToString(), (New-Object System.Text.UTF8Encoding($false)))
  Write-Output "一覧(名前なし): $(Join-Path $workFull 'candidates.md')"
}

switch ($Action) {
  'init' {
    $reportFull = Resolve-RepoPath $Report
    if (-not (Test-Path -LiteralPath $reportFull)) { Write-Error "レポートがありません。先に report-standalone-followups.ps1 を実行してください: $Report"; exit 1 }
    $fresh = Get-RetentionInput $reportFull $scriptDir ([datetime]::UtcNow)
    if (-not $fresh.usable) { Write-Error $fresh.message; exit 1 }
    $rep = [IO.File]::ReadAllText($reportFull, [Text.Encoding]::UTF8) | ConvertFrom-Json
    $site = Read-MigrationSiteData $scriptDir
    $cands = New-MigrationCandidates $rep $site
    $state = Merge-MigrationCandidates (Open-MigrationState) $cands $site $now ([string]$rep.generatedAt)
    Write-MigrationState $state $stateFile $now
    $details = Get-MigrationDetailsPath $stateFile
    if (Test-Path -LiteralPath $details) { Write-RetentionPathWarning $scriptDir $details }
    Update-MigrationChecks $state $site
    Write-MigrationLog $logFile $now 'init' ([ordered]@{ report = [string]$rep.generatedAt; candidates = @($state.candidates).Count })
    Write-Output "レポート $($rep.generatedAt)($($rep.mode))から候補 $(@($cands).Count) 件を取り込みました(データは変更していません)"
    Write-CandidateList $state
  }
  'list' { $state = Open-MigrationState; if (@($state.candidates).Count) { Update-MigrationChecks $state (Read-MigrationSiteData $scriptDir) }; Write-CandidateList $state }
  { $_ -in 'approve', 'reject', 'reset' } {
    if (-not $Id.Count) { Write-Error '-Id を指定してください'; exit 1 }
    $state = Open-MigrationState
    if (@($state.candidates).Count) { Update-MigrationChecks $state (Read-MigrationSiteData $scriptDir) }
    foreach ($x in $Id) {
      $c = Find-Candidate $state $x
      [void](Set-MigrationDecision $state $c.key $Action $now $Note)
      Write-MigrationLog $logFile $now $Action ([ordered]@{ key = $c.key; note = $Note })
      Write-Output "$($c.key): $($c.status)(状態ファイルだけを変更。データは変更していません)"
    }
    Write-MigrationState $state $stateFile $now
  }
  'check' {
    Write-Output '=== 適用前の確認(check。API を使わない・データと状態ファイルを変更しない) ==='
    $missing = @('data-core.js', 'data-playlists.js', 'data-standalone.js' | Where-Object { -not (Test-Path -LiteralPath (Join-Path $scriptDir $_)) })
    if ($missing.Count) { Write-Output "NG: データファイルが無い: $($missing -join ', ')"; exit 1 }
    if (-not (Test-Path -LiteralPath $stateFile)) { Write-Output "状態ファイルがありません($stateFile)。適用対象なし"; exit 0 }
    $state = Open-MigrationState
    $targets = @($state.candidates | Where-Object { $_.status -eq 'approved' })
    if ($Id.Count) { $targets = @($Id | ForEach-Object { Find-Candidate $state $_ }) }
    Write-Output ("候補 {0} 件 / 承認済み {1} 件 / 確認する候補 {2} 件" -f @($state.candidates).Count, @($state.candidates | Where-Object { $_.status -eq 'approved' }).Count, $targets.Count)
    if (-not $targets.Count) { Write-Output '適用対象なし(承認済みの候補がありません)。何も変更していません'; exit 0 }
    $site = Read-MigrationSiteData $scriptDir
    Update-MigrationChecks $state $site
    Write-Output "データの読み込み: OK(単発実況 $(@($site.standalone).Count) 件 / 再生リスト $(@($site.playlists).Count) 件)"
    $ng = 0
    # git が無い・リポジトリ外でも確認は続ける(標準エラーを例外にしない)
    $dirty = @(); $gitOk = $false; $prevEap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    try { $dirty = @(& git -C $scriptDir status --porcelain -- data-playlists.js data-standalone.js 2>$null); $gitOk = ($LASTEXITCODE -eq 0) } catch { $gitOk = $false } finally { $ErrorActionPreference = $prevEap }
    if (-not $gitOk) { Write-Output '注意: git の状態を確認できない(-Apply は git で未コミットの変更が無いことを確かめてから書き換える)' }
    elseif ($dirty.Count) { Write-Output "注意: data-playlists.js / data-standalone.js に未コミットの変更がある(このままでは -Apply は実行されない): $($dirty -join ', ')" }
    # 確認する候補どうしの重複(同じ単発実況・同じ移行先を2回適用しない)
    foreach ($g in @($targets | Group-Object standaloneId | Where-Object { $_.Count -gt 1 })) { Write-Output "NG: 同じ単発実況 $($g.Name) の候補が複数ある: $(@($g.Group | ForEach-Object { $_.key }) -join ' / ')"; $ng++ }
    foreach ($g in @($targets | Group-Object playlistId | Where-Object { $_.Count -gt 1 })) { Write-Output "NG: 同じ移行先 $($g.Name) の候補が複数ある: $(@($g.Group | ForEach-Object { $_.key }) -join ' / ')"; $ng++ }
    $tempRoot = [IO.Path]::GetTempPath()
    foreach ($c in $targets) {
      $plan = Test-MigrationPlan $c $site $scriptDir $tempRoot $now
      Write-Output ''
      Write-Output "- [$(if ($plan.ok) { 'OK' } else { 'NG' })] $($c.key)($($c.streamer) × $($c.game) / status: $($c.status))"
      foreach ($x in @($plan.problems)) { Write-Output "    問題: $x" }
      foreach ($x in @($plan.warnings)) { Write-Output "    注意: $x" }
      foreach ($x in @($c.reportFlags)) { Write-Output "    レポートの要確認: $x" }
      foreach ($x in @($plan.changes)) { Write-Output "    変更されるファイル: $x" }
      if (-not $plan.ok) { $ng++ }
    }
    Write-Output ''
    Write-Output '適用(-Action apply -Apply)で変わるもの:'
    Write-Output '  - data-playlists.js(new-playlist のとき1件追加)/ data-standalone.js(1件削除)'
    Write-Output '  - reports\standalone-migration\ の approvals.json・log.jsonl(git 管理外。名前・動画数は入れない)'
    Write-Output '  - 適用後に自動で作り直す派生データ: data-counts.js / data-home.js / data-new.js / data-genres.js / data\(詳細ページ用)'
    Write-Output '  - 新しい再生リストの追加日(新着・NEW の基準)は、移行した日ではなく単発実況の追加日を引き継ぐ'
    Write-Output '  - 変わらないもの: data-core.js・data-series.js・sitemap.xml・robots.txt・HTML(ゲーム・VTuberの URL と index は変わらない)'
    Write-Output "確認の結果: $(if ($ng) { "NG $ng 件(このままでは適用しない)" } else { 'すべて OK(適用時は YouTube API で移行先を確認し直す)' })。データ・状態ファイルは変更していません(API ユニット 0)"
    if ($ng) { exit 1 } else { exit 0 }
  }
  'apply' {
    $state = Open-MigrationState
    if (@($state.candidates).Count) { Update-MigrationChecks $state (Read-MigrationSiteData $scriptDir) }
    $targets = @($state.candidates | Where-Object { $_.status -eq 'approved' })
    if ($Id.Count) { $keys = @($Id | ForEach-Object { (Find-Candidate $state $_).key }); $targets = @($targets | Where-Object { $keys -contains $_.key }) }
    if (-not $targets.Count) { Write-Output '承認済み(approved)の候補がありません。何も変更していません'; exit 0 }
    $useApi = (-not $Offline) -and [bool]$ApiKey
    if ($Apply) {
      if (-not $useApi) { Write-Error '-Apply には YouTube APIキー(移行先の再確認)が必要です。何も変更していません'; exit 1 }
      # 適用で書き換えるファイル(データ・作り直す派生データ)に未コミットの変更があれば止める(適用結果を git diff で確認・取り消せるように)
      $dirty = @(& git -C $scriptDir status --porcelain -- data-playlists.js data-standalone.js data-counts.js data-home.js data-new.js data-genres.js data)
      if ($LASTEXITCODE -ne 0) { Write-Error 'git の状態を確認できません。何も変更していません'; exit 1 }
      if ($dirty.Count) { Write-Error "データ・派生データに未コミットの変更があります。先に確認してください。何も変更していません: $($dirty -join ', ')"; exit 1 }
    }
    $client = $null
    if ($useApi) {
      $httpGet = { param($endpoint, $query) Invoke-RestMethod -Uri ("https://www.googleapis.com/youtube/v3/" + $endpoint + "?" + $query + "&key=" + [uri]::EscapeDataString($ApiKey)) -Method Get -TimeoutSec 30 }
      $client = New-FollowupApiClient $httpGet $MaxUnits $null $now $ApiKey
    }
    Write-Output "=== 移行の$(if ($Apply) { '適用' } else { '確認(dry-run。データは変更しない)' }) / 対象 $($targets.Count) 件 / 確認方法: $(if ($useApi) { 'YouTube API' } else { 'API なし(移行先の再確認はしない)' }) ==="
    # 適用の手順(1件ずつ再検証 → 適用 → 状態を保存。1件以上を正常に適用したときだけ派生データを作り直す)は
    # standalone-migration-approval.ps1 の Invoke-MigrationApplyRun。移行先の現在の状態は API で取る(API なしなら取らない)
    $getLive = $(if ($client) { { param($plId) Get-MigrationLiveTarget $script:MigrationCliClient $plId } } else { $null })
    $script:MigrationCliClient = $client
    $run = Invoke-MigrationApplyRun $state $targets @{ root = $scriptDir; workDir = $workFull; now = $now; apply = [bool]$Apply; getLive = $getLive; stateFile = $stateFile; logFile = $logFile }
    foreach ($l in $run.lines) { Write-Output $l }
    if ($client) { Write-Output "API ユニット: $($client.units)(上限 $MaxUnits)" }
    if ($run.derived -and -not $run.derived.ok) { Write-Warning '派生データの作り直しに失敗した項目があります(移行したデータはそのまま)。上の NG のコマンドを手で実行し、check-site.ps1 で確認してください' }
    if ($run.appliedNow) { Write-Output '次に: refresh-playlist-meta.ps1 -OnlyMissing(新しい再生リストのサムネイル・更新日。取得日時も記録される)→ validate-data.ps1・check-site.ps1 → git diff を確認して commit' }
  }
}
exit 0
