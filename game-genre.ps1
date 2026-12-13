<#
.SYNOPSIS
  ゲーム作品の主ジャンル(data-core.js の GAMES[].genre = 正規情報源)を扱う共通関数(QUALITY-13F-3B)。dot-source して使う。

.DESCRIPTION
  ・照合は正式ゲーム名の完全一致(大文字小文字も区別)だけ。実況側(PLAYLISTS / STANDALONE_PLAYS)の旧 genre は見ない。
  ・有効なジャンルIDは data-core.js の GENRES から読む(固定の一覧は持たない)。
  ・判定の結果(status)は次の5つ。genre を返すのは classified だけ。"other" を自動で入れることはしない。
      classified    … GAMES に有効な genre がある → 実況データにその値を書く
      unclassified  … GAMES にあるが genre が無い・空・null → 実況データの genre はキーごと省略する
      invalid-id    … GENRES に無いID。未分類とは扱わない(GAMES を直してから登録する)
      invalid-type  … 文字列以外の値。同上
      unregistered  … GAMES に無い(先に正式名を確定して GAMES へ登録する)
  ・要確認の記録(管理台帳 13F-2 の形式)は Update-GenreReviewFile で書く。GAMES は書き換えない。
#>
$script:GgCriteriaVersion = "13F-2"
$script:GgScriptDir = $PSScriptRoot

# ---- data-core.js の読み取り(validate-data.ps1 と同じ手法) ----
function Get-GgArrayInner([string]$name, [string]$text) {
  $marker = "const $name = ["
  $start = $text.IndexOf($marker, [StringComparison]::Ordinal)
  if ($start -lt 0) { throw "data-core.js に $name がありません。" }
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
    elseif ($ch -eq ']') { $depth--; if ($depth -eq 0) { return $text.Substring($i, $p - $i) } }
  }
  throw "$name 配列の終端が見つかりません。"
}
function Get-GgObjects([string]$inner) {
  $results = New-Object System.Collections.Generic.List[string]
  $depth = 0; $start = -1; $inString = $false; $escape = $false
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
    elseif ($ch -eq '}') { $depth--; if ($depth -eq 0 -and $start -ge 0) { $results.Add($inner.Substring($start, $i - $start + 1)); $start = -1 } }
  }
  return , $results.ToArray()
}
function Get-GgStringField([string]$obj, [string]$name) {
  $m = [regex]::Match($obj, '(?<![A-Za-z0-9_])' + $name + '\s*:\s*"((?:\\.|[^"])*)"')
  if ($m.Success) { return ($m.Groups[1].Value -replace '\\"', '"' -replace '\\\\', '\') }
  return ""
}

function New-GameGenreTable([string]$CorePath) {
  if (-not (Test-Path -LiteralPath $CorePath)) { throw "data-core.js がありません: $CorePath" }
  $text = [IO.File]::ReadAllText($CorePath, [Text.Encoding]::UTF8)
  $genreIds = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
  foreach ($o in (Get-GgObjects (Get-GgArrayInner "GENRES" $text))) { $v = Get-GgStringField $o "id"; if ($v) { [void]$genreIds.Add($v) } }
  $games = New-Object 'System.Collections.Generic.Dictionary[string,object]' ([System.StringComparer]::Ordinal)
  foreach ($o in (Get-GgObjects (Get-GgArrayInner "GAMES" $text))) {
    $name = Get-GgStringField $o "name"
    if (-not $name) { continue }
    $status = "unclassified"; $genre = $null; $raw = ""
    $gm = [regex]::Match($o, '(?<![A-Za-z0-9_])genre\s*:\s*("(?:\\.|[^"])*"|[^,}\s]+)')
    if ($gm.Success) {
      $raw = $gm.Groups[1].Value
      if ($raw.StartsWith('"')) {
        $v = $raw.Substring(1, $raw.Length - 2)
        if ($v.Trim() -ne "") {
          if ($genreIds.Contains($v)) { $status = "classified"; $genre = $v } else { $status = "invalid-id" }
        }
      } elseif ($raw -cne "null" -and $raw -cne "undefined") { $status = "invalid-type" }
    }
    $games[$name] = [pscustomobject]@{ game = $name; status = $status; genre = $genre; raw = $raw }
  }
  if ($genreIds.Count -eq 0 -or $games.Count -eq 0) { throw "data-core.js の GENRES / GAMES を読めません: $CorePath" }
  return [pscustomobject]@{ GenreIds = $genreIds; Games = $games }
}

function Get-GameGenreInfo($Table, [string]$Game) {
  if ($Game -and $Table.Games.ContainsKey($Game)) { return $Table.Games[$Game] }
  return [pscustomobject]@{ game = $Game; status = "unregistered"; genre = $null; raw = "" }
}
# 実況データへ書く genre。書かない(未分類・不正・未登録)ときは $null。
function Get-GameGenre($Table, [string]$Game) { return (Get-GameGenreInfo $Table $Game).genre }
# 実況データの登録へ進めてよいか(不正・未登録は GAMES を直すまで進めない)
function Test-GameGenreRegistrable($Info) { return (@("classified", "unclassified") -ccontains $Info.status) }
function Get-GameGenreProblem($Info) {
  switch ($Info.status) {
    "invalid-id" { return "GAMES のジャンルIDが不正です($($Info.raw))。GAMES を直してから登録してください: $($Info.game)" }
    "invalid-type" { return "GAMES のジャンルの型が不正です($($Info.raw))。GAMES を直してから登録してください: $($Info.game)" }
    "unregistered" { return "GAMES に未登録のゲームです。正式名を確定して GAMES へ登録してから実況を追加してください: $($Info.game)" }
    default { return "" }
  }
}

# 別名・表記揺れ → 正式名。既存の resolve-game-id.ps1 で一意に決まる場合だけ返す(曖昧・部分一致は $null)
function Resolve-OfficialGameName([string]$Name, [string]$CorePath) {
  $resolver = Join-Path $script:GgScriptDir "resolve-game-id.ps1"
  if (-not $Name -or -not (Test-Path -LiteralPath $resolver)) { return $null }
  $out = Join-Path ([IO.Path]::GetTempPath()) ("vgame-resolve-" + [guid]::NewGuid().ToString("N") + ".json")
  $psArgs = @("-NoProfile"); if ($PSVersionTable.PSVersion.Major -lt 6 -or $IsWindows) { $psArgs += @("-ExecutionPolicy", "Bypass") }
  try {
    & (Get-Process -Id $PID).Path @psArgs -File $resolver -Name $Name -CorePath $CorePath -Json $out | Out-Null
    if (-not (Test-Path -LiteralPath $out)) { return $null }
    $r = [IO.File]::ReadAllText($out, [Text.Encoding]::UTF8).TrimStart([char]0xFEFF) | ConvertFrom-Json
    if ($r.gameId -and -not $r.ambiguous -and (@("exact", "alias-exact", "normalized-exact", "canonical-alias") -ccontains $r.matchType)) { return [string]$r.gameId }
    return $null
  } finally { Remove-Item -LiteralPath $out -Force -ErrorAction SilentlyContinue }
}

# 要確認の記録(13F-2 の台帳と同じ項目)。キーは正式ゲーム名(別名で同じ記録があればまとめる)。
#   ・status が confirmed の記録は変えない。このコードが confirmed を作ることはない(確定は人が行う)
#   ・hold の記録の候補・状態は変えない(新しい提案は history に残す)。人が書いた notes・追加した項目は残す
#   ・候補(suggestedGenre)は candidate であって GAMES の値ではない。候補を差し替えるときは前の候補と根拠を history に残す
#   ・ロックして読み直してから書く(同時実行で失わない)。一時ファイルを確認してから置き換え、直前の版は .bak に残す
#   ・書けないとき・既存ファイルが読めないときは例外にする(黙って捨てない・上書きしない)
function Update-GenreReviewFile([string]$Path, [object[]]$Records, [string]$Today = (Get-Date).ToString("yyyy-MM-dd"), [int]$LockTimeoutMs = 15000) {
  $full = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Path)
  $dir = [IO.Path]::GetDirectoryName($full)
  if ($dir -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  $lock = $null; $watch = [Diagnostics.Stopwatch]::StartNew()
  while (-not $lock) {
    try { $lock = [IO.File]::Open("$full.lock", [IO.FileMode]::OpenOrCreate, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None) }
    catch [IO.IOException] {
      if ($watch.ElapsedMilliseconds -ge $LockTimeoutMs) { throw "要確認の記録が他の処理で使用中のため書けません: $full" }
      Start-Sleep -Milliseconds 100
    }
  }
  try { return (Write-GgReviewFile $full @($Records) $Today) } finally { $lock.Dispose() }
}
function Write-GgReviewFile([string]$full, [object[]]$Records, [string]$Today) {
  $utf8 = New-Object System.Text.UTF8Encoding($false)
  $defaults = [ordered]@{ game = ""; aliases = @(); currentGenre = $null; suggestedGenre = $null; status = "needs-review"; confidence = $null; basis = ""; sources = @(); firstRegistered = $Today; lastChecked = $Today; criteriaVersion = $script:GgCriteriaVersion; notes = ""; history = @() }
  $doc = $null
  $list = New-Object System.Collections.Generic.List[object]
  $byName = New-Object 'System.Collections.Generic.Dictionary[string,object]' ([System.StringComparer]::Ordinal)
  if (Test-Path -LiteralPath $full) {
    $doc = [IO.File]::ReadAllText($full, $utf8).TrimStart([char]0xFEFF) | ConvertFrom-Json
    if ($null -eq $doc -or $null -eq $doc.PSObject.Properties["records"] -or [int]$doc.schemaVersion -ne 1) { throw "要確認の記録の形式が違います(上書きしません): $full" }
    foreach ($r in @($doc.records)) {
      if (-not $r) { continue }
      foreach ($k in $defaults.Keys) { if ($null -eq $r.PSObject.Properties[$k]) { $r | Add-Member -NotePropertyName $k -NotePropertyValue $defaults[$k] } }
      $list.Add($r)
    }
    foreach ($r in $list) { foreach ($a in @($r.aliases)) { if ($a) { $byName[[string]$a] = $r } } }
    foreach ($r in $list) { $byName[[string]$r.game] = $r }
  }
  foreach ($n in @($Records)) {
    if (-not $n -or -not $n.game) { continue }
    $game = [string]$n.game
    $r = $null
    if ($byName.ContainsKey($game)) { $r = $byName[$game] }
    else {
      # 別名の表記で先に記録していた作品は、正式名にまとめる
      foreach ($a in @($n.aliases)) { if ($a -and $byName.ContainsKey([string]$a)) { $r = $byName[[string]$a]; $r.aliases = [string[]]@(@($r.aliases) + @($r.game) | Where-Object { $_ } | Select-Object -Unique); $r.game = $game; break } }
    }
    if ($r -and [string]$r.status -ceq "confirmed") { continue }
    if (-not $r) {
      $r = [pscustomobject]$defaults
      $r.game = $game; $list.Add($r)
    }
    $byName[$game] = $r
    $previousDate = [string]$r.lastChecked
    $r.lastChecked = $Today
    if ($n.currentGenre) { $r.currentGenre = [string]$n.currentGenre }
    $r.aliases = [string[]]@(@($r.aliases) + @($n.aliases) | Where-Object { $_ -and $_ -cne $r.game } | Select-Object -Unique)
    $r.sources = [string[]]@(@($r.sources) + @($n.sources) | Where-Object { $_ } | Select-Object -Unique)
    if ($n.notes -and -not $r.notes) { $r.notes = [string]$n.notes }
    if ($n.suggestedGenre) {
      $newConfidence = $(if ($n.confidence) { [string]$n.confidence } else { "low" })
      if ([string]$r.status -ceq "hold") {
        $r.history = [object[]]@(@($r.history) + [pscustomobject]@{ suggestedGenre = [string]$n.suggestedGenre; basis = [string]$n.basis; confidence = $newConfidence; date = $Today } | Where-Object { $_ })
      } else {
        if ($r.suggestedGenre -and ([string]$r.suggestedGenre -cne [string]$n.suggestedGenre -or [string]$r.basis -cne [string]$n.basis)) {
          $r.history = [object[]]@(@($r.history) + [pscustomobject]@{ suggestedGenre = [string]$r.suggestedGenre; basis = [string]$r.basis; confidence = [string]$r.confidence; date = $previousDate } | Where-Object { $_ })
        }
        $r.suggestedGenre = [string]$n.suggestedGenre; $r.basis = [string]$n.basis; $r.confidence = $newConfidence; $r.status = "provisional"
      }
    }
  }
  if (-not $doc) { $doc = [pscustomobject][ordered]@{ schemaVersion = 1; criteriaVersion = $script:GgCriteriaVersion; records = @() } }
  $doc.records = [object[]]$list.ToArray()
  $tmp = $full + "." + [guid]::NewGuid().ToString("N") + ".tmp"
  try {
    [IO.File]::WriteAllText($tmp, (ConvertTo-Json -InputObject $doc -Depth 8), $utf8)
    $null = [IO.File]::ReadAllText($tmp, $utf8) | ConvertFrom-Json
    if (Test-Path -LiteralPath $full) { [IO.File]::Replace($tmp, $full, "$full.bak") } else { [IO.File]::Move($tmp, $full) }
  } finally { if (Test-Path -LiteralPath $tmp) { Microsoft.PowerShell.Management\Remove-Item -LiteralPath $tmp -Force } }
  return $list.Count
}
# パイプライン内で見つかった「ジャンルが確定していないゲーム」を記録用の形にする
function New-GenreReviewEntry($Info) {
  $note = switch ($Info.status) {
    "unclassified" { "未分類(実況の genre は省略)" }
    default { Get-GameGenreProblem $Info }
  }
  return [pscustomobject]@{ game = $Info.game; currentGenre = $null; suggestedGenre = $null; confidence = $null; basis = ""; aliases = @(); sources = @(); notes = $note }
}
