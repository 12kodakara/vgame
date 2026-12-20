<#
.SYNOPSIS
  data-core.js(GENRES/STREAMERS/GAMES)と data-playlists.js(PLAYLISTS)の
  整合性を検証し、警告とエラーに分けて件数を報告します。

.DESCRIPTION
  読み取り専用のチェックです。ファイルは一切書き換えません。
  チェック内容:
    エラー(データとして不正・矛盾しているもの):
      - playlistId の重複
      - 内部ID(id)の重複
      - GAMES に存在しないゲーム名を参照している
      - STREAMERS に存在しない実況者名を参照している
      - GENRES に存在しないジャンルIDを参照している
      - playlistId / thumbnailUrl の形式が不正(URLとして成立しない等)
      - 必須項目(id/title/streamer/game/genre/playlistId)の欠落
        (genre は、GAMES で未分類の作品を正式名で参照する場合だけ省略できる)
      - videoCount が負数・非整数など不正な値
      - addedDate / updatedDate の形式が不正(YYYY-MM-DD形式以外)
    エラー(data-standalone.js の STANDALONE_PLAYS。単発・PLなし実況):
      - 必須項目(id/title/streamer/game/genre/format)の欠落、id の重複
        (genre の省略条件は上と同じ)
      - format が single / multi / mixed-playlist 以外
      - STREAMERS / GAMES / GENRES に存在しない名前・IDを参照している
      - 動画URLから YouTube の video ID(11文字)を取り出せない、
        mixedPlaylistUrl が YouTube の再生リストURLでない
      - 同じ video ID が複数の単発実況に登録されている
      - videos の本数が format と合わない(single は1本、multi は1本以上、
        mixed-playlist は mixedPlaylistUrl か videos のどちらかが必要)
      - 再生リストとの重複(再生リスト方式を優先するため、指定が無ければ登録不可):
          ・同じVTuber×同じゲームの再生リストが PLAYLISTS に登録済み
          ・mixedPlaylistUrl の再生リストが PLAYLISTS に登録済み(例外なし)
        ※ 例外: 同じVTuber×ゲームの再生リストに収録されていない実況(再生リスト未収録分の補完、別企画・別シリーズ)は、
          登録データに separateSeriesFrom(再生リストid) / separateSeriesReason(理由) /
          playlistCheckedAt(YYYY-MM-DD。再生リストに対象動画が無いと確認した日)を書けば登録できる(個別指定のみ。
          同じVTuber×ゲームの再生リストを全て列挙する。理由・確認日が欠けるとエラー。動画IDの重複検査は例外でも有効。
          separateSeries という項目名は変えず、補完登録にもこの3項目を使う)

        ※ PLAYLISTS は再生リスト内の動画IDを保持していないため、
          「同じ video ID が登録済み再生リストに含まれるか」はここでは判定できない。
          それは discover-standalone.ps1 が候補を作る時点で YouTube API を使って除外する。
    エラー(data-series.js の SERIES_PAGES。ゲームシリーズページの作品定義):
      - 作品・hubGame が GAMES に存在しない
      - 同じシリーズに同じ作品が2回ある / 1つの作品が複数のシリーズに入っている(関連作品 relatedGames も含む)
      - relatedGames があるのに relatedLabel が無い
    エラー(data-core.js の GAME_EVENTS / PLAYLIST_EVENTS。VTuberのゲーム企画):
      - 企画の id・名前が無い / 企画の id が重複
      - PLAYLIST_EVENTS の再生リスト・企画が存在しない / 同じ再生リストが2回ある
      - game(使用ゲーム)が GAMES に無い、またはその再生リストの game と違う
      - year(開催年)が4桁の年でない
    警告(無くても表示は壊れないが、後で埋めた方が良いもの):
      - thumbnailUrl 未設定
      - updatedDate 未設定
      - GAMES の aliases(別名)が複数ゲームで重複、または他のゲームの正式名と衝突

  実況登録の運用ルール(2026-11-27 改定):
     1. 専用再生リストがあれば再生リスト登録を優先する
     2. 専用再生リストが無い単発実況は single で登録する
     3. 専用再生リストが無い連続実況は multi で登録する
     4. 専用再生リストがあっても、収録されていない実況動画は single / multi で補完登録できる
        (separateSeriesFrom / separateSeriesReason / playlistCheckedAt を指定)
     5. 同じ実況シリーズであることを理由に、再生リスト未収録の動画を登録対象外にしない
     6. 登録済み再生リストに収録されている動画IDは重複登録しない
     7. 再生リストの収録状況を確認できず、重複の疑いがある動画は保留する
     8. 同じ作品でも独立した企画・別シリーズは必要に応じてエントリを分ける
     9. 既存の再生リスト登録は原則として維持する
    10. 後から再生リストに追加されて補完登録の動画と重複した場合は、別途監査して整理する

  update-site.ps1 の最終ステップとしても呼び出されます(データ更新後の
  健全性チェック用)。エラーが1件でもあれば終了コード1、無ければ0を返します
  (警告のみの場合も終了コードは0)。

.PARAMETER Json
  集計結果および個別の詳細一覧をJSON形式でも出力する場合、出力先ファイルパスを
  指定します(省略時はJSON出力なし、コンソール表示のみ)。

.EXAMPLE
  .\validate-data.ps1

.EXAMPLE
  .\validate-data.ps1 -Json validate-report.json
#>
param(
  [string]$Json
)

$ErrorActionPreference = "Stop"
$scriptDir = $PSScriptRoot
$corePath = Join-Path $scriptDir "data-core.js"
$playlistsPath = Join-Path $scriptDir "data-playlists.js"

if (-not (Test-Path $corePath)) {
  Write-Error "data-core.js が見つかりません: $corePath"
  exit 1
}
if (-not (Test-Path $playlistsPath)) {
  Write-Error "data-playlists.js が見つかりません: $playlistsPath"
  exit 1
}

$coreText = [System.IO.File]::ReadAllText($corePath, [System.Text.Encoding]::UTF8)
$playlistsText = [System.IO.File]::ReadAllText($playlistsPath, [System.Text.Encoding]::UTF8)
$standalonePath = Join-Path $scriptDir "data-standalone.js"
$standaloneText = if (Test-Path $standalonePath) { [System.IO.File]::ReadAllText($standalonePath, [System.Text.Encoding]::UTF8) } else { $null }

# ---- JS配列パーサ(generate-sitemap.ps1 と同じ手法。文字列中の [{}] は無視し、
#      ネストした {} も深さで正しく数える) ----
function Get-ArrayInner([string]$name, [string]$text) {
  $marker = "const $name = ["
  $start = $text.IndexOf($marker)
  if ($start -lt 0) { throw "$name 配列が見つかりません。" }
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
    elseif ($ch -eq ']') {
      $depth--
      if ($depth -eq 0) { return $text.Substring($i, $p - $i) }
    }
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

function FieldNumber([string]$obj, [string]$name) {
  $m = [regex]::Match($obj, [regex]::Escape($name) + '\s*:\s*(-?\d+(?:\.\d+)?)')
  if ($m.Success) { return [double]$m.Groups[1].Value }
  return $null
}

function HasKey([string]$obj, [string]$name) {
  return [regex]::IsMatch($obj, [regex]::Escape($name) + '\s*:')
}

function FieldArray([string]$obj, [string]$name) {
  $m = [regex]::Match($obj, [regex]::Escape($name) + '\s*:\s*\[([^\]]*)\]')
  if (-not $m.Success) { return @() }
  return [regex]::Matches($m.Groups[1].Value, '"((?:\\.|[^"])*)"') | ForEach-Object { $_.Groups[1].Value }
}

# data-standalone.js は登録例をコメント(// ...)で残しているため、そのまま
# Get-Objects に通すとコメント内の例が実データとして数えられてしまう。
# 文字列の外にある // と /* */ だけを取り除く("https://..." の // は残す)。
function Remove-JsComments([string]$text) {
  $sb = New-Object System.Text.StringBuilder
  $quote = [char]0; $escape = $false
  for ($i = 0; $i -lt $text.Length; $i++) {
    $ch = $text[$i]
    if ($quote -ne [char]0) {
      [void]$sb.Append($ch)
      if ($escape) { $escape = $false }
      elseif ($ch -eq '\') { $escape = $true }
      elseif ($ch -eq $quote) { $quote = [char]0 }
      continue
    }
    $next = if ($i + 1 -lt $text.Length) { $text[$i + 1] } else { [char]0 }
    if ($ch -eq '/' -and $next -eq '/') {
      while ($i -lt $text.Length -and $text[$i] -ne "`n") { $i++ }
      if ($i -lt $text.Length) { [void]$sb.Append("`n") }
      continue
    }
    if ($ch -eq '/' -and $next -eq '*') {
      $end = $text.IndexOf('*/', $i + 2)
      $i = if ($end -lt 0) { $text.Length } else { $end + 1 }
      continue
    }
    if ($ch -eq '"' -or $ch -eq "'" -or $ch -eq '`') { $quote = $ch }
    [void]$sb.Append($ch)
  }
  return $sb.ToString()
}

# オブジェクト内の配列プロパティ(例: videos: [ {...}, {...} ])の中身を返す
function Get-PropertyArrayInner([string]$obj, [string]$name) {
  $m = [regex]::Match($obj, [regex]::Escape($name) + '\s*:\s*\[')
  if (-not $m.Success) { return $null }
  $depth = 1; $inString = $false; $escape = $false
  for ($p = $m.Index + $m.Length; $p -lt $obj.Length; $p++) {
    $ch = $obj[$p]
    if ($inString) {
      if ($escape) { $escape = $false; continue }
      if ($ch -eq '\') { $escape = $true; continue }
      if ($ch -eq '"') { $inString = $false }
      continue
    }
    if ($ch -eq '"') { $inString = $true; continue }
    if ($ch -eq '[') { $depth++ }
    elseif ($ch -eq ']') {
      $depth--
      if ($depth -eq 0) { return $obj.Substring($m.Index + $m.Length, $p - $m.Index - $m.Length) }
    }
  }
  return $null
}

# YouTube動画URLから video ID(11文字)を取り出す。形式が不正なら空文字
function Get-YouTubeVideoId([string]$url) {
  $patterns = @(
    '^https://(?:www\.|m\.)?youtube\.com/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})(?:[&#].*)?$',
    '^https://youtu\.be/([A-Za-z0-9_-]{11})(?:[?#].*)?$',
    '^https://(?:www\.)?youtube\.com/live/([A-Za-z0-9_-]{11})(?:[?#].*)?$'
  )
  foreach ($pattern in $patterns) {
    $m = [regex]::Match($url, $pattern)
    if ($m.Success) { return $m.Groups[1].Value }
  }
  return ""
}

# ---- データ読み込み ----
$genreObjs = Get-Objects (Get-ArrayInner "GENRES" $coreText)
$streamerObjs = Get-Objects (Get-ArrayInner "STREAMERS" $coreText)
$gameObjs = Get-Objects (Get-ArrayInner "GAMES" $coreText)
$playlistObjs = Get-Objects (Get-ArrayInner "PLAYLISTS" $playlistsText)

$genreSet = @{}
foreach ($o in $genreObjs) { $v = Field $o "id"; if ($v) { $genreSet[$v] = $true } }
$streamerSet = @{}
foreach ($o in $streamerObjs) { $v = Field $o "name"; if ($v) { $streamerSet[$v] = $true } }
$gameSet = @{}
foreach ($o in $gameObjs) { $v = Field $o "name"; if ($v) { $gameSet[$v] = $true } }

# ---- 検証 ----
$warnings = @{}
$errors = @{}
$errorDetails = New-Object System.Collections.Generic.List[string]
$warningDetails = New-Object System.Collections.Generic.List[string]

function Add-Issue {
  param([hashtable]$Bucket, [string]$Key, [System.Collections.Generic.List[string]]$DetailList, [string]$Detail)
  if (-not $Bucket.ContainsKey($Key)) { $Bucket[$Key] = 0 }
  $Bucket[$Key]++
  if ($null -ne $DetailList -and $Detail) { [void]$DetailList.Add($Detail) }
}

# ---- GAMES の aliases 重複チェック(同じ別名が複数ゲームに登録されている、
#      または別名が他のゲームの正式名と衝突していると、検索・自動判定が
#      あいまいになるため) ----
$aliasOwner = @{}
foreach ($o in $gameObjs) {
  $gname = Field $o "name"
  if (-not $gname) { continue }
  foreach ($alias in (FieldArray $o "aliases")) {
    if (-not $alias) { continue }
    if ($aliasOwner.ContainsKey($alias)) {
      if ($aliasOwner[$alias] -ne $gname) {
        # シリーズ内で愛称(例: "龍如")を複数タイトルが共有するのは意図的な設計のため、
        # データ不整合の「エラー」ではなく確認用の「警告」として扱う。
        Add-Issue $warnings "aliases重複" $warningDetails "別名 `"$alias`" が複数のゲームに登録されています: $($aliasOwner[$alias]) / $gname"
      }
    } else {
      $aliasOwner[$alias] = $gname
    }
    if ($gameSet.ContainsKey($alias) -and $alias -ne $gname) {
      Add-Issue $warnings "aliases重複" $warningDetails "別名 `"$alias`"($gname)が他のゲームの正式名と衝突しています: $alias"
    }
  }
}

# ---- 旧URL転送の対応表 data-renames.js(QUALITY-14A-3)。異常があればエラー(公開しない)----
# 1行1件の固定の形だけを許可する。名前の比較は大文字小文字を区別する。
$renamesPath = Join-Path $scriptDir "data-renames.js"
if (Test-Path -LiteralPath $renamesPath) {
  $renamesText = [System.IO.File]::ReadAllText($renamesPath, [System.Text.Encoding]::UTF8).Replace("`r`n", "`n")
  $block = [regex]::Match($renamesText, '(?ms)^const GAME_URL_RENAMES = \[\n(.*?)^\];')
  if (-not $block.Success -or [regex]::Matches($renamesText, 'const GAME_URL_RENAMES\b').Count -ne 1) {
    Add-Issue $errors "転送対応表:不正な形式" $errorDetails "data-renames.js の GAME_URL_RENAMES を読めません"
  }
  else {
    $officialNames = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::Ordinal)
    foreach ($o in $gameObjs) { $v = Field $o "name"; if ($v) { [void]$officialNames.Add($v) } }
    $renames = New-Object 'System.Collections.Generic.Dictionary[string,string]' ([StringComparer]::Ordinal)
    foreach ($line in $block.Groups[1].Value.Split("`n")) {
      if ($line -match '^\s*(//.*)?$') { continue }
      $m = [regex]::Match($line, '^\s*\{ from: "([^"\\]+)", to: "([^"\\]+)" \},?\s*$')
      if (-not $m.Success) { Add-Issue $errors "転送対応表:不正な形式" $errorDetails "data-renames.js の行: $($line.Trim())"; continue }
      $from = $m.Groups[1].Value; $to = $m.Groups[2].Value
      if ($renames.ContainsKey($from)) { Add-Issue $errors "転送対応表:転送元の重複" $errorDetails "[rename:$from] 転送元が重複しています"; continue }
      $renames.Add($from, $to)
    }
    foreach ($from in $renames.Keys) {
      $to = $renames[$from]
      if ([string]::Equals($from, $to, [StringComparison]::Ordinal)) { Add-Issue $errors "転送対応表:自己参照" $errorDetails "[rename:$from] 自分自身への転送です"; continue }
      if ($officialNames.Contains($from)) { Add-Issue $errors "転送対応表:正式名と衝突" $errorDetails "[rename:$from] 転送元が現在の正式ゲーム名です" }
      if ($renames.ContainsKey($to)) {
        $path = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::Ordinal)
        [void]$path.Add($from); $cur = $to
        while ($renames.ContainsKey($cur) -and $path.Add($cur)) { $cur = $renames[$cur] }
        $kind = if ($path.Contains($cur)) { "循環参照" } else { "多段転送" }
        Add-Issue $errors "転送対応表:$kind" $errorDetails "[rename:$from] $to へは直接転送できません($kind)"
      }
      elseif (-not $officialNames.Contains($to)) { Add-Issue $errors "転送対応表:転送先なし" $errorDetails "[rename:$from] 転送先が GAMES にありません: $to" }
    }
  }
}

# ---- GAMES の主ジャンル(QUALITY-13F-3A) ----
# GAMES.genre はゲーム作品の主ジャンルの正規情報源。移行期間中は問題があっても WARNING(収集・登録は止めない)。
#   未設定・空・null  = 未分類(判定不能な新規ゲームの登録は許容。「その他(other)」とは別物)
#   GENRES に無いID   = 不正ID(ERROR 化は DISCOVER 側の互換性確認後の別工程)
#   文字列以外の値     = 型不正
# 有効なIDは GENRES から取得する(18ジャンルの固定配列は持たない)。
# 実況側(PLAYLISTS/STANDALONE_PLAYS)の旧 genre との不一致は、移行期間中は正常として扱い、ここでは比較しない。
#
# 未分類(genre 未設定・空・null)の作品は $unclassifiedGames に控える。この作品を参照する実況データ
# (PLAYLISTS/STANDALONE_PLAYS)だけは genre を省略できる(QUALITY-13F-3A-1)。正式名の完全一致のみ
# (大文字小文字も区別。別名・曖昧一致では免除しない)。不正ID・型不正の作品は未分類とは扱わない。
$unclassifiedGames = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
foreach ($o in $gameObjs) {
  $gname = Field $o "name"
  if (-not $gname) { continue }
  $gm = [regex]::Match($o, '(?<![A-Za-z0-9_])genre\s*:\s*("(?:\\.|[^"])*"|[^,}\s]+)')
  if (-not $gm.Success) {
    [void]$unclassifiedGames.Add($gname)
    Add-Issue $warnings "GAMES:ジャンル未設定" $warningDetails "[game:$gname] genre が未設定です(未分類)"
    continue
  }
  $raw = $gm.Groups[1].Value
  if ($raw.StartsWith('"')) {
    $gv = $raw.Substring(1, $raw.Length - 2)
    if ($gv.Trim() -eq "") {
      [void]$unclassifiedGames.Add($gname)
      Add-Issue $warnings "GAMES:ジャンル未設定" $warningDetails "[game:$gname] genre が空文字です(未分類)"
    }
    elseif (-not $genreSet.ContainsKey($gv)) { Add-Issue $warnings "GAMES:不正ジャンルID" $warningDetails "[game:$gname] GENRESに存在しないジャンルIDです: $gv" }
  } elseif ($raw -eq "null" -or $raw -eq "undefined") {
    [void]$unclassifiedGames.Add($gname)
    Add-Issue $warnings "GAMES:ジャンル未設定" $warningDetails "[game:$gname] genre が $raw です(未分類)"
  } else {
    Add-Issue $warnings "GAMES:ジャンル型不正" $warningDetails "[game:$gname] genre が文字列ではありません: $raw"
  }
}

# 実況データの genre を省略できるか。作品が GAMES で未分類で、かつ genre が「無い・空文字・null」のときだけ。
# 数値や配列などの型違い、GENRES に無いIDは省略扱いにしない(従来どおり ERROR)。
function Test-EntryGenreOmittable([string]$obj, [string]$game) {
  if (-not $game -or -not $unclassifiedGames.Contains($game)) { return $false }
  $m = [regex]::Match($obj, '(?<![A-Za-z0-9_])genre\s*:\s*("(?:\\.|[^"])*"|[^,}\s]+)')
  if (-not $m.Success) { return $true }
  return ($m.Groups[1].Value -cin @('""', "null"))
}

$seenIds = @{}
$seenPlaylistIds = @{}
$requiredFields = @("id", "title", "streamer", "game", "genre", "playlistId")

foreach ($obj in $playlistObjs) {
  $id = Field $obj "id"
  $playlistId = Field $obj "playlistId"
  $title = Field $obj "title"
  $streamer = Field $obj "streamer"
  $game = Field $obj "game"
  $genre = Field $obj "genre"
  $thumbnailUrl = Field $obj "thumbnailUrl"
  $updatedDate = Field $obj "updatedDate"
  $videoCount = FieldNumber $obj "videoCount"
  $label = if ($id) { $id } elseif ($title) { $title } else { "(id/titleとも空のエントリ)" }

  foreach ($req in $requiredFields) {
    if ($req -eq "genre" -and (Test-EntryGenreOmittable $obj $game)) { continue }
    if (-not (Field $obj $req)) {
      Add-Issue $errors "必須項目欠落($req)" $errorDetails "[$label] $req が空です"
    }
  }

  if ($id) {
    if ($seenIds.ContainsKey($id)) {
      Add-Issue $errors "内部ID重複" $errorDetails "id が重複しています: $id"
    } else {
      $seenIds[$id] = $true
    }
  }

  if ($playlistId) {
    if ($seenPlaylistIds.ContainsKey($playlistId)) {
      Add-Issue $errors "playlistId重複" $errorDetails "[$label] playlistId が重複しています: $playlistId"
    } else {
      $seenPlaylistIds[$playlistId] = $true
    }
    if ($playlistId -notmatch '^[A-Za-z0-9_-]+$') {
      Add-Issue $errors "playlistId形式異常" $errorDetails "[$label] playlistId の形式が不正です: $playlistId"
    }
  }

  if ($game -and -not $gameSet.ContainsKey($game)) {
    Add-Issue $errors "未登録ゲーム" $errorDetails "[$label] GAMESに存在しないゲーム名です: $game"
  }
  if ($streamer -and -not $streamerSet.ContainsKey($streamer)) {
    Add-Issue $errors "未登録VTuber" $errorDetails "[$label] STREAMERSに存在しない実況者名です: $streamer"
  }
  if ($genre -and -not $genreSet.ContainsKey($genre)) {
    Add-Issue $errors "未登録ジャンル" $errorDetails "[$label] GENRESに存在しないジャンルIDです: $genre"
  }

  if (HasKey $obj "videoCount") {
    if ($null -eq $videoCount -or $videoCount -lt 0 -or ($videoCount -ne [Math]::Floor($videoCount))) {
      Add-Issue $errors "不正な動画数" $errorDetails "[$label] videoCount が不正です"
    }
  }

  if (-not $thumbnailUrl) {
    Add-Issue $warnings "thumbnailなし" $warningDetails "[$label] thumbnailUrl が未設定です"
  } elseif ($thumbnailUrl -notmatch '^https?://') {
    Add-Issue $errors "URL形式異常" $errorDetails "[$label] thumbnailUrl の形式が不正です: $thumbnailUrl"
  }

  if (-not $updatedDate) {
    Add-Issue $warnings "updatedDateなし" $warningDetails "[$label] updatedDate が未設定です"
  } elseif ($updatedDate -notmatch '^\d{4}-\d{2}-\d{2}$') {
    Add-Issue $errors "不正な日付形式" $errorDetails "[$label] updatedDate の形式が不正です(YYYY-MM-DD形式で指定): $updatedDate"
  }

  $addedDate = Field $obj "addedDate"
  if ($addedDate -and $addedDate -notmatch '^\d{4}-\d{2}-\d{2}$') {
    Add-Issue $errors "不正な日付形式" $errorDetails "[$label] addedDate の形式が不正です(YYYY-MM-DD形式で指定): $addedDate"
  }
}

# ---- STANDALONE_PLAYS(単発・PLなし実況)の検証 ----
$standaloneObjs = @()
if ($null -eq $standaloneText) {
  Add-Issue $warnings "data-standalone.jsなし" $warningDetails "data-standalone.js が見つからないため単発実況の検証をスキップしました: $standalonePath"
} else {
  $standaloneObjs = @(Get-Objects (Get-ArrayInner "STANDALONE_PLAYS" (Remove-JsComments $standaloneText)))
}

# 再生リスト優先の判定用: 登録済みの「VTuber×ゲーム」
$playlistStreamerGame = @{}
$playlistIdsByStreamerGame = @{}
foreach ($obj in $playlistObjs) {
  $s = Field $obj "streamer"; $g = Field $obj "game"
  if ($s -and $g) {
    $playlistStreamerGame["$s`t$g"] = $true
    if (-not $playlistIdsByStreamerGame.ContainsKey("$s`t$g")) { $playlistIdsByStreamerGame["$s`t$g"] = New-Object System.Collections.Generic.List[string] }
    [void]$playlistIdsByStreamerGame["$s`t$g"].Add((Field $obj "id"))
  }
}

$standaloneFormats = @("single", "multi", "mixed-playlist")
# 動画タイトルを取得した日(data-fetched-s.js。動画ID → YYYY-MM-DD)。titleOrigin: "own" の確認だけに使う。無ければ空
$standaloneFetched = @{}
$fetchedSPath = Join-Path $scriptDir "data-fetched-s.js"
if (Test-Path -LiteralPath $fetchedSPath) {
  foreach ($m in [regex]::Matches([IO.File]::ReadAllText($fetchedSPath, [Text.Encoding]::UTF8), '"?([\w-]{11})"?\s*:\s*"(\d{4}-\d{2}-\d{2})"')) { $standaloneFetched[$m.Groups[1].Value] = $m.Groups[2].Value }
}
# 登録名と動画タイトルを比べるための形(全角半角をそろえ、記号・空白・絵文字を除いて小文字にする)
function Get-TitleCopyKey([string]$s) { return ($s.Normalize([Text.NormalizationForm]::FormKC) -replace '[\p{P}\p{S}\p{M}\p{Z}\p{C}]', '').ToLowerInvariant() }
$standaloneRequired = @("id", "title", "streamer", "game", "genre", "format")
$seenStandaloneIds = @{}
$seenStandaloneVideoIds = @{}
# 同じ VTuber×ゲームの連続実況(multi)が複数あるものを後でまとめて確認する(DISCOVER-189F-3B)
$multiByPair = @{}
$multiCount = @{}
foreach ($obj in $standaloneObjs) { if ((Field $obj "format") -eq "multi") { $k = (Field $obj "streamer") + "`t" + (Field $obj "game"); $multiCount[$k] = 1 + [int]$multiCount[$k] } }

foreach ($obj in $standaloneObjs) {
  $id = Field $obj "id"
  $streamer = Field $obj "streamer"
  $game = Field $obj "game"
  $genre = Field $obj "genre"
  $format = Field $obj "format"
  $mixedPlaylistUrl = Field $obj "mixedPlaylistUrl"
  $label = "単発:" + $(if ($id) { $id } else { Field $obj "title" })

  foreach ($req in $standaloneRequired) {
    if ($req -eq "genre" -and (Test-EntryGenreOmittable $obj $game)) { continue }
    if (-not (Field $obj $req)) {
      Add-Issue $errors "単発:必須項目欠落($req)" $errorDetails "[$label] $req が空です"
    }
  }

  if ($id) {
    if ($seenStandaloneIds.ContainsKey($id)) {
      Add-Issue $errors "単発:ID重複" $errorDetails "[$label] id が重複しています: $id"
    } else {
      $seenStandaloneIds[$id] = $true
    }
  }

  if ($format -and $standaloneFormats -notcontains $format) {
    Add-Issue $errors "単発:format不正" $errorDetails "[$label] format は single / multi / mixed-playlist のいずれかです: $format"
  }
  if ($game -and -not $gameSet.ContainsKey($game)) {
    Add-Issue $errors "単発:未登録ゲーム" $errorDetails "[$label] GAMESに存在しないゲーム名です: $game"
  }
  if ($streamer -and -not $streamerSet.ContainsKey($streamer)) {
    Add-Issue $errors "単発:未登録VTuber" $errorDetails "[$label] STREAMERSに存在しない実況者名です: $streamer"
  }
  if ($genre -and -not $genreSet.ContainsKey($genre)) {
    Add-Issue $errors "単発:未登録ジャンル" $errorDetails "[$label] GENRESに存在しないジャンルIDです: $genre"
  }

  $addedDate = Field $obj "addedDate"
  if ($addedDate -and $addedDate -notmatch '^\d{4}-\d{2}-\d{2}$') {
    Add-Issue $errors "単発:不正な日付形式" $errorDetails "[$label] addedDate の形式が不正です(YYYY-MM-DD形式で指定): $addedDate"
  }
  if (HasKey $obj "videoCount") {
    $videoCount = FieldNumber $obj "videoCount"
    if ($null -eq $videoCount -or $videoCount -lt 0 -or ($videoCount -ne [Math]::Floor($videoCount))) {
      Add-Issue $errors "単発:不正な動画数" $errorDetails "[$label] videoCount が不正です"
    }
  }

  # videos: 各動画URLから video ID を取り出し、形式と重複を確認する
  $videosInner = Get-PropertyArrayInner $obj "videos"
  $videoObjs = if ($null -eq $videosInner) { @() } else { @(Get-Objects $videosInner) }
  foreach ($v in $videoObjs) {
    $url = Field $v "url"
    $videoId = Get-YouTubeVideoId $url
    if (-not $videoId) {
      Add-Issue $errors "単発:動画URL不正" $errorDetails "[$label] YouTube動画URLから video ID を取り出せません: $url"
    } elseif ($seenStandaloneVideoIds.ContainsKey($videoId)) {
      Add-Issue $errors "単発:video ID重複" $errorDetails "[$label] video ID $videoId は [$($seenStandaloneVideoIds[$videoId])] にも登録されています"
    } else {
      $seenStandaloneVideoIds[$videoId] = $label
    }
    $publishedDate = Field $v "publishedDate"
    if ($publishedDate -and $publishedDate -notmatch '^\d{4}-\d{2}-\d{2}$') {
      Add-Issue $errors "単発:不正な日付形式" $errorDetails "[$label] publishedDate の形式が不正です(YYYY-MM-DD形式で指定): $publishedDate"
    }
  }

  # 登録名(title)はサイトの表記で書く(QUALITY-23D-5D)。動画タイトルは YouTube 由来で取得日から期限を管理するが、登録名はその対象外のため、写すと期限後も残る。
  #   single: 「ゲーム名 実況」(「ゲーム名 配信まとめ」も可。DISCOVER の登録案と同じ表記) / multi・mixed-playlist: 「… 配信まとめ」(末尾に括弧の補足を付けてよい)
  # 動画タイトルとは比べないので、YouTube 側で改名されても結果は変わらない。この規則は書き方だけを見る(規則に合うことは、独自に作った証明ではない)。
  # 例外は titleOrigin: "own"(運営者が自分で考え、1件ずつ確認した登録名だけ。YouTube のタイトルの写し・手直しは不可)と、確認した日 titleCheckedAt(YYYY-MM-DD)の両方があるもの。
  $entryTitle = Field $obj "title"; $titleOrigin = Field $obj "titleOrigin"; $titleChecked = Field $obj "titleCheckedAt"
  if ($titleOrigin -and $titleOrigin -cne "own") {
    Add-Issue $errors "単発:titleOrigin不正" $errorDetails "[$label] 単発実況の titleOrigin に書けるのは own だけです(サイトの表記なら書かない): $titleOrigin"
  }
  if ($entryTitle -and $game) {
    $siteForm = if ($format -eq "single") { @("$game 実況", "$game 配信まとめ") -ccontains $entryTitle } else { $entryTitle -cmatch '^\S.* 配信まとめ(\s*[(（][^()（）]+[)）])?$' }
    if (-not $siteForm -and $titleOrigin -cne "own") {
      Add-Issue $errors "単発:登録名がサイトの表記でない" $errorDetails "[$label] title は、single なら「$game 実況」、multi なら「$game 配信まとめ」にしてください(動画のタイトルは videos の title だけに書く)"
    } elseif (-not $siteForm) {
      $checked = [datetime]::MinValue
      if (-not [datetime]::TryParseExact($titleChecked, "yyyy-MM-dd", [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::None, [ref]$checked) -or $checked.Date -gt (Get-Date).Date) {
        Add-Issue $errors "単発:独自の登録名の確認日" $errorDetails "[$label] titleOrigin: own には、1件ずつ確認した日 titleCheckedAt(YYYY-MM-DD。未来は不可)が必要です"
      }
      # own でも写しは許可しない。ただし、確認した後の日に取得した動画タイトルと同じなら、YouTube 側が後から同じ名前になったものとして警告だけにする
      $entryKey = Get-TitleCopyKey $entryTitle
      foreach ($v in $videoObjs) {
        $videoTitle = Field $v "title"
        if (-not $videoTitle -or -not ($videoTitle -ceq $entryTitle -or ($entryKey -and (Get-TitleCopyKey $videoTitle) -ceq $entryKey))) { continue }
        $fetchedOn = [string]$standaloneFetched[[string](Get-YouTubeVideoId (Field $v "url"))]
        if ($fetchedOn -and $titleChecked -and [string]::CompareOrdinal($fetchedOn, $titleChecked) -gt 0) {
          Add-Issue $warnings "単発:独自の登録名が動画タイトルと同じ" $warningDetails "[$label] 確認日($titleChecked)より後に取得した動画タイトルと同じです。YouTube 側の改名か確認してください"
        } else {
          Add-Issue $errors "単発:登録名が動画タイトルの写し" $errorDetails "[$label] titleOrigin: own ですが、title が videos のタイトルと同じです。写しに own は付けられません"
        }
        break
      }
    } elseif ($format -ne "single" -and -not $entryTitle.StartsWith($game, [StringComparison]::Ordinal)) {
      Add-Issue $warnings "単発:登録名がゲーム名で始まらない(要確認)" $warningDetails "[$label] $entryTitle(ゲーム: $game)。動画タイトルの写しでないことを確認してください"
    }
  }

  if ($format -eq "single" -and $videoObjs.Count -ne 1) {
    Add-Issue $errors "単発:formatと動画数の不一致" $errorDetails "[$label] format single は videos がちょうど1本必要です(現在 $($videoObjs.Count) 本)"
  } elseif ($format -eq "multi" -and $videoObjs.Count -lt 1) {
    Add-Issue $errors "単発:formatと動画数の不一致" $errorDetails "[$label] format multi は videos が1本以上必要です"
  } elseif ($format -eq "mixed-playlist" -and -not $mixedPlaylistUrl -and $videoObjs.Count -lt 1) {
    Add-Issue $errors "単発:formatと動画数の不一致" $errorDetails "[$label] format mixed-playlist は mixedPlaylistUrl か videos のどちらかが必要です"
  }

  if ($mixedPlaylistUrl) {
    $pm = [regex]::Match($mixedPlaylistUrl, '^https://(?:www\.)?youtube\.com/playlist\?list=([A-Za-z0-9_-]+)$')
    if (-not $pm.Success) {
      Add-Issue $errors "単発:再生リストURL不正" $errorDetails "[$label] mixedPlaylistUrl がYouTube再生リストURLではありません: $mixedPlaylistUrl"
    } elseif ($seenPlaylistIds.ContainsKey($pm.Groups[1].Value)) {
      Add-Issue $errors "単発:再生リスト重複" $errorDetails "[$label] mixedPlaylistUrl の再生リストは PLAYLISTS に登録済みです: $($pm.Groups[1].Value)"
    }
  }

  if ($format -eq "multi" -and $streamer -and $game) {
    $pairKey = "$streamer`t$game"
    if (-not $multiByPair.ContainsKey($pairKey)) { $multiByPair[$pairKey] = New-Object System.Collections.Generic.List[object] }
    $multiByPair[$pairKey].Add([pscustomobject]@{ label = $label; streamer = $streamer; game = $game; titles = @(@(Field $obj "title") + @($videoObjs | ForEach-Object { Field $_ "title" })); confirmed = [bool](Field $obj "separateSeriesReason").Trim() })
  }

  # 再生リスト方式を優先: 同じVTuber×ゲームの再生リストがあれば、指定の無い単発実況は登録しない
  # 例外(再生リスト未収録分の補完・別シリーズ): separateSeriesFrom(再生リストid。複数はカンマ区切り) / separateSeriesReason / playlistCheckedAt の3項目を
  # すべて満たした登録だけ、同じVTuber×ゲームの再生リストがあっても許可する。個別指定のみで、他の登録には効かない。
  $sepFrom = Field $obj "separateSeriesFrom"; $sepReason = Field $obj "separateSeriesReason"; $sepChecked = Field $obj "playlistCheckedAt"
  $hasSeparateSeries = [bool]($sepFrom -or $sepReason -or $sepChecked)
  if ($streamer -and $game -and $playlistStreamerGame.ContainsKey("$streamer`t$game")) {
    if (-not $hasSeparateSeries) {
      Add-Issue $errors "単発:再生リスト重複" $errorDetails "[$label] $streamer × $game の再生リストが PLAYLISTS に登録済みです(再生リストを優先。未収録分の補完・別シリーズは separateSeriesFrom などの指定が必要)"
    } else {
      $required = @($playlistIdsByStreamerGame["$streamer`t$game"])
      $listed = @($sepFrom -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
      $missing = @($required | Where-Object { $listed -notcontains $_ })
      $unknown = @($listed | Where-Object { $required -notcontains $_ })
      $checkedDate = [datetime]::MinValue
      if ($missing.Count -gt 0) { Add-Issue $errors "単発:別シリーズ例外の不備" $errorDetails "[$label] separateSeriesFrom に、同じ $streamer × $game の再生リストが全て列挙されていません(不足: $($missing -join ', '))" }
      if ($unknown.Count -gt 0) { Add-Issue $errors "単発:別シリーズ例外の不備" $errorDetails "[$label] separateSeriesFrom に、同じ $streamer × $game の再生リストではないidがあります: $($unknown -join ', ')" }
      if (-not $sepReason.Trim()) { Add-Issue $errors "単発:別シリーズ例外の不備" $errorDetails "[$label] separateSeriesReason(再生リスト未収録の補完・別シリーズである理由・根拠)がありません" }
      if (-not [datetime]::TryParseExact($sepChecked, "yyyy-MM-dd", [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::None, [ref]$checkedDate)) {
        Add-Issue $errors "単発:別シリーズ例外の不備" $errorDetails "[$label] playlistCheckedAt(再生リストに対象動画が無いと確認した日)が YYYY-MM-DD 形式ではありません"
      } elseif ($checkedDate.Date -gt (Get-Date).Date) {
        Add-Issue $errors "単発:別シリーズ例外の不備" $errorDetails "[$label] playlistCheckedAt が未来の日付です: $sepChecked"
      }
    }
  } elseif ($hasSeparateSeries -and -not ($format -eq "multi" -and $sepReason -and -not $sepFrom -and [int]$multiCount["$streamer`t$game"] -ge 2)) {
    Add-Issue $warnings "単発:不要な別シリーズ例外" $warningDetails "[$label] 同じ $streamer × $game の再生リストが無いため、separateSeries 系の項目は不要です"
  }
}

# 同じ VTuber×ゲームの multi が複数: 表記(シーズン・周回・リメイク・大会など)が違うものと、separateSeriesReason を書いたものは
# 別シリーズとして扱う。それ以外は重複の可能性を知らせるだけ(WARNING。登録・公開は止めない)。同じ動画の重複は上の ERROR
function Get-SeriesMarkers($titles) {
  $rx = '周目|再走|再プレイ|再挑戦|縛り|別ルート|裏ルート|ハードコア|\bRTA\b|Season\s*\d|シーズン\s*\d|リメイク|リマスター|DLC|体験版|NG\+|大会|コラボ|企画|カップ'
  return (@($titles | ForEach-Object { [regex]::Matches(([string]$_).Normalize([Text.NormalizationForm]::FormKC), "(?i)$rx") | ForEach-Object { ($_.Value -replace '\s', '').ToLowerInvariant() } } | Sort-Object -Unique) -join ",")
}
function Get-EpisodeNumbers($titles) {
  foreach ($t in $titles) {
    $m = [regex]::Match(([string]$t).Normalize([Text.NormalizationForm]::FormKC), '(?i)#\s*(\d{1,4})|第\s*(\d{1,4})\s*(?:回|話|章|夜|日)|\bpart\s*\.?\s*(\d{1,4})|\bday\s*\.?\s*(\d{1,4})|\bep\s*\.?\s*(\d{1,4})')
    if ($m.Success) { [int](@(1..5 | ForEach-Object { $m.Groups[$_].Value } | Where-Object { $_ })[0]) }
  }
}
foreach ($pairKey in ($multiByPair.Keys | Sort-Object)) {
  $list = @($multiByPair[$pairKey] | Where-Object { -not $_.confirmed })
  if ($list.Count -lt 2) { continue }
  foreach ($same in @($list | Group-Object { Get-SeriesMarkers $_.titles } | Where-Object { $_.Count -ge 2 })) {
    $numbers = @($same.Group | ForEach-Object { , @(Get-EpisodeNumbers $_.titles | Sort-Object -Unique) })
    $all = @($numbers | ForEach-Object { $_ })
    $why = if ($all.Count -gt @($all | Sort-Object -Unique).Count) { "話数が重なる(同じシリーズの二重登録か再プレイ)" } else { "同じシリーズの分割か別シリーズか判別できない" }
    $first = $same.Group[0]
    Add-Issue $warnings "単発:連続実況の重複の可能性" $warningDetails "$((@($same.Group | ForEach-Object { '[' + $_.label + ']' })) -join ' ') $($first.streamer) × $($first.game): $why。別シリーズなら separateSeriesReason に理由を書いてください"
  }
}

# ---- SERIES_PAGES(data-series.js。ゲームシリーズページの作品定義)の検証 ----
# 作品は GAMES の name を明示的に列挙する方式のため、名前の変更・削除で定義が壊れていないかを確認する
$seriesPath = Join-Path $scriptDir "data-series.js"
$seriesCount = 0
if (Test-Path $seriesPath) {
  $seriesText = Remove-JsComments ([System.IO.File]::ReadAllText($seriesPath, [System.Text.Encoding]::UTF8))
  $seriesOwner = @{}
  foreach ($m in [regex]::Matches($seriesText, '(?s)([A-Za-z0-9_-]+)\s*:\s*\{([^{}]*?games\s*:\s*\[([^\]]*)\][^{}]*)\}')) {
    $seriesCount++
    $sid = $m.Groups[1].Value
    $hub = Field $m.Groups[2].Value "hubGame"
    if ($hub -and -not $gameSet.ContainsKey($hub)) {
      Add-Issue $errors "シリーズ:未登録ゲーム" $errorDetails "[series:$sid] hubGame が GAMES にありません: $hub"
    }
    # 関連作品(relatedGames。別シリーズの作品を「関連作品」として載せる)も本編と同じ検査をする
    $seriesGames = @([regex]::Matches($m.Groups[3].Value, '"((?:\\.|[^"])*)"') | ForEach-Object { $_.Groups[1].Value })
    $rm = [regex]::Match($m.Groups[2].Value, 'relatedGames\s*:\s*\[([^\]]*)\]')
    if ($rm.Success) {
      $seriesGames += @([regex]::Matches($rm.Groups[1].Value, '"((?:\\.|[^"])*)"') | ForEach-Object { $_.Groups[1].Value })
      if (-not (Field $m.Groups[2].Value "relatedLabel")) {
        Add-Issue $errors "シリーズ:関連作品の名前なし" $errorDetails "[series:$sid] relatedGames があるのに relatedLabel(関連シリーズ名)がありません"
      }
    }
    $seen = @{}
    foreach ($g in $seriesGames) {
      if (-not $gameSet.ContainsKey($g)) { Add-Issue $errors "シリーズ:未登録ゲーム" $errorDetails "[series:$sid] GAMES にありません: $g" }
      if ($seen.ContainsKey($g)) { Add-Issue $errors "シリーズ:作品重複" $errorDetails "[series:$sid] 同じ作品が2回あります: $g" }
      $seen[$g] = $true
      if ($seriesOwner.ContainsKey($g) -and $seriesOwner[$g] -ne $sid) { Add-Issue $errors "シリーズ:複数シリーズ所属" $errorDetails "$g が series:$($seriesOwner[$g]) と series:$sid の両方にあります" }
      $seriesOwner[$g] = $sid
    }
  }
}

# ---- GAME_EVENTS / PLAYLIST_EVENTS(data-core.js。VTuberのゲーム企画)の検証 ----
# 企画の再生リストは id で明示的に列挙する方式のため、再生リストの削除・ゲーム変更で定義が壊れていないかを確認する
$playlistEventCount = 0
$coreNoComments = Remove-JsComments $coreText
if ($coreNoComments.Contains("const PLAYLIST_EVENTS = [")) {
  $eventSet = @{}
  if ($coreNoComments.Contains("const GAME_EVENTS = [")) {
    foreach ($o in Get-Objects (Get-ArrayInner "GAME_EVENTS" $coreNoComments)) {
      $eid = Field $o "id"; $ename = Field $o "name"
      if (-not $eid -or -not $ename) { Add-Issue $errors "企画:id・名前なし" $errorDetails "GAME_EVENTS に id または name の無い企画があります: $o"; continue }
      if ($eventSet.ContainsKey($eid)) { Add-Issue $errors "企画:id重複" $errorDetails "GAME_EVENTS の id が重複しています: $eid" }
      $eventSet[$eid] = $true
    }
  }
  $playlistGame = @{}
  foreach ($o in $playlistObjs) { $plId = Field $o "id"; if ($plId) { $playlistGame[$plId] = Field $o "game" } }
  $seenEventPlaylists = @{}
  foreach ($o in Get-Objects (Get-ArrayInner "PLAYLIST_EVENTS" $coreNoComments)) {
    $playlistEventCount++
    $plId = Field $o "playlist"; $eid = Field $o "event"; $eg = Field $o "game"
    if (-not $playlistGame.ContainsKey($plId)) { Add-Issue $errors "企画:未登録の再生リスト" $errorDetails "PLAYLIST_EVENTS の再生リストが PLAYLISTS にありません: $plId"; continue }
    if ($seenEventPlaylists.ContainsKey($plId)) { Add-Issue $errors "企画:再生リスト重複" $errorDetails "PLAYLIST_EVENTS に同じ再生リストが2回あります: $plId" }
    $seenEventPlaylists[$plId] = $true
    if (-not $eventSet.ContainsKey($eid)) { Add-Issue $errors "企画:未登録の企画" $errorDetails "[$plId] GAME_EVENTS にない企画です: $eid" }
    if (-not $gameSet.ContainsKey($eg)) { Add-Issue $errors "企画:未登録ゲーム" $errorDetails "[$plId] 使用ゲームが GAMES にありません: $eg" }
    elseif ($eg -ne $playlistGame[$plId]) { Add-Issue $errors "企画:使用ゲーム不一致" $errorDetails "[$plId] 使用ゲーム $eg が再生リストのゲーム $($playlistGame[$plId]) と違います" }
    if (HasKey $o "year") {
      $y = FieldNumber $o "year"
      if ($null -eq $y -or $y -lt 2000 -or $y -gt 2100 -or $y -ne [math]::Floor($y)) { Add-Issue $errors "企画:開催年が不正" $errorDetails "[$plId] year が4桁の年ではありません" }
    }
  }
}

# ---- 出力 ----
Write-Output "=== データチェック結果 ==="
Write-Output ""
Write-Output "再生リスト: $($playlistObjs.Count)"
Write-Output "ゲーム: $($gameObjs.Count)"
Write-Output "VTuber: $($streamerObjs.Count)"
Write-Output "単発実況: $($standaloneObjs.Count)"
Write-Output "シリーズページ定義: $seriesCount"
Write-Output "企画の再生リスト: $playlistEventCount"
Write-Output ""

Write-Output "警告"
if ($warnings.Count -gt 0) {
  $warnings.GetEnumerator() | Sort-Object Name | ForEach-Object { Write-Output ("  {0}: {1}" -f $_.Key, $_.Value) }
} else {
  Write-Output "  なし"
}
Write-Output ""

Write-Output "エラー"
if ($errors.Count -gt 0) {
  $errors.GetEnumerator() | Sort-Object Name | ForEach-Object { Write-Output ("  {0}: {1}" -f $_.Key, $_.Value) }
} else {
  Write-Output "  なし"
}

if ($Json) {
  $report = [PSCustomObject]@{
    playlistCount  = $playlistObjs.Count
    gameCount      = $gameObjs.Count
    streamerCount  = $streamerObjs.Count
    standaloneCount = $standaloneObjs.Count
    warnings      = $warnings
    errors         = $errors
    warningDetails = $warningDetails
    errorDetails   = $errorDetails
  }
  ($report | ConvertTo-Json -Depth 5) | Set-Content -Path $Json -Encoding UTF8
  Write-Output ""
  Write-Output "詳細をJSONで出力しました: $Json"
}

if ($errors.Count -gt 0) {
  exit 1
} else {
  exit 0
}
