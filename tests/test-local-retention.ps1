<#
.SYNOPSIS
  保存期限の判定と自動削除(local-retention.ps1 / prune-local-reports.ps1)と、探索処理への組み込みのテスト(QUALITY-24B-4)。
  架空のデータだけを一時フォルダに作って使う。API・ネットワークは使わず、このリポジトリの reports\ には触れない。
    .\tests\test-local-retention.ps1
#>
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
. (Join-Path $repo 'local-retention.ps1')
$script:pass = 0; $script:fail = 0
function Check([string]$name, [bool]$ok, [string]$detail = '') { if ($ok) { $script:pass++; Write-Output "  [PASS] $name" } else { $script:fail++; Write-Output "  [FAIL] $name"; if ($detail) { Write-Output "         $detail" } } }
Write-Output '=== 保存期限の判定と自動削除 テスト ==='
$utf8 = New-Object System.Text.UTF8Encoding($false)
$psExe = (Get-Process -Id $PID).Path
$now = [datetime]::new(2026, 12, 19, 0, 0, 0, [DateTimeKind]::Utc)
$iso = { param([double]$days) Format-RetentionUtc $now.AddDays(-$days) }
$tmp = Join-Path ([IO.Path]::GetTempPath()) ('retention-test-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
function Put([string]$root, [string]$rel, [string]$text) { $p = Join-Path $root $rel; $d = Split-Path -Parent $p; if (-not (Test-Path -LiteralPath $d)) { [void](New-Item -ItemType Directory -Path $d -Force) }; [IO.File]::WriteAllText($p, $text, $utf8) }
function New-Root([string]$name, [switch]$NoGit) { $r = Join-Path $tmp $name; [void](New-Item -ItemType Directory -Path $r -Force); Put $r 'data-core.js' '// fixture'; if (-not $NoGit) { & git init -q $r }; return $r }
function Add-Cycle([string]$root, [string]$name, $dates, [switch]$NoRecord) {
  Put $root "reports/playlist-operations/$name/candidates.json" '{"generatedAt":"2026-12-19T00:00:00+09:00","candidates":[]}'
  Put $root "reports/playlist-operations/$name/manual-review.md" '# fixture'
  if (-not $NoRecord) { Write-RetentionRecord (Join-Path $root "reports/playlist-operations/$name") '' @($dates) }
}
function Has([string]$root, [string]$rel) { return (Test-Path -LiteralPath (Join-Path $root $rel)) }
function Run([string]$script, [string[]]$a) {
  $prev = $ErrorActionPreference; $ErrorActionPreference = 'Continue'; $key = $env:YOUTUBE_API_KEY; $env:YOUTUBE_API_KEY = $null
  try { $o = & $psExe -NoProfile -ExecutionPolicy Bypass -File $script @a 2>&1 | Out-String; return [pscustomobject]@{ Code = $LASTEXITCODE; Out = $o } } finally { $ErrorActionPreference = $prev; $env:YOUTUBE_API_KEY = $key }
}
$ops = 'reports/playlist-operations'
[void](New-Item -ItemType Directory -Path $tmp)
try {
  Write-Output '-- 判定'
  $st = { param($v) (Get-RetentionState $v $now).state }
  Check '1a. 28日未満(27日23時間59分59秒)は使える' ((& $st @(Format-RetentionUtc $now.AddDays(-28).AddSeconds(1))) -eq 'ok')
  Check '1b. ちょうど28日・28日超は期限切れ' ((& $st @(& $iso 28)) -eq 'expired' -and (& $st @(& $iso 40)) -eq 'expired')
  $m = Get-RetentionState @((& $iso 1), (& $iso 28.5), (& $iso 3)) $now
  Check '1c. 取得日時が複数あるときは最も古いものを使う(順番によらない)' ($m.state -eq 'expired' -and $m.oldest -eq $now.AddDays(-28.5) -and (Get-RetentionState @((& $iso 5), (& $iso 1)) $now).oldest -eq $now.AddDays(-5))
  $bad = @('', 'not-a-date', '2026-13-40T00:00:00Z', '2026/12/01', '2026-12-10T00:00:00', 20261210, '1970-01-01T00:00:00Z', [datetime]::new(2026, 12, 10))
  Check '1d. 読めない・時差の表記が無い・古すぎる日時は不明' (@($bad | Where-Object { (& $st @(, $_)) -ne 'unknown' }).Count -eq 0)
  Check '1e. 記録が無いときは不明。1つでも不正が混じれば全体を不明にする(残りの日時で補わない)' ((& $st $null) -eq 'unknown' -and (& $st @((& $iso 1), 'x')) -eq 'unknown' -and (& $st @((& $iso 40), $null)) -eq 'unknown')
  Check '1f. 未来の日時(10分超)は不明。10分以内のずれは許す' ((& $st @(Format-RetentionUtc $now.AddMinutes(11))) -eq 'unknown' -and (& $st @(Format-RetentionUtc $now.AddMinutes(9))) -eq 'ok')
  Check '1g. 時差つきの日時は UTC に直して比べる' ((& $st @('2026-11-21T09:00:00+09:00')) -eq 'expired' -and (& $st @('2026-11-21T09:00:01+09:00')) -eq 'ok')
  Check '1h. 日付だけの値は、実際の取得より新しくならない側で数える' ((& $st @('2026-11-21')) -eq 'expired' -and (& $st @('2026-11-23')) -eq 'ok')
  Check '1i. 空の記録は「API 由来なし」' ((& $st @()) -eq 'own')

  Write-Output '-- 確認と削除'
  $r1 = New-Root 'r1'
  Add-Cycle $r1 'cycle-20261218-0900' @((& $iso 1))
  Add-Cycle $r1 'cycle-20261120-0900' @((& $iso 28))
  Add-Cycle $r1 'cycle-20261217-0900' @((& $iso 2), (& $iso 30))         # 新しい名前でも、古い取得分が混じれば期限切れ
  Add-Cycle $r1 'cycle-20250101-0900' $null -NoRecord                    # 記録なし。名前・作成日・更新日時では判断しない
  (Get-Item -LiteralPath (Join-Path $r1 "$ops/cycle-20250101-0900/candidates.json")).LastWriteTimeUtc = $now.AddDays(-400)
  Add-Cycle $r1 'cycle-20261101-0900' @((& $iso 50)); Put $r1 "$ops/cycle-20261101-0900/tool.exe" 'x'        # 想定外の形式
  Add-Cycle $r1 'catalog-dup-review-20261011' @((& $iso 60))             # 対象外の名前
  Put $r1 "$ops/rejected-playlists.json" '{"rejected":[]}'; Put $r1 "$ops/search-history.json" '[]'
  Put $r1 'reports/standalone-migration/approvals.json' '{"version":2,"candidates":[]}'; Put $r1 'reports/notes.json' '{}'
  Put $r1 'discovered-playlists.sample.json' '[]'; Put $r1 'discovered-playlists.json' '[]'
  Write-RetentionRecord '' (Join-Path $r1 'discovered-playlists.json') @((& $iso 29))
  Put $r1 'discovered-old.json' '[]'; Write-RetentionRecord '' (Join-Path $r1 'discovered-old.json') @((& $iso 29)); Put $r1 'discovered-old.json' '[1]'   # 記録のあとで中身が変わった
  Put $r1 'reports/standalone-followups.json' ('{"generatedAt":"2026-12-19T00:00:00","apiFetchedAt":["' + (& $iso 31) + '"]}'); Put $r1 'reports/standalone-followups.md' 'x'
  Put $r1 'reports/followups-offline/standalone-followups.json' '{"apiFetchedAt":[]}'
  Put $r1 'reports/api-search-candidates.json' '{"generatedAt":"2026-01-01T00:00:00+09:00"}'
  Put $r1 'reports/cache/standalone-followups-cache.json' ('{"version":2,"entries":{"a":{"fetchedAt":"' + (& $iso 1) + '","oldestAt":"' + (& $iso 28) + '"}}}')
  Put $r1 'playlist-meta-cache.json' ('{"PLx":{"checkedAt":"' + $now.ToString('yyyy-MM-dd') + '","itemCount":1}}')
  Add-Cycle $r1 'cycle-20261001-0900' @((& $iso 70)); & git -C $r1 add -f "$ops/cycle-20261001-0900/candidates.json" 2>$null   # Git 管理
  $before = @(Get-ChildItem -LiteralPath $r1 -Recurse -File -Force | Where-Object { $_.FullName -notmatch '\\\.git\\|/\.git/' }).Count
  $c = Invoke-RetentionCleanup $r1 $now
  Check '2a. 確認だけなら何も削除しない' (@(Get-ChildItem -LiteralPath $r1 -Recurse -File -Force | Where-Object { $_.FullName -notmatch '\\\.git\\|/\.git/' }).Count -eq $before -and $c.deleted -eq 0 -and $c.expired -eq 5) ($c | ConvertTo-Json -Compress)
  Check '2b. 不明・想定外・Git管理・API由来なし・承認の記録を分けて数える' ($c.unknown -eq 3 -and $c.unexpected -eq 1 -and $c.tracked -eq 1 -and $c.own -eq 1 -and $c.protected -eq 1 -and $c.active -eq 2) ($c | ConvertTo-Json -Compress)
  $a = Invoke-RetentionCleanup $r1 $now -Apply
  Check '2c. 28日以上のものだけを、付属ファイル・記録ごと削除する' ($a.deleted -eq 5 -and $a.failed -eq 0 -and -not (Has $r1 "$ops/cycle-20261120-0900") -and -not (Has $r1 "$ops/cycle-20261217-0900") -and -not (Has $r1 'discovered-playlists.json') -and -not (Has $r1 'discovered-playlists.json.retention.json') -and
    -not (Has $r1 'reports/standalone-followups.json') -and -not (Has $r1 'reports/standalone-followups.md') -and -not (Has $r1 'reports/cache/standalone-followups-cache.json')) ($a | ConvertTo-Json -Compress)
  Check '2d. 期限内・取得日時が不明・想定外の形式は残す(作成日や更新日時が古くても削除しない)' ((Has $r1 "$ops/cycle-20261218-0900/retention.json") -and (Has $r1 "$ops/cycle-20250101-0900/candidates.json") -and (Has $r1 "$ops/cycle-20261101-0900/candidates.json") -and (Has $r1 'discovered-old.json') -and (Has $r1 'reports/api-search-candidates.json') -and (Has $r1 'playlist-meta-cache.json'))
  Check '2e. 対象外のファイル(sample・承認と除外の記録・探索履歴・重複確認・Git管理・その他)は残す' ((Has $r1 'discovered-playlists.sample.json') -and (Has $r1 'reports/standalone-migration/approvals.json') -and (Has $r1 "$ops/rejected-playlists.json") -and (Has $r1 "$ops/search-history.json") -and
    (Has $r1 "$ops/catalog-dup-review-20261011/candidates.json") -and (Has $r1 "$ops/cycle-20261001-0900/candidates.json") -and (Has $r1 'reports/notes.json') -and (Has $r1 'data-core.js'))
  $log = @([IO.File]::ReadAllLines((Join-Path $r1 'reports/retention-log.jsonl')))
  Check '2f. 削除の記録は日時と件数だけ(名前・中身を含まない)' ($log.Count -eq 1 -and ((($log[0] | ConvertFrom-Json).PSObject.Properties.Name) -join ',') -eq 'at,deleted,files,failed,unknown' -and $log[0] -notmatch 'cycle|discovered')
  Check '2g. もう一度実行しても削除は0件で、記録も増えない' ((Invoke-RetentionCleanup $r1 $now -Apply).deleted -eq 0 -and @([IO.File]::ReadAllLines((Join-Path $r1 'reports/retention-log.jsonl'))).Count -eq 1)

  Write-Output '-- 単発実況の移行の承認記録'
  $rm = New-Root 'rm'; $md = 'reports/standalone-migration'
  $own = '{"version":2,"candidates":[{"key":"a|new-playlist|PLx","status":"approved","history":[]}]}'
  Put $rm "$md/approvals.json" $own; Put $rm "$md/log.jsonl" ('{"v":2,"at":"x","action":"init","data":{"candidates":1}}' + "`n"); Put $rm "$md/candidates.md" "<!-- migration-record v2 -->`n# x"; Put $rm "$md/memo.txt" 'x'
  $det = { param($at) '{"version":1,"apiFetchedAt":["' + $at + '"],"entries":[]}' }
  Put $rm "$md/candidate-details.json" (& $det (& $iso 27.9))
  $k = Invoke-RetentionCleanup $rm $now -Apply
  Check '2h. 承認の記録は対象にせず、期限内の詳細は残す' ($k.active -eq 1 -and $k.protected -eq 1 -and ($k.expired + $k.unknown + $k.unexpected + $k.deleted) -eq 0) ($k | ConvertTo-Json -Compress)
  Put $rm "$md/candidate-details.json" (& $det (& $iso 28))
  $k = Invoke-RetentionCleanup $rm $now -Apply
  Check '2i. 28日に達した詳細だけを削除する(承認の記録・ログ・一覧・ほかのファイルは残す)' ($k.deleted -eq 1 -and $k.deletedFiles -eq 1 -and -not (Has $rm "$md/candidate-details.json") -and (Has $rm "$md/approvals.json") -and (Has $rm "$md/log.jsonl") -and (Has $rm "$md/candidates.md") -and (Has $rm "$md/memo.txt")) ($k | ConvertTo-Json -Compress)
  Put $rm "$md/candidate-details.json" '{"version":1,"updatedAt":"2026-01-01T00:00:00Z","entries":[]}'
  Put $rm "$md/approvals.json" '{"version":1,"candidates":[{"key":"a","status":"approved","target":{"title":"FIXTURE"}}]}'; Put $rm "$md/log.jsonl" '{"at":"x","action":"apply","data":{"newPlaylist":{"title":"FIXTURE"}}}'; Put $rm "$md/candidates.md" '# FIXTURE'
  Put $rm "$md/backups/20261001-120000-s1/data-playlists.js" 'x'; Put $rm "$md/staging/20261001-120000-s1/expected.json" '{}'
  $k = Invoke-RetentionCleanup $rm $now -Apply
  Check '2j. 取得日時の無い詳細・YouTube 由来が混じった古い記録・残ったバックアップと一時ファイルは「不明」。自動では削除しない' ($k.unknown -eq 6 -and $k.protected -eq 0 -and $k.deleted -eq 0 -and (Has $rm "$md/approvals.json") -and (Has $rm "$md/backups/20261001-120000-s1/data-playlists.js")) ($k | ConvertTo-Json -Compress)

  Write-Output '-- 大量削除の防止・確認できないときの停止'
  $r2 = New-Root 'r2'
  foreach ($i in 10..30) { Add-Cycle $r2 "cycle-202610$i-0900" @((& $iso 40)) }
  $b = Invoke-RetentionCleanup $r2 $now -Apply
  Check '3a. 期限切れが21件(上限20)なら1件も削除しない' ($b.blocked -and $b.deleted -eq 0 -and @(Get-ChildItem -LiteralPath (Join-Path $r2 $ops) -Directory).Count -eq 21)
  Check '3b. ファイル数の上限を超えても1件も削除しない' ((Invoke-RetentionCleanup $r2 $now -Apply -maxUnits 100 -maxFiles 62).blocked)
  Check '3c. 人が上限を指定したときだけ削除できる' ((Invoke-RetentionCleanup $r2 $now -Apply -maxUnits 21).deleted -eq 21)
  $r3 = New-Root 'r3' -NoGit; Add-Cycle $r3 'cycle-20261001-0900' @((& $iso 70))
  $threw = $false; try { [void](Invoke-RetentionCleanup $r3 $now -Apply) } catch { $threw = $true }
  Check '3d. Git 管理のファイルを確かめられないときは削除しない' ($threw -and (Has $r3 "$ops/cycle-20261001-0900/candidates.json"))
  $r4 = Join-Path $tmp 'r4'; [void](New-Item -ItemType Directory -Path $r4); & git init -q $r4; Add-Cycle $r4 'cycle-20261001-0900' @((& $iso 70))
  $threw = $false; try { [void](Invoke-RetentionCleanup $r4 $now -Apply) } catch { $threw = $true }
  Check '3e. ぶいゲーのリポジトリでないフォルダでは削除しない' ($threw -and (Has $r4 "$ops/cycle-20261001-0900/candidates.json"))
  $r5 = New-Root 'r5'; $outside = Join-Path $tmp 'outside'; Put $outside 'keep.json' '{}'; Write-RetentionRecord $outside '' @((& $iso 70))
  [void](New-Item -ItemType Directory -Path (Join-Path $r5 $ops) -Force)
  $linked = $true; try { [void](New-Item -ItemType Junction -Path (Join-Path $r5 "$ops/cycle-20261001-0900") -Target $outside) } catch { $linked = $false }
  if ($linked) { $j = Invoke-RetentionCleanup $r5 $now -Apply; Check '3f. リンク先(リポジトリの外)のファイルは削除しない' ($j.unexpected -eq 1 -and $j.deleted -eq 0 -and (Test-Path -LiteralPath (Join-Path $outside 'keep.json'))) }

  Write-Output '-- 入口(prune-local-reports.ps1)'
  $cli = Join-Path $repo 'prune-local-reports.ps1'
  $r6 = New-Root 'r6'; Add-Cycle $r6 'cycle-20261001-0900' @((& $iso 70)); $nowArg = Format-RetentionUtc $now
  $x = Run $cli @('-Root', $r6, '-Now', $nowArg)
  Check '4a. 既定は確認だけ。表示は件数だけ' ($x.Code -eq 0 -and $x.Out -match '期限切れ\(取得から28日以上\) 1件' -and $x.Out -notmatch 'cycle-' -and (Has $r6 "$ops/cycle-20261001-0900")) $x.Out
  Check '4b. -Check は期限切れが残っていれば 1' ((Run $cli @('-Root', $r6, '-Now', $nowArg, '-Check')).Code -eq 1)
  $x = Run $cli @('-Root', $r6, '-Now', $nowArg, '-Apply')
  Check '4c. -Apply で削除し、その後の -Check は 0' ($x.Code -eq 0 -and -not (Has $r6 "$ops/cycle-20261001-0900") -and (Run $cli @('-Root', $r6, '-Now', $nowArg, '-Check')).Code -eq 0) $x.Out
  Check '4d. -Now だけの指定・-Apply と -Check の併用は拒否する' ((Run $cli @('-Now', $nowArg)).Code -eq 2 -and (Run $cli @('-Root', $r6, '-Apply', '-Check')).Code -eq 2)

  Write-Output '-- 古いデータの読み込み防止'
  $r7 = New-Root 'r7'
  $f = Join-Path $r7 'discovered-playlists.json'; Put $r7 'discovered-playlists.json' '[]'
  Check '5a. 記録の無いファイルは使えない' (-not (Get-RetentionInput $f $r7 $now).usable)
  Write-RetentionRecord '' $f @((& $iso 27)); Check '5b. 28日未満は使える' ((Get-RetentionInput $f $r7 $now).usable)
  Write-RetentionRecord '' $f @((& $iso 28)); $e = Get-RetentionInput $f $r7 $now; Check '5c. 28日に達したら使えない' (-not $e.usable -and $e.message -match '28日以上')
  Add-Cycle $r7 'cycle-20261218-0900' @((& $iso 1)); Check '5d. 出力フォルダの中のファイルは、フォルダの記録で判断する' ((Get-RetentionInput (Join-Path $r7 "$ops/cycle-20261218-0900/candidates.json") $r7 $now).oldest -eq $now.AddDays(-1))
  Put $r7 'discovered-playlists.sample.json' '[]'; Check '5e. sample(架空・Git 管理)は使える' ((Get-RetentionInput (Join-Path $r7 'discovered-playlists.sample.json') $r7 $now).usable)

  Write-Output '-- 探索処理(run-playlist-cycle.ps1)を架空のデータで通す(API なし)'
  $r8 = New-Root 'r8'
  foreach ($n in 'run-playlist-cycle.ps1', 'local-retention.ps1', 'prune-local-reports.ps1', 'filter-rejected-playlists.ps1', 'rejected-playlists.json', 'game-genre.ps1', 'streamer-channel-ids.json') { if (Test-Path -LiteralPath (Join-Path $repo $n)) { Copy-Item -LiteralPath (Join-Path $repo $n) -Destination $r8 } }
  Put $r8 'data-core.js' "const STREAMERS = [`n  { name: `"VA`", youtube: `"https://www.youtube.com/@va_fixture`" },`n];`nconst GAMES = [`n  { name: `"GameA`" },`n];`n"
  Put $r8 'data-playlists.js' "const PLAYLISTS = [`n];`n"
  Put $r8 'streamer-channel-ids.json' '[{"streamer":"VA","channelId":"UCfixture"}]'
  # 既存の監査・照合・検証は別のテストの担当なので、決まった結果を返す代わりのスクリプトにする
  Put $r8 'data-audit.ps1' 'param([string]$Json) [IO.File]::WriteAllText($Json, ''{"totals":{"games":1,"streamers":1,"playlists":0},"errorTotal":0,"note":"FIXTURE_AUDIT"}'')'
  Put $r8 'match-playlist-candidates.ps1' 'param([string]$DiscoveredJson,[string]$Json) [IO.File]::WriteAllText($Json, ''{"candidates":[]}'')'
  Put $r8 'validate-data.ps1' 'exit 0'
  Put $r8 'discovered-playlists.json' '[{"streamer":"VA","channelId":"UCfixture","status":"success","playlists":[{"id":"PLfixture","title":"FIXTURE_TITLE","itemCount":3}]}]'
  $cycle = Join-Path $r8 'run-playlist-cycle.ps1'
  $x = Run $cycle @('-CacheOnly')
  Check '6a. 取得日時の記録が無いキャッシュが残っていれば開始しない(出力も作らない・キャッシュは残す)' ($x.Code -ne 0 -and $x.Out -match '取得日時が不明' -and -not (Has $r8 $ops) -and (Has $r8 'discovered-playlists.json')) $x.Out
  $real = [datetime]::UtcNow; $cachePath = Join-Path $r8 'discovered-playlists.json'
  Write-RetentionRecord '' $cachePath @($real.AddDays(-10))
  $x = Run $cycle @('-CacheOnly')
  $dirs = @(Get-ChildItem -LiteralPath (Join-Path $r8 $ops) -Directory -ErrorAction SilentlyContinue)
  $left = @($dirs | ForEach-Object { Get-ChildItem -LiteralPath $_.FullName -Recurse -File } | ForEach-Object { $_.Name } | Sort-Object)
  Check '6b. 記録があり28日未満なら最後まで動く' ($x.Code -eq 0 -and $dirs.Count -eq 1 -and $left -contains 'summary.json') $x.Out
  $u = @((Get-RetentionUnits $r8 $real) | Where-Object { $_.dir })
  Check '6c. 出力フォルダの期限は、作成日ではなくキャッシュの取得日時から数える' ($u.Count -eq 1 -and $u[0].state -eq 'ok' -and [math]::Abs(($u[0].oldest - $real.AddDays(-10)).TotalSeconds) -lt 2 -and $x.Out -match '使用期限')
  Check '6d. 重複する途中の取得結果(raw-discover・merged・監査の全文)は残さない' ($left -notcontains 'discovered-merged.json' -and $left -notcontains 'pre-audit.json' -and $left -contains 'discovered-filtered.json') ($left -join ', ')
  Check '6e. 集計(summary.json)に取得したタイトルを含めない' (-not [IO.File]::ReadAllText((Join-Path $dirs[0].FullName 'summary.json')).Contains('FIXTURE_TITLE'))
  $tj = Join-Path $tmp 'elsewhere.json'; Copy-Item -LiteralPath $cachePath -Destination $tj
  $x = Run $cycle @('-TestDiscoveredJson', $tj)
  Check '6f. -TestDiscoveredJson でも、取得日時の分からないファイルは読まない' ($x.Code -ne 0 -and $x.Out -match '取得日時') $x.Out
  # 収集側の候補ファイル: 28日以上・日時なしの候補は使わない
  $cand = { param($id, $at) [ordered]@{ status = 'pending'; reviewCategory = 'series'; streamer = 'VA'; game = 'GameA'; channelId = 'UCfixture'; videoId = $id; fetchedAt = $at } }
  $good = Format-RetentionUtc $real.AddDays(-3); $old = Format-RetentionUtc $real.AddDays(-28)
  Put $r8 'cand-a.json' (@{ candidates = @((& $cand 'v1' $good), (& $cand 'v2' $good), (& $cand 'v3' $good), (& $cand 'v4' $old), (& $cand 'v5' $null)) } | ConvertTo-Json -Depth 5)
  Put $r8 'cand-b.json' (@{ candidates = @((& $cand 'v1' $good), (& $cand 'v2' $good), (& $cand 'v3' $old)) } | ConvertTo-Json -Depth 5)
  $x = Run $cycle @('-RssCandidatesJson', 'cand-a.json', '-SelectOnly'); $y = Run $cycle @('-RssCandidatesJson', 'cand-b.json', '-SelectOnly')
  Check '6g. 候補ファイルは期限内の候補だけで数える(使わなかった件数を表示)' ($x.Code -eq 0 -and $x.Out -match '続き物 3本' -and $x.Out -match '28日以上 1本 / 不明 1本' -and $y.Code -eq 0 -and $y.Out -match '選定: 0名') ($x.Out + $y.Out)
  Write-RetentionRecord '' $cachePath @($real.AddDays(-29))
  $x = Run $cycle @('-CacheOnly')
  Check '6h. 開始時に期限切れのキャッシュを削除し、古いデータでは動かない' ($x.Code -ne 0 -and -not (Test-Path -LiteralPath $cachePath) -and $x.Out -match '見つかりません') $x.Out
  # API で探索する流れ(取得は決まった結果を書く代わりのスクリプト。通信しない)
  Remove-Item -LiteralPath (Join-Path $r8 $ops) -Recurse -Force
  Put $r8 'discover-playlists.ps1' 'param([string]$Streamer,[string]$OutFile,[int]$MaxApiUnits) [IO.File]::WriteAllText((Join-Path $PSScriptRoot $OutFile), ''[{"streamer":"VA","channelId":"UCfixture","status":"success","playlists":[{"id":"PLfixture","title":"FIXTURE_TITLE","itemCount":3}]}]''); Write-Output "API_UNITS_USED=1"'
  Put $r8 "$ops/search-history.json" ('[{"streamerName":"OLD","lastSearchedAt":"' + (Format-RetentionUtc $real.AddDays(-31)) + '"},{"streamerName":"RECENT","lastSearchedAt":"' + (Format-RetentionUtc $real.AddDays(-5)) + '"}]')
  $prev = $ErrorActionPreference; $ErrorActionPreference = 'Continue'; $key = $env:YOUTUBE_API_KEY; $env:YOUTUBE_API_KEY = 'FIXTURE-NOT-A-KEY'
  try { $o = & $psExe -NoProfile -ExecutionPolicy Bypass -File $cycle 2>&1 | Out-String; $code = $LASTEXITCODE } finally { $ErrorActionPreference = $prev; $env:YOUTUBE_API_KEY = $key }
  $u = @((Get-RetentionUnits $r8 ([datetime]::UtcNow)) | Where-Object { $_.dir })
  Check '6i. API で探索したときは、探索の開始日時が期限の起点になる' ($code -eq 0 -and $u.Count -eq 1 -and $u[0].state -eq 'ok' -and $u[0].oldest -ge $real.AddSeconds(-1) -and -not (Test-Path -LiteralPath (Join-Path $u[0].dir 'raw-discover'))) $o
  $hist = @((Read-RetentionJson (Join-Path $r8 "$ops/search-history.json")) | ForEach-Object { $_ } | ForEach-Object { $_.streamerName } | Sort-Object)
  Check '6j. 探索履歴は30日を過ぎた行を残さず、新しい探索を記録する' (($hist -join ',') -eq 'RECENT,VA') ($hist -join ',')

  Write-Output '-- update-site.ps1(取得日時の記録)'
  $r9 = New-Root 'r9'
  foreach ($n in 'update-site.ps1', 'local-retention.ps1') { Copy-Item -LiteralPath (Join-Path $repo $n) -Destination $r9 }
  foreach ($n in 'generate-counts.ps1', 'generate-sitemap.ps1', 'validate-data.ps1') { Put $r9 $n 'exit 0' }
  Put $r9 'discover-playlists.ps1' '[IO.File]::WriteAllText((Join-Path $PSScriptRoot "discovered-playlists.json"), "[]"); exit 0'
  $upd = { param([string[]]$a) $prev = $ErrorActionPreference; $ErrorActionPreference = 'Continue'; $key = $env:YOUTUBE_API_KEY; $env:YOUTUBE_API_KEY = 'FIXTURE-NOT-A-KEY'
    try { $o = & $psExe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $r9 'update-site.ps1') @a 2>&1 | Out-String; return [pscustomobject]@{ Code = $LASTEXITCODE; Out = $o } } finally { $ErrorActionPreference = $prev; $env:YOUTUBE_API_KEY = $key } }
  $x = & $upd @()
  Check '7a. 一覧の取得に成功すると取得日時を記録し、探索で使える' ($x.Code -eq 0 -and (Get-RetentionInput (Join-Path $r9 'discovered-playlists.json') $r9 ([datetime]::UtcNow)).usable) $x.Out
  Put $r9 'discover-playlists.ps1' 'exit 1'; Write-RetentionRecord '' (Join-Path $r9 'discovered-playlists.json') @($real.AddDays(-20))
  $x = & $upd @()
  Check '7b. 取得に失敗したときは、前の一覧の取得日時を新しくしない' ($x.Code -eq 1 -and ((Get-RetentionInput (Join-Path $r9 'discovered-playlists.json') $r9 $real).oldest - $real.AddDays(-20)).TotalSeconds -lt 2) $x.Out
} finally {
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
Write-Output ''
Write-Output "PASS: $script:pass  FAIL: $script:fail"
if ($script:fail -gt 0) { exit 1 } else { exit 0 }
