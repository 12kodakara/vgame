<#
.SYNOPSIS
  候補ゲーム名を data-core.js の GAMES 上の正式ゲーム名(= game ID)へ、
  安全に一意解決できる場合だけ解決するリゾルバ。

.DESCRIPTION
  「実在するゲームのplaylistだと判断できているのに、表記揺れのために
  game IDを確定できず HOLD_GAME_ID になる」問題を減らすための処理単位。

  GAMES / STREAMERS には id フィールドが無く、name が主キー(= game ID)である。
  したがって解決結果の gameId は正式ゲーム名そのものを指す。

  解決は次の優先順位で行い、ここまでを「自動解決可能範囲」とする。

    LEVEL 1 exact           … 正式ゲーム名と完全一致(生文字列)
    LEVEL 2 alias-exact     … 既存 aliases と完全一致(生文字列)
    LEVEL 3 normalized-exact… 正規化後に正式ゲーム名と完全一致
    LEVEL 4 canonical-alias … 正規化後に aliases と完全一致

  正規化は次のみを行う(意味を変えない範囲に限定する)。
    - Unicode正規化(NFKC。全角英数字・全角記号を半角へ)
    - カタカナ→ひらがな(サイト内検索 common.js / match-playlist-candidates.ps1 と同一基準)
    - 大文字小文字の統一
    - 前後空白の除去・連続空白の単一化・空白の完全除去
    - 一般的な区切り記号の除去(・/:/-/~/,/. などの装飾差)

  次は自動確定しない(仕様として禁止)。
    - 部分一致だけでの確定
    - 曖昧一致だけでの確定
    - シリーズ名だけでの確定
    - YouTubeタイトルからの推測による確定
    - Levenshtein距離等のあいまい距離だけでの確定

  同一レベルで複数のゲームが該当した場合は ambiguous として解決しない。
  これは正規化によって別ゲームが同一文字列に潰れる衝突を含む。

.PARAMETER Name
  解決したい候補ゲーム名。指定すると1件だけ解決して結果を表示する。

.PARAMETER Audit
  既存GAMES全体に対して、正規化衝突・alias衝突・canonical alias衝突を監査する。

.PARAMETER SelfTest
  リゾルバの回帰テストを実行する。失敗が1件でもあれば終了コード 1、全件成功なら 0。

.PARAMETER Json
  結果をJSONで書き出す先(任意)。

.EXAMPLE
  .\resolve-game-id.ps1 -Name "ドラゴンクエストV 天空の花嫁"
.EXAMPLE
  .\resolve-game-id.ps1 -Audit
.EXAMPLE
  .\resolve-game-id.ps1 -SelfTest
#>
param(
  [string]$Name,
  [switch]$Audit,
  [switch]$SelfTest,
  [string]$Json,
  [string]$CorePath
)

$ErrorActionPreference = "Stop"
if (-not $CorePath) { $CorePath = Join-Path $PSScriptRoot "data-core.js" }

# ---- パーサ(既存スクリプトと同じ手法) ----
function Get-ArrayInner([string]$name, [string]$text) {
  $marker = "const $name = ["
  $start = $text.IndexOf($marker)
  if ($start -lt 0) { return $null }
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
function FieldArray([string]$obj, [string]$name) {
  $m = [regex]::Match($obj, [regex]::Escape($name) + '\s*:\s*\[([^\]]*)\]')
  if (-not $m.Success) { return @() }
  return @([regex]::Matches($m.Groups[1].Value, '"((?:\\.|[^"])*)"') | ForEach-Object { $_.Groups[1].Value })
}

# ---- 正規化 ----
function ConvertTo-HiraganaText([string]$s) {
  $sb = New-Object System.Text.StringBuilder
  foreach ($ch in $s.ToCharArray()) {
    if ($ch -ge [char]0x30A1 -and $ch -le [char]0x30F6) { [void]$sb.Append([char]([int]$ch - 0x60)) }
    else { [void]$sb.Append($ch) }
  }
  return $sb.ToString()
}

# 区切り・装飾のみの記号。意味を変えないものだけを対象にする
# (英数字・かな・漢字は一切落とさない)。
$script:GameIdSeparators = @(
  ' ', "`t", '　',
  '・', '·', '･',
  '-', '‐', '‑', '‒', '–', '—', '―', 'ー',
  '~', '〜', '～',
  ':', '：', ';', '；',
  ',', '、', '，',
  '.', '。', '．',
  '/', '／', '\', '＼',
  '_', '＿'
)

function Get-GameIdNormalizedText([string]$s) {
  if (-not $s) { return "" }
  # 商標記号(™ ℠)は NFKC で英字 TM / SM に展開されてしまうため先に取り除き、
  # 曲がった引用符(‘ ’)は ASCII の ' に揃える(match-playlist-candidates.ps1 と同じ前処理)。
  $n = ($s -replace '[\u2122\u2120]', '') -replace '[\u2018\u2019]', "'"
  $n = $n.Normalize([System.Text.NormalizationForm]::FormKC)   # 全角英数字・全角記号 -> 半角
  $n = ConvertTo-HiraganaText $n                                # カタカナ -> ひらがな
  $n = $n.ToLowerInvariant().Trim()
  $n = ($n -replace '\s+', ' ')                                 # 連続空白を1つに
  $sb = New-Object System.Text.StringBuilder
  foreach ($ch in $n.ToCharArray()) {
    if ($script:GameIdSeparators -contains ([string]$ch)) { continue }  # 区切り記号は除去
    [void]$sb.Append($ch)
  }
  return $sb.ToString()
}

# 語順入れ替え(アナグラム)正規形。
#   正規化後の文字を序数順に並べ替えた「文字の多重集合」を鍵にする。
#   構成文字が1文字でも違えば一致しないため、部分一致や編集距離のような
#   「近いから通す」判定ではなく、あくまで完全一致の一種である。
#   短い名前は偶然の一致が起きやすいので、下限長に満たないものは鍵を作らない。
$script:GameIdMinPermutationLength = 8
function Get-GameIdPermutationKey([string]$s) {
  $n = Get-GameIdNormalizedText $s
  if (-not $n) { return "" }
  if ($n.Length -lt $script:GameIdMinPermutationLength) { return "" }
  $chars = $n.ToCharArray()
  [array]::Sort($chars)
  return (-join $chars)
}

# 数字・ローマ数字に使われる文字。続編番号/ナンバリングの判別に使う。
$script:GameIdNumeralChars = "0123456789ivxlcdm"
# 2つの正規化文字列の、共通する先頭長 $p と末尾長 $t、および相違部分を返す。
function Get-GameIdDiffRegion([string]$a, [string]$b) {
  $p = 0
  while ($p -lt $a.Length -and $p -lt $b.Length -and $a[$p] -ceq $b[$p]) { $p++ }
  $t = 0
  while (($t -lt ($a.Length - $p)) -and ($t -lt ($b.Length - $p)) -and ($a[$a.Length - 1 - $t] -ceq $b[$b.Length - 1 - $t])) { $t++ }
  return [PSCustomObject]@{
    prefix = $p; suffix = $t
    da = $a.Substring($p, $a.Length - $p - $t)
    db = $b.Substring($p, $b.Length - $p - $t)
  }
}

function Test-GameIdNumeralOnlyDifference([string]$a, [string]$b) {
  # 相違部分が数字・ローマ数字だけで構成されているかを調べる。
  # 例: finalfantasyiv / finalfantasyvi -> 相違部分 "iv" / "vi" は数字のみ -> $true
  #     FF IV と FF VI は語順入れ替えでは区別できないため、一致させてはいけない。
  if ($a -ceq $b) { return $false }
  $d = Get-GameIdDiffRegion $a $b
  if (-not $d.da -and -not $d.db) { return $false }
  foreach ($ch in ($d.da + $d.db).ToCharArray()) {
    if ($script:GameIdNumeralChars.IndexOf([string]$ch, [System.StringComparison]::Ordinal) -lt 0) { return $false }
  }
  return $true
}

# 並べ替えが「局所的」かどうか。
#   語順入れ替えは本来「タイトルの一部が入れ替わった表記ゆれ」を拾うためのもので、
#   文字列全体が総入れ替えになっている一致は、意味の近さではなく偶然である可能性が高い。
#   実例: DELTARUNE と UNDERTALE は構成文字が完全に同じ別作品で、共通の先頭が0文字。
#   そこで「先頭が一定数一致していること」と「入れ替わらなかった部分が一定割合以上
#   残っていること」を要求し、全面スクランブルは採用しない。
$script:GameIdMinPermutationPrefix = 2
$script:GameIdMinPermutationKeepRatio = 0.40
function Test-GameIdLocalRearrangement([string]$a, [string]$b) {
  if ($a.Length -eq 0) { return $false }
  $d = Get-GameIdDiffRegion $a $b
  if ($d.prefix -lt $script:GameIdMinPermutationPrefix) { return $false }
  $keep = ($d.prefix + $d.suffix) / [double]$a.Length
  return ($keep -ge $script:GameIdMinPermutationKeepRatio)
}

# ---- インデックス構築 ----
function Get-GameIdIndex([string]$corePath) {
  $coreText = [System.IO.File]::ReadAllText($corePath, [System.Text.Encoding]::UTF8)
  $gameObjs = Get-Objects (Get-ArrayInner "GAMES" $coreText)

  $games = New-Object System.Collections.Generic.List[object]
  foreach ($o in $gameObjs) {
    $n = Field $o "name"
    if (-not $n) { continue }
    $games.Add([PSCustomObject]@{
      name    = $n
      series  = Field $o "series"
      aliases = @(FieldArray $o "aliases")
    })
  }

  # 各インデックスは「キー -> 該当ゲーム名の集合」。集合サイズが2以上なら衝突。
  # PowerShellの @{} は既定で大文字小文字を区別しないため、LEVEL1/2 の「完全一致」が
  # 意図せず case-insensitive になってしまう。序数比較のDictionaryを使って厳密にする
  # (大文字小文字だけが異なる名前は LEVEL3 の正規化一致で拾う)。
  function New-OrdinalMap {
    return New-Object 'System.Collections.Generic.Dictionary[string,System.Collections.Generic.HashSet[string]]'([StringComparer]::Ordinal)
  }
  $exact = New-OrdinalMap; $aliasExact = New-OrdinalMap; $norm = New-OrdinalMap; $normAlias = New-OrdinalMap
  $permuted = New-OrdinalMap; $permutedSrc = New-OrdinalMap
  function Add-Key($map, [string]$key, [string]$gameName) {
    if (-not $key) { return }
    if (-not $map.ContainsKey($key)) { $map[$key] = New-Object 'System.Collections.Generic.HashSet[string]' }
    [void]$map[$key].Add($gameName)
  }
  foreach ($g in $games) {
    Add-Key $exact      $g.name                              $g.name
    Add-Key $norm       (Get-GameIdNormalizedText $g.name)    $g.name
    # 語順入れ替え鍵は正式名・aliasの両方から作る。permutedSrc にはその鍵を
    # 生み出した正規化文字列を持たせ、後段の続編番号ガードで使う。
    Add-Key $permuted    (Get-GameIdPermutationKey $g.name)    $g.name
    Add-Key $permutedSrc (Get-GameIdPermutationKey $g.name)    (Get-GameIdNormalizedText $g.name)
    foreach ($a in $g.aliases) {
      if (-not $a) { continue }
      Add-Key $aliasExact $a                                 $g.name
      Add-Key $normAlias  (Get-GameIdNormalizedText $a)       $g.name
      Add-Key $permuted    (Get-GameIdPermutationKey $a)       $g.name
      Add-Key $permutedSrc (Get-GameIdPermutationKey $a)       (Get-GameIdNormalizedText $a)
    }
  }
  return [PSCustomObject]@{
    games      = $games.ToArray()
    exact      = $exact
    aliasExact = $aliasExact
    normalized = $norm
    normAlias  = $normAlias
    permuted    = $permuted
    permutedSrc = $permutedSrc
  }
}

# ---- alias所有インデックス (alias ownership index) ----
#   正規化alias -> そのaliasを持つgameの集合。$index.normAlias がそのまま該当する。
#   シリーズ略称のように複数の作品が正当に共有するaliasは存在するため、aliasを
#   消すのではなく「共有aliasだけを根拠に一意確定しない」ために使う。
function Get-GameIdAliasOwners($index, [string]$aliasText) {
  $empty = New-Object 'System.Collections.Generic.HashSet[string]'
  if (-not $index) { return $empty }
  if (-not (@($index.PSObject.Properties.Name) -contains "normAlias")) { return $empty }
  $nz = Get-GameIdNormalizedText $aliasText
  if (-not $nz) { return $empty }
  if (-not $index.normAlias.ContainsKey($nz)) { return $empty }
  return $index.normAlias[$nz]
}

# ---- 解決本体 ----
# 戻り値: gameId / matchedName / matchType / confidence / ambiguous / candidateIds
function Resolve-GameId($candidateGameName, $index) {
  $empty = [PSCustomObject]@{
    candidateGameName = $candidateGameName
    gameId = $null; matchedName = $null; matchType = "not-found"
    confidence = "none"; ambiguous = $false; candidateIds = @()
  }
  if (-not $candidateGameName) { return $empty }
  if (-not $index) { return $empty }

  $levels = @(
    @{ map = $index.exact;      key = $candidateGameName;                                    type = "exact";            conf = "high" },
    @{ map = $index.aliasExact; key = $candidateGameName;                                    type = "alias-exact";      conf = "high"; aliasOwnership = $true },
    @{ map = $index.normalized; key = (Get-GameIdNormalizedText $candidateGameName);         type = "normalized-exact"; conf = "high"; crossAlias = $true },
    @{ map = $index.normAlias;  key = (Get-GameIdNormalizedText $candidateGameName);         type = "canonical-alias";  conf = "medium"; aliasOwnership = $true }
  )

  foreach ($lv in $levels) {
    $key = $lv.key
    if (-not $key) { continue }
    if (-not $lv.map.ContainsKey($key)) { continue }
    $hits = @($lv.map[$key])
    # 正規化後の正式名が、別のgameの正規化aliasとも一致する場合は一意確定しない
    #   (例: 「ドラゴンクエストIII 」は「ドラゴンクエストI・II」の正規化名と、
    #   「ドラゴンクエストIII そして伝説へ…」の alias「ドラゴンクエストIII」の両方に一致する)。
    #   同じgameの正式名とaliasが一致するだけなら集合は1件のままで、従来どおり解決する。
    if ($lv.crossAlias -and $index.normAlias.ContainsKey($key)) {
      $union = New-Object 'System.Collections.Generic.HashSet[string]'([StringComparer]::Ordinal)
      foreach ($h in @($hits) + @($index.normAlias[$key])) { [void]$union.Add($h) }
      $hits = @($union)
    }
    if ($hits.Count -eq 1) {
      # 共有alias(複数gameが所有する略称)だけを根拠に一意確定しない。
      #   生aliasキーの上では単独所有に見えても、表記ゆれを正規化すると同じaliasを
      #   複数のgameが持っている場合がある(例: 半角「FF」と全角「ＦＦ」)。その場合は
      #   alias所有インデックスに従って ambiguous として扱い、manual-reviewへ送る。
      #   正式タイトル一致(LEVEL1/LEVEL3)はこの判定を通らないため、作品固有情報を
      #   含むタイトルの既存判定は妨げない。
      if ($lv.aliasOwnership) {
        $owners = Get-GameIdAliasOwners $index $key
        if ($owners.Count -ge 2) {
          return [PSCustomObject]@{
            candidateGameName = $candidateGameName
            gameId = $null; matchedName = $null; matchType = "ambiguous"
            confidence = "none"; ambiguous = $true; candidateIds = @($owners | Sort-Object)
          }
        }
      }
      return [PSCustomObject]@{
        candidateGameName = $candidateGameName
        gameId = $hits[0]; matchedName = $hits[0]; matchType = $lv.type
        confidence = $lv.conf; ambiguous = $false; candidateIds = @($hits[0])
      }
    }
    # 同一レベルで複数該当 = 一意確定できない。下位レベルへ降りず ambiguous で打ち切る。
    return [PSCustomObject]@{
      candidateGameName = $candidateGameName
      gameId = $null; matchedName = $null; matchType = "ambiguous"
      confidence = "none"; ambiguous = $true; candidateIds = @($hits | Sort-Object)
    }
  }

  # LEVEL 5: 語順入れ替え一致 (permuted-exact)
  #   LEVEL 1-4 がどれも鍵を持たなかった場合だけ到達する最終手段。
  #   構成文字が完全に同じで並び順だけが違うものを拾う
  #   (例:「ゼルダの伝説スカイソードウォード」->「ゼルダの伝説 スカイウォードソード」)。
  #   次の3条件をすべて満たすときだけ確定させる。
  #     (a) 正規化後の長さが下限以上   … Get-GameIdPermutationKey が保証
  #     (b) カタログ全体で該当が1件だけ … 2件以上なら ambiguous で打ち切る
  #     (c) 相違部分が数字・ローマ数字だけではない … 続編番号の取り違え防止
  #     (d) 並べ替えが局所的である … 全面スクランブル(偶然のアナグラム)を排除
  if (@($index.PSObject.Properties.Name) -contains "permuted") {
    $pkey = Get-GameIdPermutationKey $candidateGameName
    if ($pkey -and $index.permuted.ContainsKey($pkey)) {
      $phits = @($index.permuted[$pkey])
      if ($phits.Count -gt 1) {
        return [PSCustomObject]@{
          candidateGameName = $candidateGameName
          gameId = $null; matchedName = $null; matchType = "ambiguous"
          confidence = "none"; ambiguous = $true; candidateIds = @($phits | Sort-Object)
        }
      }
      $qn = Get-GameIdNormalizedText $candidateGameName
      $blocked = $false
      foreach ($src in @($index.permutedSrc[$pkey])) {
        if (Test-GameIdNumeralOnlyDifference $qn $src) { $blocked = $true; break }
        if (-not (Test-GameIdLocalRearrangement $qn $src)) { $blocked = $true; break }
      }
      if (-not $blocked) {
        return [PSCustomObject]@{
          candidateGameName = $candidateGameName
          gameId = $phits[0]; matchedName = $phits[0]; matchType = "permuted-exact"
          confidence = "medium"; ambiguous = $false; candidateIds = @($phits[0])
        }
      }
    }
  }
  return $empty
}

# ============================================================
# 実行モード
# ============================================================
$index = Get-GameIdIndex $CorePath
$result = $null

if ($Audit) {
  Write-Output "=== 既存GAMES 衝突監査 (対象 $($index.games.Count) ゲーム) ==="
  # 注意: 値を返す関数の中で Write-Output すると戻り値に混入するため、
  # 収集(Get-Collisions)と表示(インライン)を分離する。
  function Get-Collisions($map) {
    $col = New-Object System.Collections.Generic.List[object]
    foreach ($k in $map.Keys) {
      if ($map[$k].Count -gt 1) { $col.Add([PSCustomObject]@{ key = $k; games = @($map[$k] | Sort-Object) }) }
    }
    return ,$col.ToArray()
  }
  $sets = @(
    @{ label = "exact collision (正式名の重複)";                map = $index.exact },
    @{ label = "normalized collision (正規化後の衝突)";         map = $index.normalized },
    @{ label = "alias collision (生aliasの重複)";               map = $index.aliasExact },
    @{ label = "canonical alias collision (正規化alias衝突)";   map = $index.normAlias }
  )
  $collected = @()
  foreach ($s in $sets) {
    $col = Get-Collisions $s.map
    $collected += ,$col
    Write-Output ("{0}: {1}件" -f $s.label, $col.Count)
    foreach ($c in (@($col) | Sort-Object { $_.games.Count } -Descending | Select-Object -First 8)) {
      Write-Output ("  `"{0}`" -> {1}件: {2}" -f $c.key, $c.games.Count, ((@($c.games) | Select-Object -First 4) -join ' / '))
    }
    if ($col.Count -gt 8) { Write-Output ("  …他 {0}件" -f ($col.Count - 8)) }
    Write-Output ""
  }
  $c1 = $collected[0]; $c2 = $collected[1]; $c3 = $collected[2]; $c4 = $collected[3]
  $result = [PSCustomObject]@{
    totalGames = $index.games.Count
    exactCollision = $c1.Count; normalizedCollision = $c2.Count
    aliasCollision = $c3.Count; canonicalAliasCollision = $c4.Count
    details = [ordered]@{ exact = $c1; normalized = $c2; alias = $c3; canonicalAlias = $c4 }
  }
}
elseif ($SelfTest) {
  $cases = @(
    @{ n = "1. 正式名完全一致";        input = "ドラゴンクエストV 天空の花嫁"; expectType = "exact";            expectId = "ドラゴンクエストV 天空の花嫁" },
    @{ n = "2. alias完全一致";         input = "マイクラ";                      expectType = "alias-exact";      expectId = "Minecraft" },
    @{ n = "3. 正規化完全一致(空白差)"; input = "ドラゴンクエストV天空の花嫁";   expectType = "normalized-exact"; expectId = "ドラゴンクエストV 天空の花嫁" },
    @{ n = "3b. 正規化(全角英数)";      input = "ドラゴンクエストＶ 天空の花嫁"; expectType = "normalized-exact"; expectId = "ドラゴンクエストV 天空の花嫁" },
    @{ n = "3c. 正規化(大文字小文字)";  input = "minecraft";                     expectType = "normalized-exact"; expectId = "Minecraft" },
    @{ n = "4. canonical alias(表記差)"; input = "サイレントヒル2";              expectType = "canonical-alias";  expectId = "SILENT HILL 2" },
    @{ n = "5. 存在しないゲーム";       input = "存在しないゲームZZZ";           expectType = "not-found";        expectId = $null },
    @{ n = "6. 複数候補衝突(alias)";    input = "ドラクエ";                      expectType = "ambiguous";        expectId = $null },
    @{ n = "6b. 正規化衝突(中黒除去)";  input = "ドラゴンクエストIII";           expectType = "alias-exact";      expectId = "ドラゴンクエストIII そして伝説へ…" },
    @{ n = "6c. 正規化衝突(潰れた形)";  input = "ドラゴンクエストIII ";          expectType = "ambiguous";        expectId = $null },
    @{ n = "7. シリーズ名のみ";         input = "ドラゴンクエストシリーズ";      expectType = "exact";            expectId = "ドラゴンクエストシリーズ" },
    @{ n = "8. 部分一致(自動確定しない)"; input = "ドラクエV";                   expectType = "not-found";        expectId = $null },
    @{ n = "8b. 部分一致(先頭語のみ)";  input = "ゼルダの伝説 TOTK";             expectType = "not-found";        expectId = $null },
    @{ n = "9. 誤ったゲーム名";         input = "ドラゴンクエストV 天空の花婿";  expectType = "not-found";        expectId = $null },
    @{ n = "10a. 第3回HOLD候補1の指定"; input = "ドラゴンクエストX";             expectType = "exact";            expectId = "ドラゴンクエストX" },
    @{ n = "10b. 第3回HOLD候補1の証拠"; input = "ドラゴンクエストV 天空の花嫁";  expectType = "exact";            expectId = "ドラゴンクエストV 天空の花嫁" },
    @{ n = "10c. 第3回HOLD候補1の生タイトル"; input = "〖ドラクエV〗";           expectType = "not-found";        expectId = $null },
    @{ n = "10d. 第3回HOLD候補4の指定"; input = "ときめきメモリアル Girl's Side"; expectType = "exact";           expectId = "ときめきメモリアル Girl's Side" },
    @{ n = "10e. 第3回HOLD候補4(空白差)"; input = "ときめきメモリアルGirl's Side"; expectType = "normalized-exact"; expectId = "ときめきメモリアル Girl's Side" },
    @{ n = "10f. 第3回HOLD候補4の略称"; input = "ときめきメモリアルGS";          expectType = "not-found";        expectId = $null },
    # --- LEVEL5 語順入れ替え一致 ---
    @{ n = "11. 語順入れ替え(今回の候補8)"; input = "ゼルダの伝説スカイソードウォード"; expectType = "permuted-exact"; expectId = "ゼルダの伝説 スカイウォードソード" },
    @{ n = "11b. 語順入れ替え+空白差";   input = "ゼルダの伝説 スカイ ソード ウォード"; expectType = "permuted-exact"; expectId = "ゼルダの伝説 スカイウォードソード" },
    @{ n = "11c. 語順入れ替え+全角カナ差"; input = "ゼルダの伝説スカイソードウォード"; expectType = "permuted-exact"; expectId = "ゼルダの伝説 スカイウォードソード" },
    @{ n = "12. 続編番号ガード(XI vs IX)"; input = "ドラゴンクエストXI";           expectType = "not-found";        expectId = $null },
    @{ n = "12b. 続編番号ガード(FF語順)"; input = "FANTASY FINAL VI";              expectType = "ambiguous";        expectId = $null },
    @{ n = "13. 短い名前は語順入れ替え対象外"; input = "すりとて";                  expectType = "not-found";        expectId = $null },
    @{ n = "14. 語順入れ替えでも一致0件"; input = "存在しないゲーム名ZZZZZZZZ";   expectType = "not-found";        expectId = $null },
    @{ n = "15. 別ゲームの文字を混ぜた偽名"; input = "ゼルダの伝説スカイウォードソードX"; expectType = "not-found";  expectId = $null },
    @{ n = "16. 偶然の完全アナグラム(別作品)"; input = "DELTARUNE";                    expectType = "not-found";        expectId = $null },
    @{ n = "16b. 同上(小文字表記)";      input = "Deltarune";                        expectType = "not-found";        expectId = $null },
    @{ n = "17. 局所的な並べ替え(語順)";  input = "ドラゴンクエストXI 過ぎ去りし時を求めて S"; expectType = "permuted-exact"; expectId = "ドラゴンクエストXI S 過ぎ去りし時を求めて" },
    @{ n = "18. 局所的な並べ替え(かな入替)"; input = "おにぎり屋さんシュミレーター"; expectType = "permuted-exact"; expectId = "おにぎり屋さんシミュレーター" },
    # --- 共有alias(複数gameが所有する略称) ---
    @{ n = "19. 共有alias単独(モンハン)";  input = "モンハン";                        expectType = "ambiguous";        expectId = $null },
    @{ n = "19b. 共有alias単独(MGS)";     input = "MGS";                           expectType = "ambiguous";        expectId = $null },
    @{ n = "19c. 共有alias単独(キムタク)"; input = "キムタク";                       expectType = "ambiguous";        expectId = $null },
    @{ n = "19d. 共有alias(ひらがな表記)"; input = "きむたく";                       expectType = "ambiguous";        expectId = $null },
    @{ n = "20. 単独所有aliasは従来どおり"; input = "MGSΔ";                          expectType = "alias-exact";      expectId = "METAL GEAR SOLID Δ: SNAKE EATER" },
    @{ n = "20b. 単独所有alias(新規game)"; input = "キャラバンハート";               expectType = "alias-exact";      expectId = "ドラゴンクエストモンスターズ キャラバンハート" },
    # --- シリーズ+ナンバリング / 版 / 表記 ---
    @{ n = "21. シリーズ+ナンバリング";    input = "FINAL FANTASY VII";             expectType = "exact";            expectId = "FINAL FANTASY VII" },
    @{ n = "21b. 共有alias+ナンバリング";  input = "ドラクエXI";                     expectType = "not-found";        expectId = $null },
    @{ n = "22. Remake(正式名)";          input = "FINAL FANTASY VII REMAKE";      expectType = "exact";            expectId = "FINAL FANTASY VII REMAKE" },
    @{ n = "22b. Remake(共有alias+版)";   input = "FF7 REMAKE";                    expectType = "not-found";        expectId = $null },
    @{ n = "23. HD版(正式名)";            input = "ゼルダの伝説 スカイウォードソード HD"; expectType = "exact";        expectId = "ゼルダの伝説 スカイウォードソード HD" },
    @{ n = "24. 日本語表記(alias)";        input = "サイレントヒル2";                expectType = "canonical-alias";  expectId = "SILENT HILL 2" },
    @{ n = "25. 英語表記(alias)";          input = "Silent Hill 2";                 expectType = "alias-exact";      expectId = "SILENT HILL 2" },
    @{ n = "26. 新規game 正式名";          input = "METAL GEAR SOLID Δ: SNAKE EATER"; expectType = "exact";          expectId = "METAL GEAR SOLID Δ: SNAKE EATER" },
    @{ n = "27. 新規game 正式名(和名)";    input = "星のカービィ 夢の泉の物語";       expectType = "exact";            expectId = "星のカービィ 夢の泉の物語" },
    # --- 大型DLC/拡張は本編gameのaliasとして解決する(独立game IDは作らない) ---
    @{ n = "28. 拡張名 単独(サンブレイク)";   input = "サンブレイク";                    expectType = "alias-exact";      expectId = "モンスターハンターライズ" },
    @{ n = "28b. 拡張名 単独(ゼロの秘宝)";   input = "ゼロの秘宝";                     expectType = "alias-exact";      expectId = "ポケットモンスター スカーレット・バイオレット" },
    # 複合タイトルは resolver では確定しない(部分一致による自動確定を行わない仕様)。
    # playlist題名からの候補生成は match-playlist-candidates.ps1 側の責務。
    @{ n = "28c. 拡張名を含む複合タイトル";   input = "モンハンサンブレイク";             expectType = "not-found";        expectId = $null },
    @{ n = "28d. 拡張名を含む複合タイトル2";  input = "ポケモンSV 「ゼロの秘宝」";        expectType = "not-found";        expectId = $null },
    # --- 定着した短縮カナ表記(ブレワイ)。単独所有aliasなので一意確定してよい ---
    @{ n = "29. 短縮カナalias 単独(ブレワイ)"; input = "ブレワイ";                       expectType = "alias-exact";      expectId = "ゼルダの伝説 ブレス オブ ザ ワイルド" },
    @{ n = "29b. 同上(ひらがな表記)";        input = "ぶれわい";                       expectType = "canonical-alias";  expectId = "ゼルダの伝説 ブレス オブ ザ ワイルド" },
    @{ n = "29c. 同上(半角カナ表記)";        input = "ﾌﾞﾚﾜｲ";                        expectType = "canonical-alias";  expectId = "ゼルダの伝説 ブレス オブ ザ ワイルド" },
    @{ n = "29d. 短縮aliasを含む複合タイトル"; input = "ゼルダの伝説 ブレワイ";            expectType = "not-found";        expectId = $null },
    @{ n = "29e. 短縮alias+ナンバリング";     input = "ブレワイ2";                      expectType = "not-found";        expectId = $null },
    # --- 英字3文字の略称(BOW)はaliasに登録していないため一致しないこと。
    #     一般語・別作品名(Rainbow / BOWIE / BOWMAN)に埋もれた誤爆も起きないこと ---
    @{ n = "30. 未登録の3文字略称(BOW)";     input = "BOW";                           expectType = "not-found";        expectId = $null },
    @{ n = "30b. 同上(小文字)";              input = "bow";                           expectType = "not-found";        expectId = $null },
    @{ n = "30c. 一般語(Rainbow)";           input = "Rainbow";                       expectType = "not-found";        expectId = $null },
    @{ n = "30d. 人名(BOWIE)";               input = "BOWIE";                         expectType = "not-found";        expectId = $null },
    @{ n = "30e. 一般語(BOWMAN)";            input = "BOWMAN";                        expectType = "not-found";        expectId = $null },
    @{ n = "30f. bowを含む既存gameは自分自身へ"; input = "Rainbow Six Siege";            expectType = "exact";            expectId = "Rainbow Six Siege" },
    # --- 英字略称 APEX。大文字小文字・全角半角は正規化で吸収されるため alias は1件だけ登録する ---
    @{ n = "31. 英字略称alias 単独(APEX)";    input = "APEX";                          expectType = "alias-exact";      expectId = "Apex Legends" },
    @{ n = "31b. 同上(小文字)";               input = "apex";                          expectType = "canonical-alias";  expectId = "Apex Legends" },
    @{ n = "31c. 同上(先頭大文字)";           input = "Apex";                          expectType = "canonical-alias";  expectId = "Apex Legends" },
    @{ n = "31d. 同上(全角)";                 input = "ＡＰＥＸ";                       expectType = "canonical-alias";  expectId = "Apex Legends" },
    @{ n = "31e. 正式名は従来どおり";         input = "Apex Legends";                  expectType = "exact";            expectId = "Apex Legends" },
    @{ n = "31f. 数字が続く場合は一致しない"; input = "APEX2";                         expectType = "not-found";        expectId = $null },
    @{ n = "31g. 英字が続く場合は一致しない"; input = "apexpredator";                  expectType = "not-found";        expectId = $null },
    # --- 定着した略称 プロセカ。表記ゆれは正規化で吸収されるため alias は1件だけ登録する ---
    @{ n = "32. 定着した略称alias 単独(プロセカ)"; input = "プロセカ";                    expectType = "alias-exact";      expectId = "プロジェクトセカイ" },
    @{ n = "32b. 同上(ひらがな)";             input = "ぷろせか";                      expectType = "canonical-alias";  expectId = "プロジェクトセカイ" },
    @{ n = "32c. 同上(半角カナ)";             input = "ﾌﾟﾛｾｶ";                       expectType = "canonical-alias";  expectId = "プロジェクトセカイ" },
    @{ n = "32d. 正式名は従来どおり";         input = "プロジェクトセカイ";            expectType = "exact";            expectId = "プロジェクトセカイ" },
    @{ n = "32e. 数字が続く場合は一致しない"; input = "プロセカ2";                     expectType = "not-found";        expectId = $null },
    # 英語表記は alias 未登録のため既存どおり not-found。今回の追加で挙動が変わらないことを固定する
    @{ n = "32f. 英語表記は既存どおり";       input = "Project Sekai";                 expectType = "not-found";        expectId = $null },
    # --- 作品固有の略称 ポケモンZA。「ZA」「Z-A」単独や他のポケモン作品には効かないこと ---
    @{ n = "33. 作品略称alias 単独(ポケモンZA)"; input = "ポケモンZA";                   expectType = "alias-exact";      expectId = "Pokémon LEGENDS Z-A" },
    @{ n = "33b. 同上(空白入り)";             input = "ポケモン ZA";                   expectType = "canonical-alias";  expectId = "Pokémon LEGENDS Z-A" },
    @{ n = "33c. 複合タイトルは確定しない";   input = "ポケモンZA実況";                expectType = "not-found";        expectId = $null },
    @{ n = "33d. ZA単独は解決しない";         input = "ZA";                            expectType = "not-found";        expectId = $null },
    @{ n = "33e. Z-A単独は解決しない";        input = "Z-A";                           expectType = "not-found";        expectId = $null },
    @{ n = "33f. ポケモンZは解決しない";      input = "ポケモンZ";                     expectType = "not-found";        expectId = $null },
    @{ n = "33g. ポケモンSVはZAへ寄らない";   input = "ポケモンSV";                    expectType = "alias-exact";      expectId = "ポケットモンスター スカーレット・バイオレット" },
    @{ n = "33h. アルセウスは既存どおり";     input = "Pokémon LEGENDS アルセウス";    expectType = "exact";            expectId = "Pokémon LEGENDS アルセウス" },
    @{ n = "33i. Z-A正式名は既存どおり";      input = "Pokémon LEGENDS Z-A";           expectType = "exact";            expectId = "Pokémon LEGENDS Z-A" },
    # --- 作品固有の略称 ポケモンSV。「SV」単独や他のポケモン作品には効かないこと ---
    @{ n = "34. 作品略称alias 単独(ポケモンSV)"; input = "ポケモンSV";                  expectType = "alias-exact";      expectId = "ポケットモンスター スカーレット・バイオレット" },
    @{ n = "34a. 同上(全角)";                 input = "ポケモンＳＶ";                  expectType = "canonical-alias";  expectId = "ポケットモンスター スカーレット・バイオレット" },
    @{ n = "34b. 同上(小文字)";               input = "ポケモンsv";                    expectType = "canonical-alias";  expectId = "ポケットモンスター スカーレット・バイオレット" },
    @{ n = "34c. SV単独は解決しない";         input = "SV";                            expectType = "not-found";        expectId = $null },
    @{ n = "34d. ポケモンSは解決しない";      input = "ポケモンS";                     expectType = "not-found";        expectId = $null },
    @{ n = "34e. ポケモンVは解決しない";      input = "ポケモンV";                     expectType = "not-found";        expectId = $null },
    # 複合タイトルは resolver では確定しない(28c/28d と同じ理由。候補生成は matcher 側の責務)
    @{ n = "34f. 複合タイトルは確定しない";   input = "ポケモンSV実況";                expectType = "not-found";        expectId = $null },
    @{ n = "34g. 複合タイトルは確定しない2";  input = "ポケモンSVニュース";            expectType = "not-found";        expectId = $null },
    @{ n = "34h. SV正式名は既存どおり";       input = "ポケットモンスター スカーレット・バイオレット"; expectType = "exact"; expectId = "ポケットモンスター スカーレット・バイオレット" },
    @{ n = "34i. 剣盾は既存どおり";           input = "ポケットモンスター ソード・シールド"; expectType = "exact";        expectId = "ポケットモンスター ソード・シールド" },
    # --- 作品略称 アルセウス。ポケモン「アルセウス」自体を指す複合語には効かないこと ---
    @{ n = "35. 作品略称alias 単独(アルセウス)"; input = "アルセウス";                   expectType = "alias-exact";      expectId = "Pokémon LEGENDS アルセウス" },
    @{ n = "35a. 正式名は既存どおり";         input = "Pokémon LEGENDS アルセウス";    expectType = "exact";            expectId = "Pokémon LEGENDS アルセウス" },
    # 複合タイトルは resolver では確定しない(28c/28d/34f と同じ仕様)。
    # 「捕獲」「対戦」などポケモン個体を指す用法をここで拾わないことの回帰固定でもある。
    @{ n = "35b. 複合タイトルは確定しない";   input = "アルセウス実況";                expectType = "not-found";        expectId = $null },
    @{ n = "35c. 個体を指す用法は確定しない"; input = "アルセウス捕獲";                expectType = "not-found";        expectId = $null },
    @{ n = "35d. 同上(対戦)";                 input = "アルセウス対戦";                expectType = "not-found";        expectId = $null },
    @{ n = "35e. 数字が続く場合は一致しない"; input = "アルセウス2";                   expectType = "not-found";        expectId = $null },
    @{ n = "35f. 英字表記はalias未登録";      input = "ARCEUS";                        expectType = "not-found";        expectId = $null },
    @{ n = "35g. ZAは既存どおり";             input = "ポケモンZA";                    expectType = "alias-exact";      expectId = "Pokémon LEGENDS Z-A" },
    @{ n = "35h. SVは既存どおり";             input = "ポケモンSV";                    expectType = "alias-exact";      expectId = "ポケットモンスター スカーレット・バイオレット" },
    @{ n = "35i. SV単独は今回も解決しない";   input = "SV";                            expectType = "not-found";        expectId = $null },
    # --- 英語公式名 Genshin Impact。「Genshin」単独や複合語には効かないこと ---
    @{ n = "36. 英語公式名alias(Genshin Impact)"; input = "Genshin Impact";            expectType = "alias-exact";      expectId = "原神" },
    @{ n = "36a. 和名は既存どおり";           input = "原神";                          expectType = "exact";            expectId = "原神" },
    @{ n = "36b. Genshin単独は解決しない";    input = "Genshin";                       expectType = "not-found";        expectId = $null },
    # 実データ(リゼ・ヘルエスタ「【原神/Genshin】星と深淵を目指せ」)に由来する境界ケース
    @{ n = "36c. 原神/Genshin併記は確定しない"; input = "原神/Genshin";                 expectType = "not-found";        expectId = $null },
    @{ n = "36d. 数字が続く場合は一致しない"; input = "Genshin Impact2";               expectType = "not-found";        expectId = $null },
    @{ n = "36e. 複合タイトルは確定しない";   input = "Genshin Impact実況";            expectType = "not-found";        expectId = $null },
    # --- 作品略称 ポケモン剣盾。「剣」「盾」「剣盾」単独や他のポケモン作品には効かないこと ---
    @{ n = "37. 作品略称alias(ポケモン剣盾)"; input = "ポケモン剣盾";                  expectType = "alias-exact";      expectId = "ポケットモンスター ソード・シールド" },
    @{ n = "37a. 正式名は既存どおり";         input = "ポケットモンスター ソード・シールド"; expectType = "exact";        expectId = "ポケットモンスター ソード・シールド" },
    @{ n = "37b. ポケモン剣は解決しない";     input = "ポケモン剣";                    expectType = "not-found";        expectId = $null },
    @{ n = "37c. ポケモン盾は解決しない";     input = "ポケモン盾";                    expectType = "not-found";        expectId = $null },
    @{ n = "37d. 剣盾単独は解決しない";       input = "剣盾";                          expectType = "not-found";        expectId = $null },
    @{ n = "37e. 複合タイトルは確定しない";   input = "ポケモン剣盾実況";              expectType = "not-found";        expectId = $null },
    @{ n = "37f. 数字が続く場合は一致しない"; input = "ポケモン剣盾2";                 expectType = "not-found";        expectId = $null },
    @{ n = "37g. BDSPは既存どおり";           input = "ポケモンBDSP";                  expectType = "not-found";        expectId = $null },
    @{ n = "37h. SVは既存どおり";             input = "ポケモンSV";                    expectType = "alias-exact";      expectId = "ポケットモンスター スカーレット・バイオレット" },
    @{ n = "37i. ZAは既存どおり";             input = "ポケモンZA";                    expectType = "alias-exact";      expectId = "Pokémon LEGENDS Z-A" },
    @{ n = "37j. アルセウスは既存どおり";     input = "アルセウス";                    expectType = "alias-exact";      expectId = "Pokémon LEGENDS アルセウス" },
    # --- 定着した略称 ツイステ。短い前方部分や複合語には効かないこと ---
    @{ n = "38. 略称alias(ツイステ)";         input = "ツイステ";                      expectType = "alias-exact";      expectId = "ディズニー ツイステッドワンダーランド" },
    @{ n = "38a. 正式名は既存どおり";         input = "ディズニー ツイステッドワンダーランド"; expectType = "exact";      expectId = "ディズニー ツイステッドワンダーランド" },
    @{ n = "38b. ツイスは解決しない";         input = "ツイス";                        expectType = "not-found";        expectId = $null },
    @{ n = "38c. 複合タイトルは確定しない";   input = "ツイステ実況";                  expectType = "not-found";        expectId = $null },
    @{ n = "38d. 数字が続く場合は一致しない"; input = "ツイステ2";                     expectType = "not-found";        expectId = $null },
    # --- 英語公式名 LOST JUDGMENT。姉妹作 JUDGE EYES や単語単独には効かないこと ---
    @{ n = "39. 英語公式名alias(LOST JUDGMENT)"; input = "LOST JUDGMENT";             expectType = "alias-exact";      expectId = "LOST JUDGMENT:裁かれざる記憶" },
    @{ n = "39a. 正式名は既存どおり";         input = "LOST JUDGMENT:裁かれざる記憶";  expectType = "exact";            expectId = "LOST JUDGMENT:裁かれざる記憶" },
    @{ n = "39b. 和名aliasは既存どおり";      input = "ロストジャッジメント";          expectType = "alias-exact";      expectId = "LOST JUDGMENT:裁かれざる記憶" },
    @{ n = "39c. JUDGMENT単独は解決しない";   input = "JUDGMENT";                      expectType = "not-found";        expectId = $null },
    @{ n = "39d. LOST単独は解決しない";       input = "LOST";                          expectType = "not-found";        expectId = $null },
    @{ n = "39e. 姉妹作の正式名は既存どおり"; input = "JUDGE EYES:死神の遺言";         expectType = "exact";            expectId = "JUDGE EYES:死神の遺言" },
    # 39f は「LOST JUDGMENT の alias が姉妹作へ漏れないこと」を固定していたケース。
    # JUDGE EYES 自身に alias を持たせたため、期待値を「姉妹作ではなく自分のcanonicalへ解決する」へ更新する。
    @{ n = "39f. JUDGE EYESは姉妹作へ寄らない"; input = "JUDGE EYES";                  expectType = "alias-exact";      expectId = "JUDGE EYES:死神の遺言" },
    @{ n = "39g. 数字が続く場合は一致しない"; input = "LOST JUDGMENT2";                expectType = "not-found";        expectId = $null },
    # --- 英語公式名 JUDGE EYES。単語単独・重複表記・姉妹作には効かないこと ---
    @{ n = "40. 英語公式名alias(JUDGE EYES)"; input = "JUDGE EYES";                    expectType = "alias-exact";      expectId = "JUDGE EYES:死神の遺言" },
    @{ n = "40a. 正式名は既存どおり";         input = "JUDGE EYES:死神の遺言";         expectType = "exact";            expectId = "JUDGE EYES:死神の遺言" },
    @{ n = "40b. 和名aliasは既存どおり";      input = "ジャッジアイズ";                expectType = "alias-exact";      expectId = "JUDGE EYES:死神の遺言" },
    @{ n = "40c. JUDGE単独は解決しない";      input = "JUDGE";                         expectType = "not-found";        expectId = $null },
    @{ n = "40d. EYES単独は解決しない";       input = "EYES";                          expectType = "not-found";        expectId = $null },
    @{ n = "40e. 重複表記は確定しない";       input = "JUDGE EYES / JUDGE EYES";       expectType = "not-found";        expectId = $null },
    @{ n = "40f. 版語つきは確定しない";       input = "JUDGE EYES：死神の遺言 Remastered"; expectType = "not-found";    expectId = $null },
    @{ n = "40g. 数字が続く場合は一致しない"; input = "JUDGE EYES2";                   expectType = "not-found";        expectId = $null },
    @{ n = "40h. 姉妹作は既存どおり";         input = "LOST JUDGMENT";                 expectType = "alias-exact";      expectId = "LOST JUDGMENT:裁かれざる記憶" },
    # --- 版を含む略称 ドラクエ11S。無印版・他ナンバリング・シリーズ略称には効かないこと ---
    @{ n = "41. 版つき略称alias(ドラクエ11S)"; input = "ドラクエ11S";                   expectType = "alias-exact";      expectId = "ドラゴンクエストXI S 過ぎ去りし時を求めて" },
    @{ n = "41a. 正式名は既存どおり";         input = "ドラゴンクエストXI S 過ぎ去りし時を求めて"; expectType = "exact";  expectId = "ドラゴンクエストXI S 過ぎ去りし時を求めて" },
    @{ n = "41b. 無印版は解決しない";         input = "ドラクエ11";                    expectType = "not-found";        expectId = $null },
    @{ n = "41c. 他ナンバリングは解決しない"; input = "ドラクエ3";                     expectType = "not-found";        expectId = $null },
    @{ n = "41d. 数字が続く場合は一致しない"; input = "ドラクエ11S2";                  expectType = "not-found";        expectId = $null },
    @{ n = "41e. 複合タイトルは確定しない";   input = "ドラクエ11S 実況";              expectType = "not-found";        expectId = $null },
    @{ n = "41f. 正式名の一部は解決しない";   input = "ドラゴンクエストXI";            expectType = "not-found";        expectId = $null },
    @{ n = "41g. 同上(S付き)";                input = "ドラゴンクエストXI S";          expectType = "not-found";        expectId = $null },
    # --- 外伝作品の略称 龍が如く7外伝。ナンバリング本編やシリーズ一般には効かないこと ---
    @{ n = "42. 外伝略称alias(龍が如く7外伝)"; input = "龍が如く7外伝";                expectType = "alias-exact";      expectId = "龍が如く7外伝 名を消した男" },
    @{ n = "42a. 全角数字も同じ扱い";         input = "龍が如く７外伝";                expectType = "canonical-alias";  expectId = "龍が如く7外伝 名を消した男" },
    @{ n = "42b. 正式名は既存どおり";         input = "龍が如く7外伝 名を消した男";    expectType = "exact";            expectId = "龍が如く7外伝 名を消した男" },
    @{ n = "42c. 本編7は解決しない";          input = "龍が如く7";                     expectType = "not-found";        expectId = $null },
    @{ n = "42d. 本編7の正式名は既存どおり";  input = "龍が如く7 光と闇の行方";        expectType = "exact";            expectId = "龍が如く7 光と闇の行方" },
    @{ n = "42e. 8は既存どおり";              input = "龍が如く8";                     expectType = "exact";            expectId = "龍が如く8" },
    @{ n = "42f. 8外伝は解決しない";          input = "龍が如く8外伝";                 expectType = "not-found";        expectId = $null },
    @{ n = "42g. 1作目は既存どおり";          input = "龍が如く";                      expectType = "exact";            expectId = "龍が如く" },
    @{ n = "42h. 龍が如く外伝は解決しない";   input = "龍が如く外伝";                  expectType = "not-found";        expectId = $null },
    @{ n = "42i. 数字が続く場合は一致しない"; input = "龍が如く7外伝2";               expectType = "not-found";        expectId = $null },
    # --- ナンバリング略称 ARMORED CORE VI。V / VII / IV など隣接ナンバリングには効かないこと ---
    @{ n = "43. ナンバリング略称alias(ARMORED CORE VI)"; input = "ARMORED CORE VI"; expectType = "alias-exact"; expectId = "ARMORED CORE VI FIRES OF RUBICON" },
    @{ n = "43a. 正式名は既存どおり";         input = "ARMORED CORE VI FIRES OF RUBICON"; expectType = "exact"; expectId = "ARMORED CORE VI FIRES OF RUBICON" },
    @{ n = "43b. Vは解決しない";              input = "ARMORED CORE V";                expectType = "not-found";        expectId = $null },
    @{ n = "43c. VIIは解決しない";            input = "ARMORED CORE VII";              expectType = "not-found";        expectId = $null },
    @{ n = "43d. IVは解決しない";             input = "ARMORED CORE IV";               expectType = "not-found";        expectId = $null },
    @{ n = "43e. IIIは解決しない";            input = "ARMORED CORE III";              expectType = "not-found";        expectId = $null },
    @{ n = "43f. IIは解決しない";             input = "ARMORED CORE II";               expectType = "not-found";        expectId = $null },
    @{ n = "43g. VIIIは解決しない";           input = "ARMORED CORE VIII";             expectType = "not-found";        expectId = $null },
    @{ n = "43h. 4は既存どおり";              input = "ARMORED CORE 4";                expectType = "exact";            expectId = "ARMORED CORE 4" },
    @{ n = "43i. for Answerは既存どおり";     input = "ARMORED CORE for Answer";       expectType = "exact";            expectId = "ARMORED CORE for Answer" },
    @{ n = "43j. シリーズ名だけでは解決しない"; input = "ARMORED CORE";               expectType = "not-found";        expectId = $null },
    # --- 中黒なし表記 ホグワーツレガシー。続編の数字表記や英題・別作品には効かないこと ---
    @{ n = "44. 中黒なし表記alias(ホグワーツレガシー)"; input = "ホグワーツレガシー"; expectType = "alias-exact"; expectId = "ホグワーツ・レガシー" },
    @{ n = "44a. 正式名は既存どおり";         input = "ホグワーツ・レガシー";          expectType = "exact";            expectId = "ホグワーツ・レガシー" },
    @{ n = "44b. 空白区切りは既存どおり";     input = "ホグワーツ レガシー";           expectType = "normalized-exact"; expectId = "ホグワーツ・レガシー" },
    @{ n = "44c. 続編の数字表記は解決しない"; input = "ホグワーツレガシー2";           expectType = "not-found";        expectId = $null },
    @{ n = "44d. 英題は解決しない(既存どおり)"; input = "Hogwarts Legacy";            expectType = "not-found";        expectId = $null },
    @{ n = "44e. ホグワーツだけでは解決しない"; input = "ホグワーツ";                 expectType = "not-found";        expectId = $null },
    # --- ナンバリング略称 龍が如く0。数字違い・他ナンバリング・外伝には効かないこと ---
    @{ n = "45. ナンバリング略称alias(龍が如く0)"; input = "龍が如く0";           expectType = "alias-exact";      expectId = "龍が如く0 誓いの場所" },
    @{ n = "45a. 全角数字も同じ扱い";         input = "龍が如く０";                    expectType = "canonical-alias";  expectId = "龍が如く0 誓いの場所" },
    @{ n = "45b. 正式名は既存どおり";         input = "龍が如く0 誓いの場所";          expectType = "exact";            expectId = "龍が如く0 誓いの場所" },
    @{ n = "45c. 1作目は既存どおり";          input = "龍が如く";                      expectType = "exact";            expectId = "龍が如く" },
    @{ n = "45d. 8は既存どおり";              input = "龍が如く8";                     expectType = "exact";            expectId = "龍が如く8" },
    @{ n = "45e. 7外伝は既存どおり";          input = "龍が如く7外伝";                 expectType = "alias-exact";      expectId = "龍が如く7外伝 名を消した男" },
    @{ n = "45f. 数字が続く場合は一致しない"; input = "龍が如く02";                    expectType = "not-found";        expectId = $null },
    @{ n = "45g. 10は解決しない";             input = "龍が如く10";                    expectType = "not-found";        expectId = $null },
    # --- 「スーパー」省略の略称 マリオメーカー2。数字違い・無印には効かないこと ---
    @{ n = "46. 略称alias(マリオメーカー2)";  input = "マリオメーカー2";              expectType = "alias-exact";      expectId = "スーパーマリオメーカー2" },
    @{ n = "46a. 全角数字も同じ扱い";         input = "マリオメーカー２";              expectType = "canonical-alias";  expectId = "スーパーマリオメーカー2" },
    @{ n = "46b. 正式名は既存どおり";         input = "スーパーマリオメーカー2";       expectType = "exact";            expectId = "スーパーマリオメーカー2" },
    @{ n = "46c. 無印は解決しない";           input = "マリオメーカー";                expectType = "not-found";        expectId = $null },
    @{ n = "46d. 3は解決しない";              input = "マリオメーカー3";               expectType = "not-found";        expectId = $null },
    @{ n = "46e. 数字が続く場合は一致しない"; input = "マリオメーカー20";              expectType = "not-found";        expectId = $null },
    # --- 正式表記寄りの略称 ドラゴンクエスト11S。S なし・他ナンバリング・英字略称には効かないこと ---
    @{ n = "47. 略称alias(ドラゴンクエスト11S)"; input = "ドラゴンクエスト11S";     expectType = "alias-exact";      expectId = "ドラゴンクエストXI S 過ぎ去りし時を求めて" },
    @{ n = "47a. 全角・小文字も同じ扱い";     input = "ドラゴンクエスト１１ｓ";        expectType = "canonical-alias";  expectId = "ドラゴンクエストXI S 過ぎ去りし時を求めて" },
    @{ n = "47b. 既存alias ドラクエ11S は既存どおり"; input = "ドラクエ11S";         expectType = "alias-exact";      expectId = "ドラゴンクエストXI S 過ぎ去りし時を求めて" },
    @{ n = "47c. S なしは解決しない";         input = "ドラゴンクエスト11";            expectType = "not-found";        expectId = $null },
    @{ n = "47d. 12は解決しない";             input = "ドラゴンクエスト12";            expectType = "not-found";        expectId = $null },
    @{ n = "47e. 英字略称は解決しない";       input = "DQ11S";                         expectType = "not-found";        expectId = $null },
    # --- ハイフンなし表記 キャプテン翼 RISE OF NEW CHAMPIONS。2作目・シリーズ名には効かないこと ---
    @{ n = "48. ハイフンなし表記alias";       input = "キャプテン翼 RISE OF NEW CHAMPIONS"; expectType = "alias-exact"; expectId = "キャプテン翼 -RISE OF NEW CHAMPIONS-" },
    @{ n = "48a. 正式名は既存どおり";         input = "キャプテン翼 -RISE OF NEW CHAMPIONS-"; expectType = "exact";     expectId = "キャプテン翼 -RISE OF NEW CHAMPIONS-" },
    @{ n = "48b. 2作目は既存どおり";          input = "キャプテン翼2 WORLD FIGHTERS";  expectType = "exact";            expectId = "キャプテン翼2 WORLD FIGHTERS" },
    @{ n = "48c. キャプテン翼だけでは解決しない"; input = "キャプテン翼";              expectType = "not-found";        expectId = $null },
    # --- コロンなし表記 モンスターハンターワールド。シリーズ他作品・数字違いには効かないこと ---
    @{ n = "49. コロンなし表記alias";         input = "モンスターハンターワールド";    expectType = "alias-exact";      expectId = "モンスターハンター：ワールド" },
    @{ n = "49a. 正式名は既存どおり";         input = "モンスターハンター：ワールド";  expectType = "exact";            expectId = "モンスターハンター：ワールド" },
    @{ n = "49b. ワイルズは既存どおり";       input = "モンスターハンターワイルズ";    expectType = "exact";            expectId = "モンスターハンターワイルズ" },
    @{ n = "49c. シリーズ名だけでは解決しない"; input = "モンスターハンター";          expectType = "not-found";        expectId = $null },
    @{ n = "49d. 数字が続く場合は一致しない"; input = "モンスターハンターワールド2";   expectType = "not-found";        expectId = $null },
    # --- 英題表記 Pokémon Legends: Z-A。é なし表記・アルセウス・短い文字列には効かないこと ---
    @{ n = "50. 英題表記alias";               input = "Pokémon Legends: Z-A";          expectType = "alias-exact";      expectId = "Pokémon LEGENDS Z-A" },
    @{ n = "50a. 正式名は既存どおり";         input = "Pokémon LEGENDS Z-A";           expectType = "exact";            expectId = "Pokémon LEGENDS Z-A" },
    @{ n = "50b. 既存alias ポケモンZA は既存どおり"; input = "ポケモンZA";             expectType = "alias-exact";      expectId = "Pokémon LEGENDS Z-A" },
    @{ n = "50c. é なし表記は解決しない";     input = "Pokemon Legends: Z-A";          expectType = "not-found";        expectId = $null },
    @{ n = "50d. アルセウス英題は解決しない"; input = "Pokémon Legends: Arceus";       expectType = "not-found";        expectId = $null },
    @{ n = "50e. Z-Aだけでは解決しない";      input = "Z-A";                           expectType = "not-found";        expectId = $null },
    # --- 空白・コロンなし表記 バイオハザードRE2。RE3・RE4・無印2・英字表記には効かないこと ---
    @{ n = "51. 空白・コロンなし表記alias";   input = "バイオハザードRE2";             expectType = "alias-exact";      expectId = "バイオハザード RE:2" },
    @{ n = "51a. 正式名は既存どおり";         input = "バイオハザード RE:2";           expectType = "exact";            expectId = "バイオハザード RE:2" },
    @{ n = "51b. RE3はRE2ではなく自作品へ(監査65でalias追加)"; input = "バイオハザードRE3"; expectType = "alias-exact"; expectId = "バイオハザード RE:3" },
    @{ n = "51c. 無印2は解決しない";          input = "バイオハザード2";               expectType = "not-found";        expectId = $null },
    @{ n = "51d. RE2だけでは解決しない";      input = "RE2";                           expectType = "not-found";        expectId = $null },
    @{ n = "51e. 英字表記は解決しない";       input = "BIOHAZARD RE2";                 expectType = "not-found";        expectId = $null },
    # --- 全角コロンなし表記 崩壊スターレイル。崩壊3rd・短い語・英題には効かないこと ---
    @{ n = "52. 全角コロンなし表記alias";     input = "崩壊スターレイル";              expectType = "alias-exact";      expectId = "崩壊：スターレイル" },
    @{ n = "52a. 正式名は既存どおり";         input = "崩壊：スターレイル";            expectType = "exact";            expectId = "崩壊：スターレイル" },
    @{ n = "52b. 崩壊3rdは既存どおり";        input = "崩壊3rd";                       expectType = "exact";            expectId = "崩壊3rd" },
    @{ n = "52c. 崩壊だけでは解決しない";     input = "崩壊";                          expectType = "not-found";        expectId = $null },
    @{ n = "52d. スターレイルだけでは解決しない"; input = "スターレイル";              expectType = "not-found";        expectId = $null },
    @{ n = "52e. 英題は解決しない";           input = "Honkai: Star Rail";             expectType = "not-found";        expectId = $null },
    # --- 空白・コロンなし表記 バイオハザードRE3。RE2・RE4・無印3・短い語・英字表記には効かないこと ---
    @{ n = "53. 空白・コロンなし表記alias";   input = "バイオハザードRE3";             expectType = "alias-exact";      expectId = "バイオハザード RE:3" },
    @{ n = "53a. 正式名は既存どおり";         input = "バイオハザード RE:3";           expectType = "exact";            expectId = "バイオハザード RE:3" },
    @{ n = "53b. RE2は既存aliasどおり";       input = "バイオハザードRE2";             expectType = "alias-exact";      expectId = "バイオハザード RE:2" },
    @{ n = "53c. 無印3は解決しない";          input = "バイオハザード3";               expectType = "not-found";        expectId = $null },
    @{ n = "53d. RE3だけでは解決しない";      input = "RE3";                           expectType = "not-found";        expectId = $null },
    @{ n = "53e. 英字表記は解決しない";       input = "BIOHAZARD RE3";                 expectType = "not-found";        expectId = $null },
    # --- コロンなし表記 NieRAutomata。Replicant・部分語・数字/英字が続く形には効かないこと ---
    @{ n = "54. コロンなし表記alias";        input = "NieRAutomata";                  expectType = "alias-exact";      expectId = "NieR:Automata" },
    @{ n = "54a. 正式名は既存どおり";         input = "NieR:Automata";                 expectType = "exact";            expectId = "NieR:Automata" },
    @{ n = "54b. 空白表記は正規化で同一";     input = "NieR Automata";                 expectType = "normalized-exact"; expectId = "NieR:Automata" },
    @{ n = "54c. 別作品Replicantは自作品へ";  input = "NieR Replicant";                expectType = "exact";            expectId = "NieR Replicant" },
    @{ n = "54d. NieR単独では解決しない";     input = "NieR";                          expectType = "not-found";        expectId = $null },
    @{ n = "54e. Automata単独では解決しない"; input = "Automata";                      expectType = "not-found";        expectId = $null },
    @{ n = "54f. 数字が続く場合は解決しない"; input = "NieRAutomata2";                 expectType = "not-found";        expectId = $null },
    @{ n = "54g. アニメ表記は解決しない";     input = "NieRAutomataVer1.1a";           expectType = "not-found";        expectId = $null },
    @{ n = "54h. カナ表記は解決しない";       input = "ニーアオートマタ";              expectType = "not-found";        expectId = $null },
    # --- 「ら」抜き表記 ほの暮しの庭。部分語・数字が続く形・かな表記には効かないこと ---
    @{ n = "55. ら抜き表記alias";            input = "ほの暮しの庭";                  expectType = "alias-exact";      expectId = "ほの暮らしの庭" },
    @{ n = "55a. 正式名は既存どおり";         input = "ほの暮らしの庭";                expectType = "exact";            expectId = "ほの暮らしの庭" },
    @{ n = "55b. 部分語では解決しない";       input = "暮しの庭";                      expectType = "not-found";        expectId = $null },
    @{ n = "55c. 前半だけでは解決しない";     input = "ほの暮し";                      expectType = "not-found";        expectId = $null },
    @{ n = "55d. 数字が続く場合は解決しない"; input = "ほの暮しの庭2";                 expectType = "not-found";        expectId = $null },
    @{ n = "55e. かな表記は解決しない";       input = "ほのくらしのにわ";              expectType = "not-found";        expectId = $null },
    @{ n = "55f. 別語は解決しない";           input = "ほのぼの暮しの庭";              expectType = "not-found";        expectId = $null },
    # --- コロンなし表記 ARK survival evolved。Ascended・部分語・数字が続く形には効かないこと ---
    @{ n = "56. コロンなし表記alias";        input = "ARK survival evolved";          expectType = "alias-exact";      expectId = "ARK: Survival Evolved" },
    @{ n = "56a. 正式名は既存どおり";         input = "ARK: Survival Evolved";         expectType = "exact";            expectId = "ARK: Survival Evolved" },
    @{ n = "56b. 大小文字ゆれは正規化で同一"; input = "Ark Survival Evolved";          expectType = "normalized-exact"; expectId = "ARK: Survival Evolved" },
    @{ n = "56c. 別作品Ascendedは自作品へ";   input = "ARK: Survival Ascended";        expectType = "exact";            expectId = "ARK: Survival Ascended" },
    @{ n = "56d. シリーズ登録は自登録へ";     input = "ARKシリーズ";                   expectType = "exact";            expectId = "ARKシリーズ" },
    @{ n = "56e. ARK単独では解決しない";      input = "ARK";                           expectType = "not-found";        expectId = $null },
    @{ n = "56f. 部分語では解決しない";       input = "survival evolved";              expectType = "not-found";        expectId = $null },
    @{ n = "56g. 数字が続く場合は解決しない"; input = "ARK survival evolved2";         expectType = "not-found";        expectId = $null },
    # --- 中黒なし表記 クロノトリガー。合本・別作品・数字が続く形には効かないこと ---
    @{ n = "57. 中黒なし表記alias";          input = "クロノトリガー";                expectType = "alias-exact";      expectId = "クロノ・トリガー" },
    @{ n = "57a. 正式名は既存どおり";         input = "クロノ・トリガー";              expectType = "exact";            expectId = "クロノ・トリガー" },
    @{ n = "57b. 合本は合本の登録へ";         input = "クロノ・トリガー＆クロノ・クロス"; expectType = "exact";          expectId = "クロノ・トリガー＆クロノ・クロス" },
    @{ n = "57c. 数字が続く場合は解決しない"; input = "クロノトリガー2";               expectType = "not-found";        expectId = $null },
    @{ n = "57d. 別作品クロノアは解決しない"; input = "クロノア";                      expectType = "not-found";        expectId = $null },
    @{ n = "57e. 英題は解決しない";           input = "CHRONO TRIGGER";                expectType = "not-found";        expectId = $null },
    # --- 末尾ピリオドなし表記 R.E.P.O。短縮形・数字が続く形には効かないこと ---
    @{ n = "58. ピリオドなし表記alias";      input = "R.E.P.O";                       expectType = "alias-exact";      expectId = "R.E.P.O." },
    @{ n = "58a. 正式名は既存どおり";         input = "R.E.P.O.";                      expectType = "exact";            expectId = "R.E.P.O." },
    @{ n = "58b. 小文字表記も同じゲームへ";    input = "r.e.p.o";                       expectType = "normalized-exact"; expectId = "R.E.P.O." },
    # REPO は alias 追加前から、記号を落とす正規化で同じゲームへ解決している(実装どおり)
    @{ n = "58c. REPOは正規化で同じゲームへ";  input = "REPO";                          expectType = "normalized-exact"; expectId = "R.E.P.O." },
    @{ n = "58d. 途中までは解決しない";       input = "R.E.P";                         expectType = "not-found";        expectId = $null },
    @{ n = "58e. 数字が続く場合は解決しない"; input = "R.E.P.O2";                      expectType = "not-found";        expectId = $null },
    # --- 長音・空白なし表記 ウマ娘プリティダービー。部分語・数字が続く形には効かないこと ---
    @{ n = "59. 長音なし表記alias";          input = "ウマ娘プリティダービー";        expectType = "alias-exact";      expectId = "ウマ娘 プリティーダービー" },
    @{ n = "59a. 正式名は既存どおり";         input = "ウマ娘 プリティーダービー";     expectType = "exact";            expectId = "ウマ娘 プリティーダービー" },
    @{ n = "59b. 空白ゆれは正規化で同一";     input = "ウマ娘プリティーダービー";      expectType = "normalized-exact"; expectId = "ウマ娘 プリティーダービー" },
    @{ n = "59c. ウマ娘単独では解決しない";   input = "ウマ娘";                        expectType = "not-found";        expectId = $null },
    @{ n = "59d. 部分語では解決しない";       input = "プリティダービー";              expectType = "not-found";        expectId = $null },
    @{ n = "59e. 数字が続く場合は解決しない"; input = "ウマ娘プリティダービー2";       expectType = "not-found";        expectId = $null },
    @{ n = "59f. 英題は解決しない";           input = "Umamusume Pretty Derby";        expectType = "not-found";        expectId = $null },
    # --- カタカナ表記 タルコフ。部分語・数字が続く形・英語部分語には効かないこと ---
    @{ n = "60. カタカナ表記alias";          input = "タルコフ";                      expectType = "alias-exact";      expectId = "Escape from Tarkov" },
    @{ n = "60a. 正式名は既存どおり";         input = "Escape from Tarkov";            expectType = "exact";            expectId = "Escape from Tarkov" },
    @{ n = "60b. 小文字表記も同じゲームへ";    input = "escape from tarkov";            expectType = "normalized-exact"; expectId = "Escape from Tarkov" },
    @{ n = "60c. ひらがな表記は正規化で同一";  input = "たるこふ";                      expectType = "canonical-alias";  expectId = "Escape from Tarkov" },
    @{ n = "60d. 部分語では解決しない";       input = "タルコ";                        expectType = "not-found";        expectId = $null },
    @{ n = "60e. 数字が続く場合は解決しない"; input = "タルコフ2";                     expectType = "not-found";        expectId = $null },
    @{ n = "60f. 英語部分語では解決しない";   input = "Tarkov";                        expectType = "not-found";        expectId = $null },
    @{ n = "60g. 未登録の派生は解決しない";   input = "Escape from Tarkov Arena";      expectType = "not-found";        expectId = $null },
    # --- コロンなし表記 Detroit Become Human。部分語・数字が続く形・別表記には効かないこと ---
    @{ n = "61. コロンなし表記alias";        input = "Detroit Become Human";          expectType = "alias-exact";      expectId = "Detroit: Become Human" },
    @{ n = "61a. 正式名は既存どおり";         input = "Detroit: Become Human";         expectType = "exact";            expectId = "Detroit: Become Human" },
    @{ n = "61b. 小文字表記も同じゲームへ";    input = "detroit become human";          expectType = "normalized-exact"; expectId = "Detroit: Become Human" },
    @{ n = "61c. 空白なし表記も同じゲームへ";  input = "DetroitBecomeHuman";            expectType = "normalized-exact"; expectId = "Detroit: Become Human" },
    @{ n = "61d. 部分語では解決しない";       input = "Detroit";                       expectType = "not-found";        expectId = $null },
    @{ n = "61e. 後半部分語では解決しない";   input = "Become Human";                  expectType = "not-found";        expectId = $null },
    @{ n = "61f. 数字が続く場合は解決しない"; input = "Detroit Become Human2";         expectType = "not-found";        expectId = $null },
    @{ n = "61g. カタカナ表記は解決しない";   input = "デトロイト";                    expectType = "not-found";        expectId = $null },
    @{ n = "61h. 未登録の派生は解決しない";   input = "Detroit Become Human Remastered"; expectType = "not-found";      expectId = $null },
    # --- 略称表記 マリオカート8DX。シリーズ他作品・部分語・数字/英字が続く形には効かないこと ---
    @{ n = "62. 略称表記alias";              input = "マリオカート8DX";                expectType = "alias-exact";      expectId = "マリオカート8 デラックス" },
    @{ n = "62a. 正式名は既存どおり";         input = "マリオカート8 デラックス";      expectType = "exact";            expectId = "マリオカート8 デラックス" },
    @{ n = "62b. 全角数字・全角DXも同一";     input = "マリオカート８ＤＸ";            expectType = "canonical-alias";  expectId = "マリオカート8 デラックス" },
    @{ n = "62c. 小文字dxも同一";             input = "マリオカート8dx";               expectType = "canonical-alias";  expectId = "マリオカート8 デラックス" },
    @{ n = "62d. 部分語(8まで)では解決しない"; input = "マリオカート8";                 expectType = "not-found";        expectId = $null },
    @{ n = "62e. 基本作は従来どおり";         input = "マリオカート";                  expectType = "exact";            expectId = "マリオカート" },
    @{ n = "62f. 別作品ワールドは従来どおり"; input = "マリオカートワールド";          expectType = "exact";            expectId = "マリオカートワールド" },
    @{ n = "62g. 別作品64は従来どおり";       input = "マリオカート64";                expectType = "exact";            expectId = "マリオカート64" },
    @{ n = "62h. 数字が続く場合は解決しない"; input = "マリオカート8DX2";              expectType = "not-found";        expectId = $null },
    @{ n = "62i. 英字が続く場合は解決しない"; input = "マリオカート8DXX";              expectType = "not-found";        expectId = $null },
    @{ n = "62j. 略称マリカは解決しない";     input = "マリカ";                        expectType = "not-found";        expectId = $null },
    # --- 新規登録ゲーム VRChat。部分語・数字/英字が続く形・カナ読みには効かないこと ---
    @{ n = "63. 新規ゲーム正式名";            input = "VRChat";                        expectType = "exact";            expectId = "VRChat" },
    @{ n = "63a. 小文字表記も同じゲームへ";    input = "vrchat";                        expectType = "normalized-exact"; expectId = "VRChat" },
    @{ n = "63b. 大文字表記も同じゲームへ";    input = "VRCHAT";                        expectType = "normalized-exact"; expectId = "VRChat" },
    @{ n = "63c. 全角英字も同じゲームへ";      input = "ＶＲＣｈａｔ";                  expectType = "normalized-exact"; expectId = "VRChat" },
    @{ n = "63d. 中間空白も同じゲームへ";      input = "VR Chat";                       expectType = "normalized-exact"; expectId = "VRChat" },
    @{ n = "63e. 数字が続く場合は解決しない"; input = "VRChat2";                       expectType = "not-found";        expectId = $null },
    @{ n = "63f. 英字が続く場合は解決しない"; input = "VRChatX";                       expectType = "not-found";        expectId = $null },
    @{ n = "63g. 部分語(VRC)では解決しない";  input = "VRC";                           expectType = "not-found";        expectId = $null },
    @{ n = "63h. 部分語(Chat)では解決しない"; input = "Chat";                          expectType = "not-found";        expectId = $null },
    @{ n = "63i. カナ読みでは解決しない";     input = "ブイアールチャット";            expectType = "not-found";        expectId = $null },
    # --- 新規登録ゲーム Hades。続編 Hades II を奪わず、部分語にも効かないこと ---
    @{ n = "64. 新規ゲーム Hades";           input = "Hades";                         expectType = "exact";            expectId = "Hades" },
    @{ n = "64a. 小文字表記も同じゲームへ";    input = "hades";                         expectType = "normalized-exact"; expectId = "Hades" },
    @{ n = "64b. 続編は奪われない";           input = "Hades II";                      expectType = "exact";            expectId = "Hades II" },
    @{ n = "64c. 続編(空白なし)も従来どおり"; input = "HadesII";                       expectType = "normalized-exact"; expectId = "Hades II" },
    @{ n = "64d. 数字が続く場合は解決しない"; input = "Hades2";                        expectType = "not-found";        expectId = $null },
    @{ n = "64e. 英字が続く場合は解決しない"; input = "HadesX";                        expectType = "not-found";        expectId = $null },
    @{ n = "64f. 部分語では解決しない";       input = "Hade";                          expectType = "not-found";        expectId = $null },
    @{ n = "64g. カナ読みでは解決しない";     input = "ハデス";                        expectType = "not-found";        expectId = $null },
    # --- 新規登録ゲーム Slay the Spire。続編 Slay the Spire 2 を奪わないこと ---
    @{ n = "65. 新規ゲーム Slay the Spire";  input = "Slay the Spire";                expectType = "exact";            expectId = "Slay the Spire" },
    @{ n = "65a. 小文字表記も同じゲームへ";    input = "slay the spire";                expectType = "normalized-exact"; expectId = "Slay the Spire" },
    @{ n = "65b. 空白なしも同じゲームへ";     input = "SlaytheSpire";                  expectType = "normalized-exact"; expectId = "Slay the Spire" },
    @{ n = "65c. 続編は奪われない";           input = "Slay the Spire 2";              expectType = "exact";            expectId = "Slay the Spire 2" },
    @{ n = "65d. 数字が続く場合は解決しない"; input = "Slay the Spire3";               expectType = "not-found";        expectId = $null },
    @{ n = "65e. 部分語では解決しない";       input = "Slay";                          expectType = "not-found";        expectId = $null },
    @{ n = "65f. 後半部分語でも解決しない";   input = "the Spire";                     expectType = "not-found";        expectId = $null },
    @{ n = "65g. カナ読みでは解決しない";     input = "スレイザスパイア";              expectType = "not-found";        expectId = $null },
    # --- 新規登録ゲーム 利用規約に同意したい。部分語・近い別文には効かないこと ---
    @{ n = "66. 新規ゲーム 利用規約に同意したい"; input = "利用規約に同意したい";      expectType = "exact";            expectId = "利用規約に同意したい" },
    @{ n = "66a. 全角空白入りも同じゲームへ"; input = "利用規約に　同意したい";        expectType = "normalized-exact"; expectId = "利用規約に同意したい" },
    @{ n = "66b. 部分語(利用規約)では解決しない"; input = "利用規約";                  expectType = "not-found";        expectId = $null },
    @{ n = "66c. 部分語(同意したい)では解決しない"; input = "同意したい";              expectType = "not-found";        expectId = $null },
    @{ n = "66d. 近い別文では解決しない";     input = "利用規約に同意する";            expectType = "not-found";        expectId = $null },
    @{ n = "66e. 数字が続く場合は解決しない"; input = "利用規約に同意したい2";         expectType = "not-found";        expectId = $null },
    # --- 略称 エアライダー。別作品エアライド・部分語・数字が続く形には効かないこと ---
    @{ n = "67. 略称alias エアライダー";      input = "エアライダー";                  expectType = "alias-exact";      expectId = "カービィのエアライダー" },
    @{ n = "67a. 正式名は既存どおり";         input = "カービィのエアライダー";        expectType = "exact";            expectId = "カービィのエアライダー" },
    @{ n = "67b. ひらがな表記は正規化で同一";  input = "えあらいだー";                  expectType = "canonical-alias";  expectId = "カービィのエアライダー" },
    @{ n = "67c. 数字が続く場合は解決しない"; input = "エアライダー2";                 expectType = "not-found";        expectId = $null },
    @{ n = "67d. 部分語では解決しない";       input = "エアライ";                      expectType = "not-found";        expectId = $null },
    @{ n = "67e. 別作品エアライドは解決しない"; input = "エアライド";                  expectType = "not-found";        expectId = $null },
    # --- 略称 アソビ大全。番号付き・部分語には効かないこと ---
    @{ n = "68. 略称alias アソビ大全";        input = "アソビ大全";                    expectType = "alias-exact";      expectId = "世界のアソビ大全51" },
    @{ n = "68a. 正式名は既存どおり";         input = "世界のアソビ大全51";            expectType = "exact";            expectId = "世界のアソビ大全51" },
    @{ n = "68b. 数字が続く場合は解決しない"; input = "アソビ大全51";                  expectType = "not-found";        expectId = $null },
    @{ n = "68c. 全角数字でも解決しない";     input = "アソビ大全５１";                expectType = "not-found";        expectId = $null },
    @{ n = "68d. 部分語では解決しない";       input = "アソビ";                        expectType = "not-found";        expectId = $null },
    # --- カタカナ表記 アンダーテール。別作品DELTARUNEには効かないこと ---
    @{ n = "69. カタカナ表記alias";          input = "アンダーテール";                expectType = "alias-exact";      expectId = "UNDERTALE" },
    @{ n = "69a. 正式名は既存どおり";         input = "UNDERTALE";                     expectType = "exact";            expectId = "UNDERTALE" },
    @{ n = "69b. 小文字表記も同じゲームへ";    input = "undertale";                     expectType = "normalized-exact"; expectId = "UNDERTALE" },
    @{ n = "69c. ひらがな表記も同じゲームへ";  input = "あんだーてーる";                expectType = "canonical-alias";  expectId = "UNDERTALE" },
    @{ n = "69d. 数字が続く場合は解決しない"; input = "アンダーテール2";               expectType = "not-found";        expectId = $null },
    @{ n = "69e. 部分語では解決しない";       input = "アンダー";                      expectType = "not-found";        expectId = $null },
    @{ n = "69f. 別作品デルタルーンは解決しない"; input = "デルタルーン";              expectType = "not-found";        expectId = $null },
    # --- 句点なし表記 空気読み。合本「空気読み1+2+3」や続編番号には効かないこと ---
    @{ n = "70. 句点なし表記alias";          input = "空気読み";                      expectType = "alias-exact";      expectId = "空気読み。" },
    @{ n = "70a. 正式名は既存どおり";         input = "空気読み。";                    expectType = "exact";            expectId = "空気読み。" },
    # 「空気読み2」は別作品「空気読み。2」の別名として登録された(2026-11-21)。実データでは alias-exact が正しい。
    # 「数字が続く名前を、数字のない作品へ解決しない」という元の目的は、固定データ(下の「固定データの数字ガード」)で検証する。
    @{ n = "70b. 実データ: 空気読み2 は別作品「空気読み。2」の別名で解決する"; input = "空気読み2"; expectType = "alias-exact"; expectId = "空気読み。2" },
    @{ n = "70c. 全角数字でも解決しない";     input = "空気読み１";                    expectType = "not-found";        expectId = $null },
    @{ n = "70d. 部分語では解決しない";       input = "空気";                          expectType = "not-found";        expectId = $null },
    # --- 略称 ヨッシーアイランド。ヨッシー系の別作品には効かないこと ---
    @{ n = "71. 略称alias ヨッシーアイランド"; input = "ヨッシーアイランド";           expectType = "alias-exact";      expectId = "スーパーマリオ ヨッシーアイランド" },
    @{ n = "71a. 正式名は既存どおり";         input = "スーパーマリオ ヨッシーアイランド"; expectType = "exact";          expectId = "スーパーマリオ ヨッシーアイランド" },
    @{ n = "71b. ひらがな表記は正規化で同一";  input = "よっしーあいらんど";            expectType = "canonical-alias";  expectId = "スーパーマリオ ヨッシーアイランド" },
    @{ n = "71c. 数字が続く場合は解決しない"; input = "ヨッシーアイランド2";           expectType = "not-found";        expectId = $null },
    @{ n = "71d. 部分語では解決しない";       input = "ヨッシー";                      expectType = "not-found";        expectId = $null },
    @{ n = "71e. 別作品クラフトワールドは従来どおり"; input = "ヨッシークラフトワールド"; expectType = "exact";          expectId = "ヨッシークラフトワールド" },
    # --- 略称 ガンエボ。ガンダム系の別作品には効かないこと ---
    @{ n = "72. 略称alias ガンエボ";         input = "ガンエボ";                      expectType = "alias-exact";      expectId = "GUNDAM EVOLUTION" },
    @{ n = "72a. 正式名は既存どおり";         input = "GUNDAM EVOLUTION";              expectType = "exact";            expectId = "GUNDAM EVOLUTION" },
    @{ n = "72b. 数字が続く場合は解決しない"; input = "ガンエボ2";                     expectType = "not-found";        expectId = $null },
    @{ n = "72c. 別作品バトオペ2は従来どおり"; input = "機動戦士ガンダム バトルオペレーション2"; expectType = "exact";      expectId = "機動戦士ガンダム バトルオペレーション2" },
    # --- 略称 学マス。アイドルマスター系の別作品には効かないこと ---
    @{ n = "73. 略称alias 学マス";           input = "学マス";                        expectType = "alias-exact";      expectId = "学園アイドルマスター" },
    @{ n = "73a. 正式名は既存どおり";         input = "学園アイドルマスター";          expectType = "exact";            expectId = "学園アイドルマスター" },
    @{ n = "73b. 数字が続く場合は解決しない"; input = "学マス2";                       expectType = "not-found";        expectId = $null },
    @{ n = "73c. 別作品シャニマスは従来どおり"; input = "アイドルマスター シャイニーカラーズ"; expectType = "exact";       expectId = "アイドルマスター シャイニーカラーズ" },
    # --- 前方表記 メタルギアソリッド3。MGS2 / 基本作 / Δ版には効かないこと ---
    @{ n = "74. 前方表記alias MGS3";         input = "メタルギアソリッド3";           expectType = "alias-exact";      expectId = "メタルギアソリッド3 スネークイーター" },
    @{ n = "74a. 正式名は既存どおり";         input = "メタルギアソリッド3 スネークイーター"; expectType = "exact";        expectId = "メタルギアソリッド3 スネークイーター" },
    @{ n = "74b. 別作品MGS2は従来どおり";     input = "メタルギアソリッド2";           expectType = "alias-exact";      expectId = "メタルギアソリッド2 サンズ・オブ・リバティ" },
    @{ n = "74c. 別作品(基本作)は従来どおり"; input = "メタルギアソリッド";            expectType = "exact";            expectId = "メタルギアソリッド" },
    @{ n = "74d. 別作品Δ版は従来どおり";      input = "METAL GEAR SOLID Δ: SNAKE EATER"; expectType = "exact";          expectId = "METAL GEAR SOLID Δ: SNAKE EATER" },
    @{ n = "74e. 数字が続く場合は解決しない"; input = "メタルギアソリッド32";          expectType = "not-found";        expectId = $null },
    # --- カタカナ表記 ディアブロIV。Diablo II には効かないこと ---
    @{ n = "75. カタカナ表記alias";          input = "ディアブロIV";                  expectType = "alias-exact";      expectId = "Diablo IV" },
    @{ n = "75a. 正式名は既存どおり";         input = "Diablo IV";                     expectType = "exact";            expectId = "Diablo IV" },
    @{ n = "75b. 別作品Diablo IIは従来どおり"; input = "Diablo II: Resurrected";       expectType = "exact";            expectId = "Diablo II: Resurrected" },
    @{ n = "75c. 算用数字表記は解決しない";   input = "ディアブロ4";                   expectType = "not-found";        expectId = $null },
    @{ n = "75d. 部分語では解決しない";       input = "ディアブロ";                    expectType = "not-found";        expectId = $null },
    # --- REJECT維持: マリパは「マリパジャンボリー」(別作品)に誤爆するため alias 化しない ---
    @{ n = "76. マリパは解決しない(REJECT維持)"; input = "マリパ";                     expectType = "not-found";        expectId = $null },
    # --- 改善⑤: 登録not-foundを直接減らす安全な表記ゆれ・略称alias 30件(各aliasは単一ゲームにのみ収束) ---
    @{ n = "77. 和名表記alias ポケモンレジェンズZ-A"; input = "ポケモンレジェンズZ-A";       expectType = "alias-exact";      expectId = "Pokémon LEGENDS Z-A" },
    @{ n = "77a. 空白入りでも同じゲームへ";   input = "ポケモン レジェンズ Z-A";       expectType = "canonical-alias";  expectId = "Pokémon LEGENDS Z-A" },
    @{ n = "77b. 全角英字・全角ハイフン";     input = "ポケモンレジェンズＺ－Ａ";        expectType = "canonical-alias";  expectId = "Pokémon LEGENDS Z-A" },
    @{ n = "77c. ハイフン入り略称alias";      input = "ポケモンZ-A";                   expectType = "alias-exact";      expectId = "Pokémon LEGENDS Z-A" },
    @{ n = "77d. 既存alias ポケモンZA は従来どおり"; input = "ポケモンZA";              expectType = "alias-exact";      expectId = "Pokémon LEGENDS Z-A" },
    @{ n = "77e. 部分語では解決しない";       input = "ポケモンレジェンズ";             expectType = "not-found";        expectId = $null },
    @{ n = "77f. 別作品アルセウスへ寄らない"; input = "ポケモンレジェンズアルセウス";   expectType = "not-found";        expectId = $null },
    @{ n = "78. 略称alias マリカワールド";    input = "マリカワールド";                 expectType = "alias-exact";      expectId = "マリオカートワールド" },
    @{ n = "78a. ひらがな表記";               input = "まりかわーるど";                 expectType = "canonical-alias";  expectId = "マリオカートワールド" },
    @{ n = "78b. 数字が続く場合は解決しない"; input = "マリカワールド2";                expectType = "not-found";        expectId = $null },
    @{ n = "78c. マリカ単独は解決しない(REJECT維持)"; input = "マリカ";                 expectType = "not-found";        expectId = $null },
    @{ n = "78d. 別作品マリオカート8DXは従来どおり"; input = "マリオカート8DX";         expectType = "alias-exact";      expectId = "マリオカート8 デラックス" },
    @{ n = "79. 略称alias デレステ";          input = "デレステ";                       expectType = "alias-exact";      expectId = "アイドルマスター シンデレラガールズ スターライトステージ" },
    @{ n = "79a. 半角カナ表記";               input = "ﾃﾞﾚｽﾃ";                        expectType = "canonical-alias";  expectId = "アイドルマスター シンデレラガールズ スターライトステージ" },
    @{ n = "79b. 部分語では解決しない";       input = "デレ";                           expectType = "not-found";        expectId = $null },
    @{ n = "79c. 別作品シャイニーカラーズは従来どおり"; input = "アイドルマスター シャイニーカラーズ"; expectType = "exact"; expectId = "アイドルマスター シャイニーカラーズ" },
    @{ n = "80. 略称alias デュエプレ";        input = "デュエプレ";                     expectType = "alias-exact";      expectId = "デュエル・マスターズ プレイス" },
    @{ n = "80a. 別作品マスターデュエルは従来どおり"; input = "遊戯王マスターデュエル";   expectType = "exact";            expectId = "遊戯王マスターデュエル" },
    @{ n = "81. 和名表記alias ポケモンチャンピオンズ"; input = "ポケモンチャンピオンズ";   expectType = "alias-exact";      expectId = "Pokémon Champions" },
    @{ n = "81a. 部分語では解決しない";       input = "ポケモンチャンピオン";           expectType = "not-found";        expectId = $null },
    @{ n = "81b. 別作品キャプテン翼は従来どおり"; input = "キャプテン翼 -RISE OF NEW CHAMPIONS-"; expectType = "exact";    expectId = "キャプテン翼 -RISE OF NEW CHAMPIONS-" },
    @{ n = "82. 略称alias ブルアカ";          input = "ブルアカ";                       expectType = "alias-exact";      expectId = "ブルーアーカイブ" },
    @{ n = "82a. ひらがな表記";               input = "ぶるあか";                       expectType = "canonical-alias";  expectId = "ブルーアーカイブ" },
    @{ n = "82b. 別作品グラブルは従来どおり"; input = "グラブル";                       expectType = "alias-exact";      expectId = "グランブルーファンタジー" },
    @{ n = "83. 略称alias ピカブイ";          input = "ピカブイ";                       expectType = "alias-exact";      expectId = "Pokémon Let's Go! ピカチュウ・イーブイ" },
    @{ n = "83a. ピカチュウ単独は解決しない"; input = "ピカチュウ";                     expectType = "not-found";        expectId = $null },
    @{ n = "84. 中国語題alias 第五人格";      input = "第五人格";                       expectType = "alias-exact";      expectId = "Identity V" },
    @{ n = "84a. 部分語では解決しない";       input = "第五";                           expectType = "not-found";        expectId = $null },
    @{ n = "85. ナンバリング表記alias バイオハザード8"; input = "バイオハザード8";      expectType = "alias-exact";      expectId = "バイオハザード ヴィレッジ" },
    @{ n = "85a. 全角数字";                   input = "バイオハザード８";               expectType = "canonical-alias";  expectId = "バイオハザード ヴィレッジ" },
    @{ n = "85b. 数字が続く場合は解決しない"; input = "バイオハザード80";               expectType = "not-found";        expectId = $null },
    @{ n = "85c. シリーズ名だけでは解決しない"; input = "バイオハザード";               expectType = "not-found";        expectId = $null },
    @{ n = "85d. 別作品7は従来どおり";        input = "バイオハザード7 レジデント イービル"; expectType = "exact";       expectId = "バイオハザード7 レジデント イービル" },
    @{ n = "86. カタカナ表記alias パルワールド"; input = "パルワールド";                expectType = "alias-exact";      expectId = "Palworld" },
    @{ n = "87. カタカナ表記alias ブラッドボーン"; input = "ブラッドボーン";            expectType = "alias-exact";      expectId = "Bloodborne" },
    @{ n = "87a. 部分語では解決しない";       input = "ブラッド";                       expectType = "not-found";        expectId = $null },
    @{ n = "88. カタカナ表記alias FF8";       input = "ファイナルファンタジー8";        expectType = "alias-exact";      expectId = "FINAL FANTASY VIII" },
    @{ n = "88a. 全角数字";                   input = "ファイナルファンタジー８";       expectType = "canonical-alias";  expectId = "FINAL FANTASY VIII" },
    @{ n = "88b. シリーズ名だけでは解決しない"; input = "ファイナルファンタジー";       expectType = "not-found";        expectId = $null },
    @{ n = "88c. 別作品VIIは従来どおり";      input = "FINAL FANTASY VII";              expectType = "exact";            expectId = "FINAL FANTASY VII" },
    @{ n = "89. 和題alias 濡鴉ノ巫女";        input = "濡鴉ノ巫女";                     expectType = "alias-exact";      expectId = "Fatal Frame: Maiden of Black Water" },
    @{ n = "89a. ノ/の表記ゆれ";              input = "濡鴉の巫女";                     expectType = "canonical-alias";  expectId = "Fatal Frame: Maiden of Black Water" },
    @{ n = "89b. 別作品 零~眞紅の蝶~ は従来どおり"; input = "零~眞紅の蝶~";           expectType = "exact";            expectId = "零~眞紅の蝶~" },
    @{ n = "90. 略称alias ポケユナ";          input = "ポケユナ";                       expectType = "alias-exact";      expectId = "ポケモンユナイト" },
    @{ n = "91. カタカナ表記alias エースコンバット7"; input = "エースコンバット7";      expectType = "alias-exact";      expectId = "ACE COMBAT 7: SKIES UNKNOWN" },
    @{ n = "91a. 全角数字";                   input = "エースコンバット７";             expectType = "canonical-alias";  expectId = "ACE COMBAT 7: SKIES UNKNOWN" },
    @{ n = "91b. 別作品5は従来どおり";        input = "エースコンバット5";              expectType = "exact";            expectId = "エースコンバット5" },
    @{ n = "91c. シリーズ名だけでは解決しない"; input = "エースコンバット";             expectType = "not-found";        expectId = $null },
    @{ n = "92. 算用数字表記alias ドラゴンクエスト5"; input = "ドラゴンクエスト5";      expectType = "alias-exact";      expectId = "ドラゴンクエストV 天空の花嫁" },
    @{ n = "92a. 全角数字";                   input = "ドラゴンクエスト５";             expectType = "canonical-alias";  expectId = "ドラゴンクエストV 天空の花嫁" },
    @{ n = "92b. 基本作は従来どおり";         input = "ドラゴンクエスト";               expectType = "exact";            expectId = "ドラゴンクエスト" },
    @{ n = "92c. 別ナンバー6へは波及しない";  input = "ドラゴンクエスト6";              expectType = "not-found";        expectId = $null },
    @{ n = "93. 英語表記alias YAKUZA 5";      input = "YAKUZA 5";                       expectType = "alias-exact";      expectId = "龍が如く5 夢、叶えし者" },
    @{ n = "93a. 空白なし・大小文字";         input = "Yakuza5";                        expectType = "canonical-alias";  expectId = "龍が如く5 夢、叶えし者" },
    @{ n = "93b. シリーズ名だけでは解決しない"; input = "YAKUZA";                       expectType = "not-found";        expectId = $null },
    @{ n = "94. 前方表記alias ダンガンロンパ2"; input = "ダンガンロンパ2";              expectType = "alias-exact";      expectId = "スーパーダンガンロンパ2 さよなら絶望学園" },
    @{ n = "94a. 全角数字";                   input = "ダンガンロンパ２";               expectType = "canonical-alias";  expectId = "スーパーダンガンロンパ2 さよなら絶望学園" },
    @{ n = "94b. 基本作は従来どおり";         input = "ダンガンロンパ";                 expectType = "exact";            expectId = "ダンガンロンパ" },
    @{ n = "94c. 別作品V3は従来どおり";       input = "ニューダンガンロンパV3";         expectType = "exact";            expectId = "ニューダンガンロンパV3" },
    @{ n = "95. 前方表記alias 龍が如く4";     input = "龍が如く4";                      expectType = "alias-exact";      expectId = "龍が如く4 伝説を継ぐもの" },
    @{ n = "95a. 前方表記alias 龍が如く5";    input = "龍が如く5";                      expectType = "alias-exact";      expectId = "龍が如く5 夢、叶えし者" },
    @{ n = "95b. 前方表記alias 龍が如く6";    input = "龍が如く6";                      expectType = "alias-exact";      expectId = "龍が如く6 命の詩。" },
    @{ n = "95c. 全角数字";                   input = "龍が如く６";                     expectType = "canonical-alias";  expectId = "龍が如く6 命の詩。" },
    @{ n = "95d. 基本作は従来どおり";         input = "龍が如く";                       expectType = "exact";            expectId = "龍が如く" },
    @{ n = "95e. 龍が如く7は解決しない(REJECT維持)"; input = "龍が如く7";              expectType = "not-found";        expectId = $null },
    @{ n = "95f. 7外伝は従来どおり";          input = "龍が如く7外伝";                  expectType = "alias-exact";      expectId = "龍が如く7外伝 名を消した男" },
    @{ n = "96. 前方省略alias サクナヒメ";    input = "サクナヒメ";                     expectType = "alias-exact";      expectId = "天穂のサクナヒメ" },
    @{ n = "97. 略称alias なつもん";          input = "なつもん";                       expectType = "alias-exact";      expectId = "なつもん！ 20世紀の夏休み" },
    @{ n = "97a. 部分語では解決しない";       input = "なつ";                           expectType = "not-found";        expectId = $null },
    @{ n = "98. 算用数字表記alias DARK SOULS 3"; input = "DARK SOULS 3";               expectType = "alias-exact";      expectId = "DARK SOULS III" },
    @{ n = "98a. 大小文字";                   input = "Dark Souls 3";                   expectType = "canonical-alias";  expectId = "DARK SOULS III" },
    @{ n = "98b. 基本作は従来どおり";         input = "DARK SOULS";                     expectType = "exact";            expectId = "DARK SOULS" },
    @{ n = "98c. 別ナンバー2へは波及しない";  input = "DARK SOULS 2";                   expectType = "not-found";        expectId = $null },
    @{ n = "99. 前方表記alias The Witcher 3"; input = "The Witcher 3";                  expectType = "alias-exact";      expectId = "The Witcher 3: Wild Hunt" },
    @{ n = "99a. 番号なしは解決しない";       input = "The Witcher";                    expectType = "not-found";        expectId = $null },
    @{ n = "100. 感嘆符なしalias Golf It";    input = "Golf It";                        expectType = "alias-exact";      expectId = "Golf It!" },
    @{ n = "100a. 小文字";                    input = "golf it";                        expectType = "canonical-alias";  expectId = "Golf It!" },
    @{ n = "100b. 別作品みんなのGOLFは従来どおり"; input = "みんなのGOLF4";             expectType = "exact";            expectId = "みんなのGOLF4" },
    @{ n = "101. 前方表記alias リングフィット"; input = "リングフィット";               expectType = "alias-exact";      expectId = "リングフィットアドベンチャー" },
    @{ n = "102. コロンなしalias Silksong";   input = "Hollow Knight Silksong";         expectType = "alias-exact";      expectId = "Hollow Knight: Silksong" },
    @{ n = "102a. 別作品Hollow Knightは従来どおり"; input = "Hollow Knight";           expectType = "exact";            expectId = "Hollow Knight" },
    @{ n = "103. 略称alias スプラ3";          input = "スプラ3";                        expectType = "alias-exact";      expectId = "スプラトゥーン3" },
    @{ n = "103a. 全角数字";                  input = "スプラ３";                       expectType = "canonical-alias";  expectId = "スプラトゥーン3" },
    @{ n = "103b. スプラ単独は解決しない";    input = "スプラ";                         expectType = "not-found";        expectId = $null },
    @{ n = "103c. スプラ2はスプラトゥーン3へ寄らない"; input = "スプラ2";               expectType = "not-found";        expectId = $null },
    @{ n = "103d. 別作品スプラトゥーン2は従来どおり"; input = "スプラトゥーン2";        expectType = "exact";            expectId = "スプラトゥーン2" },
    # --- HOLD/REJECT維持(改善⑤): 続編・別版・同表記の割れ・ambiguous増があるため alias 化しない ---
    @{ n = "104. ラストオブアスは解決しない(HOLD)"; input = "ラストオブアス";            expectType = "not-found";        expectId = $null },
    @{ n = "104a. FF7リメイクは解決しない(HOLD)"; input = "FF7リメイク";                expectType = "not-found";        expectId = $null },
    @{ n = "104b. ドラクエ3リメイクは解決しない(HOLD)"; input = "ドラクエ3リメイク";    expectType = "not-found";        expectId = $null },
    @{ n = "104c. TotK副題単独は解決しない(REJECT)"; input = "ティアーズ オブ ザ キングダム"; expectType = "not-found";   expectId = $null },
    @{ n = "104d. ティアキンは解決しない(単発のため未採用)"; input = "ティアキン";       expectType = "not-found";        expectId = $null },
    # --- 改善⑥: 商標記号(™ ℠)の除去と曲がった引用符(‘ ’)の統一。記号だけを扱い英数字・かなは変えない ---
    @{ n = "105. ™付き正式名";               input = "UNDERTALE™";                     expectType = "normalized-exact"; expectId = "UNDERTALE" },
    @{ n = "105a. ™が複数あっても同じ";      input = "STAR WARS™ バトルフロント™ II";  expectType = "normalized-exact"; expectId = "STAR WARS バトルフロント II" },
    @{ n = "105b. 正式名が他作品の一部でも正規化一致"; input = "HITMAN™";             expectType = "normalized-exact"; expectId = "HITMAN" },
    @{ n = "105c. 曲がった引用符";           input = "Marvel’s Spider-Man";            expectType = "normalized-exact"; expectId = "Marvel's Spider-Man" },
    @{ n = "105d. ASCII引用符は従来どおり";  input = "Marvel's Spider-Man";            expectType = "exact";            expectId = "Marvel's Spider-Man" },
    @{ n = "105e. 英字で書いたTMは除去しない"; input = "UNDERTALETM";                 expectType = "not-found";        expectId = $null },
    @{ n = "105f. 記号だけの入力は解決しない"; input = "™";                           expectType = "not-found";        expectId = $null },
    @{ n = "105g. 前後に余計な語があれば従来どおり解決しない"; input = "凛LIVE --- UNDERTALE™"; expectType = "not-found";   expectId = $null },
    @{ n = "105h. 別作品 Sons of the Forest は従来どおり"; input = "Sons of the Forest"; expectType = "exact";           expectId = "Sons of the Forest" },
    @{ n = "105i. 別作品 The Forest は従来どおり"; input = "The Forest";              expectType = "exact";            expectId = "The Forest" },
    # --- 改善⑦: 独立作品は別 canonical のまま区別する(alias による統合はしない) ---
    @{ n = "106. NIGHTREIGN は独立作品";      input = "ELDEN RING NIGHTREIGN";          expectType = "exact";            expectId = "ELDEN RING NIGHTREIGN" },
    @{ n = "106a. 本編 ELDEN RING は従来どおり"; input = "ELDEN RING";                   expectType = "exact";            expectId = "ELDEN RING" },
    # Overwatch 2 は Overwatch に統合済み(alias)。正式名・別名・表記ゆれは統合先へ解決し、別名に無い表記は確定しない
    @{ n = "106b. Overwatch 2 は統合先へ(alias)"; input = "Overwatch 2";               expectType = "alias-exact";      expectId = "Overwatch" },
    @{ n = "106b2. 別名 OW2 は統合先へ";      input = "OW2";                            expectType = "alias-exact";      expectId = "Overwatch" },
    @{ n = "106b3. Overwatch2(空白なし)";     input = "Overwatch2";                     expectType = "canonical-alias";  expectId = "Overwatch" },
    @{ n = "106b4. 別名に無い OW は解決しない"; input = "OW";                            expectType = "not-found";        expectId = $null },
    @{ n = "106b5. 存在しない続編は解決しない"; input = "Overwatch 3";                   expectType = "not-found";        expectId = $null },
    @{ n = "106c. Overwatch は従来どおり";    input = "Overwatch";                      expectType = "exact";            expectId = "Overwatch" },
    @{ n = "106d. ASA は独立作品";            input = "ARK: Survival Ascended";         expectType = "exact";            expectId = "ARK: Survival Ascended" },
    @{ n = "106e. リトルナイトメア2 は独立作品"; input = "リトルナイトメア2";             expectType = "exact";            expectId = "リトルナイトメア2" },
    @{ n = "106f. 全角数字でも2へ";           input = "リトルナイトメア２";             expectType = "normalized-exact"; expectId = "リトルナイトメア2" },
    @{ n = "106g. ペーパーマリオRPG は独立作品"; input = "ペーパーマリオRPG";             expectType = "exact";            expectId = "ペーパーマリオRPG" },
    # ポケポケは Pokémon Trading Card Game Pocket に統合済み(alias。QUALITY-14B-1)
    @{ n = "106h. ポケポケは統合先へ(alias)";  input = "ポケポケ";                      expectType = "alias-exact";      expectId = "Pokémon Trading Card Game Pocket" },
    # --- 改善⑧の前提: resolver は長さ制限を持たず、短い正式名も「入力全体の完全一致」だけで解決する(変更なし) ---
    @{ n = "107. 短い正式名は完全一致で解決"; input = "原神";                         expectType = "exact";            expectId = "原神" },
    @{ n = "107a. 英字の短い正式名(小文字)";  input = "ib";                           expectType = "normalized-exact"; expectId = "Ib" },
    @{ n = "107b. 英単語の一部では解決しない"; input = "Ibis";                        expectType = "not-found";        expectId = $null },
    @{ n = "107c. 前後に語があれば解決しない"; input = "未来人の原神";                expectType = "not-found";        expectId = $null },
    @{ n = "107d. 共有略称FFは一意確定しない"; input = "FF";                          expectType = "ambiguous";        expectId = $null },
    @{ n = "107e. 大神は正式名どおり(絶景版へは寄らない)"; input = "大神";            expectType = "exact";            expectId = "大神" }
  )
  $pass = 0; $fail = 0
  $rows = New-Object System.Collections.Generic.List[object]
  Write-Output "=== Resolve-GameId 回帰テスト ==="
  foreach ($c in $cases) {
    $r = Resolve-GameId $c.input $index
    $okType = ($r.matchType -eq $c.expectType)
    $okId = ($r.gameId -eq $c.expectId)
    $ok = ($okType -and $okId)
    if ($ok) { $pass++ } else { $fail++ }
    Write-Output ("  [{0}] {1}" -f $(if ($ok) { "PASS" } else { "FAIL" }), $c.n)
    Write-Output ("        input=`"{0}`" -> matchType={1} gameId={2} ambiguous={3} candidates={4}" -f `
      $c.input, $r.matchType, $(if ($r.gameId) { "`"$($r.gameId)`"" } else { "(null)" }), $r.ambiguous, $r.candidateIds.Count)
    if (-not $ok) { Write-Output ("        期待: matchType={0} gameId={1}" -f $c.expectType, $(if ($c.expectId) { "`"$($c.expectId)`"" } else { "(null)" })) }
    $rows.Add([PSCustomObject]@{ name = $c.n; input = $c.input; expectType = $c.expectType; expectId = $c.expectId; actualType = $r.matchType; actualId = $r.gameId; pass = $ok })
  }
  # ---- テーブル駆動: 共有aliasはすべて ambiguous になること ----
  #   カタログから「正規化aliasを2game以上が所有している」ものを列挙し、その生alias
  #   表記すべてについて一意確定しないことを確認する。データが増えても自動で追従する。
  Write-Output ""
  Write-Output "=== 共有alias テーブル駆動テスト ==="
  $sharedRows = New-Object System.Collections.Generic.List[object]
  $aliasByNorm = New-Object 'System.Collections.Generic.Dictionary[string,System.Collections.Generic.List[string]]'([StringComparer]::Ordinal)
  foreach ($g in $index.games) {
    foreach ($a in @($g.aliases)) {
      if (-not $a) { continue }
      $nz = Get-GameIdNormalizedText $a
      if (-not $nz) { continue }
      if (-not $aliasByNorm.ContainsKey($nz)) { $aliasByNorm[$nz] = New-Object 'System.Collections.Generic.List[string]' }
      if (-not $aliasByNorm[$nz].Contains($a)) { $aliasByNorm[$nz].Add($a) }
    }
  }
  $sharedNorm = @($aliasByNorm.Keys | Where-Object { $index.normAlias.ContainsKey($_) -and $index.normAlias[$_].Count -ge 2 } | Sort-Object)
  $sharedRawCount = 0
  foreach ($nz in $sharedNorm) { $sharedRawCount += $aliasByNorm[$nz].Count }
  Write-Output ("  共有alias(正規化キー): {0} 件 / 生alias表記: {1} 件" -f $sharedNorm.Count, $sharedRawCount)
  foreach ($nz in $sharedNorm) {
    foreach ($a in @($aliasByNorm[$nz])) {
      $r = Resolve-GameId $a $index
      $ok = ($r.matchType -eq "ambiguous") -and ($null -eq $r.gameId)
      if ($ok) { $pass++ } else { $fail++ }
      Write-Output ("  [{0}] 共有alias「{1}」(所有 {2} game) -> {3}{4}" -f $(if ($ok) { "PASS" } else { "FAIL" }), $a, $index.normAlias[$nz].Count, $r.matchType, $(if ($r.gameId) { " / $($r.gameId)" } else { "" }))
      $sharedRows.Add([PSCustomObject]@{ alias = $a; normalized = $nz; owners = $index.normAlias[$nz].Count; actualType = $r.matchType; actualId = $r.gameId; pass = $ok })
      $rows.Add([PSCustomObject]@{ name = "共有alias: $a"; input = $a; expectType = "ambiguous"; expectId = $null; actualType = $r.matchType; actualId = $r.gameId; pass = $ok })
    }
  }

  # ---- alias所有インデックスの単体テスト(合成インデックス) ----
  #   「生aliasキーでは単独所有だが、正規化すると複数gameが共有している」ケースを
  #   合成データで再現し、一意確定しないことを確認する。本番データには依存しない。
  Write-Output ""
  Write-Output "=== alias所有インデックス 単体テスト(合成データ) ==="
  function Add-FakeKey($map, [string]$k, [string]$v) {
    if (-not $map.ContainsKey($k)) { $map[$k] = New-Object 'System.Collections.Generic.HashSet[string]' }
    [void]$map[$k].Add($v)
  }
  $fx = New-Object 'System.Collections.Generic.Dictionary[string,System.Collections.Generic.HashSet[string]]'([StringComparer]::Ordinal)
  $fae = New-Object 'System.Collections.Generic.Dictionary[string,System.Collections.Generic.HashSet[string]]'([StringComparer]::Ordinal)
  $fnm = New-Object 'System.Collections.Generic.Dictionary[string,System.Collections.Generic.HashSet[string]]'([StringComparer]::Ordinal)
  $fna = New-Object 'System.Collections.Generic.Dictionary[string,System.Collections.Generic.HashSet[string]]'([StringComparer]::Ordinal)
  $fpm = New-Object 'System.Collections.Generic.Dictionary[string,System.Collections.Generic.HashSet[string]]'([StringComparer]::Ordinal)
  $fps = New-Object 'System.Collections.Generic.Dictionary[string,System.Collections.Generic.HashSet[string]]'([StringComparer]::Ordinal)
  # GAME A と GAME B が半角「FF」を共有し、GAME C だけが全角「ＦＦ」を持つ
  foreach ($n in @("GAME A", "GAME B", "GAME C")) {
    Add-FakeKey $fx $n $n
    Add-FakeKey $fnm (Get-GameIdNormalizedText $n) $n
  }
  Add-FakeKey $fae "FF" "GAME A"
  Add-FakeKey $fae "FF" "GAME B"
  Add-FakeKey $fae "ＦＦ" "GAME C"
  Add-FakeKey $fna (Get-GameIdNormalizedText "FF") "GAME A"
  Add-FakeKey $fna (Get-GameIdNormalizedText "FF") "GAME B"
  Add-FakeKey $fna (Get-GameIdNormalizedText "ＦＦ") "GAME C"
  $fake = [PSCustomObject]@{ games = @(); exact = $fx; aliasExact = $fae; normalized = $fnm; normAlias = $fna; permuted = $fpm; permutedSrc = $fps }
  $fakeCases = @(
    @{ n = "F1. 共有alias(半角)";          input = "FF";      expectType = "ambiguous"; expectId = $null },
    @{ n = "F2. 共有aliasの全角表記ゆれ";   input = "ＦＦ";    expectType = "ambiguous"; expectId = $null },
    @{ n = "F3. 正式名は従来どおり優先";    input = "GAME C";  expectType = "exact";     expectId = "GAME C" }
  )
  foreach ($c in $fakeCases) {
    $r = Resolve-GameId $c.input $fake
    $ok = ($r.matchType -eq $c.expectType) -and ($r.gameId -eq $c.expectId)
    if ($ok) { $pass++ } else { $fail++ }
    Write-Output ("  [{0}] {1}: input=`"{2}`" -> {3}{4}" -f $(if ($ok) { "PASS" } else { "FAIL" }), $c.n, $c.input, $r.matchType, $(if ($r.gameId) { " / $($r.gameId)" } else { "" }))
    if (-not $ok) { Write-Output ("        期待: matchType={0} gameId={1}" -f $c.expectType, $(if ($c.expectId) { "`"$($c.expectId)`"" } else { "(null)" })) }
    $rows.Add([PSCustomObject]@{ name = $c.n; input = $c.input; expectType = $c.expectType; expectId = $c.expectId; actualType = $r.matchType; actualId = $r.gameId; pass = $ok })
  }

  # ---- 固定データの数字ガード(実データに依存しない) ----
  #   「正式名に句点あり・別名は句点なし」の作品に対し、数字が続く名前を解決しないこと(70 系の元の目的)。
  #   A: 数字付きの続編が未登録のカタログ / B: 続編が登録済みのカタログ(続編の別名だけが解決し、さらに続く数字は解決しない)。
  #   実データに作品が追加されても結果は変わらない。
  Write-Output ""
  Write-Output "=== 固定データの数字ガード(固定カタログ) ==="
  $fixDir = Join-Path ([IO.Path]::GetTempPath()) ("resolve-gameid-fixture-" + [guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Path $fixDir | Out-Null
  try {
    $fixUtf8 = New-Object System.Text.UTF8Encoding($false)
    $fixA = Join-Path $fixDir "a.js"; $fixB = Join-Path $fixDir "b.js"
    $fixBase = '  { name: "テスト作品。", kana: "てすとさくひん", aliases: ["テスト作品"], series: "", genre: "party" },'
    $fixSeq  = '  { name: "テスト作品。2", kana: "てすとさくひんつー", aliases: ["テスト作品2"], series: "", genre: "party" },'
    [IO.File]::WriteAllText($fixA, ("const GAMES = [`n" + $fixBase + "`n];`n"), $fixUtf8)
    [IO.File]::WriteAllText($fixB, ("const GAMES = [`n" + $fixBase + "`n" + $fixSeq + "`n];`n"), $fixUtf8)
    $idxA = Get-GameIdIndex $fixA; $idxB = Get-GameIdIndex $fixB
    $fixCases = @(
      @{ n = "X1. 句点なしの別名は正式名へ";             idx = $idxA; input = "テスト作品";   expectType = "alias-exact"; expectId = "テスト作品。" },
      @{ n = "X2. 数字が続く名前は解決しない";           idx = $idxA; input = "テスト作品2";  expectType = "not-found";  expectId = $null },
      @{ n = "X3. 全角数字でも解決しない";               idx = $idxA; input = "テスト作品２";  expectType = "not-found";  expectId = $null },
      @{ n = "X4. 部分語では解決しない";                 idx = $idxA; input = "テスト";       expectType = "not-found";  expectId = $null },
      @{ n = "X5. 続編を登録すると、その別名は続編へ解決する"; idx = $idxB; input = "テスト作品2"; expectType = "alias-exact"; expectId = "テスト作品。2" },
      @{ n = "X6. 続編の登録後も、元の別名は元の作品のまま"; idx = $idxB; input = "テスト作品";  expectType = "alias-exact"; expectId = "テスト作品。" },
      @{ n = "X7. 続編があっても、さらに続く数字は解決しない"; idx = $idxB; input = "テスト作品3"; expectType = "not-found"; expectId = $null }
    )
    foreach ($c in $fixCases) {
      $r = Resolve-GameId $c.input $c.idx
      $ok = ($r.matchType -eq $c.expectType) -and ($r.gameId -eq $c.expectId)
      if ($ok) { $pass++ } else { $fail++ }
      Write-Output ("  [{0}] {1}: input=`"{2}`" -> {3}{4}" -f $(if ($ok) { "PASS" } else { "FAIL" }), $c.n, $c.input, $r.matchType, $(if ($r.gameId) { " / $($r.gameId)" } else { "" }))
      if (-not $ok) { Write-Output ("        期待: matchType={0} gameId={1}" -f $c.expectType, $(if ($c.expectId) { "`"$($c.expectId)`"" } else { "(null)" })) }
      $rows.Add([PSCustomObject]@{ name = $c.n; input = $c.input; expectType = $c.expectType; expectId = $c.expectId; actualType = $r.matchType; actualId = $r.gameId; pass = $ok })
    }
  }
  finally { Remove-Item -LiteralPath $fixDir -Recurse -Force -ErrorAction SilentlyContinue }

  Write-Output ""
  Write-Output ("PASS: {0}  FAIL: {1}" -f $pass, $fail)
  $result = [PSCustomObject]@{ pass = $pass; fail = $fail; cases = $rows.ToArray(); sharedAliases = $sharedRows.ToArray() }
}
elseif ($Name) {
  $r = Resolve-GameId $Name $index
  Write-Output ("candidateGameName : {0}" -f $r.candidateGameName)
  Write-Output ("gameId            : {0}" -f $(if ($r.gameId) { $r.gameId } else { "(解決できません)" }))
  Write-Output ("matchedName       : {0}" -f $(if ($r.matchedName) { $r.matchedName } else { "-" }))
  Write-Output ("matchType         : {0}" -f $r.matchType)
  Write-Output ("confidence        : {0}" -f $r.confidence)
  Write-Output ("ambiguous         : {0}" -f $r.ambiguous)
  Write-Output ("candidateIds      : {0}" -f $(if ($r.candidateIds.Count) { ($r.candidateIds -join ' / ') } else { "-" }))
  $result = $r
}
else {
  Write-Output "使い方: -Name <ゲーム名> / -Audit / -SelfTest  (詳細は Get-Help .\resolve-game-id.ps1 -Full)"
}

if ($Json -and $result) {
  ($result | ConvertTo-Json -Depth 8) | Set-Content -Path $Json -Encoding UTF8
  Write-Output ""
  Write-Output "JSONを書き出しました: $Json"
}

# -SelfTest は、1件でも失敗があれば終了コード 1(全件成功なら 0)。呼び出し側(CI・手順)が失敗を検知できるようにする。
# -Name / -Audit の終了コードは変えない(-Audit は共有 alias などの一覧表示で、正常でも衝突が出るため)。
if ($SelfTest -and $result -and $result.fail -gt 0) { exit 1 }
