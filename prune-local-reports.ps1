<#
.SYNOPSIS
  PC に残っている YouTube API 由来のレポート・取得結果・キャッシュのうち、取得から28日以上たったものを確認・削除する(QUALITY-24B-4)。

.DESCRIPTION
  既定は確認だけで、何も削除しない。期限・取得日時・対象の決まりは local-retention.ps1。API は使わない。
  取得日時が不明なもの・想定外の形式のものは自動削除しない(件数を報告するだけ)。表示と記録は件数と処理日時だけ。

.PARAMETER Apply     期限切れを削除する
.PARAMETER Check     確認だけして、期限切れ・不明・想定外が残っていれば終了コード1を返す(手動探索を再開してよいかの確認用)
.PARAMETER List      対象の場所(フォルダ名・ファイル名)と状態も表示する(画面だけ。記録しない)
.PARAMETER MaxUnits  1回に削除してよい件数の上限。超えるときは1件も削除しない(既定20)
.PARAMETER MaxFiles  1回に削除してよいファイル数の上限(既定400)
.PARAMETER Root      テスト用: 対象のリポジトリのフォルダ
.PARAMETER Now       テスト用: 現在時刻(UTC の ISO 形式)。-Root と一緒のときだけ使える

.EXAMPLE
  .\prune-local-reports.ps1          # 確認だけ
  .\prune-local-reports.ps1 -Apply   # 期限切れを削除
.NOTES
  終了コード: 0 = 正常 / 1 = 残りがある・上限を超えた・削除に失敗した / 2 = 確認できない・指定が不正
#>
param(
  [switch]$Apply,
  [switch]$Check,
  [switch]$List,
  [int]$MaxUnits = 20,
  [int]$MaxFiles = 400,
  [string]$Root = '',
  [string]$Now = ''
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'local-retention.ps1')
if ($Apply -and $Check) { Write-Output '-Apply と -Check は同時に指定できません'; exit 2 }
if ($MaxUnits -lt 1 -or $MaxFiles -lt 1) { Write-Output '上限は1以上を指定してください'; exit 2 }
if ($Now -and -not $Root) { Write-Output '-Now は -Root と一緒に指定してください(実際のデータの期限を別の日時で判定しないため)'; exit 2 }
$at = [datetime]::UtcNow
if ($Now) { $at = ConvertTo-RetentionUtc $Now; if ($null -eq $at) { Write-Output '-Now を読めません'; exit 2 } }
if (-not $Root) { $Root = $PSScriptRoot }
try {
  if ($List) {
    $label = @{ ok = '期限内'; own = 'API由来なし'; expired = '期限切れ'; unknown = '取得日時が不明'; unexpected = '想定外の形式' }
    foreach ($u in (Get-RetentionUnits ([IO.Path]::GetFullPath($Root)) $at)) { Write-Output "  [$($label[$u.state])] $($u.kind)" }
  }
  $r = Invoke-RetentionCleanup $Root $at -Apply:$Apply -maxUnits $MaxUnits -maxFiles $MaxFiles
} catch { Write-Output "中止しました: $($_.Exception.Message)"; exit 2 }
Write-Output (Format-RetentionResult $r)
if ($r.blocked) { Write-Output "期限切れが1回の上限($MaxUnits 件・$MaxFiles ファイル)を超えています。1件も削除していません。内容を確認し、正しければ -MaxUnits / -MaxFiles を指定してください"; exit 1 }
if ($Apply) { Write-Output "削除 $($r.deleted)件・$($r.deletedFiles)ファイル / 失敗 $($r.failed)件"; if ($r.failed) { exit 1 } }
elseif ($r.expired) { Write-Output '確認だけのため削除していません(削除するときは -Apply)' }
if ($Check -and ($r.expired + $r.unknown + $r.unexpected)) { exit 1 }
exit 0
