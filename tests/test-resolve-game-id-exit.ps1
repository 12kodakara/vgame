<#
.SYNOPSIS
  resolve-game-id.ps1 の終了コードと、統合した旧名称10件の解決のテスト(QUALITY-15A-2)。
  - -SelfTest: 全件成功なら 0、1件でも失敗なら 1(失敗は、実データを使わず、別の小さな一時カタログを -CorePath に渡して起こす)
  - -Name / -Audit: 終了コードは 0 のまま(-Audit は共有 alias の一覧表示で、衝突があっても正常)
  - 旧名称10件(data-renames.js)は、すべて正式名へ解決される
  実データ・ネットワーク・API は使わない(一時フォルダに作ったカタログと結果だけを書き込む)。
    .\tests\test-resolve-game-id-exit.ps1
#>
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$script = Join-Path $repo "resolve-game-id.ps1"
$utf8 = New-Object System.Text.UTF8Encoding($false)
$script:pass = 0; $script:fail = 0
function Check([string]$name, [bool]$ok, [string]$detail = "") {
  if ($ok) { $script:pass++; Write-Output "  [PASS] $name" } else { $script:fail++; Write-Output "  [FAIL] $name"; if ($detail) { Write-Output "         $detail" } }
}
$psExe = (Get-Process -Id $PID).Path
$psArgs = @("-NoProfile", "-NonInteractive"); if ($PSVersionTable.PSVersion.Major -lt 6 -or $IsWindows) { $psArgs += @("-ExecutionPolicy", "Bypass") }
function Invoke-Resolver([string[]]$a) {
  $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  try { $o = & $psExe @psArgs -File $script @a 2>&1 | Out-String; $code = $LASTEXITCODE } finally { $ErrorActionPreference = $old }
  return [pscustomobject]@{ Code = $code; Out = $o }
}

$tmp = Join-Path ([IO.Path]::GetTempPath()) ("resolve-exit-test-" + [guid]::NewGuid().ToString("N")); New-Item -ItemType Directory -Path $tmp | Out-Null
try {
  Write-Output "=== -SelfTest の終了コード ==="
  $r = Invoke-Resolver @("-SelfTest")
  Check "全件成功(実データ)なら終了コード 0" ($r.Code -eq 0 -and $r.Out -match "FAIL: 0") "exit=$($r.Code)"
  # 実データのケースの多くが失敗する小さなカタログ(1作品)。失敗したら必ず 1 になること
  $small = Join-Path $tmp "core-small.js"
  [IO.File]::WriteAllText($small, "const GAMES = [`n  { name: `"テスト作品`", kana: `"てすと`", aliases: [], series: `"`", genre: `"party`" },`n];`n", $utf8)
  $r = Invoke-Resolver @("-SelfTest", "-CorePath", $small)
  Check "1件以上失敗なら終了コード 1(失敗の表示もある)" ($r.Code -eq 1 -and $r.Out -match "\[FAIL\]" -and $r.Out -notmatch "FAIL: 0\s*$") "exit=$($r.Code)"
  $json = Join-Path $tmp "out.json"
  $r = Invoke-Resolver @("-SelfTest", "-CorePath", $small, "-Json", $json)
  Check "-Json を付けても失敗は終了コード 1(JSON も書き出す)" ($r.Code -eq 1 -and (Test-Path -LiteralPath $json))

  Write-Output "=== -Name / -Audit の終了コード(変更なし) ==="
  $r = Invoke-Resolver @("-Name", "存在しないゲームZZZ")
  Check "-Name は解決できなくても終了コード 0(従来どおり)" ($r.Code -eq 0 -and $r.Out -match "not-found") "exit=$($r.Code)"
  $r = Invoke-Resolver @("-Audit")
  Check "-Audit は衝突を表示しても終了コード 0(従来どおり)" ($r.Code -eq 0 -and $r.Out -match "alias collision") "exit=$($r.Code)"

  Write-Output "=== 統合した旧名称10件の解決 ==="
  $ren = [IO.File]::ReadAllText((Join-Path $repo "data-renames.js"), $utf8)
  $pairs = @([regex]::Matches($ren, '(?m)^\s*\{ from: "([^"]+)", to: "([^"]+)" \},') | ForEach-Object { [pscustomobject]@{ from = $_.Groups[1].Value; to = $_.Groups[2].Value } })
  Check "対応表は旧名10件・正式名7件" ($pairs.Count -eq 10 -and @($pairs | ForEach-Object { $_.to } | Select-Object -Unique).Count -eq 7) "$($pairs.Count)"
  # 結果は -Json のファイル(UTF-8)から読む。コンソール出力は文字コードの都合で é などが化けるため
  $bad = @(); $k = 0
  foreach ($p in $pairs) {
    $k++; $jf = Join-Path $tmp ("name-$k.json")
    $r = Invoke-Resolver @("-Name", $p.from, "-Json", $jf)
    $j = $null; if (Test-Path -LiteralPath $jf) { $j = ([IO.File]::ReadAllText($jf, $utf8).TrimStart([char]0xFEFF)) | ConvertFrom-Json }
    if ($r.Code -ne 0 -or -not $j -or [string]$j.gameId -cne $p.to -or [string]$j.matchType -cne "alias-exact") { $bad += "$($p.from) -> $(if ($j) { $j.gameId } else { '(結果なし)' })" }
  }
  Check "旧名10件は alias-exact で正式名に解決する(正式名は GAMES にある)" ($bad.Count -eq 0) ($bad -join " / ")
} finally {
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
Write-Output ""
Write-Output "結果: PASS $($script:pass) / FAIL $($script:fail)"
if ($script:fail -gt 0) { exit 1 }
exit 0
