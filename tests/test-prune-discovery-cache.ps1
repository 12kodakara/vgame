<#
.SYNOPSIS
  prune-discovery-cache.ps1(playlist-discovery-store-* の古いキャッシュ削除。DISCOVER-187F-F)のテスト。
  実際の GitHub API・gh は使わない(一覧は JSON ファイル、削除はスタブの .ps1)。
#>
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$script:pass = 0; $script:fail = 0
function Check([string]$name, [bool]$ok, [string]$detail = "") { if ($ok) { $script:pass++; Write-Output "  [PASS] $name" } else { $script:fail++; Write-Output "  [FAIL] $name"; if ($detail) { Write-Output "         $detail" } } }
Write-Output "=== 古い API データのキャッシュ削除(prune-discovery-cache.ps1) テスト ==="
$utf8 = New-Object System.Text.UTF8Encoding($false)
$psExe = (Get-Process -Id $PID).Path
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("prune-test-" + [guid]::NewGuid().ToString("N")); New-Item -ItemType Directory -Path $tmp | Out-Null
$NOW = "2026-12-20T00:00:00Z"
function Cache([int]$id, [string]$key, [double]$ageDays) { return [ordered]@{ id = $id; key = $key; ref = "refs/heads/main"; created_at = ([DateTimeOffset]::Parse($NOW).AddDays(-$ageDays).ToString("yyyy-MM-dd'T'HH:mm:ss'Z'")); last_accessed_at = $NOW; size_in_bytes = 100 } }
$list = @(
  (Cache 1 "playlist-discovery-store-900-1" 0.5),     # 今回のキー(残す)
  (Cache 2 "playlist-discovery-store-899-1" 1.5),     # 昨日の分(通常は削除される)
  (Cache 3 "playlist-discovery-store-880-1" 9),       # 9日前(最後にアクセスされ続けて残っている状況)
  (Cache 4 "playlist-meta-cache-123-1" 20),           # 別ワークフローのキャッシュ(触らない)
  (Cache 5 "playlist-state-456-1" 20),                # 別ワークフローのキャッシュ(触らない)
  (Cache 6 "setup-python-Linux-x64-3.12" 25)          # 無関係(触らない)
)
$cj = Join-Path $tmp "caches.json"; [IO.File]::WriteAllText($cj, (ConvertTo-Json -InputObject ([ordered]@{ total_count = 6; actions_caches = [object[]]$list }) -Depth 5), $utf8)
$stub = Join-Path $tmp "gh-stub.ps1"; $log = Join-Path $tmp "gh.log"
[IO.File]::WriteAllText($stub, '$a = $args -join " "; Add-Content -LiteralPath "' + $log + '" -Value $a; if ($env:STUB_FAIL_ID -and $a -like "*caches/$($env:STUB_FAIL_ID)") { exit 1 }; exit 0', $utf8)
function Run-Prune([string[]]$extra) {
  $a = @("-CachesJson", $cj, "-Repo", "o/r", "-Now", $NOW, "-GhCommand", $stub) + $extra
  Remove-Item -LiteralPath $log -Force -ErrorAction SilentlyContinue
  $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  $o = & $psExe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo "prune-discovery-cache.ps1") @a 2>&1 | Out-String
  $code = $LASTEXITCODE; $ErrorActionPreference = $old
  $calls = @(); if (Test-Path -LiteralPath $log) { $calls = @(Get-Content -LiteralPath $log | Where-Object { $_ }) }
  return [PSCustomObject]@{ Code = $code; Out = $o; Calls = $calls }
}
try {
  $r = Run-Prune @("-KeepKey", "playlist-discovery-store-900-1", "-OlderThanDays", "0")
  Check "-Delete なしは何も削除しない(gh を呼ばない)・対象件数だけ表示" ($r.Calls.Count -eq 0 -and $r.Out -match "削除対象 2 件" -and $r.Out -match "削除なし")
  $r = Run-Prune @("-KeepKey", "playlist-discovery-store-900-1", "-OlderThanDays", "0", "-Delete")
  Check "実行ごとの削除: 今回のキー以外の discovery キャッシュ(2・3)だけを削除する" ($r.Code -eq 0 -and $r.Calls.Count -eq 2 -and ($r.Calls | Where-Object { $_ -like "*caches/2" }).Count -eq 1 -and ($r.Calls | Where-Object { $_ -like "*caches/3" }).Count -eq 1 -and $r.Out -match "削除 2 件・失敗 0 件")
  Check "今回のキーと、他ワークフローのキャッシュ(playlist-meta-cache-*・playlist-state-*・setup-python)は絶対に削除しない" (($r.Calls | Where-Object { $_ -match "caches/(1|4|5|6)\b" }).Count -eq 0)
  $r = Run-Prune @("-OlderThanDays", "7", "-Delete")
  Check "janitor: 作成から7日を超えた discovery キャッシュ(3)だけを削除する(新しいもの・他のキーは残す)" ($r.Code -eq 0 -and $r.Calls.Count -eq 1 -and $r.Calls[0] -like "*caches/3")
  $r = Run-Prune @("-OlderThanDays", "7", "-Delete")
  $r2 = Run-Prune @("-OlderThanDays", "10", "-Delete")
  Check "判定は作成日時で、最終アクセス日時ではない(last_accessed が今でも、作成9日のものは7日基準で対象・10日基準では対象外)" ($r.Calls.Count -eq 1 -and $r2.Calls.Count -eq 0)
  $r = Run-Prune @("-Prefix", "playlist-meta-cache-", "-OlderThanDays", "0", "-Delete")
  Check "対象の接頭辞が discovery 以外なら拒否する(終了コード2・何も削除しない)" ($r.Code -eq 2 -and $r.Calls.Count -eq 0)
  $r = Run-Prune @("-Prefix", "playlist-", "-Delete")
  Check "より広い接頭辞(playlist-)も拒否する(他のキャッシュを巻き込まない)" ($r.Code -eq 2 -and $r.Calls.Count -eq 0)
  $env:STUB_FAIL_ID = "3"
  $r = Run-Prune @("-KeepKey", "playlist-discovery-store-900-1", "-OlderThanDays", "0", "-Delete")
  Check "削除に失敗したら終了コード1・警告を出す・失敗した古いキャッシュを残りとして数える(安全側)" ($r.Code -eq 1 -and $r.Out -match "失敗 1 件" -and $r.Out -match "::warning" -and $r.Out -match "最古は作成から 9 日")
  $env:STUB_FAIL_ID = $null
  # 削除に成功し、残りが無ければ警告なし。janitor が毎日動く通常運用では何も削除しない
  $fresh = @((Cache 1 "playlist-discovery-store-900-1" 0.5), (Cache 4 "playlist-meta-cache-123-1" 20))
  [IO.File]::WriteAllText($cj, (ConvertTo-Json -InputObject ([object[]]$fresh) -Depth 5), $utf8)   # 配列だけの形式も読める
  $r = Run-Prune @("-OlderThanDays", "7", "-Delete")
  Check "通常運用(新しいキャッシュだけ)では何も削除せず、警告もなし(終了コード0)" ($r.Code -eq 0 -and $r.Calls.Count -eq 0 -and $r.Out -notmatch "::warning")
  # 作成日時が不明なものは古いものとして扱い、janitor が削除する
  $odd = @((Cache 7 "playlist-discovery-store-1-1" 0)); $odd[0].created_at = "garbage"
  [IO.File]::WriteAllText($cj, (ConvertTo-Json -InputObject ([object[]]$odd) -Depth 5), $utf8)
  $r = Run-Prune @("-OlderThanDays", "7", "-Delete")
  Check "作成日時が不明・不正なキャッシュは古いものとして削除する" ($r.Calls.Count -eq 1 -and $r.Calls[0] -like "*caches/7")
  # 一覧を取得できないときは何も削除せず終了コード2(gh が失敗するスタブ)
  $failStub = Join-Path $tmp "gh-fail.ps1"; [IO.File]::WriteAllText($failStub, 'exit 1', $utf8)
  $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  $o = & $psExe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo "prune-discovery-cache.ps1") -Repo "o/r" -GhCommand $failStub -OlderThanDays 7 -Delete 2>&1 | Out-String
  $code = $LASTEXITCODE; $ErrorActionPreference = $old
  Check "キャッシュの一覧を取得できないときは何も削除せず終了コード2" ($code -eq 2 -and $o -match "一覧を取得できません")
}
finally { $env:STUB_FAIL_ID = $null; Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
Write-Output ""
Write-Output "結果: PASS $($script:pass) / FAIL $($script:fail)"
if ($script:fail -gt 0) { exit 1 }
