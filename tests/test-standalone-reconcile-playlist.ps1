<#
.SYNOPSIS
  watch-standalone-rss.ps1 -ReconcileOnly -PlaylistVideoMapPath(再生リスト収録動画の registered 化)のテスト。
  YouTube API は呼ばない。固定データだけを一時フォルダで使い、本番の候補 JSON・登録データは使わない。
    .\test-standalone-reconcile-playlist.ps1
#>
$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $PSScriptRoot
$script:pass = 0; $script:fail = 0
function Check([string]$name, [bool]$ok, [string]$detail = "") {
  if ($ok) { $script:pass++; Write-Output "  [PASS] $name" } else { $script:fail++; Write-Output "  [FAIL] $name"; if ($detail) { Write-Output "         $detail" } }
}
Write-Output "=== 登録済み候補の整理(再生リスト対応表) テスト ==="
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("recon-pl-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $tmp | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)
try {
  $G = "テストゲーム"
  function New-Cand([string]$id, [string]$s, [string]$g, [string]$st, [string]$title) {
    return [ordered]@{ videoId = $id; streamer = $s; game = $g; status = $st; title = $title; publishedDate = "2026-11-01"; confidence = "MEDIUM" }
  }
  $cands = @(
    (New-Cand "aaaaaaaaaa1" "甲" $G "pending" "【$G】#1"),
    (New-Cand "aaaaaaaaaa2" "甲" $G "approved" "【$G】#2"),
    (New-Cand "aaaaaaaaaa3" "甲" $G "held" "【$G】#3 保留"),
    (New-Cand "aaaaaaaaaa4" "甲" $G "registered" "【$G】#4 登録済み"),
    (New-Cand "aaaaaaaaaa5" "乙" $G "pending" "【$G】投稿者違い"),
    (New-Cand "aaaaaaaaaa6" "甲" "別ゲーム" "pending" "【別ゲーム】ゲーム違い"),
    (New-Cand "aaaaaaaaaa7" "甲" $G "pending" "【$G】#1"),
    (New-Cand "aaaaaaaaaa8" "丙" "他" "pending" "対象外")
  )
  $cands[3]["registeredAs"] = "keep-me"
  $state = [ordered]@{ generatedAt = "2026-12-01T00:00:00"; candidates = $cands; unknownGames = @() }
  $cf = Join-Path $tmp "cand.json"
  [IO.File]::WriteAllText($cf, ($state | ConvertTo-Json -Depth 8), $utf8)
  $sf = Join-Path $tmp "standalone.js"
  [IO.File]::WriteAllText($sf, "const STANDALONE_PLAYS = [`n  {`n    id: `"single-001`",`n    videos: [ { url: `"https://www.youtube.com/watch?v=zzzzzzzzzz1`" } ]`n  }`n];`n", $utf8)
  function New-Map($entries) { $m = Join-Path $tmp ("map-" + [guid]::NewGuid().ToString("N") + ".json"); [IO.File]::WriteAllText($m, (@{ entries = $entries } | ConvertTo-Json -Depth 6), $utf8); return $m }
  function New-Entry([string]$id, [string]$s, [string]$g, [string]$as) { return @{ videoId = $id; streamer = $s; game = $g; registeredAs = $as; playlistId = "PLx"; basis = "test" } }
  function Run([string[]]$extra) {
    $a = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", (Join-Path $scriptDir "watch-standalone-rss.ps1"), "-ReconcileOnly", "-OutFile", $cf, "-StandalonePath", $sf) + $extra
    $ErrorActionPreference = "Continue"; & powershell @a *> $null; $ErrorActionPreference = "Stop"
    $code = $LASTEXITCODE
    return $code
  }
  function Read-State { return Get-Content -LiteralPath $cf -Raw -Encoding UTF8 | ConvertFrom-Json }
  $entries = @(
    (New-Entry "aaaaaaaaaa1" "甲" $G "gapX1"),
    (New-Entry "aaaaaaaaaa2" "甲" $G "gapX1"),
    (New-Entry "aaaaaaaaaa3" "甲" $G "gapX1"),
    (New-Entry "aaaaaaaaaa4" "甲" $G "gapX1"),
    (New-Entry "aaaaaaaaaa5" "甲" $G "gapX1"),
    (New-Entry "aaaaaaaaaa6" "甲" $G "gapX1"),
    (New-Entry "bbbbbbbbbb1" "甲" $G "gapX1")
  )
  $map = New-Map $entries
  $h0 = (Get-FileHash -LiteralPath $cf -Algorithm SHA256).Hash

  # 1) dry-run は保存しない
  $code = Run @("-PlaylistVideoMapPath", $map)
  Check "dry-run が成功する" ($code -eq 0) "exit=$code"
  Check "dry-run は候補ファイルを変えない" ((Get-FileHash -LiteralPath $cf -Algorithm SHA256).Hash -eq $h0)

  # 2) -Save
  $code = Run @("-PlaylistVideoMapPath", $map, "-Save")
  Check "-Save が成功する" ($code -eq 0) "exit=$code"
  $st = Read-State; $by = @{}; foreach ($c in $st.candidates) { $by[$c.videoId] = $c }
  Check "候補の件数が変わらない(消失なし)" (@($st.candidates).Count -eq 8)
  Check "pending が動画ID・投稿者・ゲーム一致で registered になる" ($by["aaaaaaaaaa1"].status -eq "registered" -and $by["aaaaaaaaaa1"].registeredAs -eq "gapX1" -and $by["aaaaaaaaaa1"].registeredVia -eq "playlist-map" -and [bool]$by["aaaaaaaaaa1"].registeredAt)
  Check "approved も registered になる" ($by["aaaaaaaaaa2"].status -eq "registered")
  Check "held は変わらない" ($by["aaaaaaaaaa3"].status -eq "held" -and -not $by["aaaaaaaaaa3"].registeredAs)
  Check "registered 済みは上書きしない" ($by["aaaaaaaaaa4"].registeredAs -eq "keep-me")
  Check "投稿者が違う候補は変わらない" ($by["aaaaaaaaaa5"].status -eq "pending")
  Check "ゲームが違う候補は変わらない" ($by["aaaaaaaaaa6"].status -eq "pending")
  Check "同じタイトルでも動画IDが違えば変わらない" ($by["aaaaaaaaaa7"].status -eq "pending")
  Check "対応表にない候補は変わらない" ($by["aaaaaaaaaa8"].status -eq "pending")

  # 3) 再実行しても同じ(冪等)
  $h1 = (Get-FileHash -LiteralPath $cf -Algorithm SHA256).Hash
  $code = Run @("-PlaylistVideoMapPath", $map, "-Save")
  Check "再実行しても候補ファイルが変わらない" ($code -eq 0 -and (Get-FileHash -LiteralPath $cf -Algorithm SHA256).Hash -eq $h1)

  # 4) 異常入力では何も保存しない
  $dup = New-Map @((New-Entry "aaaaaaaaaa7" "甲" $G "gapX1"), (New-Entry "aaaaaaaaaa7" "甲" $G "gapX1"))
  $code = Run @("-PlaylistVideoMapPath", $dup, "-Save")
  Check "対応表に動画IDの重複があると失敗し、保存しない" ($code -ne 0 -and (Get-FileHash -LiteralPath $cf -Algorithm SHA256).Hash -eq $h1)
  $bad = New-Map @(@{ videoId = "aaaaaaaaaa7"; streamer = "甲"; game = $G })
  $code = Run @("-PlaylistVideoMapPath", $bad, "-Save")
  Check "registeredAs が無い項目は失敗し、保存しない" ($code -ne 0 -and (Get-FileHash -LiteralPath $cf -Algorithm SHA256).Hash -eq $h1)
  $code = Run @("-PlaylistVideoMapPath", (Join-Path $tmp "none.json"), "-Save")
  Check "対応表が無いと失敗し、保存しない" ($code -ne 0 -and (Get-FileHash -LiteralPath $cf -Algorithm SHA256).Hash -eq $h1)
  $ErrorActionPreference = "Continue"; & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $scriptDir "watch-standalone-rss.ps1") -OutFile $cf -StandalonePath $sf -PlaylistVideoMapPath $map *> $null; $ErrorActionPreference = "Stop"
  Check "-ReconcileOnly なしでは使えない" ($LASTEXITCODE -ne 0)
  # 5) 対応表なしの従来動作(登録データの動画だけ)が変わらない
  $cands2 = @((New-Cand "zzzzzzzzzz1" "甲" $G "pending" "登録データの動画"), (New-Cand "aaaaaaaaaa9" "甲" $G "pending" "未登録"))
  [IO.File]::WriteAllText($cf, ([ordered]@{ generatedAt = "x"; candidates = $cands2; unknownGames = @() } | ConvertTo-Json -Depth 8), $utf8)
  $code = Run @("-Save"); $st = Read-State; $by = @{}; foreach ($c in $st.candidates) { $by[$c.videoId] = $c }
  Check "対応表なしでは従来どおり data-standalone.js の動画だけ registered になる" ($code -eq 0 -and $by["zzzzzzzzzz1"].status -eq "registered" -and $by["zzzzzzzzzz1"].registeredAs -eq "single-001" -and $by["aaaaaaaaaa9"].status -eq "pending" -and -not $by["zzzzzzzzzz1"].registeredVia)
} finally {
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
Write-Output ""
Write-Output "PASS: $script:pass  FAIL: $script:fail"
if ($script:fail -gt 0) { exit 1 }
