<#
.SYNOPSIS
  match-playlist-candidates.ps1 の候補生成ロジックの回帰テスト。

.DESCRIPTION
  版語(リメイク / HD / DX / DLC / Collection など)を含む playlist タイトルが、
  短い既存ゲーム名や略称aliasだけで誤ったゲームへ自動確定しないこと、および
  正当な版表記・拡張名の一致は妨げられないことを、テーブル駆動で確認する。

  仕組み:
    テストケースのタイトルから discover-playlists.ps1 と同じ形式の合成JSONを作り、
    match-playlist-candidates.ps1 に通して候補を検証する。YouTube APIは使わない。
    本番 data-core.js / data-playlists.js は読み取りのみで、変更しない。

  判定項目(ケースごとに指定したものだけを検査する):
    expectCount      候補件数
    expectTopGame    最も高い confidence の候補のゲーム名
    expectTopConf    その候補の confidence
    expectAmbiguous  ambiguousMatch
    expectNotGame    この候補が含まれてはいけないゲーム名
    expectTokens     検出されるべき版語クラス(カンマ区切り、順不同)
    expectNoTokens   検出されてはいけない版語クラス

.PARAMETER Json
  結果をJSONで書き出す先(任意)。

.EXAMPLE
  .\test-matcher.ps1
#>
param(
  [string]$Json
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $PSScriptRoot
$matcher = Join-Path $scriptDir "match-playlist-candidates.ps1"
if (-not (Test-Path $matcher)) { Write-Error "match-playlist-candidates.ps1 が見つかりません: $matcher"; exit 1 }

# ---- テストケース表 ----
$cases = @(
  # --- 版語なし: 従来どおりの一致を壊さない ---
  @{ n = "1. 版語なし 正式名一致";           title = "モンスターハンターライズ";
     expectCount = 1; expectTopGame = "モンスターハンターライズ"; expectTopConf = "HIGH"; expectAmbiguous = $false; expectTokens = "" }
  @{ n = "2. 版語なし 共有aliasは複数候補";   title = "モンハン";
     expectAmbiguous = $true; expectTokens = "" }
  @{ n = "3. 版語なし ナンバリング";          title = "ドラゴンクエストII";
     expectTopGame = "ドラゴンクエストII"; expectTokens = "" }

  # --- 原則A: 拡張名が alias に登録されている場合は正当な根拠として使う ---
  @{ n = "4. 拡張名aliasへ収束(原則C)";       title = "モンハンサンブレイク";
     expectCount = 1; expectTopGame = "モンスターハンターライズ"; expectAmbiguous = $false }
  @{ n = "5. 本編名+拡張名の併記";            title = "モンハンライズ：サンブレイク";
     expectCount = 1; expectTopGame = "モンスターハンターライズ"; expectAmbiguous = $false }
  @{ n = "6. 拡張名のみ";                     title = "サンブレイク";
     expectCount = 1; expectTopGame = "モンスターハンターライズ"; expectAmbiguous = $false }

  # --- 原則A: 版語が正式名に含まれるゲームを優先する ---
  @{ n = "7. HD版を持つゲーム";               title = "ゼルダの伝説 スカイウォードソードHD";
     expectCount = 1; expectTopGame = "ゼルダの伝説 スカイウォードソード HD"; expectTopConf = "HIGH"; expectTokens = "hd" }
  @{ n = "8. Remastered版を持つゲーム";       title = "DARK SOULS REMASTERED";
     expectCount = 1; expectTopGame = "DARK SOULS REMASTERED"; expectTopConf = "HIGH"; expectTokens = "remaster" }
  @{ n = "9. Collectionを持つゲーム";         title = "逆転裁判123 成歩堂セレクション";
     expectCount = 1; expectTopGame = "逆転裁判123 成歩堂セレクション"; expectTopConf = "HIGH" }

  # --- 原則B: 版語があるのにカタログが版を区別していないならHIGHに上げない ---
  @{ n = "10. リメイク版が未登録";            title = "スーパーマリオRPGリメイク";
     expectCount = 1; expectTopGame = "スーパーマリオRPG"; expectTopConf = "MEDIUM"; expectTokens = "remake" }
  @{ n = "11. Remastered版が未登録";          title = "【進行中】テイルズ オブ シンフォニア Remastered";
     expectCount = 1; expectTopGame = "テイルズ オブ シンフォニア"; expectTopConf = "MEDIUM"; expectTokens = "remaster" }

  # --- 誤吸収防止: 短い既存ゲーム名へ短絡しない ---
  @{ n = "12. 短いナンバリングへ短絡しない";  title = "ドラクエIIリメイク";
     expectNotGame = "ドラゴンクエストII"; expectTokens = "remake" }
  @{ n = "13. 集約リメイクへ寄る";            title = "ドラクエⅠ&Ⅱ リメイク";
     expectCount = 1; expectTopGame = "ドラゴンクエストI・II・III HD-2D Remake"; expectNotGame = "ドラゴンクエストII" }

  # --- DLC/拡張は本編へ統合する既存運用を壊さない(原則Bの対象外) ---
  @{ n = "14. DLC語でHIGHを落とさない";       title = "【完結】ゼノブレイド3 DLC";
     expectCount = 1; expectTopGame = "ゼノブレイド3"; expectTopConf = "HIGH"; expectTokens = "dlc" }
  @{ n = "15. 本編+DLC表記";                  title = "Outer Wilds+DLC";
     expectCount = 1; expectTopGame = "Outer Wilds"; expectTopConf = "HIGH"; expectTokens = "dlc" }

  # --- false positive を起こさない ---
  @{ n = "16. DXはブランド名の一部";          title = "beatmania IIDX INFINITAS";
     expectCount = 1; expectTopGame = "beatmania IIDX INFINITAS"; expectTopConf = "HIGH"; expectNoTokens = "dx" }
  @{ n = "17. デラックスは正式名の一部";      title = "星のカービィ スーパーデラックス";
     expectCount = 1; expectTopGame = "星のカービィ スーパーデラックス"; expectTopConf = "HIGH" }
  @{ n = "18. Completeは実況の完結表示";      title = "Cuphead (Complete)";
     expectCount = 1; expectTopGame = "Cuphead"; expectTopConf = "HIGH"; expectNoTokens = "complete" }
  @{ n = "19. Ultimateは正式名の一部";        title = "FallGuys: Ultimate Knockout 👊";
     expectCount = 1; expectTopGame = "Fall Guys"; expectTopConf = "HIGH"; expectNoTokens = "ultimate" }
  @{ n = "20. DDLCからDLCを切り出さない";     title = "Doki Doki Literature Club (DDLC)";
     expectCount = 1; expectTopGame = "Doki Doki Literature Club"; expectTopConf = "HIGH"; expectNoTokens = "dlc" }
  @{ n = "21. コレクションが正式名の一部";    title = "トモダチコレクション 新生活";
     expectCount = 1; expectTopGame = "トモダチコレクション 新生活"; expectTopConf = "HIGH" }

  # --- 定着した短縮カナ表記(ブレワイ)を拾えること ---
  #     alias一致はHIGHに昇格しない仕様のため、期待値は MEDIUM である。
  @{ n = "22. 短縮カナalias 単独";            title = "ブレワイ";
     expectCount = 1; expectTopGame = "ゼルダの伝説 ブレス オブ ザ ワイルド"; expectTopConf = "MEDIUM"; expectAmbiguous = $false }
  @{ n = "23. 短縮カナalias 装飾付き";        title = "【ブレワイ】";
     expectCount = 1; expectTopGame = "ゼルダの伝説 ブレス オブ ザ ワイルド" }
  # 総称game「ゼルダの伝説」も同時に一致するため ambiguous になるが、
  # 正解が候補に含まれること自体が改善点なので、そこを固定する。
  @{ n = "24. 総称名と併記(ambiguous)";       title = "ゼルダの伝説 ブレワイ";
     expectAmbiguous = $true; expectContainsGame = "ゼルダの伝説 ブレス オブ ザ ワイルド" }

  # --- 英字3文字「BOW」はaliasに登録していないため、一般語・人名・別作品名から
  #     切り出されて誤一致しないこと(監査で D 判定にした表記) ---
  @{ n = "25. 未登録の3文字略称は一致しない"; title = "BOW";
     expectCount = 0 }
  @{ n = "26. 一般語Rainbowから切り出さない"; title = "Rainbow";
     expectCount = 0 }
  @{ n = "27. 人名BOWIEから切り出さない";     title = "BOWIE";
     expectCount = 0 }
  @{ n = "28. 一般語BOWMANから切り出さない";  title = "BOWMAN 実況";
     expectCount = 0 }
  @{ n = "29. bowを含む既存gameは自分自身へ"; title = "Rainbow Six Siege";
     expectCount = 1; expectTopGame = "Rainbow Six Siege"; expectTopConf = "HIGH"; expectNotGame = "ゼルダの伝説 ブレス オブ ザ ワイルド" }

  # --- 英字略称 APEX を拾えること。alias一致はHIGHに昇格しないため期待値は MEDIUM ---
  @{ n = "30. 英字略称alias 単独(APEX)";      title = "APEX";
     expectCount = 1; expectTopGame = "Apex Legends"; expectTopConf = "MEDIUM"; expectAmbiguous = $false }
  @{ n = "31. 装飾付きの英字略称";            title = "🔫APEX🔫";
     expectCount = 1; expectTopGame = "Apex Legends" }
  @{ n = "32. 正式名は従来どおりHIGH";        title = "Apex Legends";
     expectCount = 1; expectTopGame = "Apex Legends"; expectTopConf = "HIGH" }
  # 一般英単語の複合語やシーズン表記からは切り出さない(境界ガードの確認)
  @{ n = "33. 複合語から切り出さない";        title = "apexpredator";
     expectCount = 0 }
  @{ n = "34. シーズン表記から切り出さない";  title = "APEXS12";
     expectCount = 0 }

  # --- 定着した略称 プロセカ を拾えること。alias一致はHIGHに昇格しないため期待値は MEDIUM ---
  @{ n = "35. 略称alias を含む通常タイトル";  title = "【音ゲー】プロセカ";
     expectCount = 1; expectTopGame = "プロジェクトセカイ"; expectTopConf = "MEDIUM"; expectAmbiguous = $false }
  @{ n = "36. 略称alias 単独";                title = "プロセカ";
     expectCount = 1; expectTopGame = "プロジェクトセカイ"; expectTopConf = "MEDIUM" }
  @{ n = "37. 正式名は従来どおりHIGH";        title = "プロジェクトセカイ";
     expectCount = 1; expectTopGame = "プロジェクトセカイ"; expectTopConf = "HIGH" }
  @{ n = "38. 英語併記の既存正常表記を壊さない"; title = "Project Sekai・プロジェクトセカイ";
     expectCount = 1; expectTopGame = "プロジェクトセカイ"; expectTopConf = "HIGH" }
  @{ n = "39. 数字が続く場合は切り出さない";  title = "プロセカ2";
     expectCount = 0 }

  # --- 作品略称 ポケモンZA。alias一致はHIGHに昇格しないため期待値は MEDIUM ---
  @{ n = "40. 作品略称alias 単独";            title = "ポケモンZA";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS Z-A"; expectTopConf = "MEDIUM"; expectAmbiguous = $false }
  @{ n = "41. 括弧付き";                      title = "【ポケモンZA】";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS Z-A"; expectTopConf = "MEDIUM" }
  @{ n = "42. ZA単独は切り出さない";          title = "ZA";
     expectCount = 0 }
  @{ n = "43. ポケモンSVには効かない";        title = "ポケモンSV";
     expectNotGame = "Pokémon LEGENDS Z-A" }
  @{ n = "44. アルセウス正式名は従来どおりHIGH"; title = "Pokémon LEGENDS アルセウス";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS アルセウス"; expectTopConf = "HIGH"; expectNotGame = "Pokémon LEGENDS Z-A" }
  @{ n = "45. Z-A正式名は従来どおりHIGH";     title = "Pokémon LEGENDS Z-A";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS Z-A"; expectTopConf = "HIGH" }

  # --- F2: 同じ長さの name と alias が同時に当たる場合、GAMES の並び順に関係なく name として記録する ---
  @{ n = "46. F2 name と alias の正規化結果が同一"; title = "SILENT HILL 2 リメイク";
     expectCount = 1; expectTopGame = "SILENT HILL 2 リメイク"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "47. F2 alias表記でも正規化後が正式名と同一"; title = "SILENT HILL2リメイク";
     expectCount = 1; expectTopGame = "SILENT HILL 2 リメイク"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "48. F2 alias だけの一致は従来どおりMEDIUM"; title = "Silent Hill 2 Remake";
     expectCount = 1; expectTopGame = "SILENT HILL 2 リメイク"; expectTopConf = "MEDIUM"; expectVia = "alias" }

  # --- 作品略称 ポケモンSV。alias一致はHIGHに昇格しないため期待値は MEDIUM ---
  @{ n = "49. 作品略称alias 単独";            title = "ポケモンSV";
     expectCount = 1; expectTopGame = "ポケットモンスター スカーレット・バイオレット"; expectTopConf = "MEDIUM"; expectAmbiguous = $false }
  @{ n = "50. 括弧付き";                      title = "【ポケモンSV】";
     expectCount = 1; expectTopGame = "ポケットモンスター スカーレット・バイオレット"; expectTopConf = "MEDIUM" }
  @{ n = "51. SV単独は切り出さない";          title = "SV";
     expectCount = 0 }
  @{ n = "52. 数字が続く場合は切り出さない";  title = "ポケモンSV2";
     expectCount = 0 }
  # 境界が弱い接尾(漢字が続く)は既存仕様どおりLOWに落とす。ここを広げる変更はしない
  @{ n = "53. 漢字が続く場合はLOW";           title = "ポケモンSV実況";
     expectCount = 1; expectTopGame = "ポケットモンスター スカーレット・バイオレット"; expectTopConf = "LOW" }
  @{ n = "54. ポケモンZAには効かない";        title = "ポケモンZA";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS Z-A"; expectNotGame = "ポケットモンスター スカーレット・バイオレット" }
  @{ n = "55. SV正式名は従来どおりHIGH";      title = "ポケットモンスター スカーレット・バイオレット";
     expectCount = 1; expectTopGame = "ポケットモンスター スカーレット・バイオレット"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "56. 剣盾は従来どおりHIGH";          title = "ポケットモンスター ソード・シールド";
     expectCount = 1; expectTopGame = "ポケットモンスター ソード・シールド"; expectTopConf = "HIGH"; expectNotGame = "ポケットモンスター スカーレット・バイオレット" }

  # --- 作品略称 アルセウス。57-59 は実データにある表記をそのまま使っている ---
  @{ n = "57. 作品略称alias 単独";            title = "アルセウス";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS アルセウス"; expectTopConf = "MEDIUM"; expectAmbiguous = $false }
  @{ n = "58. 和名表記";                      title = "ポケモンレジェンズアルセウス";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS アルセウス"; expectTopConf = "MEDIUM" }
  @{ n = "59. ポケモン+作品名";               title = "ポケモンアルセウス";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS アルセウス"; expectTopConf = "MEDIUM" }
  @{ n = "60. 正式名はaliasに奪われない";     title = "Pokémon LEGENDS アルセウス";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS アルセウス"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "61. 数字が続く場合は切り出さない";  title = "アルセウス2";
     expectCount = 0 }
  # ポケモン個体としての「アルセウス」用法。現在の登録データには実例が無いため合成タイトルで、
  # 「漢字が続く弱い境界はLOWに落ちる(自動確定しない)」という現在の挙動をそのまま固定する。
  @{ n = "62. 個体を指す用法はLOWに落ちる";   title = "アルセウス捕獲";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS アルセウス"; expectTopConf = "LOW" }
  @{ n = "63. ZAはアルセウスへ寄らない";      title = "ポケモンZA";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS Z-A"; expectNotGame = "Pokémon LEGENDS アルセウス" }
  @{ n = "64. SVはアルセウスへ寄らない";      title = "ポケモンSV";
     expectCount = 1; expectTopGame = "ポケットモンスター スカーレット・バイオレット"; expectNotGame = "Pokémon LEGENDS アルセウス" }

  # --- 英語公式名 Genshin Impact。65-67 は実データにある表記をそのまま使っている ---
  @{ n = "65. 英語公式名alias 単独";          title = "Genshin Impact";
     expectCount = 1; expectTopGame = "原神"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "66. 和名と英語公式名の併記";        title = "原神／Genshin Impact";
     expectCount = 1; expectTopGame = "原神"; expectTopConf = "MEDIUM" }
  @{ n = "67. 配信者名が前置された実例";      title = "Layla Plays : Genshin Impact";
     expectCount = 1; expectTopGame = "原神"; expectTopConf = "MEDIUM" }
  # 実データ(リゼ・ヘルエスタ)由来。Genshin単独は拾わない。和名「原神」は2文字のため突き合わせ対象外
  @{ n = "68. Genshin単独は切り出さない";     title = "【原神/Genshin】星と深淵を目指せ";
     expectCount = 0 }
  # 改善⑧で仕様変更: 2文字以下の正式名はタイトル全体一致に限り name 経由の MEDIUM で候補にする
  # (英語alias「Genshin Impact」経由では一致せず、HIGH=import-ready にもならないことを検査する)
  @{ n = "69. 和名のみはタイトル全体一致の name / MEDIUM(alias経由・HIGHにはしない)"; title = "原神";
     expectCount = 1; expectTopGame = "原神"; expectTopConf = "MEDIUM"; expectVia = "name"; expectAmbiguous = $false }
  @{ n = "70. 数字が続く場合は切り出さない";  title = "Genshin Impact2";
     expectCount = 0 }
  # 漢字が続く弱い境界はLOWに落とす既存仕様の固定(ここを広げる変更はしない)
  @{ n = "71. 漢字が続く場合はLOW";           title = "Genshin Impact実況";
     expectCount = 1; expectTopGame = "原神"; expectTopConf = "LOW" }

  # --- 作品略称 ポケモン剣盾。73-74 は実データにある表記をそのまま使っている ---
  @{ n = "72. 作品略称alias 単独";            title = "ポケモン剣盾";
     expectCount = 1; expectTopGame = "ポケットモンスター ソード・シールド"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "73. 括弧付きの実例";                title = "〖ポケモン剣盾〗";
     expectCount = 1; expectTopGame = "ポケットモンスター ソード・シールド"; expectTopConf = "MEDIUM" }
  # DLC は本編gameへ統合する既存運用(原則Bの対象外クラス)を壊さないことの固定
  @{ n = "74. DLC表記の実例";                 title = "ポケモン剣盾+DLC";
     expectCount = 1; expectTopGame = "ポケットモンスター ソード・シールド"; expectTopConf = "MEDIUM"; expectTokens = "dlc" }
  @{ n = "75. 正式名はaliasに奪われない";     title = "ポケットモンスター ソード・シールド";
     expectCount = 1; expectTopGame = "ポケットモンスター ソード・シールド"; expectTopConf = "HIGH"; expectVia = "name" }
  # 実データ(卯月コウ「剣盾ランクマ」)由来。「剣盾」単独は拾わない
  @{ n = "76. 剣盾単独は切り出さない";        title = "剣盾ランクマ";
     expectCount = 0 }
  @{ n = "77. 数字が続く場合は切り出さない";  title = "ポケモン剣盾2";
     expectCount = 0 }
  @{ n = "78. SVは剣盾へ寄らない";            title = "ポケモンSV";
     expectCount = 1; expectTopGame = "ポケットモンスター スカーレット・バイオレット"; expectNotGame = "ポケットモンスター ソード・シールド" }
  @{ n = "79. ZAは剣盾へ寄らない";            title = "ポケモンZA";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS Z-A"; expectNotGame = "ポケットモンスター ソード・シールド" }
  @{ n = "80. アルセウスは剣盾へ寄らない";    title = "Pokémon LEGENDS アルセウス";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS アルセウス"; expectTopConf = "HIGH"; expectNotGame = "ポケットモンスター ソード・シールド" }

  # --- 定着した略称 ツイステ。82-84 は実データにある表記をそのまま使っている ---
  @{ n = "81. 略称alias 単独";                title = "ツイステ";
     expectCount = 1; expectTopGame = "ディズニー ツイステッドワンダーランド"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "82. 副題のみの実例";                title = "ツイステッドワンダーランド";
     expectCount = 1; expectTopGame = "ディズニー ツイステッドワンダーランド"; expectTopConf = "MEDIUM" }
  @{ n = "83. 括弧内に略称がある実例";        title = "Ser.魔道士の「ツイステ」";
     expectCount = 1; expectTopGame = "ディズニー ツイステッドワンダーランド"; expectTopConf = "MEDIUM" }
  @{ n = "84. 英語名との併記の実例";          title = "Twisted Wonderland・ツイステ (w/ Elira)";
     expectCount = 1; expectTopGame = "ディズニー ツイステッドワンダーランド"; expectTopConf = "MEDIUM" }
  @{ n = "85. 正式名はaliasに奪われない";     title = "ディズニー ツイステッドワンダーランド";
     expectCount = 1; expectTopGame = "ディズニー ツイステッドワンダーランド"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "86. 途中までの文字列は拾わない";    title = "ツイス";
     expectCount = 0 }
  @{ n = "87. 数字が続く場合は切り出さない";  title = "ツイステ2";
     expectCount = 0 }
  # アニメ同時視聴は既存の非ゲーム語ルールでLOWに落ちる。現在の挙動を固定する
  @{ n = "88. アニメ同時視聴はLOW";           title = "ツイステアニメ同時視聴";
     expectCount = 1; expectTopGame = "ディズニー ツイステッドワンダーランド"; expectTopConf = "LOW" }

  # --- 英語公式名 LOST JUDGMENT。90-92 は実データにある表記をそのまま使っている ---
  @{ n = "89. 英語公式名alias 単独";          title = "LOST JUDGMENT";
     expectCount = 1; expectTopGame = "LOST JUDGMENT:裁かれざる記憶"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "90. 記号付きの実例";                title = "【完結】⚖LOST JUDGMENT⚖";
     expectCount = 1; expectTopGame = "LOST JUDGMENT:裁かれざる記憶"; expectTopConf = "MEDIUM" }
  # 正式名は「:」区切り。実データには空白区切りの表記があり、name一致せずalias一致になる
  @{ n = "91. 空白区切りの副題つき実例";      title = "【完結】LOST JUDGMENT 裁かれざる記憶";
     expectCount = 1; expectTopGame = "LOST JUDGMENT:裁かれざる記憶"; expectTopConf = "MEDIUM" }
  @{ n = "92. 英題併記の実例";                title = "🏫LOST JUDGMENT 裁かれざる記憶：Lost Judgment：完結🏫";
     expectCount = 1; expectTopGame = "LOST JUDGMENT:裁かれざる記憶"; expectTopConf = "MEDIUM" }
  @{ n = "93. 正式名はaliasに奪われない";     title = "LOST JUDGMENT:裁かれざる記憶";
     expectCount = 1; expectTopGame = "LOST JUDGMENT:裁かれざる記憶"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "94. 姉妹作の正式名は従来どおりHIGH"; title = "JUDGE EYES:死神の遺言";
     expectCount = 1; expectTopGame = "JUDGE EYES:死神の遺言"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "LOST JUDGMENT:裁かれざる記憶" }
  @{ n = "95. JUDGMENT単独は切り出さない";    title = "JUDGMENT";
     expectCount = 0 }
  @{ n = "96. 英字が続く場合は切り出さない";  title = "LOST JUDGMENT Remastered";
     expectCount = 0 }
  @{ n = "97. 数字が続く場合は切り出さない";  title = "LOST JUDGMENT2";
     expectCount = 0 }

  # --- 英語公式名 JUDGE EYES。99-101 は実データにある表記をそのまま使っている ---
  @{ n = "98. 英語公式名alias 単独";          title = "JUDGE EYES";
     expectCount = 1; expectTopGame = "JUDGE EYES:死神の遺言"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  # 正式名は「:」区切り。実データには空白区切りの表記があり、name一致せずalias一致になる
  @{ n = "99. 空白区切りの副題つき実例";      title = "【🦋完結】JUDGE EYES 死神の遺言";
     expectCount = 1; expectTopGame = "JUDGE EYES:死神の遺言"; expectTopConf = "MEDIUM" }
  @{ n = "100. VTuber名が前置された実例";     title = "月ノ美兎のJUDGE EYES 死神の遺言";
     expectCount = 1; expectTopGame = "JUDGE EYES:死神の遺言"; expectTopConf = "MEDIUM" }
  # 全角空白で区切られ漢字が続く実例。弱い境界でLOWに落ちる現在の挙動を固定する
  @{ n = "101. 漢字が続く実例はLOW";          title = "JUDGE　EYES実況";
     expectCount = 1; expectTopGame = "JUDGE EYES:死神の遺言"; expectTopConf = "LOW" }
  @{ n = "102. 正式名はaliasに奪われない";    title = "JUDGE EYES:死神の遺言";
     expectCount = 1; expectTopGame = "JUDGE EYES:死神の遺言"; expectTopConf = "HIGH"; expectVia = "name" }
  # Remastered は同一作品の再発売。既存どおり name 一致の MEDIUM(原則Bのキャップ)を保つ
  @{ n = "103. Remastered表記の実例";         title = "🔎JUDGE EYES：死神の遺言 Remastered：本編完結🔎";
     expectCount = 1; expectTopGame = "JUDGE EYES:死神の遺言"; expectTopConf = "MEDIUM"; expectVia = "name" }
  @{ n = "104. JUDGE単独は切り出さない";      title = "JUDGE";
     expectCount = 0 }
  @{ n = "105. EYES単独は切り出さない";       title = "EYES";
     expectCount = 0 }
  @{ n = "106. 数字が続く場合は切り出さない"; title = "JUDGE EYES2";
     expectCount = 0 }
  @{ n = "107. 姉妹作は寄らない";             title = "LOST JUDGMENT";
     expectCount = 1; expectTopGame = "LOST JUDGMENT:裁かれざる記憶"; expectNotGame = "JUDGE EYES:死神の遺言" }
  @{ n = "108. 姉妹作の正式名も寄らない";     title = "LOST JUDGMENT:裁かれざる記憶";
     expectCount = 1; expectTopGame = "LOST JUDGMENT:裁かれざる記憶"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "JUDGE EYES:死神の遺言" }

  # --- 版を含む略称 ドラクエ11S。110-112 は実データにある表記をそのまま使っている ---
  @{ n = "109. 版つき略称alias 単独";         title = "ドラクエ11S";
     expectCount = 1; expectTopGame = "ドラゴンクエストXI S 過ぎ去りし時を求めて"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "110. 記号付きの実例";               title = "▶完結◀ドラクエ11S💙";
     expectCount = 1; expectTopGame = "ドラゴンクエストXI S 過ぎ去りし時を求めて"; expectTopConf = "MEDIUM" }
  @{ n = "111. 小文字表記の実例";             title = "ドラクエ11s";
     expectCount = 1; expectTopGame = "ドラゴンクエストXI S 過ぎ去りし時を求めて"; expectTopConf = "MEDIUM" }
  # 漢字が直前に来る弱い境界はLOWに落ちる。実データ(猫又おかゆ)の挙動をそのまま固定する
  @{ n = "112. 漢字が直前に来る実例はLOW";    title = "深夜ドラクエ11S🍙";
     expectCount = 1; expectTopGame = "ドラゴンクエストXI S 過ぎ去りし時を求めて"; expectTopConf = "LOW" }
  @{ n = "113. 括弧付き";                     title = "【ドラクエ11S】";
     expectCount = 1; expectTopGame = "ドラゴンクエストXI S 過ぎ去りし時を求めて"; expectTopConf = "MEDIUM" }
  @{ n = "114. 無印版は切り出さない";         title = "ドラクエ11";
     expectCount = 0 }
  @{ n = "115. 数字が続く場合は切り出さない"; title = "ドラクエ11S2";
     expectCount = 0 }
  @{ n = "116. 他ナンバリングは切り出さない"; title = "ドラクエ3";
     expectCount = 0 }
  # 正式名の一部だけでは本作へ寄らない(既存の「ドラゴンクエスト」一致のまま)
  @{ n = "117. 正式名の一部は本作へ寄らない"; title = "ドラゴンクエストXI S";
     expectCount = 1; expectTopGame = "ドラゴンクエスト"; expectNotGame = "ドラゴンクエストXI S 過ぎ去りし時を求めて" }
  @{ n = "118. 正式名は従来どおりの候補";     title = "ドラゴンクエストXI S 過ぎ去りし時を求めて";
     expectCount = 2; expectContainsGame = "ドラゴンクエストXI S 過ぎ去りし時を求めて"; expectAmbiguous = $true }

  # --- 外伝作品の略称 龍が如く7外伝。120-121 は実データにある表記をそのまま使っている ---
  @{ n = "119. 外伝略称alias 単独";           title = "龍が如く7外伝";
     expectCount = 1; expectTopGame = "龍が如く7外伝 名を消した男"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "120. 全角数字+空白の実例";          title = "龍が如く７ 外伝";
     expectCount = 1; expectTopGame = "龍が如く7外伝 名を消した男"; expectTopConf = "MEDIUM" }
  @{ n = "121. 副題を波ダッシュで繋いだ実例"; title = "龍が如く7外伝～名を消した男～🐉【完結】";
     expectCount = 1; expectTopGame = "龍が如く7外伝 名を消した男"; expectTopConf = "MEDIUM" }
  @{ n = "122. 正式名はaliasに奪われない";    title = "龍が如く7外伝 名を消した男";
     expectCount = 1; expectTopGame = "龍が如く7外伝 名を消した男"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「外伝aliasが本編・シリーズへ広がらない」ことの固定 ---
  @{ n = "123. 本編7は切り出さない";          title = "龍が如く7";
     expectCount = 0 }
  @{ n = "124. 本編7の正式名は従来どおり";    title = "龍が如く7 光と闇の行方";
     expectCount = 1; expectTopGame = "龍が如く7 光と闇の行方"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "龍が如く7外伝 名を消した男" }
  @{ n = "125. 8は従来どおり";                title = "龍が如く8";
     expectCount = 1; expectTopGame = "龍が如く8"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "龍が如く7外伝 名を消した男" }
  # 実データに3件ある「龍が如く8外伝」。8側のLOWのまま、7外伝へは寄らない
  @{ n = "126. 8外伝は7外伝へ寄らない";       title = "龍が如く8外伝";
     expectCount = 1; expectTopGame = "龍が如く8"; expectTopConf = "LOW"; expectNotGame = "龍が如く7外伝 名を消した男" }
  @{ n = "127. シリーズ1作目は従来どおり";    title = "龍が如く";
     expectCount = 1; expectTopGame = "龍が如く"; expectTopConf = "MEDIUM"; expectNotGame = "龍が如く7外伝 名を消した男" }
  @{ n = "128. 龍が如く外伝は寄らない";       title = "龍が如く外伝";
     expectCount = 1; expectTopGame = "龍が如く"; expectTopConf = "LOW"; expectNotGame = "龍が如く7外伝 名を消した男" }
  @{ n = "129. 数字が続く場合は切り出さない"; title = "龍が如く7外伝2";
     expectCount = 0 }

  # --- ナンバリング略称 ARMORED CORE VI。130-133 は実データにある表記をそのまま使っている ---
  @{ n = "130. ナンバリング略称alias 単独";  title = "ARMORED CORE VI";
     expectCount = 1; expectTopGame = "ARMORED CORE VI FIRES OF RUBICON"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "131. 墨付き括弧・装飾付きの実例";  title = "🎮【完結】ARMORED CORE VI";
     expectCount = 1; expectTopGame = "ARMORED CORE VI FIRES OF RUBICON"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "132. 大小文字混在の実例";          title = "Armored Core VI";
     expectCount = 1; expectTopGame = "ARMORED CORE VI FIRES OF RUBICON"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "133. 正式名はaliasに奪われない";   title = "🤍ARMORED CORE VI FIRES OF RUBICON │AC6";
     expectCount = 1; expectTopGame = "ARMORED CORE VI FIRES OF RUBICON"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "134. 実況付き";                    title = "ARMORED CORE VI 実況";
     expectCount = 1; expectTopGame = "ARMORED CORE VI FIRES OF RUBICON"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  # --- ここから下は「VI aliasが隣接ナンバリング・派生語へ広がらない」ことの固定 ---
  @{ n = "135. Vは切り出さない";             title = "ARMORED CORE V";
     expectCount = 0 }
  @{ n = "136. VIIは切り出さない";           title = "ARMORED CORE VII";
     expectCount = 0 }
  @{ n = "137. IVは切り出さない";            title = "ARMORED CORE IV";
     expectCount = 0 }
  @{ n = "138. IIIは切り出さない";           title = "ARMORED CORE III";
     expectCount = 0 }
  @{ n = "139. IIは切り出さない";            title = "ARMORED CORE II";
     expectCount = 0 }
  @{ n = "140. VIIIは切り出さない";          title = "ARMORED CORE VIII";
     expectCount = 0 }
  @{ n = "141. 英単語が続く場合は切り出さない"; title = "ARMORED CORE VI Online";
     expectCount = 0 }
  @{ n = "142. 4は従来どおり";               title = "ARMORED CORE 4";
     expectCount = 1; expectTopGame = "ARMORED CORE 4"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "ARMORED CORE VI FIRES OF RUBICON" }
  @{ n = "143. for Answerは従来どおり";      title = "ARMORED CORE for Answer";
     expectCount = 1; expectTopGame = "ARMORED CORE for Answer"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "ARMORED CORE VI FIRES OF RUBICON" }

  # --- 中黒なし表記 ホグワーツレガシー。145 は実データにある表記をそのまま使っている ---
  @{ n = "144. 中黒なし表記alias 単独";      title = "ホグワーツレガシー";
     expectCount = 1; expectTopGame = "ホグワーツ・レガシー"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "145. 完結タグ付きの実例";          title = "【完結】ホグワーツレガシー";
     expectCount = 1; expectTopGame = "ホグワーツ・レガシー"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "146. 正式名はaliasに奪われない";   title = "ホグワーツ・レガシー";
     expectCount = 1; expectTopGame = "ホグワーツ・レガシー"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "147. 正式名と併記でも降格しない";  title = "ホグワーツ・レガシー / ホグワーツレガシー";
     expectCount = 1; expectTopGame = "ホグワーツ・レガシー"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasが続編の数字表記・英題・別作品へ広がらない」ことの固定 ---
  @{ n = "148. 続編の数字表記は切り出さない"; title = "ホグワーツレガシー2";
     expectCount = 0 }
  @{ n = "149. 空白+数字も切り出さない";     title = "ホグワーツレガシー 2";
     expectCount = 0 }
  @{ n = "150. 英題の続編は従来どおり";      title = "Hogwarts Legacy 2";
     expectCount = 0 }
  @{ n = "151. 別作品は従来どおり";          title = "ホグワーツミステリー";
     expectCount = 0 }

  # --- ナンバリング略称 龍が如く0。152-154 は実データにある表記をそのまま使っている ---
  @{ n = "152. ナンバリング略称alias 単独";  title = "龍が如く0";
     expectCount = 1; expectTopGame = "龍が如く0 誓いの場所"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "153. 全角数字の実例";              title = "🍑龍が如く０🍑";
     expectCount = 1; expectTopGame = "龍が如く0 誓いの場所"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "154. 空白+全角数字の実例";         title = "龍が如く ０";
     expectCount = 1; expectTopGame = "龍が如く0 誓いの場所"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "155. 正式名はaliasに奪われない";   title = "龍が如く0 誓いの場所";
     expectCount = 1; expectTopGame = "龍が如く0 誓いの場所"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「0 aliasが他ナンバリング・数字違いへ広がらない」ことの固定 ---
  @{ n = "156. 1作目は従来どおり";           title = "龍が如く";
     expectCount = 1; expectTopGame = "龍が如く"; expectTopConf = "MEDIUM"; expectVia = "name"; expectNotGame = "龍が如く0 誓いの場所" }
  @{ n = "157. 8は従来どおり";               title = "龍が如く8";
     expectCount = 1; expectTopGame = "龍が如く8"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "龍が如く0 誓いの場所" }
  @{ n = "158. 7外伝は従来どおり";           title = "龍が如く7外伝";
     expectCount = 1; expectTopGame = "龍が如く7外伝 名を消した男"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectNotGame = "龍が如く0 誓いの場所" }
  @{ n = "159. 数字が続く場合は切り出さない"; title = "龍が如く02";
     expectCount = 0 }
  @{ n = "160. 10は切り出さない";            title = "龍が如く10";
     expectCount = 0 }

  # --- 「スーパー」省略の略称 マリオメーカー2。162-163 は実データにある表記をそのまま使っている ---
  @{ n = "161. 略称alias 単独";              title = "マリオメーカー2";
     expectCount = 1; expectTopGame = "スーパーマリオメーカー2"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "162. 全角数字+実況の実例";         title = "マリオメーカー２　実況プレイ";
     expectCount = 1; expectTopGame = "スーパーマリオメーカー2"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "163. 括弧付きの実例";              title = "【マリオメーカー2】まずは腕試しなのだ！";
     expectCount = 1; expectTopGame = "スーパーマリオメーカー2"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "164. 正式名はaliasに奪われない";   title = "スーパーマリオメーカー2";
     expectCount = 1; expectTopGame = "スーパーマリオメーカー2"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasが数字違い・無印・別のマリオ作品へ広がらない」ことの固定 ---
  @{ n = "165. 無印は切り出さない";          title = "マリオメーカー";
     expectCount = 0 }
  @{ n = "166. 3は切り出さない";             title = "マリオメーカー3";
     expectCount = 0 }
  @{ n = "167. 数字が続く場合は切り出さない"; title = "マリオメーカー20";
     expectCount = 0 }
  @{ n = "168. 別のマリオ作品は従来どおり";  title = "マリオカート8 デラックス";
     expectCount = 1; expectTopGame = "マリオカート8 デラックス"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "スーパーマリオメーカー2" }

  # --- 正式表記寄りの略称 ドラゴンクエスト11S。170-171 は実データにある表記をそのまま使っている ---
  @{ n = "169. 略称alias 単独";              title = "ドラゴンクエスト11S";
     expectCount = 1; expectTopGame = "ドラゴンクエストXI S 過ぎ去りし時を求めて"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "170. 墨付き括弧・英字略称併記の実例"; title = "【ドラゴンクエスト11S/DQ11S】";
     expectCount = 1; expectTopGame = "ドラゴンクエストXI S 過ぎ去りし時を求めて"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "171. 小文字 s の実例";             title = "ドラゴンクエスト11s";
     expectCount = 1; expectTopGame = "ドラゴンクエストXI S 過ぎ去りし時を求めて"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "172. 実況付き";                    title = "ドラゴンクエスト11S 実況";
     expectCount = 1; expectTopGame = "ドラゴンクエストXI S 過ぎ去りし時を求めて"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  # 正式名は従来どおり(シリーズ名「ドラゴンクエスト」と並ぶ曖昧候補のまま。aliasに奪われない)
  @{ n = "173. 正式名は従来どおり";          title = "ドラゴンクエストXI S 過ぎ去りし時を求めて";
     expectCount = 2; expectContainsGame = "ドラゴンクエストXI S 過ぎ去りし時を求めて"; expectAmbiguous = $true }
  # --- ここから下は「aliasが S なし・他ナンバリング・英単語付きへ広がらない」ことの固定 ---
  @{ n = "174. S なしは切り出さない";        title = "ドラゴンクエスト11";
     expectCount = 0 }
  @{ n = "175. 12は切り出さない";            title = "ドラゴンクエスト12";
     expectCount = 0 }
  @{ n = "176. 数字が続く場合は切り出さない"; title = "ドラゴンクエスト11S2";
     expectCount = 0 }
  @{ n = "177. 英単語が続く場合は切り出さない"; title = "ドラゴンクエスト11S Switch";
     expectCount = 0 }

  # --- ハイフンなし表記 キャプテン翼 RISE OF NEW CHAMPIONS。179-180 は実データにある表記をそのまま使っている ---
  @{ n = "178. ハイフンなし表記alias 単独";  title = "キャプテン翼 RISE OF NEW CHAMPIONS";
     expectCount = 1; expectTopGame = "キャプテン翼 -RISE OF NEW CHAMPIONS-"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "179. 絵文字付きの実例";            title = "⚽キャプテン翼 RISE OF NEW CHAMPIONS⚽";
     expectCount = 1; expectTopGame = "キャプテン翼 -RISE OF NEW CHAMPIONS-"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "180. 英題併記の実例";              title = "⚽キャプテン翼 RISE OF NEW CHAMPIONS：Captain Tsubasa: Rise of New Champions：一旦完結⚽";
     expectCount = 1; expectTopGame = "キャプテン翼 -RISE OF NEW CHAMPIONS-"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "181. 正式名はaliasに奪われない";   title = "キャプテン翼 -RISE OF NEW CHAMPIONS-";
     expectCount = 1; expectTopGame = "キャプテン翼 -RISE OF NEW CHAMPIONS-"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasが2作目・シリーズ名・英単語付きへ広がらない」ことの固定 ---
  @{ n = "182. 2作目は従来どおり";           title = "キャプテン翼２ WORLD FIGHTERS";
     expectCount = 1; expectTopGame = "キャプテン翼2 WORLD FIGHTERS"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "キャプテン翼 -RISE OF NEW CHAMPIONS-" }
  @{ n = "183. キャプテン翼だけでは切り出さない"; title = "キャプテン翼";
     expectCount = 0 }
  @{ n = "184. 数字が続く場合は切り出さない"; title = "キャプテン翼 RISE OF NEW CHAMPIONS2";
     expectCount = 0 }
  @{ n = "185. 英単語が続く場合は切り出さない"; title = "キャプテン翼 RISE OF NEW CHAMPIONS Remastered";
     expectCount = 0 }

  # --- コロンなし表記 モンスターハンターワールド。187-188 は実データにある表記をそのまま使っている ---
  @{ n = "186. コロンなし表記alias 単独";    title = "モンスターハンターワールド";
     expectCount = 1; expectTopGame = "モンスターハンター：ワールド"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "187. 全角空白+実況の実例";         title = "モンスターハンターワールド　実況プレイ";
     expectCount = 1; expectTopGame = "モンスターハンター：ワールド"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "188. 拡張コンテンツ併記の実例";    title = "🦖モンスターハンターワールド：アイスボーン🧊";
     expectCount = 1; expectTopGame = "モンスターハンター：ワールド"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "189. 正式名はaliasに奪われない";   title = "モンスターハンター：ワールド";
     expectCount = 1; expectTopGame = "モンスターハンター：ワールド"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasがシリーズ他作品・シリーズ名・数字違いへ広がらない」ことの固定 ---
  @{ n = "190. ワイルズは従来どおり";        title = "モンスターハンターワイルズ";
     expectCount = 1; expectTopGame = "モンスターハンターワイルズ"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "モンスターハンター：ワールド" }
  @{ n = "191. ライズは従来どおり";          title = "モンスターハンターライズ";
     expectCount = 1; expectTopGame = "モンスターハンターライズ"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "モンスターハンター：ワールド" }
  @{ n = "192. シリーズ名だけでは切り出さない"; title = "モンスターハンター";
     expectCount = 0 }
  @{ n = "193. 数字が続く場合は切り出さない"; title = "モンスターハンターワールド2";
     expectCount = 0 }

  # --- 英題表記 Pokémon Legends: Z-A。194 は実データにある表記をそのまま使っている ---
  @{ n = "194. 英題表記alias 単独";          title = "Pokémon Legends: Z-A";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS Z-A"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "195. 実況付き";                    title = "Pokémon Legends: Z-A 実況";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS Z-A"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "196. 正式名はaliasに奪われない";   title = "Pokémon LEGENDS Z-A";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS Z-A"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasが é なし・アルセウス・英単語付き・数字付きへ広がらない」ことの固定 ---
  @{ n = "197. é なし表記は切り出さない";    title = "Pokemon Legends: Z-A";
     expectCount = 0 }
  @{ n = "198. アルセウス英題は切り出さない"; title = "Pokémon Legends: Arceus";
     expectCount = 0 }
  @{ n = "199. 英単語が続く場合は切り出さない"; title = "Pokémon Legends: Z-A DLC";
     expectCount = 0 }
  @{ n = "200. 数字が続く場合は切り出さない"; title = "Pokémon Legends: Z-A2";
     expectCount = 0 }

  # --- 空白・コロンなし表記 バイオハザードRE2。202-203 は実データにある表記をそのまま使っている ---
  @{ n = "201. 空白・コロンなし表記alias 単独"; title = "バイオハザードRE2";
     expectCount = 1; expectTopGame = "バイオハザード RE:2"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "202. 小文字 e の実例";             title = "バイオハザードRe2🧟‍♂️";
     expectCount = 1; expectTopGame = "バイオハザード RE:2"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "203. 全角空白+実況の実例";         title = "バイオハザードRE2　実況プレイ";
     expectCount = 1; expectTopGame = "バイオハザード RE:2"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "204. 正式名はaliasに奪われない";   title = "バイオハザード RE:2";
     expectCount = 1; expectTopGame = "バイオハザード RE:2"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "205. 正式名と併記でも降格しない";  title = "バイオハザードRE2 / バイオハザード RE:2";
     expectCount = 1; expectTopGame = "バイオハザード RE:2"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasが RE3・無印2・英字表記・数字違いへ広がらない」ことの固定 ---
  @{ n = "206. RE3は切り出さない";           title = "バイオハザードRE3";
     expectNotGame = "バイオハザード RE:2" }
  @{ n = "207. 無印2は切り出さない";         title = "バイオハザード2";
     expectCount = 0 }
  @{ n = "208. 数字が続く場合は切り出さない"; title = "バイオハザードRE20";
     expectCount = 0 }
  @{ n = "209. 英字表記は対象外";            title = "BIOHAZARD RE2";
     expectCount = 0 }

  # --- 全角コロンなし表記 崩壊スターレイル。211 は実データにある表記をそのまま使っている ---
  @{ n = "210. 全角コロンなし表記alias 単独"; title = "崩壊スターレイル";
     expectCount = 1; expectTopGame = "崩壊：スターレイル"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "211. 絵文字付きの実例";            title = "🎮崩壊スターレイル";
     expectCount = 1; expectTopGame = "崩壊：スターレイル"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "212. 正式名はaliasに奪われない";   title = "崩壊：スターレイル";
     expectCount = 1; expectTopGame = "崩壊：スターレイル"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "213. 正式名と併記でも降格しない";  title = "崩壊：スターレイル【ゲーム実況/崩壊スターレイル】";
     expectCount = 1; expectTopGame = "崩壊：スターレイル"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasが崩壊3rd・短い語・英題・数字違いへ広がらない」ことの固定 ---
  @{ n = "214. 崩壊3rdは従来どおり";         title = "崩壊3rd";
     expectCount = 1; expectTopGame = "崩壊3rd"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "崩壊：スターレイル" }
  @{ n = "215. スターレイルだけでは切り出さない"; title = "スターレイル";
     expectCount = 0 }
  @{ n = "216. 英題は対象外";                title = "Honkai: Star Rail";
     expectCount = 0 }
  @{ n = "217. 数字が続く場合は切り出さない"; title = "崩壊スターレイル2";
     expectCount = 0 }

  # --- 空白・コロンなし表記 バイオハザードRE3。219-220 は実データにある表記をそのまま使っている ---
  @{ n = "218. 空白・コロンなし表記alias 単独"; title = "バイオハザードRE3";
     expectCount = 1; expectTopGame = "バイオハザード RE:3"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "219. 小文字 e の実例";             title = "バイオハザードRe3🧟";
     expectCount = 1; expectTopGame = "バイオハザード RE:3"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "220. 括弧+実況の実例";             title = "【バイオハザードRE3】実況";
     expectCount = 1; expectTopGame = "バイオハザード RE:3"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "221. 正式名はaliasに奪われない";   title = "バイオハザード RE:3";
     expectCount = 1; expectTopGame = "バイオハザード RE:3"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "222. 正式名と併記でも降格しない";  title = "バイオハザードRE3 / バイオハザード RE:3";
     expectCount = 1; expectTopGame = "バイオハザード RE:3"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasが RE2・無印3・英字表記・数字違いへ広がらない」ことの固定 ---
  @{ n = "223. RE2は既存aliasどおり";        title = "バイオハザードRE2";
     expectCount = 1; expectTopGame = "バイオハザード RE:2"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectNotGame = "バイオハザード RE:3" }
  @{ n = "224. 無印3は切り出さない";         title = "バイオハザード3";
     expectCount = 0 }
  @{ n = "225. 数字が続く場合は切り出さない"; title = "バイオハザードRE30";
     expectCount = 0 }
  @{ n = "226. 英字表記は対象外";            title = "BIOHAZARD RE3";
     expectCount = 0 }

  # --- コロンなし表記 NieRAutomata。227 は実データにある表記をそのまま使っている ---
  @{ n = "227. コロンなし表記aliasの実例";   title = "NieRAutomata【完結】";
     expectCount = 1; expectTopGame = "NieR:Automata"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "228. 小文字表記";                  title = "nierautomata";
     expectCount = 1; expectTopGame = "NieR:Automata"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "229. 空白表記";                    title = "NieR Automata 実況";
     expectCount = 1; expectTopGame = "NieR:Automata"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "230. 正式名はaliasに奪われない";   title = "NieR:Automata";
     expectCount = 1; expectTopGame = "NieR:Automata"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "231. 正式名と併記でも降格しない";  title = "NieRAutomata / NieR:Automata";
     expectCount = 1; expectTopGame = "NieR:Automata"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasが別作品・部分語・数字/英字が続く形へ広がらない」ことの固定 ---
  @{ n = "232. 別作品Replicantは自作品へ";   title = "NieR Replicant";
     expectCount = 1; expectTopGame = "NieR Replicant"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "NieR:Automata" }
  @{ n = "233. 数字が続く場合は切り出さない"; title = "NieRAutomata2";
     expectCount = 0 }
  @{ n = "234. 英字が続く場合は切り出さない"; title = "NieRAutomataOnline";
     expectCount = 0 }
  @{ n = "235. カナ表記は対象外";            title = "ニーアオートマタ　実況プレイ";
     expectCount = 0 }

  # --- 「ら」抜き表記 ほの暮しの庭。236-238 は実データにある表記をそのまま使っている ---
  @{ n = "236. ら抜き表記alias 単独";        title = "ほの暮しの庭";
     expectCount = 1; expectTopGame = "ほの暮らしの庭"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "237. 括弧+実況の実例";             title = "【ほの暮しの庭】実況プレイ";
     expectCount = 1; expectTopGame = "ほの暮らしの庭"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "238. 絵文字付きの実例";            title = "ほの暮しの庭🌱";
     expectCount = 1; expectTopGame = "ほの暮らしの庭"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "239. 正式名はaliasに奪われない";   title = "ほの暮らしの庭";
     expectCount = 1; expectTopGame = "ほの暮らしの庭"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "240. 正式名と併記でも降格しない";  title = "ほの暮しの庭 / ほの暮らしの庭";
     expectCount = 1; expectTopGame = "ほの暮らしの庭"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasが部分語・数字違い・別語へ広がらない」ことの固定 ---
  @{ n = "241. 部分語は切り出さない";         title = "暮しの庭";
     expectCount = 0 }
  @{ n = "242. 数字が続く場合は切り出さない"; title = "ほの暮しの庭2";
     expectCount = 0 }
  @{ n = "243. 別語は切り出さない";           title = "ほのぼの暮しの庭";
     expectCount = 0 }
  @{ n = "244. かな表記は対象外";            title = "ほのくらしのにわ";
     expectCount = 0 }

  # --- コロンなし表記 ARK survival evolved。245-247 は実データにある表記をそのまま使っている ---
  @{ n = "245. コロンなし表記alias 単独";    title = "ARK survival evolved";
     expectCount = 1; expectTopGame = "ARK: Survival Evolved"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "246. 大小文字ゆれの実例";          title = "Ark Survival Evolved 【にじさんじ鯖】Crystal Isles";
     expectCount = 1; expectTopGame = "ARK: Survival Evolved"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "247. 括弧が続く実例";              title = "ARK survival evolved【にじさんじ鯖】The Island";
     expectCount = 1; expectTopGame = "ARK: Survival Evolved"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "248. 正式名はaliasに奪われない";   title = "ARK: Survival Evolved";
     expectCount = 1; expectTopGame = "ARK: Survival Evolved"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "249. 正式名と併記でも降格しない";  title = "ARK survival evolved / ARK: Survival Evolved";
     expectCount = 1; expectTopGame = "ARK: Survival Evolved"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasが別作品・部分語・英数字が続く形へ広がらない」ことの固定 ---
  @{ n = "250. 別作品Ascendedは自作品へ";    title = "ARK: Survival Ascended";
     expectCount = 1; expectTopGame = "ARK: Survival Ascended"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "ARK: Survival Evolved" }
  @{ n = "251. 数字が続く場合は切り出さない"; title = "ARK survival evolved2";
     expectCount = 0 }
  @{ n = "252. 英単語が続く場合は切り出さない"; title = "ARK survival evolved Aberration";
     expectCount = 0 }
  @{ n = "253. 部分語は切り出さない";         title = "survival evolved";
     expectCount = 0 }

  # --- 中黒なし表記 クロノトリガー。254-256 は実データにある表記をそのまま使っている ---
  @{ n = "254. 中黒なし表記alias 単独";      title = "クロノトリガー";
     expectCount = 1; expectTopGame = "クロノ・トリガー"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "255. 絵文字付きの実例";            title = "クロノトリガー🐸";
     expectCount = 1; expectTopGame = "クロノ・トリガー"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "256. 括弧+実況の実例";             title = "【クロノトリガー】実況プレイ";
     expectCount = 1; expectTopGame = "クロノ・トリガー"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  # 正式名は name 判定のまま(このゲームは合本登録の一部でもあるため HIGH には昇格しない既存仕様)
  @{ n = "257. 正式名はaliasに奪われない";   title = "クロノ・トリガー";
     expectCount = 1; expectTopGame = "クロノ・トリガー"; expectVia = "name" }
  @{ n = "258. 正式名と併記でも name のまま"; title = "クロノトリガー / クロノ・トリガー";
     expectCount = 1; expectTopGame = "クロノ・トリガー"; expectVia = "name" }
  # --- ここから下は「aliasが別作品・数字違いへ広がらない」ことの固定 ---
  @{ n = "259. 数字が続く場合は切り出さない"; title = "クロノトリガー2";
     expectCount = 0 }
  @{ n = "260. 別作品クロノクロスは対象外";  title = "クロノクロス";
     expectCount = 0 }
  @{ n = "261. 別作品クロノアは対象外";      title = "クロノア";
     expectCount = 0 }
  @{ n = "262. 英題は対象外";                title = "CHRONO TRIGGER";
     expectCount = 0 }

  # --- 末尾ピリオドなし表記 R.E.P.O。263-264 は実データにある表記をそのまま使っている ---
  @{ n = "263. ピリオドなし表記alias 単独";  title = "R.E.P.O";
     expectCount = 1; expectTopGame = "R.E.P.O."; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "264. 括弧付きの実例";              title = "【R.E.P.O】";
     expectCount = 1; expectTopGame = "R.E.P.O."; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "265. 正式名はaliasに奪われない";   title = "R.E.P.O.";
     expectCount = 1; expectTopGame = "R.E.P.O."; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "266. 正式名と併記でも降格しない";  title = "R.E.P.O / R.E.P.O.";
     expectCount = 1; expectTopGame = "R.E.P.O."; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasが短縮形・英数字が続く形へ広がらない」ことの固定 ---
  @{ n = "267. ピリオドなしREPOは対象外";    title = "REPO";
     expectCount = 0 }
  @{ n = "268. 数字が続く場合は切り出さない"; title = "R.E.P.O2";
     expectCount = 0 }
  @{ n = "269. 英字が続く場合は切り出さない"; title = "R.E.P.OX";
     expectCount = 0 }
  @{ n = "270. 似た英単語は対象外";          title = "Repo Man";
     expectCount = 0 }

  # --- 長音・空白なし表記 ウマ娘プリティダービー。271-272 は実データにある表記をそのまま使っている ---
  @{ n = "271. 絵文字付きの実例";            title = "🥕ウマ娘プリティダービー🥕";
     expectCount = 1; expectTopGame = "ウマ娘 プリティーダービー"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "272. 空白ありの実例";              title = "ウマ娘 プリティダービー";
     expectCount = 1; expectTopGame = "ウマ娘 プリティーダービー"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "273. 正式名はaliasに奪われない";   title = "ウマ娘 プリティーダービー";
     expectCount = 1; expectTopGame = "ウマ娘 プリティーダービー"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "274. 正式名と併記でも降格しない";  title = "ウマ娘プリティダービー / ウマ娘 プリティーダービー";
     expectCount = 1; expectTopGame = "ウマ娘 プリティーダービー"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasが部分語・数字違い・英題へ広がらない」ことの固定 ---
  @{ n = "275. ウマ娘単独は対象外";          title = "ウマ娘";
     expectCount = 0 }
  @{ n = "276. 部分語は切り出さない";        title = "プリティダービー";
     expectCount = 0 }
  @{ n = "277. 数字が続く場合は切り出さない"; title = "ウマ娘プリティダービー2";
     expectCount = 0 }
  @{ n = "278. 英題は対象外";                title = "Umamusume Pretty Derby";
     expectCount = 0 }

  # --- カタカナ表記 タルコフ。279-280 は実データにある表記をそのまま使っている ---
  @{ n = "279. カタカナ表記の実例";          title = "タルコフ";
     expectCount = 1; expectTopGame = "Escape from Tarkov"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "280. ひらがな表記の実例";          title = "たるこふ";
     expectCount = 1; expectTopGame = "Escape from Tarkov"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "281. 正式名はaliasに奪われない";   title = "Escape from Tarkov";
     expectCount = 1; expectTopGame = "Escape from Tarkov"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "282. 正式名と併記でも降格しない";  title = "Escape from Tarkov タルコフ";
     expectCount = 1; expectTopGame = "Escape from Tarkov"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasが部分語・数字違い・英語部分語へ広がらない」ことの固定 ---
  @{ n = "283. 数字が続く場合は切り出さない"; title = "タルコフ2";
     expectCount = 0 }
  @{ n = "284. 部分語は切り出さない";        title = "タルコ";
     expectCount = 0 }
  @{ n = "285. 英語部分語は対象外";          title = "Tarkov";
     expectCount = 0 }

  # --- コロンなし表記 Detroit Become Human。286-287 は実データにある表記をそのまま使っている ---
  @{ n = "286. コロンなし表記の実例";        title = "Detroit Become Human";
     expectCount = 1; expectTopGame = "Detroit: Become Human"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "287. 小文字+装飾付きの実例";       title = "【完結】Detroit become human";
     expectCount = 1; expectTopGame = "Detroit: Become Human"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "288. 正式名はaliasに奪われない";   title = "Detroit: Become Human";
     expectCount = 1; expectTopGame = "Detroit: Become Human"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "289. 正式名と併記でも降格しない";  title = "Detroit: Become Human / Detroit Become Human";
     expectCount = 1; expectTopGame = "Detroit: Become Human"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasが部分語・数字違い・別表記へ広がらない」ことの固定 ---
  @{ n = "290. 数字が続く場合は切り出さない"; title = "Detroit Become Human2";
     expectCount = 0 }
  @{ n = "291. 部分語は切り出さない";        title = "Detroit";
     expectCount = 0 }
  @{ n = "292. カタカナ表記は対象外(HOLD維持)"; title = "デトロイト";
     expectCount = 0 }

  # --- 略称表記 マリオカート8DX。293-295 は実データにある表記をそのまま使っている ---
  @{ n = "293. 略称表記の実例";              title = "マリオカート8DX";
     expectCount = 1; expectTopGame = "マリオカート8 デラックス"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "294. 全角数字・全角DXの実例";      title = "マリオカート８ＤＸ";
     expectCount = 1; expectTopGame = "マリオカート8 デラックス"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "295. 装飾付きの実例";              title = "【レーシング】マリオカート8DX";
     expectCount = 1; expectTopGame = "マリオカート8 デラックス"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "296. 正式名はaliasに奪われない";   title = "マリオカート8 デラックス";
     expectCount = 1; expectTopGame = "マリオカート8 デラックス"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "297. 正式名と併記でも降格しない";  title = "マリオカート8 デラックス / マリオカート8DX";
     expectCount = 1; expectTopGame = "マリオカート8 デラックス"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「aliasがシリーズ他作品・部分語・数字違いへ広がらない」ことの固定 ---
  @{ n = "298. 数字が続く場合は切り出さない"; title = "マリオカート8DX2";
     expectCount = 0 }
  @{ n = "299. 部分語(8まで)は切り出さない";  title = "マリオカート8";
     expectCount = 0 }
  @{ n = "300. 別作品64は奪われない";        title = "マリオカート64";
     expectCount = 1; expectTopGame = "マリオカート64"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "301. 略称マリカは対象外";          title = "マリカ";
     expectCount = 0 }

  # --- 新規登録ゲーム VRChat。302-303 は実データにある表記をそのまま使っている ---
  @{ n = "302. 新規ゲームの実例";            title = "VRChat";
     expectCount = 1; expectTopGame = "VRChat"; expectTopConf = "HIGH"; expectVia = "name"; expectAmbiguous = $false }
  @{ n = "303. 大文字表記の実例";            title = "VRCHAT";
     expectCount = 1; expectTopGame = "VRChat"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "304. 装飾付きでも一致";            title = "【VRChat】";
     expectCount = 1; expectTopGame = "VRChat"; expectTopConf = "HIGH"; expectVia = "name" }
  # --- ここから下は「新規ゲーム名が部分語・数字違い・カナ読みへ広がらない」ことの固定 ---
  @{ n = "305. 数字が続く場合は切り出さない"; title = "VRChat 2";
     expectCount = 0 }
  @{ n = "306. 部分語(VRC)は切り出さない";   title = "VRC";
     expectCount = 0 }
  @{ n = "307. カナ読みは対象外";            title = "ブイアールチャット";
     expectCount = 0 }
  @{ n = "308. 既存VALORANTを奪わない";      title = "VALORANT";
     expectCount = 1; expectTopGame = "VALORANT"; expectTopConf = "HIGH"; expectVia = "name" }

  # --- 新規登録ゲーム Hades / Slay the Spire / 利用規約に同意したい ---
  # Hades と Slay the Spire は続編名の一部になるため識別力チェックで MEDIUM に留まる(仕様どおり)
  @{ n = "309. Hades の実例";                title = "Hades";
     expectCount = 1; expectTopGame = "Hades"; expectTopConf = "MEDIUM"; expectVia = "name"; expectAmbiguous = $false }
  @{ n = "310. 続編 Hades II は奪われない";  title = "Hades II";
     expectCount = 1; expectTopGame = "Hades II"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "311. 数字が続く場合は切り出さない"; title = "Hades 2";
     expectCount = 0 }
  @{ n = "312. 部分語(Hade)は切り出さない";  title = "Hade";
     expectCount = 0 }
  @{ n = "313. Slay the Spire の実例";       title = "Slay the Spire";
     expectCount = 1; expectTopGame = "Slay the Spire"; expectTopConf = "MEDIUM"; expectVia = "name"; expectAmbiguous = $false }
  @{ n = "314. 続編 Slay the Spire 2 は奪われない"; title = "Slay the Spire 2";
     expectCount = 1; expectTopGame = "Slay the Spire 2"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "315. 数字が続く場合は切り出さない"; title = "Slay the Spire3";
     expectCount = 0 }
  @{ n = "316. 部分語(Slay)は切り出さない";  title = "Slay";
     expectCount = 0 }
  @{ n = "317. 利用規約に同意したい の実例"; title = "利用規約に同意したい";
     expectCount = 1; expectTopGame = "利用規約に同意したい"; expectTopConf = "HIGH"; expectVia = "name"; expectAmbiguous = $false }
  @{ n = "318. 装飾付きでも一致";            title = "【利用規約に同意したい】";
     expectCount = 1; expectTopGame = "利用規約に同意したい"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "319. 部分語(利用規約)は切り出さない"; title = "利用規約";
     expectCount = 0 }
  @{ n = "320. 近い別文は対象外";            title = "利用規約に同意する";
     expectCount = 0 }
  @{ n = "321. DELTARUNEは引き続き対象外";   title = "DELTARUNE";
     expectCount = 0 }

  # --- 略称/カタカナ表記 3件。322-324・327-328・331-332 は実データにある表記をそのまま使っている ---
  @{ n = "322. エアライダーの実例";          title = "エアライダー";
     expectCount = 1; expectTopGame = "カービィのエアライダー"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "323. 装飾付きでも一致";            title = "【エアライダー】";
     expectCount = 1; expectTopGame = "カービィのエアライダー"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "324. 正式名はaliasに奪われない";   title = "カービィのエアライダー";
     expectCount = 1; expectTopGame = "カービィのエアライダー"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "325. 正式名と併記でも降格しない";  title = "カービィのエアライダー / エアライダー";
     expectCount = 1; expectTopGame = "カービィのエアライダー"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "326. 別作品エアライドは対象外";    title = "エアライド";
     expectCount = 0 }
  @{ n = "327. アソビ大全の実例";            title = "アソビ大全";
     expectCount = 1; expectTopGame = "世界のアソビ大全51"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "328. 装飾付きでも一致";            title = "【アソビ大全】実況";
     expectCount = 1; expectTopGame = "世界のアソビ大全51"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "329. 正式名と併記でも降格しない";  title = "世界のアソビ大全51 / アソビ大全";
     expectCount = 1; expectTopGame = "世界のアソビ大全51"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "330. 数字が続く場合は切り出さない"; title = "アソビ大全51";
     expectCount = 0 }
  @{ n = "331. アンダーテールの実例";        title = "アンダーテール";
     expectCount = 1; expectTopGame = "UNDERTALE"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "332. 正式名との併記は HIGH / name"; title = "🦴アンダーテール：UNDERTALE：完結🦴";
     expectCount = 1; expectTopGame = "UNDERTALE"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "333. 数字が続く場合は切り出さない"; title = "アンダーテール2";
     expectCount = 0 }
  @{ n = "334. 別作品デルタルーンは対象外";  title = "デルタルーン";
     expectCount = 0 }

  # --- 改善④で追加した6件。335-350 は実データにある表記をそのまま使っている ---
  @{ n = "335. 空気読みの実例";              title = "空気読み";
     expectCount = 1; expectTopGame = "空気読み。"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  # 336: 正式名がaliasに奪われないこと(via=name)が主旨。「空気読み。」は他の登録名(空気読み。2 / みんなで空気読み。オンライン / みんなで空気読み。3)の一部になったため、
  #      識別力チェックにより confidence は MEDIUM(どの作品か要確認)が現行仕様(候補の warning・nonDiscriminativeName で確認済み)。
  @{ n = "336. 正式名はaliasに奪われない";   title = "🍑空気読み。🍑";
     expectCount = 1; expectTopGame = "空気読み。"; expectTopConf = "MEDIUM"; expectVia = "name"; expectAmbiguous = $false }
  @{ n = "337. 合本1+2+3は対象外";           title = "空気読み１＋２＋３";
     expectCount = 0 }
  @{ n = "338. ヨッシーアイランドの実例";    title = "【完結】ヨッシーアイランド";
     expectCount = 1; expectTopGame = "スーパーマリオ ヨッシーアイランド"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "339. 正式名と併記でも降格しない";  title = "スーパーマリオ ヨッシーアイランド / ヨッシーアイランド";
     expectCount = 1; expectTopGame = "スーパーマリオ ヨッシーアイランド"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "340. 別作品クラフトワールドは奪われない"; title = "ヨッシークラフトワールド";
     expectCount = 1; expectTopGame = "ヨッシークラフトワールド"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "341. 数字が続く場合は切り出さない"; title = "ヨッシーアイランド2";
     expectCount = 0 }
  @{ n = "342. ガンエボの実例";              title = "ガンエボ";
     expectCount = 1; expectTopGame = "GUNDAM EVOLUTION"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "343. 正式名との併記は HIGH / name"; title = "🍑ガンエボ-GUNDAM EVOLUTION-🍑";
     expectCount = 1; expectTopGame = "GUNDAM EVOLUTION"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "344. 学マスの実例";                title = "🍓学マス！";
     expectCount = 1; expectTopGame = "学園アイドルマスター"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "345. 正式名と併記でも降格しない";  title = "学園アイドルマスター / 学マス";
     expectCount = 1; expectTopGame = "学園アイドルマスター"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "346. メタルギアソリッド3の実例";   title = "メタルギアソリッド3🐍";
     expectCount = 1; expectTopGame = "メタルギアソリッド3 スネークイーター"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "347. 別作品Δ版は奪われない";       title = "METAL GEAR SOLID Δ: SNAKE EATER";
     expectCount = 1; expectTopGame = "METAL GEAR SOLID Δ: SNAKE EATER"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "348. ディアブロIVの実例";          title = "ディアブロIV";
     expectCount = 1; expectTopGame = "Diablo IV"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "349. 別作品Diablo IIは奪われない"; title = "Diablo II: Resurrected";
     expectCount = 1; expectTopGame = "Diablo II: Resurrected"; expectTopConf = "HIGH"; expectVia = "name" }
  # 350: 当初は対象外(REJECT)だったが、RSS-173(2026-10-25 b8ae9cc)でゲーム「スーパー マリオパーティ ジャンボリー」を追加した際に alias「マリパジャンボリー」を登録し、
  #      同名の再生リスト(niji-sakusasaki-22 など)をそのゲームへ整理した。現在は alias 一致の候補(MEDIUM・要確認。HIGH にはしない)になるのが仕様。
  @{ n = "350. マリパジャンボリーはaliasの候補(MEDIUM・要確認)"; title = "〖マリパジャンボリー〗";
     expectCount = 1; expectTopGame = "スーパー マリオパーティ ジャンボリー"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  # --- 改善⑤: 採用alias 30件の実例・境界(正式名優先 / 別作品不変 / 数字続き / 部分語) ---
  @{ n = "351. ポケモンレジェンズZ-Aの実例"; title = "【完】ポケモンレジェンズZ-A";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS Z-A"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "352. ポケモンZ-Aの実例";           title = "ポケモンZ-A";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS Z-A"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "353. 正式名との併記は HIGH / name"; title = "Pokémon LEGENDS Z-A / ポケモンレジェンズZ-A";
     expectCount = 1; expectTopGame = "Pokémon LEGENDS Z-A"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "354. マリカワールドの実例";        title = "〖マリカワールド〗";
     expectCount = 1; expectTopGame = "マリオカートワールド"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "355. 数字が続く場合は切り出さない"; title = "マリカワールド2";
     expectCount = 0 }
  @{ n = "356. 別作品8DXは奪われない";       title = "マリオカート8DX";
     expectCount = 1; expectTopGame = "マリオカート8 デラックス"; expectTopConf = "MEDIUM"; expectVia = "alias" }
  @{ n = "357. デレステの実例";              title = "🍑デレステ🍑";
     expectCount = 1; expectTopGame = "アイドルマスター シンデレラガールズ スターライトステージ"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "358. デュエプレの実例";            title = "【デュエプレ】実況";
     expectCount = 1; expectTopGame = "デュエル・マスターズ プレイス"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "359. デュエプレと正式名の併記は HIGH"; title = "🐉 デュエプレ / デュエル・マスターズ プレイス";
     expectCount = 1; expectTopGame = "デュエル・マスターズ プレイス"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "360. ポケモンチャンピオンズの実例"; title = "ポケモンチャンピオンズ だぞ！";
     expectCount = 1; expectTopGame = "Pokémon Champions"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "361. ブルアカの実例";              title = "ブルアカ🎀";
     expectCount = 1; expectTopGame = "ブルーアーカイブ"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "362. ピカブイの実例";              title = "【ピカブイ】アンジュVSイーブイ～絶対私の方が可愛い！！～";
     expectCount = 1; expectTopGame = "Pokémon Let's Go! ピカチュウ・イーブイ"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "363. 第五人格の実例";              title = "【ホラーサバイバル】第五人格";
     expectCount = 1; expectTopGame = "Identity V"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "364. 第五人格と正式名の併記は HIGH"; title = "IdentityV/第五人格";
     expectCount = 1; expectTopGame = "Identity V"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "365. バイオハザード8の実例";       title = "バイオハザード8 ヴィレッジ";
     expectCount = 1; expectTopGame = "バイオハザード ヴィレッジ"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "366. バイオハザード7&8は8へ寄せない"; title = "バイオハザード7＆8";
     expectNotGame = "バイオハザード ヴィレッジ" }
  @{ n = "367. パルワールドの実例";          title = "パルワールド🐏";
     expectCount = 1; expectTopGame = "Palworld"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "368. ブラッドボーンの実例";        title = "ブラッドボーン🩸";
     expectCount = 1; expectTopGame = "Bloodborne"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "369. ファイナルファンタジー8の実例"; title = "ファイナルファンタジー8🔥";
     expectCount = 1; expectTopGame = "FINAL FANTASY VIII"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "370. 別ナンバー7は奪われない";     title = "ファイナルファンタジー７🏙";
     expectNotGame = "FINAL FANTASY VIII" }
  @{ n = "371. 濡鴉ノ巫女の実例";            title = "零 ～濡鴉ノ巫女～／PROJECT ZERO MAIDEN OF BLACK WATER";
     expectCount = 1; expectTopGame = "Fatal Frame: Maiden of Black Water"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "372. ポケユナの実例";              title = "ポケユナ";
     expectCount = 1; expectTopGame = "ポケモンユナイト"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "373. エースコンバット7の実例";     title = "エースコンバット７/先行体験";
     expectCount = 1; expectTopGame = "ACE COMBAT 7: SKIES UNKNOWN"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "374. 別作品エースコンバット5は奪われない"; title = "エースコンバット5";
     expectCount = 1; expectTopGame = "エースコンバット5"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "375. ドラゴンクエスト5の実例";     title = "ドラゴンクエスト5⚔";
     expectCount = 1; expectTopGame = "ドラゴンクエストV 天空の花嫁"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "376. ドラゴンクエスト50は切り出さない"; title = "ドラゴンクエスト50";
     expectCount = 0 }
  @{ n = "377. YAKUZA 5 と 龍が如く5 の併記は同一ゲームへ収束"; title = "🐲龍が如く５ / YAKUZA5：完結🐲";
     expectCount = 1; expectTopGame = "龍が如く5 夢、叶えし者"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "378. ダンガンロンパ2の実例";       title = "スーパーダンガンロンパ２～さよなら絶望学園～";
     expectCount = 1; expectTopGame = "スーパーダンガンロンパ2 さよなら絶望学園"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "379. 正式名は HIGH / name のまま"; title = "スーパーダンガンロンパ2 さよなら絶望学園";
     expectCount = 1; expectTopGame = "スーパーダンガンロンパ2 さよなら絶望学園"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "380. 別作品V3はダンガンロンパ2へ寄らない(既存判定を保持)"; title = "ニューダンガンロンパV3";
     expectTopGame = "ニューダンガンロンパV3"; expectNotGame = "スーパーダンガンロンパ2 さよなら絶望学園" }
  @{ n = "381. 龍が如く4の実例";             title = "【完結】🐉龍が如く4🐉";
     expectCount = 1; expectTopGame = "龍が如く4 伝説を継ぐもの"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "382. 龍が如く6の実例";             title = "龍が如く６";
     expectCount = 1; expectTopGame = "龍が如く6 命の詩。"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "383. 龍が如く7は対象外のまま(REJECT維持)"; title = "龍が如く７";
     expectCount = 0 }
  @{ n = "384. サクナヒメの実例";            title = "【完結】サクナヒメ";
     expectCount = 1; expectTopGame = "天穂のサクナヒメ"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "385. なつもんの実例";              title = "なつもん！";
     expectCount = 1; expectTopGame = "なつもん！ 20世紀の夏休み"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "386. DARK SOULS 3の実例";          title = "DARK SOULS 3";
     expectCount = 1; expectTopGame = "DARK SOULS III"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "387. DARK SOULS 2 は3へ寄せない";  title = "DARK SOULS 2";
     expectNotGame = "DARK SOULS III" }
  @{ n = "388. The Witcher 3の実例";         title = "❁THE WITCHER 3❁";
     expectCount = 1; expectTopGame = "The Witcher 3: Wild Hunt"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "389. Golf Itの実例";               title = "GOLF IT";
     expectCount = 1; expectTopGame = "Golf It!"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "390. リングフィットの実例";        title = "🍑リングフィット🍑";
     expectCount = 1; expectTopGame = "リングフィットアドベンチャー"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "391. リングフィット正式名は HIGH"; title = "リングフィット アドベンチャー";
     expectCount = 1; expectTopGame = "リングフィットアドベンチャー"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "392. Silksongの実例";              title = "Hollow Knight Silksong (Hiatus)";
     expectCount = 1; expectTopGame = "Hollow Knight: Silksong"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "393. 別作品Hollow KnightはSilksongへ寄らない(既存判定を保持)"; title = "Hollow Knight";
     expectCount = 1; expectTopGame = "Hollow Knight"; expectVia = "name"; expectNotGame = "Hollow Knight: Silksong" }
  @{ n = "394. スプラ3の実例";               title = "スプラ３　にじさんじイカ祭り2024 軌跡";
     expectCount = 1; expectTopGame = "スプラトゥーン3"; expectTopConf = "MEDIUM"; expectVia = "alias"; expectAmbiguous = $false }
  @{ n = "395. スプラトゥーン3正式名は HIGH"; title = "スプラトゥーン3 / スプラ3";
     expectCount = 1; expectTopGame = "スプラトゥーン3"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "396. スプラ2は3へ寄せない";         title = "〖スプラ2〗";
     expectCount = 0 }
  @{ n = "397. 数字が続く場合は切り出さない"; title = "スプラ30";
     expectCount = 0 }
  # --- HOLD/REJECT維持(改善⑤) ---
  @{ n = "398. TotK副題はaliasにしない(ambiguous増のためREJECT)"; title = "【ゼルダの伝説】ティアーズ オブ ザ キングダム";
     expectTopGame = "ゼルダの伝説"; expectAmbiguous = $false; expectNotGame = "ゼルダの伝説 ティアーズ オブ ザ キングダム" }
  @{ n = "399. ラストオブアスは対象外(HOLD)"; title = "ラストオブアス";
     expectCount = 0 }
  @{ n = "400. ドラクエ3リメイクは対象外(HOLD)"; title = "ドラクエ３リメイク";
     expectNotGame = "ドラゴンクエストIII HD-2D Remake" }
  # --- 改善⑥: 商標記号(™ ℠)の除去と曲がった引用符(‘ ’)の統一 ---
  @{ n = "401. ™付きタイトル(実例)";         title = "凛LIVE --- UNDERTALE™";
     expectCount = 1; expectTopGame = "UNDERTALE"; expectTopConf = "HIGH"; expectVia = "name"; expectAmbiguous = $false }
  @{ n = "402. ™が複数あるタイトル(実例)";   title = "STAR WARS™ バトルフロント™ II";
     expectCount = 1; expectTopGame = "STAR WARS バトルフロント II"; expectTopConf = "HIGH"; expectVia = "name"; expectAmbiguous = $false }
  @{ n = "403. 曲がった引用符(実例)";        title = "凛LIVE --- Marvel’s Spider-Man";
     expectCount = 1; expectTopGame = "Marvel's Spider-Man"; expectTopConf = "HIGH"; expectVia = "name"; expectAmbiguous = $false }
  @{ n = "404. ™付き正式名は alias より正式名で一致(実例)"; title = "ACE COMBAT™ 7: SKIES UNKNOWN┊︎エースコンバット7 スカイズ・アンノウン";
     expectCount = 1; expectTopGame = "ACE COMBAT 7: SKIES UNKNOWN"; expectTopConf = "HIGH"; expectVia = "name" }
  @{ n = "405. 英字で書いたTMは従来どおり英字続き扱い"; title = "UNDERTALETM";
     expectCount = 0 }
  @{ n = "406. ™の後に数字が続く場合は従来どおり切り出さない"; title = "UNDERTALE™2";
     expectCount = 0 }
  # --- 空白を考慮した先頭側境界の緩和は REJECT(実データで Sons of the Forest が別作品 The Forest に一致するため) ---
  @{ n = "407. Sons of the Forest は The Forest に寄らない"; title = "Sons of the Forest";
     expectTopGame = "Sons of the Forest"; expectNotGame = "The Forest" }
  @{ n = "408. イベント名+ゲーム名(VCR RUST)は現仕様どおり候補なし"; title = "VCR RUST";
     expectCount = 0 }
  # --- 改善⑦: 続編・スピンオフ・リマスター等の独立作品を別ゲームとして区別し続けること(登録割り当て修正の前提) ---
  @{ n = "409. NIGHTREIGN は本編 ELDEN RING に寄らない"; title = "ELDEN RING NIGHTREIGN";
     expectCount = 1; expectTopGame = "ELDEN RING NIGHTREIGN"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "ELDEN RING" }
  @{ n = "410. 本編 ELDEN RING は従来どおり"; title = "【完結】ELDEN RING";
     expectTopGame = "ELDEN RING"; expectNotGame = "ELDEN RING NIGHTREIGN" }
  @{ n = "411. リトルナイトメア2 は無印に寄らない"; title = "【完】リトルナイトメア２";
     expectCount = 1; expectTopGame = "リトルナイトメア2"; expectTopConf = "HIGH"; expectNotGame = "リトルナイトメア" }
  @{ n = "412. ペーパーマリオRPG は スーパーマリオRPG に寄らない"; title = "ペーパーマリオRPG【完結】";
     expectCount = 1; expectTopGame = "ペーパーマリオRPG"; expectTopConf = "HIGH"; expectNotGame = "スーパーマリオRPG" }
  @{ n = "413. オリガミキング は ペーパーマリオRPG に寄らない"; title = "【完結】🍄ペーパーマリオ オリガミキング🍄";
     expectTopGame = "ペーパーマリオ オリガミキング"; expectNotGame = "ペーパーマリオRPG" }
  # Overwatch 2 は Overwatch に統合済み(alias)。続編表記は統合先1件だけに寄り、別名に無い OW では一致しない
  @{ n = "414. Overwatch2 は統合先 Overwatch 1件に寄る"; title = "Overwatch2";
     expectCount = 1; expectTopGame = "Overwatch"; expectTopConf = "MEDIUM"; expectAmbiguous = $false }
  @{ n = "414b. Overwatch 2(空白あり)も統合先1件"; title = "Overwatch 2";
     expectCount = 1; expectTopGame = "Overwatch"; expectTopConf = "MEDIUM"; expectAmbiguous = $false }
  @{ n = "414c. 別名に無い OW は候補なし"; title = "OW";
     expectCount = 0 }
  @{ n = "415. スプラトゥーン２ は 3 に寄らない"; title = "スプラトゥーン２";
     expectCount = 1; expectTopGame = "スプラトゥーン2"; expectTopConf = "HIGH"; expectNotGame = "スプラトゥーン3" }
  @{ n = "416. ASA は ARK: Survival Evolved に寄らない"; title = "ARK: Survival Ascended";
     expectCount = 1; expectTopGame = "ARK: Survival Ascended"; expectTopConf = "HIGH"; expectNotGame = "ARK: Survival Evolved" }
  @{ n = "417. The Outlast Trials は OUTLAST に寄らない"; title = "The Outlast Trials";
     expectCount = 1; expectTopGame = "The Outlast Trials"; expectNotGame = "OUTLAST" }
  @{ n = "418. METAL GEAR SOLID Δ は MGS3 に寄らない"; title = "METAL GEAR SOLID Δ: SNAKE EATER";
     expectCount = 1; expectTopGame = "METAL GEAR SOLID Δ: SNAKE EATER"; expectTopConf = "HIGH"; expectNotGame = "メタルギアソリッド3 スネークイーター" }
  @{ n = "419. 深夜廻 は 夜廻 に寄らない"; title = "【深夜廻】実況";
     expectTopGame = "深夜廻"; expectNotGame = "夜廻" }
  @{ n = "420. Euro Truck Simulator 2 は無印に寄らない"; title = "Euro Truck Simulator 2";
     expectCount = 1; expectTopGame = "Euro Truck Simulator 2"; expectTopConf = "HIGH"; expectNotGame = "Euro Truck Simulator" }
  # --- 改善⑧: 2文字以下の正式名はタイトル全体一致のときだけ候補にする(MEDIUM止まり・部分一致は不可) ---
  @{ n = "421. 原神(タイトル全体)";            title = "原神";
     expectCount = 1; expectTopGame = "原神"; expectTopConf = "MEDIUM"; expectVia = "name"; expectAmbiguous = $false }
  @{ n = "422. 絵文字で囲んだ雀魂";             title = "🍑雀魂🍑";
     expectCount = 1; expectTopGame = "雀魂"; expectTopConf = "MEDIUM"; expectVia = "name" }
  @{ n = "423. 完結マーカー付きIb";             title = "【完結】🌹Ib🌹";
     expectCount = 1; expectTopGame = "Ib"; expectTopConf = "MEDIUM"; expectVia = "name" }
  @{ n = "424. 小文字ibと角括弧の完マーカー";   title = "◌ ib [ 完 ]";
     expectCount = 1; expectTopGame = "Ib"; expectTopConf = "MEDIUM" }
  @{ n = "425. (完結)付き青鬼";                 title = "青鬼(完結)";
     expectCount = 1; expectTopGame = "青鬼"; expectTopConf = "MEDIUM" }
  @{ n = "426. 記号付き鳴潮";                   title = "⟡ 鳴潮";
     expectCount = 1; expectTopGame = "鳴潮"; expectTopConf = "MEDIUM" }
  @{ n = "427. 部分一致は不可(原神+語)";        title = "未来人の原神";
     expectCount = 0 }
  @{ n = "428. 部分一致は不可(【夜廻】実況)";   title = "【夜廻】実況";
     expectCount = 0 }
  @{ n = "429. 部分一致は不可(麻雀/雀魂)";      title = "麻雀/雀魂";
     expectCount = 0 }
  @{ n = "430. 英単語の一部には一致しない(Ibis)"; title = "Ibis";
     expectCount = 0 }
  @{ n = "431. 英単語の一部には一致しない(Library)"; title = "Library";
     expectCount = 0 }
  @{ n = "432. 分割された I.B. は不可";         title = "I.B.";
     expectCount = 0 }
  @{ n = "433. 数字が続く場合は不可";           title = "Ib2";
     expectCount = 0 }
  @{ n = "434. リメイク等の語が付く場合は不可"; title = "Ibリメイク";
     expectCount = 0 }
  @{ n = "435. 同名で始まる別登録作品がある大神は対象外"; title = "大神";
     expectCount = 0 }
  @{ n = "436. 同名で始まる続編がある仁王は対象外"; title = "仁王";
     expectCount = 0 }
  @{ n = "437. 一般語と区別できない自撮は対象外"; title = "自撮";
     expectCount = 0 }
  @{ n = "438. 共有略称FFは対象外";             title = "FF";
     expectCount = 0 }
  @{ n = "439. 共有略称 龍如 は対象外";         title = "龍如";
     expectCount = 0 }
  @{ n = "440. 完結マーカーだけのタイトルは不可"; title = "【完結】";
     expectCount = 0 }
  @{ n = "441. 深夜廻は夜廻に奪われない";       title = "深夜廻";
     expectCount = 1; expectTopGame = "深夜廻"; expectTopConf = "HIGH"; expectVia = "name"; expectNotGame = "夜廻" }
  @{ n = "442. 既存の alias 一致(Genshin Impact)は従来どおり"; title = "Genshin Impact";
     expectCount = 1; expectTopGame = "原神"; expectVia = "alias" }
  @{ n = "443. 大神 絶景版 は従来どおり HIGH";   title = "大神　絶景版";
     expectCount = 1; expectTopGame = "大神 絶景版"; expectTopConf = "HIGH"; expectVia = "name" }
)

# ---- 合成入力を作って matcher に通す ----
$tmpDir = Join-Path ([System.IO.Path]::GetTempPath()) ("vgame-matcher-test-" + [guid]::NewGuid().ToString("N").Substring(0, 8))
New-Item -ItemType Directory -Path $tmpDir -Force | Out-Null
try {
  $plays = New-Object System.Collections.Generic.List[object]
  $idOf = @{}
  $i = 0
  foreach ($c in $cases) {
    $i++
    $plid = "PLMTEST" + $i.ToString("D13")
    $idOf[$c.n] = $plid
    $plays.Add([PSCustomObject]@{
      playlistId = $plid; title = $c.title; description = ""
      itemCount = 5; publishedAt = "2026-01-01T00:00:00Z"
    })
  }
  # streamer は STREAMERS に実在する名前を使う(officialChannelMatch を満たすため)
  $coreText = [System.IO.File]::ReadAllText((Join-Path $scriptDir "data-core.js"), [System.Text.Encoding]::UTF8)
  $m = [regex]::Match($coreText, 'const STREAMERS = \[[\s\S]*?\{ name: "([^"]+)"')
  if (-not $m.Success) { Write-Error "STREAMERS から名前を取得できませんでした"; exit 1 }
  $streamer = $m.Groups[1].Value

  $input = @([PSCustomObject]@{ streamer = $streamer; channelId = "UCMATCHERTEST00000000000"; status = "success"; playlists = $plays.ToArray() })
  $inputPath = Join-Path $tmpDir "synthetic-discovered.json"
  ($input | ConvertTo-Json -Depth 8) | Set-Content -Path $inputPath -Encoding UTF8
  $outPath = Join-Path $tmpDir "candidates.json"
  & powershell.exe -NoProfile -File $matcher -DiscoveredJson $inputPath -Json $outPath *> (Join-Path $tmpDir "matcher.log")
  if (-not (Test-Path $outPath)) {
    Write-Output "matcher の実行に失敗しました。ログ:"
    Get-Content (Join-Path $tmpDir "matcher.log") | Select-Object -Last 20 | ForEach-Object { Write-Output "  $_" }
    exit 1
  }
  $cands = @((Get-Content $outPath -Raw -Encoding UTF8 | ConvertFrom-Json).candidates)

  # ---- 検証 ----
  $rank = @{ "HIGH" = 3; "MEDIUM" = 2; "LOW" = 1 }
  $pass = 0; $fail = 0
  $rows = New-Object System.Collections.Generic.List[object]
  Write-Output "=== match-playlist-candidates.ps1 回帰テスト ==="
  Write-Output "使用streamer: $streamer / テストケース: $($cases.Count) 件"
  Write-Output ""
  foreach ($c in $cases) {
    $plid = $idOf[$c.n]
    $got = @($cands | Where-Object { $_.playlistId -eq $plid })
    $top = $null
    foreach ($g in $got) { if (-not $top -or $rank[$g.confidence] -gt $rank[$top.confidence]) { $top = $g } }
    $tokens = if ($got.Count -gt 0) { @($got[0].editionTokens) } else { @() }

    $problems = New-Object System.Collections.Generic.List[string]
    if ($c.ContainsKey("expectCount") -and $got.Count -ne $c.expectCount) { $problems.Add("件数 期待$($c.expectCount) 実際$($got.Count)") }
    if ($c.ContainsKey("expectTopGame")) {
      if (-not $top) { $problems.Add("候補なし(期待game「$($c.expectTopGame)」)") }
      elseif ($top.game -ne $c.expectTopGame) { $problems.Add("top game 期待「$($c.expectTopGame)」実際「$($top.game)」") }
    }
    if ($c.ContainsKey("expectTopConf") -and $top -and $top.confidence -ne $c.expectTopConf) { $problems.Add("top confidence 期待$($c.expectTopConf) 実際$($top.confidence)") }
    if ($c.ContainsKey("expectAmbiguous") -and $top -and [bool]$top.ambiguousMatch -ne [bool]$c.expectAmbiguous) { $problems.Add("ambiguousMatch 期待$($c.expectAmbiguous) 実際$($top.ambiguousMatch)") }
    if ($c.ContainsKey("expectVia") -and $top -and $top.matchVia -ne $c.expectVia) { $problems.Add("matchVia 期待$($c.expectVia) 実際$($top.matchVia)") }
    if ($c.ContainsKey("expectNotGame") -and (@($got | Where-Object { $_.game -eq $c.expectNotGame }).Count -gt 0)) { $problems.Add("含まれてはいけないgame「$($c.expectNotGame)」が候補にある") }
    # ambiguous になる想定のケースでは top が一意に決まらないため、
    # 「正解が候補集合に含まれていること」だけを固定できるようにする。
    if ($c.ContainsKey("expectContainsGame") -and (@($got | Where-Object { $_.game -eq $c.expectContainsGame }).Count -eq 0)) { $problems.Add("候補に含まれるべきgame「$($c.expectContainsGame)」がない") }
    if ($c.ContainsKey("expectTokens") -and $c.expectTokens -ne "") {
      foreach ($t in ($c.expectTokens -split ',')) { $t = $t.Trim(); if ($t -and ($tokens -notcontains $t)) { $problems.Add("版語クラス「$t」が検出されていない") } }
    }
    if ($c.ContainsKey("expectTokens") -and $c.expectTokens -eq "" -and $tokens.Count -gt 0) { $problems.Add("版語クラスが検出されないはずだが [$($tokens -join ',')]") }
    if ($c.ContainsKey("expectNoTokens")) {
      foreach ($t in ($c.expectNoTokens -split ',')) { $t = $t.Trim(); if ($t -and ($tokens -contains $t)) { $problems.Add("版語クラス「$t」を検出してはいけない") } }
    }

    $ok = ($problems.Count -eq 0)
    if ($ok) { $pass++ } else { $fail++ }
    Write-Output ("  [{0}] {1}" -f $(if ($ok) { "PASS" } else { "FAIL" }), $c.n)
    Write-Output ("        title=`"{0}`" -> 候補{1}件 / top={2} ({3}) / amb={4} / tokens=[{5}]" -f `
      $c.title, $got.Count, $(if ($top) { "「$($top.game)」" } else { "(なし)" }), $(if ($top) { $top.confidence } else { "-" }), `
      $(if ($top) { $top.ambiguousMatch } else { "-" }), ($tokens -join ','))
    foreach ($p in $problems) { Write-Output "        NG: $p" }
    $rows.Add([PSCustomObject]@{
      name = $c.n; title = $c.title; count = $got.Count
      topGame = $(if ($top) { $top.game } else { $null }); topConf = $(if ($top) { $top.confidence } else { $null })
      ambiguous = $(if ($top) { $top.ambiguousMatch } else { $null }); tokens = $tokens
      pass = $ok; problems = $problems.ToArray()
    })
  }

  # ---- F2: GAMES の並び順を変えても判定が変わらないこと ----
  # data-core.js の GAMES エントリ(と各エントリ内の aliases)の並びだけを変えた複製を作り、
  # 同じ合成入力で matcher を実行して、全ケースの判定が元の並びと完全に一致することを確かめる。
  # シャッフルは固定seedのみ使う(実行ごとに結果が変わるテストにしない)。
  $sigOf = {
    param($list)
    $map = @{}
    foreach ($c in $cases) {
      $plid = $idOf[$c.n]
      $map[$c.n] = (@($list | Where-Object { $_.playlistId -eq $plid } | ForEach-Object {
        "{0}|{1}|{2}|{3}|{4}|{5}|{6}" -f $_.game, $_.confidence, $_.matchVia, $_.ambiguousMatch, $_.exactTitle, $_.cleanBoundary, $_.preferredBy
      }) | Sort-Object) -join " ; "
    }
    $map
  }
  $baseSig = & $sigOf $cands
  $coreLines = $coreText -split "`r?`n"
  $gStart = -1; $gEnd = -1
  for ($k = 0; $k -lt $coreLines.Count; $k++) {
    if ($gStart -lt 0 -and $coreLines[$k].StartsWith("const GAMES = [")) { $gStart = $k; continue }
    if ($gStart -ge 0 -and $coreLines[$k] -match '^\];') { $gEnd = $k; break }
  }
  $slots = @(for ($k = $gStart + 1; $k -lt $gEnd; $k++) { if ($coreLines[$k] -match '^\s*\{ name: "') { $k } })
  $entries = @($slots | ForEach-Object { $coreLines[$_] })
  $reorderAliases = {
    param([string]$line, [scriptblock]$fn)
    $am = [regex]::Match($line, 'aliases: \[([^\]]*)\]')
    if (-not $am.Success) { return $line }
    $items = @([regex]::Matches($am.Groups[1].Value, '"(?:[^"\\]|\\.)*"') | ForEach-Object { $_.Value })
    if ($items.Count -lt 2) { return $line }
    $line.Replace($am.Value, "aliases: [" + ((& $fn $items) -join ", ") + "]")
  }
  $seededShuffle = {
    param($arr, [int]$seed)
    $a = @($arr); $rnd = New-Object System.Random $seed
    for ($k = $a.Count - 1; $k -gt 0; $k--) { $j = $rnd.Next($k + 1); $tmp = $a[$k]; $a[$k] = $a[$j]; $a[$j] = $tmp }
    , $a
  }
  $nameOf = { param($l) [regex]::Match($l, 'name: "((?:[^"\\]|\\.)*)"').Groups[1].Value }
  $nameSorted = [string[]]$entries.Clone()
  [Array]::Sort([string[]]@($nameSorted | ForEach-Object { & $nameOf $_ }), $nameSorted, [System.StringComparer]::Ordinal)
  $perms = @(
    @{ n = "reverse";   games = @($entries[($entries.Count - 1)..0]); alias = { param($x) @($x[($x.Count - 1)..0]) } }
    @{ n = "name順";    games = @($nameSorted);                        alias = { param($x) @($x | Sort-Object) } }
    @{ n = "shuffle(seed=20260919)"; games = @(& $seededShuffle $entries 20260919); alias = { param($x) @(& $seededShuffle $x 7031) } }
  )
  foreach ($p in $perms) {
    $permDir = Join-Path $tmpDir ("perm-" + [guid]::NewGuid().ToString("N").Substring(0, 6))
    New-Item -ItemType Directory -Path $permDir -Force | Out-Null
    $out = [string[]]$coreLines.Clone()
    for ($k = 0; $k -lt $slots.Count; $k++) { $out[$slots[$k]] = & $reorderAliases $p.games[$k] $p.alias }
    [System.IO.File]::WriteAllText((Join-Path $permDir "data-core.js"), ($out -join "`r`n"), (New-Object System.Text.UTF8Encoding $false))
    Copy-Item -LiteralPath $matcher -Destination $permDir
    Copy-Item -LiteralPath (Join-Path $scriptDir "data-playlists.js") -Destination $permDir
    $permOut = Join-Path $permDir "candidates.json"
    & powershell.exe -NoProfile -File (Join-Path $permDir "match-playlist-candidates.ps1") -DiscoveredJson $inputPath -Json $permOut *> (Join-Path $permDir "matcher.log")
    $problems = New-Object System.Collections.Generic.List[string]
    if (-not (Test-Path $permOut)) { $problems.Add("matcher の実行に失敗しました") }
    else {
      $permSig = & $sigOf @((Get-Content $permOut -Raw -Encoding UTF8 | ConvertFrom-Json).candidates)
      foreach ($c in $cases) {
        if ($permSig[$c.n] -ne $baseSig[$c.n]) { $problems.Add("「$($c.title)」 元の並び[$($baseSig[$c.n])] / 並べ替え後[$($permSig[$c.n])]") }
      }
    }
    $ok = ($problems.Count -eq 0)
    if ($ok) { $pass++ } else { $fail++ }
    $label = "F2. GAMES並び順の入れ替えで判定が変わらない($($p.n))"
    Write-Output ("  [{0}] {1}" -f $(if ($ok) { "PASS" } else { "FAIL" }), $label)
    Write-Output ("        先頭ゲーム=「{0}」 / 比較ケース {1} 件" -f (& $nameOf $p.games[0]), $cases.Count)
    foreach ($q in $problems) { Write-Output "        NG: $q" }
    $rows.Add([PSCustomObject]@{ name = $label; title = ""; count = $null; topGame = $null; topConf = $null; ambiguous = $null; tokens = @(); pass = $ok; problems = $problems.ToArray() })
  }

  Write-Output ""
  Write-Output ("PASS: {0}  FAIL: {1}" -f $pass, $fail)

  if ($Json) {
    $jsonDir = Split-Path -Parent $Json
    if ($jsonDir -and -not (Test-Path $jsonDir)) { New-Item -ItemType Directory -Path $jsonDir -Force | Out-Null }
    ([PSCustomObject]@{ pass = $pass; fail = $fail; cases = $rows.ToArray() } | ConvertTo-Json -Depth 6) | Set-Content -Path $Json -Encoding UTF8
    Write-Output "結果をJSONで出力しました: $Json"
  }
  if ($fail -gt 0) { exit 1 }
  exit 0
}
finally {
  if (Test-Path $tmpDir) { Remove-Item -LiteralPath $tmpDir -Recurse -Force -ErrorAction SilentlyContinue }
}
