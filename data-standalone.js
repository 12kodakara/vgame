/**
 * ============================================================
 * 専用再生リストが存在しない実況データ
 * ============================================================
 * YouTube側にゲーム専用の再生リストがない場合はこちらに登録します。
 * format:
 *   single         : 1本だけの単発実況
 *   multi          : 複数本あるが専用再生リストなし
 *   mixed-playlist : 「その他」等の雑多な再生リストに混在
 *
 * 必須: id, title, streamer, game, genre, format
 * single/multi は videos に動画URLを登録します。
 * mixed-playlist は mixedPlaylistUrl と videos の両方を持てます。
 * 実在確認できたURLだけを登録してください。
 * 同じVTuber×ゲームの再生リストが登録済みでも、別シリーズの実況は例外として登録できる(個別指定のみ。validate-data.ps1 が検証する):
 *   separateSeriesFrom(再生リストid・複数はカンマ区切り) / separateSeriesReason(理由) / playlistCheckedAt(YYYY-MM-DD。再生リストに対象動画が無いと確認した日)
 *
 * 以前は data-playlists.js の末尾にありましたが、game.html/streamer.html が
 * 数MBある PLAYLISTS(data-playlists.js)を読み込まずに済むよう、
 * このファイルだけ独立させています(件数が少なく軽量なため、
 * PLAYLISTS を読み込むページ・読み込まないページの両方でこのファイルを
 * 読み込みます)。admin-standalone.html で生成した貼り付け用コードは
 * このファイルの STANDALONE_PLAYS 配列に追記してください。
 */
const STANDALONE_PLAYS = [
  // 登録例(URLは例なのでコメントのまま使用してください)
  // {
  //   id: "single-001",
  //   title: "ゲーム名 単発実況",
  //   streamer: "実況者名",
  //   game: "ゲーム名",
  //   genre: "other",
  //   format: "single",
  //   videos: [
  //     { title: "配信タイトル", url: "https://www.youtube.com/watch?v=...", publishedDate: "2026-01-01" }
  //   ],
  //   note: "専用再生リストなし",
  //   addedDate: "2026-09-09"
  // }
  {
    id: "single-001",
    title: "【夜勤事件】幽霊なんて、科学の力でワンパンです！",
    streamer: "宙科そぴあ",
    game: "夜勤事件",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【夜勤事件】幽霊なんて、科学の力でワンパンです！【宙科そぴあ/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=Ac-DypNuXyc", publishedDate: "2026-09-27" }
    ],
    note: "専用再生リストなし(本人の汎用「ゲーム」再生リストに収録)",
    addedDate: "2026-09-30"
  },
  {
    id: "single-002",
    title: "【ウツロマユ】ヘタレの汚名返上！！！！",
    streamer: "輪堂千速",
    game: "ウツロマユ",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【ウツロマユ】ヘタレの汚名返上！！！！【#輪堂千速 / #hololivedev_is  #FLOWGLOW 】", url: "https://www.youtube.com/watch?v=id2Fds0mOLo", publishedDate: "2026-07-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-09-30"
  },
  {
    id: "single-003",
    title: "【unpacking】うんぱくきんぐ #引っ越し",
    streamer: "花芽すみれ",
    game: "Unpacking",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【unpacking】うんぱくきんぐ #引っ越し【ぶいすぽっ！/花芽すみれ】", url: "https://www.youtube.com/watch?v=U9YP0EIdyTI", publishedDate: "2026-08-20" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-09-30"
  },
  {
    id: "single-004",
    title: "【空気読み。】人外が人間社会で生きるということ。",
    streamer: "熱千めら",
    game: "空気読み。",
    genre: "other",
    format: "single",
    videos: [
      { title: "【空気読み。】人外が人間社会で生きるということ。【ホロライブ/アソビ★まわり隊！/熱千めら】", url: "https://www.youtube.com/watch?v=jo0r-Jq12a0", publishedDate: "2026-09-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-09-30"
  },
  {
    id: "single-005",
    title: "【めっちゃカメレオン】初見の大人気かくれんぼゲーム",
    streamer: "月ノ美兎",
    game: "めっちゃカメレオン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【めっちゃカメレオン】初見の大人気かくれんぼゲーム【サロメ楓アンジュ美兎】", url: "https://www.youtube.com/watch?v=gklbzGVhI3s", publishedDate: "2026-07-05" }
    ],
    note: "専用再生リストなし(本人のコラボ用再生リスト「【コラボ】わっちゃわっちゃ」に収録)",
    addedDate: "2026-09-30"
  },
  {
    id: "single-006",
    title: "【リズム天国ミラクルスターズ】友達の家でWiiでやったっきりのリズ天",
    streamer: "輪堂千速",
    game: "リズム天国 ミラクルスターズ",
    genre: "other",
    format: "single",
    videos: [
      { title: "【リズム天国ミラクルスターズ】友達の家でWiiでやったっきりのリズ天【#輪堂千速 / #hololivedev_is  #FLOWGLOW 】", url: "https://www.youtube.com/watch?v=2N5jkTRmZwA", publishedDate: "2026-07-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-09-30"
  },
  {
    id: "single-007",
    title: "【ときめきメモリアル】完全初見。僕の青春高校生活...ひとり攻略まで！",
    streamer: "轟はじめ",
    game: "ときめきメモリアル",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【ときめきメモリアル】完全初見。僕の青春高校生活...ひとり攻略まで！【轟はじめ/ReGLOSS】※ネタバレ＆告白シーンあります", url: "https://www.youtube.com/watch?v=aPYS9WQdqVs", publishedDate: "2026-06-28" }
    ],
    note: "専用再生リストなし(本人の汎用「ゲーム」再生リストに収録)",
    addedDate: "2026-10-01"
  },
  {
    id: "single-008",
    title: "【夜勤清掃】深夜にお掃除ホラゲ",
    streamer: "轟はじめ",
    game: "夜勤清掃",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【夜勤清掃】深夜にお掃除ホラゲ【轟はじめ/ReGLOSS】", url: "https://www.youtube.com/watch?v=cAVJ8gjGjCQ", publishedDate: "2026-04-05" }
    ],
    note: "専用再生リストなし(本人の汎用「ゲーム」再生リストに収録)",
    addedDate: "2026-10-01"
  },
  {
    id: "single-009",
    title: "【 夜勤清掃 】ホラーゲームをがんばります",
    streamer: "猫又おかゆ",
    game: "夜勤清掃",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 夜勤清掃 】ホラーゲームをがんばります【 猫又おかゆ/ホロライブ 】", url: "https://www.youtube.com/watch?v=hQmMVdWhSg0", publishedDate: "2026-03-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-01"
  },
  {
    id: "single-010",
    title: "【夜勤清掃】ホラゲやる。",
    streamer: "戌神ころね",
    game: "夜勤清掃",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【夜勤清掃】ホラゲやる。", url: "https://www.youtube.com/watch?v=8dDVN2hz3ko", publishedDate: "2026-05-21" }
    ],
    note: "専用再生リストなし(本人のホラゲー再生リストに収録)",
    addedDate: "2026-10-01"
  },
  {
    id: "single-011",
    title: "【 みつめ 】怖がりな二人で異変を探せ！？",
    streamer: "綺々羅々ヴィヴィ",
    game: "みつめ",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 みつめ 】怖がりな二人で異変を探せ！？【#綺々羅々ヴィヴィ #hololiveDEV_IS #FLOWGLOW #水宮枢 】", url: "https://www.youtube.com/watch?v=Bv73ukncvVs", publishedDate: "2026-09-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-01"
  },
  {
    id: "single-012",
    title: "【 鬼子母 Hariti  】怖がりの今年一怖い最恐ホラゲー！",
    streamer: "綺々羅々ヴィヴィ",
    game: "鬼子母 Hariti",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 鬼子母 Hariti  】怖がりの今年一怖い最恐ホラゲー！【#綺々羅々ヴィヴィ #hololiveDEV_IS #FLOWGLOW  】", url: "https://www.youtube.com/watch?v=50PEQJ1GfH8", publishedDate: "2026-09-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-01"
  },
  {
    id: "single-013",
    title: "【心霊物件】大丈夫なので大丈夫です",
    streamer: "月ノ美兎",
    game: "心霊物件",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【心霊物件】大丈夫なので大丈夫です", url: "https://www.youtube.com/watch?v=EOTlRCWHfuw", publishedDate: "2025-03-23" }
    ],
    note: "専用再生リストなし(本人の「単発ゲーム実況」再生リストに収録)",
    addedDate: "2026-10-01"
  },
  {
    id: "single-014",
    title: "【8番出口】怖いの苦手なのじゃ…",
    streamer: "熱千めら",
    game: "8番出口",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【8番出口】怖いの苦手なのじゃ…【ホロライブ/アソビ★まわり隊！/熱千めら】", url: "https://www.youtube.com/watch?v=KNZDbpsAnB8", publishedDate: "2026-10-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-06"
  },
  {
    id: "single-015",
    title: "【GeoGuessr】なぜか場所特定が得意なのじゃ…",
    streamer: "熱千めら",
    game: "GeoGuessr",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【GeoGuessr】なぜか場所特定が得意なのじゃ…【ホロライブ/アソビ★まわり隊！/熱千めら】", url: "https://www.youtube.com/watch?v=z_ZP9E7qJc4", publishedDate: "2026-09-27" },
      { title: "電柱ソムリエの一歩も動かないGeoGuessr【ホロライブ/熱千めら】", url: "https://www.youtube.com/watch?v=0PgUff6IQ-Y", publishedDate: "2026-10-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-06"
  },
  {
    id: "single-016",
    title: "【Melatonin】チルなリズムゲーで まったり過ごそっ！",
    streamer: "宙科そぴあ",
    game: "Melatonin",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Melatonin】チルなリズムゲーで まったり過ごそっ！【宙科そぴあ/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=pLCDnmdf9RU", publishedDate: "2026-10-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-06"
  },
  {
    id: "single-017",
    title: "【8番出口】新たな異変を見つけに行きたいゾ",
    streamer: "戌神ころね",
    game: "8番出口",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【8番出口】新たな異変を見つけに行きたいゾ【戌神ころね】", url: "https://www.youtube.com/watch?v=B0d7rw5tDc8", publishedDate: "2025-09-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-15"
  },
  {
    id: "single-018",
    title: "【Forza Horizon 6】ころねとドライブしよ～～～🚙=3",
    streamer: "戌神ころね",
    game: "Forza Horizon 6",
    genre: "racing",
    format: "single",
    videos: [
      { title: "【Forza Horizon 6】ころねとドライブしよ～～～🚙=3", url: "https://www.youtube.com/watch?v=AJVjf7cwpgY", publishedDate: "2026-06-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-15"
  },
  {
    id: "single-019",
    title: "【リズム天国ミラクルスターズ】遊ぶ【新作/発売したばかり/新しいゲーム】",
    streamer: "戌神ころね",
    game: "リズム天国 ミラクルスターズ",
    genre: "other",
    format: "single",
    videos: [
      { title: "【リズム天国ミラクルスターズ】遊ぶ【新作/発売したばかり/新しいゲーム】", url: "https://www.youtube.com/watch?v=Nx9mOOAA7IA", publishedDate: "2026-07-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-15"
  },
  {
    id: "single-020",
    title: "【 Forza Horizon 6 】東京をドライブしよう～～～💜💜💜",
    streamer: "猫又おかゆ",
    game: "Forza Horizon 6",
    genre: "racing",
    format: "single",
    videos: [
      { title: "【 Forza Horizon 6 】東京をドライブしよう～～～💜💜💜【 猫又おかゆ/ホロライブ 】", url: "https://www.youtube.com/watch?v=1vYyPS-HSe4", publishedDate: "2026-05-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-15"
  },
  {
    id: "single-021",
    title: "【ゼンレスゾーンゼロ】はじめてのゼンゼロ！たのしみ！",
    streamer: "花芽すみれ",
    game: "ゼンレスゾーンゼロ",
    genre: "rpg",
    format: "single",
    videos: [
      { title: "【ゼンレスゾーンゼロ】はじめてのゼンゼロ！たのしみ！【ぶいすぽっ！/花芽すみれ】", url: "https://www.youtube.com/watch?v=UTNfEMgOkbc", publishedDate: "2026-08-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-15"
  },
  {
    id: "single-022",
    title: "【利用規約に同意したい】が、難しいらしい(´;ω;｀)",
    streamer: "花芽すみれ",
    game: "利用規約に同意したい",
    genre: "action",
    format: "single",
    videos: [
      { title: "【利用規約に同意したい】が、難しいらしい(´;ω;｀)【ぶいすぽっ！/花芽すみれ】", url: "https://www.youtube.com/watch?v=6S9XXO5nQMM", publishedDate: "2025-12-25" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-15"
  },
  {
    id: "single-023",
    title: "【R.E.P.O.】このゲーム5人でできるんだ",
    streamer: "花芽すみれ",
    game: "R.E.P.O.",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【R.E.P.O.】このゲーム5人でできるんだ【ぶいすぽっ！/花芽すみれ】", url: "https://www.youtube.com/watch?v=RvuA9YralLw", publishedDate: "2026-01-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-15"
  },
  {
    id: "single-024",
    title: "【 HoloCure 】久しぶりのホロキュア！",
    streamer: "綺々羅々ヴィヴィ",
    game: "HoloCure",
    genre: "action",
    format: "single",
    videos: [
      { title: "【 HoloCure 】久しぶりのホロキュア！【#綺々羅々ヴィヴィ #hololiveDEV_IS #FLOWGLOW】", url: "https://www.youtube.com/watch?v=akRYyULNYAc", publishedDate: "2026-07-14" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-15"
  },
  {
    id: "single-025",
    title: "【めっちゃカメレオン】視聴者参加型！大阪でみんなと遊びたい！",
    streamer: "綺々羅々ヴィヴィ",
    game: "めっちゃカメレオン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【めっちゃカメレオン】視聴者参加型！大阪でみんなと遊びたい！【#綺々羅々ヴィヴィ #hololiveDEV_IS #FLOWGLOW】", url: "https://www.youtube.com/watch?v=90J4KKSex-A", publishedDate: "2026-08-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-15"
  },
  {
    id: "single-026",
    title: "【 スーパーマリオブラザーズ2 】久しぶりにマリオやる～～～🍄✦",
    streamer: "猫又おかゆ",
    game: "スーパーマリオブラザーズ2",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【 スーパーマリオブラザーズ2 】久しぶりにマリオやる～～～🍄✦【 猫又おかゆ/ホロライブ 】", url: "https://www.youtube.com/watch?v=D0PuyuYKFbc", publishedDate: "2026-04-09" },
      { title: "【 スーパーマリオブラザーズ2 】久しぶりにマリオやる～～～🍄✦#02【 猫又おかゆ/ホロライブ 】", url: "https://www.youtube.com/watch?v=b7DBD1coWD0", publishedDate: "2026-04-10" },
      { title: "【 スーパーマリオブラザーズ2 】久しぶりにマリオやる～～～🍄✦#03【 猫又おかゆ/ホロライブ 】", url: "https://www.youtube.com/watch?v=KjzhivMGKfY", publishedDate: "2026-04-16" },
      { title: "【 スーパーマリオブラザーズ2 】久しぶりにマリオやる～～～🍄✦#最終回【 猫又おかゆ/ホロライブ 】", url: "https://www.youtube.com/watch?v=7LNpmgkK85k", publishedDate: "2026-04-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-15"
  },
  {
    id: "single-027",
    title: "【ポケモンZA㊗発売】Pokémon LEGENDS Z-A遊ぶぞおおおおおおおおおお！！！！",
    streamer: "戌神ころね",
    game: "Pokémon LEGENDS Z-A",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【ポケモンZA㊗発売】Pokémon LEGENDS Z-A遊ぶぞおおおおおおおおおお！！！！【戌神ころね】", url: "https://www.youtube.com/watch?v=cIU9vmiDewQ", publishedDate: "2025-10-16" },
      { title: "#2【ポケモンZA㊗発売】Pokémon LEGENDS Z-A遊ぶぞおおおおおおおおおお！！！！【戌神ころね】", url: "https://www.youtube.com/watch?v=QIZ6EJN0Bxs", publishedDate: "2025-10-16" },
      { title: "#3【ポケモンZA㊗発売】Pokémon LEGENDS Z-A遊ぶぞおおおおおおおおおお！！！！【戌神ころね】", url: "https://www.youtube.com/watch?v=Dwll_KR3m_Y", publishedDate: "2025-10-17" },
      { title: "【ポケモンZA】クリア後を楽しむの巻。伝説のポケモンほしい！！！", url: "https://www.youtube.com/watch?v=SOPKN5jgUpU", publishedDate: "2025-10-21" },
      { title: "【ポケモンZA】図鑑埋めるまで終われまテン！？", url: "https://www.youtube.com/watch?v=OdkJFj7b7Gw", publishedDate: "2025-11-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-15"
  },
  {
    id: "single-028",
    title: "#1【バイオハザード HDリマスター】やるです。",
    streamer: "戌神ころね",
    game: "バイオハザード HDリマスター",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "#1【バイオハザード HDリマスター】やるです。", url: "https://www.youtube.com/watch?v=h3joGokdAiM", publishedDate: "2026-09-29" },
      { title: "#2【バイオハザード HDリマスター】やるです。", url: "https://www.youtube.com/watch?v=_eZmv3qcm9w", publishedDate: "2026-10-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-15"
  },
  {
    id: "single-029",
    title: "【利用規約に同意したい】ころねの復帰に同意して♡",
    streamer: "戌神ころね",
    game: "利用規約に同意したい",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【利用規約に同意したい】ころねの復帰に同意して♡", url: "https://www.youtube.com/watch?v=u3LX06MaZOY", publishedDate: "2026-02-02" },
      { title: "【利用規約に同意したい】ころねの復帰に同意して♡ぱーとツー♡", url: "https://www.youtube.com/watch?v=iEqeynwejQQ", publishedDate: "2026-02-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-15"
  },
  {
    id: "single-030",
    title: "【利用規約に同意したい】利用規約に同意しますん",
    streamer: "獅白ぼたん",
    game: "利用規約に同意したい",
    genre: "action",
    format: "single",
    videos: [
      { title: "【利用規約に同意したい】利用規約に同意しますん【獅白ぼたん/ホロライブ】", url: "https://www.youtube.com/watch?v=tdCaDO2y6N0", publishedDate: "2025-12-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-17"
  },
  {
    id: "single-031",
    title: "【 利用規約に同意したい 】余裕綽々",
    streamer: "小森めと",
    game: "利用規約に同意したい",
    genre: "action",
    format: "single",
    videos: [
      { title: "【 利用規約に同意したい 】余裕綽々【 ぶいすぽっ！ / 小森めと 】", url: "https://www.youtube.com/watch?v=0GfcL_UYZeA", publishedDate: "2026-01-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-17"
  },
  {
    id: "single-032",
    title: "【 利用規約に同意したい 】 普通にキレます",
    streamer: "橘ひなの",
    game: "利用規約に同意したい",
    genre: "action",
    format: "single",
    videos: [
      { title: "【 利用規約に同意したい 】 普通にキレます【ぶいすぽっ！/橘ひなの】", url: "https://www.youtube.com/watch?v=V9MjPwyqenE", publishedDate: "2026-01-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-17"
  },
  {
    id: "single-033",
    title: "【利用規約に同意したい】　したいちゃう、すんねん！！！！！！！！！！",
    streamer: "蝶屋はなび",
    game: "利用規約に同意したい",
    genre: "action",
    format: "single",
    videos: [
      { title: "【利用規約に同意したい】　したいちゃう、すんねん！！！！！！！！！！　【 ぶいすぽっ！ ⁠/蝶屋はなび 】", url: "https://www.youtube.com/watch?v=kTnalJSxvro", publishedDate: "2025-12-25" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-17"
  },
  {
    id: "single-034",
    title: "◤ 利用規約に同意したい ◢　同意しかないのだが",
    streamer: "龍巻ちせ",
    game: "利用規約に同意したい",
    genre: "action",
    format: "single",
    videos: [
      { title: "◤ 利用規約に同意したい ◢　同意しかないのだが　◤ぶいすぽっ！ #龍巻ちせ ⁠◢", url: "https://www.youtube.com/watch?v=dQ0sjO0fL1w", publishedDate: "2026-02-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-17"
  },
  {
    id: "single-035",
    title: "【利用規約に同意したい】さすがにすぐ終わるっしょｗ",
    streamer: "千燈ゆうひ",
    game: "利用規約に同意したい",
    genre: "action",
    format: "single",
    videos: [
      { title: "【利用規約に同意したい】さすがにすぐ終わるっしょｗ【 ぶいすぽっ！ / 千燈ゆうひ 】", url: "https://www.youtube.com/watch?v=uraxCsKy5GE", publishedDate: "2025-12-31" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-17"
  },
  {
    id: "single-036",
    title: "【利用規約に同意したい】同意するだけでいいんだよね？",
    streamer: "兎咲ミミ",
    game: "利用規約に同意したい",
    genre: "action",
    format: "single",
    videos: [
      { title: "【利用規約に同意したい】同意するだけでいいんだよね？【ぶいすぽ/兎咲ミミ】", url: "https://www.youtube.com/watch?v=fJDJ1geW548", publishedDate: "2026-01-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-17"
  },
  {
    id: "single-037",
    title: "【 利用規約に同意したい 】今日できなかったら2026年も挑戦します",
    streamer: "神成きゅぴ",
    game: "利用規約に同意したい",
    genre: "action",
    format: "single",
    videos: [
      { title: "【 利用規約に同意したい 】今日できなかったら2026年も挑戦します【ぶいすぽ/神成きゅぴ】", url: "https://www.youtube.com/watch?v=QIutehAgh9U", publishedDate: "2025-12-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-17"
  },
  {
    id: "single-038",
    title: "【 利用規約に同意したい】爆速で終わらしてやる",
    streamer: "花芽なずな",
    game: "利用規約に同意したい",
    genre: "action",
    format: "single",
    videos: [
      { title: "【 利用規約に同意したい】爆速で終わらしてやる【ぶいすぽ/花芽なずな】", url: "https://www.youtube.com/watch?v=yUiwBqjBkPA", publishedDate: "2025-12-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-17"
  },
  {
    id: "single-039",
    title: "【利用規約に同意したい】利用規約に同意して生活リズムを直す",
    streamer: "紡木こかげ",
    game: "利用規約に同意したい",
    genre: "action",
    format: "single",
    videos: [
      { title: "【利用規約に同意したい】利用規約に同意して生活リズムを直す【ぶいすぽっ！ / 紡木こかげ】", url: "https://www.youtube.com/watch?v=OgBYjwZjR-A", publishedDate: "2026-06-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-17"
  },
  {
    id: "single-040",
    title: "【 利用規約に同意したい 】最速でクリアして最高のクリスマスにしようね☺",
    streamer: "鷹嶺ルイ",
    game: "利用規約に同意したい",
    genre: "action",
    format: "single",
    videos: [
      { title: "【 利用規約に同意したい 】最速でクリアして最高のクリスマスにしようね☺【鷹嶺ルイ/ ホロライブ】", url: "https://www.youtube.com/watch?v=uTPPpoWnwl0", publishedDate: "2025-12-25" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-17"
  },
  {
    id: "single-041",
    title: "【 利用規約に同意したい 】ぺこーら先輩から送られたゲームやってみる！！！！！",
    streamer: "音乃瀬奏",
    game: "利用規約に同意したい",
    genre: "action",
    format: "single",
    videos: [
      { title: "【 利用規約に同意したい 】ぺこーら先輩から送られたゲームやってみる！！！！！【音乃瀬奏】#hololiveDEV_IS #ReGLOSS", url: "https://www.youtube.com/watch?v=cJ8bg4oeo_8", publishedDate: "2026-01-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-17"
  },
{
    id: "single-042",
    title: "【バイオハザード６】ポンコツバイオでゆくレオン・ヘレナ編クリア耐久",
    streamer: "さくらみこ",
    game: "バイオハザード6",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【バイオハザード６】ポンコツバイオでゆくレオン・ヘレナ編クリア耐久【ホロライブ/#みこったかにぇ】", url: "https://www.youtube.com/watch?v=TIJctYljVA0", publishedDate: "2026-10-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-043",
    title: "【鳴潮】ストーリーとガチャいくぞ！！",
    streamer: "夏色まつり",
    game: "鳴潮",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【鳴潮】ストーリーとガチャいくぞ！！【ホロライブ/夏色まつり】", url: "https://www.youtube.com/watch?v=oIDOMuxSz8I", publishedDate: "2026-09-30" },
      { title: "【 鳴潮 】今日は姫に守護ってもらうポルまちゅ！【ホロライブ/夏色まつり】", url: "https://www.youtube.com/watch?v=JNOjAFc5oso", publishedDate: "2026-10-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-044",
    title: "【R.E.P.O.】ひさしぶりのREPO！はじめ視点",
    streamer: "轟はじめ",
    game: "R.E.P.O.",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【R.E.P.O.】ひさしぶりのREPO！はじめ視点【轟はじめ/ReGLOSS】", url: "https://www.youtube.com/watch?v=g3XDlsGUU8w", publishedDate: "2026-09-20" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-045",
    title: "【デュエプレ】そんなに怖いか？新世壊が！！新弾「虹帝∞命動」開封！！",
    streamer: "社築",
    game: "デュエル・マスターズ プレイス",
    genre: "other",
    format: "single",
    videos: [
      { title: "【デュエプレ】そんなに怖いか？新世壊が！！新弾「虹帝∞命動」開封！！【にじさんじ/社築】", url: "https://www.youtube.com/watch?v=eN92w-z7j_8", publishedDate: "2026-09-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-046",
    title: "【逆転裁判123 成歩堂セレクション】※ネタバレ有 めっちゃ久しぶりに話進める！",
    streamer: "春崎エアル",
    game: "逆転裁判123 成歩堂セレクション",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【逆転裁判123 成歩堂セレクション】※ネタバレ有 めっちゃ久しぶりに話進める！【春崎エアル/にじさんじ】", url: "https://www.youtube.com/watch?v=3mkR6gvUAmM", publishedDate: "2026-10-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-047",
    title: "【壺おじ】目指すんだ…！圧倒的高み…ッ！！",
    streamer: "百灯キョーコ",
    game: "Getting Over It",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【壺おじ】目指すんだ…！圧倒的高み…ッ！！【百灯キョーコ/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=ai5tJOVZwUU", publishedDate: "2026-09-28" },
      { title: "【壺おじ】シーズン２、遂に解禁【百灯キョーコ/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=yLNe1445sNs", publishedDate: "2026-10-29" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-048",
    title: "【ポケコロツイン】かざまの着せ替えセンスを見せるときが来たか・・・！",
    streamer: "風真いろは",
    game: "ポケコロツイン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【ポケコロツイン】かざまの着せ替えセンスを見せるときが来たか・・・！【風真いろは/ホロライブ】", url: "https://www.youtube.com/watch?v=dTouiXf4DiA", publishedDate: "2026-09-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-049",
    title: "【夜勤事件】コワクナイ。",
    streamer: "鈴鳴つづり",
    game: "夜勤事件",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【夜勤事件】コワクナイ。【鈴鳴つづり/ホロライブ/アソビ★まわり隊！】 #ホロライブ #アソビまわり隊  #つづり配達中", url: "https://www.youtube.com/watch?v=gTT0Af4vYyI", publishedDate: "2026-10-10" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-050",
    title: "【幻想水滸伝】教えて！幻想水滸伝！！",
    streamer: "大空スバル",
    game: "幻想水滸伝I&II HDリマスター 門の紋章戦争/デュナン統一戦争",
    genre: "rpg",
    format: "single",
    videos: [
      { title: "【幻想水滸伝】教えて！幻想水滸伝！！【ホロライブ/大空スバル 姫森ルーナ 獅白ぼたん】", url: "https://www.youtube.com/watch?v=xhYUcXSiiz4", publishedDate: "2026-10-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-051",
    title: "【7Days to Die】初参戦！初心者なので教えてもらいながら！！",
    streamer: "夏色まつり",
    game: "7 Days to Die",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【7Days to Die】初参戦！初心者なので教えてもらいながら！！#ホロ7大豆劇場 【ホロライブ/夏色まつり】", url: "https://www.youtube.com/watch?v=zSlhsP1jHwE", publishedDate: "2026-08-18" },
      { title: "【7Days to Die】エイムで７日目を乗り越える～！#ホロ7大豆劇場 【ホロライブ/夏色まつり】", url: "https://www.youtube.com/watch?v=yncG6v5Bu0E", publishedDate: "2026-08-19" },
      { title: "【7Days to Die】引っ越したらしい！クエスト受けまくり～！#ホロ7大豆劇場 【ホロライブ/夏色まつり】", url: "https://www.youtube.com/watch?v=shTjdf6aE5g", publishedDate: "2026-08-24" },
      { title: "【7Days to Die】砂漠あちあちゾンビ！！#ホロ7大豆劇場 【ホロライブ/夏色まつり】", url: "https://www.youtube.com/watch?v=HULJY5ZMKmo", publishedDate: "2026-09-08" },
      { title: "【7Days to Die】冷静にさばいていくッ！！#ホロ7大豆劇場 【ホロライブ/夏色まつり】", url: "https://www.youtube.com/watch?v=eBrln7M6Rdo", publishedDate: "2026-09-08" },
      { title: "【7Days to Die】銃がつよくなりました！#ホロ7大豆劇場 【ホロライブ/夏色まつり】", url: "https://www.youtube.com/watch?v=eX02LKDWsk4", publishedDate: "2026-09-09" },
      { title: "【7Days to Die】立てこもり！襲撃に耐えろ！！#ホロ7大豆劇場 【ホロライブ/夏色まつり】", url: "https://www.youtube.com/watch?v=lra3XyTDKhE", publishedDate: "2026-09-15" },
      { title: "【7Days to Die】荒地でクエスト回しまくり～！#ホロ7大豆劇場 【ホロライブ/夏色まつり】", url: "https://www.youtube.com/watch?v=lpejWDQTlJU", publishedDate: "2026-09-17" },
      { title: "【7Days to Die】最終日！背中はまかせた～！！#ホロ7大豆劇場 【ホロライブ/夏色まつり】", url: "https://www.youtube.com/watch?v=vHj0NCLwo-k", publishedDate: "2026-09-20" },
      { title: "【7Days to Die】番外編！高難易度クエストいくぞ～！#ホロ7大豆劇場 【ホロライブ/夏色まつり】", url: "https://www.youtube.com/watch?v=W4kIcPlxUTU", publishedDate: "2026-09-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
{
    id: "single-052",
    title: "【めっちゃカメレオン】今頃！やっと初プレイのめっちゃカメレオンwith謎いつメン",
    streamer: "社築",
    game: "めっちゃカメレオン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【めっちゃカメレオン】今頃！！やっと初プレイのめっちゃカメレオンwith謎いつメン【にじさんじ/社築】", url: "https://www.youtube.com/watch?v=oVd8OJGrLDs", publishedDate: "2026-10-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-053",
    title: "【アソビ大全】「運」の熱千めら VS「知」の宙科そぴあ",
    streamer: "熱千めら",
    game: "世界のアソビ大全51",
    genre: "other",
    format: "single",
    videos: [
      { title: "【アソビ大全】「運」の熱千めら VS「知」の宙科そぴあ【ホロライブ】", url: "https://www.youtube.com/watch?v=LyPzb9zrjXU", publishedDate: "2026-10-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-054",
    title: "事故物件をあーだこーだ ※ネタバレ禁止  | 日本事故物件監視協会 -JSP-",
    streamer: "叶",
    game: "日本事故物件監視協会",
    genre: "horror",
    format: "single",
    videos: [
      { title: "事故物件をあーだこーだ ※ネタバレ禁止  | 日本事故物件監視協会 -JSP-【にじさんじ/叶】", url: "https://www.youtube.com/watch?v=ACLr0oq58u0", publishedDate: "2026-09-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-055",
    title: "BDX二次会カメレオンらしい  | めっちゃカメレオン",
    streamer: "叶",
    game: "めっちゃカメレオン",
    genre: "other",
    format: "single",
    videos: [
      { title: "BDX二次会カメレオンらしい  | めっちゃカメレオン【にじさんじ/叶】", url: "https://www.youtube.com/watch?v=A4TtiPNZbgg", publishedDate: "2026-09-29" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-056",
    title: "【初】３Dで莉々華とリングフィット アドベンチャー！",
    streamer: "轟はじめ",
    game: "リングフィットアドベンチャー",
    genre: "sports",
    format: "single",
    videos: [
      { title: "【初】３Dで莉々華とリングフィット アドベンチャー！【轟はじめ/ホロライブReGLOSS】", url: "https://www.youtube.com/watch?v=Qv7M3pSYW5U", publishedDate: "2026-10-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-057",
    title: "ありえんスマートな2人によるSuper Bunny Man",
    streamer: "宙科そぴあ",
    game: "Super Bunny Man",
    genre: "action",
    format: "single",
    videos: [
      { title: "ありえんスマートな2人によるSuper Bunny Man【宙科そぴあ/鈴鳴つづり/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=fGnE7S2OFfo", publishedDate: "2026-10-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-058",
    title: "【#ホロ夏Among Us】アツいAmong Usが…くるッ…！",
    streamer: "百鬼あやめ",
    game: "Among Us",
    genre: "other",
    format: "single",
    videos: [
      { title: "【#ホロ夏Among Us】アツいAmong Usが…くるッ…！【百鬼あやめ/ホロライブ】", url: "https://www.youtube.com/watch?v=sB05O-NIXKQ", publishedDate: "2026-08-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-059",
    title: "【ホラー】カフェの仕事？憧れてたんです！ | 閉店事件",
    streamer: "百灯キョーコ",
    game: "閉店事件",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【ホラー】カフェの仕事？憧れてたんです！ | 閉店事件【百灯キョーコ/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=yT6Sp7JtRVY", publishedDate: "2026-10-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-060",
    title: "【EN】First time playing Five Nights at Freddy's! | FNAF",
    streamer: "百灯キョーコ",
    game: "Five Nights at Freddy's",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【EN】First time playing Five Nights at Freddy's!! | FNAF【Hyakuto Kyoko/Hololive】", url: "https://www.youtube.com/watch?v=UoDgaiOpxIw", publishedDate: "2026-10-17" },
      { title: "【EN】I'm back at Five Nights at Freddy's!! | FNAF【Hyakuto Kyoko/Hololive】", url: "https://www.youtube.com/watch?v=hgqohSU3vpg", publishedDate: "2026-10-20" },
      { title: "【EN】I’m gonna become a FNAF master!!  | Five Nights at Freddy's 2【Hyakuto Kyoko/Hololive】", url: "https://www.youtube.com/watch?v=Zrchcy1PtV0", publishedDate: "2026-10-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-061",
    title: "魔法少女ノ魔女裁判｜ この中に、魔女になった少女がいる ※ネタバレ注意",
    streamer: "夕陽リリ",
    game: "魔法少女ノ魔女裁判",
    genre: "horror",
    format: "single",
    videos: [
      { title: "▶︎▷ 魔法少女ノ魔女裁判｜ この中に、魔女になった少女がいる ※ネタバレ注意 ｜ 夕陽リリ ￤ にじさんじ", url: "https://www.youtube.com/watch?v=WUfZtcK1S0o", publishedDate: "2026-09-27" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-062",
    title: "宇宙探検隊 | No Man's Sky",
    streamer: "静凛",
    game: "No Man's Sky",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "🚀 | 宇宙探検隊 | No Man's Sky【静凛/にじさんじ】", url: "https://www.youtube.com/watch?v=C9HmvFjdt0U", publishedDate: "2026-10-08" },
      { title: "🚀02 | 宇宙探検隊 | No Man's Sky【静凛/にじさんじ】", url: "https://www.youtube.com/watch?v=z9S8tElDSs4", publishedDate: "2026-10-09" },
      { title: "🚀03 | 宇宙探検隊 | No Man's Sky【静凛/にじさんじ】", url: "https://www.youtube.com/watch?v=GUMIbX_CXig", publishedDate: "2026-10-10" },
      { title: "🚀04 | 宇宙探検隊 | No Man's Sky【静凛/にじさんじ】", url: "https://www.youtube.com/watch?v=A-ZR6yqnsuo", publishedDate: "2026-10-11" },
      { title: "🚀05 | 宇宙探検隊 | No Man's Sky【静凛/にじさんじ】", url: "https://www.youtube.com/watch?v=EiGBwXyY7fE", publishedDate: "2026-10-13" },
      { title: "🚀06 | コルベットver1.0完成!! | No Man's Sky【静凛/にじさんじ】", url: "https://www.youtube.com/watch?v=ODv3y376gFg", publishedDate: "2026-10-14" },
      { title: "🚀07 | 今日の宇宙は | No Man's Sky【静凛/にじさんじ】", url: "https://www.youtube.com/watch?v=26hGhUBOR1k", publishedDate: "2026-10-15" },
      { title: "🚀08 | 宇宙船… | No Man's Sky【静凛/にじさんじ】", url: "https://www.youtube.com/watch?v=LbjXZEee92Y", publishedDate: "2026-10-16" },
      { title: "🚀共同探検23 01 | No Man's Sky【静凛/にじさんじ】", url: "https://www.youtube.com/watch?v=sqxAKcovqtU", publishedDate: "2026-10-18" },
      { title: "🚀共同探検23 02 | No Man's Sky【静凛/にじさんじ】", url: "https://www.youtube.com/watch?v=mxUlqfGxP7E", publishedDate: "2026-10-19" },
      { title: "🚀共同探検23 03 | No Man's Sky【静凛/にじさんじ】", url: "https://www.youtube.com/watch?v=ah706yKX4jA", publishedDate: "2026-10-22" },
      { title: "🚀共同探検23 04 | No Man's Sky【静凛/にじさんじ】", url: "https://www.youtube.com/watch?v=CDMB23_t5pU", publishedDate: "2026-10-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-063",
    title: "【#生スバル】キャプテン翼2 WORLD FIGHTERS やるしゅばあああああああああああああああああああああああああああ！",
    streamer: "大空スバル",
    game: "キャプテン翼2 WORLD FIGHTERS",
    genre: "sports",
    format: "multi",
    videos: [
      { title: "【#生スバル】キャプテン翼2 WORLD FIGHTERS やるしゅばあああああああああああああああああああああああああああ！！！！！！！【ホロライブ/大空スバル】", url: "https://www.youtube.com/watch?v=uEJk1HN5AyM", publishedDate: "2026-09-26" },
      { title: "【#2】キャプテン翼2 WORLD FIGHTERS やるしゅばあああああああああああああああああああああああああああ！！！！！！！【ホロライブ/大空スバル】", url: "https://www.youtube.com/watch?v=SqQWD7yy06U", publishedDate: "2026-09-27" },
      { title: "【#3】キャプテン翼2 WORLD FIGHTERS やるしゅばあああああああああああああああああああああああああああ！！！！！！！【ホロライブ/大空スバル】", url: "https://www.youtube.com/watch?v=nVLlI4TBy_w", publishedDate: "2026-10-03" },
      { title: "【#4】キャプテン翼2 WORLD FIGHTERS やるしゅばあああああああああああああああああああああああああああ！！！！！！！【ホロライブ/大空スバル】", url: "https://www.youtube.com/watch?v=BOjKLly-bLQ", publishedDate: "2026-10-04" },
      { title: "【#5】キャプテン翼2 WORLD FIGHTERS やるしゅばあああああああああああああああああああああああああああ！！！！！！！【ホロライブ/大空スバル】", url: "https://www.youtube.com/watch?v=VgVoVniznX8", publishedDate: "2026-10-10" },
      { title: "【#最終回】キャプテン翼2 WORLD FIGHTERS やるしゅばあああああああああああああああああああああああああああ！！！！！！！【ホロライブ/大空スバル】", url: "https://www.youtube.com/watch?v=QeppR1Vk3_g", publishedDate: "2026-10-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-064",
    title: "【ELDEN RING/エルデンリング】俺は王になる男だ",
    streamer: "卯月コウ",
    game: "ELDEN RING",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【ELDEN RING/エルデンリング】俺は王になる男だ #1【にじさんじ/卯月コウ】", url: "https://www.youtube.com/watch?v=71HA995ZF64", publishedDate: "2026-10-11" },
      { title: "【ELDEN RING/エルデンリング】マルギット倒せたんだから王になれる #2【にじさんじ/卯月コウ】", url: "https://www.youtube.com/watch?v=0Fn_4V4rm4Y", publishedDate: "2026-10-11" },
      { title: "【ELDEN RING/エルデンリング】おいそこどけキングのお通り  #３【にじさんじ/卯月コウ】", url: "https://www.youtube.com/watch?v=mjoNPXV498A", publishedDate: "2026-10-15" },
      { title: "【ELDEN RING/エルデンリング】魔女BBA倒して王になる  #４【にじさんじ/卯月コウ】", url: "https://www.youtube.com/watch?v=5JHuwA7WrOY", publishedDate: "2026-10-18" },
      { title: "【ELDEN RING/エルデンリング】竜の力で王になる  #5【にじさんじ/卯月コウ】", url: "https://www.youtube.com/watch?v=kPRq0aJiQy8", publishedDate: "2026-10-19" },
      { title: "【ELDEN RING/エルデンリング】星が落ちた地  #6【にじさんじ/卯月コウ】", url: "https://www.youtube.com/watch?v=vyR2fvR-8aQ", publishedDate: "2026-10-23" },
      { title: "【ELDEN RING/エルデンリング】王都を侵略して王になる #7【にじさんじ/卯月コウ】", url: "https://www.youtube.com/watch?v=ck6sBHiVx2Y", publishedDate: "2026-10-25" },
      { title: "【ELDEN RING/エルデンリング】王都完結、そして火山も破壊する #8【にじさんじ/卯月コウ】", url: "https://www.youtube.com/watch?v=NDlq2Z8MBcA", publishedDate: "2026-10-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-065",
    title: "【EN】#1 FIRST TIME PLAYING Cuphead",
    streamer: "百灯キョーコ",
    game: "Cuphead",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【EN】#1 FIRST TIME PLAYING Cuphead【Hyakuto Kyoko/Hololive】", url: "https://www.youtube.com/watch?v=n1VcCnoPHds", publishedDate: "2026-10-09" },
      { title: "【EN】#2 I'm already in love with this game! | Cuphead【Hyakuto Kyoko/Hololive】", url: "https://www.youtube.com/watch?v=GGHPveb5wFU", publishedDate: "2026-10-11" },
      { title: "【EN】#3 Continuing on the 2nd Isle!! | Cuphead【Hyakuto Kyoko/Hololive】", url: "https://www.youtube.com/watch?v=1xNlquw8BYw", publishedDate: "2026-10-14" },
      { title: "【EN】#4 Can I finish the 2nd Isle today? | Cuphead【Hyakuto Kyoko/Hololive】", url: "https://www.youtube.com/watch?v=CVsPXWqiD8k", publishedDate: "2026-10-16" },
      { title: "【EN】#5 YAY!! I made it to the 3rd Isle!! | Cuphead【Hyakuto Kyoko/Hololive】", url: "https://www.youtube.com/watch?v=HhcEbmmIkFY", publishedDate: "2026-10-22" },
      { title: "【EN】#6 YAY!! I made it to the 3rd Isle!! | Cuphead【Hyakuto Kyoko/Hololive】", url: "https://www.youtube.com/watch?v=FLSPXynYTJ0", publishedDate: "2026-10-26" },
      { title: "【EN】#7 WHO IS LEFT!? I'M COMING FOR YOU!!!! | Cuphead【Hyakuto Kyoko/Hololive】", url: "https://www.youtube.com/watch?v=kYxfR1beO4o", publishedDate: "2026-10-31" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-066",
    title: "VALORANT イモータルを目指す!",
    streamer: "鈴鳴つづり",
    game: "VALORANT",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "VALORANT イモータルを目指す!! 　#１【鈴鳴つづり/ホロライブ/アソビ★まわり隊！】 #ホロライブ #アソビまわり隊  #つづり配達中", url: "https://www.youtube.com/watch?v=8GlaHUbu95o", publishedDate: "2026-09-28" },
      { title: "VALORANT イモータルを目指す!! 　#２【鈴鳴つづり/ホロライブ/アソビ★まわり隊！】 #ホロライブ #アソビまわり隊  #つづり配達中", url: "https://www.youtube.com/watch?v=8w3b1H5ww5Q", publishedDate: "2026-09-29" },
      { title: "VALORANT イモータルを目指す!! 　#３【鈴鳴つづり/ホロライブ/アソビ★まわり隊！】 #ホロライブ #アソビまわり隊  #つづり配達中", url: "https://www.youtube.com/watch?v=pvcMRIQ9jwQ", publishedDate: "2026-10-12" },
      { title: "VALORANT イモータルを目指す!! 　#４【鈴鳴つづり/ホロライブ/アソビ★まわり隊！】 #ホロライブ #アソビまわり隊  #つづり配達中", url: "https://www.youtube.com/watch?v=ZspvK4EGpWY", publishedDate: "2026-10-16" },
      { title: "VALORANT イモータルを目指す!! #５　【鈴鳴つづり/ホロライブ/アソビ★まわり隊！】 #ホロライブ #アソビまわり隊  #つづり配達中", url: "https://www.youtube.com/watch?v=aAAvIiof87M", publishedDate: "2026-10-24" },
      { title: "VALORANT 先行体験！！新キャラ(HUSH)をお試しで使います...!!!　【鈴鳴つづり/ホロライブ/アソビ★まわり隊！】 #ホロライブ #アソビまわり隊  #つづり配達中", url: "https://www.youtube.com/watch?v=zpOdryzEx00", publishedDate: "2026-10-27" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-067",
    title: "【空の軌跡 the 2nd】完全初見！2ndいくぞおおおおおお！※ネタバレあり",
    streamer: "博衣こより",
    game: "空の軌跡 the 2nd",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【空の軌跡 the 2nd】完全初見！2ndいくぞおおおおおお！！！！！！！！！【博衣こより/ホロライブ】※ネタバレあり", url: "https://www.youtube.com/watch?v=Ibd0E7cEr1M", publishedDate: "2026-10-03" },
      { title: "【空の軌跡 the 2nd】完全初見！第1章プレイ中！withシェラ姉だよ～！ #2 【博衣こより/ホロライブ】※ネタバレあり", url: "https://www.youtube.com/watch?v=d3_-HSxjShc", publishedDate: "2026-10-04" },
      { title: "【空の軌跡 the 2nd】完全初見！第2章突入！withシェラ姉！ #3 【博衣こより/ホロライブ】※ネタバレあり", url: "https://www.youtube.com/watch?v=z8qmbc8BMC8", publishedDate: "2026-10-10" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-068",
    title: "#1 神ゲーに挑むぞー！ | 都市伝説解体センター　※ネタバレ注意",
    streamer: "百灯キョーコ",
    game: "都市伝説解体センター",
    genre: "other",
    format: "multi",
    videos: [
      { title: "#1 神ゲーに挑むぞー！！！ | 都市伝説解体センター　※ネタバレ注意【百灯キョーコ/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=zscbFBdOvyI", publishedDate: "2026-10-02" },
      { title: "#2 更なる謎の解明に！いざああああ！！！ | 都市伝説解体センター　※ネタバレ注意【百灯キョーコ/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=255rLPEHoi8", publishedDate: "2026-10-12" },
      { title: "#3 深まる謎も、全部解き明かすよーー！！！ | 都市伝説解体センター　※ネタバレ注意【百灯キョーコ/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=yaGBdBwtvWA", publishedDate: "2026-10-19" },
      { title: "#4 審判の日が近づく！？今回も謎をガンガン解いてこーー！！！ | 都市伝説解体センター　※ネタバレ注意【百灯キョーコ/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=BtIXGeBO2dU", publishedDate: "2026-10-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-069",
    title: "日本事故物件監視協会 -Japan Stigmatized Property- ｜ ホラーゲーム",
    streamer: "夕陽リリ",
    game: "日本事故物件監視協会",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "▶︎▷ 日本事故物件監視協会 -Japan Stigmatized Property- ｜ ホラーゲーム ｜ 夕陽リリ ￤ にじさんじ", url: "https://www.youtube.com/watch?v=uL1Uc-8zDeg", publishedDate: "2026-10-06" },
      { title: "▶︎▷ 日本事故物件監視協会 -Japan Stigmatized Property- ｜ ホラーゲーム2 ｜ 夕陽リリ ￤ にじさんじ", url: "https://www.youtube.com/watch?v=EuC6bpuiZDo", publishedDate: "2026-10-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
{
    id: "single-070",
    title: "【 🎮パラノマサイト FILE23 本所七不思議 / #1 】蘇りの秘術を求めて呪っちゃう？ホラーミステリー※ネタバレあり",
    streamer: "轟京子",
    game: "パラノマサイト FILE23 本所七不思議",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【 🎮パラノマサイト FILE23 本所七不思議 / #1 】蘇りの秘術を求めて呪っちゃう？ホラーミステリー※ネタバレあり 【にじさんじ/轟京子】", url: "https://www.youtube.com/watch?v=GzPgNeTTYQU", publishedDate: "2026-09-15" },
      { title: "【 🎮パラノマサイト FILE23 本所七不思議 / #2 】呪え！蘇りの秘術を巡るホラーミステリー※ネタバレあり 【にじさんじ/轟京子】", url: "https://www.youtube.com/watch?v=gU58n6lDilQ", publishedDate: "2026-09-16" },
      { title: "【 🎮パラノマサイト FILE23 本所七不思議 / #3 】コックリさんなんかチャレンジしてみちゃうホラーミステリー※ネタバレあり 【にじさんじ/轟京子】", url: "https://www.youtube.com/watch?v=Av7tWZ9iAB4", publishedDate: "2026-09-18" },
      { title: "【 🎮パラノマサイト FILE23 本所七不思議 / #4 】呪主探して墨田区を練り歩こう！※ネタバレあり 【にじさんじ/轟京子】", url: "https://www.youtube.com/watch?v=5kz4YTEobNI", publishedDate: "2026-09-19" },
      { title: "【 🎮パラノマサイト FILE23 本所七不思議 / #5 】だいぶエグい事件が起こっているホラーミステリー※ネタバレあり 【にじさんじ/轟京子】", url: "https://www.youtube.com/watch?v=WgNjSyEg0i8", publishedDate: "2026-09-20" },
      { title: "【 🎮パラノマサイト FILE23 本所七不思議 / #6 】入手困難すぎる本と、人を探しています。※ネタバレあり 【にじさんじ/轟京子】", url: "https://www.youtube.com/watch?v=6XcB8hTTCB4", publishedDate: "2026-09-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-071",
    title: "【バイオハザード レクイエム】新作のバイオやるぞ・・・！",
    streamer: "百鬼あやめ",
    game: "バイオハザード レクイエム",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【バイオハザード レクイエム】新作のバイオやるぞ・・・！【百鬼あやめ/ホロライブ】", url: "https://www.youtube.com/watch?v=2srqHwe62vE", publishedDate: "2026-03-28" },
      { title: "【バイオハザード レクイエム】ステルスを覚え始めました。＃2【百鬼あやめ/ホロライブ】", url: "https://www.youtube.com/watch?v=E1DuNe3uIrY", publishedDate: "2026-04-01" },
      { title: "【バイオハザード レクイエム】臓器探しの旅編 になりそうな予感。＃3【百鬼あやめ/ホロライブ】", url: "https://www.youtube.com/watch?v=lVaCdidMYhs", publishedDate: "2026-04-08" },
      { title: "【バイオハザード レクイエム】恐怖の地下編＃4【百鬼あやめ/ホロライブ】", url: "https://www.youtube.com/watch?v=e7JvA7J1jNs", publishedDate: "2026-04-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-072",
    title: "【遊戯王マスターデュエル　#にじ遊戯王祭2026】あのねっ！ マギストスってなあに？",
    streamer: "社築",
    game: "遊戯王マスターデュエル",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【遊戯王マスターデュエル　#にじ遊戯王祭2026】あのねっ！ マギストスってなあに？【にじさんじ/社築】", url: "https://www.youtube.com/watch?v=BiPnuK6KCRY", publishedDate: "2026-09-08" },
      { title: "【遊戯王マスターデュエル　#にじ遊戯王祭2026】おい、修行しろよ【にじさんじ/社築】", url: "https://www.youtube.com/watch?v=fzlEBHWCjiw", publishedDate: "2026-09-16" },
      { title: "【遊戯王マスターデュエル　#にじ遊戯王祭2026】えらいハリキリ☆チームが顔合わせじゃねぇか【にじさんじ/社築】", url: "https://www.youtube.com/watch?v=b-V4x8HPkjo", publishedDate: "2026-09-18" },
      { title: "【遊戯王マスターデュエル　#にじ遊戯王祭2026】僕が言いたいのは「粛清」　予選Aリーグ【にじさんじ/社築】", url: "https://www.youtube.com/watch?v=heoYTNO39tI", publishedDate: "2026-09-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-073",
    title: "【遊戯王マスターデュエル】町内対抗☆ゲートボール大会☆",
    streamer: "社築",
    game: "遊戯王マスターデュエル",
    genre: "other",
    format: "single",
    videos: [
      { title: "【遊戯王マスターデュエル】町内対抗☆ゲートボール大会☆【にじさんじ/社築】", url: "https://www.youtube.com/watch?v=P68BSNROdKs", publishedDate: "2026-09-27" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-074",
    title: "【スプラトゥーン3】誘ったら来てくれた杯2　ジェッパマン箱外に出動！",
    streamer: "社築",
    game: "スプラトゥーン3",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【スプラトゥーン3】誘ったら来てくれた杯2　ジェッパマン箱外に出動！！【にじさんじ/社築】", url: "https://www.youtube.com/watch?v=Wn2LiMz2LGM", publishedDate: "2026-09-20" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-075",
    title: "【スプラトゥーン3】VCC INK FES 2いきなり本番　イカすジェッパを見せる男",
    streamer: "社築",
    game: "スプラトゥーン3",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【スプラトゥーン3】VCC INK FES 2いきなり本番　イカすジェッパを見せる男【にじさんじ/社築】", url: "https://www.youtube.com/watch?v=aY5t0v5DTps", publishedDate: "2026-10-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-10-21"
  },
  {
    id: "single-076",
    title: "【スプラトゥーン3 】　短射程はやめた！！っぱスピナーよ",
    streamer: "アルス・アルマル",
    game: "スプラトゥーン3",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【スプラトゥーン3 】　短射程はやめた！！っぱスピナーよ　【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=v7NCiECxw80", publishedDate: "2026-10-23" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-077",
    title: "【マリオカートワールド】朗読新刊出ました",
    streamer: "シェリン・バーガンディ",
    game: "マリオカートワールド",
    genre: "racing",
    format: "single",
    videos: [
      { title: "【マリオカートワールド】朗読新刊出ました【シェリン/にじさんじ】", url: "https://www.youtube.com/watch?v=2JPTgIJMt3g", publishedDate: "2026-10-13" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-078",
    title: "【 ぽこ あ ポケモン 】ポケモン達もハロウィンを楽しんでいるみたい",
    streamer: "セフィナ",
    game: "ぽこ あ ポケモン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 ぽこ あ ポケモン 】ポケモン達もハロウィンを楽しんでいるみたい【にじさんじ | セフィナ】", url: "https://www.youtube.com/watch?v=NU10enUjuhI", publishedDate: "2026-10-18" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-079",
    title: "【 めっちゃカメレオン 】めっちゃ #ふぃことりすた 🐤⭐️ カメレオン！",
    streamer: "ソフィア・ヴァレンタイン",
    game: "めっちゃカメレオン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 めっちゃカメレオン 】めっちゃ #ふぃことりすた 🐤⭐️ カメレオン！【ソフィア・ヴァレンタイン/にじさんじ】", url: "https://www.youtube.com/watch?v=3UgcHwhBEyU", publishedDate: "2026-09-26" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-080",
    title: "【Melatonin】リズムゲーム初心者ぷりん・らら・もーど見参‼🍮💌",
    streamer: "ぷりん・らら・もーど",
    game: "Melatonin",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Melatonin】リズムゲーム初心者ぷりん・らら・もーど見参‼🍮💌【ぷりん・らら・もーど / にじさんじ】", url: "https://www.youtube.com/watch?v=cRktz3VVLyE", publishedDate: "2026-10-01" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-081",
    title: "【ピクミン２】完全初見！今まで見たことなかった紫な子と白い子どんな子なんだ⁉ぷりんとおともだちになってほしすぎる～💖🍮💌",
    streamer: "ぷりん・らら・もーど",
    game: "ピクミン2",
    genre: "action",
    format: "single",
    videos: [
      { title: "【ピクミン２】完全初見！今まで見たことなかった紫な子と白い子どんな子なんだ⁉ぷりんとおともだちになってほしすぎる～💖🍮💌【ぷりん・らら・もーど / にじさんじ】", url: "https://www.youtube.com/watch?v=_Mc5o0HNmGc", publishedDate: "2026-10-24" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-082",
    title: "【 ファミレスを享受せよ 】ファミレスで駄弁ってたあの青春よ、永遠に……",
    streamer: "ぽめろ・ぱんち",
    game: "ファミレスを享受せよ",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 ファミレスを享受せよ 】ファミレスで駄弁ってたあの青春よ、永遠に……【ぽめろ・ぱんち / にじさんじ】", url: "https://www.youtube.com/watch?v=bboVYS9ifJM", publishedDate: "2026-10-16" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-083",
    title: "【 Shadowverse: Worlds Beyond 】本日はドラゴン",
    streamer: "ルンルン",
    game: "Shadowverse: Worlds Beyond",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 Shadowverse: Worlds Beyond 】本日はドラゴン【ルンルン/にじさんじ】", url: "https://www.youtube.com/watch?v=fqF2kPXzE4g", publishedDate: "2026-09-25" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-084",
    title: "【Slay the Spire 2】鬼久々まったりスレスパ",
    streamer: "レイン・パターソン",
    game: "Slay the Spire 2",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Slay the Spire 2】鬼久々まったりスレスパ【レイン・パターソン/にじさんじ】", url: "https://www.youtube.com/watch?v=qpc1Xqgi2cs", publishedDate: "2026-10-02" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-085",
    title: "【Unpacking】ちる～く引っ越し整理する",
    streamer: "レオス・ヴィンセント",
    game: "Unpacking",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【Unpacking】ちる～く引っ越し整理する【レオス・ヴィンセント/にじさんじ】", url: "https://www.youtube.com/watch?v=O3eJlAHC3_w", publishedDate: "2026-10-12" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-086",
    title: "【 アークナイツ：エンドフィールド 】スーが来たぞおおおおおお！！！！",
    streamer: "伊波ライ",
    game: "アークナイツ：エンドフィールド",
    genre: "rpg",
    format: "single",
    videos: [
      { title: "【 アークナイツ：エンドフィールド 】スーが来たぞおおおおおお！！！！【 伊波ライ / にじさんじ 】", url: "https://www.youtube.com/watch?v=pxhtCaIsIDM", publishedDate: "2026-10-21" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-087",
    title: "【スーパーマリオサンシャイン】泣き言は聞きたくない。",
    streamer: "一ノ瀬うるは",
    game: "スーパーマリオサンシャイン",
    genre: "action",
    format: "single",
    videos: [
      { title: "【スーパーマリオサンシャイン】泣き言は聞きたくない。【ぶいすぽ/一ノ瀬うるは】", url: "https://www.youtube.com/watch?v=mHxcoFfUEzc", publishedDate: "2026-09-25" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-088",
    title: "【SuperBunnyMan】ずっとやりたくてあたためていたが我慢できないのでソロ",
    streamer: "宇佐美リト",
    game: "Super Bunny Man",
    genre: "action",
    format: "single",
    videos: [
      { title: "【SuperBunnyMan】ずっとやりたくてあたためていたが我慢できないのでソロ【宇佐美リト/にじさんじ】", url: "https://www.youtube.com/watch?v=4_fXEIFTCVE", publishedDate: "2026-09-30" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-089",
    title: "【Lethal Company】８人でゴミ拾い会社就職",
    streamer: "英リサ",
    game: "Lethal Company",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【Lethal Company】８人でゴミ拾い会社就職【ぶいすぽっ！/英リサ】", url: "https://www.youtube.com/watch?v=cXR7ZitMJNQ", publishedDate: "2026-10-10" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-090",
    title: "【REPO】久々におバカなやつらとのREPOが帰ってきた",
    streamer: "花芽なずな",
    game: "R.E.P.O.",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【REPO】久々におバカなやつらとのREPOが帰ってきた【ぶいすぽ/花芽なずな】", url: "https://www.youtube.com/watch?v=Td1knDZkWKE", publishedDate: "2026-10-06" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-091",
    title: "【Teamfight Tactics】たぬふぁい本番Dチーム！大会四連覇する。",
    streamer: "空澄セナ",
    game: "Teamfight Tactics",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Teamfight Tactics】たぬふぁい本番Dチーム！大会四連覇する。【空澄セナ/ぶいすぽっ！】", url: "https://www.youtube.com/watch?v=1MSAb0Opz90", publishedDate: "2026-10-01" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-092",
    title: "【雀魂】天開塾！え、わたしって押しすぎ……？/w 天開司",
    streamer: "健屋花那",
    game: "雀魂",
    genre: "other",
    format: "single",
    videos: [
      { title: "【雀魂】天開塾！え、わたしって押しすぎ……？/w 天開司【健屋花那/にじさんじ】", url: "https://www.youtube.com/watch?v=sVdcrnNI_k4", publishedDate: "2026-10-16" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-093",
    title: "【めっちゃカメレオン】＃謎いつメン でめっちゃカメレオンやるのだ",
    streamer: "黒井しば",
    game: "めっちゃカメレオン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【めっちゃカメレオン】＃謎いつメン でめっちゃカメレオンやるのだ【黒井しば視点】", url: "https://www.youtube.com/watch?v=Oto21fMWj70", publishedDate: "2026-10-08" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-094",
    title: "【デュエプレ】第37弾「虹帝∞命動」　～天門！天門！天門！～",
    streamer: "榊ネス",
    game: "デュエル・マスターズ プレイス",
    genre: "other",
    format: "single",
    videos: [
      { title: "【デュエプレ】第37弾「虹帝∞命動」　～天門！天門！天門！～【榊ネス/にじさんじ】", url: "https://www.youtube.com/watch?v=eES6gHnublI", publishedDate: "2026-10-05" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-095",
    title: "【PEAK】にじSSS ～再び頂を目指して～",
    streamer: "榊ネス",
    game: "PEAK",
    genre: "action",
    format: "single",
    videos: [
      { title: "【PEAK】にじSSS ～再び頂を目指して～【榊ネス/にじさんじ】", url: "https://www.youtube.com/watch?v=DU8a_w55Kbg", publishedDate: "2026-10-06" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-096",
    title: "【Pokémon Champions】サカキなのであく統一パでランクに挑戦します",
    streamer: "榊ネス",
    game: "Pokémon Champions",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Pokémon Champions】サカキなのであく統一パでランクに挑戦します【榊ネス/にじさんじ】", url: "https://www.youtube.com/watch?v=SZNTfJESBXc", publishedDate: "2026-10-15" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-097",
    title: "【ファミレスを享受せよ】チルくて素晴らしい音楽があるらしい",
    streamer: "山田龍一郎",
    game: "ファミレスを享受せよ",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【ファミレスを享受せよ】チルくて素晴らしい音楽があるらしい【にじさんじ / 山田龍一郎】", url: "https://www.youtube.com/watch?v=HaPZ9Zx07-E", publishedDate: "2026-10-04" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-098",
    title: "【 めっちゃカメレオン 】#ふぃことりすた のみんなとめちゃカメ🎨 七瀬視点",
    streamer: "七瀬すず菜",
    game: "めっちゃカメレオン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 めっちゃカメレオン 】#ふぃことりすた のみんなとめちゃカメ🎨 七瀬視点【 七瀬すず菜 /にじさんじ】", url: "https://www.youtube.com/watch?v=5iCeP_5jiys", publishedDate: "2026-09-26" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-099",
    title: "【めっちゃカメレオン】めっちゃ大好き☆ #謎いつメン",
    streamer: "周央サンゴ",
    game: "めっちゃカメレオン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【めっちゃカメレオン】めっちゃ大好き☆ #謎いつメン 【アンジュ・カトリーナ/黒井しば/社築/周央サンゴ】", url: "https://www.youtube.com/watch?v=v6Q-dh3wVJw", publishedDate: "2026-10-07" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-100",
    title: "【デュエプレ】新弾開封！バラギアラマジ！？",
    streamer: "渚トラウト",
    game: "デュエル・マスターズ プレイス",
    genre: "other",
    format: "single",
    videos: [
      { title: "【デュエプレ】新弾開封！バラギアラマジ！？【渚トラウト/にじさんじ】", url: "https://www.youtube.com/watch?v=ezIO2ASnxfQ", publishedDate: "2026-09-24" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-101",
    title: "【 Lethal Company 】ぶいすぽりーさるかんぱに～",
    streamer: "小雀とと",
    game: "Lethal Company",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 Lethal Company 】ぶいすぽりーさるかんぱに～【 ぶいすぽ / 小雀とと 】", url: "https://www.youtube.com/watch?v=C8P_hvyCci0", publishedDate: "2026-10-10" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-102",
    title: "【PowerWash Simulator 2】久々寝るか！「赤城ウェンの寝る時間ですよ！」",
    streamer: "赤城ウェン",
    game: "PowerWash Simulator2",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【PowerWash Simulator 2】久々寝るか！「赤城ウェンの寝る時間ですよ！」【赤城ウェン/にじさんじ】", url: "https://www.youtube.com/watch?v=lJQCPnspi6E", publishedDate: "2026-10-24" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-103",
    title: "【APEX】きゃわいい後輩ずと昼えぺ！w/ぱたち、あゆゆ",
    streamer: "雪城眞尋",
    game: "Apex Legends",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【APEX】きゃわいい後輩ずと昼えぺ！w/ぱたち、あゆゆ【雪城眞尋/にじさんじ】", url: "https://www.youtube.com/watch?v=rp9hmGvPoNw", publishedDate: "2026-10-01" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-104",
    title: "【 スイカゲーム 】みどり髪と黒髪でスイカな２人🍉話しながらまったり遊ぶ w/ 十河ののは先輩",
    streamer: "千凛あゆむ",
    game: "スイカゲーム",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【 スイカゲーム 】みどり髪と黒髪でスイカな２人🍉話しながらまったり遊ぶ w/ 十河ののは先輩【にじさんじ / 千凛あゆむ】", url: "https://www.youtube.com/watch?v=WQ5g1n70E2o", publishedDate: "2026-10-01" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-105",
    title: "【 メグとばけもの 】泣くほど感動するRPG。感情移入しちゃうタイプだけど大丈夫かな？",
    streamer: "千凛あゆむ",
    game: "メグとばけもの",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 メグとばけもの 】泣くほど感動するRPG。感情移入しちゃうタイプだけど大丈夫かな？【にじさんじ / 千凛あゆむ】", url: "https://www.youtube.com/watch?v=qB6AsleBy8s", publishedDate: "2026-10-12" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-106",
    title: "【 スプラトゥーン3 】スプラ元1億2297万2528位  w/ 倉持めると先輩 綺沙良先輩 早乙女ベリー先輩",
    streamer: "千凛あゆむ",
    game: "スプラトゥーン3",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【 スプラトゥーン3 】スプラ元1億2297万2528位  w/ 倉持めると先輩 綺沙良先輩 早乙女ベリー先輩　【にじさんじ / 千凛あゆむ】", url: "https://www.youtube.com/watch?v=8IDzKZUO8gU", publishedDate: "2026-10-18" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-107",
    title: "【ゼルダの伝説 ティアーズ オブ ザ キングダム】#last ｺｺ完全初見🔰時を超えてガノンドロフを討ち取るぞ！！！",
    streamer: "倉持めると",
    game: "ゼルダの伝説 ティアーズ オブ ザ キングダム",
    genre: "action",
    format: "single",
    videos: [
      { title: "【ゼルダの伝説 ティアーズ オブ ザ キングダム】#last ｺｺ完全初見🔰時を超えてガノンドロフを討ち取るぞ！！！【倉持めると/にじさんじ】", url: "https://www.youtube.com/watch?v=8GHanfm6Mlk", publishedDate: "2026-09-24" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-108",
    title: "【アソビ大全】そーまとアソビ大全でバトル！！",
    streamer: "早乙女ベリー",
    game: "世界のアソビ大全51",
    genre: "other",
    format: "single",
    videos: [
      { title: "【アソビ大全】そーまとアソビ大全でバトル！！早乙女ベリー/ 酒寄颯馬/にじさんじ】", url: "https://www.youtube.com/watch?v=GM9gim11SGo", publishedDate: "2026-10-08" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-109",
    title: "【APEX】なんか流行ってるらしいじゃん",
    streamer: "長尾景",
    game: "Apex Legends",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【APEX】なんか流行ってるらしいじゃん【長尾景/にじさんじ】", url: "https://www.youtube.com/watch?v=uVcpbemMuTo", publishedDate: "2026-09-27" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-110",
    title: "【マイクラ】にじ鯖でおにごっこ！？！？",
    streamer: "長尾景",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【マイクラ】にじ鯖でおにごっこ！？？【長尾景/にじさんじ】#にじクラおにごっこ", url: "https://www.youtube.com/watch?v=ZDtH5XKQKGo", publishedDate: "2026-10-13" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-111",
    title: "【Lethal Company】大人数でゴミ集め",
    streamer: "兎咲ミミ",
    game: "Lethal Company",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【Lethal Company】大人数でゴミ集め【ぶいすぽ/兎咲ミミ】", url: "https://www.youtube.com/watch?v=I1uC1LS3MjI", publishedDate: "2026-10-10" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-112",
    title: "【Lethal Company】ぶいすぽメンバーとゴミ拾いに行きます",
    streamer: "猫汰つな",
    game: "Lethal Company",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【Lethal Company】ぶいすぽメンバーとゴミ拾いに行きます【ぶいすぽ / 猫汰つな】", url: "https://www.youtube.com/watch?v=2O5DPB_ZyrA", publishedDate: "2026-10-09" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-113",
    title: "【リズム天国 ミラクルスターズ】久々リズ天🎶全部のメダルとＰがほしい🎶ステージ15から🎶",
    streamer: "白砂あやね",
    game: "リズム天国 ミラクルスターズ",
    genre: "other",
    format: "single",
    videos: [
      { title: "【リズム天国 ミラクルスターズ】久々リズ天🎶全部のメダルとＰがほしい🎶ステージ15から🎶【 白砂あやね / にじさんじ 】", url: "https://www.youtube.com/watch?v=aY_xMHW2liA", publishedDate: "2026-10-01" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-114",
    title: "【めっちゃカメレオン】#ふぃことりすた 🐤⭐️のみんなと色塗りかくれんぼ！",
    streamer: "立伝都々",
    game: "めっちゃカメレオン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【めっちゃカメレオン】#ふぃことりすた 🐤⭐️のみんなと色塗りかくれんぼ！【立伝都々視点/にじさんじ】", url: "https://www.youtube.com/watch?v=xbShYtX72SE", publishedDate: "2026-09-26" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-115",
    title: "【NieR:Automata】消すか壊すか、残酷な2択",
    streamer: "鈴原るる",
    game: "NieR:Automata",
    genre: "rpg",
    format: "single",
    videos: [
      { title: "【NieR:Automata】消すか壊すか、残酷な2択【にじさんじ/鈴原るる】", url: "https://www.youtube.com/watch?v=CQn1dLr6xy0", publishedDate: "2026-10-21" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-116",
    title: "【 Super Bunny Man 】 初コラボ！ツクリさんと遊ぶぞ～～！",
    streamer: "蝸堂みかる",
    game: "Super Bunny Man",
    genre: "action",
    format: "single",
    videos: [
      { title: "【 Super Bunny Man 】 初コラボ！ツクリさんと遊ぶぞ～～！ 【 にじさんじ 蝸堂みかる / ミリプロ 眠雲ツクリ 】", url: "https://www.youtube.com/watch?v=lunYpkVdYEU", publishedDate: "2026-10-09" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-24"
  },
  {
    id: "single-117",
    title: "【 レーシングマスター  】　深夜ドライブってこと？？？！？！！！！！！！！！！",
    streamer: "蝶屋はなび",
    game: "レーシングマスター",
    genre: "racing",
    format: "single",
    videos: [
      { title: "【 レーシングマスター  】　深夜ドライブってこと？？？！？！！！！！！！！！！　【 ぶいすぽっ！ ⁠/蝶屋はなび 】", url: "https://www.youtube.com/watch?v=sVdyKycu7eU", publishedDate: "2026-10-24" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-118",
    title: "【 R.E.P.O. 】仕事帰りにはやっぱりREPOだよな～～🥂✨",
    streamer: "角巻わため",
    game: "R.E.P.O.",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 R.E.P.O. 】仕事帰りにはやっぱりREPOだよな～～🥂✨【角巻わため/ホロライブ４期生】", url: "https://www.youtube.com/watch?v=83F3kMuhy1M", publishedDate: "2026-10-23" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-119",
    title: "【  Unpacking 】　早起きしたから片付けでもするか！！！！！！！！！",
    streamer: "蝶屋はなび",
    game: "Unpacking",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【  Unpacking 】　早起きしたから片付けでもするか！！！！！！！！！　【 ぶいすぽっ！ ⁠/蝶屋はなび 】", url: "https://www.youtube.com/watch?v=m4otrIjv5ZY", publishedDate: "2026-10-22" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-120",
    title: "【アークナイツ】戦闘システムが好き！アークナイツの世界に帰還！初配信～！",
    streamer: "尾丸ポルカ",
    game: "アークナイツ",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【アークナイツ】戦闘システムが好き！アークナイツの世界に帰還！初配信～！【尾丸ポルカ/ホロライブ】", url: "https://www.youtube.com/watch?v=CI5KKwUfKtM", publishedDate: "2026-10-20" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-121",
    title: "【  R.E.P.O. 】　ストリヌで出会った本仲間たちとお金稼ぐぞおおおお！！！！！！！！！w/そあら／ゾム／ショッピ／ひょう太朗／シヴァ",
    streamer: "蝶屋はなび",
    game: "R.E.P.O.",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【  R.E.P.O. 】　ストリヌで出会った本仲間たちとお金稼ぐぞおおおお！！！！！！！！！w/そあら／ゾム／ショッピ／ひょう太朗／シヴァ　【 ぶいすぽっ！ ⁠/蝶屋はなび 】", url: "https://www.youtube.com/watch?v=5GwuQx9fqJk", publishedDate: "2026-10-15" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-122",
    title: "【 Lethal Company 】　ぶいすぽメンバーと大人数MODいれてあそぶぞおおお！！！",
    streamer: "蝶屋はなび",
    game: "Lethal Company",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 Lethal Company 】　ぶいすぽメンバーと大人数MODいれてあそぶぞおおお！！！　【 ぶいすぽっ！ ⁠/蝶屋はなび 】", url: "https://www.youtube.com/watch?v=flmx5U-oIhk", publishedDate: "2026-10-10" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-123",
    title: "【Lethal Company】ぶいすぽゴミ拾い部始動!!",
    streamer: "銀城サイネ",
    game: "Lethal Company",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【Lethal Company】ぶいすぽゴミ拾い部始動!!【ぶいすぽっ！ #銀城サイネ 】", url: "https://www.youtube.com/watch?v=yn0a9LFg3UI", publishedDate: "2026-10-10" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-124",
    title: "【 Euro Truck Simulator 2 】　乗ってけ（免許なし）（サムネはあくまで未来）！！！！！！！",
    streamer: "蝶屋はなび",
    game: "Euro Truck Simulator 2",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【 Euro Truck Simulator 2 】　乗ってけ（免許なし）（サムネはあくまで未来）！！！！！！！　【 ぶいすぽっ！ ⁠/蝶屋はなび 】", url: "https://www.youtube.com/watch?v=KvBiY7Bx-6c", publishedDate: "2026-09-28" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-125",
    title: "【MINECRAFT】FLYING HIGH WITH CREATE AERONAUTICS WITH YAMINO-KUN",
    streamer: "Luca Kaneshiro",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【MINECRAFT】FLYING HIGH WITH CREATE AERONAUTICS WITH YAMINO-KUN【 #lucakaneshiro #nijisanji_en 】", url: "https://www.youtube.com/watch?v=ByRVWHxNg7E", publishedDate: "2026-10-23" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-126",
    title: "【MINECRAFT】  my f-f-f-first time on StellarCraft! 😳",
    streamer: "青月レミア",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【MINECRAFT】  my f-f-f-first time on StellarCraft! 😳【#VSPOEN #RemiaAotsuki】", url: "https://www.youtube.com/watch?v=UGaNZi9t-jM", publishedDate: "2026-10-22" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-127",
    title: "Finding my way with Uki!【WE WERE HERE FOREVER】",
    streamer: "Vantacrow Bringer",
    game: "We Were Here Forever",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "Finding my way with Uki!【WE WERE HERE FOREVER】", url: "https://www.youtube.com/watch?v=03SYBzosMVY", publishedDate: "2026-10-21" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-128",
    title: "【WE WERE HERE FOREVER】psycrow is back, but we're trapped 🐦‍⬛💜",
    streamer: "Uki Violeta",
    game: "We Were Here Forever",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【WE WERE HERE FOREVER】psycrow is back, but we're trapped 🐦‍⬛💜", url: "https://www.youtube.com/watch?v=0yLuKR-CeSQ", publishedDate: "2026-10-21" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-129",
    title: "【DETROIT: BECOME HUMAN】67 STAB WOUNDS WITH @holoen_ceciliaimmergreen",
    streamer: "Koseki Bijou",
    game: "Detroit: Become Human",
    genre: "other",
    format: "single",
    videos: [
      { title: "【DETROIT: BECOME HUMAN】67 STAB WOUNDS WITH @holoen_ceciliaimmergreen", url: "https://www.youtube.com/watch?v=Yn624nnrVNQ", publishedDate: "2026-10-20" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-130",
    title: "Chopcon takes on PUBG. WINNER WINNER CHICKEN DINNER TIME |  [PUBG: BATTLEGROUNDS]",
    streamer: "Ryoma Barrenwort",
    game: "PUBG: BATTLEGROUNDS",
    genre: "fps",
    format: "single",
    videos: [
      { title: "Chopcon takes on PUBG. WINNER WINNER CHICKEN DINNER TIME |  [PUBG: BATTLEGROUNDS]", url: "https://www.youtube.com/watch?v=hJ7YuZCzWtg", publishedDate: "2026-10-19" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-131",
    title: "【OVERWATCH】   international girl squad rank demons 😈",
    streamer: "青月レミア",
    game: "Overwatch",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【OVERWATCH】   international girl squad rank demons 😈 【#VSPOEN #RemiaAotsuki】", url: "https://www.youtube.com/watch?v=AKmiLNWeGCE", publishedDate: "2026-10-18" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-132",
    title: "【Super Bunny Man】With My Beloved Riri-senpai!",
    streamer: "Klara Charmwood",
    game: "Super Bunny Man",
    genre: "action",
    format: "single",
    videos: [
      { title: "【Super Bunny Man】With My Beloved Riri-senpai!【NIJISANJI EN | Klara Charmwood】", url: "https://www.youtube.com/watch?v=ozjtvjOk_x4", publishedDate: "2026-10-16" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-133",
    title: "【LEAGUE OF LEGENDS】WITH MORI CALLIOPE!! (REAL)(NOTCLICKBAIT) + ANNOUNCEMENT",
    streamer: "Gigi Murin",
    game: "League of Legends",
    genre: "other",
    format: "single",
    videos: [
      { title: "【LEAGUE OF LEGENDS】WITH MORI CALLIOPE!! (REAL)(NOTCLICKBAIT) + ANNOUNCEMENT", url: "https://www.youtube.com/watch?v=w13xqPC1h1g", publishedDate: "2026-10-15" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-134",
    title: "Camping with KRISISIS!【SONS OF THE FOREST】",
    streamer: "Vantacrow Bringer",
    game: "Sons of the Forest",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "Camping with KRISISIS!【SONS OF THE FOREST】", url: "https://www.youtube.com/watch?v=h9Vz4bbwNKQ", publishedDate: "2026-10-13" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-135",
    title: "【Sons of the Forest】Krisisis in an abandoned forest... or is it?",
    streamer: "Vezalius Bandage",
    game: "Sons of the Forest",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【Sons of the Forest】Krisisis in an abandoned forest... or is it?【NIJISANJI EN | Vezalius Bandage】", url: "https://www.youtube.com/watch?v=WNbJBoIA9uQ", publishedDate: "2026-10-13" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-136",
    title: "【Vampire Survivors】 Here It Comes",
    streamer: "Zeal Ginjoka",
    game: "Vampire Survivors",
    genre: "action",
    format: "single",
    videos: [
      { title: "【Vampire Survivors】 Here It Comes 【NIJISANJI EN | Zeal Ginjoka】", url: "https://www.youtube.com/watch?v=dhy3jYFXzAQ", publishedDate: "2026-10-13" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-137",
    title: "【VALORANT】  EU CS2 player tries edating..",
    streamer: "青月レミア",
    game: "VALORANT",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【VALORANT】  EU CS2 player tries edating.. 【#VSPOEN #RemiaAotsuki】", url: "https://www.youtube.com/watch?v=yklAo9pHOio", publishedDate: "2026-10-13" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-138",
    title: "【FINAL FANTASY XIV】LEEEEEEEEETS GO FISHINGGGGGG #ad",
    streamer: "Gigi Murin",
    game: "FINAL FANTASY XIV",
    genre: "rpg",
    format: "single",
    videos: [
      { title: "【FINAL FANTASY XIV】LEEEEEEEEETS GO FISHINGGGGGG #ad", url: "https://www.youtube.com/watch?v=UIx1lScM4IU", publishedDate: "2026-10-12" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-139",
    title: "【VAMPIRE SURVIVORS】6 LIVES SHOULD BE ENOUGH, RIGHT?",
    streamer: "Raora Panthera",
    game: "Vampire Survivors",
    genre: "action",
    format: "single",
    videos: [
      { title: "【VAMPIRE SURVIVORS】6 LIVES SHOULD BE ENOUGH, RIGHT?", url: "https://www.youtube.com/watch?v=M_-a09BBegM", publishedDate: "2026-10-11" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-140",
    title: "【AMONG US】TAG COLLAB YEY",
    streamer: "Millie Parfait",
    game: "Among Us",
    genre: "other",
    format: "single",
    videos: [
      { title: "【AMONG US】TAG COLLAB YEY", url: "https://www.youtube.com/watch?v=T-ie3HbKgXo", publishedDate: "2026-10-08" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-141",
    title: "【UNO】dos, tres",
    streamer: "Vestia Zeta",
    game: "UNO",
    genre: "other",
    format: "single",
    videos: [
      { title: "【UNO】dos, tres", url: "https://www.youtube.com/watch?v=_Dl6Vu1L3kw", publishedDate: "2026-10-08" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-142",
    title: "【PEAK】にじSSS三人、仲間パワーで山登りリベンジ！！！",
    streamer: "Klara Charmwood",
    game: "PEAK",
    genre: "action",
    format: "single",
    videos: [
      { title: "【PEAK】にじSSS三人、仲間パワーで山登りリベンジ！！！【NIJISANJI EN | Klara Charmwood】", url: "https://www.youtube.com/watch?v=EUZPAl46ACs", publishedDate: "2026-10-06" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-143",
    title: "【MINECRAFT】I'M NOT SCARED! TEST OF COURAGE 2026! #マイクラ肝試し2026",
    streamer: "Gigi Murin",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【MINECRAFT】I'M NOT SCARED! TEST OF COURAGE 2026! #マイクラ肝試し2026", url: "https://www.youtube.com/watch?v=C1WvGkD8Zfo", publishedDate: "2026-10-03" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-144",
    title: "【R.E.P.O.】 my friends are my power to get over these CRAMPS",
    streamer: "Elira Pendora",
    game: "R.E.P.O.",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【R.E.P.O.】 my friends are my power to get over these CRAMPS 【NIJISANJI EN | Elira Pendora】", url: "https://www.youtube.com/watch?v=aVV_7fdXxNo", publishedDate: "2026-10-03" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-145",
    title: "【REPO】 Experiencing the new game updates! [Collab] Ft. Elira, Millie, Uki, Wilson & Zeal",
    streamer: "Finana Ryugu",
    game: "R.E.P.O.",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【REPO】 Experiencing the new game updates! [Collab] Ft. Elira, Millie, Uki, Wilson & Zeal", url: "https://www.youtube.com/watch?v=r8p7ygFxjwc", publishedDate: "2026-10-03" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-146",
    title: "【R.E.P.O.】no ramen for us 😔",
    streamer: "Uki Violeta",
    game: "R.E.P.O.",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【R.E.P.O.】no ramen for us 😔", url: "https://www.youtube.com/watch?v=ox52wjpRajM", publishedDate: "2026-10-03" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-147",
    title: "【R.E.P.O.】 ft. NijiEN",
    streamer: "Zeal Ginjoka",
    game: "R.E.P.O.",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【R.E.P.O.】 ft. NijiEN 【NIJISANJI EN | Zeal Ginjoka】", url: "https://www.youtube.com/watch?v=hMBaIftWWEo", publishedDate: "2026-10-03" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-148",
    title: "【R.E.P.O.】NO RAMEN SO WE JUST STEAL STUFF",
    streamer: "Millie Parfait",
    game: "R.E.P.O.",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【R.E.P.O.】NO RAMEN SO WE JUST STEAL STUFF", url: "https://www.youtube.com/watch?v=8Wif2Uc2XJs", publishedDate: "2026-10-03" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-149",
    title: "【PEAK】 w/ juno, pan, rpr",
    streamer: "涼上エリス",
    game: "PEAK",
    genre: "action",
    format: "single",
    videos: [
      { title: "【PEAK】 w/ juno, pan, rpr【#VSPOEN #ErisSuzukami 】", url: "https://www.youtube.com/watch?v=RuG-64He1Qk", publishedDate: "2026-09-30" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-150",
    title: "【DEAD BY DAYLIGHT】 surviving 2v8 game mode one last time with Kitten",
    streamer: "Elira Pendora",
    game: "Dead by Daylight",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【DEAD BY DAYLIGHT】 surviving 2v8 game mode one last time with Kitten 【NIJISANJI EN | Elira Pendora】", url: "https://www.youtube.com/watch?v=gVoY6lq0B3I", publishedDate: "2026-09-29" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-151",
    title: "【OVERWATCH】chill(?) sunday rankge",
    streamer: "ソラリリコ",
    game: "Overwatch",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【OVERWATCH】chill(?) sunday rankge【#VSPOEN #RikoSolari】", url: "https://www.youtube.com/watch?v=giumS9mdxpQ", publishedDate: "2026-09-28" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-152",
    title: "【HITMAN】i protec and i also reck 🐾🩵 【FUWAWA SOLO】",
    streamer: "FUWAMOCO",
    game: "HITMAN",
    genre: "action",
    format: "single",
    videos: [
      { title: "【HITMAN】i protec and i also reck 🐾🩵 【FUWAWA SOLO】", url: "https://www.youtube.com/watch?v=uHDGJmhsX7k", publishedDate: "2026-09-27" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-10-26"
  },
  {
    id: "single-153",
    title: "Apex Legends 配信まとめ",
    streamer: "胡桃のあ",
    game: "Apex Legends",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【 APEX 】モチベ結構あります【 ぶいすぽっ！胡桃のあ 】", url: "https://www.youtube.com/watch?v=Ejxf2jkUNdw", publishedDate: "2026-09-24" },
      { title: "【 APEX 】移動できるキャラに甘えんじゃないよ【 ぶいすぽっ！胡桃のあ 】", url: "https://www.youtube.com/watch?v=PSL_JnxgFHk", publishedDate: "2026-09-25" },
      { title: "【 APEX 】美が呼んでいます【 ぶいすぽっ！胡桃のあ 】", url: "https://www.youtube.com/watch?v=2nz9F90qViE", publishedDate: "2026-09-28" },
      { title: "【 APEX 】私のハートはすべてを見破る。【 ぶいすぽっ！胡桃のあ 】", url: "https://www.youtube.com/watch?v=PhWKT1y71O4", publishedDate: "2026-09-30" },
      { title: "【 APEX 】久しぶりにソロ行ってみるかぁ【 ぶいすぽっ！胡桃のあ 】", url: "https://www.youtube.com/watch?v=HZh3kKEseqM", publishedDate: "2026-10-11" },
      { title: "【 APEX 】今も特に環境はかわらずですか？【 ぶいすぽっ！胡桃のあ 】", url: "https://www.youtube.com/watch?v=uSEPDCBu3pE", publishedDate: "2026-10-19" },
      { title: "【 APEX 】いかないで；；【 ぶいすぽっ！胡桃のあ 】", url: "https://www.youtube.com/watch?v=qmeWbb02TxA", publishedDate: "2026-10-21" },
      { title: "【 APEX 】ソロでもダイヤ２に行きたい！【 ぶいすぽっ！胡桃のあ 】", url: "https://www.youtube.com/watch?v=iN_5lu5pE3U", publishedDate: "2026-10-22" },
      { title: "【 APEX 】ちょっと寝てたけどワールズエッジのために【 ぶいすぽっ！胡桃のあ 】", url: "https://www.youtube.com/watch?v=FjPVM3IqJJI", publishedDate: "2026-10-26" }
    ],
    note: "専用再生リストなし(RSS収集による仮登録。公式再生リストではありません)",
    addedDate: "2026-10-28"
  },
  {
    id: "single-154",
    title: "VALORANT 配信まとめ",
    streamer: "レヨン",
    game: "VALORANT",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【VALORANT】2日連続valoをやったっていい", url: "https://www.youtube.com/watch?v=iG3DJAPTfuY", publishedDate: "2026-10-01" },
      { title: "【VALORANT】新しいマウスを頂いたので早速使ってみた", url: "https://www.youtube.com/watch?v=39fAQaKhFqE", publishedDate: "2026-10-05" },
      { title: "【VALORANT】新しいマウスに慣れるためにランクですな", url: "https://www.youtube.com/watch?v=k1-r6-p2btk", publishedDate: "2026-10-06" },
      { title: "【VALORANT】今日は歌みたがあがるらしいですな", url: "https://www.youtube.com/watch?v=Idu7jhwQytI", publishedDate: "2026-10-07" },
      { title: "【VALORANT】俺はソロだ。", url: "https://www.youtube.com/watch?v=R6HNd0-9Yh0", publishedDate: "2026-10-08" },
      { title: "【VALORANT】本日まさかの3回配信です", url: "https://www.youtube.com/watch?v=1D5alwRw5rw", publishedDate: "2026-10-11" },
      { title: "【VALORANT】24時を回ればハーフアニバまであと1週間だぜ", url: "https://www.youtube.com/watch?v=nsuqux3_JJE", publishedDate: "2026-10-12" },
      { title: "【VALORANT】今日でシーズンリセットらしい。", url: "https://www.youtube.com/watch?v=AQqpU1WVSUY", publishedDate: "2026-10-14" },
      { title: "【VALORANT】新シーズンが来たらしいな。", url: "https://www.youtube.com/watch?v=KGKb0fJbV-k", publishedDate: "2026-10-16" },
      { title: "【VALORANT】家のトイレが先ほど壊れたって話する？", url: "https://www.youtube.com/watch?v=af_cA8fgR20", publishedDate: "2026-10-23" },
      { title: "【VALORANT】レイナレイナレイナ。", url: "https://www.youtube.com/watch?v=VjvstWtjBQM", publishedDate: "2026-10-24" }
    ],
    note: "専用再生リストなし(RSS収集による仮登録。公式再生リストではありません)",
    addedDate: "2026-10-28"
  },
  {
    id: "single-155",
    title: "【コラボ】アソビ★まわり隊！の４人でR.E.P.Oに挑戦だーーー！！！",
    streamer: "百灯キョーコ",
    game: "R.E.P.O.",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【コラボ】アソビ★まわり隊！の４人でR.E.P.Oに挑戦だーーー！！！【百灯キョーコ/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=pHmyFfovwj8", publishedDate: "2026-10-14" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-11-02"
  },
  {
    id: "single-156",
    title: "ホロライブ新人ユニットがホラゲ「R.E.P.O.」で遊ぶのじゃ",
    streamer: "熱千めら",
    game: "R.E.P.O.",
    genre: "horror",
    format: "single",
    videos: [
      { title: "ホロライブ新人ユニットがホラゲ「R.E.P.O.」で遊ぶのじゃ【アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=xKhbOWNoYN8", publishedDate: "2026-10-14" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-11-02"
  },
  {
    id: "single-157",
    title: "既プレイなのに反応が初見すぎる「夜勤事件」",
    streamer: "熱千めら",
    game: "夜勤事件",
    genre: "horror",
    format: "single",
    videos: [
      { title: "既プレイなのに反応が初見すぎる「夜勤事件」【ホロライブ/熱千めら】", url: "https://www.youtube.com/watch?v=ZQJkVI2CWq0", publishedDate: "2026-10-23" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-11-02"
  },
  {
    id: "single-158",
    title: "【APEX】　トワ先輩・すいせい先輩と初コラボ！？APEX参ります!!!!!",
    streamer: "鈴鳴つづり",
    game: "Apex Legends",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【APEX】　トワ先輩・すいせい先輩と初コラボ！？APEX参ります!!!!!【鈴鳴つづり/ホロライブ/アソビ★まわり隊！】 #ホロライブ #アソビまわり隊  #つづり配達中", url: "https://www.youtube.com/watch?v=xb1KaLmkaoo", publishedDate: "2026-10-29" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-11-02"
  },
  {
    id: "single-159",
    title: "【R.E.P.O. with アソビ★まわり隊！】博士が幽霊に負けるわけないよねっ！！",
    streamer: "宙科そぴあ",
    game: "R.E.P.O.",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【R.E.P.O. with アソビ★まわり隊！】博士が幽霊に負けるわけないよねっ！！【宙科そぴあ視点/ホロライブ】", url: "https://www.youtube.com/watch?v=cZc0ItF8h44", publishedDate: "2026-10-14" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-11-02"
  },
  {
    id: "single-160",
    title: "【アソビ★まわり隊！】4人で協力アクション、できるのかっ！？",
    streamer: "宙科そぴあ",
    game: "PICO PARK",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【アソビ★まわり隊！】4人で協力アクション、できるのかっ！？【PICO PARK/ホロライブ】", url: "https://www.youtube.com/watch?v=m2z1mA9ICSI", publishedDate: "2026-10-20" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-11-02"
  },
  {
    id: "single-161",
    title: "【#ホロ鯖かくれんぼ】ホロメンの先輩とマイクラで かくれんぼっ！",
    streamer: "宙科そぴあ",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【#ホロ鯖かくれんぼ】ホロメンの先輩とマイクラで かくれんぼっ！【宙科そぴあ/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=Uy-KPheZe7U", publishedDate: "2026-10-22" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-11-02"
  },
  {
    id: "single-162",
    title: "Jump King 配信まとめ",
    streamer: "百灯キョーコ",
    game: "Jump King",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【EN】FIRST TIME PLAYING JUMP KING!!! 【Hyakuto Kyoko/Hololive】", url: "https://www.youtube.com/watch?v=Z4mtsZKfnTw", publishedDate: "2026-10-28" },
      { title: "明日のイベントに向けて練習～～～！！ | Jump King【百灯キョーコ/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=Wuca3jqkXjg", publishedDate: "2026-10-30" },
      { title: "【JUMP KING HOLORACE】遂に本番！！ てっぺん目指すぞーーー！！ |  Kyoko POV【百灯キョーコ/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=B_NEeTucjJI", publishedDate: "2026-10-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-07"
  },
  {
    id: "single-163",
    title: "Jump King 配信まとめ",
    streamer: "熱千めら",
    game: "Jump King",
    genre: "action",
    format: "multi",
    videos: [
      { title: "🔰鬼畜ゲー「Jump King」初心者大会直前練習のじゃ！【ホロライブ/アソビ★まわり隊！/熱千めら】", url: "https://www.youtube.com/watch?v=67vqn8Hyw3I", publishedDate: "2026-10-30" },
      { title: "初心者は1時間で「Jump King」どこまで登れるか…？！ 【ホロライブ/熱千めら】", url: "https://www.youtube.com/watch?v=_3_gYnsYquE", publishedDate: "2026-10-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-07"
  },
  {
    id: "single-164",
    title: "Jump King 配信まとめ",
    streamer: "宙科そぴあ",
    game: "Jump King",
    genre: "action",
    format: "multi",
    videos: [
      { title: "物理学博士によるJump King【宙科そぴあ/ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=fMC8x2qT5-A", publishedDate: "2026-10-28" },
      { title: "【JUMP KING HOLORACE】ジャンプは物理 by 宙科そぴあ【ホロライブ/アソビ★まわり隊！】", url: "https://www.youtube.com/watch?v=1nGDxGnxJtA", publishedDate: "2026-10-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-07"
  },
  {
    id: "single-165",
    title: "R.E.P.O. 配信まとめ",
    streamer: "鈴鳴つづり",
    game: "R.E.P.O.",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "ホロライブ新人ユニットで【R.E.P.O  with.アソビ★まわり隊！】#ホロライブ #アソビまわり隊", url: "https://www.youtube.com/watch?v=xl-CTTXCekc", publishedDate: "2026-10-14" },
      { title: "【R.E.P.O.】新MAPも来た！？先輩方と初めてのR.E.P.Oでワクワク！！【鈴鳴つづり/ホロライブ/アソビ★まわり隊！】 #ホロライブ #アソビまわり隊  #つづり配達中", url: "https://www.youtube.com/watch?v=JvUyxkeFWRM", publishedDate: "2026-10-31" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-07"
  },
  {
    id: "single-166",
    title: "レーシングマスター 配信まとめ",
    streamer: "兎田ぺこら",
    game: "レーシングマスター",
    genre: "racing",
    format: "multi",
    videos: [
      { title: "【レーシングマスター】本格レースの世界を体験してみる！ぺこ！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=E1-SAXfsQZQ", publishedDate: "2026-09-23" },
      { title: "【爆走】ぺこら、レーシングマスター案件でガチレース！最速の座を目指して大爆走！【兎田ぺこら／レーシングマスター】", url: "https://www.youtube.com/watch?v=5XVavftwhps", publishedDate: "2026-10-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-07"
  },
  {
    id: "single-167",
    title: "トルネコの大冒険 配信まとめ",
    streamer: "兎田ぺこら",
    game: "トルネコの大冒険 不思議のダンジョン",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【初見】もっと不思議のダンジョンに挑戦！トルネコの大冒険 ちょっとステキなリマスター！ぺこ！【ホロライブ/兎田ぺこら】※ネタバレ注意", url: "https://www.youtube.com/watch?v=Leqxfa6jYzM", publishedDate: "2026-09-21" },
      { title: "【初見】もっと不思議のダンジョンをクリアしたい！トルネコの大冒険 ちょっとステキなリマスター！ぺこ！【ホロライブ/兎田ぺこら】※ネタバレ注意", url: "https://www.youtube.com/watch?v=ZCAWxX1oRBU", publishedDate: "2026-09-22" },
      { title: "【初見】もっと不思議のダンジョンをマジでクリアしたい！トルネコの大冒険 ちょっとステキなリマスター！ぺこ！【ホロライブ/兎田ぺこら】※ネタバレ注意", url: "https://www.youtube.com/watch?v=nKJpG9-zd6Y", publishedDate: "2026-09-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-08"
  },
  {
    id: "single-168",
    title: "ポケットモンスター シャイニングパール 配信まとめ",
    streamer: "兎田ぺこら",
    game: "ポケットモンスター ブリリアントダイヤモンド・シャイニングパール",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【ポケモンダイパ】ホロメン6人に貰ったタマゴでクリアを目指す旅！ぺこ！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=183AUMKOkas", publishedDate: "2026-10-04" },
      { title: "#2【ポケモンダイパ】ホロメン6人に貰ったタマゴでクリアを目指す旅！ぺこ！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=ffiRtvdubvA", publishedDate: "2026-10-05" },
      { title: "#3【ポケモンダイパ】いくぞ四天王戦！ホロメン6人に貰ったタマゴでクリアを目指す旅！ぺこ！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=w_QlfNcwYZ0", publishedDate: "2026-10-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-11",
    separateSeriesFrom: "hd-0514",
    separateSeriesReason: "2021年の再生リスト(ポケモンBD)とは別の実況。2026年10月の「ホロメン6人に貰ったタマゴでクリアを目指す旅」(シャイニングパール)で、再生リストの内容をブラウザで確認し3本が未収録と確認済み",
    playlistCheckedAt: "2026-11-11"
  },
  {
    id: "single-169",
    title: "【リズム天国】大人気リズムゲームを初見プレイのじゃ！",
    streamer: "熱千めら",
    game: "リズム天国 ミラクルスターズ",
    genre: "other",
    format: "single",
    videos: [
      { title: "【リズム天国】大人気リズムゲームを初見プレイのじゃ！【ホロライブ/アソビ★まわり隊！/熱千めら】", url: "https://www.youtube.com/watch?v=mNcFyUgR_B4", publishedDate: "2026-10-11" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-11-17"
  },
  {
    id: "single-170",
    title: "ホロ鯖ARK 配信まとめ",
    streamer: "兎田ぺこら",
    game: "ARK: Survival Evolved",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【#ホロ鯖ARK】DAY1🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=tqzLShTKJkk", publishedDate: "2026-10-10" },
      { title: "【#ホロ鯖ARK】DAY2🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=UjdcDg3mPnY", publishedDate: "2026-10-11" },
      { title: "【#ホロ鯖ARK】DAY3🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=7oPO_-SK_CY", publishedDate: "2026-10-12" },
      { title: "【#ホロ鯖ARK】DAY4🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=RAFETsi0eyA", publishedDate: "2026-10-13" },
      { title: "【#ホロ鯖ARK】DAY5🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=rQJtAEtidic", publishedDate: "2026-10-14" },
      { title: "【#ホロ鯖ARK】DAY6🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=mqsCAFeZ2ks", publishedDate: "2026-10-15" },
      { title: "【#ホロ鯖ARK】DAY7🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=AeGUXowhpOE", publishedDate: "2026-10-17" },
      { title: "【#ホロ鯖ARK】DAY8🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=SIxl_AYaD70", publishedDate: "2026-10-18" },
      { title: "【#ホロ鯖ARK】DAY9🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=xPXkTgryIgs", publishedDate: "2026-10-19" },
      { title: "【#ホロ鯖ARK】DAY10🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=XrvCHE7TDIY", publishedDate: "2026-10-20" },
      { title: "【#ホロ鯖ARK】DAY11🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=GEa150_DsKY", publishedDate: "2026-10-20" },
      { title: "【#ホロ鯖ARK】DAY12🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=ioEKuzmwOYI", publishedDate: "2026-10-21" },
      { title: "【#ホロ鯖ARK】DAY13🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=8X0Pa0P7zZM", publishedDate: "2026-10-24" },
      { title: "【#ホロ鯖ARK】DAY14🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=T-puonDnjXE", publishedDate: "2026-10-25" },
      { title: "【#ホロ鯖ARK】緊急ゲリラ‼ 最強ギガノトサウルス発見したからテイムする‼ ぺこ！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=QuhsRznIp9w", publishedDate: "2026-10-25" },
      { title: "【#ホロ鯖ARK】DAY16🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=Qp37V8rz7QQ", publishedDate: "2026-10-27" },
      { title: "【#ホロ鯖ARK】DAY17🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=KjEw1qSGTv0", publishedDate: "2026-10-28" },
      { title: "【#ホロ鯖ARK】DAY18🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=AZPIzPt4cJo", publishedDate: "2026-10-29" },
      { title: "【#ホロ鯖ARK】ホロメンたちと試練の洞窟へ行く！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=KweMgPbHN9I", publishedDate: "2026-10-29" },
      { title: "【#ホロ鯖ARK】DAY20🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=J_0fi6QvUfE", publishedDate: "2026-10-31" },
      { title: "【#ホロ鯖ARK】DAY21🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=1E7eYQJB_58", publishedDate: "2026-10-31" },
      { title: "【#ホロ鯖ARK】DAY22🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=BWs4Co9bqr0", publishedDate: "2026-11-02" },
      { title: "【#ホロ鯖ARK】DAY23🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=mVa6zdBSUKg", publishedDate: "2026-11-05" },
      { title: "【#ホロ鯖ARK】DAY24🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=o1uMpV9ZemQ", publishedDate: "2026-11-07" },
      { title: "【#ホロ鯖ARK】DAY25🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=uqIGdOy-3J0", publishedDate: "2026-11-08" },
      { title: "【#ホロ鯖ARK】最終日🦖きｔらああああああああああああああああああああ！！！【ホロライブ/兎田ぺこら】", url: "https://www.youtube.com/watch?v=CSScHhS82x0", publishedDate: "2026-11-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-21"
  },
  {
    id: "single-171",
    title: "【空気読み。2】無知とは時に卑劣のじゃ…",
    streamer: "熱千めら",
    game: "空気読み。2",
    genre: "other",
    format: "single",
    videos: [
      { title: "【空気読み。2】無知とは時に卑劣のじゃ…【ホロライブ/アソビ★まわり隊！/熱千めら】", url: "https://www.youtube.com/watch?v=poERFwoVxxE", publishedDate: "2026-10-17" }
    ],
    note: "専用再生リストなし(サイト未登録。YouTube 側の再生リストへの収録は未確認)",
    addedDate: "2026-11-21"
  },
  {
    id: "single-172",
    title: "Rust 配信まとめ",
    streamer: "紫咲シオン",
    game: "Rust",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【#holoRUST】ガチ初見RUST！！ホロ鯖冒険します！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=matC32C-i-M", publishedDate: "2025-04-19" },
      { title: "【#holoRUST】ガチ初見RUST！！ホロ鯖冒険します！！2【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=NyQA-oXdwS4", publishedDate: "2025-04-20" },
      { title: "【#holoRUST】ホロ鯖RUST！！今日も生き残りたい！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=48VYp4T1UKM", publishedDate: "2025-04-22" },
      { title: "【#holoRUST】ホロ鯖RUST！！冒険したり農業したり！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=qBfBVk_l0TU", publishedDate: "2025-04-24" },
      { title: "【#holoRUST】ラストのRUST！！たくさん思い出作って楽しむ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=WUe-ylfdHSk", publishedDate: "2025-04-25" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-173",
    title: "【スーパーマリオパーティジャンボリー】#マシぺこ (塩田マリ子) でマリパする！👑",
    streamer: "紫咲シオン",
    game: "スーパー マリオパーティ ジャンボリー",
    genre: "other",
    format: "single",
    videos: [
      { title: "【スーパーマリオパーティジャンボリー】#マシぺこ (塩田マリ子) でマリパする！👑【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=MrzXY7e00a0", publishedDate: "2025-04-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-174",
    title: "GeoGuessr 配信まとめ",
    streamer: "紫咲シオン",
    game: "GeoGuessr",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【#あずしお】紫咲シオンをGeoGuessrする配信…！？【ホロライブ/紫咲シオン/AZKi】", url: "https://www.youtube.com/watch?v=pq0Wf288wiI", publishedDate: "2025-04-13" },
      { title: "【#あずしお】紫咲シオンをGeoGuessrする配信…！？【ホロライブ/紫咲シオン/AZKi】", url: "https://www.youtube.com/watch?v=--1m3Mj8uew", publishedDate: "2025-04-14" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-175",
    title: "ポケットモンスター 金・銀 配信まとめ",
    streamer: "紫咲シオン",
    game: "ポケットモンスター 金・銀",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【ポケットモンスター銀】はじめましての新しい冒険！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=u2aEvbFEjRY", publishedDate: "2025-04-06" },
      { title: "【ポケットモンスター銀】まだ見ぬ新天地目指して冒険だぁ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=gPubrU59GWE", publishedDate: "2025-04-08" },
      { title: "【ポケットモンスター銀】初めてのカントー地方へ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=IJ5BtotPzU0", publishedDate: "2025-04-10" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-176",
    title: "【MiSide : ミサイド】彼女とラブラブ新生活始めます！💓(予定)",
    streamer: "紫咲シオン",
    game: "MiSide",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【MiSide : ミサイド】彼女とラブラブ新生活始めます！💓(予定)【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=TikDVKv_IZE", publishedDate: "2025-03-25" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-177",
    title: "お宝マウンテン 配信まとめ",
    streamer: "紫咲シオン",
    game: "お宝マウンテン",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【お宝マウンテン】噂のゲーム遊んでみるぞ～～！！告知あるヨ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=vs-ijWvRdKY", publishedDate: "2024-08-24" },
      { title: "【お宝マウンテン】久しぶりにいっちょ行きますか…【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=MVx_2lL5Wrc", publishedDate: "2025-03-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-178",
    title: "モンスターハンターワイルズ 配信まとめ",
    streamer: "紫咲シオン",
    game: "モンスターハンターワイルズ",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【モンハンワイルズ】新作モンハンベータテストきた～！！遊ぶ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=OHBA1ZrI90Y", publishedDate: "2024-11-04" },
      { title: "【モンハンワイルズ】狩猟解禁！！モンハンの世界へいくぞ～～！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=eV0tk3BjyfY", publishedDate: "2025-03-01" },
      { title: "【モンハンワイルズ】一狩り行くぞ！！ストーリークリアまで！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=awnf6rTMzUs", publishedDate: "2025-03-03" },
      { title: "【モンハンワイルズ】上位を少し嗜みに行ってみる！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=7LpT5kHEI_k", publishedDate: "2025-03-12" },
      { title: "【モンハンワイルズ】塩ぺこ天下統一モンハン！！行くぞ！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=TfDN_TjmG3c", publishedDate: "2025-03-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-179",
    title: "【TrickShot Simulator】話しながら奇跡を起こす配信。",
    streamer: "紫咲シオン",
    game: "TrickShot Simulator",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【TrickShot Simulator】話しながら奇跡を起こす配信。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=q62YpF5ec7Q", publishedDate: "2025-02-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-180",
    title: "【The Forest】#塩シャチ クリスマスデート🎄食人族の住む森へ・・・",
    streamer: "紫咲シオン",
    game: "The Forest",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【The Forest】#塩シャチ クリスマスデート🎄食人族の住む森へ・・・【ホロライブ/紫咲シオン/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=inYwH5VuRfs", publishedDate: "2024-12-25" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-181",
    title: "ドラゴンクエストIII HD-2D Remake 配信まとめ",
    streamer: "紫咲シオン",
    game: "ドラゴンクエストIII HD-2D Remake",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【ドラクエ3リメイク】完全初見ドラゴンクエスト⚔️そして伝説へ・・・【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=0ZO2Vg6pVpQ", publishedDate: "2024-11-24" },
      { title: "【ドラクエ3リメイク】完全初見ドラゴンクエスト⚔️伝説のオーブ集め【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=WsP3xMQXgqE", publishedDate: "2024-12-01" },
      { title: "【ドラクエ3リメイク】完全初見ドラゴンクエスト⚔️いざバラモス城へ【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=j5u9KpHXhmc", publishedDate: "2024-12-07" },
      { title: "【ドラクエ3リメイク】完全初見ドラゴンクエスト⚔️そして伝説になる【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=_PFWjSkrHsQ", publishedDate: "2024-12-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-182",
    title: "Liar's Bar 配信まとめ",
    streamer: "紫咲シオン",
    game: "Liar's Bar",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【 Liar's Bar 】命がけのギャンブル…！ #一夜限りのホロハロウィン 🎃【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=OHGqQ3DWmP4", publishedDate: "2024-10-31" },
      { title: "【 Liar's Bar 】視聴者参加型！夜中のギャンブル大会開催🌟【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=3Hew-oEpEEQ", publishedDate: "2024-11-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-183",
    title: "TCG Card Shop Simulator 配信まとめ",
    streamer: "紫咲シオン",
    game: "TCG Card Shop Simulator",
    genre: "sim",
    format: "multi",
    videos: [
      { title: "【TCG Card Shop Simulator】カードショップ開店！！パック開ける仕事したいです！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=GfUnoE6645Y", publishedDate: "2024-10-04" },
      { title: "【TCG Card Shop Simulator】激レアカード引きたい！買って買って～！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=efcrh-LDhc8", publishedDate: "2024-10-08" },
      { title: "【TCG Card Shop Simulator】そろそろ激レアカード欲しいよね？【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=zizR7UkN6oo", publishedDate: "2024-10-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-184",
    title: "【僕、アルバイトォォ！！】はじめてのコンビニバイト！！頑張ります！",
    streamer: "紫咲シオン",
    game: "僕、アルバイトォォ！！",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【僕、アルバイトォォ！！】はじめてのコンビニバイト！！頑張ります！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=MzwYKS604xw", publishedDate: "2024-09-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-185",
    title: "【Buckshot Roulette】これが命がけのギャンブル・・・ッ！！",
    streamer: "紫咲シオン",
    game: "Buckshot Roulette",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Buckshot Roulette】これが命がけのギャンブル・・・ッ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=ksBdR9urnCc", publishedDate: "2024-09-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-186",
    title: "【８番出口】誕生日までに駅から出してください。",
    streamer: "紫咲シオン",
    game: "8番出口",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【８番出口】誕生日までに駅から出してください。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=hHRA5nJbnxI", publishedDate: "2023-12-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-187",
    title: "ストリートファイター6 配信まとめ",
    streamer: "紫咲シオン",
    game: "ストリートファイター6",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【STREET FIGHTER 6】ガチ初心者、頑張ります！ばぶ【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=ZhsbdX7D3mE", publishedDate: "2023-11-11" },
      { title: "【STREET FIGHTER 6】初心者界最強を目指して特訓🔥【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=peKMJ3Xky_s", publishedDate: "2023-11-20" },
      { title: "【STREET FIGHTER 6】初心者修行。ランク上げたいっ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=HGC78j5h374", publishedDate: "2023-11-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-188",
    title: "【Party Animals】#マシぺこ で動物になって真剣勝負だっ！！",
    streamer: "紫咲シオン",
    game: "Party Animals",
    genre: "action",
    format: "single",
    videos: [
      { title: "【Party Animals】#マシぺこ で動物になって真剣勝負だっ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=MdF8ICGkKF8", publishedDate: "2023-11-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-189",
    title: "【スーパーマリオブラザーズ ワンダー】最新作のマリオ遊ぶ！！",
    streamer: "紫咲シオン",
    game: "スーパーマリオブラザーズ ワンダー",
    genre: "action",
    format: "single",
    videos: [
      { title: "【スーパーマリオブラザーズ ワンダー】最新作のマリオ遊ぶ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=sGYHS_3R-9I", publishedDate: "2023-10-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-190",
    title: "スイカゲーム 配信まとめ",
    streamer: "紫咲シオン",
    game: "スイカゲーム",
    genre: "puzzle",
    format: "multi",
    videos: [
      { title: "【スイカゲーム】流行りのスイカ作るゲーム！初見プレイ🍉【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=536oJXjyUb8", publishedDate: "2023-09-29" },
      { title: "【スイカゲーム】優しくしてください。3000点目指して…【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=zgOaL43MnBE", publishedDate: "2023-10-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-191",
    title: "【漢字でGO!】漢字なんでも読みます！！ネ〇リーグ風漢字クイズ！",
    streamer: "紫咲シオン",
    game: "漢字でGO!",
    genre: "other",
    format: "single",
    videos: [
      { title: "【漢字でGO!】漢字なんでも読みます！！ネ〇リーグ風漢字クイズ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=SPqmehUygjk", publishedDate: "2023-09-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-192",
    title: "【つぐのひ】船長のホラゲー(？)をやってみる！！",
    streamer: "紫咲シオン",
    game: "つぐのひ",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【つぐのひ】船長のホラゲー(？)をやってみる！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=m8SEKjAoQic", publishedDate: "2023-08-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-193",
    title: "ポケモンユナイト 配信まとめ",
    streamer: "紫咲シオン",
    game: "ポケモンユナイト",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【ポケモンユナイト】まったりユナイト！守りたい…ッ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=Fd5h2qWYDiY", publishedDate: "2021-08-12" },
      { title: "【ポケモンユナイト】大会に向けてちょっと練習しちゃお！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=fVzRhDsGVDk", publishedDate: "2023-08-10" },
      { title: "【#ポケモンユナイト世界大会】ホロライブ対抗戦！！！勝つぞおおおお！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=IdtekjqYJ5o", publishedDate: "2023-08-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-194",
    title: "ピクミン4 配信まとめ",
    streamer: "紫咲シオン",
    game: "ピクミン4",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【ピクミン４】人生はじめてのピクミン！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=8elmnvda8Tk", publishedDate: "2023-07-24" },
      { title: "【ピクミン４】紫咲ピクミン頑張ります。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=a9He6UOUKVQ", publishedDate: "2023-07-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-195",
    title: "ONLY UP! 配信まとめ",
    streamer: "紫咲シオン",
    game: "ONLY UP!",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【OnlyUp!】頂上目指して登ってみる！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=hgXu0qkfrxQ", publishedDate: "2023-07-03" },
      { title: "【OnlyUp!】頂上まで行きたいリベンジ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=OhBQJ-58VE0", publishedDate: "2023-07-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-196",
    title: "【Pineapple on pizza】みんなが神ゲーっていうゲームやる。",
    streamer: "紫咲シオン",
    game: "Pineapple on pizza",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Pineapple on pizza】みんなが神ゲーっていうゲームやる。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=FJt6RYFqFfc", publishedDate: "2023-06-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-197",
    title: "【ぷよぷよテトリス2】練習しますか～！？※大会出ません、やりたいだけ！",
    streamer: "紫咲シオン",
    game: "ぷよぷよテトリス2",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【ぷよぷよテトリス2】練習しますか～！？※大会出ません、やりたいだけ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=AkTLxzKcrfk", publishedDate: "2023-04-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-198",
    title: "【Q REMASTERED】難しい問題もハバ卒なら余裕だよねっ",
    streamer: "紫咲シオン",
    game: "Q REMASTERED",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【Q REMASTERED】難しい問題もハバ卒なら余裕だよねっ【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=97fkzW87PfY", publishedDate: "2023-04-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-199",
    title: "【A Little to the Left】深夜のお片付け～！！猫ちゃん！",
    streamer: "紫咲シオン",
    game: "A Little to the Left",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【A Little to the Left】深夜のお片付け～！！猫ちゃん！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=cOH2NqYpLb0", publishedDate: "2023-03-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-200",
    title: "HoloCure 配信まとめ",
    streamer: "紫咲シオン",
    game: "HoloCure",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【HoloCure】ファンメイドのゲームやるぞ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=zBhbH-H4I4o", publishedDate: "2022-06-30" },
      { title: "【HoloCure】神ゲーをクリアしたい・・・！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=xoQfOBdKKt0", publishedDate: "2022-07-02" },
      { title: "【HoloCure】2期生キターーー！！遊んでみる！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=q8bvXSVD7mo", publishedDate: "2023-02-16" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-201",
    title: "【Trombone Champ】最高のトロンボーンを奏でます。",
    streamer: "紫咲シオン",
    game: "Trombone Champ",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Trombone Champ】最高のトロンボーンを奏でます。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=kSeHkGEh6HA", publishedDate: "2022-11-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-202",
    title: "ポケットモンスター スカーレット・バイオレット 配信まとめ",
    streamer: "紫咲シオン",
    game: "ポケットモンスター スカーレット・バイオレット",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【ポケモンSV】最新作！！全力で楽しむバイオレット！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=7kvhzyozAq4", publishedDate: "2022-11-18" },
      { title: "【ポケモンSV】最新作！！全力で楽しむバイオレット！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=jA5Mcl7_ySI", publishedDate: "2022-11-18" },
      { title: "【ポケモンSV】最新作！！次の場所を目指して冒険へ【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=39eqgSJps50", publishedDate: "2022-11-19" },
      { title: "【ポケモンSV】四天王倒してチャンピオンになる！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=iaac1oVGAwA", publishedDate: "2022-11-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-203",
    title: "【Cats Organized Neatly】ﾈｺﾁｬﾝのパズル！ﾈｺﾁｬﾝ！ﾈｺﾁｬﾝ！",
    streamer: "紫咲シオン",
    game: "Cats Organized Neatly",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【Cats Organized Neatly】ﾈｺﾁｬﾝのパズル！ﾈｺﾁｬﾝ！ﾈｺﾁｬﾝ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=bQ4eg1Qehak", publishedDate: "2022-11-14" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-204",
    title: "スプラトゥーン3 配信まとめ",
    streamer: "紫咲シオン",
    game: "スプラトゥーン3",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【 スプラトゥーン３ 】初心者がんばるぞ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=uo27oDWG4uI", publishedDate: "2022-09-17" },
      { title: "【 スプラトゥーン３ 】バンカラマッチにいく！！腕前Bです。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=PMhU82XVTV8", publishedDate: "2022-09-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-205",
    title: "モンスターハンターライズ 配信まとめ",
    streamer: "紫咲シオン",
    game: "モンスターハンターライズ",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【MONSTER HUNTER RISE】ひと狩りいこうぜ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=-PziNUil23U", publishedDate: "2021-03-30" },
      { title: "【MONSTER HUNTER RISE】今日も太刀で立ち向かいます！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=AImKIq6CXWE", publishedDate: "2021-04-01" },
      { title: "【MONSTER HUNTER RISE】視聴者参加型！！みんなの姫です♡【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=_x4VZl1rTPg", publishedDate: "2021-04-18" },
      { title: "【MONSTER HUNTER RISE】るしおんで優勝する！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=di-JD4P_CI4", publishedDate: "2021-05-16" },
      { title: "【モンハンサンブレイク】初めてのサンブレイク！！がんばるます！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=8Hn5PmIC5-A", publishedDate: "2022-07-07" },
      { title: "【モンハンサンブレイク】今日もがんばる赤ちゃんハンター【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=HLJyyGFIWpE", publishedDate: "2022-07-10" },
      { title: "【モンハンサンブレイク】今日もひと狩り！MR３行くぞ～！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=Lsyh93LCD8E", publishedDate: "2022-07-14" },
      { title: "【モンハンサンブレイク】しおぺこで一狩り行くぞ！！！【ホロライブ/紫咲シオン/兎田ぺこら】", url: "https://www.youtube.com/watch?v=FBCq5qHGCcI", publishedDate: "2022-07-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-206",
    title: "【stray】猫になって世界を見に行く！",
    streamer: "紫咲シオン",
    game: "Stray",
    genre: "other",
    format: "single",
    videos: [
      { title: "【stray】猫になって世界を見に行く！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=kuq02FVWK9Q", publishedDate: "2022-07-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-207",
    title: "Nintendo Switch Sports 配信まとめ",
    streamer: "紫咲シオン",
    game: "Nintendo Switch Sports",
    genre: "sports",
    format: "multi",
    videos: [
      { title: "【Switch Sports】スポーツは立ってやるものだろ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=yQWwtFwPvpI", publishedDate: "2022-06-04" },
      { title: "【Switch Sports】美女の真剣勝負。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=Ze637H39a6s", publishedDate: "2022-06-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-208",
    title: "【NEEDY GIRL OVERDOSE】メンヘラ彼女プロデュースします💓",
    streamer: "紫咲シオン",
    game: "NEEDY GIRL OVERDOSE",
    genre: "other",
    format: "single",
    videos: [
      { title: "【NEEDY GIRL OVERDOSE】メンヘラ彼女プロデュースします💓【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=5S2Qm7jn9Tw", publishedDate: "2022-06-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-209",
    title: "【Unpacking】やっと引っ越しだ・・・！！深夜の片づけだ！",
    streamer: "紫咲シオン",
    game: "Unpacking",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【Unpacking】やっと引っ越しだ・・・！！深夜の片づけだ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=SxzGVLjZ4P8", publishedDate: "2022-04-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-210",
    title: "Pokémon LEGENDS アルセウス 配信まとめ",
    streamer: "紫咲シオン",
    game: "Pokémon LEGENDS アルセウス",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【Pokémon LEGENDS アルセウス】新たな冒険へ【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=47vGw09GELw", publishedDate: "2022-01-28" },
      { title: "【Pokémon LEGENDS アルセウス】新　世　界【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=UD51ml70dv8", publishedDate: "2022-01-29" },
      { title: "【Pokémon LEGENDS アルセウス】今日からニート編【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=pUwiOJ2eAaU", publishedDate: "2022-02-13" },
      { title: "【Pokémon LEGENDS アルセウス】僕たちの旅はまだ終わらない【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=d49_lf66mU0", publishedDate: "2022-02-20" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-211",
    title: "ポケットモンスター ブリリアントダイヤモンド・シャイニングパール 配信まとめ",
    streamer: "紫咲シオン",
    game: "ポケットモンスター ブリリアントダイヤモンド・シャイニングパール",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【シャイニングパール】念願のダイパリメイクやるぞ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=hNUpi17Genw", publishedDate: "2021-11-19" },
      { title: "【シャイニングパール】念願のダイパリメイクやるぞ！！続き！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=pS5TOMFX7ZY", publishedDate: "2021-11-20" },
      { title: "【シャイニングパール】ダイパリメイク！！殿堂入り後の世界！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=FPXR4vfhQKg", publishedDate: "2021-11-22" },
      { title: "【シャイニングパール】ダイパリメイク！！いざ全国へ…【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=tybJpxrYB8E", publishedDate: "2021-11-25" },
      { title: "【シャイニングパール】探検！！そして地下労働・・・！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=8Si1BhNfYns", publishedDate: "2021-11-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-212",
    title: "【マリオパーティ スーパースターズ】みんなでバトルだぁ！！",
    streamer: "紫咲シオン",
    game: "マリオパーティ スーパースターズ",
    genre: "other",
    format: "single",
    videos: [
      { title: "【マリオパーティ スーパースターズ】みんなでバトルだぁ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=r7Dsg5nF-cE", publishedDate: "2021-11-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-213",
    title: "Among Us 配信まとめ",
    streamer: "紫咲シオン",
    game: "Among Us",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【#ゆるホロAmongUs 】初めてのAmongUs！！You SUS！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=Sa-kE9TkJ9g", publishedDate: "2020-12-04" },
      { title: "【 #ホロハロウィンAmongUs 】怪しくないよ！Trick or SUS！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=KfZzhjXQRds", publishedDate: "2021-11-01" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-214",
    title: "【Undertale】完全初見！！誰も死なない平和なRPG？",
    streamer: "紫咲シオン",
    game: "UNDERTALE",
    genre: "rpg",
    format: "single",
    videos: [
      { title: "【Undertale】完全初見！！誰も死なない平和なRPG？【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=Xi_ubsIVq1E", publishedDate: "2021-10-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-215",
    title: "【ポケモンDP】制限時間アリ…！？ダイパを楽しむ！！",
    streamer: "紫咲シオン",
    game: "ポケットモンスター ダイヤモンド・パール",
    genre: "rpg",
    format: "single",
    videos: [
      { title: "【ポケモンDP】制限時間アリ…！？ダイパを楽しむ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=H7YqZMdbr-k", publishedDate: "2021-09-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-216",
    title: "【Gartic Phone】噂のお絵描き伝言ゲーム！！視聴者参加型！！",
    streamer: "紫咲シオン",
    game: "Gartic Phone",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Gartic Phone】噂のお絵描き伝言ゲーム！！視聴者参加型！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=gH0az8_ai3g", publishedDate: "2021-08-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-217",
    title: "【ウマ娘】完全初見のウマ娘！！トウカイテイオー！！",
    streamer: "紫咲シオン",
    game: "ウマ娘 プリティーダービー",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【ウマ娘】完全初見のウマ娘！！トウカイテイオー！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=wifLiZ5XbFs", publishedDate: "2021-05-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-218",
    title: "New ポケモンスナップ 配信まとめ",
    streamer: "紫咲シオン",
    game: "New ポケモンスナップ",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【Newポケモンスナップ】新作きたー！！全力で楽しむ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=NKvJOLqNGGc", publishedDate: "2021-05-02" },
      { title: "【Newポケモンスナップ】全力で楽しむポケモンスナップ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=UOs8OL3K-1k", publishedDate: "2021-05-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-219",
    title: "【planet coaster】真夜中遊園地デート💓",
    streamer: "紫咲シオン",
    game: "Planet Coaster",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【planet coaster】真夜中遊園地デート💓【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=QNLE24V71tU", publishedDate: "2021-02-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-220",
    title: "【L4D2】戦場デート！！ししおんで頑張るぞ！！",
    streamer: "紫咲シオン",
    game: "Left 4 Dead 2",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【L4D2】戦場デート！！ししおんで頑張るぞ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=yarCKBQ94Pc", publishedDate: "2020-12-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-221",
    title: "Doki Doki Literature Club 配信まとめ",
    streamer: "紫咲シオン",
    game: "Doki Doki Literature Club",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【DDLC】ドキドキ・・・これってまさか恋？【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=ZDl-ZhTUjvc", publishedDate: "2020-12-20" },
      { title: "【DDLC】聖夜だしラブラブします。ごめん・・・【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=6aKW_UMHv4U", publishedDate: "2020-12-25" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-222",
    title: "【Dead by Daylight】初見鬼ごっこ！！深夜の眠れるDBD",
    streamer: "紫咲シオン",
    game: "Dead by Daylight",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【Dead by Daylight】初見鬼ごっこ！！深夜の眠れるDBD【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=8R2N4tgpZpc", publishedDate: "2020-12-14" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-223",
    title: "Papers, Please 配信まとめ",
    streamer: "紫咲シオン",
    game: "Papers, Please",
    genre: "sim",
    format: "multi",
    videos: [
      { title: "【Papers, Please】入国審査官になりました！！でてけ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=IyT0PJQrDH4", publishedDate: "2020-11-25" },
      { title: "【Papers, Please】入国審査の時間。働きます・・・【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=ce3DHJl8yEI", publishedDate: "2020-11-27" },
      { title: "【Papers, Please】何があっても働くんだよ・・・！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=FXRDAvrh-pU", publishedDate: "2020-12-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-224",
    title: "Tavern Manager Simulator 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Tavern Manager Simulator",
    genre: "sim",
    format: "multi",
    videos: [
      { title: "【 Tavern Manager Simulator 】ビアガールになって酒場を復興させる！ 酒場経営シミュレーター！ 【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=WLHtQmZfUjc", publishedDate: "2024-11-03" },
      { title: "【 Tavern Manager Simulator 】はい！しゅわしゅわ一丁！ 酒場経営シミュレーターやるぞおおおお 【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=9zKB_2bScm0", publishedDate: "2024-11-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-225",
    title: "ゼルダの伝説 ティアーズ オブ ザ キングダム 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "ゼルダの伝説 ティアーズ オブ ザ キングダム",
    genre: "action",
    format: "multi",
    videos: [
      { title: "#1【新作】人生初のゼルダわっくわくどきどき！ゼルダの伝説　ティアーズ オブ ザ キングダム初見プレイ【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=9f5DrJSH8Ik", publishedDate: "2023-05-14" },
      { title: "#2【新作】人生初のゼルダ！まさかのゼルダがリンクでした ゼルダの伝説　ティアーズ オブ ザ キングダム初見プレイ【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Hc2wjRf4eyw", publishedDate: "2023-05-23" },
      { title: "#3【新作】人生初のゼルダ！車が高床式になってしまうシャチ ゼルダの伝説　ティアーズ オブ ザ キングダム初見プレイ【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=pWwFIuhrktc", publishedDate: "2023-05-25" },
      { title: "#4【新作】人生初のゼルダ！各地の村からみかじめを求める勇者！それが沙花叉 オブ ザ キングダム初見プレイ【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=FUmSyEn1kNI", publishedDate: "2023-06-03" },
      { title: "【 ティアキン 】ここはどこ主人公ってゼルダ？記憶全ロスで挑むゼルダの伝説ティアーズオブキングダム実況【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=k3TD8Z9PusM", publishedDate: "2023-09-19" },
      { title: "【 ティアキン 】人生初ゼルダが神ゲーすぎる件について！ゼルダの伝説ティアーズオブキングダム【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Ue2E11eHvto", publishedDate: "2023-09-20" },
      { title: "【 ティアキン 】人生初ゼルダ！ゾーラの里をお掃除します♡ゼルダの伝説ティアーズオブキングダム【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=4r6rvqh_-6M", publishedDate: "2023-09-27" },
      { title: "【 ティアキン 】人生初ゼルダ！最後の異変調査！ゼルダの伝説ティアーズオブキングダム【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=YxQE6H0BO6c", publishedDate: "2023-10-24" },
      { title: "【 ティアキン 】全員記憶を失くした5か月ぶりのゼルダ ゼルダの伝説ティアーズオブキングダム【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=6jv14r3qZzc", publishedDate: "2024-03-10" },
      { title: "【 ティアキン 】地上絵の秘密が明らかに！ 龍の泪 編！ ゼルダの伝説ティアーズオブキングダム【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=TGsGKjFUp2M", publishedDate: "2024-03-22" },
      { title: "【 ティアキン 】ついにクライマックス！呪われたハイラル城へ… ゼルダの伝説ティアーズオブキングダム【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=OXrSzV6CEJ0", publishedDate: "2024-07-21" },
      { title: "【 ティアキン 】そろそろハイラル城を救うぞぉおおおおお…！！！ ゼルダの伝説ティアーズオブキングダム【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=T4qJ6Bmt8fk", publishedDate: "2024-10-22" },
      { title: "【 ティアキン 】ラスボス前に強化間に合わせるぞ～～～！！！の回 ゼルダの伝説ティアーズオブキングダム【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=8ZOjfTN3k90", publishedDate: "2024-10-31" },
      { title: "【 ティアキン 】未強化の縛りをいざ解かん…！！！ ゼルダの伝説ティアーズオブキングダム【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=8d2nAFVOuSM", publishedDate: "2024-11-25" },
      { title: "【 ティアキン 】ラスボス前に最強の剣、マスタードソースを探す！ ゼルダの伝説ティアーズオブキングダム【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=D9uZEBf0JCg", publishedDate: "2024-12-16" },
      { title: "【 ティアキン 】いざ最終回！ラスボスへ！ ゼルダの伝説ティアーズオブキングダム【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=JK417zyxs4g", publishedDate: "2025-01-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-226",
    title: "【 重大告知あり 】不穏なタイピングゲームでミスタイプはゆるされますか…？ DYPING",
    streamer: "沙花叉クロヱ",
    game: "DYPING",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 重大告知あり 】不穏なタイピングゲームでミスタイプはゆるされますか…？ DYPING【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=fSx6krtjzEA", publishedDate: "2025-01-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-227",
    title: "【 違う冬のぼくら 】こよクロで景色も出来事も、それぞれ違う冬を旅する！",
    streamer: "沙花叉クロヱ",
    game: "違う冬のぼくら",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 違う冬のぼくら 】こよクロで景色も出来事も、それぞれ違う冬を旅する！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=u5hBkM77dX0", publishedDate: "2025-01-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-228",
    title: "風来のシレン6 とぐろ島探検録 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "不思議のダンジョン 風来のシレン6 とぐろ島探検録",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【 風来のシレン６ 】人生初めての風来のシレン楽しむぞ～～～！ 不思議のダンジョン 風来のシレン６ とぐろ島探検録【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=HAvwPovi7N0", publishedDate: "2024-03-15" },
      { title: "【 風来のシレン６ 】ここからが本番です！人生初めて初心者シレンジャーの風来のシレン！ 不思議のダンジョン 風来のシレン６ とぐろ島探検録【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=bpJqv0cnbtM", publishedDate: "2024-03-23" },
      { title: "【 風来のシレン６ 】とぐろ島を越えて…！人生初めて初心者シレンジャーの風来のシレン！ 不思議のダンジョン 風来のシレン６ とぐろ島探検録【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=HQkN-SjKaHQ", publishedDate: "2024-06-30" },
      { title: "【 風来のシレン６ 】お買い物上手の修験道いってみよ！人生初めて初心者シレンジャーの風来のシレン！ 不思議のダンジョン 風来のシレン６ とぐろ島探検録【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=svLFs4nltEs", publishedDate: "2024-07-12" },
      { title: "【 風来のシレン６ 】人生初シレン！お正月だしまったり一緒に夜更かし楽しも～～！ 不思議のダンジョン 風来のシレン６ とぐろ島探検録【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=4mrBjN_YdkM", publishedDate: "2025-01-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-229",
    title: "【 Get To Work 】お金も髪の毛もナイおじさんを飛ばす",
    streamer: "沙花叉クロヱ",
    game: "Get To Work",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【 Get To Work 】お金も髪の毛もナイおじさんを飛ばす【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=42Rdim2lVDk", publishedDate: "2024-12-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-230",
    title: "DON'T SCREAM 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "DON'T SCREAM",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【 DON'T SCREAM 】絶対に叫ぶな！絶対だぞ！！！叫んだらリセぽちされるホラーゲーム！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=m3zA80QwiG0", publishedDate: "2024-05-22" },
      { title: "【 DON'T SCREAM 】叫んだらやり直し！最恐ホラーゲーム再び…！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Z5S_LGXBY88", publishedDate: "2024-11-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-231",
    title: "Poppy Playtime 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Poppy Playtime",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【 Poppy Playtime 】ホラー耐性０シャチ、いきます【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=qqbIqmx8ovk", publishedDate: "2024-03-12" },
      { title: "【 Poppy Playtime2 】び、びびビビってないし…！ ホラーゲーム 初見プレイ 【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=89xHdDcxYeE", publishedDate: "2024-11-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-232",
    title: "Planet Coaster 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Planet Coaster",
    genre: "sim",
    format: "multi",
    videos: [
      { title: "【 Planet Coaster 】そうだ、理想の遊園地を作ろう！ 【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=EN0k9MQcLvE", publishedDate: "2024-09-15" },
      { title: "【 Planet Coaster 】予算4000ドル、来客0から理想のパークを作る！ 【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=kf3UOEOisr4", publishedDate: "2024-09-17" },
      { title: "【 Planet Coaster 】予算4000ドル→借金地獄！だけど遊園地を成功させたい！ 【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=uGUffqFXLqA", publishedDate: "2024-09-19" },
      { title: "【 Planet Coaster 】制限時間120分で自作コースターを設置したい！ 【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=JmNCKdLTMoQ", publishedDate: "2024-09-22" },
      { title: "【 Planet Coaster 】次回作出る前に遊園地完成させちゃうぞ～～！！！ 【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=fvIoREW2O2I", publishedDate: "2024-10-27" },
      { title: "【 Planet Coaster 】進捗最高です！次回作までにパークを完成させたい！ 【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=jlhH-oBCjpk", publishedDate: "2024-10-28" },
      { title: "【 Planet Coaster 】最終回！ついに北極 (パーク名) を完成させます！ 【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Fii_wJbwCtI", publishedDate: "2024-11-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-233",
    title: "TCG Card Shop Simulator 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "TCG Card Shop Simulator",
    genre: "sim",
    format: "multi",
    videos: [
      { title: "【 TCG Card Shop Simulator 】 復帰早々、カドショオープンします！！！！！！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=yYEFbP8C22o", publishedDate: "2024-10-03" },
      { title: "【 TCG Card Shop Simulator 】 大物新人バイトくん()が来てしまった前途多難なカードショップ！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=8UKjUHKw-Q4", publishedDate: "2024-10-06" },
      { title: "【 TCG Card Shop Simulator 】 ㊗高額カード出てます！！！エピックパックは今が買い、どうぞお買い求めください！！！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=xPcbr-Av9iQ", publishedDate: "2024-10-07" },
      { title: "【 TCG Card Shop Simulator 】 目指せ100万超え＆店舗拡大！！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=R4CGKpwAMT0", publishedDate: "2024-10-13" },
      { title: "【 TCG Card Shop Simulator 】 カドショ777でカードを買ったら彼女ができました！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=gGi-wzv-sT0", publishedDate: "2024-10-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-234",
    title: "お宝マウンテン 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "お宝マウンテン",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【 holoindie 】 新作のお宝マウンテンであそぶぅうううううう！！！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=gBPCxratYzQ", publishedDate: "2024-08-03" },
      { title: "【 holoindie 】 holoX参戦！塩シャチ作りたい♡お宝マウンテン【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=BIgDNI1ZgNU", publishedDate: "2024-08-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-235",
    title: "【 推理 】ドア越しにストーカーと会話するヤンデレゲー Inverted Angel",
    streamer: "沙花叉クロヱ",
    game: "Inverted Angel",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 推理 】ドア越しにストーカーと会話するヤンデレゲー Inverted Angel【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=J-EgEMJ4jb0", publishedDate: "2024-08-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-236",
    title: "【 僕、アルバイトォォ！！ 】お帰りくださいませ、ご主人様♡",
    streamer: "沙花叉クロヱ",
    game: "僕、アルバイトォォ！！",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【 僕、アルバイトォォ！！ 】お帰りくださいませ、ご主人様♡【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=-SAYpK8Sa5Y", publishedDate: "2024-07-20" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-237",
    title: "Chained Together 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Chained Together",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【 Chained Together 】一人落ちたらやり直し！かなけんの絆が試される！！！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=WqXTH-tcvmA", publishedDate: "2024-06-28" },
      { title: "【 Chained Together 】鎖に繋がれかなけんの絆が試される…！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=2ou6x1eOpYA", publishedDate: "2024-07-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-238",
    title: "モンスターハンター：ワールド 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "モンスターハンター：ワールド",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【 MHW 】ついに来た！ モンハンワールド 初心者ハンター！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=HPlAgnWMc6Y", publishedDate: "2024-03-30" },
      { title: "【 MHW 】参加型も！ モンハンワールド 初心者双剣ハンター！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=7I_L1WVodjM", publishedDate: "2024-04-01" },
      { title: "【 モンハンワールド 】参加型あり！ソロでつよつよモンスター捕獲するぞぉおおお！ 初心者双剣ハンター MHW【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=sk75vLlWWkM", publishedDate: "2024-04-02" },
      { title: "【 モンハンワールド 】ついにソロハン卒業！こよクロ上位クエ無双だ！！！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=gmoYASlEs2I", publishedDate: "2024-04-05" },
      { title: "【 モンハンワールド 】参加型あり！ついに上位クエスト突入だぁあああ！！ 初心者双剣ハンター MHW【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=0shFmIWr_xk", publishedDate: "2024-04-08" },
      { title: "【 モンハンワールド 】古龍三体討伐IKZZZZZ！！ 初心者双剣ハンター MHW【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=FU1ceVRWZTA", publishedDate: "2024-04-10" },
      { title: "【 モンハンワールド 】ついにアイスボーンに突入だ！つよつよモンスターかかってこい！！ 初心者双剣ハンター MHW【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=5L5crwZ7QR8", publishedDate: "2024-04-17" },
      { title: "【 モンハンワールド 】アイスボーンでベリオロス討伐するぞおおおお！！！ 初心者双剣ハンター MHW【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=WAZ2cJNT_jY", publishedDate: "2024-04-30" },
      { title: "【 モンハンワールド 】ついにイヴェルカーナ討伐するぞおおおお！！！ 初心者双剣ハンター MHW アイスボーン【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=dAvv8Bg92Qo", publishedDate: "2024-05-01" },
      { title: "【 モンハンワールド 】今度こそイヴェルカーナ討伐するぞおおおお！！！ 初心者双剣ハンター MHW アイスボーン【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Fzyn7zSXEN8", publishedDate: "2024-05-06" },
      { title: "【 モンハンワールド 】いい加減ガチでイヴェルカーナ討伐しにいきます！ 初心者双剣ハンター MHW アイスボーン【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=YvOUD9wFbOc", publishedDate: "2024-05-11" },
      { title: "【 モンハンワールド 】レイギエナぁあああああああああ！！！！ 初心者双剣ハンター MHW アイスボーン【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=dpwqjqF5OiI", publishedDate: "2024-05-26" },
      { title: "【 モンハンワールド 】ネロミェール戦いくぞぉおおおお！！！ 初心者双剣ハンター MHW アイスボーン【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=B278Brr5Puw", publishedDate: "2024-06-09" },
      { title: "【 モンハンワールド 】ラスボス戦！大いなる存在倒す！！！ 初心者双剣ハンター MHW アイスボーン【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=gFmjYZBvJMY", publishedDate: "2024-06-24" },
      { title: "【 モンハンワールド 】フルパで一狩りいくぞぉおおお！双剣で暴れます！ MHW アイスボーン【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=_w4kQ_8SVRU", publishedDate: "2024-07-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-239",
    title: "Among Us 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Among Us",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【アモアス】久々にお掃除しちゃいますか！/ホロAmongUs【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=d9FWj93G42o", publishedDate: "2022-11-25" },
      { title: "【#ホロAmongUs】ほろ酔いでどんどん崩壊していくアモングアス！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=Gj_SJgmXy2w", publishedDate: "2022-12-26" },
      { title: "【#突発ホロライブ】久しぶりの突発Among Us！アモングアスだ～～～！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=Fr6ijJdZgzw", publishedDate: "2023-05-09" },
      { title: "【 #ホロAmongUs 】 1年に1度の掃除屋タイム！ AmongUs【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=LoSe9lsuCnE", publishedDate: "2024-06-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-240",
    title: "【 Buckshot Roulette 】ギャンブラー沙花叉クロヱに勝てない勝負はない。",
    streamer: "沙花叉クロヱ",
    game: "Buckshot Roulette",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 Buckshot Roulette 】ギャンブラー沙花叉クロヱに勝てない勝負はない。【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=JM0zrYOM_IQ", publishedDate: "2024-04-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-241",
    title: "【 迷宮校舎 】先輩、守ってください…！ #しゃちいぬ",
    streamer: "沙花叉クロヱ",
    game: "迷宮校舎",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 迷宮校舎 】先輩、守ってください…！ #しゃちいぬ【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=JARBvCaUT20", publishedDate: "2024-03-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-242",
    title: "【 Lethal Company 】はじめてのリーサルカンパニー！先輩方、引率よろしくお願いします！",
    streamer: "沙花叉クロヱ",
    game: "Lethal Company",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 Lethal Company 】はじめてのリーサルカンパニー！先輩方、引率よろしくお願いします！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=vOxP60evAmQ", publishedDate: "2024-03-25" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-243",
    title: "【 Pacific Drive 】沙花叉運転の危険なドライブ！超常現象もあるよ！",
    streamer: "沙花叉クロヱ",
    game: "Pacific Drive",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【 Pacific Drive 】沙花叉運転の危険なドライブ！超常現象もあるよ！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=kAKPnIfD9g0", publishedDate: "2024-03-14" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-244",
    title: "Palworld 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Palworld",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【 PALWORLD 】ついにログインできたパルワールドぉおおおおおおお！！！！！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=WG94XpAYrus", publishedDate: "2024-01-27" },
      { title: "【 PALWORLD 】グランモスLv38に挑む初心者！倒すぞぉおおおお！！！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=1o8BQUjSccI", publishedDate: "2024-01-29" },
      { title: "【 PALWORLD 】スプラドンLv30捕獲作戦始動です！他ボスも…？【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=lO4wbzm8fko", publishedDate: "2024-02-04" },
      { title: "【 PALWORLD 】超難易度！レヴィドラLv45に初心者が挑みます！！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=DfoHUhT_q7I", publishedDate: "2024-02-06" },
      { title: "【 PALWORLD 】ボス戦！パリピドンとムラクモ捕まえたい！！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Ii8-vk2qqqI", publishedDate: "2024-02-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-245",
    title: "【 8番出口 】 GPS来いGPS来いｯGPS来いぃいいいッ！！！！！！",
    streamer: "沙花叉クロヱ",
    game: "8番出口",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 8番出口 】 GPS来いGPS来いｯGPS来いぃいいいッ！！！！！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=GZmpASTXEFk", publishedDate: "2023-12-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-246",
    title: "【Refind Self】きゃ～～沙花叉の可愛い性格がバレちゃう～～～＞＜",
    streamer: "沙花叉クロヱ",
    game: "Refind Self",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Refind Self】きゃ～～沙花叉の可愛い性格がバレちゃう～～～＞＜【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=A0Hl_7XFVnQ", publishedDate: "2023-11-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-247",
    title: "【 誘拐事件 】ガチで怖いと話題のチラズアートさんの新作ホラーゲームやるぞ！",
    streamer: "沙花叉クロヱ",
    game: "誘拐事件",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 誘拐事件 】ガチで怖いと話題のチラズアートさんの新作ホラーゲームやるぞ！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=O7paiuX1l60", publishedDate: "2023-11-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-248",
    title: "スイカゲーム 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "スイカゲーム",
    genre: "puzzle",
    format: "multi",
    videos: [
      { title: "【 スイカゲーム 】初見で3000スコア出しちゃいます！！！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=hKonM8-RooI", publishedDate: "2023-10-11" },
      { title: "【 スイカゲーム 】勝つのはどっち！？#ベークロ 並走スコア対決！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=o3U_d7d2ek8", publishedDate: "2023-10-31" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-249",
    title: "Starfield 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Starfield",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【 STARFIELD 】宇宙の惑星を探索して収集！建設！戦闘！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=C9vIEukw48I", publishedDate: "2023-10-12" },
      { title: "【 STARFIELD 】宇宙の謎を解くカギは……え、沙花叉ですか！？【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=C5U6avOl6HU", publishedDate: "2023-10-14" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-250",
    title: "ONLY UP! 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "ONLY UP!",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【Only Up!】初見プレイ!! 休止中にみんな空登ってた【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=1J76tLhX6RI", publishedDate: "2023-07-10" },
      { title: "【Only Up!】3時間登ったら変わらぬ景色がそこにありました【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=uEc-TOGCtf4", publishedDate: "2023-07-21" },
      { title: "【Only Up!】登らせてえええええええええええええええええ【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Ko50Y_S0zBw", publishedDate: "2023-08-04" },
      { title: "【Only Up!】例のアレで無事落下したシャチが０から登るぞおおおおおおおお【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=caUy9pftWmM", publishedDate: "2023-08-15" },
      { title: "【Only Up!】ついに最終回！？ドラゴンの唐揚げつくる♡【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=llAYNr1V9Hs", publishedDate: "2023-09-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-251",
    title: "【 パラソーシャル 】新人Vtuberの沙花叉クロヱですっ！ホラーゲームをやっていくよ！",
    streamer: "沙花叉クロヱ",
    game: "パラソーシャル",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 パラソーシャル 】新人Vtuberの沙花叉クロヱですっ！ホラーゲームをやっていくよ！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=erVcXSSdX3s", publishedDate: "2023-09-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-252",
    title: "【 漢字でGO 】余裕でしょｗネプ〇ーグ風の漢字クイズに挑戦だ～～！",
    streamer: "沙花叉クロヱ",
    game: "漢字でGO!",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 漢字でGO 】余裕でしょｗネプ〇ーグ風の漢字クイズに挑戦だ～～！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Z4WhsjyePKE", publishedDate: "2023-09-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-253",
    title: "【完全初見プレイ】人生初カービィは君に決めた！星のカービィスーパーデラックスでホロサマビンゴ開ける！",
    streamer: "沙花叉クロヱ",
    game: "星のカービィ スーパーデラックス",
    genre: "action",
    format: "single",
    videos: [
      { title: "【完全初見プレイ】人生初カービィは君に決めた！星のカービィスーパーデラックスでホロサマビンゴ開ける！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Txy7juIjctc", publishedDate: "2023-08-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-254",
    title: "【つぐのひ】マリン先輩何があったんですか！！！美魔女の真実マリンの秘宝船",
    streamer: "沙花叉クロヱ",
    game: "つぐのひ",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【つぐのひ】マリン先輩何があったんですか！！！美魔女の真実マリンの秘宝船【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=D5kYN0ucG0k", publishedDate: "2023-08-16" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-255",
    title: "【グルーヴコースター ワイワイパーティー!!!!】沙花叉が音ゲーに登場だああああああ！！！",
    streamer: "沙花叉クロヱ",
    game: "グルーヴコースター ワイワイパーティー",
    genre: "other",
    format: "single",
    videos: [
      { title: "【グルーヴコースター ワイワイパーティー!!!!】沙花叉が音ゲーに登場だああああああ！！！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Yi5lCzcEhWs", publishedDate: "2023-08-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-256",
    title: "【#カプとれ】大量ＧＥＴ！？クレーンゲームの腕前、ついに見せちゃうか～～～～！",
    streamer: "沙花叉クロヱ",
    game: "カプとれ",
    genre: "other",
    format: "single",
    videos: [
      { title: "【#カプとれ】大量ＧＥＴ！？クレーンゲームの腕前、ついに見せちゃうか～～～～！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=E32TImrvRUo", publishedDate: "2023-05-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-257",
    title: "【#こよクロ】まさかの1年ぶりに再結成！WE WERE HERE TOGETHER",
    streamer: "沙花叉クロヱ",
    game: "We Were Here",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【#こよクロ】まさかの1年ぶりに再結成！WE WERE HERE TOGETHER【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=gpJGXG5fvQI", publishedDate: "2023-04-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-258",
    title: "【MINDHACK】悪人の脳内をお花畑に洗脳しちゃうぞ！ぽえぽえ～",
    streamer: "沙花叉クロヱ",
    game: "MINDHACK",
    genre: "other",
    format: "single",
    videos: [
      { title: "【MINDHACK】悪人の脳内をお花畑に洗脳しちゃうぞ！ぽえぽえ～【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=U2qETvtqPgk", publishedDate: "2023-04-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-259",
    title: "【Q REMASTERED】激ムズ物理演算パズル！シャチはかしこい…！！！はず………",
    streamer: "沙花叉クロヱ",
    game: "Q REMASTERED",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【Q REMASTERED】激ムズ物理演算パズル！シャチはかしこい…！！！はず………【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=rav7Gr38iRs", publishedDate: "2023-04-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-260",
    title: "【アソビ大全】相性最悪な地獄のコラボが始まるようです…#ポルカオルカ",
    streamer: "沙花叉クロヱ",
    game: "世界のアソビ大全51",
    genre: "other",
    format: "single",
    videos: [
      { title: "【アソビ大全】相性最悪な地獄のコラボが始まるようです…#ポルカオルカ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=zV9zrrYBiOM", publishedDate: "2023-03-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-261",
    title: "バイオハザード ヴィレッジ 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "バイオハザード ヴィレッジ",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【#1】今時レアな完全初見プレイで神ストーリーと話題のバイオハザード ヴィレッジ！Resident Evil Village【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=C1D4AhmdRZM", publishedDate: "2023-02-04" },
      { title: "【#2】ドミトレスク討伐後、今時レアな完全初見プレイで神ストーリーと話題のバイオハザード ヴィレッジ！Resident Evil Village【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=5OEcEz4FsPw", publishedDate: "2023-02-11" },
      { title: "【#3】ついにハイゼンベルク戦へ！今時レアな完全初見プレイで神ストーリーと話題のバイオハザード ヴィレッジ！Resident Evil Village【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=rBPb6qTjRYM", publishedDate: "2023-02-26" },
      { title: "【#4】ラスボス、ミランダ戦へ…今時レアな完全初見プレイで神ストーリーと話題のバイオハザード ヴィレッジ！Resident Evil Village【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=sWH5SmUwBzQ", publishedDate: "2023-03-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-262",
    title: "【Melatonin】チルいリズムゲーで遊んでみる！",
    streamer: "沙花叉クロヱ",
    game: "Melatonin",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Melatonin】チルいリズムゲーで遊んでみる！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=D0hIluk1yl8", publishedDate: "2023-03-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-263",
    title: "帰ってきた魔界村 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "帰ってきた魔界村",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【重大告知あり】遂に帰ってきた魔界村に挑戦…！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=9Qw2L4WIbBM", publishedDate: "2022-12-03" },
      { title: "【鬼畜ゲー】絶対クリアする！帰ってきた魔界村に挑戦…！初見プレイ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=STsbgmWNAzg", publishedDate: "2022-12-07" },
      { title: "【2面クリア耐久】絶対にイライラしない帰ってきた魔界村！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=3BIVJ_qoOZA", publishedDate: "2022-12-31" },
      { title: "【3面クリア耐久】絶対に叫んではいけない、おしとやかに帰ってきた魔界村！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=TTeopa_tO90", publishedDate: "2023-01-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-264",
    title: "GeoGuessr 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "GeoGuessr",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【GeoGuessr】地図は読めず都道府県は言えず現在地すら指をさせないシャチ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=6FSfScdgc6g", publishedDate: "2023-01-13" },
      { title: "【GeoGuessr】観光地縛りなら地図読めなくてもいけます！(？)【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=XYFZnTzTyH4", publishedDate: "2023-01-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-265",
    title: "マリオカート8 デラックス 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "マリオカート8 デラックス",
    genre: "racing",
    format: "multi",
    videos: [
      { title: "【スナイプ歓迎】8位以下で即終了！来る大会へ向けて特訓マリオカート！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=pQI3T9BPLmQ", publishedDate: "2022-11-14" },
      { title: "【マリカ8DX】9位以下即終了で大会練習だぁああああああああ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=JpcS7BeHe2Y", publishedDate: "2022-12-28" },
      { title: "【#ホロお正月CUP2023】Aチーム本番ジャイロオフ、ガチでおしとやかに挑みます！！！マリカ8DX【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=WklOPZAcU3A", publishedDate: "2023-01-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-266",
    title: "バイオハザード7 レジデント イービル 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "バイオハザード7 レジデント イービル",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【バイオ7】超絶びびりのBIOHAZARD 7初見プレイ！RESIDENT EVIL#1【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=3lV_4bJm0Og", publishedDate: "2022-12-11" },
      { title: "【バイオ7】超絶びびりのBIOHAZARD 7初見プレイ！土日クリア耐久！RESIDENT EVIL#2【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=FCOGONWkVZ8", publishedDate: "2022-12-17" },
      { title: "【バイオ7】DLCのNot a hero初見プレイ！RESIDENT EVIL#3【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=FOVg9gzVhSg", publishedDate: "2022-12-18" },
      { title: "【バイオ7】DLCのEND OF ZOE初見プレイ！RESIDENT EVIL#4【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=mdwu80_dxh8", publishedDate: "2022-12-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-267",
    title: "【A Little to the Left】部屋片づけたいのに猫が邪魔してくる！！！！",
    streamer: "沙花叉クロヱ",
    game: "A Little to the Left",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【A Little to the Left】部屋片づけたいのに猫が邪魔してくる！！！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=CehiimRZ9Fk", publishedDate: "2022-12-14" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-22"
  },
  {
    id: "single-268",
    title: "Minecraft 配信まとめ",
    streamer: "紫咲シオン",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【マイクラ】ぽんこつ二人の新生活！", url: "https://www.youtube.com/watch?v=USmBGqUDOfY", publishedDate: "2018-11-14" },
      { title: "【マイクラ】お昼のまったりMinecraft！！Part２", url: "https://www.youtube.com/watch?v=MPRpZrPReYk", publishedDate: "2018-12-14" },
      { title: "【マイクラ】ホロライブクラフト開会式！紫咲シオン視点【ホロライブサーバー】", url: "https://www.youtube.com/watch?v=7G1hSXQ6UkU", publishedDate: "2018-12-15" },
      { title: "【マイクラ】洞窟から宝を探せ！！！！", url: "https://www.youtube.com/watch?v=zwGisN4dT0M", publishedDate: "2018-12-15" },
      { title: "【マイクラ】お昼のまったりMinecraft！！", url: "https://www.youtube.com/watch?v=cGWHep9v94Q", publishedDate: "2018-12-17" },
      { title: "【マイクラ】ホロサバにいたずらする…！？", url: "https://www.youtube.com/watch?v=4adUk5vt1L8", publishedDate: "2018-12-17" },
      { title: "【マイクラ】お昼のまったりMinecraft！！", url: "https://www.youtube.com/watch?v=obydHQxxcx4", publishedDate: "2018-12-18" },
      { title: "【マイクラ】お昼のまったりMinecraft！！", url: "https://www.youtube.com/watch?v=ouWTNgzOMT8", publishedDate: "2018-12-19" },
      { title: "【マイクラ】午後のまったりMinecraft！！", url: "https://www.youtube.com/watch?v=RsGSiLgM9ec", publishedDate: "2018-12-22" },
      { title: "【マイクラ】午後のまったりMinecraft！！クリスマス！！", url: "https://www.youtube.com/watch?v=w8DjCBqA-Q4", publishedDate: "2018-12-23" },
      { title: "【マイクラ】午後のまったりMinecraft！！お正月！！", url: "https://www.youtube.com/watch?v=I8olmj8Q1lo", publishedDate: "2018-12-30" },
      { title: "【マイクラ】午後のまったりMinecraft！！", url: "https://www.youtube.com/watch?v=1-dFua3_7Kw", publishedDate: "2018-12-31" },
      { title: "【マイクラ】久しぶりのMinecraft！！いろいろ変わった？！", url: "https://www.youtube.com/watch?v=RvfNsXt466M", publishedDate: "2019-01-11" },
      { title: "【マインクラフト】二人で初めての共同生活♡【#塩パン】", url: "https://www.youtube.com/watch?v=DKJiYe1NK_8", publishedDate: "2019-04-16" },
      { title: "【Minecraft】いろいろ変わったらしいマイクラを遊ぶ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=dXfEhEoZAuM", publishedDate: "2019-05-21" },
      { title: "【Minecraft】盗んだ物資で生活してく。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=DtSZCUZi3Ns", publishedDate: "2019-05-24" },
      { title: "【Minecraft】宝石ほしい！まったり地下探索【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=7DVH-K-0lvA", publishedDate: "2019-06-01" },
      { title: "【Minecraft】エンチャントしたい！宝石ほしい！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=aZIz9xgVn5s", publishedDate: "2019-06-04" },
      { title: "【Minecraft】ダイヤ見つける！！最強PCでマイクラやるぞ～【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=cWE6VVgqiAs", publishedDate: "2019-06-08" },
      { title: "【Minecraft】まったり地下探索！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=LfXRi2dZ-mA", publishedDate: "2019-06-16" },
      { title: "【Minecraft】自由な3人で共同生活！？マイクラ！【ホロライブ/紫咲シオン/猫又おかゆ/戌神ころね】", url: "https://www.youtube.com/watch?v=vkXu6pmIGig", publishedDate: "2019-06-23" },
      { title: "【Minecraft】寝起きのマイクラ！ここをキャンプ地とする！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=pJEpfwm5F4M", publishedDate: "2019-08-15" },
      { title: "【Minecraft】ゆるーいマイクラ！気づいたら略奪者と戦ってた。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=k7hsPgmbPJI", publishedDate: "2019-08-18" },
      { title: "【Minecraft】ゆるーいマイクラ！今日こそ豪邸を建てるぞ～！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=ETJID1ptHNw", publishedDate: "2019-08-20" },
      { title: "【Minecraft】これぞ青春。まったりマイクラ生活！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=_iy9rSG7exw", publishedDate: "2019-08-24" },
      { title: "【Minecraft】激レア！茶色のパンダ探し！！#ホロ鯖【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=bEdcE5SVT8c", publishedDate: "2019-09-01" },
      { title: "【Minecraft】ダイヤを求めて三千里。マグマプールだぁ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=5jx6U6KMB0c", publishedDate: "2019-09-07" },
      { title: "【Minecraft】新ホロ鯖！！大冒険の始まりだー！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=rRHMdn3b0z0", publishedDate: "2019-10-12" },
      { title: "【Minecraft】新ホロ鯖！！裕福な暮らしを目指して・・・【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=rAPqbIpDFy4", publishedDate: "2019-10-14" },
      { title: "【Minecraft】新ホロ鯖！！新居祝いにダイヤがほしい！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=wL7O-tjVVao", publishedDate: "2019-10-15" },
      { title: "【Minecraft】新ホロ鯖！初エンチャントがしたい！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=pVAL7QIdE74", publishedDate: "2019-10-17" },
      { title: "【Minecraft】地図を持って冒険したい！！ホロ鯖旅行！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=k5-H-OQlxP0", publishedDate: "2019-10-21" },
      { title: "【Minecraft】幸運をみて！！！ダイヤ掘ります！！はろうぃ～ん...。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=IzLFydkjilg", publishedDate: "2019-10-26" },
      { title: "【Minecraft】綺麗すぎて一同涙！！衝撃の観光＆まったり釣り。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=9Oia0bhZqYs", publishedDate: "2019-10-29" },
      { title: "【Minecraft】ネザーへ行きたい！訴えられるってマ...！？【ホロライブ】", url: "https://www.youtube.com/watch?v=HeSoHcsFIvE", publishedDate: "2019-11-04" },
      { title: "【Minecraft】綺麗な海が見たい！旅に行く！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=A7-kErzNSB4", publishedDate: "2019-11-22" },
      { title: "【Minecraft】新バージョンで蜂さんに会いに行く！！🐝【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=-hBnf6kMhzo", publishedDate: "2019-12-13" },
      { title: "【Minecraft】地獄の生活も悪くない！こっそり生活。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=FDjRW3pLcoU", publishedDate: "2019-12-15" },
      { title: "【Minecraft】もうすぐクリスマス！！気分はサンタさんで準備する！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=EJehZDVuYvU", publishedDate: "2019-12-20" },
      { title: "【Minecraft】おはようのマイクラ！！クリスマス計画実行！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=JwVHrMby5Y0", publishedDate: "2019-12-21" },
      { title: "【Minecraft】ネザーリベンジ！！今度こそここで生きてく！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=Fd8Pdq535F8", publishedDate: "2019-12-23" },
      { title: "【Minecraft】新春🌸今年の運試し！！お話ししながら掘るぞ～！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=cr0VSEVbdA4", publishedDate: "2020-01-02" },
      { title: "【Minecraft】ポーションを作りたい！！いざ地獄の戦いへ…【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=gFTGvYhu0kc", publishedDate: "2020-01-06" },
      { title: "【Minecraft】伝説のコラボ！！協力して鏡餅を作れるのか...！？【#塩パン/紫咲シオン/戌神ころね】", url: "https://www.youtube.com/watch?v=wqV1LZgD5xo", publishedDate: "2020-01-08" },
      { title: "【Minecraft】資材鯖に行けず大事件が起こりました。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=U6GmImloQ0U", publishedDate: "2020-01-16" },
      { title: "【Minecraft】家爆発したし…秘密基地に住む！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=Ip0n1rVzFEk", publishedDate: "2020-01-17" },
      { title: "【Minecraft】目指せ地下帝国！！贅沢な暮らしを目指して…。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=YbMimadqwXg", publishedDate: "2020-01-19" },
      { title: "【Minecraft】欲しいものはお宝！！お宝求めて出発だ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=W-6ohKTfVVE", publishedDate: "2020-01-21" },
      { title: "【Minecraft】未開拓の地で海底探索！！海賊王になる！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=SWWzFL9K9cw", publishedDate: "2020-01-23" },
      { title: "【Minecraft】いざ、ジャングルへ！！トライデント最強！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=IphUs0dkZuI", publishedDate: "2020-01-26" },
      { title: "【Minecraft】ゼロから始めるハードコアの世界。死んだら即終了！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=Z4jtrc5oYH8", publishedDate: "2020-01-28" },
      { title: "【Minecraft】久しぶりのマイクラ！！！地下探索でダイヤ見つけるぞ～！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=7FIBbQhcMsM", publishedDate: "2020-03-18" },
      { title: "【Minecraft】ホロ鯖！！失われた記憶を取り戻せ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=FtjZ9uyMe0Q", publishedDate: "2020-05-27" },
      { title: "【Minecraft】ホロ鯖！！深夜のまったり地下探検！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=mTK7tbCH7DI", publishedDate: "2020-06-03" },
      { title: "【Minecraft】深夜のおしゃべり地下探検！！掘れ…！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=cOo7hsUDR8A", publishedDate: "2020-07-24" },
      { title: "【マインクラフト】久々深夜のマイクラ作業！！プチ報告も！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=bpu2gHmluCA", publishedDate: "2020-09-19" },
      { title: "【Minecraft】深夜のマイクラ！！お引越し大作戦だぁ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=I7Z3Ti8gZfc", publishedDate: "2020-09-25" },
      { title: "【Minecraft】深夜のホロ鯖！！新居作りする！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=5HIRys4QTT0", publishedDate: "2020-09-27" },
      { title: "【Minecraft】ホロ鯖新居内装作り！！！完成目指して✨【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=-aslVdSaAfU", publishedDate: "2020-09-29" },
      { title: "【Minecraft】深夜のホロ鯖探検！！ん・・・？なにこれ。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=5GUb02JMabg", publishedDate: "2020-10-02" },
      { title: "【Minecraft】深夜のホロ鯖！！まったりマイクラ✨【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=CsLhIyGyVjk", publishedDate: "2020-10-15" },
      { title: "【Minecraft】ホロ鯖マイクラ！！何が起こるかな～！？【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=nnPvwD2aT08", publishedDate: "2020-10-19" },
      { title: "【Minecraft】久しぶりのホロ鯖！！エンドへ行きたい！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=A2io0-_aM7E", publishedDate: "2020-11-17" },
      { title: "【Minecraft】50万人行くまでひたすら掘る…！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=6GCEK54QoDc", publishedDate: "2020-11-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-269",
    title: "【悲報】友達が別売りだったから一人でやるｗｗｗｗ【1-2-Switch】",
    streamer: "紫咲シオン",
    game: "1-2-Switch",
    genre: "other",
    format: "single",
    videos: [
      { title: "【悲報】友達が別売りだったから一人でやるｗｗｗｗ【1-2-Switch】", url: "https://www.youtube.com/watch?v=HzKkFFc_Ldk", publishedDate: "2019-01-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-270",
    title: "Getting Over It 配信まとめ",
    streamer: "紫咲シオン",
    game: "Getting Over It",
    genre: "action",
    format: "multi",
    videos: [
      { title: "鬼畜ゲー？はじめて壺おじさんと遊ぶ！！【getting over it】", url: "https://www.youtube.com/watch?v=3IXn0AqZzOs", publishedDate: "2019-01-19" },
      { title: "鬼畜ゲー？壺おじさんをクリアしたい…【getting over it】", url: "https://www.youtube.com/watch?v=3s1GBZds7ZU", publishedDate: "2019-01-21" },
      { title: "【壺男】みてぇ！！じょーずでしょ？？いらいらしない！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=oUDVqAF4opk", publishedDate: "2020-04-20" },
      { title: "【壺男】暴言言ったら即終了！？清楚にクリア目指す！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=pgZI9o9Ig5U", publishedDate: "2020-04-28" },
      { title: "【壺男】まだ見ぬ世界へ・・！！眠くなるまで壺おじさん！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=mhpnXoZnSEc", publishedDate: "2020-07-07" },
      { title: "【壺男】壺おじクリア耐久！！今日は勝つ・・・【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=-C_mc22cz-o", publishedDate: "2020-07-25" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-271",
    title: "Tetris 99 配信まとめ",
    streamer: "紫咲シオン",
    game: "Tetris 99",
    genre: "puzzle",
    format: "multi",
    videos: [
      { title: "【TETRIS99】テトリスとかいう神ゲー。バトロワ！？", url: "https://www.youtube.com/watch?v=x_HQ6XlAPtA", publishedDate: "2019-02-19" },
      { title: "【TETRIS99】神ゲーテトリスで遊ぶ。バトロワ！？", url: "https://www.youtube.com/watch?v=h_qNHxzMGRE", publishedDate: "2019-03-01" },
      { title: "【テトリス９９】１位を目指して！！ボコボコにする！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=P6PL8zW2tR4", publishedDate: "2019-12-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-272",
    title: "スプラトゥーン2 配信まとめ",
    streamer: "紫咲シオン",
    game: "スプラトゥーン2",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【スプラトゥーン2】二人でまったりスプラする！！【#塩がゆ】", url: "https://www.youtube.com/watch?v=CHzP69GMs0s", publishedDate: "2019-04-07" },
      { title: "【スプラトゥーン2】みんなでスプラトゥーンする！！", url: "https://www.youtube.com/watch?v=lSVETzAVQSI", publishedDate: "2019-04-10" },
      { title: "【スプラ２】強くなりたいから練習する！！あやめちゃんと！", url: "https://www.youtube.com/watch?v=99TGtZ5vl30", publishedDate: "2019-04-28" },
      { title: "【スプラトゥーン2】お昼からスプラ練習！！いろいろする！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=1mJ_1cReP6w", publishedDate: "2019-05-20" },
      { title: "【スプラトゥーン2】ファイナルフェス！我、混沌なり。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=AqLUvuRFjHU", publishedDate: "2019-07-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-273",
    title: "【おえかきの森】３人は絵を描けるのか…！？【#ねむい組】",
    streamer: "紫咲シオン",
    game: "おえかきの森",
    genre: "other",
    format: "single",
    videos: [
      { title: "【おえかきの森】３人は絵を描けるのか…！？【#ねむい組】", url: "https://www.youtube.com/watch?v=xriXDKKiQHs", publishedDate: "2019-04-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-274",
    title: "Apex Legends 配信まとめ",
    streamer: "紫咲シオン",
    game: "Apex Legends",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【APEX】犬と魔女のチャンピオン物語。【#塩パン】", url: "https://www.youtube.com/watch?v=fgC5cUZStEc", publishedDate: "2019-04-26" },
      { title: "【APEX】二人なら余裕だよね！！ドン勝したい！！【ホロライブ/紫咲シオン/湊あくあ】", url: "https://www.youtube.com/watch?v=QvtGz052dC0", publishedDate: "2020-04-10" },
      { title: "【APEX】ランクアップ修行の旅！！クナイ見てえええ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=UtAT7oCuvyY", publishedDate: "2020-04-29" },
      { title: "【APEX】紫龍組のラブラブ戦場デート💓いくぞおおおお！！！【ホロライブ/紫咲シオン/桐生ココ】", url: "https://www.youtube.com/watch?v=kPBS_WjgZsI", publishedDate: "2020-05-01" },
      { title: "【APEX】目指せランクアップ！！大切なのは優しい気持ち…。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=W8rvli4EM-k", publishedDate: "2020-05-04" },
      { title: "【APEX】塩がゆ仲良しAPEX！！チャンピオンになりたい！！【ホロライブ/紫咲シオン/猫又おかゆ】", url: "https://www.youtube.com/watch?v=FWW3kMrO6xA", publishedDate: "2020-05-07" },
      { title: "【APEX】いざ戦場へ！！今日は勝てる気がする！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=mBEJskRG0HU", publishedDate: "2020-05-11" },
      { title: "【APEX】新シーズン突入！！まったりお昼のあぺ活！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=GVP0Gdl5TIQ", publishedDate: "2020-05-14" },
      { title: "【APEX】あくしお💓二人でチャンピオンになるんだ・・！！【紫咲シオン/湊あくあ】", url: "https://www.youtube.com/watch?v=uduvRJEZ2Fg", publishedDate: "2020-05-17" },
      { title: "【APEX】あくしお💓二人でチャンピオンになるんだ・・！！【紫咲シオン/湊あくあ】", url: "https://www.youtube.com/watch?v=AeBNEdEpD_E", publishedDate: "2020-05-17" },
      { title: "【APEX】100連ガチャ回す！！スパレジェがほしい！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=1gz3Wf9yNa0", publishedDate: "2020-05-20" },
      { title: "【APEX】ねむい組でチャンピオン目指す！！！ぶんぶん！！【紫咲シオン/戌神ころね/猫又おかゆ】", url: "https://www.youtube.com/watch?v=GmCtI235oL0", publishedDate: "2020-06-01" },
      { title: "【APEX】今シーズン初のAPEX！！楽しむぞぞぞ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=eFvXO-5Ggzk", publishedDate: "2020-09-07" },
      { title: "【APEX】久しぶりのAPEX練習！！勝ちたーい！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=8A0AGgj7XQ8", publishedDate: "2020-10-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-275",
    title: "【ラクガキ王国】画伯が王国作る！！",
    streamer: "紫咲シオン",
    game: "ラクガキ王国",
    genre: "other",
    format: "single",
    videos: [
      { title: "【ラクガキ王国】画伯が王国作る！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=X5GiAjAJm3I", publishedDate: "2019-05-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-276",
    title: "UNDERTALE 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "UNDERTALE",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【UNDERTALE】シャチのアンダーテール【沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=GMQMhfKsdjw", publishedDate: "2021-12-05" },
      { title: "【UNDERTALE】#2 シャチのアンダーテール～こうどうを覚えた～【沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=afhseq0JsJ8", publishedDate: "2021-12-12" },
      { title: "【UNDERTALE】#3 パピルスに振られたシャチのアンダーテール【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=WdaNY0MXeFI", publishedDate: "2021-12-15" },
      { title: "【UNDERTALE】Nルート最終回！シャチのアンダーテール 【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=9hgL70ttqpw", publishedDate: "2021-12-21" },
      { title: "【UNDERTALE】遂にきたよPルート！土日でクリア耐久！アンダーテール【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=arA8dig-S9o", publishedDate: "2022-10-23" },
      { title: "【UNDERTALE】もう誰も傷つけない…Pルートクリア耐久！シャチのアンダーテール【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=ncRo2O2lDOE", publishedDate: "2022-10-24" },
      { title: "【 UNDERTALE 】ついにアンテのGルートへ…初見プレイ【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=3QwPL1EZ2Uc", publishedDate: "2023-09-24" },
      { title: "【 UNDERTALE 】アンテGルート、アンダイン戦を越えて…初見プレイ【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=2rZ0bfLPptc", publishedDate: "2023-09-30" },
      { title: "【 UNDERTALE 】サンズ戦から始まるアンテGルート…初見プレイ【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Ij80vZMf4FE", publishedDate: "2023-10-28" },
      { title: "【 UNDERTALE 】復帰配信！サンズ戦リベンジ Gルート初見プレイ！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=nThxsXXoXcs", publishedDate: "2024-01-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-277",
    title: "ポケットモンスター ブリリアントダイヤモンド・シャイニングパール 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "ポケットモンスター ブリリアントダイヤモンド・シャイニングパール",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【ポケモンBD】初見2人でダイパリメイク並走！初心者トレーナー！【沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=KPd2eJDDoWo", publishedDate: "2021-12-10" },
      { title: "【ポケモンBD】初心者トレーナーがダイパリメイク初見プレイ！#2【沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=lLePwU1Egck", publishedDate: "2021-12-13" },
      { title: "【ポケモンBD】初心者トレーナーがダイパリメイク初見プレイ！#3【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=iWIdXnna5Cc", publishedDate: "2021-12-18" },
      { title: "【ポケモンBD】初見プレイ！運PT作りつつバッジ3個目めざす！#4【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=0CP2tV62Ook", publishedDate: "2021-12-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-278",
    title: "マリオカート8 デラックス 配信まとめ(2021年12月〜2022年3月)",
    streamer: "沙花叉クロヱ",
    game: "マリオカート8 デラックス",
    genre: "racing",
    format: "multi",
    videos: [
      { title: "【マリカ8DX】参加型で飼育員さんたちをぼこぼこにする！【沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=rFeulkDGvao", publishedDate: "2021-12-27" },
      { title: "【マリカ8DX】holoX最強は誰かを決める！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=hX8RoG3XpFg", publishedDate: "2021-12-28" },
      { title: "【マリカ8DX】本気、見せちゃおっかなｗ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=HLJGuyQNCRc", publishedDate: "2021-12-30" },
      { title: "【マリカ8DX】参加型でholoXの集大成、見せつける【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=7prXmg5J7o0", publishedDate: "2022-01-06" },
      { title: "【参加型】8位以下即終了！全力マリオカート、よ～しかかってこい！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=U6gM4xKWLdM", publishedDate: "2022-03-15" },
      { title: "【参加型】泣きの一回！8位以下即終了！全力マリオカート、リベンジ！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=TQZe6RNydh0", publishedDate: "2022-03-15" },
      { title: "【参加型】ガチで最後！1位以下即終了！全力マリオカート、本気で行きます。【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=46sDhuU8bgE", publishedDate: "2022-03-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-279",
    title: "Among Us 配信まとめ(2021年12月〜2022年2月)",
    streamer: "沙花叉クロヱ",
    game: "Among Us",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【AmongUs】全員お掃除☆アモングアス！ホロ宇宙人狼【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=nsC7yksOg5Q", publishedDate: "2021-12-29" },
      { title: "【AmongUs】日本酒片手にほろ酔いアモングアス！よっぱっぱ～～【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=5DJo5Wz700U", publishedDate: "2022-02-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-280",
    title: "【GettingOverIt】己の限界を越えていけ　新春壺おじ！",
    streamer: "沙花叉クロヱ",
    game: "Getting Over It",
    genre: "action",
    format: "single",
    videos: [
      { title: "【GettingOverIt】己の限界を越えていけ　新春壺おじ！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=cPOExVGRN28", publishedDate: "2022-01-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-281",
    title: "Minecraft 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【Minecraft】#マイクラholoX初観光　ドキドキ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=Bmzhm0qDMag", publishedDate: "2022-01-06" },
      { title: "【Minecraft】EN鯖の初観光！英語で会話できるかな！？Hakos senpai and Mumei senpai yorosiku desu【沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=4gAKkEhvwJ0", publishedDate: "2022-02-13" },
      { title: "【Minecraft】初のソロマイクラ！スロット台を作る場所探す～！【沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=VGP_fBBM7aw", publishedDate: "2022-02-14" },
      { title: "【Minecraft】スロットマイハウス建築する！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=NCtlZb_PqC4", publishedDate: "2022-03-06" },
      { title: "【Minecraft】エリトラがほしい初心者のマイクラ　エンドラ討伐準備編！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=FWLajfGg9Kk", publishedDate: "2023-01-21" },
      { title: "【Minecraft】ついにマイクラでholoXのアジト作るってマジ！？【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=ehwokVVIzLc", publishedDate: "2023-01-22" },
      { title: "【Minecraft】かなた師匠！エリトラへの道教えてください！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=u0hNoR1NE-o", publishedDate: "2023-01-26" },
      { title: "【Minecraft】建築初心者が夢のマイホームつくります！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=W4GghvOGHJc", publishedDate: "2023-02-01" },
      { title: "【Minecraft】かなた師匠に卒業させられます♡※初エリトラ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=6xDIeJW7ZNI", publishedDate: "2023-02-03" },
      { title: "【Minecraft】建築初心者が夢のマイホーム完成させます！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=6YKUYnQkdVc", publishedDate: "2023-02-07" },
      { title: "【Minecraft】かなクロ全ロスを超えてエリトラリベンジ！！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=lsU86Si3aoI", publishedDate: "2023-02-19" },
      { title: "【Minecraft】初心者が自動サトウキビ畑つくってみる！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=yF_Q3kPWux0", publishedDate: "2023-02-21" },
      { title: "【Minecraft】シャチの恩返しと家の地下にたま飼う！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=rqqWWD594Nk", publishedDate: "2023-03-02" },
      { title: "【Minecraft】地下にたまを飼う為テラコッタ作りと整地！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=myEhH5Zo8tE", publishedDate: "2023-03-07" },
      { title: "【Minecraft】メサ探したりテラコッタで少しだけたま作る！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=HyKgUZxWYko", publishedDate: "2023-03-08" },
      { title: "【Minecraft】建築初心者が地下に化け物飼う！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=WSfEOsH8ASY", publishedDate: "2023-03-10" },
      { title: "【Minecraft】holoXアジト建築進めちゃお～～～～ｗｗｗｗ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=XGYuNyhpUFg", publishedDate: "2023-03-13" },
      { title: "【Minecraft】かなクロ海底神殿コラボの準備！フグ釣ります！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=UlE_nCM78D0", publishedDate: "2023-04-04" },
      { title: "【Minecraft】かなクロ海底神殿攻略！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=hEv2FJ4AyEE", publishedDate: "2023-04-06" },
      { title: "【Minecraft】ついにかな建でマップアート作るぞ！！！in マイクラ【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=1SmXJ5XA2kk", publishedDate: "2023-08-07" },
      { title: "【Minecraft】かな建で夏祭り準備！アレを作るらしい…in マイクラ！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=A1EbdQpqIr0", publishedDate: "2023-08-22" },
      { title: "【Minecraft】かな建でぺこら様接待ツアーの準備！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=rw6ITXTc5N4", publishedDate: "2023-09-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-282",
    title: "Raft 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Raft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【Raft】鮫のいる海上でサバイバル！#海犬フレンズ【沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Th1Xki6PbZY", publishedDate: "2022-01-31" },
      { title: "【Raft】謎の超でかい大陸に遂に上陸！サバイバル生活！#海犬フレンズ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=IkCEny7JVhI", publishedDate: "2022-03-25" },
      { title: "【Raft】イカダが超発展しているらしい！！？#海犬フレンズ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=IOZVEw9Svbk", publishedDate: "2022-04-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-283",
    title: "GREEN HELL 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "GREEN HELL",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【GREENHELL】アマゾンの奥地でサバイバル生活！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=RoUW43iMLgQ", publishedDate: "2022-02-05" },
      { title: "【GREENHELL】アマゾンの奥地で究極のサバイバル！#2【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=8MSVgT3_KVo", publishedDate: "2022-02-06" },
      { title: "【GREENHELL】-最終回-物語をTRUEENDへ、ミアを救え【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=kdixAMrEwhs", publishedDate: "2022-02-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-284",
    title: "Jump King 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Jump King",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【JumpKing】遂に初めてのジャンプキング！クリア目指すけど余裕っしょｗｗｗｗｗ【沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=g4epc4Q0_bE", publishedDate: "2022-02-13" },
      { title: "【JumpKing】クリア目指してひたすらジャンプ！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=gpxulJpbSpg", publishedDate: "2022-02-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-23"
  },
  {
    id: "single-285",
    title: "ARK: Survival Evolved 配信まとめ",
    streamer: "紫咲シオン",
    game: "ARK: Survival Evolved",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【ARK】初めての恐竜の世界！！ホロ鯖に参上！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=KfZhXF_6HiY", publishedDate: "2020-01-29" },
      { title: "【ARK】これがサバイバルの世界！！お家作って生き残りたい。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=Y_j2C4YuzkI", publishedDate: "2020-01-30" },
      { title: "【ARK】空を飛んで大冒険！！仲間を増やして生きる！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=37ryjzY9PE0", publishedDate: "2020-01-31" },
      { title: "【ARK】肉食恐竜捕獲目指して協力💓初コラボ！！【ホロライブ/紫咲シオン/桐生ココ】", url: "https://www.youtube.com/watch?v=PDvxKio33vA", publishedDate: "2020-02-03" },
      { title: "【ARK】健康的に生きるには、農業だ！！※そしてペット探し【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=4FKPnxFn_T0", publishedDate: "2020-02-05" },
      { title: "【ARK】1時間以内にアルゲン捕獲できるのか....！？【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=AvP0HKf3GkI", publishedDate: "2020-02-07" },
      { title: "【ARK】ワイバーンの卵を盗みたい！！泥棒します！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=YA_BXtzBeJk", publishedDate: "2020-02-09" },
      { title: "【ARK】盗んだワイバーンの卵を孵化！！そしてママになる。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=kRX9O98XA8I", publishedDate: "2020-02-11" },
      { title: "【ARK】バレンタインイベント！？ペットほしい！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=qagcNPM1uLo", publishedDate: "2020-02-13" },
      { title: "【ARK】空を飛んでまだ見ぬ世界へ！！とまらないバレンタイン💘【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=fGcbm4NQX3k", publishedDate: "2020-02-15" },
      { title: "【ARK】意のままに、ただやるんだ。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=AHOcQ5LzFOI", publishedDate: "2020-02-18" },
      { title: "【ARK】トラウマの雪山へ！！！いざ参る！！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=WaJGz0QJXdI", publishedDate: "2020-02-20" },
      { title: "【#紫龍組】これが新しいARK！！新世界アベレーションで生き抜く…！！【ホロライブ/紫咲シオン/桐生ココ】", url: "https://www.youtube.com/watch?v=LsvoHAs3XSA", publishedDate: "2020-03-24" },
      { title: "【 #ホロARK探検隊 】ARKの世界にあくしお参戦！！大冒険💓【ホロライブ/紫咲シオン/湊あくあ】", url: "https://www.youtube.com/watch?v=Ws7_UWFc8Ps", publishedDate: "2020-07-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-286",
    title: "あつまれ どうぶつの森 配信まとめ",
    streamer: "紫咲シオン",
    game: "あつまれ どうぶつの森",
    genre: "sim",
    format: "multi",
    videos: [
      { title: "【あつまれどうぶつの森】無人島生活スタート！？全力で楽しむぞおおお！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=PCHRyqhMA1c", publishedDate: "2020-03-20" },
      { title: "【あつまれどうぶつの森】無人島生活2日目！！いろいろできるし冒険する！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=HUb0DjnItis", publishedDate: "2020-03-21" },
      { title: "【あつまれどうぶつの森】のんびり島めぐり！！発展した島を見て👀【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=Xkij4PL68bg", publishedDate: "2020-03-22" },
      { title: "【あつまれどうぶつの森】進化しすぎた島！！たくさんお金ほしい！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=d75033fOLKI", publishedDate: "2020-03-25" },
      { title: "【あつまれどうぶつの森】みんな集合な！！５人で遊ぶよおおお！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=R6W2R9pcUqo", publishedDate: "2020-03-27" },
      { title: "【あつまれどうぶつの森】視聴者の島に凸撃！！何しちゃおうかな～！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=zOhRadU27Z4", publishedDate: "2020-03-29" },
      { title: "【あつまれどうぶつの森】視聴者の島に凸撃！！自慢の島募集！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=U9utuYNLjxg", publishedDate: "2020-04-02" },
      { title: "【あつまれどうぶつの森】みてみてイースター！！島を工事で可愛くする！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=fbMnI29059Y", publishedDate: "2020-04-04" },
      { title: "【あつまれどうぶつの森】おしゃれな島を目指して！！島を工事する！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=uan1WtkGOKg", publishedDate: "2020-04-05" },
      { title: "【あつ森】視聴者の島に行く！！可愛いもの強奪作戦！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=2oN7l9pFoe0", publishedDate: "2020-04-09" },
      { title: "【あつ森】住民ガチャできずブサイクに敗北しました。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=OvuBdYIFpvM", publishedDate: "2020-04-14" },
      { title: "【あつ森】美女がほしい！！リベンジ住民ガチャ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=ZUUCuP6_9aY", publishedDate: "2020-04-16" },
      { title: "【あつ森】離島住民ガチャ！！たくさんガチャしたいなぁ！？【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=UuREbjAFRYU", publishedDate: "2020-04-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-287",
    title: "スーパーマリオメーカー2 配信まとめ",
    streamer: "紫咲シオン",
    game: "スーパーマリオメーカー2",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【マリオメーカー2】初めてのマリオメーカーで遊ぶ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=K2HzS88b3h0", publishedDate: "2019-06-28" },
      { title: "【マリオメーカー2】レート戦があるってマジ！？やるしかない！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=j3ABkYdb838", publishedDate: "2019-07-02" },
      { title: "【マリオメーカー2】進捗どうですか？鬼畜コースできました！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=diMGmWgWV-o", publishedDate: "2019-07-03" },
      { title: "【マリオメーカー2】レート戦でランクアップ目指して勝負！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=RWOKYNRdfno", publishedDate: "2019-07-05" },
      { title: "【マリオメーカー2】レートBに行きたい！！トラウマメーカー。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=UkYluFsHAI4", publishedDate: "2019-07-11" },
      { title: "【マリオメーカー2】許してください...！！鬼畜なキノコの言うことを聞く。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=zPUBxI70eJI", publishedDate: "2019-07-19" },
      { title: "【マリオメーカー2】難しいの？余裕～！！みんなのおすすめコースをやる！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=Ixy6uGPEFC4", publishedDate: "2019-07-22" },
      { title: "【マリオメーカー2】なんでもかかってこい～？みんなのおすすめコース遊ぶ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=6ShksPR2E5I", publishedDate: "2019-07-25" },
      { title: "【マリオメーカー2】どんなコースもクリアする！みんなのおすすめコースで遊ぶ！#3【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=esc-KM_Femw", publishedDate: "2019-08-08" },
      { title: "【マリオメーカー2】Vtuberの作ったコース？上等だぁ！クリアする！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=3VGAXfsNHZA", publishedDate: "2019-08-13" },
      { title: "【マリオメーカー2】世界を倒しにきた！！クリアするぞぉ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=EpeibchzFss", publishedDate: "2019-08-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-288",
    title: "マリオカート8 デラックス 配信まとめ",
    streamer: "紫咲シオン",
    game: "マリオカート8 デラックス",
    genre: "racing",
    format: "multi",
    videos: [
      { title: "【マリオカート８DX】運転初心者の７位以下即終了！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=uUpMYuyTOuA", publishedDate: "2019-05-23" },
      { title: "【マリオカート８DX】運転初心者悲しみの練習【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=gDGmVpLw808", publishedDate: "2019-05-23" },
      { title: "【マリオカート８DX】１０位以下で即終了！！これならいけるはず…。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=boLCZp6Zq7E", publishedDate: "2019-05-31" },
      { title: "【マリオカート8デラックス】１位とる！勝利の味が知りたいなぁｗｗｗ【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=lr7SC-H5ioc", publishedDate: "2019-10-20" },
      { title: "【マリオカート８DX】そろそろ本気で１位がとりたい！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=YIoFbsoSJxM", publishedDate: "2019-10-28" },
      { title: "【マリオカート８DX】野生の兎と負けられない戦い...！！【ホロライブ】", url: "https://www.youtube.com/watch?v=r4gQLGG_PQY", publishedDate: "2019-11-01" },
      { title: "【マリオカート8DX】7位以下で即終了！？まあ1時間余裕っしょwww【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=GBewqO88DY8", publishedDate: "2020-01-12" },
      { title: "【マリオカート8DX】7位で即終了雑談！！負けました。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=RCYCpQAOUAM", publishedDate: "2020-01-18" },
      { title: "【マリオカート8DX】7位以下で〇〇になる！！負けられない視聴者参加型！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=tqrgGmGRYE4", publishedDate: "2020-03-31" },
      { title: "【マリオカート8DX】負けられない！！久しぶりでも1時間なんて余裕！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=24jI9oLhsc4", publishedDate: "2020-05-10" },
      { title: "【マリオカート8DX】7位以下で即終了するマリオカート・・・【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=zKTwcNjXT3U", publishedDate: "2020-09-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-289",
    title: "ポケットモンスター ソード・シールド 配信まとめ",
    streamer: "紫咲シオン",
    game: "ポケットモンスター ソード・シールド",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【ポケモンシールド】新しい冒険の始まり。いくぞ！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=D3x6qnLiZUw", publishedDate: "2019-11-16" },
      { title: "【ポケモンシールド】ポケモンマスターになる！殿堂入り耐久！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=KpUpx-bMZcs", publishedDate: "2019-11-17" },
      { title: "【ポケモンシールド】負けられない戦い。湊あくあが勝負をしかけてきた！【紫咲シオン/湊あくあ】", url: "https://www.youtube.com/watch?v=rlkzDlVCC8I", publishedDate: "2019-11-24" },
      { title: "【ポケモンシールド】はじめてのランクバトル！4vヒンバス配布する！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=UNmJuqg2a78", publishedDate: "2019-11-25" },
      { title: "【ポケモンシールド】初心者ランクバトル！対戦に慣れて強くなりたい！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=ZOmiX8sL2yI", publishedDate: "2019-11-29" },
      { title: "【ポケモンシールド】ランクアップ目指してバトル！！脳筋パルシェン最強！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=fE4rWdT_mR0", publishedDate: "2019-12-10" },
      { title: "【ポケモンシールド】もうすぐマスボ級！？目指すはランクアップ！！やっぱパルシェンなんだよなぁ【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=d9NwD00CX20", publishedDate: "2019-12-12" },
      { title: "【ポケモンシールド】マスボ級到達！！順位アップめざしてレート戦！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=cQFpPT9tgR8", publishedDate: "2019-12-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-290",
    title: "みんなのリズム天国 配信まとめ",
    streamer: "紫咲シオン",
    game: "みんなのリズム天国",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【みんなのリズム天国】初挑戦！リズム感はあるのか...！？重大告知も！【#紫咲シオン3D】", url: "https://www.youtube.com/watch?v=cCFE-TWNfIw", publishedDate: "2019-07-28" },
      { title: "【みんなのリズム天国】真の最強リズム感を見せつける！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=u6GjCMhDrSg", publishedDate: "2019-08-07" },
      { title: "【みんなのリズム天国】これが最大の敵。リズムに勝つ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=B2fGh1i3_tE", publishedDate: "2019-08-19" },
      { title: "【みんなのリズム天国】1番苦手なゲーム。実質鬱ゲーに勝ちます。※最後に告知あり！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=KG9gogCrUp0", publishedDate: "2019-08-22" },
      { title: "【みんなのリズム天国】最も苦手なゲーム。クリアを目指して...！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=zobHIBDsEW0", publishedDate: "2019-08-28" },
      { title: "【リズム天国】長い地獄も今日で終わり！！苦手ゲームクリア目指す！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=u3LKNwKwVJM", publishedDate: "2019-09-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-291",
    title: "スーパーマリオワールド 配信まとめ",
    streamer: "紫咲シオン",
    game: "スーパーマリオワールド",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【マリオワールド】超有名アクションゲーム！初見プレイ！#1【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=Z8AV-ScXi24", publishedDate: "2019-06-20" },
      { title: "【マリオワールド】超有名アクションゲーム！初見プレイ！#2【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=keqLKSy3TRE", publishedDate: "2019-06-22" },
      { title: "【マリオワールド】超有名アクションゲーム！激ムズ！！#3【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=cJv2ADbYa2U", publishedDate: "2019-06-25" },
      { title: "【マリオワールド】絶対ゲームの腕も上がったしクリア余裕っしょ！！#4【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=tDyewy3ue6Y", publishedDate: "2019-07-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-292",
    title: "大乱闘スマッシュブラザーズ SPECIAL 配信まとめ",
    streamer: "紫咲シオン",
    game: "大乱闘スマッシュブラザーズ SPECIAL",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【スマブラSP】視聴者参加型！！半年ぶりのスマブラ余裕すぎwww【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=HrLZwBu7c-0", publishedDate: "2020-01-04" },
      { title: "【スマブラSP】みんなで仲良く！！視聴者わからせスマブラ大会！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=EsAkZTMpB6A", publishedDate: "2020-01-20" },
      { title: "【スマブラSP】視聴者参加型バトル！！目指すは5勝！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=2EPBZFj9wFc", publishedDate: "2020-02-06" },
      { title: "【スマブラSP】視聴者参加型！！優しくしてください。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=tUo-HJCBWVI", publishedDate: "2020-10-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-293",
    title: "Fall Guys 配信まとめ",
    streamer: "紫咲シオン",
    game: "Fall Guys",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【FallGuys】初見！！1位目指して頑張るぞおお！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=nuQPZXGAgY8", publishedDate: "2020-08-20" },
      { title: "【FallGuys】1位になりたああああい！！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=OWCJMKkhzBA", publishedDate: "2020-08-31" },
      { title: "【FallGuys】4人の絆で1位目指すっ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=BXlRQrSM6O4", publishedDate: "2020-10-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-294",
    title: "slither.io 配信まとめ",
    streamer: "紫咲シオン",
    game: "slither.io",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【Slither.io】世界1位になる！！！！ミミズ界の美女です。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=RBVqMNjvOj8", publishedDate: "2020-03-23" },
      { title: "【Slither.io】今日こそ世界とる！！リベンジミミズ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=9ZjfpN9LYPo", publishedDate: "2020-03-28" },
      { title: "【Slither.io】成長しました！！美少女ミミズ最終回…！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=i8qHspqLZg4", publishedDate: "2020-04-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-295",
    title: "Craftopia 配信まとめ",
    streamer: "紫咲シオン",
    game: "Craftopia",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【クラフトピア】なんでもできる世界！？初見プレイ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=8uKTkhUEMd4", publishedDate: "2020-09-15" },
      { title: "【クラフトピア】仲間が欲しい！！深夜探検するぞ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=Geyhx1nG9N0", publishedDate: "2020-09-16" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-296",
    title: "おどる メイド イン ワリオ 配信まとめ",
    streamer: "紫咲シオン",
    game: "おどる メイド イン ワリオ",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【おどるメイドインワリオ】座っててもダンスできます！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=OC3UMNlu1rI", publishedDate: "2019-10-07" },
      { title: "【おどるメイドインワリオ】鋼の意思で立たないプロダンサーです！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=-lr74qvkwi8", publishedDate: "2019-10-16" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-297",
    title: "雀魂 配信まとめ",
    streamer: "紫咲シオン",
    game: "雀魂",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【雀魂】初心者麻雀！！絶対に怒らないでください・・・【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=UDBDPav3m3Q", publishedDate: "2020-07-21" },
      { title: "【雀魂】ホロメン4人で麻雀！！初心者女子会💓【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=F-CyFM49hm4", publishedDate: "2020-07-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-298",
    title: "世界のアソビ大全51 配信まとめ",
    streamer: "紫咲シオン",
    game: "世界のアソビ大全51",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【世界のアソビ大全51】かかってこい！！深夜のアソビの時間✨【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=-rytDKpD_BA", publishedDate: "2020-08-23" },
      { title: "【世界のアソビ大全51】アソビだって負けられない・・！！あくしお対決🔥【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=eT0KVQCgArY", publishedDate: "2020-08-25" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-299",
    title: "魔女の家 配信まとめ",
    streamer: "紫咲シオン",
    game: "魔女の家",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【魔女の家】初見プレイ！！魔女の家にお邪魔する！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=qbMmwg43xJ8", publishedDate: "2020-04-17" },
      { title: "【魔女の家】初見プレイ！！怖すぎる家から脱出したい！！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=kymzBHvOJQ0", publishedDate: "2020-04-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-300",
    title: "【1-2-Switch】負けたら服従！？てぇてぇ3Dコラボ！【#シオたま3D】",
    streamer: "紫咲シオン",
    game: "1-2-Switch",
    genre: "other",
    format: "single",
    videos: [
      { title: "【1-2-Switch】負けたら服従！？てぇてぇ3Dコラボ！【#シオたま3D】", url: "https://www.youtube.com/watch?v=qyW9bW2Ydac", publishedDate: "2019-07-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-301",
    title: "【60seconds!】60秒で生死が決まる！家族を救いたい。【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "60 Seconds!",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【60seconds!】60秒で生死が決まる！家族を救いたい。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=D4ka04CDHWg", publishedDate: "2019-12-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-302",
    title: "【7Days to Die】夜を乗り越えて生き残る！！ホロ鯖暮し！【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "7 Days to Die",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【7Days to Die】夜を乗り越えて生き残る！！ホロ鯖暮し！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=jDjWHSKsXo4", publishedDate: "2020-02-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-303",
    title: "【home sweet home】超ビビりが限界まで頑張るホラーゲーム。【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "HOME SWEET HOME",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【home sweet home】超ビビりが限界まで頑張るホラーゲーム。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=kOZo-lf_EIU", publishedDate: "2020-01-25" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-304",
    title: "【KIDS】キッズの人生。ガキが・・・！！【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "KIDS",
    genre: "other",
    format: "single",
    videos: [
      { title: "【KIDS】キッズの人生。ガキが・・・！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=FDT3CoKgfsk", publishedDate: "2020-07-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-305",
    title: "【Maneater】話題のサメのゲーム！？最強のサメになるぞぉ！【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "Maneater",
    genre: "action",
    format: "single",
    videos: [
      { title: "【Maneater】話題のサメのゲーム！？最強のサメになるぞぉ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=1GSP2lB9UaY", publishedDate: "2020-06-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-306",
    title: "【PIEN】ぴえんに追いかけられるホラゲー🥺【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "PIEN",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【PIEN】ぴえんに追いかけられるホラゲー🥺【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=fdJ6BBOPtIQ", publishedDate: "2020-06-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-307",
    title: "【Plug & Play】謎すぎるプラグの人生・・・。【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "Plug & Play",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Plug & Play】謎すぎるプラグの人生・・・。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=ao78lYcXNPI", publishedDate: "2020-07-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-308",
    title: "【Project Winter】ホロライブプロジェクトウィンター！雪山人狼！？【ホロライブ/紫咲シオン視点】",
    streamer: "紫咲シオン",
    game: "Project Winter",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Project Winter】ホロライブプロジェクトウィンター！雪山人狼！？【ホロライブ/紫咲シオン視点】", url: "https://www.youtube.com/watch?v=nZTnczM3QsQ", publishedDate: "2019-07-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-309",
    title: "【UNO】3人でUNO真剣対決！！【ホロライブ/紫咲シオン/猫又おかゆ/戌神ころね】",
    streamer: "紫咲シオン",
    game: "UNO",
    genre: "other",
    format: "single",
    videos: [
      { title: "【UNO】3人でUNO真剣対決！！【ホロライブ/紫咲シオン/猫又おかゆ/戌神ころね】", url: "https://www.youtube.com/watch?v=LWpntGLC2hE", publishedDate: "2019-06-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-310",
    title: "【VALORANT】好きなことやラント～！！【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "VALORANT",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【VALORANT】好きなことやラント～！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=_xBNnrJBIKk", publishedDate: "2020-06-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-311",
    title: "【#アズールレーン】幸運を見せつける！ホロ艦絶対コンプする！！【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "アズールレーン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【#アズールレーン】幸運を見せつける！ホロ艦絶対コンプする！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=EbNU_CGkC7o", publishedDate: "2019-11-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-312",
    title: "【お絵かきの森】神絵師と画伯のお絵かき！？視聴者参加型！！【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "おえかきの森",
    genre: "other",
    format: "single",
    videos: [
      { title: "【お絵かきの森】神絵師と画伯のお絵かき！？視聴者参加型！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=9WbBuKfAoJQ", publishedDate: "2020-07-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-313",
    title: "【スーパードンキーコング】はじめてお猿さん達と遊ぶ！ウキッw【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "スーパードンキーコング",
    genre: "action",
    format: "single",
    videos: [
      { title: "【スーパードンキーコング】はじめてお猿さん達と遊ぶ！ウキッw【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=uCk-SOyNvoU", publishedDate: "2019-06-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-314",
    title: "【スーパーマリオ64】 Let's Goマリオ！！ガチ初見で楽しむぞ！！【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "スーパーマリオ64",
    genre: "action",
    format: "single",
    videos: [
      { title: "【スーパーマリオ64】 Let's Goマリオ！！ガチ初見で楽しむぞ！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=Ywg19wEg_DQ", publishedDate: "2020-09-20" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-315",
    title: "【マリオ35】バトロワのマリオ！？目指すは1位！！【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "スーパーマリオブラザーズ35",
    genre: "action",
    format: "single",
    videos: [
      { title: "【マリオ35】バトロワのマリオ！？目指すは1位！！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=sYvKXfTLj4o", publishedDate: "2020-10-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-316",
    title: "【#るしおん】仲良しいちゃラブどうぶつタワーバトル！！【ホロライブ/紫咲シオン/潤羽るしあ】",
    streamer: "紫咲シオン",
    game: "どうぶつタワーバトル",
    genre: "other",
    format: "single",
    videos: [
      { title: "【#るしおん】仲良しいちゃラブどうぶつタワーバトル！！【ホロライブ/紫咲シオン/潤羽るしあ】", url: "https://www.youtube.com/watch?v=nRbgITUTwzE", publishedDate: "2020-07-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-317",
    title: "【どうぶつの森＋】村長になりたかった。【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "どうぶつの森+",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【どうぶつの森＋】村長になりたかった。【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=NRzF9-B5VfA", publishedDate: "2019-05-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-318",
    title: "【パスパルトゥー】画伯絵を売ります！！新たな才能で儲けちゃうっ【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "Passpartout: The Starving Artist",
    genre: "other",
    format: "single",
    videos: [
      { title: "【パスパルトゥー】画伯絵を売ります！！新たな才能で儲けちゃうっ【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=qikL-EvHdao", publishedDate: "2020-09-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-319",
    title: "【マリオスポーツミックス】勝たなきゃ食べられない・・！？闇 の タ コ パ 🔥【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "マリオスポーツミックス",
    genre: "sports",
    format: "single",
    videos: [
      { title: "【マリオスポーツミックス】勝たなきゃ食べられない・・！？闇 の タ コ パ 🔥【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=X2YG1iTrF5c", publishedDate: "2020-09-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-320",
    title: "【リングフィットアドベンチャー】本気ダイエット！！引きこもりには鬼畜すぎる...【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "リングフィットアドベンチャー",
    genre: "sports",
    format: "single",
    videos: [
      { title: "【リングフィットアドベンチャー】本気ダイエット！！引きこもりには鬼畜すぎる...【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=ycB9wuGfRpw", publishedDate: "2019-11-16" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-321",
    title: "【ルイージマンション3】おばけを怖がらせたい。初見プレイ！！【ホロライブ】",
    streamer: "紫咲シオン",
    game: "ルイージマンション3",
    genre: "action",
    format: "single",
    videos: [
      { title: "【ルイージマンション3】おばけを怖がらせたい。初見プレイ！！【ホロライブ】", url: "https://www.youtube.com/watch?v=ARkTOyfL8uU", publishedDate: "2019-11-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-322",
    title: "【空気読み２】空気読むのだけは得意です！！任せろ！【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "空気読み。2",
    genre: "other",
    format: "single",
    videos: [
      { title: "【空気読み２】空気読むのだけは得意です！！任せろ！【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=5S9FVJHZkys", publishedDate: "2019-10-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-323",
    title: "【青鬼】初見プレイだけど流石に怖くないやろｗｗｗ20万人まで…あれ？？【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "青鬼",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【青鬼】初見プレイだけど流石に怖くないやろｗｗｗ20万人まで…あれ？？【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=rmmpa4MBD2g", publishedDate: "2020-04-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-324",
    title: "【天穂のサクナヒメ】初めての米作り【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "天穂のサクナヒメ",
    genre: "rpg",
    format: "single",
    videos: [
      { title: "【天穂のサクナヒメ】初めての米作り【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=hWmHf9L0nx8", publishedDate: "2020-11-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-325",
    title: "【夜勤事件】人生初夜勤なんで優しくお願いします！！※ホラゲー閲覧注意※【ホロライブ/紫咲シオン】",
    streamer: "紫咲シオン",
    game: "夜勤事件",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【夜勤事件】人生初夜勤なんで優しくお願いします！！※ホラゲー閲覧注意※【ホロライブ/紫咲シオン】", url: "https://www.youtube.com/watch?v=xTdPBJWJazc", publishedDate: "2020-03-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-24"
  },
  {
    id: "single-326",
    title: "【#hololiveERROR】ホラーじゃないですよね先輩…？【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "hololive ERROR",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【#hololiveERROR】ホラーじゃないですよね先輩…？【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=Qt7v4k_a280", publishedDate: "2022-02-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-327",
    title: "ヘブンバーンズレッド 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "ヘブンバーンズレッド",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【ヘブンバーンズレッド】今熱い！新作神ストーリーRPG！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=0YphpjQ5ix0", publishedDate: "2022-02-20" },
      { title: "【#ホロライブヘブバンWEEK】Angel Beats!コラボ遊ぶ～！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=qhMXUs6z9_o", publishedDate: "2023-02-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-328",
    title: "まんが一本道〆 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "まんが一本道〆",
    genre: "sim",
    format: "multi",
    videos: [
      { title: "【カイロソフト】売れっ子漫画家に俺はなる…！まんが一本道〆【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=OX4i8tciPnA", publishedDate: "2022-02-22" },
      { title: "【カイロソフト】最強プロ漫画家目指す！まんが一本道〆#2【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=Eq9znNdphOg", publishedDate: "2022-02-26" },
      { title: "【カイロソフト】週刊サタデー連載目指す！まんが一本道〆#3【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=XxEkIjfGnVk", publishedDate: "2022-03-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-329",
    title: "【Inscryption】神ゲーと話題のホラー！ローグライク×デッキ構築カードゲーム【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "Inscryption",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【Inscryption】神ゲーと話題のホラー！ローグライク×デッキ構築カードゲーム【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=bnXI_zcJEJU", publishedDate: "2022-02-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-330",
    title: "Vampire Survivors 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Vampire Survivors",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【vampire survivors】こういうゲーム、大好きです【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=bBM5We05mSE", publishedDate: "2022-03-01" },
      { title: "【vampire survivors】沙花叉VSエアプワザップVSダークライ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=3bfl8Fg6VCc", publishedDate: "2022-03-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-331",
    title: "Shadowverse 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Shadowverse",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【シャドバ】ガチャからの参加型でみんなをボコす！余裕っしょｗｗｗ【沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=XsZRGLKdwbQ", publishedDate: "2022-03-05" },
      { title: "【シャドバ】総帥VSインターン アンリミがちバトル！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=bQDoYqf57L8", publishedDate: "2022-04-04" },
      { title: "【シャドバ】メルクロでアンリミがち対決！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=APYRztT9s70", publishedDate: "2022-04-14" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-332",
    title: "ELDEN RING 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "ELDEN RING",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【ELDEN RING】1デス腹筋3回縛り！王になるのが先か腹筋割れるのが先か#1【沙花叉クロヱ/ホロライブ】※ネタバレあり", url: "https://www.youtube.com/watch?v=dfD42ce_XJw", publishedDate: "2022-03-11" },
      { title: "【ELDEN RING】1デス腹筋3回縛り！リボ払いを覚えた#2【沙花叉クロヱ/ホロライブ】※ネタバレあり", url: "https://www.youtube.com/watch?v=8QMWKbIr5sw", publishedDate: "2022-03-20" },
      { title: "【エルデンリング】死んだら腹筋3回縛り！地獄のボス討伐！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=Y6Tu1E8kI3w", publishedDate: "2022-04-03" },
      { title: "【エルデンリング】ホグワーツに挑む！死んだら腹筋3回縛り！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=UsHHOdHxbJo", publishedDate: "2022-04-12" },
      { title: "【エルデンリング】ムーングラム討伐後のホグワーツ！死んだら腹筋3回縛り！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=BHVx9PXjkEo", publishedDate: "2022-04-16" },
      { title: "【エルデンリング】レナラ討伐後、次のボスへ！死んだら腹筋3回縛り！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=UHL6Nrt2ruM", publishedDate: "2022-04-23" },
      { title: "【エルデンリング】腹筋縛り！ラニイベからのライカードぼこし行くぞ～！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=CTR78LW941U", publishedDate: "2022-05-01" },
      { title: "【エルデンリング】腹筋縛り！王都ローデイルでモーゴットしばく【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=SDVclNzoC90", publishedDate: "2022-05-26" },
      { title: "【エルデンリング】腹筋縛り！ローデイルから巨人たちの山嶺へ！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=eUV0dLzivt4", publishedDate: "2022-06-04" },
      { title: "【エルデンリング】腹筋縛り！いよいよ物語も終盤へ…？火の釜の焼きシャチ！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=AKwNHwhul68", publishedDate: "2022-06-11" },
      { title: "【エルデンリング】最終回？伝説のクロエルデンリングが帰ってきた！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=WmkHNiIxGFs", publishedDate: "2023-03-25" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-333",
    title: "【Dark Deception】1時間でどこまでいけるか…！ルイクロ並走！【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "Dark Deception",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【Dark Deception】1時間でどこまでいけるか…！ルイクロ並走！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=0hImctdHruk", publishedDate: "2022-03-16" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-334",
    title: "みんなのリズム天国 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "みんなのリズム天国",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【みんなのリズム天国】懐かしの神ゲーで\"リズム感\"魅せちゃおっかなｗｗ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=3qeTtv6I2GQ", publishedDate: "2022-03-19" },
      { title: "【みんなのリズム天国】地獄のハイレベクリア耐久！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=cRuFFPDtp6w", publishedDate: "2022-03-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-335",
    title: "【Slither.io】初めてのミミズは静かにまったりしたいよね【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "slither.io",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Slither.io】初めてのミミズは静かにまったりしたいよね【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=58CKEXzRrIA", publishedDate: "2022-03-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-336",
    title: "【閉店事件】べ、べべべ別にびびびびってないもん！！！！【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "閉店事件",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【閉店事件】べ、べべべ別にびびびびってないもん！！！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=7Lw8Z4IpHxI", publishedDate: "2022-03-29" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-337",
    title: "Gartic Phone 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Gartic Phone",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【#ホロGarticPhone】一体どんなお題を出されちゃうんですか！？【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=mXRnPzh6KjU", publishedDate: "2022-04-08" },
      { title: "【GarticPhone】感性が溢れすぎているお絵かき伝言ゲーム【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=UBjmx-F2lQw", publishedDate: "2022-08-24" },
      { title: "【GarticPhone】holoXでオリジナル漫画作っちゃお！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=Orj5U1pVNlI", publishedDate: "2023-04-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-338",
    title: "【PotionCraft】時間泥棒ゲー！オクスリを錬成するアトリエ系シミュレーション！【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "Potion Craft",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【PotionCraft】時間泥棒ゲー！オクスリを錬成するアトリエ系シミュレーション！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=EYTAKeXFTpY", publishedDate: "2022-04-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-339",
    title: "Hades 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Hades",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【Hades】神に背いて冥界脱出！ローグライク・ダンジョンアドベンチャー！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=gUiXcek0vV4", publishedDate: "2022-04-17" },
      { title: "【Hades】神々の壮大な親子喧嘩！今回でクリアします！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=IukltpQ-OFk", publishedDate: "2022-04-24" },
      { title: "【Hades】ほんとに！！！ほんとに最終回です！！！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=cdBB9soxOoc", publishedDate: "2022-04-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-340",
    title: "【We Were Here Too】魅せちゃいますか…こよクロ協力謎解き！【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "We Were Here Too",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【We Were Here Too】魅せちゃいますか…こよクロ協力謎解き！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=61m-dw2DRG0", publishedDate: "2022-04-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-341",
    title: "【例外配達】こ、こんばんわ～…宅配です～～…【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "例外配達",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【例外配達】こ、こんばんわ～…宅配です～～…【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=KMsFBNRrVCc", publishedDate: "2022-04-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-342",
    title: "【#ホロGGW】巷で流行りの太鼓の達人やっちゃうぞ～～！！！！【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "太鼓の達人",
    genre: "other",
    format: "single",
    videos: [
      { title: "【#ホロGGW】巷で流行りの太鼓の達人やっちゃうぞ～～！！！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=zHGmlEcaEFM", publishedDate: "2022-05-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-343",
    title: "【Portal】穴に入れたり出したり…健全です！【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "Portal",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【Portal】穴に入れたり出したり…健全です！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=klORyVXK6F4", publishedDate: "2022-05-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-344",
    title: "【Unpacking】リアルで汚部屋のシャチがお片付けする！【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "Unpacking",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【Unpacking】リアルで汚部屋のシャチがお片付けする！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=LMDo8C-ktME", publishedDate: "2022-05-10" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-345",
    title: "パワフルプロ野球2022 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "パワフルプロ野球2022",
    genre: "sports",
    format: "multi",
    videos: [
      { title: "【パワプロ2022】初心者鬼畜監督、就任！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=H-g5Qru9eew", publishedDate: "2022-05-14" },
      { title: "【パワプロ2022】初心者鬼畜監督！1年目九州地区大会出場したつよつよチームで甲子園目指す！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=Rx1uaxNAGzQ", publishedDate: "2022-06-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-346",
    title: "Portal 2 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Portal 2",
    genre: "puzzle",
    format: "multi",
    videos: [
      { title: "【Portal2】お昼から穴に出したり入れたり超健全です！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=6J58iFMlcLQ", publishedDate: "2022-06-05" },
      { title: "【Portal2】最終回！世界救う！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=VwA22_lgo9g", publishedDate: "2022-10-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-347",
    title: "【Is Simon There?】ビビりでも最恐ホラーゲームクリアできる！！はず……【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "Is Simon There",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【Is Simon There?】ビビりでも最恐ホラーゲームクリアできる！！はず……【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=nglSYCXqsb8", publishedDate: "2022-07-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-348",
    title: "【空気読み。オンライン】みんなって空気読めるんですか～？？ｗｗｗｗ【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "みんなで空気読み。オンライン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【空気読み。オンライン】みんなって空気読めるんですか～？？ｗｗｗｗ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=G-4IQJIHB44", publishedDate: "2022-07-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-349",
    title: "モンスターハンターライズ 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "モンスターハンターライズ",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【モンハンライズ】今日から始めるぽんこつ初心者ハンター！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=wQ7cF2fpjBU", publishedDate: "2022-07-16" },
      { title: "【モンハンライズ】初めての参加型！ぽんこつ初心者ハンターと一緒に一狩りきませんか？【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=y_Wqqm1nOn0", publishedDate: "2022-07-28" },
      { title: "【モンハンライズ】参加型！クリアまで？初心者ぽんこつハンター！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=UJX_9z_VgzA", publishedDate: "2022-08-04" },
      { title: "【モンハンライズ】クリアまで参加型！みんなぁ！沙花叉に力を分けてくれぇええ！！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=dxy0dC_H5LA", publishedDate: "2022-08-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-350",
    title: "セガNET麻雀 MJ 配信まとめ(2022年)",
    streamer: "沙花叉クロヱ",
    game: "セガNET麻雀 MJ",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【#超越エキシビジョン】初心者ぽんこつ豪運プレイヤー沙花叉クロヱ、勝ちます！ #セガNET麻雀MJ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=9o_F84P1QpE", publishedDate: "2022-07-29" },
      { title: "【セガNET麻雀MJ】参加型！初心者ぽんこつシャチと戦いませんか？【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=Lh63BVc5puw", publishedDate: "2022-08-01" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-351",
    title: "【Slay the Spire】時間がめちゃめちゃ溶ける伝説の神ゲーで遊ぶ！【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "Slay the Spire",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Slay the Spire】時間がめちゃめちゃ溶ける伝説の神ゲーで遊ぶ！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=8UW0H08MAgQ", publishedDate: "2022-08-20" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-352",
    title: "Minecraft 配信まとめ(ホロ鯖夏祭り2022)",
    streamer: "沙花叉クロヱ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【#夏祭りステージリレー】ホロ鯖夏祭りに向けてマイクラでステージ作っちゃうぞ！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=3Bs3egLHENU", publishedDate: "2022-08-27" },
      { title: "【 Minecraft】初めての #ホロ鯖夏祭り はギャンブルも出来るってマ！？【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=W_tddbftrh8", publishedDate: "2022-08-29" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-353",
    title: "【Cult of the Lamb】90万人記念に宗教作る！沙花叉の信者になって？【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "Cult of the Lamb",
    genre: "action",
    format: "single",
    videos: [
      { title: "【Cult of the Lamb】90万人記念に宗教作る！沙花叉の信者になって？【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=nfaFC5CkOCI", publishedDate: "2022-09-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-354",
    title: "Rust 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Rust",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【Rust】シーズン3に沙花叉参戦！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=UFQcsZFOjTA", publishedDate: "2022-09-08" },
      { title: "【Rust】銃GETしたし資源ある場所に移住するぞ！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=O5SKJQRQhzc", publishedDate: "2022-09-13" },
      { title: "【Rust】#ラミクロ ギャンブル対決！豪運シャチは勝てるのか！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=6fsppdR2Ghw", publishedDate: "2022-09-14" },
      { title: "【Rust】オイルリグ襲撃～～！withかなた先輩ラミィ先輩【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=z55R0Z8_qk0", publishedDate: "2022-09-21" },
      { title: "【Rustチーム戦】全員お掃除しちゃうぞ♡【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=M1vJhLUPoeE", publishedDate: "2022-09-27" },
      { title: "【Rust】こんこよのサバゲーに凸ります！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=CefTAil6oN4", publishedDate: "2022-10-06" },
      { title: "【Rust】最終日！ぜ～んぶお掃除しちゃうぞ♡【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=UYokcMEwxAE", publishedDate: "2022-10-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-355",
    title: "スプラトゥーン3 配信まとめ(2022年9月)",
    streamer: "沙花叉クロヱ",
    game: "スプラトゥーン3",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【スプラ3】完全初見のスプラ3！ウデマエあげてこ～～↑↑【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=bl0g0kDh5Ac", publishedDate: "2022-09-09" },
      { title: "【スプラ3】人と遊べるぞ；；マニューバ系でキルサポしたい！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=y364WIuKmdY", publishedDate: "2022-09-13" },
      { title: "【スプラ3】フェス開催中！食料チームいくぞ！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=q2nSNLvelJU", publishedDate: "2022-09-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-356",
    title: "Operation: Tango 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "Operation: Tango",
    genre: "puzzle",
    format: "multi",
    videos: [
      { title: "【#ラミクロ】協力して最強のスパイ目指す！/Operation: Tango【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=WaviJmRIuhU", publishedDate: "2022-09-11" },
      { title: "【#ラミクロ】プロレスして最強のスパイ目指す！/Operation: Tango【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=ons2Y8YDhkQ", publishedDate: "2022-10-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-357",
    title: "【ホラゲー】実家に帰らせて頂きます。/ 里帰り【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "里帰り",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【ホラゲー】実家に帰らせて頂きます。/ 里帰り【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=1kwcKvKw1sw", publishedDate: "2022-09-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-358",
    title: "【検証】スマブラでくそ雑魚同士対決したら決着ってつくの？/初心者限定参加型！【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "大乱闘スマッシュブラザーズ SPECIAL",
    genre: "action",
    format: "single",
    videos: [
      { title: "【検証】スマブラでくそ雑魚同士対決したら決着ってつくの？/初心者限定参加型！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=zKA20DOI0PE", publishedDate: "2022-09-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-359",
    title: "【鬼畜ゲー】絶対クリアできるもん！ほんとだもん！/しょぼんのるきみん！【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "しょぼんのるきみん",
    genre: "action",
    format: "single",
    videos: [
      { title: "【鬼畜ゲー】絶対クリアできるもん！ほんとだもん！/しょぼんのるきみん！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=WD1g2Sl10j4", publishedDate: "2022-09-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-360",
    title: "THE QUARRY 悪魔のサマーキャンプ 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "THE QUARRY 悪魔のサマーキャンプ",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【ホラゲー】自分の選択でストーリーが大きく変わるホラーゲーム！クアリー～悪夢のサマーキャンプ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=AQiSW_d_Gis", publishedDate: "2022-10-05" },
      { title: "【ホラゲー】絶対に外に出てはいけない…クアリー～悪夢のサマーキャンプ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=khgLX54PrOk", publishedDate: "2022-10-16" },
      { title: "【ホラゲー】選択肢でストーリーが変わる！クアリー～悪夢のサマーキャンプ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=W_kTpGqrowo", publishedDate: "2022-10-18" },
      { title: "【ホラゲー】死亡者2人…選択肢でストーリーが変わる！クアリー～悪夢のサマーキャンプ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=hFBhRXnwqRA", publishedDate: "2022-10-22" },
      { title: "【ホラゲー】人狼化した人間も元に戻せる…？選択肢でストーリーが変わる！クアリー～悪夢のサマーキャンプ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=6zI9fDBPdq4", publishedDate: "2022-11-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-361",
    title: "【ホラゲー】シャチのお風呂嫌いが加速する地獄銭湯【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "地獄銭湯",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【ホラゲー】シャチのお風呂嫌いが加速する地獄銭湯【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=o6xc_k6TsKQ", publishedDate: "2022-10-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-362",
    title: "【Plants vs. Zombies】時間泥棒ゲーやるぞ！襲い掛かるゾンビから畑を守る終末タワーディフェンス【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "Plants vs. Zombies",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Plants vs. Zombies】時間泥棒ゲーやるぞ！襲い掛かるゾンビから畑を守る終末タワーディフェンス【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=RhSMNG05HYU", publishedDate: "2022-10-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-363",
    title: "ハースストーン 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "ハースストーン",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【 バトグラ】年々流行りのものが分からなくなっていく件【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=6IQlve9bAjI", publishedDate: "2022-10-20" },
      { title: "【 ハースストーン 】深夜のバトグラ雑談！デュオやろ～～～！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=JLlL__dUzdk", publishedDate: "2024-06-10" },
      { title: "【 ハースストーン 】バトグラ雑談！ねぇアプデの新要素めちょおもろいから皆やって！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=A67M6BdsSBQ", publishedDate: "2024-06-19" },
      { title: "【 ハースストーン 】今からでも始められる！ バトグラ 新シーズンきたよ～～～！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=XryB-SzKhIE", publishedDate: "2024-08-31" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-364",
    title: "HoloCure 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "HoloCure",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【HoloCure】ついに…完全初見ホロキュアです！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=9NmspHEsS9I", publishedDate: "2022-10-21" },
      { title: "【HoloCure】シオン先輩でクリアしたいんだ～～～～！！！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=N3UPVLx7Ls0", publishedDate: "2023-02-16" },
      { title: "【HoloCure】シオン先輩でリベンジクリア目指す！！！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=1YsMpDcVb-w", publishedDate: "2023-02-25" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-365",
    title: "バイオハザード HDリマスター 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "バイオハザード HDリマスター",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【 バイオ】全てはこの館から始まった…超絶ビビりのバイオハザードHDリマスター！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=SoDPLNgl4zw", publishedDate: "2022-10-27" },
      { title: "【 バイオ】地図カンニング！超絶ビビりのバイオハザードHDリマスター！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=3jIFKI3L5E0", publishedDate: "2022-10-28" },
      { title: "【 バイオ】道指示大歓迎！超絶ビビりのバイオハザードHDリマスター！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=6sz_ITZyj4E", publishedDate: "2022-10-29" },
      { title: "【 バイオ】クリア耐久！超絶ビビりのバイオハザードHDリマスター！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=-yQqHWsKcBI", publishedDate: "2022-11-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-366",
    title: "Minecraft 配信まとめ(ホロライブ大運動会2022)",
    streamer: "沙花叉クロヱ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【Minecraft】白組 沙花叉クロヱ ホロライブ大運動会に向けて合同練習です！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=V5aKb1mdA8g", publishedDate: "2022-11-04" },
      { title: "【Minecraft】白組 リレー選手沙花叉クロヱ ホロライブ大運動会に向けて走ります！！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=Q-TgqWzvUG4", publishedDate: "2022-11-05" },
      { title: "【Minecraft】くじでチーム分け！ホロライブ大運動会前夜祭！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=2qBVFJiIfrE", publishedDate: "2022-11-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-367",
    title: "【FallGuys】沙花叉に勝てるやつおる～～？？参加型！【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "Fall Guys",
    genre: "other",
    format: "single",
    videos: [
      { title: "【FallGuys】沙花叉に勝てるやつおる～～？？参加型！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=9Hr0bmcL5Tk", publishedDate: "2022-11-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-368",
    title: "【あくありうむ。】白組の絆であくあ先輩オトすぞ♡【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "あくありうむ。",
    genre: "other",
    format: "single",
    videos: [
      { title: "【あくありうむ。】白組の絆であくあ先輩オトすぞ♡【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=ej7JAuF0IM0", publishedDate: "2022-11-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-369",
    title: "ウルトラ怪獣モンスターファーム 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "ウルトラ怪獣モンスターファーム",
    genre: "sim",
    format: "multi",
    videos: [
      { title: "【初見プレイ】ママになる！ウルトラ怪獣モンスターファーム！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=QxYM8Wl1YuY", publishedDate: "2022-11-09" },
      { title: "【初見プレイ】さくらもこちを最強に育てます！ウルトラ怪獣モンスターファーム！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=88kSgc6Iqs8", publishedDate: "2022-11-11" },
      { title: "【初見プレイ】もこちお別れの前にA帯優勝させたい！ウルトラ怪獣モンスターファーム！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=CZ8n8vXHq8c", publishedDate: "2022-11-14" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-370",
    title: "ポケットモンスター スカーレット・バイオレット 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "ポケットモンスター スカーレット・バイオレット",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【新作ポケモン】さぁ冒険だ！ニャオハ、立つな。こよクロ並走対決もあるよ！/ポケットモンスターバイオレット【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=WIP7aUBzp78", publishedDate: "2022-11-18" },
      { title: "【新作ポケモン】ニャオハじゃないやい！水ジム目指しつつスター団倒す！/ポケットモンスターバイオレット【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=jHI7zTxq978", publishedDate: "2022-11-19" },
      { title: "【新作ポケモン】ナンジャモとバトル！ニャオハ最終進化も気になる…！/ポケットモンスターバイオレット【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=imRPzb8vTL8", publishedDate: "2022-11-20" },
      { title: "【新作ポケモン】バッジ5個でいよいよ後半戦！ゴーストのジム目指す！/ポケットモンスターバイオレット【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=QLgvpn5qm60", publishedDate: "2022-11-21" },
      { title: "【新作ポケモン】最終ジム戦＆四天王倒す！チャンピオンロード/ポケットモンスターバイオレット【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=ClMwiA90GoQ", publishedDate: "2022-11-22" },
      { title: "【新作ポケモン】最終回！ラスボス倒して実りある最終回にするぞ！！/ポケットモンスターバイオレット【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=ik_rfbLg0Rc", publishedDate: "2022-11-24" },
      { title: "【ポケモンSV】沙花叉のニャオハ色違い厳選が今始まる…！1日目/ポケットモンスターバイオレット【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=rAJ-2waX7Vc", publishedDate: "2022-12-08" },
      { title: "【ポケモンSV】沙花叉のニャオハとポケモン交換しよ！/ポケットモンスターバイオレット【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=Sj90ccTrPuA", publishedDate: "2022-12-20" },
      { title: "【ポケモンSV】沙花叉サンタからニャオハをプレゼント！クリスマスイヴのプレゼント交換しよ！/ポケットモンスターバイオレット【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=rn-O6peAmj8", publishedDate: "2022-12-24" },
      { title: "【ポケモンSV】ニャオハ色違い厳選2日目/ポケットモンスターバイオレット【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=ovvRVVwP4eU", publishedDate: "2023-01-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-371",
    title: "【FROSTPUNK】ロードなし1回勝負で氷河期を生き残る！【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "Frostpunk",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【FROSTPUNK】ロードなし1回勝負で氷河期を生き残る！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=KuzWhsQW9mw", publishedDate: "2022-12-16" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-372",
    title: "【チーム黄】配信中！これが噂のマイクラバーサスですか…！沙花叉クロヱ視点【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【チーム黄】配信中！これが噂のマイクラバーサスですか…！沙花叉クロヱ視点【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=1gn8pXQ-dsA", publishedDate: "2023-03-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-373",
    title: "【ぷよテト2】大会不参加シャチかなしみの凸待ち＆参加型！【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "ぷよぷよテトリス2",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【ぷよテト2】大会不参加シャチかなしみの凸待ち＆参加型！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=8KRkzzWElmY", publishedDate: "2023-04-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-374",
    title: "DARK SOULS REMASTERED 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "DARK SOULS REMASTERED",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【DARK SOULS REMASTERED】完全初見ダークソウル！かなた先輩におすすめされた神ゲーやってみる！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=00GOHuDwRx0", publishedDate: "2023-04-22" },
      { title: "【DARK SOULS REMASTERED】完全初見ダークソウル！～鍛冶屋の地下の化け物に玉ねぎを添えて～【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=C7QGmZfuQ28", publishedDate: "2023-04-27" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-375",
    title: "【Minecraft】逃がさないよ♡透明化で囚人をお掃除します！#ホロドロケイ【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【Minecraft】逃がさないよ♡透明化で囚人をお掃除します！#ホロドロケイ【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=eS5mwskZL8g", publishedDate: "2023-04-29" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-376",
    title: "【#ホロコネ】沙花叉がヴァルコネに参戦！一体何が起こるっていうんだ…！【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "ヴァルキリーコネクト",
    genre: "rpg",
    format: "single",
    videos: [
      { title: "【#ホロコネ】沙花叉がヴァルコネに参戦！一体何が起こるっていうんだ…！【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=MFtPceT2QpY", publishedDate: "2023-05-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-377",
    title: "キュービックスターズ 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "キュービックスターズ",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【#キュビスタ】新作モンストシリーズ！こよクロもあるよ！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=qPVxVlbV4PY", publishedDate: "2023-06-19" },
      { title: "【#キュビスタ】holoXがキュビスタを征服だ～！参加型とガチャも引きたい！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=MAsBMk7FMI4", publishedDate: "2023-12-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-378",
    title: "マリーのアトリエ Remake ～ザールブルグの錬金術士～ 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "マリーのアトリエ Remake ～ザールブルグの錬金術士～",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【マリーのアトリエ】おもろすぎる神ゲーのリメイクきたあああああああああ！！！　Remake ザールブルグの錬金術士【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Mqsg3cs0L28", publishedDate: "2023-07-13" },
      { title: "【マリーのアトリエ】ここから更におもろいのが2年冬マリーのアトリエ！　Remake ザールブルグの錬金術士【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=2qt_X5mqdco", publishedDate: "2023-07-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-379",
    title: "【OW2】初心者だけど掃除屋の実力見せちゃおっかな～～！！オーバーウォッチ２【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "Overwatch",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【OW2】初心者だけど掃除屋の実力見せちゃおっかな～～！！オーバーウォッチ２【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Qv6bOO4iZww", publishedDate: "2023-08-29" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-380",
    title: "【#ホロ鯖夏祭り2023】闘技場で決闘したりかなけんで夏祭り回るよ！【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【#ホロ鯖夏祭り2023】闘技場で決闘したりかなけんで夏祭り回るよ！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=6J4c_8WrnY0", publishedDate: "2023-08-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-381",
    title: "【Overwatch 2】Holizontal JAM Overwatch 2  powered by Holizontal featuring Xbox【沙花叉クロヱ視点】＃HLZNTL",
    streamer: "沙花叉クロヱ",
    game: "Overwatch",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【Overwatch 2】Holizontal JAM Overwatch 2  powered by Holizontal featuring Xbox【沙花叉クロヱ視点】＃HLZNTL", url: "https://www.youtube.com/watch?v=NsPNLugMPAE", publishedDate: "2023-08-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-382",
    title: "【アスタタ】8/28リリースの本格SRPGを布教したい！【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "アスタータタリクス",
    genre: "rpg",
    format: "single",
    videos: [
      { title: "【アスタタ】8/28リリースの本格SRPGを布教したい！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=DWmNtZxG-9g", publishedDate: "2023-09-01" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-383",
    title: "【 ホロのスイカ 】スイカゲームがホロメンに！？沙花叉も登場で目指せ1万点！【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "ホロのスイカ",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【 ホロのスイカ 】スイカゲームがホロメンに！？沙花叉も登場で目指せ1万点！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=ZFTzaD44Nnc", publishedDate: "2023-10-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-384",
    title: "【Minecraft】塩シャチ ♡愛の♡ 1ブロック生活2日目！#塩シャチ１ブロック【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【Minecraft】塩シャチ ♡愛の♡ 1ブロック生活2日目！#塩シャチ１ブロック【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=5yJPn4mXdng", publishedDate: "2023-10-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-385",
    title: "【 #金銀コラボ 】勝ち上がるのは誰だ！人生ゲーム for Nintendo Switch！【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "人生ゲーム for Nintendo Switch",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 #金銀コラボ 】勝ち上がるのは誰だ！人生ゲーム for Nintendo Switch！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=wTCwruigvow", publishedDate: "2023-11-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-386",
    title: "スプラトゥーン3 配信まとめ(2023年11月〜12月)",
    streamer: "沙花叉クロヱ",
    game: "スプラトゥーン3",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【 ガチマ 】スプラ３初心者でも勝ちたい！先輩キャリーおなしゃす！#先輩勝たせてください【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=qcTpVAHp9WA", publishedDate: "2023-11-24" },
      { title: "【 ガチマ 】スプラ３初心者でも勝ちたい！先輩キャリーおなしゃす！#先輩勝たせてください【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=_2hHgfrrfVA", publishedDate: "2023-11-25" },
      { title: "【 Orcus 】スプラ大会に向けて練習会するぞ！！！！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=3K84Is2bnLw", publishedDate: "2023-12-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-387",
    title: "【 ホロパレード 】初見プレイでどんちゃん騒ぎしちゃうぞ～～～！！！ 【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "ホロパレード",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 ホロパレード 】初見プレイでどんちゃん騒ぎしちゃうぞ～～～！！！ 【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=MIbKzFp4SrE", publishedDate: "2023-12-20" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-388",
    title: "【 ガルパ 】バンドリに沙花叉参戦！MV見たり視聴者参加型も！#ガルパコラボ記念沙花叉クロヱ配信中 【沙花叉クロヱ/ホロライブ】",
    streamer: "沙花叉クロヱ",
    game: "バンドリ！ ガールズバンドパーティ！",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 ガルパ 】バンドリに沙花叉参戦！MV見たり視聴者参加型も！#ガルパコラボ記念沙花叉クロヱ配信中 【沙花叉クロヱ/ホロライブ】", url: "https://www.youtube.com/watch?v=v8tAUj9_deo", publishedDate: "2023-12-27" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-389",
    title: "【 トロッコ問題 】究極の選択！みんなはどっちを助けたい？【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "トロッコ問題 of アルマゲドン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 トロッコ問題 】究極の選択！みんなはどっちを助けたい？【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=Ad2TETZ3Myk", publishedDate: "2024-03-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-390",
    title: "【 貢がせろ！女苑ちゃん！！ 】本日の大喜利会場はこちらとなっております【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "貢がせろ！女苑ちゃん！！",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【 貢がせろ！女苑ちゃん！！ 】本日の大喜利会場はこちらとなっております【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=8x1k5Z9_qIU", publishedDate: "2024-03-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-391",
    title: "【 チームA 】初心者でも勝ちたい！麻雀大会に向けて練習だ！セガNET麻雀 MJ【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "セガNET麻雀 MJ",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 チームA 】初心者でも勝ちたい！麻雀大会に向けて練習だ！セガNET麻雀 MJ【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=rcqHFbbQ6eg", publishedDate: "2024-03-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-392",
    title: "【 俺だけレベルアップな件：ARISE 】俺レベを一足先に先行プレイしちゃうぞ～～！【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "俺だけレベルアップな件：ARISE",
    genre: "action",
    format: "single",
    videos: [
      { title: "【 俺だけレベルアップな件：ARISE 】俺レベを一足先に先行プレイしちゃうぞ～～！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=PYr-7JEG1C8", publishedDate: "2024-05-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-393",
    title: "Minecraft 配信まとめ(ホロ鯖ハードコア)",
    streamer: "沙花叉クロヱ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【 Minecraft 】初心者なのでゴマ擦って生きていく！#ホロ鯖ハードコアマイクラ【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=08L1yZ459WM", publishedDate: "2024-05-16" },
      { title: "【 Minecraft 】2日目！初心者なのでゴマ擦って生きていく！#ホロ鯖ハードコアマイクラ【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=a4agYtZ_MPw", publishedDate: "2024-05-16" },
      { title: "【 Minecraft 】最終日！ついにエンドラ討伐！！ #ホロ鯖ハードコアマイクラ【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=plbtUVDmjv4", publishedDate: "2024-05-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-394",
    title: "【 8番のりば 】また閉じ込められちゃった！？異変で引き返さないと出られない電車！ 【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "8番のりば",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 8番のりば 】また閉じ込められちゃった！？異変で引き返さないと出られない電車！ 【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=vTiuud52_jY", publishedDate: "2024-06-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-395",
    title: "【 いりす症候群！ 】ニコニコ時代に流行った古のホラーパズルゲームやるぞ！【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "いりす症候群！",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【 いりす症候群！ 】ニコニコ時代に流行った古のホラーパズルゲームやるぞ！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=6zPJkMB66Ko", publishedDate: "2024-06-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-396",
    title: "ARK: Survival Evolved 配信まとめ",
    streamer: "沙花叉クロヱ",
    game: "ARK: Survival Evolved",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【 #ホロARK 】人生初の ARK キターーー(゚∀゚)ーーー！！！みんなおちえて♡【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=K30DLP1XRvU", publishedDate: "2024-07-24" },
      { title: "【 #ホロARK 】事前に録音した音声だけで会話するホロARKやるぞおおおおお！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=foc0SeOFhSw", publishedDate: "2024-07-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-397",
    title: "【 デュエホロ 】デッキ構築型ローグライクゲームのデュエホロ遊んでみる！【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "デュエホロ",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 デュエホロ 】デッキ構築型ローグライクゲームのデュエホロ遊んでみる！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=wSTu7ogQEks", publishedDate: "2024-07-27" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-398",
    title: "【 Minecraft 】マイクラ人狼でもお掃除しちゃうぞ♡ ホロマイクラ人狼RPG 【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【 Minecraft 】マイクラ人狼でもお掃除しちゃうぞ♡ ホロマイクラ人狼RPG 【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=JMtypdloCxo", publishedDate: "2024-08-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-399",
    title: "【 孵道 】ホラーゲームクリアしたら重大告知…！させてくださいぃいいいいぃぃぃいいい！！！【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "孵道",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 孵道 】ホラーゲームクリアしたら重大告知…！させてくださいぃいいいいぃぃぃいいい！！！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=uyWj85_Uvqo", publishedDate: "2024-09-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-400",
    title: "【 Frostpunk2 】都市を運営して氷河期を乗り越えろ！【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "Frostpunk 2",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【 Frostpunk2 】都市を運営して氷河期を乗り越えろ！【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=T3oOkKkq34g", publishedDate: "2024-10-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-401",
    title: "【 ゴーストトリック 】自らの死の謎を追う謎解きミステリー！初見プレイ！ネタバレあり！ 【ホロライブ/沙花叉クロヱ】",
    streamer: "沙花叉クロヱ",
    game: "ゴースト トリック",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【 ゴーストトリック 】自らの死の謎を追う謎解きミステリー！初見プレイ！ネタバレあり！ 【ホロライブ/沙花叉クロヱ】", url: "https://www.youtube.com/watch?v=UJNxZwCoKxQ", publishedDate: "2024-11-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-26"
  },
  {
    id: "single-402",
    title: "Keep Talking and Nobody Explodes 配信まとめ",
    streamer: "桐生ココ",
    game: "Keep Talking and Nobody Explodes",
    genre: "puzzle",
    format: "multi",
    videos: [
      { title: "【#角巻わため】#桐生ココ#ホロライブ4期生初コラボ【#天音かなた】", url: "https://www.youtube.com/watch?v=DWDol8mek0w", publishedDate: "2019-12-30" },
      { title: "【#はあココ】I got your back Coco! Defuse the bomb with THE EXPERT Haato!【English Stream】", url: "https://www.youtube.com/watch?v=hR9hY_ebcyA", publishedDate: "2020-02-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-403",
    title: "【#桐生ココ】ガチ恋！伏見稲荷で初詣デート！【#ココここ】",
    streamer: "桐生ココ",
    game: "Explore Fushimi Inari",
    genre: "other",
    format: "single",
    videos: [
      { title: "【#桐生ココ】ガチ恋！伏見稲荷で初詣デート！【#ココここ】", url: "https://www.youtube.com/watch?v=zgtjEr_i6Y4", publishedDate: "2020-01-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-404",
    title: "Heave Ho 配信まとめ",
    streamer: "桐生ココ",
    game: "Heave Ho",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【#角巻わため】#桐生ココ#ホロライブ4期生コラボ 道をつなげ！HEAVE HO【#天音かなた】", url: "https://www.youtube.com/watch?v=8zbBMkOSqhs", publishedDate: "2020-01-03" },
      { title: "【#角巻わため】#桐生ココ#PPトリオ 道をつなげ！HEAVE HO再び！【#天音かなた】", url: "https://www.youtube.com/watch?v=hd3MJo0cwys", publishedDate: "2020-01-16" },
      { title: "【#CAMP】#湊あくあ#兎田ぺこら 友の腕に命を預ける！手繋ぎ絆ゲーム！#宝鐘マリン#桐生ココ【HEAVE HO】", url: "https://www.youtube.com/watch?v=OARWq8AC8a8", publishedDate: "2020-02-24" },
      { title: "【#桐生ココ】HEAVE HO ソロチャレンジ！仲間なしでどこまでいけるか！？！？【#ココここ】", url: "https://www.youtube.com/watch?v=I_L7X3KK7h8", publishedDate: "2020-04-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-405",
    title: "【#桐生ココ】事故物件訪問…！ホラーゲーム初実況！【#ココここ】",
    streamer: "桐生ココ",
    game: "事故物件",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【#桐生ココ】事故物件訪問…！ホラーゲーム初実況！【#ココここ】", url: "https://www.youtube.com/watch?v=vfAksX6WhME", publishedDate: "2020-01-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-406",
    title: "Minecraft 配信まとめ(4期生・2020年1月)",
    streamer: "桐生ココ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【#桐生ココ】4期生みんなでMINECRAFTの世界へ【#4期生マイクラ】", url: "https://www.youtube.com/watch?v=mR4TX8QvD2s", publishedDate: "2020-01-13" },
      { title: "【#桐生ココ】MINECRAFTで初めての家作った！和風建築見ろ【#ココここ】", url: "https://www.youtube.com/watch?v=AQKYQqV6Eqo", publishedDate: "2020-01-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-407",
    title: "ARK: Survival Evolved 配信まとめ(再生リスト未収録分)",
    streamer: "桐生ココ",
    game: "ARK: Survival Evolved",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【#桐生ココ】ARKの世界で楽しいサバイバル！ひつじよこれが自然界だ【#角巻わため】", url: "https://www.youtube.com/watch?v=UrWeq5Ie0I0", publishedDate: "2020-01-29" },
      { title: "【#桐生ココ】BANにも負けず！アベレーション攻略開始！【#とまらないARK】", url: "https://www.youtube.com/watch?v=0GritZ8rCpg", publishedDate: "2020-03-21" },
      { title: "【#桐生ココ】ARK ABERRATION雑談作業配信。のんびりせいかつ。【#とまらないARK】", url: "https://www.youtube.com/watch?v=SoKve-i6yWA", publishedDate: "2020-05-13" },
      { title: "【#桐生ココ】テキ屋ココ！ARK夏祭り会場を設営！【#とまらないARK】", url: "https://www.youtube.com/watch?v=30f3_DMQDt4", publishedDate: "2020-07-09" },
      { title: "【#桐生ココ】クロスARKせいかつ。(2PC配信だよ！)【#とまらないARK】", url: "https://www.youtube.com/watch?v=XqBaMgD19N4", publishedDate: "2020-07-21" },
      { title: "【#桐生ココ】CRYSTAL ISLESの全生物をはく製に！【#とまらないARK】", url: "https://www.youtube.com/watch?v=6fC1-7OY6Gc", publishedDate: "2020-09-17" },
      { title: "【ARK Survival Evolved】家の建築開始！🏠House Builder Coco#桐生ココ", url: "https://www.youtube.com/watch?v=IxB-CY2q3qA", publishedDate: "2020-11-21" },
      { title: "【ARK】ボッス戦の戦力を集めろぉ！Prepare for battle!", url: "https://www.youtube.com/watch?v=BrGDzR0xtZQ", publishedDate: "2020-12-30" },
      { title: "[ARK Survival Evolved] Extiction Cave! 装備を揃えて洞窟凸！[#桐生ココ]", url: "https://www.youtube.com/watch?v=iGSqeCtCfSo", publishedDate: "2021-01-05" },
      { title: "[ARK] ぶっこわ巣 [アキロゼ/桐生ココ]", url: "https://www.youtube.com/watch?v=hf3hZ-lBJMU", publishedDate: "2021-02-10" }
    ],
    note: "本人の再生リスト「ARK Survival Evolved」未収録分の補完登録",
    addedDate: "2026-11-27",
    separateSeriesFrom: "holo-kiryucoco-09",
    separateSeriesReason: "本人の再生リスト「ARK Survival Evolved」の収録87本に含まれない配信の補完(収録IDと照合済み)",
    playlistCheckedAt: "2026-11-26"
  },
  {
    id: "single-408",
    title: "7 Days to Die 配信まとめ(ゾンビタウンHOLO)",
    streamer: "桐生ココ",
    game: "7 Days to Die",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【#桐生ココ】7Days to Dieホロサーバー！みんなで地獄に家建てない？【#ゾンビタウンHOLO】", url: "https://www.youtube.com/watch?v=iVa7nqgLFqw", publishedDate: "2020-02-06" },
      { title: "【#紫龍組】ため口教室の後は敬語禁止！試される日本語力！7Days to Die！【#ゾンビタウンHOLO】", url: "https://www.youtube.com/watch?v=GoHs2Waikuw", publishedDate: "2020-02-07" },
      { title: "【#PPトリオ】7Days to Die!!おいでよ地獄の森！ゾンビまみれでも生き残れ！【#ゾンビタウンHOLO】", url: "https://www.youtube.com/watch?v=dJczqL3iV4A", publishedDate: "2020-02-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-409",
    title: "Subnautica 配信まとめ",
    streamer: "桐生ココ",
    game: "Subnautica",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【#桐生ココ】Survive this hell...超危険な海中サバイバル！SUBNAUTICAをプレイ！【#ココここ】", url: "https://www.youtube.com/watch?v=plrv2lW6TA4", publishedDate: "2020-03-10" },
      { title: "【#桐生ココ】シーモスで海中探検したい！！海中サバイバル！SUBNAUTICA！【#ココここ】", url: "https://www.youtube.com/watch?v=hsLAjK6Tmd8", publishedDate: "2020-03-16" },
      { title: "【#桐生ココ】海中サバイバルSUBNAUTICA！！シーモス&家建築していく！【#ココここ】", url: "https://www.youtube.com/watch?v=gbj3_-yXTIM", publishedDate: "2020-03-26" },
      { title: "【#桐生ココ】SUBNAUTICA!!墜落した母船を調べるぞ！！冒険冒険盛りだくさん！！【#ココここ】", url: "https://www.youtube.com/watch?v=ZAFyhyY3kOw", publishedDate: "2020-04-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-410",
    title: "【#桐生ココ】Project Winter in HOLOLIVE！みんなで騙し合い！？できるかな・・・【初プレイ】",
    streamer: "桐生ココ",
    game: "Project Winter",
    genre: "other",
    format: "single",
    videos: [
      { title: "【#桐生ココ】Project Winter in HOLOLIVE！みんなで騙し合い！？できるかな・・・【初プレイ】", url: "https://www.youtube.com/watch?v=Zu3FhpAlqRI", publishedDate: "2020-03-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-411",
    title: "【#桐生ココ】雑談できるほど余裕面でプレイするホラゲ：Palmyra Orphanage【地獄の孤児院】",
    streamer: "桐生ココ",
    game: "Palmyra Orphanage",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【#桐生ココ】雑談できるほど余裕面でプレイするホラゲ：Palmyra Orphanage【地獄の孤児院】", url: "https://www.youtube.com/watch?v=T6EGnwmBeIE", publishedDate: "2020-04-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-412",
    title: "World of Warships 配信まとめ",
    streamer: "桐生ココ",
    game: "World of Warships",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【#桐生ココ】海でも暴れたる！！WoWSで激アツ海上戦だぁ！！【#天音かなた】", url: "https://www.youtube.com/watch?v=XGtPZp7ADYE", publishedDate: "2020-04-14" },
      { title: "【World of Warships】アズールレーンWoWsコラボだい！！！【桐生ココ/ホロライブ4期生】", url: "https://www.youtube.com/watch?v=_oJZg2p-HHA", publishedDate: "2020-07-25" },
      { title: "【#桐生ココ】激アツ海上戦！World of Warships！！【#WoWs】", url: "https://www.youtube.com/watch?v=hA6WnL7erk0", publishedDate: "2020-08-03" },
      { title: "【#桐生ココ】ランダム戦を蹂躙する！かかってこい！【#WoWs】", url: "https://www.youtube.com/watch?v=ItSjTYgUuOo", publishedDate: "2020-08-08" },
      { title: "【#WoWS】World of Warshipsで視聴者参加型海戦！！【ホロライブ】", url: "https://www.youtube.com/watch?v=AvqeCDDm_Vg", publishedDate: "2020-08-30" },
      { title: "【#WoWS】トランスフォーマーコラボぉぉ！視聴者参加型海上戦だ！", url: "https://www.youtube.com/watch?v=4ax0CF-w7uo", publishedDate: "2020-09-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-413",
    title: "Apex Legends 配信まとめ(再生リスト未収録分)",
    streamer: "桐生ココ",
    game: "Apex Legends",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【#紫龍組】超超超超超初心者のAPEX LEGENDS！！【#ココここ】", url: "https://www.youtube.com/watch?v=XywCjzTjEkg", publishedDate: "2020-05-01" },
      { title: "ロボ子先輩に丁寧に教えてもらうAPEX!!#ロボココ", url: "https://www.youtube.com/watch?v=8vB-FZNNFKs", publishedDate: "2020-05-25" },
      { title: "ゲームレベル4のAPEX！スナイパーを目指したい！！【VTuberの桐生ココ】", url: "https://www.youtube.com/watch?v=feqCYoYYHI0", publishedDate: "2020-07-13" },
      { title: "【#桐生ココ】55万人記念緊急クエスト！FPS初心者⁉うるせぇ55キルしろ！【APEX】", url: "https://www.youtube.com/watch?v=KKqlIvwtlwA", publishedDate: "2020-09-11" }
    ],
    note: "本人の再生リスト「APEX Legends」未収録分の補完登録",
    addedDate: "2026-11-27",
    separateSeriesFrom: "holo-kiryucoco-08",
    separateSeriesReason: "本人の再生リスト「APEX Legends」の収録7本に含まれない配信の補完(収録IDと照合済み)",
    playlistCheckedAt: "2026-11-26"
  },
  {
    id: "single-414",
    title: "MY FIRST \"PORTAL\" PLAYING 初見ポータル！ドラゴンにもできるかな？#桐生ココ",
    streamer: "桐生ココ",
    game: "Portal",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "MY FIRST \"PORTAL\" PLAYING 初見ポータル！ドラゴンにもできるかな？#桐生ココ", url: "https://www.youtube.com/watch?v=FAA0KGiY_7I", publishedDate: "2020-05-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-415",
    title: "My first time playing H A L F - L I F E 初見ハーフライフやるぞぉぉぉ#桐生ココ",
    streamer: "桐生ココ",
    game: "Half-Life",
    genre: "fps",
    format: "single",
    videos: [
      { title: "My first time playing H A L F - L I F E 初見ハーフライフやるぞぉぉぉ#桐生ココ", url: "https://www.youtube.com/watch?v=lWmyHMSoLQs", publishedDate: "2020-05-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-416",
    title: "Infliction 配信まとめ",
    streamer: "桐生ココ",
    game: "Infliction",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "全然ビビらない無敵VTuberのサクサクげぼやばホラーInfliction", url: "https://www.youtube.com/watch?v=rvHz5hMsycE", publishedDate: "2020-05-23" },
      { title: "まったくビビらない無敵VTuberのサクサクげぼやばホラーInfliction#2", url: "https://www.youtube.com/watch?v=42KxtioGoeU", publishedDate: "2020-05-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-417",
    title: "脱出系ホラーゲーム\"We Went Back\"余裕でやったる",
    streamer: "桐生ココ",
    game: "We Went Back",
    genre: "horror",
    format: "single",
    videos: [
      { title: "脱出系ホラーゲーム\"We Went Back\"余裕でやったる", url: "https://www.youtube.com/watch?v=ilNnHBkZ9kE", publishedDate: "2020-05-29" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-418",
    title: "Boxman's Struggle 配信まとめ",
    streamer: "桐生ココ",
    game: "Boxman's Struggle",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【箱おじ】イライラ禁止！笑顔で箱おじ！Boxman's Struggle", url: "https://www.youtube.com/watch?v=FT8fju9h7-w", publishedDate: "2020-05-30" },
      { title: "【箱おじ】攻略してる動画見たからきっと行ける。Boxman's Struggle　VTuber桐生ココ", url: "https://www.youtube.com/watch?v=tEEALAm4OoA", publishedDate: "2020-06-03" },
      { title: "【箱おじ】斜め45°を極めて優勝するBoxman's Struggle　VTuber桐生ココ", url: "https://www.youtube.com/watch?v=fV3oVHdyV7o", publishedDate: "2020-06-04" },
      { title: "【箱おじ】バスケコートに余裕でたどり着くBoxman's Struggle　VTuber桐生ココ", url: "https://www.youtube.com/watch?v=ezeBmDFFhDs", publishedDate: "2020-06-08" },
      { title: "【箱おじ】BOXMAN'S STRUGGLE～軽快なジャズを添えて～【#桐生ココ】", url: "https://www.youtube.com/watch?v=PODD5AbaoYI", publishedDate: "2021-01-16" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-419",
    title: "Portal 2 配信まとめ(ソロ)",
    streamer: "桐生ココ",
    game: "Portal 2",
    genre: "puzzle",
    format: "multi",
    videos: [
      { title: "PORTAL2ソロプレイ！！VTuber桐生ココのチャレンジ", url: "https://www.youtube.com/watch?v=tf5Z3wS-Y-M", publishedDate: "2020-05-31" },
      { title: "#2 IQが試される！？VTuber桐生ココのPORTAL2！", url: "https://www.youtube.com/watch?v=_4aHMl6oe5c", publishedDate: "2020-06-01" },
      { title: "#3 IQ3500ドラゴンVTuber桐生ココのPORTAL2！", url: "https://www.youtube.com/watch?v=4b1U6ntRDZM", publishedDate: "2020-06-06" },
      { title: "#4 IQ3500ドラゴンVTuber桐生ココのPORTAL2！", url: "https://www.youtube.com/watch?v=vGkhmA9eQXc", publishedDate: "2020-07-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-420",
    title: "DYING: Reborn 配信まとめ",
    streamer: "桐生ココ",
    game: "DYING: Reborn",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【DYING:Reborn】魚男の恐怖！余裕でサクサクやったるホラゲ #桐生ココ", url: "https://www.youtube.com/watch?v=JxkDXEYlg9I", publishedDate: "2020-06-12" },
      { title: "【DYING:Reborn】#2キッチンの恐怖…ビビらせてみろ！脱出ホラゲ！#桐生ココ", url: "https://www.youtube.com/watch?v=BAlZWd4bmM8", publishedDate: "2020-06-19" },
      { title: "【DYING:Reborn】#3 通気口を抜けて…ついに出会うか！？魚男！#桐生ココ", url: "https://www.youtube.com/watch?v=vZ68rrQV0aM", publishedDate: "2020-07-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-421",
    title: "【ガチ恋】桐生ココと田舎町デート。【#NOSTALGIC TRAIN】",
    streamer: "桐生ココ",
    game: "NOSTALGIC TRAIN",
    genre: "other",
    format: "single",
    videos: [
      { title: "【ガチ恋】桐生ココと田舎町デート。【#NOSTALGIC TRAIN】", url: "https://www.youtube.com/watch?v=-5bMrCju9QQ", publishedDate: "2020-06-14" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-422",
    title: "egg is broken. heart is too. 配信まとめ",
    streamer: "桐生ココ",
    game: "egg is broken. heart is too.",
    genre: "action",
    format: "multi",
    videos: [
      { title: "命のたまごを優しく守るゲーム。egg is broken. heart is too.", url: "https://www.youtube.com/watch?v=uRb1MPPz7IQ", publishedDate: "2020-06-27" },
      { title: "【#桐生ココ】卵運搬RTA！！！1時間以内に1面クリア！【egg is broken. heart is too.】", url: "https://www.youtube.com/watch?v=bh78v2Ey_xo", publishedDate: "2020-07-19" },
      { title: "【#桐生ココ】卵運搬RTA！！1時間以内に2面クリア！【egg is broken. heart is too.】", url: "https://www.youtube.com/watch?v=JWNZxuMaZhs", publishedDate: "2020-08-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-423",
    title: "サイコブレイク2 配信まとめ",
    streamer: "桐生ココ",
    game: "サイコブレイク2",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "The Evil Within 2 【精神的恐怖の世界へ】サイコブレイク２", url: "https://www.youtube.com/watch?v=gIqxMwnUtiA", publishedDate: "2020-06-30" },
      { title: "#2 The Evil Within 2 【精神世界へ娘を探すパパ】サイコブレイク２", url: "https://www.youtube.com/watch?v=jox89zWmK5Y", publishedDate: "2020-07-01" },
      { title: "#3 The Evil Within 2 【瞬間移動ジジイを倒せ】サイコブレイク２", url: "https://www.youtube.com/watch?v=UDu93lzNWe4", publishedDate: "2020-07-02" },
      { title: "#4 The Evil Within 2 【変態芸術家を弱らせる】サイコブレイク２", url: "https://www.youtube.com/watch?v=M6VGrK-_KpE", publishedDate: "2020-07-03" },
      { title: "#5 The Evil Within 2 【変態芸術家の次は変態牧師！？】サイコブレイク２", url: "https://www.youtube.com/watch?v=7x87M3lrWgI", publishedDate: "2020-07-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-424",
    title: "【#桐生ココ】謎ホラゲ・・・ぴえん・・・【#PIEN】",
    streamer: "桐生ココ",
    game: "PIEN",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【#桐生ココ】謎ホラゲ・・・ぴえん・・・【#PIEN】", url: "https://www.youtube.com/watch?v=Uqpib8zRGGs", publishedDate: "2020-07-20" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-425",
    title: "和製ホラーゲーム！！Missing Children",
    streamer: "桐生ココ",
    game: "Missing Children",
    genre: "horror",
    format: "single",
    videos: [
      { title: "和製ホラーゲーム！！Missing Children | 行方不明を初見プレイ！VTuber 桐生ココ", url: "https://www.youtube.com/watch?v=DEz6_UnkNPU", publishedDate: "2020-07-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-426",
    title: "Getting Over It 配信まとめ",
    streamer: "桐生ココ",
    game: "Getting Over It",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【#桐生ココ】初めての壺おじ【#Gettingoverit】", url: "https://www.youtube.com/watch?v=9d6ycvo-aJA", publishedDate: "2020-07-23" },
      { title: "【#桐生ココ】２回目の壺おじで難所を超えたる【#Gettingoverit】", url: "https://www.youtube.com/watch?v=dkI3zXpQEgs", publishedDate: "2020-08-06" },
      { title: "【#桐生ココ】ランプ越えたんで壺上層階とか余裕なのですね", url: "https://www.youtube.com/watch?v=ZNMnDD66ux4", publishedDate: "2020-08-11" },
      { title: "THE WORLD'S WORST CLIMBER世界一下手くそな壺おじ#桐生ココ", url: "https://www.youtube.com/watch?v=zH7xnkf8sis", publishedDate: "2020-09-24" },
      { title: "World's WORST CLIMBER: Getting Over It with Benett Foddy 世界一下手くそ壺", url: "https://www.youtube.com/watch?v=YgK2dFBrrDQ", publishedDate: "2020-09-26" },
      { title: "【壺男】BATTLE!!!! VS KANATA　1時間併走バトル【桐生ココ/ホロライブ4期生】", url: "https://www.youtube.com/watch?v=uArytUL2h7c", publishedDate: "2020-10-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-427",
    title: "Minecraft 配信まとめ(なんもわからん)",
    streamer: "桐生ココ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【#桐生ココ】予備知識ゼロからはじめるマイクラ生活！【なんもわからん】", url: "https://www.youtube.com/watch?v=PpxKf7trW9w", publishedDate: "2020-07-24" },
      { title: "【#桐生ココ】なにもわからない初心者のマイクラ【なんもわからん】", url: "https://www.youtube.com/watch?v=mfdrEMOXtJA", publishedDate: "2020-08-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-428",
    title: "雀魂 配信まとめ",
    streamer: "桐生ココ",
    game: "雀魂",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【雀魂】初めての麻雀配信！少しはわかるけど、初めからやってみよう！桐生ココ", url: "https://www.youtube.com/watch?v=69mhTtfhVio", publishedDate: "2020-07-24" },
      { title: "【#桐生ココ】麻雀の役を覚えたい！まったり練習【雀魂】", url: "https://www.youtube.com/watch?v=gnYLxwCkb-k", publishedDate: "2020-07-30" },
      { title: "【#桐生ココ】視聴者参加型！ガチンコ勝負で1位目指す！【雀魂】", url: "https://www.youtube.com/watch?v=7zafxGmwmIo", publishedDate: "2020-08-05" },
      { title: "【#いながわココじ】初心者麻雀！高い点数の役をめざして！【#雀魂】", url: "https://www.youtube.com/watch?v=dAteKWOKTOw", publishedDate: "2020-08-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-429",
    title: "【#桐生ココ】びっくりポイントはもうわかってるぜ夜勤事件【かかってこいや】",
    streamer: "桐生ココ",
    game: "夜勤事件",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【#桐生ココ】びっくりポイントはもうわかってるぜ夜勤事件【かかってこいや】", url: "https://www.youtube.com/watch?v=5FtqR7oRTJA", publishedDate: "2020-07-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-430",
    title: "【#はあココPORTAL2】名作ポータル2！！協力頭脳プレイじゃい！！",
    streamer: "桐生ココ",
    game: "Portal 2",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【#はあココPORTAL2】名作ポータル2！！協力頭脳プレイじゃい！！", url: "https://www.youtube.com/watch?v=CluLRRz4usM", publishedDate: "2020-08-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-431",
    title: "カニノケンカ 配信まとめ",
    streamer: "桐生ココ",
    game: "カニノケンカ",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【#桐生ココ】カニノケンカでガチファイト【大乱闘】", url: "https://www.youtube.com/watch?v=MhDOaynWH8Q", publishedDate: "2020-08-14" },
      { title: "【#カニノケンカ】孤独なカニの本気の戦い・・・！【#桐生ココ】", url: "https://www.youtube.com/watch?v=kNQddErI6Q8", publishedDate: "2020-09-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-432",
    title: "Fall Guys 配信まとめ",
    streamer: "桐生ココ",
    game: "Fall Guys",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【#桐生ココ】Fall Guys初プレイ！", url: "https://www.youtube.com/watch?v=809wiuXtFKY", publishedDate: "2020-08-17" },
      { title: "【#Fall Guys】めんたいココ、TOPへのたび【#桐生ココ】", url: "https://www.youtube.com/watch?v=CjZ6KMULOb4", publishedDate: "2020-08-18" },
      { title: "【#Fall Guys】トップをとりたい！！！二人でだ！【#ロボココ】", url: "https://www.youtube.com/watch?v=UWiFPJr4cO4", publishedDate: "2020-09-01" },
      { title: "【#FallGuys】そろそろ勝利が欲しい！..Am I winning dad?【#桐生ココ】", url: "https://www.youtube.com/watch?v=h6i8Bmvzopc", publishedDate: "2020-09-04" },
      { title: "#FallGuys 1位拝ませろ！I need to win dad【#桐生ココ】", url: "https://www.youtube.com/watch?v=7KHibdKaMWg", publishedDate: "2020-09-15" },
      { title: "FALL GUYS SEASON2！！新しいステージ！？楽しみ！#桐生ココ", url: "https://www.youtube.com/watch?v=FtUri64J4a8", publishedDate: "2020-10-26" },
      { title: "FALL GUYS SEASON3👑新シーズンだ！次こそ優勝！#桐生ココ", url: "https://www.youtube.com/watch?v=5P9skO8lBzE", publishedDate: "2021-01-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-433",
    title: "Mr.President! 配信まとめ",
    streamer: "桐生ココ",
    game: "Mr.President!",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【#MrPresident】SPココ宙を舞う！大統領を守れ！【＃桐生ココ】", url: "https://www.youtube.com/watch?v=QIbt7cMq6Fk", publishedDate: "2020-09-04" },
      { title: "【#MrPresident】SPココが大統領を守る！超難度ステージいくぜ【＃桐生ココ】", url: "https://www.youtube.com/watch?v=ED9Cqc9ZgE8", publishedDate: "2020-09-07" },
      { title: "【#MrPresident】SPココ働く！これが最終ステージか！？【＃桐生ココ】", url: "https://www.youtube.com/watch?v=jwZiLQUjYsE", publishedDate: "2020-09-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-434",
    title: "【#マイエクササイズ】腹筋【#桐生ココ】",
    streamer: "桐生ココ",
    game: "マイエクササイズ",
    genre: "other",
    format: "single",
    videos: [
      { title: "【#マイエクササイズ】腹筋【#桐生ココ】", url: "https://www.youtube.com/watch?v=hOhhba54ALY", publishedDate: "2020-09-10" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-435",
    title: "Craftopia 配信まとめ",
    streamer: "桐生ココ",
    game: "Craftopia",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【#Craftopia】クラフトピア初プレイだ！【#桐生ココ】", url: "https://www.youtube.com/watch?v=f2Vrz8xpi2s", publishedDate: "2020-09-12" },
      { title: "【#Craftopia】クラフトピアで生活！！原始人を卒業したい！【#桐生ココ】", url: "https://www.youtube.com/watch?v=yjFm2qsp3Qg", publishedDate: "2020-09-20" },
      { title: "【#Craftopia】目指せ！神様のいる！？浮島！【#桐生ココ】", url: "https://www.youtube.com/watch?v=qYsOvTwIxpc", publishedDate: "2020-09-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-436",
    title: "WHAT THE GOLF? 配信まとめ",
    streamer: "桐生ココ",
    game: "WHAT THE GOLF?",
    genre: "sports",
    format: "multi",
    videos: [
      { title: "PRO Golf Player COCO ゴルフじゃい！#桐生ココ", url: "https://www.youtube.com/watch?v=5xl_1kbw3Iw", publishedDate: "2020-10-31" },
      { title: "WHAT THE GOLF??? ゴルフとは⛳#桐生ココ", url: "https://www.youtube.com/watch?v=03Hh2HWDoSY", publishedDate: "2020-11-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-437",
    title: "テラリア 配信まとめ",
    streamer: "桐生ココ",
    game: "テラリア",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【Terraria/テラリア】　DIGGGGGGG!!!!　【初プレイ!!】", url: "https://www.youtube.com/watch?v=PHHVa-puhwM", publishedDate: "2020-11-01" },
      { title: "【Terraria/テラリア】IRON DIGGGGGGER", url: "https://www.youtube.com/watch?v=G-l9DHJAbrg", publishedDate: "2020-11-03" },
      { title: "🌳テラリア/Terraria🌳 家🏠完成！？HOME RENOVATION!!", url: "https://www.youtube.com/watch?v=NdQxt14cFs8", publishedDate: "2020-11-08" },
      { title: "🔴Terraria/テラリア🌳　地底探検！掘り師となる⛏#Hololive #桐生ココ", url: "https://www.youtube.com/watch?v=aBB-9XRxJB4", publishedDate: "2020-11-10" },
      { title: "🔴🌳Terraria/テラリア🌳　新しいバイオームを探検だ！", url: "https://www.youtube.com/watch?v=ML3ngBlXDcg", publishedDate: "2020-11-14" },
      { title: "[Terraria] Digging something rare [Deeper!]", url: "https://www.youtube.com/watch?v=qDjKE3HVPJk", publishedDate: "2021-01-04" },
      { title: "[Terraria] A Dungeon Dragon !?", url: "https://www.youtube.com/watch?v=TjsM6kKeP5M", publishedDate: "2021-01-11" },
      { title: "[Terraria] BUZZZZZZZZZZZZZ", url: "https://www.youtube.com/watch?v=quf66yb4Eek", publishedDate: "2021-01-15" },
      { title: "[Terraria] GOING HIGH!!!", url: "https://www.youtube.com/watch?v=WojNYdXH_XE", publishedDate: "2021-01-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-438",
    title: "Among Us 配信まとめ",
    streamer: "桐生ココ",
    game: "Among Us",
    genre: "other",
    format: "multi",
    videos: [
      { title: "AMONG US!!!!!!!! for the first time", url: "https://www.youtube.com/watch?v=3sS2Qa-hGuc", publishedDate: "2020-11-06" },
      { title: "🔴AMONG US IQ3500 PLAY #Hololive #kiryucoco", url: "https://www.youtube.com/watch?v=z7eBFOnLqYY", publishedDate: "2020-11-07" },
      { title: "🔴Among Us 視聴者参加型ガチ対決！VS viewers #桐生ココ#Hololive", url: "https://www.youtube.com/watch?v=fffXpLYlaKY", publishedDate: "2020-11-18" },
      { title: "ホロAMONG US!! 桐生ココ視点", url: "https://www.youtube.com/watch?v=xhIpartjm6c", publishedDate: "2021-03-15" },
      { title: "【#ホロAmongUs】ま　け　ん　ぞ【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=klX-l3hj8jo", publishedDate: "2021-06-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-439",
    title: "Minecraft 配信まとめ(ホロ鯖生活・建築)",
    streamer: "桐生ココ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "🔴MINECRAFT　まじわからないHELP ME", url: "https://www.youtube.com/watch?v=-wz7XS-3n9M", publishedDate: "2020-11-07" },
      { title: "🔴MINECRAFT⛏　ホロ鯖生活　下級者編", url: "https://www.youtube.com/watch?v=f5x3j3PB69U", publishedDate: "2020-11-09" },
      { title: "🔴MINECRAFT ホロ鯖の地下には何がある！？素材集め！", url: "https://www.youtube.com/watch?v=KVlLoCB0XpE", publishedDate: "2020-11-12" },
      { title: "🔴MINECRAFT ネザー探検する！！NETHER? WHAT'S THAT?", url: "https://www.youtube.com/watch?v=-F2f5nNlCH8", publishedDate: "2020-11-17" },
      { title: "🔴MINECRAFT🏠 マイホーム建築・・・！HOME BUILDER COCO⛏️", url: "https://www.youtube.com/watch?v=IM2nIunXUDk", publishedDate: "2020-11-27" },
      { title: "[MINECRAFT] 地下冒険の始まりだ！！[桐生ココ]", url: "https://www.youtube.com/watch?v=yCEzW4MbgIU", publishedDate: "2021-01-08" },
      { title: "【マイクラ】ドット絵に初挑戦！！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=t55zz84TuS4", publishedDate: "2021-03-24" },
      { title: "【マイクラ】巨大ドット絵を建築！！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=eymnX-JI8Zc", publishedDate: "2021-03-25" },
      { title: "【マイクラ】巨大ドット絵を建築！！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=FZj32UQsF8Y", publishedDate: "2021-03-26" },
      { title: "【マイクラ】初めてのドット絵！今日で完成！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=cp7Ycj1PE9I", publishedDate: "2021-03-30" },
      { title: "【マイクラ】巨大建築の準備をまったりしよう！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=lcvSgblcG4A", publishedDate: "2021-04-26" },
      { title: "【マイクラ】はい。【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=DPb638J0oz0", publishedDate: "2021-04-27" },
      { title: "【MINECRAFT】ゆっくり巨大建築しようやぁ【桐生ココ】", url: "https://www.youtube.com/watch?v=GR83g-cXfRI", publishedDate: "2021-05-04" },
      { title: "【MINECRAFT】巨大YAGOO完成目指すんじゃぁあ【桐生ココ】", url: "https://www.youtube.com/watch?v=VtJaDPoagGM", publishedDate: "2021-05-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-440",
    title: "🔴Phasmophobia　初プレイ！#はあココ#Hololive",
    streamer: "桐生ココ",
    game: "Phasmophobia",
    genre: "horror",
    format: "single",
    videos: [
      { title: "🔴Phasmophobia　初プレイ！#はあココ#Hololive", url: "https://www.youtube.com/watch?v=YtTzGMcdwMs", publishedDate: "2020-11-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-441",
    title: "[VISAGE]👻Friday 13th、ホラゲをやらないなんて　#Hololive",
    streamer: "桐生ココ",
    game: "Visage",
    genre: "horror",
    format: "single",
    videos: [
      { title: "[VISAGE]👻Friday 13th、ホラゲをやらないなんて　#Hololive", url: "https://www.youtube.com/watch?v=fDQpvy5pH8k", publishedDate: "2020-11-14" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-442",
    title: "【ホラーゲーム】DAT HOUSE ON THE HILL 【#桐生ココ】",
    streamer: "桐生ココ",
    game: "MISTS OF AIDEN",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【ホラーゲーム】DAT HOUSE ON THE HILL 【#桐生ココ】", url: "https://www.youtube.com/watch?v=na11tWnBVHU", publishedDate: "2020-12-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-443",
    title: "[7days to die] かかってこい超難関クエスト！ [桐生ココ]",
    streamer: "桐生ココ",
    game: "7 Days to Die",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "[7days to die] かかってこい超難関クエスト！ [桐生ココ]", url: "https://www.youtube.com/watch?v=jognpOE6BVw", publishedDate: "2020-12-27" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-444",
    title: "龍が如く4 伝説を継ぐもの 配信まとめ(近代麻雀玄武杯)",
    streamer: "桐生ココ",
    game: "龍が如く4 伝説を継ぐもの",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【初心者雀士ココ】近代麻雀玄武杯、優勝する【龍が如く4©SEGA】", url: "https://www.youtube.com/watch?v=0vPy9nkf8l4", publishedDate: "2021-01-12" },
      { title: "【初心者雀士ココ】近代麻雀玄武杯、1位とるまでやめられない【龍が如く4©SEGA】", url: "https://www.youtube.com/watch?v=_vZSOSkOuyg", publishedDate: "2021-01-21" }
    ],
    note: "再生リスト未収録の別企画(近代麻雀玄武杯)の補完登録",
    addedDate: "2026-11-27",
    separateSeriesFrom: "holo-kiryucoco-04",
    separateSeriesReason: "本編(#1〜#8の再生リスト)とは別の、作中麻雀「近代麻雀玄武杯」だけを遊ぶ企画。収録IDと照合し未収録",
    playlistCheckedAt: "2026-11-26"
  },
  {
    id: "single-445",
    title: "Minecraft 配信まとめ(指示厨クラフト)",
    streamer: "桐生ココ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "コメントの指示に2時間絶対服従したらこうなった【#桐生ココ】", url: "https://www.youtube.com/watch?v=aSDdkqpPsdE", publishedDate: "2021-01-30" },
      { title: "【マイクラ】3時間コメントの指示だけで動いたらどこまでいける⁉【指示クラ】", url: "https://www.youtube.com/watch?v=SyyEyLSCL64", publishedDate: "2021-01-30" },
      { title: "MINECRAFT FOR BACKSEATERS [指示厨クラフト]", url: "https://www.youtube.com/watch?v=T0MFrKxRdKo", publishedDate: "2021-02-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-446",
    title: "🔴SUPERLIMINAL♙ 桐生ココ/ホロライブ",
    streamer: "桐生ココ",
    game: "Superliminal",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "🔴SUPERLIMINAL♙ 桐生ココ/ホロライブ", url: "https://www.youtube.com/watch?v=E3M6nvk_hO0", publishedDate: "2021-02-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-447",
    title: "Minecraft 配信まとめ(うさ建)",
    streamer: "桐生ココ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "[マイクラ]うさ建⛏️初出勤✨My First day at WERK⛏️[桐生ココ]", url: "https://www.youtube.com/watch?v=Ezs9kJI8f90", publishedDate: "2021-02-24" },
      { title: "[マイクラ]うさ建⛏️続・地下労働⛏️[桐生ココ]", url: "https://www.youtube.com/watch?v=SerXt3Xk250", publishedDate: "2021-03-09" },
      { title: "【マイクラ】うさ建新入社員の便所労働【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=cS-p7qaayGE", publishedDate: "2021-04-06" },
      { title: "【マイクラ】寝ながら　さぎょ　おしずかに", url: "https://www.youtube.com/watch?v=4LQLRQPuZMM", publishedDate: "2021-04-18" },
      { title: "【マイクラ】うさ建出勤！べんじょ！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=AJK9MVMVP_s", publishedDate: "2021-05-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-448",
    title: "スーパーマリオブラザーズ 配信まとめ",
    streamer: "桐生ココ",
    game: "スーパーマリオブラザーズ",
    genre: "action",
    format: "multi",
    videos: [
      { title: "MY FIRST EVER MARIO🍄マジガチ初見マリオ【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=WOoQzNWaqTY", publishedDate: "2021-02-28" },
      { title: "初見マリオだけどWORLD2を乗り越えたい【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=3haunPebls8", publishedDate: "2021-03-02" },
      { title: "【マリオ】４面クリア目指すんだ！！桐生ココ/ホロライブ", url: "https://www.youtube.com/watch?v=69ZUKNoN_Eo", publishedDate: "2021-04-04" },
      { title: "【マリオ】6面クリアやるぞぉぉぉぉ！！桐生ココ/ホロライブ", url: "https://www.youtube.com/watch?v=MuLHTdfUjiU", publishedDate: "2021-04-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-449",
    title: "【龍が如く7インターナショナル】本日発売！早速プレイしてみる！【桐生ココ/ホロライブ】",
    streamer: "桐生ココ",
    game: "龍が如く7 光と闇の行方",
    genre: "rpg",
    format: "single",
    videos: [
      { title: "【龍が如く7インターナショナル】本日発売！早速プレイしてみる！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=Aj11HLWkKg0", publishedDate: "2021-03-03" }
    ],
    note: "本人の再生リスト「桐生ココが如く！龍が如く７！！」未収録分の補完登録",
    addedDate: "2026-11-27",
    separateSeriesFrom: "holo-kiryucoco-06,holo-kiryucoco-10",
    separateSeriesReason: "インターナショナル版の発売日配信。再生リスト2件の収録IDと照合し未収録(次の回は holo-kiryucoco-06 に収録)",
    playlistCheckedAt: "2026-11-26"
  },
  {
    id: "single-450",
    title: "マリオカート8 デラックス 配信まとめ",
    streamer: "桐生ココ",
    game: "マリオカート8 デラックス",
    genre: "racing",
    format: "multi",
    videos: [
      { title: "【マリオカート8DX】はじめてだから姫プしろ【視聴者参加型】桐生ココ", url: "https://www.youtube.com/watch?v=-hvLAbkJYAU", publishedDate: "2021-03-09" },
      { title: "みんなが頑張って私を1位にするマリオカート8DX", url: "https://www.youtube.com/watch?v=oteljbr-jUs", publishedDate: "2021-03-13" },
      { title: "【マリオカート8DX】視聴者参加型！3位以内目指す！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=_bpxBguuIEs", publishedDate: "2021-05-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-451",
    title: "ウマ娘 プリティーダービー 配信まとめ",
    streamer: "桐生ココ",
    game: "ウマ娘 プリティーダービー",
    genre: "sim",
    format: "multi",
    videos: [
      { title: "初心者ドラゴン娘、ウマ娘トレーナーデビュー！！！", url: "https://www.youtube.com/watch?v=EmBycwxevI8", publishedDate: "2021-03-14" },
      { title: "【ミホノブルボン】ミ゛ホ゛ノ゛フ゛ル゛ホ゛ン゛ッ【ミホノブルボン】", url: "https://www.youtube.com/watch?v=sr4iFhvz5Ls", publishedDate: "2021-03-19" },
      { title: "【ウマ娘】ナリタブライアンを神引き＆初育成！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=sZSt0B7PaqQ", publishedDate: "2021-05-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-452",
    title: "【空気読み。３】あ～読めますね、手に取るように読めます【桐生ココ】",
    streamer: "桐生ココ",
    game: "みんなで空気読み。3",
    genre: "other",
    format: "single",
    videos: [
      { title: "【空気読み。３】あ～読めますね、手に取るように読めます【桐生ココ】", url: "https://www.youtube.com/watch?v=BfUMvLAN-a8", publishedDate: "2021-03-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-453",
    title: "モンスターハンターライズ 配信まとめ",
    streamer: "桐生ココ",
    game: "モンスターハンターライズ",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【 MONSTER HUNTER RISE 】太古のハンター蘇る【 桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=qGVmLyBo2HI", publishedDate: "2021-03-26" },
      { title: "【モンハンRISE】コラボに向けて古の知識を更新せよ！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=gpsAazLejEY", publishedDate: "2021-04-06" },
      { title: "【Monster Hunter RISE】いにしえプレイ更新中【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=MI2viqJb9us", publishedDate: "2021-04-08" },
      { title: "【モンハンRISE】里クエガンガンすすめる！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=L8Q4PfhDIlA", publishedDate: "2021-04-09" },
      { title: "【モンハンRISE】最終学歴MHP3のいにしえプレイ【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=RtY7ayP-n3M", publishedDate: "2021-04-11" },
      { title: "【モンハンライズ】オフ狩り行こうぜ！！！！【桐生ココ/白上フブキ/アキロゼ/角巻わため】", url: "https://www.youtube.com/watch?v=MgyBFCj-XBU", publishedDate: "2021-04-13" },
      { title: "【モンハンライズ】上位モンスターきたあああ【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=fXmJlXeMdXM", publishedDate: "2021-04-13" },
      { title: "【モンハンライズ】上位装備がないときつい【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=X4w883zT8Js", publishedDate: "2021-04-15" },
      { title: "【モンハンライズ】目指せ全身上位装備！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=EG1N7RqOhQA", publishedDate: "2021-04-16" },
      { title: "【かなココ】上位モンスター狩りに行こうぜ！【ししらみ】", url: "https://www.youtube.com/watch?v=slHzt7mCLY8", publishedDate: "2021-04-20" },
      { title: "【モンハンライズ】強く、なる！【ノエココかなるし】", url: "https://www.youtube.com/watch?v=20d7-LNaqcY", publishedDate: "2021-04-21" },
      { title: "【モンハンライズ】★7チャレンジだぁ！！！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=7LIs0PjbT4g", publishedDate: "2021-04-28" },
      { title: "【モンハンライズ】アプデ後初プレイ★HR上げたい【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=IBNuaGdlJzE", publishedDate: "2021-05-01" },
      { title: "【モンハンライズ】急務！コラボまでにHRを上げろ！！", url: "https://www.youtube.com/watch?v=7qbGxzHCJAQ", publishedDate: "2021-05-02" },
      { title: "【かなココししラミ】みんなでたのしく！【桐生ココ視点】", url: "https://www.youtube.com/watch?v=EXOXmwVpu64", publishedDate: "2021-05-03" },
      { title: "【モンハンライズ】4期生みんなで狩りだぁ【桐生ココ視点】", url: "https://www.youtube.com/watch?v=N264SgsxeX0", publishedDate: "2021-05-05" },
      { title: "【モンハンライズ】アプデきた！超初見バルファルク狩りじゃ！！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=v8g_rPCaaic", publishedDate: "2021-05-30" },
      { title: "【モンハンライズ】#かなココとモンハン　視聴者参加型狩り！【桐生ココ/天音かなた】", url: "https://www.youtube.com/watch?v=eowuilXIdGo", publishedDate: "2021-06-01" },
      { title: "【モンハンライズ】狩りだ狩りだ狩りだーー！【#バカタレドラゴンズ】", url: "https://www.youtube.com/watch?v=0Rm8uKYa51w", publishedDate: "2021-06-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-454",
    title: "影廊 配信まとめ",
    streamer: "桐生ココ",
    game: "影廊",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【影廊】逃げろ！！！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=3ZBATHjvnK8", publishedDate: "2021-04-09" },
      { title: "【影廊】逃　 げ　 る【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=Az2PjLiGLH4", publishedDate: "2021-04-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-455",
    title: "slither.io 配信まとめ",
    streamer: "桐生ココ",
    game: "slither.io",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【slither.io】初めてのミミズびよーーーーーーーーん【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=p33MZpAIfAA", publishedDate: "2021-05-08" },
      { title: "【slither.io】へたくそミミズ道🐉長さ1万耐久【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=h0spe3scsOM", publishedDate: "2021-05-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-456",
    title: "あつまれ どうぶつの森 配信まとめ",
    streamer: "桐生ココ",
    game: "あつまれ どうぶつの森",
    genre: "sim",
    format: "multi",
    videos: [
      { title: "【あつまれどうぶつの森】初めての無人島？生活！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=hgIhAh72zJs", publishedDate: "2021-05-17" },
      { title: "【あつまれどうぶつの森】今日で5000マイル返済ッ！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=H6S4Jr2oA2A", publishedDate: "2021-05-18" },
      { title: "【あつまれどうぶつの森】マイホームでさらに借金生活ぅぅ【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=ShtOgoWj7_4", publishedDate: "2021-05-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-457",
    title: "【犬鳴トンネル】げぼこわホラゲ【桐生ココ/ホロライブ】",
    streamer: "桐生ココ",
    game: "犬鳴トンネル",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【犬鳴トンネル】げぼこわホラゲ【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=PV8s0vkBvNM", publishedDate: "2021-05-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-458",
    title: "【君・・・】マッチングアプリで出会い厨してみた【写真と違わない？】桐生ココ",
    streamer: "桐生ココ",
    game: "マッチングアプリで出会い厨してみた",
    genre: "other",
    format: "single",
    videos: [
      { title: "【君・・・】マッチングアプリで出会い厨してみた【写真と違わない？】桐生ココ", url: "https://www.youtube.com/watch?v=ulEXGKj4ioI", publishedDate: "2021-05-29" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-459",
    title: "Minecraft 配信まとめ(うさ建夏祭り2021)",
    streamer: "桐生ココ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【マイクラ】ウサ建夏祭りの準備をしなきゃぁ！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=2ds6W8tK3Ns", publishedDate: "2021-06-03" },
      { title: "【Minecraft】ウサ建屋台🍉初めての旗づくり！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=jS3AsDT0M7Q", publishedDate: "2021-06-05" },
      { title: "【マイクラ】高みの見物台をスピード作成！ #うさ建ステージリレー【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=4U8bLa6egiU", publishedDate: "2021-06-24" },
      { title: "【マイクラ】#うさ建夏祭り 何も考えずに楽しもう！【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=a_Z5MobpBJo", publishedDate: "2021-06-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-460",
    title: "いただきストリート ドラゴンクエスト&ファイナルファンタジー 30th ANNIVERSARY 配信まとめ",
    streamer: "桐生ココ",
    game: "いただきストリート ドラゴンクエスト&ファイナルファンタジー 30th ANNIVERSARY",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【いただきストリートDQ＆FF】わちゃわちゃ資産争奪戦！【#アキるしかなココ】", url: "https://www.youtube.com/watch?v=IpeQYlRdDko", publishedDate: "2021-06-07" },
      { title: "【いただきストリートDQ＆FF】覚悟ッ！🎲破産覚悟のガチぼこ再戦！💰【#アキるしかなココ】", url: "https://www.youtube.com/watch?v=jB48OrSwapc", publishedDate: "2021-06-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-461",
    title: "Minecraft 配信まとめ(4期生ピクセルアート)",
    streamer: "桐生ココ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【マイクラ】4期生ピクセルアート！💗思い出を作ろう💗【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=tzXmZIEfJn4", publishedDate: "2021-06-10" },
      { title: "【マイクラ】4期生ピクセル作り💗わためぇ💗【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=_cv1CwIkGxQ", publishedDate: "2021-06-14" },
      { title: "【マイクラ】思い出のピクセルアートすすめましょ【桐生ココ/ホロライブ】", url: "https://www.youtube.com/watch?v=Hax9u8qPpB8", publishedDate: "2021-06-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-462",
    title: "【Quest Rooms】死のゲームのはじまりだぜ💩【#バカタレドラゴンズ】",
    streamer: "桐生ココ",
    game: "Quest Rooms",
    genre: "action",
    format: "single",
    videos: [
      { title: "【Quest Rooms】死のゲームのはじまりだぜ💩【#バカタレドラゴンズ】", url: "https://www.youtube.com/watch?v=DoJbyF_mb8M", publishedDate: "2021-06-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-463",
    title: "【スーパーボンバーマンRオンライン】戦じゃぁ！オラオラオラ～💣【#バカタレドラゴンズ】",
    streamer: "桐生ココ",
    game: "ボンバーマン R Online",
    genre: "action",
    format: "single",
    videos: [
      { title: "【スーパーボンバーマンRオンライン】戦じゃぁ！オラオラオラ～💣【#バカタレドラゴンズ】", url: "https://www.youtube.com/watch?v=stromNFvVIQ", publishedDate: "2021-06-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-464",
    title: "【マイクラ】最後の4期コラボ🐉楽しもう！【＃ほろふぉーす】",
    streamer: "桐生ココ",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【マイクラ】最後の4期コラボ🐉楽しもう！【＃ほろふぉーす】", url: "https://www.youtube.com/watch?v=3McazDzNuO4", publishedDate: "2021-07-01" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-27"
  },
  {
    id: "single-465",
    title: "マリオカート8 デラックス 配信まとめ",
    streamer: "湊あくあ",
    game: "マリオカート8 デラックス",
    genre: "racing",
    format: "multi",
    videos: [
      { title: "【鬼畜】キノコが出るたびにテンションが上がるマリオカート8 with えーちゃん", url: "https://www.youtube.com/watch?v=mj9-GDUwDuk", publishedDate: "2018-12-31" },
      { title: "【耐久】マリオカート8DXで『２連続１位』取れるまで終われない！【湊あくあ/絶対優勝卍】", url: "https://www.youtube.com/watch?v=GW_-YuCQCDE", publishedDate: "2019-11-10" },
      { title: "【 #ホロライブ杯 】目指すは『優勝』、ただそれだけ！【湊あくあ/絶対優勝卍】", url: "https://www.youtube.com/watch?v=23y5h8kQsv8", publishedDate: "2019-11-10" },
      { title: "【神回？】１位の時以外しゃべれないマリオカート8DX【湊あくあ/卍解】", url: "https://www.youtube.com/watch?v=uEZUH76Y32s", publishedDate: "2019-12-08" },
      { title: "【決戦】行くぞ！一位の時以外しゃべれないマリオカート８DXだ！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=bRSiYWNsdpk", publishedDate: "2020-04-03" },
      { title: "【マリオカート8DX】湊あくあ杯開催！私に勝てる人おるうう？？（）【視聴者参加型】", url: "https://www.youtube.com/watch?v=PuCcwoQIM-I", publishedDate: "2020-08-06" },
      { title: "【マリオカート8DX】一位以外だと・・顔が・・おっきくなってしまうらしいッ・・！", url: "https://www.youtube.com/watch?v=EH2ng9Hxsqc", publishedDate: "2020-09-30" },
      { title: "【マリオカート8DX】第一回湊あくあコソ練選手権会場【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=pxzwceVuLk4", publishedDate: "2022-01-05" },
      { title: "【#ホロお正月CUP2022】予選Bブロック！つよ杯いくぞ！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=T0W2zNs8-Ns", publishedDate: "2022-01-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-466",
    title: "【 #ムングラ 】帰ってきた幻の四人組！今度はオフコラボで暴れまくる！【マリオパーティー】",
    streamer: "湊あくあ",
    game: "スーパー マリオパーティ",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 #ムングラ 】帰ってきた幻の四人組！今度はオフコラボで暴れまくる！【マリオパーティー】", url: "https://www.youtube.com/watch?v=ssc5UsitGQo", publishedDate: "2020-01-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-467",
    title: "【夜勤事件】クリア耐久！流行りに乗り遅れたメイド、それでも見てくれますか・・？【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "夜勤事件",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【夜勤事件】クリア耐久！流行りに乗り遅れたメイド、それでも見てくれますか・・？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=qFOafAWSrSw", publishedDate: "2020-03-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-468",
    title: "あつまれ どうぶつの森 配信まとめ(魚図鑑コンプ耐久)",
    streamer: "湊あくあ",
    game: "あつまれ どうぶつの森",
    genre: "sim",
    format: "multi",
    videos: [
      { title: "【あつ森🌲】徹夜確定？魚図鑑🐡全種類コンプリートするまで眠れない生放送！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=o7i-07_wQpI", publishedDate: "2020-03-21" },
      { title: "【あつ森🌲】12時間確定☆魚図鑑🐡全種類コンプリートするまで眠れない生放送！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=_ejOOQ-Tbnk", publishedDate: "2020-03-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-469",
    title: "あつまれ どうぶつの森 配信まとめ(リスナーの島訪問)",
    streamer: "湊あくあ",
    game: "あつまれ どうぶつの森",
    genre: "sim",
    format: "multi",
    videos: [
      { title: "【企画】島求む！リスナーさんの自慢の島に遊びにいく生放送！！！", url: "https://www.youtube.com/watch?v=C1Mp0SKSmj0", publishedDate: "2020-03-28" },
      { title: "【視聴者参加型】あつ森🌳リスナーさんの島に遊びにいっちゃうぞ☆【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=PmKonidlvlQ", publishedDate: "2020-03-31" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-470",
    title: "大乱闘スマッシュブラザーズ SPECIAL 配信まとめ",
    streamer: "湊あくあ",
    game: "大乱闘スマッシュブラザーズ SPECIAL",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【復活のスマブラSP】VS視聴者『40連戦』全員まとめてかかってこい！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=Ajnxmj0GcoM", publishedDate: "2020-05-24" },
      { title: "【スマブラSP】地 獄 の １ ０ ０ 人 組 手 【かかってこい】", url: "https://www.youtube.com/watch?v=sNY_e8_u-nk", publishedDate: "2020-08-05" },
      { title: "【負けたら即終了】スマブラ！修行してきたので絶対に負けません。【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=I5ohnxw-hnk", publishedDate: "2020-10-02" },
      { title: "【スマブラSP】スティーブ参戦！緊急！湊あくあ杯開催だああ！！【視聴者参加型】", url: "https://www.youtube.com/watch?v=c3D4CHDd5Yo", publishedDate: "2020-10-14" },
      { title: "【スマブラSP】視聴者参加型！強くなった私に勝てる人おる～？？？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=rxRfGL7lAro", publishedDate: "2020-11-07" },
      { title: "【Super Smash Bros】視聴者参加型！『VIP』の私にかかってこい！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=LgXrX_TgQ2k", publishedDate: "2020-12-12" },
      { title: "【スマブラSP】ついに来た！新キャラ『セフィロス』でVIP目指すっ！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=Go2JRGbhlE0", publishedDate: "2020-12-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-471",
    title: "【放送事故】ぴえん【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "PIEN",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【放送事故】ぴえん【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=sIZZdz0F2Gw", publishedDate: "2020-06-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-472",
    title: "【 #あくあマリンの絆 】負けるたびに体が消えていく・・！？『真・闇のゲーム』開戦！【どうぶつタワーバトル】",
    streamer: "湊あくあ",
    game: "どうぶつタワーバトル",
    genre: "other",
    format: "single",
    videos: [
      { title: "【 #あくあマリンの絆 】負けるたびに体が消えていく・・！？『真・闇のゲーム』開戦！【どうぶつタワーバトル】", url: "https://www.youtube.com/watch?v=O0YlcpHc6bU", publishedDate: "2020-07-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-473",
    title: "【負けない】今話題の！ロリダークソウルをクリアまで！！【Little Witch Nobeta/湊あくあ】",
    streamer: "湊あくあ",
    game: "Little Witch Nobeta",
    genre: "action",
    format: "single",
    videos: [
      { title: "【負けない】今話題の！ロリダークソウルをクリアまで！！【Little Witch Nobeta/湊あくあ】", url: "https://www.youtube.com/watch?v=J-qsc-0_aUQ", publishedDate: "2020-07-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-474",
    title: "【 #ホロARK探検隊 】 復 活 の A R K 【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "ARK: Survival Evolved",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【 #ホロARK探検隊 】 復 活 の A R K 【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=3ileSPonDXI", publishedDate: "2020-07-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-475",
    title: "Getting Over It 配信まとめ",
    streamer: "湊あくあ",
    game: "Getting Over It",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【壺男RTA】１０分でクリアしたい人生だった【一日目】", url: "https://www.youtube.com/watch?v=0I4GalfuhDo", publishedDate: "2020-07-19" },
      { title: "【#壺男RTAちゃれんじっ】私の山登りを見てほしい。【​Day 2】", url: "https://www.youtube.com/watch?v=Rp0RXltfPgA", publishedDate: "2020-07-20" },
      { title: "【#壺男RTAちゃれんじっ】 覚 醒 の 日【​Day 3】", url: "https://www.youtube.com/watch?v=EOuSsjNs7ko", publishedDate: "2020-07-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-476",
    title: "slither.io 配信まとめ",
    streamer: "湊あくあ",
    game: "slither.io",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【Slither.io】世界一位です。（予言）", url: "https://www.youtube.com/watch?v=bj7AUQGm0D8", publishedDate: "2020-07-20" },
      { title: "【世界一位】このゲームには必勝法がある【Slither.io】", url: "https://www.youtube.com/watch?v=ug-J1RPVK6k", publishedDate: "2020-07-30" },
      { title: "【slither.io】深夜ゲリラ！みてみて！私がミミズ界のNo.1！！（願望）【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=16-RbPbKruw", publishedDate: "2020-11-10" },
      { title: "【slither.io】I AM MIMIZU!!!!No.1になる!!!!!!!!!!【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=fCJPjgYH0V0", publishedDate: "2020-11-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-477",
    title: "【雀魂】『人生初役満』or『+15万点』するまで終われない麻雀部",
    streamer: "湊あくあ",
    game: "雀魂",
    genre: "other",
    format: "single",
    videos: [
      { title: "【雀魂】『人生初役満』or『+15万点』するまで終われない麻雀部", url: "https://www.youtube.com/watch?v=dI_ND573rKM", publishedDate: "2020-07-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-478",
    title: "【報告】隠しごとを叫びきったら即終了【休むな！８分音符ちゃん】",
    streamer: "湊あくあ",
    game: "休むな！8分音符ちゃん",
    genre: "action",
    format: "single",
    videos: [
      { title: "【報告】隠しごとを叫びきったら即終了【休むな！８分音符ちゃん】", url: "https://www.youtube.com/watch?v=UVZH-x8jpyQ", publishedDate: "2020-07-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-479",
    title: "影廊 配信まとめ",
    streamer: "湊あくあ",
    game: "影廊",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "感謝と涙のホラーゲーム", url: "https://www.youtube.com/watch?v=7kGw1NU9a58", publishedDate: "2020-07-23" },
      { title: "【#湊あくあ24h最終回】極限状態…。突発ホラーでラストまで走り抜ける！", url: "https://www.youtube.com/watch?v=kmdHuz0fu08", publishedDate: "2020-08-09" },
      { title: "【耐久】影廊クリアするまで終われない【湊あくあ/紫咲シオン】", url: "https://www.youtube.com/watch?v=C_GoaHrPVWc", publishedDate: "2020-09-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-480",
    title: "【幽霊列車】う゛あ゛あ゛あ゛あ゛あ゛【in本社スタジオ】",
    streamer: "湊あくあ",
    game: "幽霊列車",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【幽霊列車】う゛あ゛あ゛あ゛あ゛あ゛【in本社スタジオ】", url: "https://www.youtube.com/watch?v=I5sAMerT5to", publishedDate: "2020-07-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-481",
    title: "【The Elder Scrolls V: Skyrim】完全初見！メイド、冒険の旅に出る！",
    streamer: "湊あくあ",
    game: "The Elder Scrolls V: Skyrim",
    genre: "rpg",
    format: "single",
    videos: [
      { title: "【The Elder Scrolls V: Skyrim】完全初見！メイド、冒険の旅に出る！", url: "https://www.youtube.com/watch?v=hcu8HMk-Zro", publishedDate: "2020-07-31" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-482",
    title: "Jump King 配信まとめ",
    streamer: "湊あくあ",
    game: "Jump King",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【Jump King】ク リ ア 耐 久 ｜最 強 の 鬼 畜 ゲ ー ム", url: "https://www.youtube.com/watch?v=qFcisTLgkMY", publishedDate: "2020-08-01" },
      { title: "【Jump King】ク リ ア 耐 久 ｜最 強 の 鬼 畜 ゲ ー ム 【二枠目】", url: "https://www.youtube.com/watch?v=E0ptngGsd04", publishedDate: "2020-08-01" },
      { title: "【Jump King】執 念 で ク リ ア を 目 指 す  | リ ベ ン ジ 【三枠目】", url: "https://www.youtube.com/watch?v=vnvny8RdU6U", publishedDate: "2020-08-02" },
      { title: "【耐久】Jump King｜今日こそ絶対にクリアしてみせる！", url: "https://www.youtube.com/watch?v=It9gNijCFWM", publishedDate: "2020-08-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-483",
    title: "【空気読み】Japanese 空気めっちゃ読める陰キャ 【湊あくあ】",
    streamer: "湊あくあ",
    game: "空気読み。",
    genre: "other",
    format: "single",
    videos: [
      { title: "【空気読み】Japanese 空気めっちゃ読める陰キャ 【湊あくあ】", url: "https://www.youtube.com/watch?v=OCS2aYnErMo", publishedDate: "2020-08-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-484",
    title: "世界のアソビ大全51 配信まとめ",
    streamer: "湊あくあ",
    game: "世界のアソビ大全51",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【アソビ大全】はしゃげ！深夜、それは私たち『大人』の時間・・・・。【#湊あくあ24h】", url: "https://www.youtube.com/watch?v=PF5BjcnHrJU", publishedDate: "2020-08-09" },
      { title: "【闇のゲーム】負ける度に体が消えていく地獄のアソビ大全【負けない】", url: "https://www.youtube.com/watch?v=RwNZbBbGM50", publishedDate: "2020-08-11" },
      { title: "【突発コラボ】あくあマリンの絆？アソビ大全にそんなものはないんだよ！！【湊あくあ/宝鐘マリン】", url: "https://www.youtube.com/watch?v=dADPFSV_f-k", publishedDate: "2020-08-13" },
      { title: "【#あくおか真剣勝負】デートをかけた本気の戦い【湊あくあ/猫又おかゆ】", url: "https://www.youtube.com/watch?v=4cWokwztucQ", publishedDate: "2023-04-26" },
      { title: "【五目並べ】全CPUに勝つまで終われないアソビ大全【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=E7u-PRMlZV8", publishedDate: "2024-06-18" },
      { title: "【凸待ち】あの～・・・こんちは～・・・アソビ大全しませんか・・・？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=ojb5M_S77vY", publishedDate: "2024-08-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-485",
    title: "ゼルダの伝説 時のオカリナ 配信まとめ",
    streamer: "湊あくあ",
    game: "ゼルダの伝説 時のオカリナ",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【ゼルダの伝説 時のオカリナ】完全初見！失われた世界を救う！この剣で！【お盆特別企画】", url: "https://www.youtube.com/watch?v=Fmn3VdPdzR4", publishedDate: "2020-08-13" },
      { title: "【ゼルダの伝説 時のオカリナ】完全初見！どこまでも行こう！この世界を救うんだ！", url: "https://www.youtube.com/watch?v=cmhIABgimTs", publishedDate: "2020-08-14" },
      { title: "【ゼルダの伝説 時のオカリナ】完全初見！ついに時の神殿へ！今日、世界救います。", url: "https://www.youtube.com/watch?v=dvNJcR2Ow6A", publishedDate: "2020-08-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-486",
    title: "Fall Guys 配信まとめ",
    streamer: "湊あくあ",
    game: "Fall Guys",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【Fall Guys】絶対に一位になる！！超最新ふにゃふにゃバトロワ！！【湊あくあ】", url: "https://www.youtube.com/watch?v=hvez5OoZ_FA", publishedDate: "2020-08-13" },
      { title: "【FallGuys】大乱闘！？一位になるまで終わらない！負けない！！【湊あくあ】", url: "https://www.youtube.com/watch?v=G78DLSUPG_M", publishedDate: "2020-08-18" },
      { title: "【FallGuys】制限時間は３時間！チャンピオン取りまくるぞおおお！！", url: "https://www.youtube.com/watch?v=snh4iou-dfM", publishedDate: "2020-08-18" },
      { title: "【FallGuys】負けたら即罰ゲーム！？自らを追い込んで強くなれ！地獄の激辛バトル🔥", url: "https://www.youtube.com/watch?v=tpPlNHgfUdk", publishedDate: "2020-09-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-487",
    title: "【夏の終わり】新居とうちゃーーく！……え？ここ…事故物件…？【恐怖の始まり】",
    streamer: "湊あくあ",
    game: "事故物件",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【夏の終わり】新居とうちゃーーく！……え？ここ…事故物件…？【恐怖の始まり】", url: "https://www.youtube.com/watch?v=8KZwT1JOkJ4", publishedDate: "2020-08-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-488",
    title: "リングフィットアドベンチャー 配信まとめ",
    streamer: "湊あくあ",
    game: "リングフィットアドベンチャー",
    genre: "sports",
    format: "multi",
    videos: [
      { title: "【3Dコラボ】初コラボでガチバトル！？真の筋肉マスターはこの私だ！【白銀ノエル/湊あくあ/リングフィットアドベンチャー】", url: "https://www.youtube.com/watch?v=hOleS05Au9c", publishedDate: "2020-01-06" },
      { title: "【 #走れあくあ 】チャンネル５０万人達成を目指して１時間っ！走り続けるんだ！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=o41aBPpm8nQ", publishedDate: "2020-05-30" },
      { title: "【リングフィット】べ、別に…。運動とか？全然？よゆうですけど…っ！？", url: "https://www.youtube.com/watch?v=_nMtyqzdqkY", publishedDate: "2020-09-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-489",
    title: "【オフコラボ】笑ったら即終了するMr.President!【湊あくあ/紫咲シオン】",
    streamer: "湊あくあ",
    game: "Mr.President!",
    genre: "action",
    format: "single",
    videos: [
      { title: "【オフコラボ】笑ったら即終了するMr.President!【湊あくあ/紫咲シオン】", url: "https://www.youtube.com/watch?v=L5QeVNaER_E", publishedDate: "2020-09-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-490",
    title: "【Dark Deception】ゲリラっ！逃げきれっ！！追いかけてくる恐怖からっ・・！！【湊あくあ】",
    streamer: "湊あくあ",
    game: "Dark Deception",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【Dark Deception】ゲリラっ！逃げきれっ！！追いかけてくる恐怖からっ・・！！【湊あくあ】", url: "https://www.youtube.com/watch?v=8kxthB-jp_Y", publishedDate: "2020-09-25" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-491",
    title: "スーパーマリオブラザーズ35 配信まとめ",
    streamer: "湊あくあ",
    game: "スーパーマリオブラザーズ35",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【SUPER MARIO BROS. 35】新作マリオはまさかのバトロワ！？目指すのは一位のみ！！【Sランクの女】", url: "https://www.youtube.com/watch?v=GGS4USXd8Ag", publishedDate: "2020-10-01" },
      { title: "【SUPER MARIO BROS.35】「一位」以外で即終了！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=gcA2KNNYt5g", publishedDate: "2020-10-13" },
      { title: "【SUPER MARIO BROS.35】超ゲリラ！「一位」以外で即終了！【#湊あくあ生放送】", url: "https://www.youtube.com/watch?v=gv-jqlJ6UUI", publishedDate: "2020-10-14" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-492",
    title: "大乱闘スマッシュブラザーズ SPECIAL 配信まとめ(VIPちゃれんじ)",
    streamer: "湊あくあ",
    game: "大乱闘スマッシュブラザーズ SPECIAL",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【スマブラSP】私と！マイクラと！人生初のVIPの景色！！【目指して一日目】", url: "https://www.youtube.com/watch?v=hn0zlzVoGJk", publishedDate: "2020-10-15" },
      { title: "【スマブラSP】修行してきた！心も体もエンダーマン！！【VIPちゃれんじ2日目】", url: "https://www.youtube.com/watch?v=Mo6aKZrIeuI", publishedDate: "2020-10-27" },
      { title: "【スマブラSP】あくあクラウドで本気でVIPいく！【VIPちゃれんじ3日目】", url: "https://www.youtube.com/watch?v=78_zDeMaz7w", publishedDate: "2020-11-03" },
      { title: "【スマブラSP】ガチ耐久！『VIP』になるまでおわらないいいい！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=w5XB0tXLsng", publishedDate: "2020-11-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-493",
    title: "【ママにゲーム隠された】おかあさーーん！？ママ～～！？！ママ～～～！！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "ママにゲーム隠された",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【ママにゲーム隠された】おかあさーーん！？ママ～～！？！ママ～～～！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=HEltoOx5Y3U", publishedDate: "2020-10-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-494",
    title: "Among Us 配信まとめ",
    streamer: "湊あくあ",
    game: "Among Us",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【#雑ホロAmongUs】最強はこの私！宇 宙 人 狼 開 催 !!【湊あくあ視点/ホロライブ】", url: "https://www.youtube.com/watch?v=1PkWVn_p4TQ", publishedDate: "2020-10-28" },
      { title: "【#ポンホロAmongUs】IQ5000！これが陰キャの底力！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=JkZOXpGdzCw", publishedDate: "2020-11-04" },
      { title: "【#ホロハロウィンAmongUs】あの～・・・天気いいですね・・・【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=T2Z_07i2LsE", publishedDate: "2021-11-01" },
      { title: "【#ホロAmongUs】ｱｯﾄﾞﾓｯｺﾝﾁﾊ･･･！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=1aC8sy9DjOI", publishedDate: "2024-06-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-495",
    title: "スーパーマリオメーカー2 配信まとめ",
    streamer: "湊あくあ",
    game: "スーパーマリオメーカー2",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【マリオメーカー2】残機は77！世界の人気コース『77』を制覇する！【湊あくあ】", url: "https://www.youtube.com/watch?v=BOGnLoa6FNQ", publishedDate: "2020-10-28" },
      { title: "【マリオメーカー２】５億年ぶりのマリメでホロメンコースやる！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=XxbvU1jreUo", publishedDate: "2024-07-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-496",
    title: "【Ib】ねえ！この美術館なんかおかしいよ！？【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Ib",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【Ib】ねえ！この美術館なんかおかしいよ！？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=NAaORCjdrCo", publishedDate: "2020-11-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-497",
    title: "【PLUG&PLAY】なんだこれ…なんなんだこれ…！？【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Plug & Play",
    genre: "other",
    format: "single",
    videos: [
      { title: "【PLUG&PLAY】なんだこれ…なんなんだこれ…！？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=v7fEJyG9Z6w", publishedDate: "2020-11-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-498",
    title: "【CoD:MW】わっくわく！初めてのCampaignでうひょひょい！！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Call of Duty: Modern Warfare",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【CoD:MW】わっくわく！初めてのCampaignでうひょひょい！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=WYVHM_3S22c", publishedDate: "2020-11-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-499",
    title: "【VISAGE】この屋敷…なんかおかしいよ…！？【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Visage",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【VISAGE】この屋敷…なんかおかしいよ…！？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=noTHD1YlKLM", publishedDate: "2020-11-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-500",
    title: "【Papers, Please】あてぃし、入国審査官になる！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Papers, Please",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【Papers, Please】あてぃし、入国審査官になる！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=_E6_EDLq8IA", publishedDate: "2020-11-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-501",
    title: "【Cooking Simulator】あなたの胃袋つかんじゃうぞ☆【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Cooking Simulator",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【Cooking Simulator】あなたの胃袋つかんじゃうぞ☆【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=mUCmIkyjnsw", publishedDate: "2020-11-27" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-502",
    title: "桃太郎電鉄 配信まとめ(おかころvsあくあマリン)",
    streamer: "湊あくあ",
    game: "桃太郎電鉄",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【#おかころvsあくあマリン 】今宵は戦争だあああああ！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=NPHGv7uX3P0", publishedDate: "2020-12-02" },
      { title: "【#おかころvsあくあマリン 】今宵は戦争だあああああ！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=n-R2FTtO1fk", publishedDate: "2020-12-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-503",
    title: "【マリオ64】完全初見！懐かしのマリオを一気にクリアする！！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "スーパーマリオ64",
    genre: "action",
    format: "single",
    videos: [
      { title: "【マリオ64】完全初見！懐かしのマリオを一気にクリアする！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=dgLnduZt_oo", publishedDate: "2020-12-20" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-504",
    title: "マリオカート8 デラックス 配信まとめ(大会・大会練習 2020年12月〜2021年1月)",
    streamer: "湊あくあ",
    game: "マリオカート8 デラックス",
    genre: "racing",
    format: "multi",
    videos: [
      { title: "【深夜】95万人まで終わらない！本気のマリカ大会練習＾～＾【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=4_w_8mx3-3o", publishedDate: "2020-12-30" },
      { title: "【マリカ8DX】あてぃし、しんや、がち、れんしゅう、！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=aUSGY1X6OA8", publishedDate: "2021-01-05" },
      { title: "【マリオカート8DX】修行【視聴者参加型】", url: "https://www.youtube.com/watch?v=-cCwhOW6sWo", publishedDate: "2021-01-07" },
      { title: "【マリオカート8DX】本気の本気のガチ練習【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=agoz7sd1nGk", publishedDate: "2021-01-10" },
      { title: "【#雑ホロ杯】大会前夜【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=oo56_BzlO3w", publishedDate: "2021-01-10" },
      { title: "【大会前日】深夜の合同練習！#おかあくすば 【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=jAQNkXzEgP0", publishedDate: "2021-01-11" },
      { title: "【#ホロお正月CUP】予選【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=enMnSVOBAeE", publishedDate: "2021-01-11" },
      { title: "【#ホロお正月CUP】優勝祈願：決勝【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=cJVjD5Voh9k", publishedDate: "2021-01-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-505",
    title: "桃太郎電鉄 配信まとめ(ひとりぼっち100年耐久)",
    streamer: "湊あくあ",
    game: "桃太郎電鉄",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【桃鉄耐久】目標は全国統一！？ひとりぼっちの100年戦争！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=oiBVIqhn034", publishedDate: "2021-01-03" },
      { title: "【桃鉄耐久】目標は全国制覇！？ひとりぼっちの100年戦争…！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=Tf3t9oVHrB4", publishedDate: "2021-01-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-506",
    title: "【Penguin/獄門ペンギン】なんかこのペンギン...ヤバくない！？！！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "獄門ペンギン",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【Penguin/獄門ペンギン】なんかこのペンギン...ヤバくない！？！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=76ykVW5fiK8", publishedDate: "2021-01-20" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-507",
    title: "ウマ娘 プリティーダービー 配信まとめ",
    streamer: "湊あくあ",
    game: "ウマ娘 プリティーダービー",
    genre: "sim",
    format: "multi",
    videos: [
      { title: "【ウマ娘 プリティーダービー】はじめてのウマ娘！やるよおおおおお！！【湊あくあ/馬】", url: "https://www.youtube.com/watch?v=xIxTMQNgQ3U", publishedDate: "2021-03-04" },
      { title: "【ウマ娘】Aランク目指して！ゴルシとうまぴょい！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=4lAZUuNY7VQ", publishedDate: "2021-04-30" },
      { title: "【ウマ娘】セイウンスカイとらぶらぶ温泉旅行♡【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=Sywgq3l7ruk", publishedDate: "2021-06-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-508",
    title: "はじめてのグランブルーファンタジー【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "グランブルーファンタジー",
    genre: "rpg",
    format: "single",
    videos: [
      { title: "はじめてのグランブルーファンタジー【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=DPS0ariCGBU", publishedDate: "2021-03-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-509",
    title: "【空気読み。３】なるほど！あはは！それな～！わかる！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "みんなで空気読み。3",
    genre: "other",
    format: "single",
    videos: [
      { title: "【空気読み。３】なるほど！あはは！それな～！わかる！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=eIi8zCPFyng", publishedDate: "2021-03-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-510",
    title: "モンスターハンターライズ 配信まとめ",
    streamer: "湊あくあ",
    game: "モンスターハンターライズ",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【MONSTER HUNTER RISE】最新作｜冒険の始まりだあああ！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=wtJj3CO_YR0", publishedDate: "2021-03-26" },
      { title: "【MONSTER HUNTER RISE】プロハンターへの道｜目標：上位【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=97DWg8tqo4M", publishedDate: "2021-03-27" },
      { title: "【MONSTER HUNTER RISE】プロハンターへの道｜上位到達編【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=sXnTgUkXqEE", publishedDate: "2021-03-28" },
      { title: "【 MONSTER HUNTER RISE 】行くぞ上位！出てこい！まだ見ぬモンスター！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=TDXBiMKQZpI", publishedDate: "2021-04-02" },
      { title: "【 MONSTER HUNTER RISE 】初の視聴者参加型！いっしょに装備つくろおおおお！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=8QEhoC-DOjM", publishedDate: "2021-04-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-511",
    title: "【例外配達/Night Delivery】あくたんイーツはじめました。【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "例外配達",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【例外配達/Night Delivery】あくたんイーツはじめました。【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=BIPh0cYfd8I", publishedDate: "2021-06-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-512",
    title: "バイオハザード7 レジデント イービル 配信まとめ(本編)",
    streamer: "湊あくあ",
    game: "バイオハザード7 レジデント イービル",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【BIOHAZARD 7】びびびびびび、びびってないし・・・？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=I3ryUDAz7kM", publishedDate: "2021-06-20" },
      { title: "【BIOHAZARD 7】完全初見！絶対に叫ばない！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=PiqfrGp8bQ8", publishedDate: "2021-06-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-513",
    title: "バイオハザード7 レジデント イービル 配信まとめ(DLC「21」)",
    streamer: "湊あくあ",
    game: "バイオハザード7 レジデント イービル",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【BIOHAZARD 7】狂気のブラックジャック！？『21』【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=JO4QYfe4PI8", publishedDate: "2021-06-27" },
      { title: "【耐久】本気で10人抜きする魂のブラックジャック『21 Survival+』", url: "https://www.youtube.com/watch?v=WEejHne5L6s", publishedDate: "2021-07-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-514",
    title: "バイオハザード ヴィレッジ 配信まとめ",
    streamer: "湊あくあ",
    game: "バイオハザード ヴィレッジ",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【完全初見】バイオハザードヴィレッジ：Resident Evil Village【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=eRZbt1K3iXE", publishedDate: "2021-07-25" },
      { title: "【完全初見】バイオハザードヴィレッジ：Resident Evil Village【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=-hes2FlWUVM", publishedDate: "2021-07-26" },
      { title: "【クリア耐久】バイオハザードヴィレッジ：Resident Evil Village【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=yqN97IcVpbA", publishedDate: "2021-08-01" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-515",
    title: "NieR:Automata 配信まとめ",
    streamer: "湊あくあ",
    game: "NieR:Automata",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【NieR：Automata】これは呪いか。それとも罰か。※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=vYHFGPHUchU", publishedDate: "2021-08-28" },
      { title: "【NieR：Automata】人類に、栄光あれ。※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=hc8RC9qF8ak", publishedDate: "2021-08-29" },
      { title: "【NieR：Automata】Part 1：Weight of the World…※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=b58S2Y_YcQo", publishedDate: "2021-09-04" },
      { title: "【NieR：Automata】今度こそ最終回！続きからクリアまでやる！※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=lNs19dEP1SE", publishedDate: "2021-09-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-516",
    title: "つぐのひ 配信まとめ",
    streamer: "湊あくあ",
    game: "つぐのひ",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【つぐのひ】びびびび、びびビビッてないよ・・・？！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=-zGFrAnsezQ", publishedDate: "2021-09-03" },
      { title: "【つぐのひ】船長がホラゲーになったらしいけど一体これは・・・・【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=zkgsBYenpGA", publishedDate: "2023-08-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-517",
    title: "【Gartic Phone】マウスでいきます【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Gartic Phone",
    genre: "other",
    format: "single",
    videos: [
      { title: "【Gartic Phone】マウスでいきます【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=Wvpkjkn1yqw", publishedDate: "2021-09-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-518",
    title: "バンドリ！ ガールズバンドパーティ！ 配信まとめ",
    streamer: "湊あくあ",
    game: "バンドリ！ ガールズバンドパーティ！",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【ガルパ】湊あくあがガルパとコラボってマ！？【#湊あくあガルパ配信中day1】", url: "https://www.youtube.com/watch?v=ZRORXVf4ers", publishedDate: "2021-10-22" },
      { title: "【ガルパ】リズム音痴でもよゆうだよね・・・・？【#湊あくあガルパ配信中day2】", url: "https://www.youtube.com/watch?v=X3cGbCqErEg", publishedDate: "2021-10-30" },
      { title: "【ガルパ】視聴者参加型あり！ホロライブコラボ第二弾！！！！！【#ガルパコラボ記念湊あくあ配信中】", url: "https://www.youtube.com/watch?v=CmteyOYDj-g", publishedDate: "2023-12-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-519",
    title: "【邪神ころね】ｽｩｰｰｰｰｰ・・・・ゆびゆび・・・・【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "邪神ころね",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【邪神ころね】ｽｩｰｰｰｰｰ・・・・ゆびゆび・・・・【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=oTuDC4fgE9M", publishedDate: "2021-11-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-520",
    title: "【おじさんと遊ぼう】変な人からリプライがきて困っています。【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "おじさんと遊ぼう",
    genre: "other",
    format: "single",
    videos: [
      { title: "【おじさんと遊ぼう】変な人からリプライがきて困っています。【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=81EYhdvNMms", publishedDate: "2022-06-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-521",
    title: "ソードアート・オンライン ヴァリアント・ショウダウン 配信まとめ",
    streamer: "湊あくあ",
    game: "ソードアート・オンライン ヴァリアント・ショウダウン",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【#SAOVS】これは、ゲームであっても遊びではない。【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=qWqoW4yW2NU", publishedDate: "2022-06-19" },
      { title: "【SAOVS】言っとくが、わたしはソロだ。【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=osH8YZxFu0U", publishedDate: "2022-10-24" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-522",
    title: "【あくありうむ。】本人が本人を攻略するゲームやるってまじ？【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "あくありうむ。",
    genre: "other",
    format: "single",
    videos: [
      { title: "【あくありうむ。】本人が本人を攻略するゲームやるってまじ？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=gVP3vlN0D8o", publishedDate: "2022-08-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-523",
    title: "【地獄銭湯】ひとりでおふろはいれるもん・・・・【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "地獄銭湯",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【地獄銭湯】ひとりでおふろはいれるもん・・・・【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=i-rvC08NHCA", publishedDate: "2022-10-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-524",
    title: "ポケットモンスター スカーレット・バイオレット 配信まとめ(ストーリー)",
    streamer: "湊あくあ",
    game: "ポケットモンスター スカーレット・バイオレット",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【ポケモンSV】最新作！五億年ぶりにポケモンやってみる！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=14-BZnF9aao", publishedDate: "2022-11-18" },
      { title: "【ポケモンSV】最新作！五億年ぶりにポケモンやってみる！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=U2N0sUYPNyA", publishedDate: "2022-11-18" },
      { title: "【ポケモンSV】最新作！ポケモンが辞められなくなった女の末路【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=btgB01tyMmQ", publishedDate: "2022-11-19" },
      { title: "【ポケモンSV】最新作！リーグ優勝目指して！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=-9FX-_ETv7Q", publishedDate: "2022-11-20" },
      { title: "【ポケモンSV】最終回！ありがとう、ポケモン。【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=X0VQvXkF1jA", publishedDate: "2022-11-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-525",
    title: "ポケットモンスター スカーレット・バイオレット 配信まとめ(交換・対戦)",
    streamer: "湊あくあ",
    game: "ポケットモンスター スカーレット・バイオレット",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【ポケモンSV】ねえねえ、ポケモン交換しよ？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=aIM32qM9ZBE", publishedDate: "2022-12-24" },
      { title: "【ポケモンSV】はじめてのレート戦！やるぞおお！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=0zJQeFyt7mo", publishedDate: "2023-01-28" },
      { title: "【ポケモンSV】マスターボール級いくまで！やるぞおおお！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=g3bRW0CxHJ0", publishedDate: "2023-01-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-526",
    title: "【HoloCure】は　じ　め　て　の　ほ　ろ　き　ゅ　あ【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "HoloCure",
    genre: "action",
    format: "single",
    videos: [
      { title: "【HoloCure】は　じ　め　て　の　ほ　ろ　き　ゅ　あ【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=smE_AseOJg0", publishedDate: "2023-02-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-527",
    title: "【Q REMASTERED】超難問？？？IQ５０００だしよ、、、余裕だよね？【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Q REMASTERED",
    genre: "puzzle",
    format: "single",
    videos: [
      { title: "【Q REMASTERED】超難問？？？IQ５０００だしよ、、、余裕だよね？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=Fr1dzS2N9M0", publishedDate: "2023-04-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-528",
    title: "【Golf It!】打ち上げゴルフじゃ！！！！！！！#STAWIN 【湊あくあ/星街すいせい/常闇トワ】",
    streamer: "湊あくあ",
    game: "Golf It!",
    genre: "sports",
    format: "single",
    videos: [
      { title: "【Golf It!】打ち上げゴルフじゃ！！！！！！！#STAWIN 【湊あくあ/星街すいせい/常闇トワ】", url: "https://www.youtube.com/watch?v=g1dEsxMggEM", publishedDate: "2023-06-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-529",
    title: "【夜間警備】あの・・・・はやく・・・・・帰らせて・・・・【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "夜間警備",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【夜間警備】あの・・・・はやく・・・・・帰らせて・・・・【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=DuMQTnfqhOM", publishedDate: "2023-06-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-530",
    title: "ソードアート・オンライン Last Recollection 配信まとめ",
    streamer: "湊あくあ",
    game: "ソードアート・オンライン Last Recollection",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【SAOLR】先行プレイ！SAOの最新作ゲームでキリトになる。【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=UMmUzRJDSoo", publishedDate: "2023-08-18" },
      { title: "【#SAOLR】最新作！遂に発売したSAOのゲームをプレイする！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=MZbvP2-Q6pI", publishedDate: "2023-10-06" },
      { title: "【#SAOLR】湊あくあがSAOゲームの世界に！？！？コラボ実装されたってマジ！？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=4v5OKpIPfgg", publishedDate: "2024-03-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-531",
    title: "【漢字でGO】ネ○リーグ風漢字クイズ！クリアするまでやる！？【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "漢字でGO!",
    genre: "other",
    format: "single",
    videos: [
      { title: "【漢字でGO】ネ○リーグ風漢字クイズ！クリアするまでやる！？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=wTM-u1QAoRk", publishedDate: "2023-08-31" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-532",
    title: "スイカゲーム 配信まとめ",
    streamer: "湊あくあ",
    game: "スイカゲーム",
    genre: "puzzle",
    format: "multi",
    videos: [
      { title: "【スイカゲーム】３０００点以上取るまで終われないスイカゲーム【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=_iHaS6lBSgc", publishedDate: "2023-10-01" },
      { title: "【スイカゲーム】怪獣とオフコラボでスイカやる【湊あくあ/神楽めあ/ホロライブ】", url: "https://www.youtube.com/watch?v=stcM1jIS8us", publishedDate: "2024-04-05" },
      { title: "【凸待ち】絶対に負けられない地獄のスイカゲーム凸待ち【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=Cgd3L1UFvXw", publishedDate: "2024-05-30" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-533",
    title: "人生ゲーム for Nintendo Switch 配信まとめ",
    streamer: "湊あくあ",
    game: "人生ゲーム for Nintendo Switch",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【#あくしおみこめっと 】わちゃわちゃ人生ゲームコラボ！！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=5K2NnusLYzs", publishedDate: "2023-11-21" },
      { title: "【 #チームNASS 】新年！五億年ぶりに集まったからゲームする！やよ～【人生ゲーム for Nintendo Switch】", url: "https://www.youtube.com/watch?v=kXjZvS2XBpA", publishedDate: "2024-01-16" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-534",
    title: "【８番出口】無　限　地　下【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "8番出口",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【８番出口】無　限　地　下【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=iPqNo_raztk", publishedDate: "2023-12-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-535",
    title: "Poppy Playtime 配信まとめ",
    streamer: "湊あくあ",
    game: "Poppy Playtime",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "【Poppy Playtime】かわいい・・・・？ぬいぐるみ・・・・・・？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=ADCckZ1bWFQ", publishedDate: "2024-02-07" },
      { title: "【Poppy Playtime2】負けない！泣かない！あきらめない！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=wVuMxIz-DOw", publishedDate: "2024-02-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-536",
    title: "【Lethal Company】#ホロカンパニー 初出勤・・・・！！【ホロライブ / 湊あくあ / AZKi / 白上フブキ / 兎田ぺこら】",
    streamer: "湊あくあ",
    game: "Lethal Company",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【Lethal Company】#ホロカンパニー 初出勤・・・・！！【ホロライブ / 湊あくあ / AZKi / 白上フブキ / 兎田ぺこら】", url: "https://www.youtube.com/watch?v=UAvBOyK5Bhg", publishedDate: "2024-04-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-537",
    title: "【学園アイドルマスター】新作アイマスでアイドルをプロデュースする！※ネタバレあり【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "学園アイドルマスター",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【学園アイドルマスター】新作アイマスでアイドルをプロデュースする！※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=6bduhc-6CKY", publishedDate: "2024-05-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-538",
    title: "#1【FCマリオ】残機０で即終了スーパーマリオブラザーズ【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "スーパーマリオブラザーズ",
    genre: "action",
    format: "single",
    videos: [
      { title: "#1【FCマリオ】残機０で即終了スーパーマリオブラザーズ【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=boA5wq6x2KA", publishedDate: "2024-05-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-539",
    title: "【DON'T SCREAM】叫んだら終了するホラゲークリアするまでやる！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "DON'T SCREAM",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【DON'T SCREAM】叫んだら終了するホラゲークリアするまでやる！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=No9In7eJgv4", publishedDate: "2024-05-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-540",
    title: "スーパーマリオブラザーズ3 配信まとめ",
    streamer: "湊あくあ",
    game: "スーパーマリオブラザーズ3",
    genre: "action",
    format: "multi",
    videos: [
      { title: "#2【FCマリオ3】残機０で即終了スーパーマリオブラザーズ3【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=lI4q0N5Ai74", publishedDate: "2024-05-24" },
      { title: "#3【FCマリオ3】残機０で即終了スーパーマリオブラザーズ3 完結編【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=JNpyR3IUg2I", publishedDate: "2024-05-25" },
      { title: "#4【FCマリオ3】残機０で即終了スーパーマリオブラザーズ3 完結編FINAL【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=1w50DQrXDiA", publishedDate: "2024-05-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-541",
    title: "【 新幹線０号】この新幹線・・・なにかがおかしい・・・【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "新幹線 0号",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【 新幹線０号】この新幹線・・・なにかがおかしい・・・【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=8gOsOOGTva4", publishedDate: "2024-05-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-542",
    title: "ストリートファイター6 配信まとめ",
    streamer: "湊あくあ",
    game: "ストリートファイター6",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【スト６】はじめてのストリートファイター６【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=jJA0-XBnNJk", publishedDate: "2024-06-01" },
      { title: "【スト6】ぺこちゃんと10本先取勝負！！！！！！！！あく！【ホロライブ/湊あくあ】", url: "https://www.youtube.com/watch?v=iyFueWk5qEs", publishedDate: "2024-06-04" },
      { title: "【スト６】プラチナ目指して！ストリートファイター６【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=K8Pe3uLaZ3M", publishedDate: "2024-06-12" },
      { title: "【スト６】プラチナの魔境へ。ストリートファイター６【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=16uQSh4v5Kw", publishedDate: "2024-06-20" },
      { title: "【スト６】ダイヤ目指して！ストリートファイター６【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=LGrcDjiOI-U", publishedDate: "2024-06-23" },
      { title: "【スト６】ダイヤ行くまで！ストリートファイター６【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=87vm_Tr7Yj0", publishedDate: "2024-07-13" },
      { title: "【スト６】ダイヤ帯ランク！！！！！！！ストリートファイター６【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=6vh15KtlzlY", publishedDate: "2024-07-18" },
      { title: "【スト６】ダイヤ４目指して！！！！！！！ストリートファイター６【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=MVFB9L4zf90", publishedDate: "2024-08-06" },
      { title: "【スト６】ダイヤ５から！！！！！！！ストリートファイター６【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=x9uBdJV-M4c", publishedDate: "2024-08-09" },
      { title: "【スト６】マスターいくまで！！！！ストリートファイター６【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=Lcw7J2s9n2Y", publishedDate: "2024-08-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-543",
    title: "【８番のりば】はじめてのおつかい～電車編～【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "8番のりば",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【８番のりば】はじめてのおつかい～電車編～【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=dqMNybgxiWg", publishedDate: "2024-06-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-544",
    title: "Chained Together 配信まとめ",
    streamer: "湊あくあ",
    game: "Chained Together",
    genre: "action",
    format: "multi",
    videos: [
      { title: "#1【Chained Together】誰かが落ちたら連帯責任の鬼畜登りゲーｗｗｗ【湊あくあ/兎田ぺこら/宝鐘マリン/常闇トワ】", url: "https://www.youtube.com/watch?v=izswJArUBkA", publishedDate: "2024-06-25" },
      { title: "#2【Chained Together】誰かが落ちたら連帯責任の鬼畜登りゲーでクリア目指す【湊あくあ/兎田ぺこら/宝鐘マリン/常闇トワ】", url: "https://www.youtube.com/watch?v=1Tnkvq8UcQ8", publishedDate: "2024-06-29" },
      { title: "#3【最終回】Chained Together４人でクリア目指す！！！！！【湊あくあ/兎田ぺこら/宝鐘マリン/常闇トワ】", url: "https://www.youtube.com/watch?v=lVjxDWyGlwU", publishedDate: "2024-07-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-545",
    title: "【トロッコ問題】究極の選択！！平和な選択はどこですか？【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "トロッコ問題 of アルマゲドン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【トロッコ問題】究極の選択！！平和な選択はどこですか？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=Ba1F7a1D2dM", publishedDate: "2024-06-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-546",
    title: "【FNAF】Five Nights at Freddy'sビビりながらやってみる・・・・・・・【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Five Nights at Freddy's",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【FNAF】Five Nights at Freddy'sビビりながらやってみる・・・・・・・【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=hqCk9yZSQSk", publishedDate: "2024-07-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-547",
    title: "【僕、アルバイトォォ！！】バイト未経験でもがんばるんだ！！！！！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "僕、アルバイトォォ！！",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【僕、アルバイトォォ！！】バイト未経験でもがんばるんだ！！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=AdN8bWF97bk", publishedDate: "2024-07-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-548",
    title: "【ウツロマユ】怖すぎる和風ホラーゲームをクリアまでやる！！！！！！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "ウツロマユ",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【ウツロマユ】怖すぎる和風ホラーゲームをクリアまでやる！！！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=Ot5nptRAIGk", publishedDate: "2024-07-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-549",
    title: "ドラゴンクエストXI S 過ぎ去りし時を求めて 配信まとめ",
    streamer: "湊あくあ",
    game: "ドラゴンクエストXI S 過ぎ去りし時を求めて",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "#1【ドラクエⅪ】完全初見！！！！！！ドラゴンクエストXI 過ぎ去りし時を求めてS！！！！※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=BmxKZNEjplU", publishedDate: "2024-07-13" },
      { title: "#2【ドラクエⅪ】完全初見！！！！！！ドラゴンクエストXI 過ぎ去りし時を求めてS！！！！※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=vxkk2xnXijc", publishedDate: "2024-07-14" },
      { title: "#3【ドラクエⅪ】人生初！！！！！！ドラゴンクエストXI 過ぎ去りし時を求めてS！！！！※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=ufReVxCwJ0E", publishedDate: "2024-07-15" },
      { title: "【ドラクエⅪ】カジノきたああああああああああああああああ！！！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=wVPDJTbMTGk", publishedDate: "2024-07-16" },
      { title: "#4【ドラクエⅪ】人生初！！！！！！ドラゴンクエストXI 過ぎ去りし時を求めてS！！！！※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=G1tfPKen3DM", publishedDate: "2024-07-20" },
      { title: "#5【ドラクエⅪ】人生初！！！！！！ドラゴンクエストXI 過ぎ去りし時を求めてS！！！！※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=8CMJanyrzwc", publishedDate: "2024-07-27" },
      { title: "#6【ドラクエⅪ】人生初！！！！！！ドラゴンクエストXI 過ぎ去りし時を求めてS！！！！※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=6zPkgi817A4", publishedDate: "2024-07-28" },
      { title: "#7【ドラクエⅪ】人生初！！！！！！ドラゴンクエストXI 過ぎ去りし時を求めてS！！！！※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=KTcsozGaCJs", publishedDate: "2024-08-03" },
      { title: "#8【ドラクエⅪ】人生初！！！！！！ドラゴンクエストXI 過ぎ去りし時を求めてS！！！！※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=GNZ6A9-SD4U", publishedDate: "2024-08-04" },
      { title: "#9【ドラクエⅪ】人生初！！！！！！ドラゴンクエストXI 過ぎ去りし時を求めてS！！！！※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=BGTRhzXs6p4", publishedDate: "2024-08-10" },
      { title: "#10【ドラクエⅪ】人生初！！！！！！ドラゴンクエストXI 過ぎ去りし時を求めてS！！！！※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=BAXEH-gleZI", publishedDate: "2024-08-11" },
      { title: "#11【ドラクエⅪ】！！！！！！ドラゴンクエストXI 過ぎ去りし時を求めてS！！！！※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=BSSevGZ3W_g", publishedDate: "2024-08-12" },
      { title: "#12【ドラクエⅪ】最終回！ドラゴンクエストXI 過ぎ去りし時を求めてS！！！！※ネタバレあり【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=GbUPDU8Qoj8", publishedDate: "2024-08-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-550",
    title: "【ファミコン世界大会】世界のアクキン、RTAいきます！！！！！！！！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Nintendo World Championships ファミコン世界大会",
    genre: "action",
    format: "single",
    videos: [
      { title: "【ファミコン世界大会】世界のアクキン、RTAいきます！！！！！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=bzKigEpdEKM", publishedDate: "2024-07-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-551",
    title: "【Euro Truck Simulator 2】無　免　許　運　転【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Euro Truck Simulator 2",
    genre: "sim",
    format: "single",
    videos: [
      { title: "【Euro Truck Simulator 2】無　免　許　運　転【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=PSndTjBn228", publishedDate: "2024-07-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-552",
    title: "ARK: Survival Evolved 配信まとめ(ホロライブARK 2024)",
    streamer: "湊あくあ",
    game: "ARK: Survival Evolved",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "#1【＃ホロARK】ついにやってきた！！！！ホロライブARK開幕！！！！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=ViEgji7Iq_w", publishedDate: "2024-07-24" },
      { title: "#2【＃ホロARK】ホロライブARK開幕！！！！！みんなで共同生活だ！！！２日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=VwwqmjSHYac", publishedDate: "2024-07-25" },
      { title: "#3【＃ホロARK】ホロライブARK開幕！！！！！みんなで共同生活だ！！！３日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=_HrHXQDgIig", publishedDate: "2024-07-26" },
      { title: "#4【＃ホロARK】ホロライブARK開幕！！！！！みんなで共同生活だ！！！４日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=vF72ShQ1yUk", publishedDate: "2024-07-27" },
      { title: "#5【＃ホロARK】ホロライブARK開幕！！！！！みんなで共同生活だ！！！６日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=tbmayzv37f8", publishedDate: "2024-07-29" },
      { title: "#6【＃ホロARK】ホロライブARK開幕！！！！！みんなで共同生活だ！！！７日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=w_9sY1a0J7c", publishedDate: "2024-07-30" },
      { title: "#7【＃ホロARK】ホロライブARK最終日！！！！！みんなで共同生活だ！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=_aTnUA7eiZM", publishedDate: "2024-08-01" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-553",
    title: "【RE：地獄銭湯】発売中止になった怖すぎるホラーゲームやる【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "地獄銭湯 RE:",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【RE：地獄銭湯】発売中止になった怖すぎるホラーゲームやる【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=uluaa937Cq8", publishedDate: "2024-08-14" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-554",
    title: "VALORANT 配信まとめ",
    streamer: "湊あくあ",
    game: "VALORANT",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【VALORANT】はじめてのVALORANT！ソロランク認定戦！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=29o7gd8kgoc", publishedDate: "2024-08-18" },
      { title: "【#女子VALOカスタム】みんなでVALORANTやるぞおおおお！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=PIoVY8xcGyY", publishedDate: "2024-08-26" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-555",
    title: "【お宝マウンテン】巷で噂のホロライブお宝マウンテンやってみる！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "お宝マウンテン",
    genre: "other",
    format: "single",
    videos: [
      { title: "【お宝マウンテン】巷で噂のホロライブお宝マウンテンやってみる！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=OCm3YTKz7r4", publishedDate: "2024-08-21" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-556",
    title: "【#湊あくあ3D】運動音痴でもちゃんと踊れるもん！【リズム天国で9万人記念枠】",
    streamer: "湊あくあ",
    game: "みんなのリズム天国",
    genre: "other",
    format: "single",
    videos: [
      { title: "【#湊あくあ3D】運動音痴でもちゃんと踊れるもん！【リズム天国で9万人記念枠】", url: "https://www.youtube.com/watch?v=YB9JeE0KK5k", publishedDate: "2019-05-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-557",
    title: "【女王のイキリ】上位安定の最強戦術『打開』の力に溺れた結果…【マリオカート8DX】",
    streamer: "湊あくあ",
    game: "マリオカート8 デラックス",
    genre: "racing",
    format: "single",
    videos: [
      { title: "【女王のイキリ】上位安定の最強戦術『打開』の力に溺れた結果…【マリオカート8DX】", url: "https://www.youtube.com/watch?v=Ru7DkI-5Z0Y", publishedDate: "2019-12-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-558",
    title: "【#湊あくあVRホラー】恐怖度Max!?あのVRホラーに初挑戦……！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Emily Wants To Play",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【#湊あくあVRホラー】恐怖度Max!?あのVRホラーに初挑戦……！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=oOqJqusup04", publishedDate: "2020-12-03" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-559",
    title: "【不審者情報】緊急ゲリラ！！！！！不審者がいる！！！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "不審者情報",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【不審者情報】緊急ゲリラ！！！！！不審者がいる！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=3Zvzq-_RHg8", publishedDate: "2024-02-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-560",
    title: "The Game of Sisyphus 配信まとめ",
    streamer: "湊あくあ",
    game: "The Game of Sisyphus",
    genre: "puzzle",
    format: "multi",
    videos: [
      { title: "【#あくぺこ並走対決】岩を転がして頂上目指すゲームで勝負！！！！！！！！！！あく！【ホロライブ/湊あくあ】", url: "https://www.youtube.com/watch?v=gDheU2cwCpQ", publishedDate: "2024-05-07" },
      { title: "【#あくぺこ並走対決】岩を転がして頂上目指すゲームで勝負！！！！！！！！！！あく！【ホロライブ/湊あくあ】", url: "https://www.youtube.com/watch?v=PJAHkIBg3p0", publishedDate: "2024-05-09" },
      { title: "【耐久】岩を転がすゲームで頂上目指す！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=dpwYtITrJv8", publishedDate: "2024-05-11" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-561",
    title: "【#あくあず】湊県あてぃ市【湊あくあ/AZKi/ホロライブ】",
    streamer: "湊あくあ",
    game: "GeoGuessr",
    genre: "other",
    format: "single",
    videos: [
      { title: "【#あくあず】湊県あてぃ市【湊あくあ/AZKi/ホロライブ】", url: "https://www.youtube.com/watch?v=tdMauXNMe40", publishedDate: "2024-06-13" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-562",
    title: "【#あくしおマリオ並走】絶対に負けられない戦い【湊あくあ/紫咲シオン/ホロライブ】",
    streamer: "湊あくあ",
    game: "スーパーマリオブラザーズ",
    genre: "action",
    format: "single",
    videos: [
      { title: "【#あくしおマリオ並走】絶対に負けられない戦い【湊あくあ/紫咲シオン/ホロライブ】", url: "https://www.youtube.com/watch?v=eix4JkS3kw8", publishedDate: "2024-08-18" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-11-29"
  },
  {
    id: "single-563",
    title: "Minecraft 配信まとめ(ホロ鯖生活ほか)",
    streamer: "湊あくあ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【Vtuber】ホロライブレジスタンス出陣【悲しみを乗り越えて】", url: "https://www.youtube.com/watch?v=2oVs_gxR8Wg", publishedDate: "2019-01-12" },
      { title: "【反省】ホロライブ鯖へ、今までありがとう・・・【Minecraft】", url: "https://www.youtube.com/watch?v=1-CbtYkvrjA", publishedDate: "2019-02-02" },
      { title: "【Vtuber】超ハイスペックPCでホロライブ本社爆破してみたｗｗｗｗｗｗｗ【Minecraft】", url: "https://www.youtube.com/watch?v=49bm_Zxck2k", publishedDate: "2019-03-05" },
      { title: "【耐久配信】ダイヤのクワが壊れるまで地面を耕すだけの生放送【Minecraft】", url: "https://www.youtube.com/watch?v=fNArtBpLho8", publishedDate: "2019-06-08" },
      { title: "【チームNASS】今日の夜ご飯は茄子そうめん！【Minecraft】", url: "https://www.youtube.com/watch?v=uXYXC0jaN74", publishedDate: "2019-08-04" },
      { title: "【混ぜるな危険】陰キャ×陽キャ!?交じりあう危険物コラボ！【Minecraft】", url: "https://www.youtube.com/watch?v=c5epucj2uGU", publishedDate: "2019-09-04" },
      { title: "【新モデル耐久】ゼロからエンドラ初討伐するまで眠らない！【Minecraft】", url: "https://www.youtube.com/watch?v=BjZecMBGx2k", publishedDate: "2019-09-15" },
      { title: "【涙の最終回】ホロライブ鯖へ、今までありがとう・・・【#湊あくあ生放送】", url: "https://www.youtube.com/watch?v=2OI5ZZoVEBc", publishedDate: "2019-10-11" },
      { title: "【Minecraft】知らぬ間に共有鯖がすごい発展してるってマ？【湊あくあ/浦島あく太郎】", url: "https://www.youtube.com/watch?v=N99L2ALq2LI", publishedDate: "2019-11-02" },
      { title: "【Minecraft】全ロスに負けずにトライデント耐久準備・・・！【湊あくあ/瀕死】", url: "https://www.youtube.com/watch?v=E_1lhnRLtww", publishedDate: "2019-11-03" },
      { title: "【地獄耐久】激レア武器『トライデント』手に入れるまで終われない！【Minecraft/湊あくあ】", url: "https://www.youtube.com/watch?v=wreRY3R064k", publishedDate: "2019-11-04" },
      { title: "【（視聴者が）耐久】湊あくあが釣りするところを１時間見守る配信【湊あくあ】", url: "https://www.youtube.com/watch?v=MzgvKiKYGHM", publishedDate: "2019-11-15" },
      { title: "【Minecraft】ホロ鯖で一人きり…？そうだ！いたずらしよう！【湊あくあ】", url: "https://www.youtube.com/watch?v=NECjE0zNko0", publishedDate: "2019-11-17" },
      { title: "【Minecraft】自動収穫機で世界のじゃがいもを食べ尽くす！【湊あくあ/ソラニン中毒】", url: "https://www.youtube.com/watch?v=jwZ5fDJ_XnU", publishedDate: "2019-11-24" },
      { title: "【Minecraft】クリスマスツリーの上に住みたい！！！【湊あくあ】", url: "https://www.youtube.com/watch?v=et4afyloaDM", publishedDate: "2019-12-19" },
      { title: "【Minecraft】あくあサンタとクリスマス準備しよっ！！！【湊あくあ】", url: "https://www.youtube.com/watch?v=qg-RM8Y2fLM", publishedDate: "2019-12-23" },
      { title: "【Minecraft】おかゆがレジスタンス面接にやってきた！【湊あくあ/猫又おかゆ】", url: "https://www.youtube.com/watch?v=oKzDuDVxcgU", publishedDate: "2019-12-27" },
      { title: "【Minecraft】ホロライブメンバーに爆破ドッキリ仕掛けるぞ！準備編【湊あくあ/ホロライブレジスタンス】", url: "https://www.youtube.com/watch?v=ezzSnXQoSh8", publishedDate: "2019-12-28" },
      { title: "【リベンジ】ホロライブメンバーに爆破ドッキリしたら絶対に面白い説【Minecraft/湊あくあ】", url: "https://www.youtube.com/watch?v=fdvuyvXTNEs", publishedDate: "2019-12-29" },
      { title: "【Minecraft】▼和服メイドは新衣装を貰ってウキウキ気分なようです。【湊あくあ/あげぽよ】", url: "https://www.youtube.com/watch?v=TB06WTVuDFk", publishedDate: "2020-01-02" },
      { title: "【Minecraft】ホロ鯖を秘密の地下通路で繋げたら影の支配者になれるのだ？【湊あくあ/IQ400】", url: "https://www.youtube.com/watch?v=HxRCOOKTvsQ", publishedDate: "2020-01-05" },
      { title: "【Minecraft】ホロ鯖全土に私のトラップ付き地下帝国を張り巡らせるのだ！【湊あくあ/IQ11111】", url: "https://www.youtube.com/watch?v=tXP-KzZrFj0", publishedDate: "2020-01-11" },
      { title: "【Minecraft】地下アジトドッキリ計画でメンバーを舎弟にしてみせるのだ！【湊あくあ/しんだ世界戦線】", url: "https://www.youtube.com/watch?v=eCVkaWF7W2U", publishedDate: "2020-01-13" },
      { title: "【極秘任務】猫又おかゆに爆破ドッキリを仕掛けてやるのだ！！【湊あくあ/芸術は爆発】", url: "https://www.youtube.com/watch?v=yn0qEFUzux4", publishedDate: "2020-01-16" },
      { title: "【Minecraft】次のドッキリ対象は誰だ・・！？秘密のトラップを張り巡らせるのだ！【反省会/湊あくあ】", url: "https://www.youtube.com/watch?v=KsHfyEsJP9s", publishedDate: "2020-01-16" },
      { title: "【Minecraft】秘密の地下アジトがバレてきた？これは『秘策』の出番かな・・！！【湊あくあ】", url: "https://www.youtube.com/watch?v=O6_2PqwYBC0", publishedDate: "2020-01-21" },
      { title: "【Minecraft】雲より高いガラスの道！？地上５０００ｍに天空あくあロードつくるのだ！【湊あくあ/だいてんし】", url: "https://www.youtube.com/watch?v=x0Y_yoYivnM", publishedDate: "2020-01-22" },
      { title: "【耐久】裏ボス『ウィザー』の討伐報酬を天空拠点に飾るまで終わらないのだ！【湊あくあ】", url: "https://www.youtube.com/watch?v=DIcVCnvqwgA", publishedDate: "2020-01-26" },
      { title: "【Minecraft】ホ ロ 鯖 に 舞 い 降 り た 天 使 【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=PksApsNDfB8", publishedDate: "2020-05-21" },
      { title: "【Minecraft】 ホ ロ 鯖 天 空 爆 破 ド ッ キ リ 計 画  【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=JC54FFRk-jw", publishedDate: "2020-05-23" },
      { title: "【#あくシオ隣人戦争 】ホ ロ 鯖 爆 破 ド ッ キ リ 計 画 本 番 【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=2J7erW4AtGg", publishedDate: "2020-05-27" },
      { title: "【Minecraft】ホ ロ 鯖 復 興 大 作 戦  第 一 話  【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=TPtVUCi1AMI", publishedDate: "2020-06-04" },
      { title: "【Minecraft】深夜くらふと！ホロ鯖に新しいビーコンたてたああい作戦！！【湊あくあ】", url: "https://www.youtube.com/watch?v=BTJFY0F6B4g", publishedDate: "2020-09-25" },
      { title: "【Minecraft】夜のホロ鯖と愛のいたずら大作戦！with建築【湊あくあ】", url: "https://www.youtube.com/watch?v=TxY6zQbUYs8", publishedDate: "2020-09-30" },
      { title: "【Minecraft】深夜ホロ鯖！へ～。あなた、私に無断で引っ越したんだ？？【湊あくあ】", url: "https://www.youtube.com/watch?v=tgjyGcJVkvU", publishedDate: "2020-10-01" },
      { title: "【Minecraft】ドキドキッ！深夜のホロ鯖Newドッキリ計画！！+α【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=qelypSy-9wQ", publishedDate: "2020-10-03" },
      { title: "【Minecraft】ただいま！深夜のゆるゆるホロ鯖～！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=B5ifs6_bVNU", publishedDate: "2020-10-13" },
      { title: "【Minecraft】Halloween！ホラーハウス計画！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=r-kUBHFW5YM", publishedDate: "2020-10-24" },
      { title: "【Minecraft】お昼のホロ鯖！ドッキリびっくりハロウィン施設だじょ～～！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=7vdop_hHaLE", publishedDate: "2020-10-25" },
      { title: "【Minecraft】げりらくらふと！旅立ちの準備！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=iTFHrA-nO4Y", publishedDate: "2020-11-04" },
      { title: "【Minecraft】深夜！ホロ鯖エンドワールドに潜入しちゃうよん！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=10hitoSpG_A", publishedDate: "2020-11-08" },
      { title: "【Minecraft】求むエリトラ！真・エンドワールド攻略作戦！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=pPDEYs4gbWE", publishedDate: "2020-11-09" },
      { title: "【Minecraft】85万人めざして！ひたむきな地下生活！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=XQiaiv-M0iQ", publishedDate: "2020-11-25" },
      { title: "【Minecraft】海底5000ｍ【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=KwGKOBSZf7s", publishedDate: "2020-11-30" },
      { title: "【Minecraft】#あくシオにゃんにゃん ドット絵づくり！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=7LCF8kRMDvI", publishedDate: "2020-12-09" },
      { title: "【Minecraft】Kawaii !! 幸せのあてぃしハウス！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=1Lov6P5iss4", publishedDate: "2020-12-18" },
      { title: "【Minecraft】ホロ鯖さん・・・一年間ありがとう・・・；；【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=SV8p1RoCD3M", publishedDate: "2020-12-28" },
      { title: "【Minecraft】Ver1.16！ついにきた！アップデート後の世界へ！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=sXaoj4JZ8zI", publishedDate: "2020-12-29" },
      { title: "【Minecraft】全ロスの、その先へ。魂のネザライト耐久。【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=TzC5Hg17KMo", publishedDate: "2020-12-30" },
      { title: "【Minecraft】OCEAN MONUMENT! 4人で神殿攻略！ 🌊 #UMISEA", url: "https://www.youtube.com/watch?v=WIwVn-jByvw", publishedDate: "2021-09-17" },
      { title: "【Minecraft】ゲリラあああああああああああああああああ【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=1OrAfIm7W4E", publishedDate: "2021-10-11" },
      { title: "【Minecraft】EN鯖へ！！さいとしーいんぐ！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=yQq3KLXypwQ", publishedDate: "2021-10-16" },
      { title: "【ゲリラ】とつぜんすぎるお昼のゆるすぎマイクラ【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=SYzi3uZaodY", publishedDate: "2022-01-14" },
      { title: "【Minecraft】た　だ　い　ま　ホ　ロ　鯖【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=pgvWMKIdbpY", publishedDate: "2023-03-13" },
      { title: "【Minecraft】どなたか家の地下に住まわせてもらえませんか？【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=pZIMAI-Rnuw", publishedDate: "2023-03-25" },
      { title: "【Minecraft】地　下　帝　国　拡　大【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=Sdx8kCr9DvQ", publishedDate: "2023-03-31" },
      { title: "【Minecraft】いっちょ地下もぐりますか！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=U12gD0IQBII", publishedDate: "2023-04-30" },
      { title: "【Minecraft】おひさしぶりホロ鯖。観光、そして地下帝国へ―・・・【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=Qyym-6eo1hI", publishedDate: "2023-06-12" },
      { title: "【Minecraft】ホロ鯖！観光したりふりかえるぞ！！！！！！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=ZxN7raRF_24", publishedDate: "2024-08-23" },
      { title: "【Minecraft】ホロメンへ最後のお手紙をかく！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=izMrbcgKVtY", publishedDate: "2024-08-28" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-02",
    separateSeriesReason: "登録再生リスト「ホロ鯖ハードコアマイクラ」(8本)に含まれない実況。ホロ鯖の日常企画ほか",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-564",
    title: "Apex Legends 配信まとめ(ソロダイア挑戦)",
    streamer: "湊あくあ",
    game: "Apex Legends",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【APEX】ソロダイアモンドちゃれんじっ！一日目！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=aU_T6zGk7eE", publishedDate: "2020-04-29" },
      { title: "【APEX】最終回！ソロダイアモンドになるまでおわらない！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=vRizsX9i57g", publishedDate: "2020-05-11" },
      { title: "【APEX】ソロダイアモンド達成の瞬間！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=pN6OIBfvIls", publishedDate: "2020-05-11" },
      { title: "【APEX/ソロ】シルバー⇒ダイアモンド ちゃれんじっ！【１日目】", url: "https://www.youtube.com/watch?v=Q9yLd9yXiTA", publishedDate: "2020-07-11" },
      { title: "【APEX】プラチナまで！シルバー⇒ダイアモンド ちゃれんじっ！【４日目】", url: "https://www.youtube.com/watch?v=WdaV_mOeuOE", publishedDate: "2020-07-22" },
      { title: "【APEX】脱魔境！シルバー⇒ダイアモンド ちゃれんじっ！", url: "https://www.youtube.com/watch?v=abP9iH3I0bY", publishedDate: "2020-07-23" },
      { title: "【APEX】残り７日！滑り込みソロダイヤモンドちゃれんじっ！", url: "https://www.youtube.com/watch?v=zSamSwAIFvE", publishedDate: "2020-08-12" },
      { title: "【APEX】残り５日！滑り込みソロダイヤモンドちゃれんじっ！", url: "https://www.youtube.com/watch?v=Zt9UpXmGiR8", publishedDate: "2020-08-14" },
      { title: "【APEX】残り２日！？行けるのか？ソロダイアモンドっ・・！", url: "https://www.youtube.com/watch?v=-0m8oAgEkWM", publishedDate: "2020-08-16" },
      { title: "【APEX耐久】ダイアモンドになるまで終わらないラストバトル！！【湊あくあ】", url: "https://www.youtube.com/watch?v=Mm0KCzYpMhQ", publishedDate: "2020-08-16" },
      { title: "【APEX】シーズン７ソロダイアちゃれんじっ！１日目！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=T33DtKaz-oU", publishedDate: "2020-11-14" },
      { title: "【APEX】シーズン７ソロダイアちゃれんじっ！２日目！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=2DC4YLfPgJ0", publishedDate: "2020-11-15" },
      { title: "【APEX】ダイアモンドに私はなる！！！！！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=vGYbP-f_wqA", publishedDate: "2020-11-23" },
      { title: "【APEX】ソロダイアモンドになりたいんだ！！！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=63tZVtraFSk", publishedDate: "2020-11-28" },
      { title: "【APEX】今日は寝ない！ソロダイア本気で目指す！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=VTVn8HvvSq4", publishedDate: "2020-12-06" },
      { title: "【APEX】SOLO！ダイアモンド！ちゃれんじっ！！！絶対！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=ozdYdMjLNP4", publishedDate: "2020-12-09" },
      { title: "【APEX】SOLO！ダイアモンド！ちゃれんじっ！！！絶対！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=DW3G7Tj4Rr8", publishedDate: "2020-12-10" },
      { title: "【APEX】耐久！SOLO！ダイアモンドまで！終わらない！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=gOEnxFFgIX0", publishedDate: "2020-12-13" },
      { title: "【APEX】シーズン最終日！人生初のD3！ぜったい行く！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=h2Pcsejpme8", publishedDate: "2020-12-15" },
      { title: "【APEX】ソロダイアモンドⅢになりたい！！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=pos2Q5OVilo", publishedDate: "2021-01-16" },
      { title: "【APEX】行くぞソロダイア！げりらああえぺ！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=x2k0FCEHNqM", publishedDate: "2021-01-22" },
      { title: "【APEX】行くぞ！今日で！ソロダイアモンドに！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=ZKjwAwsEpDM", publishedDate: "2021-01-23" },
      { title: "【APEX】ソロダイアモンド耐久！行くまでホントに終わらない！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=YSLj7ETWMMM", publishedDate: "2021-01-29" },
      { title: "【APEX】緊急！ゲリラ！人生初のソロｄ３へ！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=WTuTPpx68DA", publishedDate: "2021-02-01" },
      { title: "【APEX】行くぞダイアモンド！行くぞキルムーブ！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=9y_h_L0l5e4", publishedDate: "2021-02-28" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-03,holo-minatoaqua-04,holo-minatoaqua-06",
    separateSeriesReason: "登録再生リスト3件(ソロマスS11・S18、V最協Startend)に含まれない実況。ソロダイア挑戦",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-565",
    title: "Apex Legends 配信まとめ(ランク・単発企画)",
    streamer: "湊あくあ",
    game: "Apex Legends",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【APEX】超耐久！１００キルするまでおわらない・・・！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=LDb02sw5bSk", publishedDate: "2020-05-17" },
      { title: "【APEX】潜入！新シーズン！リハビリStarBurst Stream!!!!!!!!【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=yCPu9t2l4_0", publishedDate: "2020-11-06" },
      { title: "【APEX】行くぞランク戦！新スプリットに潜入だあああああ！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=aQk7m-0eWNQ", publishedDate: "2020-12-27" },
      { title: "【APEX】アプデきたー！ランク行くぞおおお！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=UvbkmwwRuBo", publishedDate: "2021-01-08" },
      { title: "【APEX】バグに負けない【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=raXwo_K8vd0", publishedDate: "2021-01-09" },
      { title: "【APEX】突撃！新シーズン初チャンピオン取るまで終わらない！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=R1c0FMLNuhA", publishedDate: "2021-02-04" },
      { title: "【APEX】最強環境！はじめての2PCでランクする！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=taIGVZoKNzk", publishedDate: "2021-02-23" },
      { title: "【APEX】魔境D4の世界【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=AczcfXLz3GI", publishedDate: "2021-03-05" },
      { title: "【APEX】５億年ぶりのリハビリじゃああああ！！！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=JNz4eQAvFUg", publishedDate: "2023-06-05" },
      { title: "【APEX】はじめまして新シーズン！手元ありでやってみる！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=bFRfneWsbHs", publishedDate: "2023-09-02" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-03,holo-minatoaqua-04,holo-minatoaqua-06",
    separateSeriesReason: "登録再生リスト3件(ソロマスS11・S18、V最協Startend)に含まれない実況。単発のランク戦など",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-566",
    title: "Apex Legends 配信まとめ(ハイライト動画)",
    streamer: "湊あくあ",
    game: "Apex Legends",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【湊あくあ】世界一ド派手なデコイトラップに騙されたんだけど・・？【APEX Stream HighLights①】", url: "https://www.youtube.com/watch?v=9pHkss5g6os", publishedDate: "2020-07-15" },
      { title: "【 #週間APEX 】私の金アーマー盗まないでぇ・・・(つд⊂)【APEX LEGENDS Stream Highlights】", url: "https://www.youtube.com/watch?v=CTixPfOAtD4", publishedDate: "2020-07-24" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-03,holo-minatoaqua-04,holo-minatoaqua-06",
    separateSeriesReason: "登録再生リスト3件(ソロマスS11・S18、V最協Startend)に含まれない実況。編集ハイライト",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-567",
    title: "Minecraft 配信まとめ(湊あくあ24h)",
    streamer: "湊あくあ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【#湊あくあ24h】みんな寝ちゃった・・。特別な時間・・？？", url: "https://www.youtube.com/watch?v=qXMvd0_dCXw", publishedDate: "2020-08-09" },
      { title: "【最後の挑戦】もはや限界ギリギリ…。でもエンドラ倒すまで終わらない！！【#湊あくあ24h】", url: "https://www.youtube.com/watch?v=1B7aL_25eRc", publishedDate: "2020-08-09" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-02",
    separateSeriesReason: "登録再生リスト「ホロ鯖ハードコアマイクラ」(8本)に含まれない実況。24時間配信企画",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-568",
    title: "Minecraft 配信まとめ(あくあマリンGO建設計画)",
    streamer: "湊あくあ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【Minecraft】ホ ロ 鯖 深 夜 徘 徊 【#あくあマリンGO建設計画】", url: "https://www.youtube.com/watch?v=Zb2MlIS8lc8", publishedDate: "2020-09-16" },
      { title: "【Minecraft】深夜のLOVELOVEあくあマリンGO！！！【つくるよ】", url: "https://www.youtube.com/watch?v=ofh2NXKaDqs", publishedDate: "2020-09-17" },
      { title: "【Minecraft】重大発表！そして深夜のあくあマリン号！大作戦！！【湊あくあ】", url: "https://www.youtube.com/watch?v=YGQ1iZsvQVE", publishedDate: "2020-09-23" },
      { title: "【Minecraft】深夜くらふとっ！あくあマリンLOVE☆LOVE☆GOをこの手に・・！【湊あくあ】", url: "https://www.youtube.com/watch?v=_bfuue-luq0", publishedDate: "2020-09-26" },
      { title: "【Minecraft】夜のホロ鯖ぱーてぃーないと！！vs AQUAMARINGO!", url: "https://www.youtube.com/watch?v=N6H1udXvuRE", publishedDate: "2020-09-29" },
      { title: "【Minecraft】ついに！あくあマリン号完結編【湊あくあ/宝鐘マリン】", url: "https://www.youtube.com/watch?v=mqwBMDIsRJQ", publishedDate: "2020-10-05" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-02",
    separateSeriesReason: "登録再生リスト「ホロ鯖ハードコアマイクラ」(8本)に含まれない実況。あくあマリンGO建設計画",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-569",
    title: "Minecraft 配信まとめ(AKUKIN建設)",
    streamer: "湊あくあ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【AKUKIN建設】Emergency！第1回株主総会【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=F-qrv79PRao", publishedDate: "2020-10-27" },
      { title: "【AKUKIN建設】AKUKIN～BUNBUN~AKUKIN～【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=5tRTKC--p_M", publishedDate: "2020-10-29" },
      { title: "【Minecraft】AKUKIN建設！ホロ鯖Halloween night！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=HnUsWAok_Lk", publishedDate: "2020-11-01" },
      { title: "【AKUKIN建設】電車で街をぶんぶんぶん〜！したい！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=5vZqrFOPG8k", publishedDate: "2020-11-13" },
      { title: "【Minecraft】AKUKIN建設は今日も行く！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=i4-l-dIkYww", publishedDate: "2020-11-17" },
      { title: "【AKUKIN建設】ついに始動！地下帝国プロジェクト！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=PPXybL1bJb0", publishedDate: "2020-11-17" },
      { title: "【Minecraft】AKUKIN建設ぶんぶんぶん！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=egq_q7KCIIw", publishedDate: "2020-11-20" },
      { title: "【Minecraft】AKUKIN建設！時代は自動化ぶんぶん！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=eciK6t1dKKU", publishedDate: "2020-11-28" },
      { title: "【Minecraft】夜ふかしいいい！AKUKIN建設クラフト！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=yWiZBcMr_5Q", publishedDate: "2020-11-29" },
      { title: "【Minecraft】深夜のAKUKIN建設！今日もげんきいいいいい！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=jQd8NrsR-dA", publishedDate: "2020-12-08" },
      { title: "【#AKUKIN面接】求む！新入社員！面接会場はこちらです。【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=8Jkb48Ioj_E", publishedDate: "2020-12-26" },
      { title: "【Minecraft】AKUKIN建設ううう！！れっつごー！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=az3YDI9eWVk", publishedDate: "2021-01-16" },
      { title: "【#AKUKIN建設株主総会】綺麗な！本社が！欲しい！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=SECC3_aiZWc", publishedDate: "2021-01-24" },
      { title: "【#AKUKIN本社建設リレー】素敵な！本社を！みんなで作る！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=1E8uHA5r3uE", publishedDate: "2021-01-25" },
      { title: "【#AKUKIN本社建設リレー】ついに！本社完成！お披露目だあああ！！ 【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=YICTdOYB5qM", publishedDate: "2021-01-26" },
      { title: "【AKUKIN建設】新時代の給料システム－TARA GACHA－【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=bRYYJU88q6Y", publishedDate: "2021-02-03" },
      { title: "【Minecraft】AKUKIN社長のホロ鯖お忍び計画【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=PAVE5ykNRBs", publishedDate: "2021-08-08" },
      { title: "【ゲリラ】AKUKINは何度でも蘇る―・・・【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=iXY7m84ZEYw", publishedDate: "2022-02-17" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-02",
    separateSeriesReason: "登録再生リスト「ホロ鯖ハードコアマイクラ」(8本)に含まれない実況。継続企画AKUKIN建設",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-570",
    title: "ホロライブ秋の大運動会！白Aチーム視点【#ホロライブ運動会 / Minecraft】",
    streamer: "湊あくあ",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "ホロライブ秋の大運動会！白Aチーム視点【#ホロライブ運動会 / Minecraft】", url: "https://www.youtube.com/watch?v=qqXNceOPq5I", publishedDate: "2020-11-21" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-02",
    separateSeriesReason: "登録再生リスト「ホロ鯖ハードコアマイクラ」(8本)に含まれない実況。2020年の大運動会",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-571",
    title: "Minecraft 配信まとめ(エンドラRTA)",
    streamer: "湊あくあ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【Minecraft】あくあとエンダードラゴンRTA：練習編【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=2rJwMl0VUpM", publishedDate: "2020-12-24" },
      { title: "【Minecraft】ついに本番！聖夜のエンダードラゴンRTA！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=S5V8z-785M4", publishedDate: "2020-12-24" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-02",
    separateSeriesReason: "登録再生リスト「ホロ鯖ハードコアマイクラ」(8本)に含まれない実況。エンドラRTA企画",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-572",
    title: "Apex Legends 配信まとめ(ソロマスターちゃれんじ 2021年3〜4月)",
    streamer: "湊あくあ",
    game: "Apex Legends",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【APEX】ソロマスターちゃれんじ！一日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=sQ-1o5Nm88s", publishedDate: "2021-03-09" },
      { title: "【APEX】ソロマスターちゃれんじ！二日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=_uJPzev14y4", publishedDate: "2021-03-10" },
      { title: "【APEX】ソロマスターちゃれんじ！三日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=wfwg4Lhj79Y", publishedDate: "2021-03-12" },
      { title: "【APEX】ソロマスターちゃれんじ！四日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=StcHBb4AS3I", publishedDate: "2021-03-13" },
      { title: "【APEX】ソロマスターちゃれんじっ！涙のD3脱出編【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=42Q5M2Cqalw", publishedDate: "2021-03-14" },
      { title: "【APEX】目指せD2！ソロマスターちゃれんじっ！６日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=pXqUHGkp7xM", publishedDate: "2021-03-16" },
      { title: "【APEX】D1目指して！ソロマスターちゃれんじっ！七日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=qO8Ld-qLjb0", publishedDate: "2021-03-18" },
      { title: "【APEX】行くぞD1！ソロマスターちゃれんじっ！八日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=k3Nzow_OqQY", publishedDate: "2021-03-20" },
      { title: "【APEX】絶対行くぞ！ソロマスターちゃれんじっ！九日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=y3DCfZmX8iA", publishedDate: "2021-03-21" },
      { title: "【APEX】絶対行くんだ！ソロマスターちゃれんじっ！十日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=qHZwDxea7fQ", publishedDate: "2021-03-22" },
      { title: "【APEX】絶対にあきらめない！ソロマスターちゃれんじっ！十一日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=cibdBr9TkEo", publishedDate: "2021-03-23" },
      { title: "【APEX】くじけない！ソロマスターちゃれんじっ！最終日【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=rW8jSXVsW2E", publishedDate: "2021-03-24" },
      { title: "【APEX】復活のソロマスターちゃれんじっ！一日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=fkWB_8Yyt0A", publishedDate: "2021-04-03" },
      { title: "【APEX】行くよ！ソロマスターちゃれんじっ！新章：二日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=1kxCz6tt2MU", publishedDate: "2021-04-06" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-03,holo-minatoaqua-04,holo-minatoaqua-06",
    separateSeriesReason: "登録再生リスト3件(ソロマスS11・S18、V最協Startend)に含まれない実況。2021年春のソロマス挑戦",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-573",
    title: "Minecraft 配信まとめ(ハードコアちゃれんじ2021)",
    streamer: "湊あくあ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【Minecraft】ハードコアちゃれんじ！一日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=7Lt-b2Eq99Y", publishedDate: "2021-08-18" },
      { title: "【Minecraft】遂にネザーへ！ハードコアちゃれんじ２日目！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=e3yn9O7Pv84", publishedDate: "2021-08-31" },
      { title: "【最終回】エンドラ討伐する！ハードコアちゃれんじ３日目！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=q2mmOwuhQRc", publishedDate: "2021-09-01" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-02",
    separateSeriesReason: "登録再生リスト「ホロ鯖ハードコアマイクラ」(8本)に含まれない実況。2021年の別企画",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-574",
    title: "【本番】白組しか勝たん！！！！！！！！【#ホロライブ大運動会2021 】",
    streamer: "湊あくあ",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【本番】白組しか勝たん！！！！！！！！【#ホロライブ大運動会2021 】", url: "https://www.youtube.com/watch?v=GLAUrRYIpag", publishedDate: "2021-11-06" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-02",
    separateSeriesReason: "登録再生リスト「ホロ鯖ハードコアマイクラ」(8本)に含まれない実況。2021年の大運動会",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-575",
    title: "【運動会練習】白組！優勝！しか勝たん！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【運動会練習】白組！優勝！しか勝たん！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=fCSYzsbZbyM", publishedDate: "2022-10-31" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-02",
    separateSeriesReason: "登録再生リスト「ホロ鯖ハードコアマイクラ」(8本)に含まれない実況。2022年の運動会練習",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-576",
    title: "【APEX】全レジェンドチャンピオン取るまで終われないStartend！【湊あくあ/星街すいせい/常闇トワ】",
    streamer: "湊あくあ",
    game: "Apex Legends",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【APEX】全レジェンドチャンピオン取るまで終われないStartend！【湊あくあ/星街すいせい/常闇トワ】", url: "https://www.youtube.com/watch?v=upWym-nEjiA", publishedDate: "2023-06-10" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-03,holo-minatoaqua-04,holo-minatoaqua-06",
    separateSeriesReason: "登録再生リスト3件(ソロマスS11・S18、V最協Startend)に含まれない実況。2023年の別企画",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-577",
    title: "【#あくトワ１ブロック】あくトワてぇてぇするまで出られない部屋withすいせい【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【#あくトワ１ブロック】あくトワてぇてぇするまで出られない部屋withすいせい【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=0tAX8zKK6Qk", publishedDate: "2023-07-19" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-02",
    separateSeriesReason: "登録再生リスト「ホロ鯖ハードコアマイクラ」(8本)に含まれない実況。1ブロック企画",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-578",
    title: "【ELDEN RING】打倒裏ボス！？エルデンリングやるよおおおおおお！！！！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "ELDEN RING",
    genre: "action",
    format: "single",
    videos: [
      { title: "【ELDEN RING】打倒裏ボス！？エルデンリングやるよおおおおおお！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=O3QEdfbbdJU", publishedDate: "2024-05-11" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-09",
    separateSeriesReason: "登録再生リスト「ELDEN RING」(#1〜#7)に含まれない実況。本編完結後の単発",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-579",
    title: "ELDEN RING 配信まとめ(残機0チャレンジ)",
    streamer: "湊あくあ",
    game: "ELDEN RING",
    genre: "action",
    format: "multi",
    videos: [
      { title: "#1【ELDEN RING】残機０で即終了エルデンリングでクリア目指す！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=mDXRa9xiSbw", publishedDate: "2024-06-17" },
      { title: "#2【ELDEN RING】残機０で即終了エルデンリングでクリア目指す！１．５日目【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=NM5wBYbFuN0", publishedDate: "2024-06-18" },
      { title: "#3【ELDEN RING】残機０で即終了エルデンリングでクリア目指す！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=VueywPLwGl0", publishedDate: "2024-06-22" },
      { title: "#4【ELDEN RING】〇んだら即終了エルデンリングでクリア目指す！涙の最終回！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=G_LLskc8ZP0", publishedDate: "2024-06-25" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-09",
    separateSeriesReason: "登録再生リスト「ELDEN RING」(#1〜#7)に含まれない実況。残機0の別企画",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-580",
    title: "【 #ホロマイクラ人狼RPG 】マイクラで人狼ゲームやる！！！！！！！！！！【湊あくあ/ホロライブ】",
    streamer: "湊あくあ",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【 #ホロマイクラ人狼RPG 】マイクラで人狼ゲームやる！！！！！！！！！！【湊あくあ/ホロライブ】", url: "https://www.youtube.com/watch?v=xRQjXfm5kT4", publishedDate: "2024-08-04" }
    ],
    note: "再生リスト未収録分の補完",
    addedDate: "2026-11-29",
    separateSeriesFrom: "holo-minatoaqua-02",
    separateSeriesReason: "登録再生リスト「ホロ鯖ハードコアマイクラ」(8本)に含まれない実況。人狼RPGイベント",
    playlistCheckedAt: "2026-11-29"
  },
  {
    id: "single-581",
    title: "League of Legends 配信まとめ",
    streamer: "美暮ナリン",
    game: "League of Legends",
    genre: "other",
    format: "multi",
    videos: [
      { title: "【League of Legends】 first date on the rift! 【#VSPOEN #NarinMikure】", url: "https://www.youtube.com/watch?v=gvQBVZOxNTg", publishedDate: "2024-09-04" },
      { title: "【League of Legends】 orianna cute.. 【#VSPOEN #NarinMikure】", url: "https://www.youtube.com/watch?v=Dg0x4yfl5SA", publishedDate: "2024-11-19" },
      { title: "【League of Legends】 w/ dyrus, yuuhi-senpai, jira & axel syrios!! 【#VSPOEN #NarinMikure】", url: "https://www.youtube.com/watch?v=LCKxTRzLpek", publishedDate: "2024-12-26" },
      { title: "【League of Legends】 w/ viewers!! 【#VSPOEN #NarinMikure】", url: "https://www.youtube.com/watch?v=DVHbXpJg1KU", publishedDate: "2025-12-14" },
      { title: "【League of Legends】 vspo! en 5-stack omg 【#VSPOEN #NarinMikure】", url: "https://www.youtube.com/watch?v=sKk0tL4NKNY", publishedDate: "2026-04-02" },
      { title: "【League of Legends】 duo rank w/ juno YAY!!! 【#VSPOEN #NarinMikure】", url: "https://www.youtube.com/watch?v=0k8hoetHORI", publishedDate: "2026-05-14" },
      { title: "【League of Legends】 duo rank w/ juno YAY!!! 【#VSPOEN #NarinMikure】", url: "https://www.youtube.com/watch?v=rupd0yGfkCY", publishedDate: "2026-05-19" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-582",
    title: "【魔女の家MV | #1】立ち入ってはいけない場所に、迷い込んでしまった。【セラフ・ダズルガーデン/にじさんじ】",
    streamer: "セラフ・ダズルガーデン",
    game: "魔女の家",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【魔女の家MV | #1】立ち入ってはいけない場所に、迷い込んでしまった。【セラフ・ダズルガーデン/にじさんじ】", url: "https://www.youtube.com/watch?v=Dfx12AKC8No", publishedDate: "2023-03-10" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-583",
    title: "Fate/Grand Order 配信まとめ",
    streamer: "猫屋敷美紅",
    game: "Fate/Grand Order",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "〖FGO〗はじめまして！Fate/Grand Orderの世界を楽しみたい✨〖猫屋敷美紅 / にじさんじ〗", url: "https://www.youtube.com/watch?v=oW9AV9g8O5E", publishedDate: "2025-09-14" },
      { title: "〖FGO〗#2 第1部第一章を進めていこう✨〖猫屋敷美紅 / にじさんじ〗", url: "https://www.youtube.com/watch?v=f4muTo5bmz4", publishedDate: "2025-09-20" },
      { title: "〖FGO〗#3 第1部第一章の続きから✨〖猫屋敷美紅 / にじさんじ〗", url: "https://www.youtube.com/watch?v=b28o4-3L3Tg", publishedDate: "2025-09-21" },
      { title: "〖FGO〗#4 第1部第二章スタート✨〖猫屋敷美紅 / にじさんじ〗", url: "https://www.youtube.com/watch?v=4QXUYybB5DA", publishedDate: "2025-09-28" },
      { title: "〖FGO〗#5 第1部第二章第10節から✨〖猫屋敷美紅 / にじさんじ〗", url: "https://www.youtube.com/watch?v=Nfel4VnNlmQ", publishedDate: "2025-10-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-584",
    title: "ARK: Survival Evolved 配信まとめ(VCR ARK)",
    streamer: "常闇トワ",
    game: "ARK: Survival Evolved",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【VCR ARK】お助けマンがしたい～！！！って感じです！！【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=_En2fRX2jMw", publishedDate: "2023-10-04" },
      { title: "【VCR ARK】アルゲンのサドルは作りたいところｯ【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=JYOMlbKJseY", publishedDate: "2023-10-05" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-585",
    title: "ARK: Survival Evolved 配信まとめ(ホロ鯖ARK 2023)",
    streamer: "常闇トワ",
    game: "ARK: Survival Evolved",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【 ホロ鯖 ARK 】地に足を付けﾀｯ…！知識をつけてな…！！！【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=ITuYKBaTbps", publishedDate: "2023-11-02" },
      { title: "【 ホロ鯖 ARK 】PC変えました！！果たしてできるのか…？【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=F8YOm3ye2F8", publishedDate: "2023-11-09" },
      { title: "【 ホロ鯖 ARK 】ダンジョンに行きたいと思っているので、まずは引っ越し！【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=d3WCnDn-zHM", publishedDate: "2023-11-12" },
      { title: "【 ホロ鯖 ARK 】ダンジョンに行きますか～～！！！【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=AGyc4JtZZpo", publishedDate: "2023-11-14" },
      { title: "【 ホロ鯖 ARK 】ダンジョンに必要なデスモを捕まえて、ヒーラーも確保したい！【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=TtIT6XtiatM", publishedDate: "2023-11-16" },
      { title: "【 ホロ鯖 ARK 】トワも先生になる日が来たんか…！楽しさ教えながらダンジョン攻略！【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=3PDU0Z0ifu4", publishedDate: "2023-11-20" },
      { title: "【 ホロ鯖 ARK 】ダンジョンをすべて攻略果たしてできるのか…！準備はできてい…る…！【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=HjDq1rrqi5A", publishedDate: "2023-11-23" },
      { title: "【 ホロ鯖 ARK 】ギガノトテイムしてから中ボス攻略するぞ！【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=_sbYKmslqxM", publishedDate: "2023-11-26" },
      { title: "【 ホロ鯖 ARK 】VSドラゴン、VSフェンリル！！果たして勝てるのか！？【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=KLj3G24D9G0", publishedDate: "2023-12-01" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-586",
    title: "ARK: Survival Evolved 配信まとめ(ホロARK 2024)",
    streamer: "常闇トワ",
    game: "ARK: Survival Evolved",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【 #ホロARK 】待ってましたあ！ホロARK1日目🦕【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=fWJaOup3DXM", publishedDate: "2024-07-24" },
      { title: "【 #ホロARK 】今日こそは1匹捕まえるゾ！ホロARK2日目🦕【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=8i_I1LO2SR4", publishedDate: "2024-07-25" },
      { title: "【 #ホロARK 】ホロARK３日目🦕【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=JBS747sF6AE", publishedDate: "2024-07-26" },
      { title: "【 #ホロARK 】ホロARK４日目！！やるぞおおおおおおおおおおおおお【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=aRgOS6wWuhs", publishedDate: "2024-07-27" },
      { title: "【 #ホロARK 】ホロARK5日目！！鉄鉄鉄鉄鉄鉄鉄鉄【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=FhlxAv4NABA", publishedDate: "2024-07-28" },
      { title: "【 #ホロARK 】ホロARK7日目！！レイドやイベントなどなど【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=SsurGH2N8ck", publishedDate: "2024-07-30" },
      { title: "【 #ホロARK 】ホロARK６日目！！拠点復興【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=Crv7m7dRxkk", publishedDate: "2024-07-29" },
      { title: "【 #ホロARK 】ホロARK８日目！！最終日まであと1日！【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=SpofC0Yz-RQ", publishedDate: "2024-07-31" },
      { title: "【 #ホロARK 】最終日！！！地面に足を付けておくぞ！！！！！！！【常闇トワ/ホロライブ】", url: "https://www.youtube.com/watch?v=hIV2T8AGAUU", publishedDate: "2024-08-01" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-587",
    title: "ARK: Survival Ascended 配信まとめ(ロゼキャンARK)",
    streamer: "常闇トワ",
    game: "ARK: Survival Ascended",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "【 #ロゼキャンARK 】DAY1 │チームCこと、おかたづけできるもん！始動‼️【常闇トワ視点/ホロライブ】", url: "https://www.youtube.com/watch?v=Y1Gz4GlTB3s", publishedDate: "2026-09-05" },
      { title: "【 #ロゼキャンARK 】DAY2 │おかたづけできるもん‼️ポイント稼ぐぞお🔥【常闇トワ視点/ホロライブ】", url: "https://www.youtube.com/watch?v=FrLpfQdAzuw", publishedDate: "2026-09-06" },
      { title: "【 #ロゼキャンARK 】最終日 │おかたづけできるもん‼️まだ舞える🔥【常闇トワ視点/ホロライブ】", url: "https://www.youtube.com/watch?v=arAYHkUgA-4", publishedDate: "2026-09-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-588",
    title: "【 マイクラ 】 イブラヒムと1マスしかない世界でエンドラ討伐！？【 にじさんじ/エビオ 】",
    streamer: "エクス・アルビオ",
    game: "Minecraft",
    genre: "sandbox",
    format: "single",
    videos: [
      { title: "【 マイクラ 】 イブラヒムと1マスしかない世界でエンドラ討伐！？【 にじさんじ/エビオ 】", url: "https://www.youtube.com/watch?v=VeyOcJMIHo0", publishedDate: "2023-08-08" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08",
    separateSeriesFrom: "niji-exalbio-12,niji-exalbio-14",
    separateSeriesReason: "登録再生リスト「にじマイクラ占領戦」「効率厨マイクラ」に含まれない実況(1ブロックのマイクラ企画)",
    playlistCheckedAt: "2026-12-08"
  },
  {
    id: "single-589",
    title: "Minecraft 配信まとめ(ワンブロックハードコアマイクラ)",
    streamer: "エクス・アルビオ",
    game: "Minecraft",
    genre: "sandbox",
    format: "multi",
    videos: [
      { title: "1マスしかないマイクラ世界でハードコア！！with綾見ユラ『 Minecraft 』【 エビオ/にじさんじ 】", url: "https://www.youtube.com/watch?v=Dr2JRSRbhR8", publishedDate: "2026-03-05" },
      { title: "1マスしかないマイクラ世界でハードコアリベンジ！！withユラ『 Minecraft 』【 エビオ/にじさんじ 】", url: "https://www.youtube.com/watch?v=B_o7YYRAGk8", publishedDate: "2026-03-07" },
      { title: "1マスしかないマイクラ世界でハードコア！！ネザー編withユラ『 Minecraft 』【 エビオ/にじさんじ 】", url: "https://www.youtube.com/watch?v=myf-aYRkN1g", publishedDate: "2026-03-10" },
      { title: "1マスしかないマイクラ世界でハードコア！！＆綾見ユラ『 Minecraft 』【 エビオ/にじさんじ 】", url: "https://www.youtube.com/watch?v=Xtr4K9PVVNg", publishedDate: "2026-03-13" },
      { title: "1マスしかないマイクラ世界でハードコア！！vsユラ綾見『 Minecraft 』【 エビオ/にじさんじ 】", url: "https://www.youtube.com/watch?v=dW12klXZ9Fk", publishedDate: "2026-03-16" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08",
    separateSeriesFrom: "niji-exalbio-12,niji-exalbio-14",
    separateSeriesReason: "登録再生リスト「にじマイクラ占領戦」「効率厨マイクラ」に含まれない実況(1ブロックのマイクラ企画)",
    playlistCheckedAt: "2026-12-08"
  },
  {
    id: "single-590",
    title: "【VALORANT】#にじヴァロ紅白戦　頭判定でかい僕は不利なのでは！？【アルス・アルマル/にじさんじ】",
    streamer: "アルス・アルマル",
    game: "VALORANT",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【VALORANT】#にじヴァロ紅白戦　頭判定でかい僕は不利なのでは！？【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=6IJTZv9w708", publishedDate: "2020-06-02" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-591",
    title: "VALORANT 配信まとめ(くそじわばろらんと 2022〜2023)",
    streamer: "アルス・アルマル",
    game: "VALORANT",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【VALORANT】数億年ぶりのばろ【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=pkhodcV9cAI", publishedDate: "2022-01-24" },
      { title: "#02【VALORANT】アルスのVALO、くそじわる　【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=jLolLjrzwdk", publishedDate: "2022-01-27" },
      { title: "#03【VALORANT】くそじわヴァロラント【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=448OqokH41o", publishedDate: "2022-02-22" },
      { title: "【VALORANT】復活！！くそじわばろらんと【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=lek1_zt-TUU", publishedDate: "2023-11-04" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-592",
    title: "【VALORANT】にじ女子フルパ！妖精さんがんばるぞ！ 【アルス・アルマル/にじさんじ】",
    streamer: "アルス・アルマル",
    game: "VALORANT",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【VALORANT】にじ女子フルパ！妖精さんがんばるぞ！ 【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=rwvUF-Gel_8", publishedDate: "2023-12-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-593",
    title: "【VALORANT】フルパに誘ってもらいました 【アルス・アルマル/にじさんじ】",
    streamer: "アルス・アルマル",
    game: "VALORANT",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【VALORANT】フルパに誘ってもらいました 【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=iXWbNpsXLu4", publishedDate: "2023-12-07" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-594",
    title: "【VALORANT】 にじVALO忘年会【アルス・アルマル/にじさんじ】",
    streamer: "アルス・アルマル",
    game: "VALORANT",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【VALORANT】 にじVALO忘年会【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=goA-I8uFSVI", publishedDate: "2023-12-28" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-595",
    title: "VALORANT 配信まとめ(復活のくそじわばろらんと)",
    streamer: "アルス・アルマル",
    game: "VALORANT",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "#01【 VALORANT 】復活のくそじわばろらんと【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=8zXY42cqpx4", publishedDate: "2024-09-04" },
      { title: "#02【 VALORANT 】復活のくそじわばろらんと【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=h71Dzq9GBhU", publishedDate: "2024-09-05" },
      { title: "【 VALORANT 】ローレン先生に教わるくそじわばろらんと【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=W1fmA_n-aJA", publishedDate: "2024-09-10" },
      { title: "#03【 VALORANT 】くそじわばろらんと【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=ItYBzZs5nQE", publishedDate: "2024-09-13" },
      { title: "#04【 VALORANT 】くそじわばろらんと ～ランク認定編～【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=FLLdDT0BTrs", publishedDate: "2024-09-24" },
      { title: "#05【 VALORANT 】深夜のくそじわばろらんと ～アイアン～【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=uRnn5ZSlrM4", publishedDate: "2024-09-25" },
      { title: "#06【 VALORANT 】深夜のくそじわばろらんと ～ぶろんず～【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=a4vbW4Cfb94", publishedDate: "2024-10-01" },
      { title: "#07【 VALORANT 】深夜のくそじわばろらんと ～あいあん～【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=93kJT1SOD4Q", publishedDate: "2024-10-02" },
      { title: "#09【 VALORANT 】深夜のくそじわばろらんと ～ぶろんず～【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=hrIrI7o5xos", publishedDate: "2024-10-04" },
      { title: "#08【 VALORANT 】深夜のくそじわばろらんと ～あいあん～【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=RFfJV9XUzk4", publishedDate: "2024-10-03" },
      { title: "【 VALORANT 】第２回 ローレン先生に教わるくそじわ のびしろ ばろらんと【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=fs-FvU_mqe0", publishedDate: "2024-10-06" },
      { title: "#10【 VALORANT 】深夜のくそじわばろらんと ～ぶろんず～【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=-AWXzLjay0g", publishedDate: "2024-10-05" },
      { title: "#11【 VALORANT 】早朝のくそじわばろらんと ～ジェット練習編～【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=9q2cZ9anoVc", publishedDate: "2024-10-06" },
      { title: "#12【 VALORANT 】くそじわばろらんと ～シルバー耐久の予定だった～【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=rGfLODZRFgU", publishedDate: "2024-10-11" },
      { title: "#13【 VALORANT 】くそじわばろらんと　ジェット２日め ～ブロンズ３～【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=mDkt5GAHVNE", publishedDate: "2024-10-13" },
      { title: "#14【 VALORANT 】くそじわばろらんと　ジェット3日め ～ブロンズ３～【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=xa4bilnFwUU", publishedDate: "2024-10-15" },
      { title: "#15【 VALORANT 】くそじわばろらんと　 ～ブロンズ３～【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=Sb2i35sv1PI", publishedDate: "2024-10-16" },
      { title: "#16【 VALORANT 】くそじわばろらんと　 ～ブロンズ～【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=WF5SnWuXqzI", publishedDate: "2024-10-17" },
      { title: "#17【 VALORANT 】くそじわばろらんと　 ~マップ勉強編~【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=LOy-Td4oEbM", publishedDate: "2024-12-24" },
      { title: "#18【 VALORANT 】くそじわばろらんと　 ~しすこさんと~【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=OCa9L-FuebY", publishedDate: "2025-01-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-596",
    title: "【VALORANT】みんなでカスタムだあ【アルス・アルマル/にじさんじ】",
    streamer: "アルス・アルマル",
    game: "VALORANT",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【VALORANT】みんなでカスタムだあ【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=HrjNxCxbm1M", publishedDate: "2024-11-06" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-597",
    title: "【VALORANT】まおちゃんとあそぶ【アルス・アルマル/にじさんじ】",
    streamer: "アルス・アルマル",
    game: "VALORANT",
    genre: "fps",
    format: "single",
    videos: [
      { title: "【VALORANT】まおちゃんとあそぶ【アルス・アルマル/にじさんじ】", url: "https://www.youtube.com/watch?v=RJ_nkaRi80I", publishedDate: "2024-11-15" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-598",
    title: "ゼンレスゾーンゼロ 配信まとめ",
    streamer: "酒寄颯馬",
    game: "ゼンレスゾーンゼロ",
    genre: "rpg",
    format: "multi",
    videos: [
      { title: "【ゼンゼロ】初めてのゼンゼロ【酒寄颯馬/にじさんじ】", url: "https://www.youtube.com/watch?v=gVreIkTd4IU", publishedDate: "2025-01-10" },
      { title: "【ゼンゼロ】第1章はじまり【酒寄颯馬/にじさんじ】", url: "https://www.youtube.com/watch?v=oDsRE0mnJv0", publishedDate: "2025-01-12" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-599",
    title: "Apex Legends 配信まとめ",
    streamer: "Sonny Brisko",
    game: "Apex Legends",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【APEX LEGENDS】carry me pls (w/ reimu + uki)【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=0CiFVy22dAA", publishedDate: "2022-03-11" },
      { title: "【APEX LEGENDS】teach me senpai! (w/ selen)【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=THShg3vlOPY", publishedDate: "2022-03-24" },
      { title: "【APEX】APEX OPERATORS w/ Bon【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=762U2gXuQ8s", publishedDate: "2022-04-11" },
      { title: "【APEX】grinding legends (w/ Alban and Suha)【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=VGRbTCqSd8o", publishedDate: "2022-05-25" },
      { title: "【APEX】solo grinding arc【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=0m-0BTKKp2I", publishedDate: "2022-05-30" },
      { title: "【APEX】SABOTAGING MY SENPAI'S KILLS WOOOO【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=K7-1MuR7zx0", publishedDate: "2022-07-14" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-600",
    title: "DUSK 配信まとめ",
    streamer: "Sonny Brisko",
    game: "DUSK",
    genre: "fps",
    format: "multi",
    videos: [
      { title: "【DUSK】the son will rise【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=J0hQ6petMNU", publishedDate: "2022-03-25" },
      { title: "【DUSK】until dawn【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=SNU8kVns1uM", publishedDate: "2022-03-30" },
      { title: "【DUSK】the son will fall...【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=Wc2Er-9o2lI", publishedDate: "2022-04-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-601",
    title: "Ghostrunner 配信まとめ",
    streamer: "Sonny Brisko",
    game: "Ghostrunner",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【Ghostrunner】shmoovin and shmurderin【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=OujSM4l5-9I", publishedDate: "2022-04-26" },
      { title: "【Ghostrunner】running ghost game【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=3XdWEB4Q1qc", publishedDate: "2022-05-05" },
      { title: "【Ghostrunner】ghost that runs【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=pLi6jbS1Shs", publishedDate: "2022-05-09" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-602",
    title: "HITMAN 配信まとめ",
    streamer: "Sonny Brisko",
    game: "HITMAN",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【HITMAN】going undercover【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=bb0-Eqkfp0k", publishedDate: "2022-05-12" },
      { title: "【HITMAN】perfect stealth assasination【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=ybK3s17jjko", publishedDate: "2022-05-17" },
      { title: "【HITMAN】onsen ninja【NIJISANJI EN | Sonny Brisko】", url: "https://www.youtube.com/watch?v=zwzN_iXkacY", publishedDate: "2022-05-23" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-603",
    title: "ストリートファイター6 配信まとめ",
    streamer: "蝸堂みかる",
    game: "ストリートファイター6",
    genre: "action",
    format: "multi",
    videos: [
      { title: "【 Street Fighter 6 】 🔰 スト6　始めてみる！ 【 にじさんじ / 蝸堂みかる 】", url: "https://www.youtube.com/watch?v=Nahrd4sOK2c", publishedDate: "2026-05-05" },
      { title: "【 Street Fighter 6 】 🔰 スト6　どんな練習をすればいいのだ？ 【 にじさんじ / 蝸堂みかる 】", url: "https://www.youtube.com/watch?v=YCZQ5HQsJZ0", publishedDate: "2026-05-09" },
      { title: "【 Street Fighter 6 】 🔰 スト6　ガチャガチャ大会卒業したい 【 にじさんじ / 蝸堂みかる 】", url: "https://www.youtube.com/watch?v=PmJ1cut8sKo", publishedDate: "2026-05-13" },
      { title: "【 Street Fighter 6 】 🔰 スト6　お久しぶりです。学び直しです 【 にじさんじ / 蝸堂みかる 】", url: "https://www.youtube.com/watch?v=8Af81Ps8QtE", publishedDate: "2026-06-17" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-08"
  },
  {
    id: "single-604",
    title: "魔法少女ノ魔女裁判 配信まとめ",
    streamer: "五十嵐梨花",
    game: "魔法少女ノ魔女裁判",
    genre: "horror",
    format: "multi",
    videos: [
      { title: "魔法少女ノ魔女裁判┊︎#1 この中に、魔女になった少女がいる【 にじさんじ / 五十嵐梨花 】", url: "https://www.youtube.com/watch?v=Yk5fJ29j_ZM", publishedDate: "2026-09-28" },
      { title: "魔法少女ノ魔女裁判┊︎#2 嫉妬はとても醜い感情【 にじさんじ / 五十嵐梨花 】", url: "https://www.youtube.com/watch?v=rrM_lNgXnaY", publishedDate: "2026-09-29" },
      { title: "魔法少女ノ魔女裁判┊︎#2.5 脱出させてください【 にじさんじ / 五十嵐梨花 】", url: "https://www.youtube.com/watch?v=5AJ5eoh9KXs", publishedDate: "2026-10-01" },
      { title: "魔法少女ノ魔女裁判┊︎#3 勘違いと嘘【 にじさんじ / 五十嵐梨花 】", url: "https://www.youtube.com/watch?v=6h9I3fvO8I0", publishedDate: "2026-10-02" },
      { title: "魔法少女ノ魔女裁判┊︎#4 第3話裁判~ 勘違いと嘘【 にじさんじ / 五十嵐梨花 】", url: "https://www.youtube.com/watch?v=2eJA3Hqnr-c", publishedDate: "2026-10-03" },
      { title: "魔法少女ノ魔女裁判┊︎#5 第4話~ ずっとこのままなんて【 にじさんじ / 五十嵐梨花 】", url: "https://www.youtube.com/watch?v=JbIYbL6oeWc", publishedDate: "2026-10-06" },
      { title: "魔法少女ノ魔女裁判┊︎#6 第5話~ もう勘弁してください…【 にじさんじ / 五十嵐梨花 】", url: "https://www.youtube.com/watch?v=4x12-o8YQ8o", publishedDate: "2026-10-09" },
      { title: "魔法少女ノ魔女裁判┊︎#7 第6話~ どういうことだァ？【 にじさんじ / 五十嵐梨花 】", url: "https://www.youtube.com/watch?v=op-AmVSrzto", publishedDate: "2026-10-11" },
      { title: "魔法少女ノ魔女裁判┊︎#8 第6話裁判~ もうやめてェ！！！【 にじさんじ / 五十嵐梨花 】", url: "https://www.youtube.com/watch?v=voghkK4c-vc", publishedDate: "2026-10-13" },
      { title: "魔法少女ノ魔女裁判┊︎#9 第7話~ 実はおもしれー女【 にじさんじ / 五十嵐梨花 】", url: "https://www.youtube.com/watch?v=N4ekxcXYJ6g", publishedDate: "2026-10-16" },
      { title: "魔法少女ノ魔女裁判┊︎#10 第8話~ 家族の絆【 にじさんじ / 五十嵐梨花 】", url: "https://www.youtube.com/watch?v=Oa6_Vwp0YqE", publishedDate: "2026-10-18" },
      { title: "魔法少女ノ魔女裁判┊︎#11 第9話~ 幸せを探して【 にじさんじ / 五十嵐梨花 】", url: "https://www.youtube.com/watch?v=aZRax1nShT8", publishedDate: "2026-10-29" },
      { title: "魔法少女ノ魔女裁判┊︎#12 第10話~ みんなを信じる【 にじさんじ / 五十嵐梨花 】", url: "https://www.youtube.com/watch?v=-xgb8HqM6OA", publishedDate: "2026-11-12" },
      { title: "魔法少女ノ魔女裁判┊︎#13 最終章~ 全員救う【 にじさんじ / 五十嵐梨花 】", url: "https://www.youtube.com/watch?v=QiBJhxD5DIo", publishedDate: "2026-11-16" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-10"
  },
  {
    id: "single-605",
    title: "【魔法少女ノ魔女裁判】IKZ 圧倒的高評価の神ゲー味見させてください【NIJISANJI EN￤Meloco Kyoran】",
    streamer: "Meloco Kyoran",
    game: "魔法少女ノ魔女裁判",
    genre: "horror",
    format: "single",
    videos: [
      { title: "【魔法少女ノ魔女裁判】IKZ 圧倒的高評価の神ゲー味見させてください【NIJISANJI EN￤Meloco Kyoran】", url: "https://www.youtube.com/watch?v=myG8RcsyKD0", publishedDate: "2026-08-22" }
    ],
    note: "専用再生リストなし",
    addedDate: "2026-12-10"
  }
];
