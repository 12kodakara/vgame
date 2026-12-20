<#
.SYNOPSIS
  validate-data.ps1 の GAMES.genre 検証(QUALITY-13F-3A)の回帰テスト。
.DESCRIPTION
  一時フォルダに validate-data.ps1 と data-core.js をコピーし、GAMES だけを架空作品の fixture に差し替えて実行する。
  本番の data-core.js / data-playlists.js / data-standalone.js は読み取りも変更もしない。YouTube API・Node.js は使わない。
  確認すること:
    正常(既存10・新規8ジャンル)は警告なし / 未設定・空・null は WARNING「GAMES:ジャンル未設定」/
    GENRES に無いID は WARNING「GAMES:不正ジャンルID」/ 文字列以外は WARNING「GAMES:ジャンル型不正」/
    実況側の旧 genre と不一致でも ERROR にならない / 追加した警告は終了コード(登録・収集)を止めない /
    既存の ERROR 判定(未登録ジャンルを参照する再生リスト)が緩和されていない /
    (13F-3A-1) 未分類作品を正式名で参照する再生リスト・単発・連続実況だけ genre を省略でき、それ以外は従来どおり ERROR。
#>
param()
$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $PSScriptRoot
$validator = Join-Path $scriptDir "validate-data.ps1"
$corePath = Join-Path $scriptDir "data-core.js"
$work = Join-Path ([IO.Path]::GetTempPath()) ("vgame-genre-valid-" + [guid]::NewGuid().ToString("N").Substring(0, 8))
New-Item -ItemType Directory $work | Out-Null
Copy-Item $validator $work
$utf8 = New-Object System.Text.UTF8Encoding $false
$core = [IO.File]::ReadAllText($corePath, $utf8)
$genreIds = @([regex]::Matches(([regex]::Match($core, '(?s)const GENRES = \[(.*?)\n\];')).Groups[1].Value, 'id:\s*"([^"]+)"') | ForEach-Object { $_.Groups[1].Value })

function Write-Core([string[]]$gameLines) {
  $body = ($gameLines -join "`n")
  $c = [regex]::Replace($core, '(?s)(const GAMES = \[)(.*?)(\n\];)', { param($m) $m.Groups[1].Value + "`n" + $body + $m.Groups[3].Value })
  [IO.File]::WriteAllText((Join-Path $work "data-core.js"), $c, $utf8)
}
function Run-Validate([string]$playlistGenre) {
  $pl = "const PLAYLISTS = [`n  { id: `"t-001`", title: `"テスト作品`", streamer: `"姫森ルーナ`", game: `"テスト作品A`", genre: `"$playlistGenre`", playlistId: `"PL6gUpTCMieF6ST4fiDt736lK32alFp8U4`", thumbnailUrl: `"https://i.ytimg.com/vi/xxxxxxxxxxx/mqdefault.jpg`", updatedDate: `"2026-09-01`" },`n];"
  [IO.File]::WriteAllText((Join-Path $work "data-playlists.js"), $pl, $utf8)
  $j = Join-Path $work "report.json"
  if (Test-Path $j) { Remove-Item $j }
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $work "validate-data.ps1") -Json $j | Out-Null
  $code = $LASTEXITCODE
  $r = Get-Content $j -Raw -Encoding UTF8 | ConvertFrom-Json
  [pscustomobject]@{ code = $code; warn = @($r.warnings.PSObject.Properties | ForEach-Object { $_.Name + "=" + $_.Value }); err = @($r.errors.PSObject.Properties | ForEach-Object { $_.Name }); detail = @($r.warningDetails) }
}
$pass = 0; $fail = 0
function Check([string]$name, [bool]$ok, $info) { if ($ok) { $script:pass++; Write-Output "  OK   $name" } else { $script:fail++; Write-Output "  FAIL $name :: $info" } }
$g = { param($n, $v) "  { name: `"$n`", kana: `"てすと`", aliases: [], series: `"`"$v }," }
$wk = { param($r) @($r.warn | Where-Object { $_ -like "GAMES:*" }) }
try {
  # 1・2・7: 既存10 + 新規8 すべて正常、不要な警告なし
  $lines = @(); $i = 0; foreach ($id in $genreIds) { $i++; $lines += (& $g ("テスト作品" + $i) (", genre: `"$id`"")) }
  $lines += (& $g "テスト作品A" ", genre: `"puzzle`""); Write-Core $lines
  $r = Run-Validate "horror"
  $base = $r
  Check ("GENRES 全 {0} 種のIDが正常(GAMES: 警告なし)" -f $genreIds.Count) (@(& $wk $r).Count -eq 0) ($r.warn -join ";")
  Check "既存10ジャンル+新規8ジャンルが GENRES に含まれる(18)" ($genreIds.Count -eq 18 -and ($genreIds -contains "mystery") -and ($genreIds -contains "mmo") -and ($genreIds -contains "fps")) ($genreIds -join ",")

  # 3-6: 異常ケース
  Write-Core @((& $g "テスト作品A" ", genre: `"puzzle`""), (& $g "未設定作品" ""), (& $g "空文字作品" ", genre: `"`""), (& $g "null作品" ", genre: null"), (& $g "不正ID作品" ", genre: `"nonexistent`""), (& $g "型不正作品" ", genre: 5"), (& $g "配列作品" ", genre: [`"rpg`"]"))
  $r = Run-Validate "horror"
  $d = $r.detail -join "`n"
  Check "genre 未設定 → WARNING(未分類)" ($d -match "\[game:未設定作品\] genre が未設定") $d
  Check "空文字 → WARNING(未分類)" ($d -match "\[game:空文字作品\] genre が空文字") $d
  Check "null → WARNING(未分類)" ($d -match "\[game:null作品\] genre が null") $d
  Check "GENRES に無いID → WARNING「GAMES:不正ジャンルID」" (($r.warn -contains "GAMES:不正ジャンルID=1") -and ($d -match "\[game:不正ID作品\].*nonexistent")) ($r.warn -join ";")
  Check "文字列以外(数値・配列) → WARNING「GAMES:ジャンル型不正」" ($r.warn -contains "GAMES:ジャンル型不正=2") ($r.warn -join ";")
  Check "未設定系(未設定・空・null)=3件、不正IDと区別される" ($r.warn -contains "GAMES:ジャンル未設定=3") ($r.warn -join ";")
  Check "正常な作品(テスト作品A)に警告が出ない" ($d -notmatch "\[game:テスト作品A\]") $d
  # 8: 実況側の旧 genre(horror)と GAMES.genre(puzzle)の不一致は ERROR/WARNING にならない
  # fixture は実データの PLAYLIST_EVENTS 等を参照するため基準エラーが残る。基準(全正常)と同じ集合なら、ジャンル不一致・新警告で ERROR は増えていない
  Check "実況側の旧 genre との不一致・新 WARNING で ERROR は増えない(基準と同一)" ((($r.err | Sort-Object) -join ",") -eq (($base.err | Sort-Object) -join ",")) (($r.err -join ",") + " / base=" + ($base.err -join ","))
  Check "不一致だけの警告は出ない(GAMES: 以外の新警告なし)" (@($r.warn | Where-Object { $_ -match "ジャンル" -and $_ -notlike "GAMES:*" }).Count -eq 0) ($r.warn -join ";")
  # 9: 追加した警告は終了コードを変えない
  Check "新しい WARNING があっても終了コードは基準と同じ(警告で失敗しない)" ($r.code -eq $base.code) ("code=" + $r.code + " base=" + $base.code)
  # 10: 既存の ERROR(未登録ジャンルを参照する再生リスト)は緩和されていない
  $r2 = Run-Validate "nonexistent_genre"
  Check "再生リスト側の未登録ジャンルは従来どおり ERROR(exit 1)" (($r2.err -contains "未登録ジャンル") -and $r2.code -eq 1) (($r2.err -join ",") + " code=" + $r2.code)
  # ---- QUALITY-13F-3A-1: 未分類作品を参照する実況データは genre を省略できる ----
  function V([string]$gid) { "videos: [ { title: `"配信`", url: `"https://www.youtube.com/watch?v=Ac-DypNuXyc`", publishedDate: `"2026-09-28`" } ]" }
  # kind: pl=再生リスト / single=単発 / multi=専用再生リストなし連続実況。$gen は genre 部分の文字列(省略は "")
  function Run-Entry([string]$kind, [string]$game, [string]$gen) {
    $pl = "const PLAYLISTS = [`n];"; $sa = "const STANDALONE_PLAYS = [`n];"
    if ($kind -eq "pl") {
      $pl = "const PLAYLISTS = [`n  { id: `"t-001`", title: `"T`", streamer: `"姫森ルーナ`", game: `"$game`", $gen playlistId: `"PL6gUpTCMieF6ST4fiDt736lK32alFp8U4`", thumbnailUrl: `"https://i.ytimg.com/vi/xxxxxxxxxxx/mqdefault.jpg`", updatedDate: `"2026-09-01`" },`n];"
    } else {
      $vids = if ($kind -eq "multi") { "videos: [ { title: `"1`", url: `"https://www.youtube.com/watch?v=Ac-DypNuXyc`", publishedDate: `"2026-09-01`" }, { title: `"2`", url: `"https://www.youtube.com/watch?v=dQw4w9WgXcQ`", publishedDate: `"2026-09-02`" } ]" } else { V "" }
      $note = if ($kind -eq "multi") { "note: `"専用再生リストなし`", " } else { "" }
      $sa = "const STANDALONE_PLAYS = [`n  { id: `"single-t`", title: `"$game $(if ($kind -eq 'multi') { '配信まとめ' } else { '実況' })`", streamer: `"宙科そぴあ`", game: `"$game`", $gen format: `"$(if ($kind -eq 'multi') {'multi'} else {'single'})`", $note$vids },`n];"
    }
    [IO.File]::WriteAllText((Join-Path $work "data-playlists.js"), $pl, $utf8)
    [IO.File]::WriteAllText((Join-Path $work "data-standalone.js"), $sa, $utf8)
    $j = Join-Path $work "report.json"; if (Test-Path $j) { Remove-Item $j }
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $work "validate-data.ps1") -Json $j | Out-Null
    $r = Get-Content $j -Raw -Encoding UTF8 | ConvertFrom-Json
    [pscustomobject]@{ err = @($r.errorDetails | Where-Object { $_ -match "\[(単発:)?(t-001|single-t)\]" }); games = @($r.warningDetails | Where-Object { $_ -match "^\[game:" }) }
  }
  $genreRequired = { param($r) @($r.err | Where-Object { $_ -match "genre が空" }).Count -gt 0 }
  $unknownId = { param($r) @($r.err | Where-Object { $_ -match "ジャンルIDです" }).Count -gt 0 }
  $lines = @((& $g "分類済みゲーム" ", genre: `"puzzle`""), (& $g "未分類ゲーム" ""), (& $g "空文字ゲーム" ", genre: `"`""), (& $g "nullゲーム" ", genre: null"), (& $g "不正IDゲーム" ", genre: `"nonexistent`""), (& $g "型不正ゲーム" ", genre: 5"), "  { name: `"Alias Game`", kana: `"てすと`", aliases: [`"別名ゲーム`"], series: `"`" },")
  $new8 = @("mystery","adventure","rhythm","party","social","action_rpg","romance","mmo")
  foreach ($id in $new8) { $lines += (& $g ("新ジャンル_" + $id) ", genre: `"$id`"") }
  Write-Core $lines
  foreach ($k in "pl","single","multi") {
    Check "[$k] 分類済み+正常な genre は genre エラーなし" ((Run-Entry $k "分類済みゲーム" "genre: `"puzzle`",").err.Count -eq 0) ""
    Check "[$k] 分類済み+旧 genre(マスターと不一致)は ERROR にならない" ((Run-Entry $k "分類済みゲーム" "genre: `"horror`",").err.Count -eq 0) ""
    foreach ($v in @("", "genre: `"`",", "genre: null,")) { Check "[$k] 分類済みの genre 省略・空・null は ERROR: '$v'" (& $genreRequired (Run-Entry $k "分類済みゲーム" $v)) "" }
    foreach ($v in @("", "genre: `"`",", "genre: null,")) { $r = Run-Entry $k "未分類ゲーム" $v; Check "[$k] 未分類は genre 省略・空・null を許可: '$v'" ($r.err.Count -eq 0) ($r.err -join ";") }
    Check "[$k] 空文字・null の未分類作品も省略を許可" (((Run-Entry $k "空文字ゲーム" "").err.Count -eq 0) -and ((Run-Entry $k "nullゲーム" "").err.Count -eq 0)) ""
    Check "[$k] 未分類に有効な旧 genre があっても可" ((Run-Entry $k "未分類ゲーム" "genre: `"horror`",").err.Count -eq 0) ""
    Check "[$k] 未分類でも不正IDは ERROR" (& $unknownId (Run-Entry $k "未分類ゲーム" "genre: `"nonexistent`",")) ""
    Check "[$k] 未分類でも型不正(数値・配列)は ERROR" ((& $genreRequired (Run-Entry $k "未分類ゲーム" "genre: 5,")) -and (& $genreRequired (Run-Entry $k "未分類ゲーム" "genre: [`"rpg`"],"))) ""
    Check "[$k] GAMES が不正ID・型不正の作品は省略不可(未分類扱いしない)" ((& $genreRequired (Run-Entry $k "不正IDゲーム" "")) -and (& $genreRequired (Run-Entry $k "型不正ゲーム" ""))) ""
    $r = Run-Entry $k "未登録の作品" ""; Check "[$k] GAMES に無い作品は省略不可+未登録ゲーム ERROR" ((& $genreRequired $r) -and @($r.err | Where-Object { $_ -match "ゲーム名です" }).Count -gt 0) ($r.err -join ";")
    Check "[$k] 正式名(別名を持つ作品)は省略可" ((Run-Entry $k "Alias Game" "").err.Count -eq 0) ""
    Check "[$k] 別名・大文字小文字違いでは免除しない" ((& $genreRequired (Run-Entry $k "別名ゲーム" "")) -and (& $genreRequired (Run-Entry $k "alias game" ""))) ""
    $bad = @($new8 | Where-Object { (Run-Entry $k ("新ジャンル_" + $_) "genre: `"$_`",").err.Count -ne 0 })
    Check "[$k] 新規8ジャンルが有効" ($bad.Count -eq 0) ($bad -join ",")
  }
  $r = Run-Entry "multi" "未分類ゲーム" ""
  Check "未分類の警告は GAMES 側の1件だけ(実況件数で重複しない)" (@($r.games | Where-Object { $_ -match "game:未分類ゲーム" }).Count -eq 1) ($r.games -join ";")
  # 11: 入力ファイル(本番 data-core.js)が書き換わらない
  $after = [IO.File]::ReadAllText($corePath, $utf8)
  Check "本番 data-core.js は変更されていない" ($after -eq $core) ""
} finally { Remove-Item -Recurse -Force $work }
Write-Output ""
Write-Output "結果: $pass 件成功 / $fail 件失敗"
if ($fail -gt 0) { exit 1 } else { exit 0 }
