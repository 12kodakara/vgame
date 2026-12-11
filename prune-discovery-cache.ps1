<#
.SYNOPSIS
  playlist discovery が GitHub Actions のキャッシュに置く API 由来データ(playlist-discovery-store-*)のうち、古いものだけを削除する(DISCOVER-187F-F)。
  他のキャッシュ(playlist-meta-cache-* / playlist-state-* / setup-python など)は絶対に触らない。

.DESCRIPTION
  GitHub の Actions cache は「最後に使われてから7日」で自動削除されるが、作成日時で期限を切る仕組みは無い(定期的に使われ続けると残る)。
  そのため、保存期限(取得から30日以内)を保つ側で次の2つを行う。
    1) playlist discovery の実行ごと: 今回保存したキャッシュ以外の playlist-discovery-store-* を削除する(-KeepKey と -OlderThanDays 0)
    2) 別ワークフロー(janitor)で毎日: 作成から N 日(既定7日)を超えた playlist-discovery-store-* を削除する(discovery が止まっていても動く)
  判定は「作成日時 created_at」で行う(最終アクセス日時ではない)。削除に失敗したら終了コード1(警告を出して呼び出し側に知らせる)。
  このスクリプトは playlist-discovery-store- で始まるキャッシュだけを対象にする。それ以外の接頭辞は拒否する。

.PARAMETER Prefix       対象のキー接頭辞(playlist-discovery-store- 以外は拒否)
.PARAMETER KeepKey      削除しないキー(今回保存したキャッシュ)
.PARAMETER OlderThanDays 作成からこの日数以上経ったものだけ対象(0 = 日数を問わない)
.PARAMETER WarnOlderThanDays 削除後も残っている discovery キャッシュがこの日数を超えていたら警告する(既定8)
.PARAMETER CachesJson   テスト用: GitHub API の応答(actions_caches)を入れた JSON ファイル(指定すると API を呼ばない)
.PARAMETER GhCommand    テスト用: gh の代わりに呼ぶ .ps1(引数をそのまま受け取る)
.PARAMETER Delete       指定したときだけ実際に削除する(既定は何も削除しない)
.PARAMETER Now          テスト用: 現在時刻

.NOTES
  終了コード: 0 = 正常 / 1 = 削除に失敗した・残っている古いキャッシュがある / 2 = 一覧を取得できない・指定が不正
#>
param(
  [string]$Prefix = "playlist-discovery-store-",
  [string]$KeepKey = "",
  [double]$OlderThanDays = 0,
  [double]$WarnOlderThanDays = 8,
  [string]$CachesJson = "",
  [string]$Repo = $env:GITHUB_REPOSITORY,
  [string]$GhCommand = "gh",
  [switch]$Delete,
  [string]$Now = ""
)
$ErrorActionPreference = "Stop"
$utf8 = New-Object System.Text.UTF8Encoding($false)
if ($Prefix -ne "playlist-discovery-store-") { Write-Output "[拒否] 対象は playlist-discovery-store- だけです: $Prefix"; exit 2 }
if ($OlderThanDays -lt 0 -or $WarnOlderThanDays -lt 0) { Write-Output "[拒否] 日数は0以上を指定してください"; exit 2 }
if ($Now) { $nowDto = [DateTimeOffset]::Parse($Now, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::AssumeUniversal) } else { $nowDto = [DateTimeOffset]::UtcNow }   # (PowerShell の変数は大文字小文字を区別しないので $Now と別名にする)
$psExe = (Get-Process -Id $PID).Path

function Invoke-Gh([string[]]$a) {
  if ($GhCommand -like "*.ps1") { $o = & $psExe -NoProfile -ExecutionPolicy Bypass -File $GhCommand @a 2>&1 | Out-String } else { $o = & $GhCommand @a 2>&1 | Out-String }
  return [PSCustomObject]@{ Code = $LASTEXITCODE; Out = $o }
}

# ---- 一覧の取得 ----
$caches = New-Object System.Collections.Generic.List[object]
try {
  if ($CachesJson) {
    $j = ([IO.File]::ReadAllText($CachesJson, $utf8).TrimStart([char]0xFEFF) | ConvertFrom-Json)
    $items = if ($j.PSObject.Properties["actions_caches"]) { $j.actions_caches } else { $j }
    foreach ($c in @($items)) { $caches.Add($c) }
  } else {
    if (-not $Repo) { Write-Output "[中止] GITHUB_REPOSITORY(-Repo)が不明です"; exit 2 }
    $r = Invoke-Gh @("api", "--paginate", "repos/$Repo/actions/caches?key=$Prefix&per_page=100", "--jq", ".actions_caches[] | {id: .id, key: .key, created_at: .created_at, last_accessed_at: .last_accessed_at}")
    if ($r.Code -ne 0) { Write-Output "[中止] キャッシュの一覧を取得できません(権限 actions: read が必要)"; exit 2 }
    foreach ($line in ($r.Out -split "`n")) { if ($line.Trim()) { $caches.Add(($line | ConvertFrom-Json)) } }
  }
} catch { Write-Output "[中止] キャッシュの一覧を読めません: $($_.Exception.Message)"; exit 2 }

function Get-AgeDays($c) {
  $dt = [DateTimeOffset]::MinValue
  if (-not [DateTimeOffset]::TryParse([string]$c.created_at, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::AssumeUniversal, [ref]$dt)) { return [double]::PositiveInfinity }   # 作成日時が不明なものは古いものとして扱う
  return ($nowDto - $dt).TotalDays
}

# ---- 対象の選別(接頭辞が discovery のものだけ。今回のキーは残す。作成日時が N 日以上前のもの)----
$mine = @($caches | Where-Object { ([string]$_.key).StartsWith($Prefix) })
$targets = @($mine | Where-Object { [string]$_.key -ne $KeepKey -and (Get-AgeDays $_) -ge $OlderThanDays })
$deleted = 0; $failed = 0
$delOk = @{}   # 削除に成功したキャッシュ
if ($Delete) {
  foreach ($c in $targets) {
    $d = Invoke-Gh @("api", "-X", "DELETE", "repos/$Repo/actions/caches/$($c.id)")
    if ($d.Code -eq 0) { $deleted++; $delOk[[string]$c.id] = $true } else { $failed++ }
  }
}
# 削除後に残っている discovery キャッシュ(今回のキー・対象外のもの・削除に失敗したもの)
$remaining = @($mine | Where-Object { -not $delOk.ContainsKey([string]$_.id) })
$oldest = 0.0; foreach ($c in $remaining) { if ([string]$c.key -eq $KeepKey) { continue }; $a = Get-AgeDays $c; if ($a -gt $oldest) { $oldest = $a } }
$oldestText = if ([double]::IsPositiveInfinity($oldest)) { "不明" } else { [string][Math]::Floor($oldest) }
Write-Output ("discovery キャッシュ: 全 $($mine.Count) 件・削除対象 $($targets.Count) 件・" + $(if ($Delete) { "削除 $deleted 件・失敗 $failed 件" } else { "削除なし(-Delete 未指定)" }) + "・残り $($remaining.Count) 件(最古は作成から $oldestText 日)")
$code = 0
if ($failed -gt 0) { Write-Output "::warning title=古い API データのキャッシュを削除できませんでした::$failed 件の削除に失敗しました。次回以降の実行・janitor が再試行します(期限切れのデータは使われず、取得日時から29日で削除されます)"; $code = 1 }
if ($remaining.Count -gt 0 -and $oldest -gt $WarnOlderThanDays) { Write-Output "::warning title=古い API データのキャッシュが残っています::作成から $oldestText 日を超えたキャッシュがあります(保存期限は取得から30日以内)"; $code = 1 }
exit $code
