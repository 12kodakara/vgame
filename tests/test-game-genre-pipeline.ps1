<#
.SYNOPSIS
  DISCOVER の新規実況登録が GAMES[].genre を正として扱うことのテスト(QUALITY-13F-3B)。
  固定データと偽の API だけを一時フォルダで使う。実際の収集・登録・公開・通信はしない。
    .\tests\test-game-genre-pipeline.ps1
#>
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$script:pass = 0; $script:fail = 0
function Check([string]$name, [bool]$ok, [string]$detail = "") {
  if ($ok) { $script:pass++; Write-Output "  [PASS] $name" } else { $script:fail++; Write-Output "  [FAIL] $name"; if ($detail) { Write-Output "         $detail" } }
}
Write-Output "=== ジャンル登録の連携(game-genre.ps1 と3経路)テスト ==="
$utf8 = New-Object System.Text.UTF8Encoding($false)
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("game-genre-test-" + [guid]::NewGuid().ToString("N")); New-Item -ItemType Directory -Path $tmp | Out-Null
function Put([string]$path, [string]$text) { [IO.File]::WriteAllText($path, $text, $utf8) }
function Read-J([string]$p) { return ([IO.File]::ReadAllText($p, $utf8).TrimStart([char]0xFEFF) | ConvertFrom-Json) }

. (Join-Path $repo "game-genre.ps1")
try {
  # ---- 固定データ(GENRES は本番の data-core.js の定義をそのまま使う)----
  $realCore = [IO.File]::ReadAllText((Join-Path $repo "data-core.js"), $utf8)
  $genresBlock = [regex]::Match($realCore, '(?s)const GENRES = \[.*?\r?\n\];').Value
  $newIds = @("mystery", "adventure", "rhythm", "party", "social", "action_rpg", "romance", "mmo")
  $gameLines = New-Object System.Collections.Generic.List[string]
  foreach ($g in $newIds) { $gameLines.Add("  { name: `"新$g`", kana: `"しん`", series: `"`", genre: `"$g`" },") }
  $gameLines.Add('  { name: "分類ゲーム", kana: "ぶんるい", series: "", genre: "rpg", aliases: ["ぶんるい別名"] },')
  $gameLines.Add('  { name: "その他ゲーム", kana: "そのた", series: "", genre: "other" },')
  $gameLines.Add('  { name: "未分類ゲーム", kana: "みぶんるい", series: "" },')
  $gameLines.Add('  { name: "空文字ゲーム", kana: "からもじ", series: "", genre: "" },')
  $gameLines.Add('  { name: "nullゲーム", kana: "ぬる", series: "", genre: null },')
  $gameLines.Add('  { name: "不正IDゲーム", kana: "ふせい", series: "", genre: "RPG" },')
  $gameLines.Add('  { name: "型不正ゲーム", kana: "かた", series: "", genre: ["rpg"] },')
  $gameLines.Add('  { name: "Case Game", kana: "けーす", series: "", genre: "action" },')
  $gameLines.Add('  { name: "共有A", kana: "きょうゆう", series: "", genre: "action", aliases: ["共有別名"] },')
  $gameLines.Add('  { name: "共有B", kana: "きょうゆう", series: "", genre: "rpg", aliases: ["共有別名"] },')
  $coreText = $genresBlock + "`n`nconst STREAMERS = [`n  { name: `"配信者甲`", kana: `"こう`", group: `"テスト`", color: `"#000000`", youtube: `"https://www.youtube.com/channel/UCtestchannel000000000001`" },`n];`n`nconst GAMES = [`n" + ($gameLines -join "`n") + "`n];`n"
  $core = Join-Path $tmp "data-core.js"; Put $core $coreText
  $table = New-GameGenreTable $core

  Write-Output "-- 共通関数"
  Check "有効なIDは GENRES から読む(本番の定義で18件)" ($table.GenreIds.Count -eq 18)
  Check "分類済みは GAMES の値(追加した8ジャンルを含む)" ((Get-GameGenre $table "分類ゲーム") -ceq "rpg" -and @($newIds | Where-Object { (Get-GameGenre $table "新$_") -cne $_ }).Count -eq 0)
  Check "明示の other は other のまま" ((Get-GameGenre $table "その他ゲーム") -ceq "other")
  Check "未設定・空・null は未分類(値を返さず、other にしない)" (@("未分類ゲーム", "空文字ゲーム", "nullゲーム" | Where-Object { $i = Get-GameGenreInfo $table $_; $i.status -cne "unclassified" -or $null -ne $i.genre -or -not (Test-GameGenreRegistrable $i) }).Count -eq 0)
  Check "不正ID・型不正は未分類と区別し、登録へ進めない" ((Get-GameGenreInfo $table "不正IDゲーム").status -ceq "invalid-id" -and (Get-GameGenreInfo $table "型不正ゲーム").status -ceq "invalid-type" -and -not (Test-GameGenreRegistrable (Get-GameGenreInfo $table "不正IDゲーム")) -and -not (Test-GameGenreRegistrable (Get-GameGenreInfo $table "型不正ゲーム")))
  Check "大文字小文字違い・部分一致・別名では継承しない(未登録扱い)" (@("case game", "分類", "分類ゲーム2", "ぶんるい別名" | Where-Object { (Get-GameGenreInfo $table $_).status -cne "unregistered" }).Count -eq 0)
  Check "別名は既存の resolve-game-id.ps1 で正式名にできる" ((Resolve-OfficialGameName "ぶんるい別名" $core) -ceq "分類ゲーム" -and (Resolve-OfficialGameName "分類ゲーム" $core) -ceq "分類ゲーム")
  Check "複数作品が共有する別名・部分一致は解決しない" ($null -eq (Resolve-OfficialGameName "共有別名" $core) -and $null -eq (Resolve-OfficialGameName "分類" $core))

  Write-Output "-- 本番の data-core.js(読み取りのみ)"
  $real = New-GameGenreTable (Join-Path $repo "data-core.js")
  $byStatus = @{}; foreach ($i in $real.Games.Values) { $byStatus[$i.status] = 1 + [int]$byStatus[$i.status] }
  Check "全作品を読め、不正ID・型不正は 0 件" ($real.Games.Count -gt 1000 -and -not $byStatus["invalid-id"] -and -not $byStatus["invalid-type"]) (($byStatus.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join " ")

  Write-Output "-- 定期巡回の dry-run(run-playlist-cycle.ps1 の STEP10 をそのまま実行)"
  $cycleSrc = [IO.File]::ReadAllText((Join-Path $repo "run-playlist-cycle.ps1"), [Text.Encoding]::UTF8)
  $from = $cycleSrc.IndexOf("# STEP10:"); $to = $cycleSrc.IndexOf("# STEP9/11:")
  $step10 = [scriptblock]::Create($cycleSrc.Substring($from, $to - $from))
  $playlistsText = "const PLAYLISTS = [`n  {`n    id: `"pl-old`",`n    title: `"旧データ`",`n    streamer: `"配信者甲`",`n    game: `"分類ゲーム`",`n    genre: `"action`",`n    playlistId: `"PLfixtureOLD000000000000000000000`",`n    videoCount: 3,`n    addedDate: `"2026-01-01`",`n  },`n];`n"
  $playlists = Join-Path $tmp "data-playlists.js"; Put $playlists $playlistsText
  function Invoke-Step10([string[]]$games, [switch]$BreakReview) {
    $scriptDir = $repo; $corePath = $core; $playlistsPath = $playlists; $validateScript = Join-Path $repo "validate-data.ps1"
    $cycleId = "cycle-test"; $cycleDir = Join-Path $tmp ("cycle-" + [guid]::NewGuid().ToString("N")); New-Item -ItemType Directory -Path $cycleDir | Out-Null
    $n = 0
    $importReady = @($games | ForEach-Object { $n++; [pscustomobject]@{ title = "再生リスト$n"; streamer = "配信者甲"; game = $_; playlistId = ("PLfixtureNEW{0:d21}" -f $n); itemCount = 2 } })
    $kept = Join-Path $cycleDir "generated.js"
    if ($BreakReview) { New-Item -ItemType Directory -Path (Join-Path $cycleDir "genre-review.json") | Out-Null }
    function Remove-Item { param([switch]$Recurse, [switch]$Force, [Parameter(Position = 0)]$Path) Microsoft.PowerShell.Management\Copy-Item (Join-Path $Path "data-playlists.js") $kept; Microsoft.PowerShell.Management\Remove-Item -Recurse -Force $Path }
    $log = . $step10 3>&1 | Out-String
    $blocks = @{}; foreach ($m in [regex]::Matches([IO.File]::ReadAllText($kept, $utf8), '(?s)\{\s*id: "dryrun-.*?\},')) { $blocks[[regex]::Match($m.Value, 'game: "([^"]*)"').Groups[1].Value] = $m.Value }
    $review = Join-Path $cycleDir "genre-review.json"
    return [pscustomobject]@{ Pass = $dryRunPass; Errors = $dryRunErrorCount; Blocks = $blocks; Review = $(if (Test-Path -LiteralPath $review -PathType Leaf) { Read-J $review }); Log = $log }
  }
  $r = Invoke-Step10 (@("分類ゲーム", "未分類ゲーム") + @($newIds | ForEach-Object { "新$_" }))
  Check "再生リスト登録: 分類済みは GAMES の値(旧データの action ではなく rpg)・新8ジャンルも反映" ($r.Blocks["分類ゲーム"] -match 'genre: "rpg",' -and @($newIds | Where-Object { $r.Blocks["新$_"] -notmatch ('genre: "' + $_ + '",') }).Count -eq 0) $r.Log
  Check "再生リスト登録: 未分類は genre 行なし・other なし・dry-run は通る" ($r.Blocks["未分類ゲーム"] -and $r.Blocks["未分類ゲーム"] -notmatch 'genre' -and $r.Pass -and $r.Errors -eq 0) "errors=$($r.Errors) $($r.Log)"
  Check "未分類は要確認の記録に残る" (@($r.Review.records | Where-Object { $_.game -ceq "未分類ゲーム" }).Count -eq 1 -and @($r.Review.records).Count -eq 1)
  $r = Invoke-Step10 @("不正IDゲーム", "GAMESに無いゲーム")
  Check "不正ID・GAMES未登録は省略しても dry-run を通らない(警告つき)" (-not $r.Pass -and $r.Errors -gt 0 -and $r.Log -match "ジャンルIDが不正" -and $r.Log -match "未登録のゲーム") "errors=$($r.Errors) $($r.Log)"

  $r = Invoke-Step10 @("未分類ゲーム") -BreakReview
  Check "要確認の記録に失敗しても巡回は止めず、対象のゲーム名を警告に出す(黙って消さない)" ($r.Pass -and $r.Log -match "保存できませんでした" -and $r.Log -match "未分類ゲーム") $r.Log
  Write-Output "-- 単発実況の候補抽出(discover-standalone.ps1 を偽の API で実行)"
  $sb = Join-Path $tmp "standalone"; New-Item -ItemType Directory -Path $sb | Out-Null
  foreach ($f in "discover-standalone.ps1", "standalone-matching.ps1", "game-genre.ps1", "local-retention.ps1") { Copy-Item -LiteralPath (Join-Path $repo $f) -Destination $sb }
  Copy-Item -LiteralPath $core -Destination $sb
  Copy-Item -LiteralPath $playlists -Destination $sb
  $mockApiCalls = New-Object System.Collections.Generic.List[string]
  $targets = @("分類ゲーム", "未分類ゲーム", "新mystery", "不正IDゲーム")
  function Invoke-RestMethod {
    param($Uri, $Method)
    $mockApiCalls.Add([string]$Uri)
    if ($Uri -match '/channels\?part=contentDetails') { return [pscustomobject]@{ items = @([pscustomobject]@{ contentDetails = [pscustomobject]@{ relatedPlaylists = [pscustomobject]@{ uploads = "UUfixture" } } }) } }
    if ($Uri -match 'playlistId=UUfixture') {
      $n = 0
      return [pscustomobject]@{ nextPageToken = $null; items = @($targets | ForEach-Object { $n++; [pscustomobject]@{ contentDetails = [pscustomobject]@{ videoId = ("vidGENRE{0:d3}" -f $n); videoPublishedAt = "2026-12-0${n}T10:00:00Z" }; snippet = [pscustomobject]@{ title = "【$_】はじめて遊ぶ"; description = ""; thumbnails = [pscustomobject]@{ medium = [pscustomobject]@{ url = "https://example.invalid/t.jpg" } } } } }) }
    }
    return [pscustomobject]@{ items = @(); nextPageToken = $null }
  }
  & git init -q $sb   # 保存期限の確認は Git 管理のファイルを確かめられるときだけ進む
  $null = & (Join-Path $sb "discover-standalone.ps1") -ApiKey "TEST-NOT-A-KEY" -OutFile "cand.json" 3>&1
  $cand = @((Read-J (Join-Path $sb "cand.json")).candidates)
  $by = @{}; foreach ($c in $cand) { $by[$c.game] = $c }
  Check "偽の API だけを使う" ($mockApiCalls.Count -gt 0)
  Check "単発: 分類済みは GAMES の値(登録済みの旧 genre action ではない)・新ジャンルも反映" ($by["分類ゲーム"].genre -ceq "rpg" -and $by["新mystery"].genre -ceq "mystery") (($cand | ForEach-Object { "$($_.game)=$($_.genre)" }) -join " ")
  Check "単発: 未分類は genre が空・other なし・候補は出る" ($by["未分類ゲーム"].genre -ceq "" -and $by["未分類ゲーム"].genreStatus -ceq "unclassified")
  Check "単発: 不正IDは未分類と区別できる" ($by["不正IDゲーム"].genre -ceq "" -and $by["不正IDゲーム"].genreStatus -ceq "invalid-id")

  Write-Output "-- 単発 → 再生リストの移行(standalone-migration-approval.ps1)"
  . (Join-Path $repo "standalone-migration-approval.ps1")
  $mg = Join-Path $tmp "migration"; New-Item -ItemType Directory -Path $mg | Out-Null
  Copy-Item -LiteralPath $core -Destination $mg
  Put (Join-Path $mg "data-playlists.js") $playlistsText
  function New-Play([string]$id, [string]$game, [string]$genre) {
    $g = if ($genre) { "    genre: `"$genre`",`n" } else { "" }
    return "  {`n    id: `"$id`",`n    title: `"t`",`n    streamer: `"配信者甲`",`n    game: `"$game`",`n$g    format: `"single`",`n    videos: [`n      { title: `"v`", url: `"https://www.youtube.com/watch?v=vidMIG0000$($id.Substring(1))`", publishedDate: `"2026-09-01`" },`n    ],`n    addedDate: `"2026-09-30`"`n  },`n"
  }
  Put (Join-Path $mg "data-standalone.js") ("const STANDALONE_PLAYS = [`n" + (New-Play "s1" "未分類ゲーム" "") + (New-Play "s2" "分類ゲーム" "action") + "];`n")
  $site = [pscustomobject]@{ standalone = @(
      [pscustomobject]@{ id = "s1"; streamer = "配信者甲"; game = "未分類ゲーム"; genre = $null; addedDate = "2026-09-30" },
      [pscustomobject]@{ id = "s2"; streamer = "配信者甲"; game = "分類ゲーム"; genre = "action"; addedDate = "2026-09-30" }) }
  $k = 0
  $res = foreach ($sid in "s1", "s2") {
    $k++
    New-MigrationStagedChange ([pscustomobject]@{ type = "new-playlist"; standaloneId = $sid; newPlaylistId = "pl-new-$sid"; playlistId = "PLfixtureMIG0000000000000000000$k"; target = $null }) $site $mg (Join-Path $tmp "stage-$sid") "移行" 2 (Get-Date)
  }
  Check "移行: 未分類の実況は genre キーごと省略(空文字を書かない)" ($res[0].ok -and -not $res[0].entry.Contains("genre") -and $res[0].newPl -notmatch 'genre: ""') ($res[0].message + " " + ($res[0].errors -join " "))
  Check "移行: 元の実況に genre があれば引き継ぐ(既存データは再判定しない)" ($res[1].ok -and $res[1].entry["genre"] -ceq "action") ($res[1].message + " " + ($res[1].errors -join " "))

  Write-Output "-- 要確認の記録(record-genre-candidate.ps1)"
  $rec = Join-Path $repo "record-genre-candidate.ps1"
  $out = Join-Path $tmp "ledger\genre-review.json"
  $coreHash = (Get-FileHash -LiteralPath $core).Hash
  $null = & $rec -Game "未分類ゲーム" -OutPath $out -CorePath $core
  $r1 = @((Read-J $out).records)
  Check "新規の未分類は needs-review・候補なしで記録できる" ($r1.Count -eq 1 -and $r1[0].status -ceq "needs-review" -and -not $r1[0].suggestedGenre -and -not $r1[0].currentGenre -and $r1[0].criteriaVersion -ceq "13F-2")
  $null = & $rec -Game "未分類ゲーム" -SuggestedGenre mystery -Confidence medium -Basis "推理が中心" -Source "https://example.invalid/a" -OutPath $out -CorePath $core
  $r2 = @((Read-J $out).records)
  Check "候補は根拠・確度つきの provisional(確定ではない)・重複しない" ($r2.Count -eq 1 -and $r2[0].status -ceq "provisional" -and $r2[0].suggestedGenre -ceq "mystery" -and -not $r2[0].currentGenre -and $r2[0].basis -and $r2[0].confidence -ceq "medium")
  $bad = 0
  foreach ($a in @(@{ SuggestedGenre = "no_such"; Basis = "x" }, @{ SuggestedGenre = "rpg" })) { try { $null = & $rec -Game "未分類ゲーム" -OutPath $out -CorePath $core @a } catch { $bad++ } }
  Check "GENRES に無い候補・根拠なしの候補は記録しない" ($bad -eq 2 -and @((Read-J $out).records)[0].suggestedGenre -ceq "mystery")
  $doc = Read-J $out; $doc.records[0].status = "confirmed"; Put $out (ConvertTo-Json -InputObject $doc -Depth 6)
  $null = & $rec -Game "未分類ゲーム" -SuggestedGenre rpg -Basis "別の根拠" -OutPath $out -CorePath $core
  Check "confirmed の記録は変えない" (@((Read-J $out).records)[0].suggestedGenre -ceq "mystery")
  $null = & $rec -ListUnclassified -OutPath $out -CorePath $core
  $r3 = @((Read-J $out).records)
  Check "GAMES の未分類・不正をまとめて記録できる(分類済みは入れない)" ($r3.Count -eq 5 -and @($r3 | Where-Object { $_.game -in @("分類ゲーム", "その他ゲーム") }).Count -eq 0) "count=$($r3.Count)"
  $blocked = $false
  try { $null = & $rec -Game "未分類ゲーム" -OutPath (Join-Path $repo "genre-review.json") -CorePath $core } catch { $blocked = $true }
  Check "公開リポジトリなど Git の作業フォルダの中には書かない" ($blocked -and -not (Test-Path -LiteralPath (Join-Path $repo "genre-review.json")))
  Check "GAMES(data-core.js)は書き換えない" ((Get-FileHash -LiteralPath $core).Hash -ceq $coreHash)

  Write-Output "-- 記録の保持・破損防止・同時書き込み"
  $lg = Join-Path $tmp "safe\pending.json"
  function New-Rec([string]$game, [string]$genre = "", [string]$basis = "", [string]$notes = "", $aliases = @()) { [pscustomobject]@{ game = $game; currentGenre = $null; suggestedGenre = $genre; confidence = $null; basis = $basis; aliases = $aliases; sources = @(); notes = $notes } }
  [void](Update-GenreReviewFile $lg @((New-Rec "作品1" "rpg" "根拠1"), (New-Rec "旧表記" )) "2026-12-01")
  $d = Read-J $lg; $d | Add-Member -NotePropertyName memo -NotePropertyValue "手で足した項目"
  $d.records[0].notes = "人のメモ"; $d.records[0] | Add-Member -NotePropertyName reviewer -NotePropertyValue "担当"
  Put $lg (ConvertTo-Json -InputObject $d -Depth 8)
  [void](Update-GenreReviewFile $lg @((New-Rec "作品1" "action_rpg" "根拠2" "自動の注記"), (New-Rec "正式名" "" "" "" @("旧表記"))) "2026-12-02")
  $d = Read-J $lg; $one = @($d.records | Where-Object { $_.game -ceq "作品1" })[0]; $merged = @($d.records | Where-Object { $_.game -ceq "正式名" })
  Check "人のメモ・追加項目を残し、差し替え前の候補と根拠を history に残す" ($d.memo -and $one.notes -ceq "人のメモ" -and $one.reviewer -ceq "担当" -and $one.suggestedGenre -ceq "action_rpg" -and @($one.history).Count -eq 1 -and $one.history[0].basis -ceq "根拠1" -and $one.history[0].date -ceq "2026-12-01")
  Check "別名の表記で記録した作品は正式名にまとめる(重複しない)" (@($d.records).Count -eq 2 -and $merged.Count -eq 1 -and @($merged[0].aliases) -ccontains "旧表記")
  Check "直前の版を .bak に残し、一時ファイルを残さない" ((Test-Path -LiteralPath "$lg.bak") -and @(Get-ChildItem -LiteralPath (Split-Path $lg) -Filter "*.tmp").Count -eq 0)
  $one.status = "hold"; Put $lg (ConvertTo-Json -InputObject $d -Depth 8)
  [void](Update-GenreReviewFile $lg @((New-Rec "作品1" "mystery" "根拠3")) "2026-12-03")
  $one = @((Read-J $lg).records | Where-Object { $_.game -ceq "作品1" })[0]
  Check "hold の候補・状態は変えず、新しい提案は history に残す" ($one.status -ceq "hold" -and $one.suggestedGenre -ceq "action_rpg" -and @($one.history).Count -eq 2)
  $hash = (Get-FileHash -LiteralPath $lg).Hash
  $held = [IO.File]::Open("$lg.lock", [IO.FileMode]::OpenOrCreate, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
  $failed = $false; try { [void](Update-GenreReviewFile $lg @((New-Rec "作品2")) "2026-12-04" 500) } catch { $failed = $true } finally { $held.Dispose() }
  Check "他の処理が使用中なら例外(記録できたと扱わない)・ファイルは変えない" ($failed -and (Get-FileHash -LiteralPath $lg).Hash -ceq $hash)
  $brokenPath = Join-Path $tmp "safe\broken.json"; $bad = 0
  foreach ($t in @("{ 壊れた", "", '{"schemaVersion":2,"records":[]}')) { Put $brokenPath $t; try { [void](Update-GenreReviewFile $brokenPath @((New-Rec "作品2"))) } catch { $bad++ }; if ([IO.File]::ReadAllText($brokenPath, $utf8) -cne $t) { $bad = -10 } }
  Check "壊れた・空・別形式の既存ファイルは上書きせず例外" ($bad -eq 3)
  $par = Join-Path $tmp "safe\parallel.json"
  $jobs = @(1..4 | ForEach-Object {
    $cmd = ". '$(Join-Path $repo 'game-genre.ps1')'; foreach (`$i in 1..5) { [void](Update-GenreReviewFile '$par' @([pscustomobject]@{ game = ('p$_-' + `$i) })) }"
    Start-Process -FilePath (Get-Process -Id $PID).Path -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-EncodedCommand", [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($cmd))) -PassThru -WindowStyle Hidden })
  $jobs | Wait-Process -Timeout 180
  Check "4プロセスの同時書き込みで記録が失われない(20件)" (@((Read-J $par).records).Count -eq 20) "count=$(@((Read-J $par).records).Count)"
  $oldLedger = $env:GENRE_LEDGER
  try {
    $env:GENRE_LEDGER = Join-Path $tmp "envledger"
    $null = & $rec -Game "未分類ゲーム" -CorePath $core
    Check "-OutPath 省略時は GENRE_LEDGER の pending.json(固定の絶対パスを持たない)" (Test-Path -LiteralPath (Join-Path $env:GENRE_LEDGER "pending.json"))
    $env:GENRE_LEDGER = ""; $none = $false; try { $null = & $rec -Game "未分類ゲーム" -CorePath $core } catch { $none = $true }
    Check "出力先の指定が無ければ書かずに失敗する" $none
  } finally { $env:GENRE_LEDGER = $oldLedger }

  Write-Output "-- 追加分の照合(check-new-entry-genre.ps1。手作業の登録・backfill・管理画面の出力向け)"
  $bd = Join-Path $tmp "chk-base"; $nd = Join-Path $tmp "chk-new"; New-Item -ItemType Directory -Path $bd, $nd | Out-Null
  function Entry([string]$id, [string]$game, [string]$genre) { $g = if ($genre) { "    genre: `"$genre`",`n" } else { "" }; return "  {`n    id: `"$id`",`n    title: `"{ [かっこ] }`",`n    streamer: `"配信者甲`",`n    game: `"$game`",`n$g    videos: [`n      { title: `"v`" },`n    ],`n  },`n" }
  function Write-Pair([string]$dir, [string[]]$pl, [string[]]$sa) {
    Put (Join-Path $dir "data-playlists.js") ("const PLAYLISTS = [`n" + ($pl -join "") + "];`n")
    Put (Join-Path $dir "data-standalone.js") ("const STANDALONE_PLAYS = [`n  // { id: `"example`" }`n" + ($sa -join "") + "];`n")
  }
  Copy-Item -LiteralPath $core -Destination $nd
  $oldMismatch = Entry "old1" "分類ゲーム" "action"
  Write-Pair $bd @($oldMismatch) @((Entry "s-move" "分類ゲーム" "action"))
  function Invoke-Check { $o = & (Get-Process -Id $PID).Path -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo "check-new-entry-genre.ps1") -DataDir $nd -BaseDir $bd 2>&1 | Out-String; return [pscustomobject]@{ Code = $LASTEXITCODE; Out = $o } }
  Write-Pair $nd @($oldMismatch, (Entry "new1" "分類ゲーム" "rpg"), (Entry "new2" "未分類ゲーム" ""), (Entry "moved" "分類ゲーム" "action")) @()
  $c = Invoke-Check
  Check "正しい追加・未分類の省略・移行の引き継ぎは OK。既存の旧 genre は対象外" ($c.Code -eq 0 -and $c.Out -match "3 件 / 問題: 0") $c.Out
  Write-Pair $nd @($oldMismatch) @((Entry "s-move" "分類ゲーム" "action"), (Entry "x1" "分類ゲーム" "other"), (Entry "x2" "分類ゲーム" ""), (Entry "x3" "未分類ゲーム" "other"), (Entry "x4" "不正IDゲーム" "rpg"), (Entry "x5" "GAMESに無いゲーム" ""))
  $c = Invoke-Check
  Check "分類済みの other・省略、未分類の other、不正ID、GAMES未登録は NG" ($c.Code -eq 1 -and $c.Out -match "問題: 5 件" -and @("x1", "x2", "x3", "x4", "x5" | Where-Object { $c.Out -notmatch "\[$_\]" }).Count -eq 0) $c.Out
}
finally { if (-not $env:KEEP_TEST_TMP) { Microsoft.PowerShell.Management\Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue } else { Write-Output "tmp kept: $tmp" } }
Write-Output ""
Write-Output "結果: PASS $($script:pass) / FAIL $($script:fail)"
if ($script:fail -gt 0) { exit 1 }
