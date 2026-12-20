<#
.SYNOPSIS
  手動の調査で PC に残る YouTube API 由来データ(レポート・取得結果・キャッシュ)の保存期限の判定と削除(QUALITY-24B-4)。
  ほかのスクリプトから dot-source して使う。確認・削除の入口は prune-local-reports.ps1。API は使わない。

.DESCRIPTION
  ■ 期限: API から取得した日時から28日。28日に達したデータは使わず、削除の対象にする(公開データの期限は fetch-age.js が担当)。
  ■ 取得日時の決め方
    - レポートの作成日(generatedAt)・フォルダ名の日付・ファイルの更新日時は、取得日時の代わりに使わない
    - 取得日時が複数あるときは最も古いものを使う
    - 取得日時が無い・読めない・時差の表記が無い・未来(10分超)のものは「不明」。推測で補わず、使わない・自動削除しない・件数だけ報告する
    - 日付だけの値(YYYY-MM-DD)は、どの時差でもそれより新しくならないように、その日の 00:00 (UTC+14) として扱う(安全側)
  ■ 取得日時の記録(どれか1つ)
    - フォルダ内の retention.json          { version, fetchedAt: [日時, ...] }
    - <ファイル名>.retention.json          { version, fetchedAt, sha256 }  中身と sha256 が合わなければ「不明」
    - JSON 自身の apiFetchedAt: [日時, ...]  空の配列 = API 由来のデータを含まない(自サイトの情報だけ。対象外)
    - 単発実況の確認キャッシュ・再生リスト更新のキャッシュは、項目ごとの取得日時
  ■ 削除してよいのは Get-RetentionUnits に書いた場所・名前・形式だけ。Git 管理のファイル、discovered-playlists.sample.json、
    移行の承認記録(reports\standalone-migration の approvals.json・log.jsonl・candidates.md。API 由来のデータを含まない形式のものだけ)、除外の記録(rejected-playlists.json)、探索履歴(search-history.json。自サイトの記録と件数だけ)、
    catalog-dup-review-* は対象にしない。1回の上限($script:RetentionMaxUnits / $script:RetentionMaxFiles)を超えるときは1件も削除しない
#>

$script:RetentionDays = 28
$script:RetentionFutureMinutes = 10
$script:RetentionMaxUnits = 20
$script:RetentionMaxFiles = 400
$script:RetentionRecordName = 'retention.json'
$script:RetentionLog = 'reports/retention-log.jsonl'

# 日時 → UTC。読めない・時差が分からない値は $null(現在日時で補わない)
function ConvertTo-RetentionUtc($value) {
  if ($value -is [DateTimeOffset]) { return $value.UtcDateTime }
  if ($value -is [datetime]) { if ($value.Kind -eq [DateTimeKind]::Unspecified) { return $null }; return $value.ToUniversalTime() }   # PowerShell 7 は JSON の日時を自動で変換する
  if ($value -isnot [string]) { return $null }
  $inv = [Globalization.CultureInfo]::InvariantCulture
  $d = [DateTimeOffset]::MinValue
  if ($value -match '^\d{4}-\d{2}-\d{2}$') {
    if (-not [DateTimeOffset]::TryParseExact($value, 'yyyy-MM-dd', $inv, [Globalization.DateTimeStyles]::AssumeUniversal, [ref]$d)) { return $null }
    if ($d.Year -lt 2005) { return $null }
    return $d.UtcDateTime.AddHours(-14)
  }
  if ($value -notmatch '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$') { return $null }
  if (-not [DateTimeOffset]::TryParse($value, $inv, [Globalization.DateTimeStyles]::None, [ref]$d)) { return $null }
  if ($d.Year -lt 2005) { return $null }   # YouTube より前の日時は壊れた値とみなす
  return $d.UtcDateTime
}

# 取得日時の一覧 → 状態。own=API由来なし / ok=28日未満 / expired=28日以上 / unknown=無い・不正・未来(1つでもあれば全体を不明にする)
function Get-RetentionState($values, [datetime]$now) {
  $now = $now.ToUniversalTime()
  if ($null -eq $values) { return [pscustomobject]@{ state = 'unknown'; oldest = $null; reason = '取得日時の記録なし' } }
  $list = @($values)
  if (-not $list.Count) { return [pscustomobject]@{ state = 'own'; oldest = $null; reason = '' } }
  $oldest = $null
  foreach ($v in $list) {
    $t = ConvertTo-RetentionUtc $v
    if ($null -eq $t) { return [pscustomobject]@{ state = 'unknown'; oldest = $null; reason = '読めない取得日時' } }
    if (($t - $now).TotalMinutes -gt $script:RetentionFutureMinutes) { return [pscustomobject]@{ state = 'unknown'; oldest = $null; reason = '未来の取得日時' } }
    if ($null -eq $oldest -or $t -lt $oldest) { $oldest = $t }
  }
  $state = $(if (($now - $oldest).TotalDays -ge $script:RetentionDays) { 'expired' } else { 'ok' })
  return [pscustomobject]@{ state = $state; oldest = $oldest; reason = '' }
}

function Format-RetentionUtc([datetime]$t) { return $t.ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", [Globalization.CultureInfo]::InvariantCulture) }

# 取得日時の記録を書く。$file を渡すとそのファイル用(中身の sha256 つき)、$dir ならフォルダ用
function Write-RetentionRecord([string]$dir, [string]$file, [object[]]$fetchedAt) {
  $dates = [object[]]@($fetchedAt | Where-Object { $null -ne $_ } | ForEach-Object { if ($_ -is [datetime]) { Format-RetentionUtc $_ } else { [string]$_ } })
  $rec = [ordered]@{ version = 1; note = 'API から取得した日時の記録(local-retention.ps1)。28日で使用停止・削除'; fetchedAt = $dates }
  if ($file) { $rec.sha256 = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash; $path = $file + '.' + $script:RetentionRecordName } else { $path = Join-Path $dir $script:RetentionRecordName }
  [IO.File]::WriteAllText($path, ($rec | ConvertTo-Json -Depth 4), (New-Object System.Text.UTF8Encoding($false)))
}

function Read-RetentionJson([string]$path) {
  try { return (ConvertFrom-Json ([IO.File]::ReadAllText($path, [Text.Encoding]::UTF8))) } catch { return $null }
}

# 記録ファイルの取得日時(無い・壊れている・中身と合わないときは $null = 不明)。配列は , で包んで返す
function Read-RetentionRecord([string]$path, [string]$file) {
  $j = Read-RetentionJson $path
  if ($null -eq $j -or $j -is [array] -or $j.version -ne 1 -or -not $j.PSObject.Properties['fetchedAt'] -or $null -eq $j.fetchedAt) { return $null }
  if ($file -and [string]$j.sha256 -ne (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash) { return $null }
  return , @($j.fetchedAt)
}

# ファイル1つの取得日時(記録 → JSON 自身の順)。分からなければ $null
function Get-RetentionFileDates([string]$path) {
  $side = $path + '.' + $script:RetentionRecordName
  if (Test-Path -LiteralPath $side) { $r = Read-RetentionRecord $side $path; if ($null -eq $r) { return $null }; return , $r }
  if ([IO.Path]::GetExtension($path) -ne '.json') { return $null }
  $j = Read-RetentionJson $path
  if ($null -eq $j -or $j -is [array]) { return $null }
  $name = [IO.Path]::GetFileName($path)
  $dates = New-Object System.Collections.Generic.List[object]
  if ($name -eq 'standalone-followups-cache.json') {
    if ($j.version -ne 2 -or $null -eq $j.entries) { return $null }   # 1 は、合わせた一覧に古い取得分の日時が残っていない
    foreach ($p in $j.entries.PSObject.Properties) { $dates.Add($p.Value.fetchedAt); if ($p.Value.PSObject.Properties['oldestAt']) { $dates.Add($p.Value.oldestAt) } }
    return , $dates.ToArray()
  }
  if ($name -eq 'playlist-meta-cache.json') {
    foreach ($p in $j.PSObject.Properties) {
      $has = @($p.Value.PSObject.Properties.Name)
      if (@('itemCount', 'date', 'videoThumb', 'latestThumb', 'latestVideoId' | Where-Object { $has -contains $_ }).Count) { $dates.Add($p.Value.checkedAt) }
      if ($has -contains 'playlistThumb') { $dates.Add($p.Value.playlistThumbAt) }
    }
    return , $dates.ToArray()
  }
  if ($j.PSObject.Properties['apiFetchedAt'] -and $null -ne $j.apiFetchedAt) { return , @($j.apiFetchedAt) }
  return $null
}

# 探索の入力として読むファイルの確認。usable=$true のときだけ読んでよい
function Get-RetentionInput([string]$path, [string]$root, [datetime]$now) {
  $full = [IO.Path]::GetFullPath($path)
  if ($full -ieq [IO.Path]::GetFullPath((Join-Path $root 'discovered-playlists.sample.json'))) { return [pscustomobject]@{ usable = $true; state = 'own'; oldest = $null; message = '' } }
  $dates = Get-RetentionFileDates $full
  if ($null -eq $dates -and -not (Test-Path -LiteralPath ($full + '.' + $script:RetentionRecordName))) {
    $rec = Join-Path (Split-Path -Parent $full) $script:RetentionRecordName
    if (Test-Path -LiteralPath $rec) { $dates = Read-RetentionRecord $rec '' }
  }
  $s = Get-RetentionState $dates $now
  $msg = ''
  if ($s.state -eq 'unknown') { $msg = "取得日時が分からないデータのため読み込みません(1件。$($s.reason))。API で取り直すか、不要なら手で削除してください" }
  if ($s.state -eq 'expired') { $msg = "取得から$($script:RetentionDays)日以上たったデータのため読み込みません(1件。取得 $(Format-RetentionUtc $s.oldest))。API で取り直してください" }
  return [pscustomobject]@{ usable = ($s.state -eq 'ok' -or $s.state -eq 'own'); state = $s.state; oldest = $s.oldest; message = $msg }
}

function Test-RetentionReparse($item) { return [bool]($item.Attributes -band [IO.FileAttributes]::ReparsePoint) }

# ---- 単発実況の移行の承認記録(reports\standalone-migration。migrate-standalone.ps1)----
# 承認の判断(サイト独自)は approvals.json・log.jsonl・candidates.md、API 由来の詳細は candidate-details.json(apiFetchedAt つき。28日で削除)に分ける。
# 承認記録に下の名前の項目があれば API 由来データの混在とみなす(取得日時が分からないので「不明」。使わない・自動削除しない)
$script:MigrationRecordVersion = 2
$script:MigrationRecordDir = 'reports/standalone-migration'
$script:MigrationCandidateKeys = @('key', 'standaloneId', 'type', 'playlistId', 'streamer', 'game', 'newPlaylistId', 'fingerprint', 'approvedFingerprint', 'status', 'inLatestReport', 'history', 'error', 'appliedAt', 'backupDir', 'appliedRecord')
$script:MigrationApiKeys = @('title', 'videoTitles', 'count', 'videoCount', 'itemCount', 'publishedDate', 'publishedAt', 'channel', 'channelId', 'target', 'reportFlags', 'sharedWith', 'blockers', 'warnings')
function Test-MigrationOwnValue($v) {
  if ($v -is [Management.Automation.PSCustomObject]) {
    foreach ($p in $v.PSObject.Properties) { if ($script:MigrationApiKeys -contains $p.Name -or -not (Test-MigrationOwnValue $p.Value)) { return $false } }
  } elseif ($v -is [array]) { foreach ($x in $v) { if (-not (Test-MigrationOwnValue $x)) { return $false } } }
  return $true
}
# 承認の状態(読み込んだ JSON)が、API 由来のデータを含まない今の形式か
function Test-MigrationOwnState($j) {
  if ($null -eq $j -or $j -is [array] -or $j.version -ne $script:MigrationRecordVersion -or -not $j.PSObject.Properties['candidates']) { return $false }
  foreach ($c in @($j.candidates)) {
    if ($c -isnot [Management.Automation.PSCustomObject]) { return $false }
    foreach ($p in $c.PSObject.Properties) { if ($script:MigrationCandidateKeys -notcontains $p.Name) { return $false } }
  }
  return (Test-MigrationOwnValue $j)
}
function Test-MigrationOwnFile([string]$path) {
  try {
    switch ([IO.Path]::GetFileName($path)) {
      'approvals.json' { return (Test-MigrationOwnState (Read-RetentionJson $path)) }
      'candidates.md' { return ([IO.File]::ReadAllText($path, [Text.Encoding]::UTF8).StartsWith("<!-- migration-record v$($script:MigrationRecordVersion) -->")) }
      'log.jsonl' {
        foreach ($l in [IO.File]::ReadAllLines($path, [Text.Encoding]::UTF8)) { if ($l.Trim()) { $j = ConvertFrom-Json $l; if ($j.v -ne $script:MigrationRecordVersion -or -not (Test-MigrationOwnValue $j)) { return $false } } }
        return $true
      }
    }
  } catch { return $false }
  return $false
}

# 対象の一覧。ここに書いた場所・名前・形式だけを扱う(1単位 = フォルダ1つ、またはファイルとその付属ファイル)
function Get-RetentionUnits([string]$root, [datetime]$now) {
  $units = New-Object System.Collections.Generic.List[object]
  $addUnit = {
    param($kind, $dir, $files, $state, $oldest)
    $units.Add([pscustomobject]@{ kind = $kind; dir = $dir; files = @($files); state = $state; oldest = $oldest })
  }
  $addDir = {
    param($d, $exts, $dateFile)
    if (Test-RetentionReparse $d) { & $addUnit $d.Name $d.FullName @() 'unexpected' $null; return }
    $all = @(Get-ChildItem -LiteralPath $d.FullName -Recurse -Force)
    $files = @($all | Where-Object { -not $_.PSIsContainer })
    if (-not $files.Count) { return }   # 空のフォルダはデータが無いので扱わない
    if (@($all | Where-Object { Test-RetentionReparse $_ }).Count -or @($files | Where-Object { $exts -notcontains $_.Extension.ToLowerInvariant() }).Count) { & $addUnit $d.Name $d.FullName $files 'unexpected' $null; return }
    $dates = $null
    $src = Join-Path $d.FullName $dateFile
    if (Test-Path -LiteralPath $src) { if ($dateFile -eq $script:RetentionRecordName) { $dates = Read-RetentionRecord $src '' } else { $dates = Get-RetentionFileDates $src } }
    $s = Get-RetentionState $dates $now
    & $addUnit $d.Name $d.FullName $files $s.state $s.oldest
  }
  $addFile = {
    param($f, $companions)
    $set = @($f) + @(@($companions) + @($f.FullName + '.' + $script:RetentionRecordName) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | ForEach-Object { Get-Item -LiteralPath $_ -Force })
    if (@($set | Where-Object { Test-RetentionReparse $_ }).Count) { & $addUnit $f.Name $null $set 'unexpected' $null; return }
    $s = Get-RetentionState (Get-RetentionFileDates $f.FullName) $now
    & $addUnit $f.Name $null $set $s.state $s.oldest
  }
  $children = { param($rel) $p = [IO.Path]::GetFullPath($(if ($rel) { Join-Path $root $rel } else { $root })); if ((Test-Path -LiteralPath $p -PathType Container) -and -not (Test-RetentionReparse (Get-Item -LiteralPath $p -Force))) { @(Get-ChildItem -LiteralPath $p -Force | Sort-Object Name) } }
  $sideRe = '\.' + [regex]::Escape($script:RetentionRecordName) + '$'

  # リポジトリ直下: 取得結果・廃止したスクリプトのキャッシュ
  foreach ($x in @(& $children '')) {
    if ($x.PSIsContainer) { if ($x.Name -eq 'rss-feeds') { & $addDir $x @('.xml', '.json') $script:RetentionRecordName }; continue }
    if ($x.Name -eq 'discovered-playlists.sample.json' -or $x.Name -match $sideRe) { continue }
    if ($x.Name -match '^(discovered-.+|standalone-candidates.*|discover-53-.+|playlist-meta-cache|thumbnails-cache|update-dates-cache|video-titles-cache|video-titles-sample)\.json$') { & $addFile $x }
  }
  foreach ($x in @(& $children 'reports')) {
    if ($x.PSIsContainer) { if ($x.Name -match '^followups-[\w-]+$') { & $addDir $x @('.json', '.md') 'standalone-followups.json' }; continue }
    if ($x.Name -match $sideRe) { continue }
    if ($x.Name -eq 'standalone-followups.json') { & $addFile $x @((Join-Path $root 'reports/standalone-followups.md')) }
    elseif ($x.Name -eq 'standalone-followups.md') { if (-not (Test-Path -LiteralPath (Join-Path $root 'reports/standalone-followups.json'))) { & $addFile $x } }
    elseif ($x.Name -match '^(api-search-candidates|playlist-candidates|standalone-migration|discovered-.+)\.json$') { & $addFile $x }
  }
  foreach ($x in @(& $children 'reports/cache')) { if (-not $x.PSIsContainer -and $x.Name -match '\.json$' -and $x.Name -notmatch $sideRe) { & $addFile $x } }
  foreach ($x in @(& $children 'reports/playlist-operations')) {
    if ($x.PSIsContainer) { if ($x.Name -match '^(cycle-\d{8}-\d{4}|(selection|pending-summary)-[\w-]+)$') { & $addDir $x @('.json', '.md') $script:RetentionRecordName }; continue }
    if ($x.Name -match '^(selection|pending-summary)-.+\.(json|md)$' -and $x.Name -notmatch $sideRe) { & $addFile $x }
  }
  # 移行の承認記録: 詳細(API 由来)は取得日時で判断する。判断の記録は、API 由来データが混じっているときだけ「不明」。
  # 途中で止まった処理の一時ファイル・バックアップ(公開データの写し)は取得日時が1つに決まらないため「不明」にして人が確認する
  foreach ($x in @(& $children $script:MigrationRecordDir)) {
    if ($x.PSIsContainer) {
      if (@('backups', 'staging') -contains $x.Name) { foreach ($d in @(& $children "$($script:MigrationRecordDir)/$($x.Name)")) { if ($d.PSIsContainer) { & $addDir $d @('.js', '.json') $script:RetentionRecordName } } }
    }
    elseif ($x.Name -eq 'candidate-details.json') { & $addFile $x }
    elseif ($x.Name -eq 'candidate-details.json.tmp' -or (@('approvals.json', 'log.jsonl', 'candidates.md') -contains $x.Name -and -not (Test-MigrationOwnFile $x.FullName))) { & $addUnit $x.Name $null @($x) 'unknown' $null }
  }
  return , $units.ToArray()
}

# Git 管理のパス(/ 区切り・小文字)。git で確かめられないときは例外(= 何も削除しない)
function Get-RetentionTracked([string]$root) {
  $prev = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try { $out = @(& git -C $root -c core.quotepath=off ls-files --cached 2>$null); $code = $LASTEXITCODE } finally { $ErrorActionPreference = $prev }
  if ($code -ne 0) { throw 'Git 管理のファイルを確かめられないため、何も削除しません' }
  return , @($out | ForEach-Object { ([string]$_).ToLowerInvariant() })
}

# 確認と削除。-Apply のときだけ削除する。結果は件数だけを返す(ファイル名・中身は含めない)
function Invoke-RetentionCleanup([string]$root, [datetime]$now, [switch]$Apply, [int]$maxUnits = $script:RetentionMaxUnits, [int]$maxFiles = $script:RetentionMaxFiles) {
  $rootFull = [IO.Path]::GetFullPath($root).TrimEnd('\', '/')
  if (-not (Test-Path -LiteralPath (Join-Path $rootFull 'data-core.js'))) { throw 'ぶいゲーのリポジトリではないため、何も削除しません' }
  $tracked = Get-RetentionTracked $rootFull
  $units = Get-RetentionUnits $rootFull $now
  $rel = { param($p) $p.Substring($rootFull.Length + 1).Replace('\', '/').ToLowerInvariant() }
  $r = [pscustomobject]@{ active = 0; own = 0; expired = 0; expiredFiles = 0; unknown = 0; unexpected = 0; tracked = 0; deleted = 0; deletedFiles = 0; failed = 0; blocked = $false
    protected = $(if (Test-MigrationOwnFile (Join-Path $rootFull "$($script:MigrationRecordDir)/approvals.json")) { 1 } else { 0 }) }
  $targets = New-Object System.Collections.Generic.List[object]
  foreach ($u in $units) {
    $hit = $false
    foreach ($f in $u.files) { if ($tracked -contains (& $rel $f.FullName)) { $hit = $true } }
    if ($u.dir) { $pre = (& $rel $u.dir) + '/'; if (@($tracked | Where-Object { $_.StartsWith($pre, [StringComparison]::Ordinal) }).Count) { $hit = $true } }
    if ($hit) { $r.tracked++; continue }
    switch ($u.state) {
      'ok' { $r.active++ } 'own' { $r.own++ } 'unexpected' { $r.unexpected++ } 'unknown' { $r.unknown++ }
      'expired' { $r.expired++; $r.expiredFiles += $u.files.Count; $targets.Add($u) }
    }
  }
  if ($r.expired -gt $maxUnits -or $r.expiredFiles -gt $maxFiles) { $r.blocked = $true }
  if (-not $Apply -or $r.blocked -or -not $targets.Count) { return $r }

  foreach ($u in $targets) {
    try {
      foreach ($f in @($u.files | Sort-Object { $_.Name -like ('*' + $script:RetentionRecordName) })) {   # 取得日時の記録は最後に消す
        $full = [IO.Path]::GetFullPath($f.FullName)
        if (-not $full.StartsWith($rootFull + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw '範囲外' }
        [IO.File]::Delete($full); $r.deletedFiles++
      }
      if ($u.dir) {
        # 一覧にあったファイルだけを消し、空になったフォルダだけを片付ける(途中で増えたファイルは残す)
        foreach ($d in @(Get-ChildItem -LiteralPath $u.dir -Recurse -Force -Directory | Sort-Object { $_.FullName.Length } -Descending)) { [IO.Directory]::Delete($d.FullName, $false) }
        [IO.Directory]::Delete($u.dir, $false)
      }
      $r.deleted++
    } catch { $r.failed++ }
  }
  # 記録は日時と件数だけ(名前・中身は残さない)
  $log = Join-Path $rootFull $script:RetentionLog
  $line = [ordered]@{ at = (Format-RetentionUtc $now); deleted = $r.deleted; files = $r.deletedFiles; failed = $r.failed; unknown = $r.unknown } | ConvertTo-Json -Compress
  if (-not (Test-Path -LiteralPath (Split-Path -Parent $log))) { [void](New-Item -ItemType Directory -Path (Split-Path -Parent $log) -Force) }
  [IO.File]::AppendAllText($log, $line + "`n", (New-Object System.Text.UTF8Encoding($false)))
  return $r
}

function Format-RetentionResult($r) {
  $s = "期限内 $($r.active)件 / 期限切れ(取得から$($script:RetentionDays)日以上) $($r.expired)件・$($r.expiredFiles)ファイル / 取得日時が不明 $($r.unknown)件 / 想定外の形式 $($r.unexpected)件 / Git管理のため対象外 $($r.tracked)件 / API由来なし $($r.own)件"
  if ($r.protected) { $s += " / 承認の記録(API由来なし。自動削除しない) $($r.protected)件" }
  return $s
}

# 手動探索を始める前の確認。期限切れを削除し、続けてよければ $true。止めるときは理由を警告に出す
function Invoke-RetentionGate([string]$root) {
  try { $r = Invoke-RetentionCleanup $root ([datetime]::UtcNow) -Apply } catch { Write-Warning "保存期限の確認に失敗したため開始しません: $($_.Exception.Message)"; return $false }
  Write-Host "[保存期限] $(Format-RetentionResult $r) / 削除 $($r.deleted)件"
  if ($r.blocked) { Write-Warning '期限切れが1回の削除の上限を超えています(1件も削除していません)。prune-local-reports.ps1 で確認してください'; return $false }
  if ($r.failed) { Write-Warning "期限切れのうち $($r.failed)件を削除できませんでした。prune-local-reports.ps1 で確認してください"; return $false }
  if ($r.unknown -or $r.unexpected) { Write-Warning "取得日時が不明・想定外の形式のデータが $($r.unknown + $r.unexpected)件あります(自動削除しません)。prune-local-reports.ps1 -List で場所を確認し、人が判断してから開始してください"; return $false }
  return $true
}

# 出力先が自動削除の対象になる名前・場所かを確かめ、違えば警告する(保存はできるが、期限は人が管理する)
function Write-RetentionPathWarning([string]$root, [string]$path) {
  $full = [IO.Path]::GetFullPath($path)
  if (-not @((Get-RetentionUnits ([IO.Path]::GetFullPath($root)) ([datetime]::UtcNow)) | ForEach-Object { $_.files } | Where-Object { $_.FullName -ieq $full }).Count) {
    Write-Warning "この出力先は保存期限の自動削除の対象外です。取得から$($script:RetentionDays)日以内に手で削除してください"
  }
}
