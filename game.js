/**
 * ゲーム詳細ページの meta description(og:description / twitter:description も同じ文)を作る(DOM に触れない純粋関数)。
 * そのゲームを実況しているVTuberを、登録データから決まる順(このゲームの再生リスト件数が多い順 → 同数なら動画本数の
 * 合計が多い順 → 最終更新日が新しい順 → 名前の文字コード順)に最大3名まで挙げ、事実(VTuber名・組数・再生リスト件数・
 * 動画本数・最終更新日)だけで説明する。評価を表す言葉(人気・代表等)は使わない。名前は途中で切らず、長い場合は挙げる数を減らす。
 * 件数は実在するものだけ書く(再生リストのみ / 再生リストと単発実況 / 単発実況のみ)。単発実況のVTuberも挙げる対象に含む。
 * 再生リストも単発実況も無い(noindex の)ゲームと、GAME_DESC_LEGACY_GAMES のゲームは従来の文面のまま。
 *   items: そのゲームの再生リスト / standalone: 単発実況
 */
// ---------- 関連商品(楽天アフィリエイト。登録データは data-affiliate.js の GAME_AFFILIATE) ----------
// 楽天の正規アフィリエイトリンクのホストだけを許可する(https のみ・ユーザー情報やポート指定のあるURLは不可)。
const AFFILIATE_MAX_ITEMS = 6;
const AFFILIATE_LINK_REL = "sponsored noopener noreferrer";
const RAKUTEN_AFFILIATE_HOSTS = new Set(["hb.afl.rakuten.co.jp"]);
// 商品画像(imageUrl)として許可するホスト。楽天アフィリエイトの公式画面(商品リンク作成で出力されるHTMLの
// <img src>)で確認できたものだけを追加する。ここに無いホストの画像は表示せずテキストリンクになる。
//   hbb.afl.rakuten.co.jp: 楽天アフィリエイトの商品リンク(画像)生成HTMLで確認(2026-11-21)
const RAKUTEN_AFFILIATE_IMAGE_HOSTS = new Set(["hbb.afl.rakuten.co.jp"]);

function isHttpsUrlOnHosts(url, hosts) {
  if (typeof url !== "string" || !url) return false;
  let parsed;
  try {
    parsed = new URL(url);
  } catch (e) {
    return false;
  }
  return parsed.protocol === "https:" &&
    hosts.has(parsed.hostname) &&
    parsed.port === "" && !parsed.username && !parsed.password;
}

function isRakutenAffiliateUrl(url) {
  return isHttpsUrlOnHosts(url, RAKUTEN_AFFILIATE_HOSTS);
}

function isRakutenAffiliateImageUrl(url) {
  return isHttpsUrlOnHosts(url, RAKUTEN_AFFILIATE_IMAGE_HOSTS);
}

// 表示してよい商品リンクだけを返す(未登録・不正なURL・空の商品名は除外。DOM に触れない純粋関数)。
// imageUrl は許可ホストの https URL のときだけ残す(それ以外は付けず、テキストリンクとして表示する)。
function affiliateItemsOf(game, data) {
  if (!data || typeof data !== "object" || !Object.prototype.hasOwnProperty.call(data, game)) return [];
  const list = data[game];
  if (!Array.isArray(list)) return [];
  return list
    .filter((it) => it && typeof it.label === "string" && it.label.trim() && isRakutenAffiliateUrl(it.url))
    .slice(0, AFFILIATE_MAX_ITEMS)
    .map((it) => {
      const item = { label: it.label.trim(), url: it.url };
      if (isRakutenAffiliateImageUrl(it.imageUrl)) item.imageUrl = it.imageUrl;
      return item;
    });
}

// 画像付きカード(画像 + 商品名を1つのリンクで包む)。画像が読み込めない場合は画像枠を隠し、商品名のリンクだけ残す。
function createAffiliateCardLink(doc, item) {
  const a = doc.createElement("a");
  a.className = "affiliate-card-link";
  const imageBox = doc.createElement("span");
  imageBox.className = "affiliate-card-image";
  const img = doc.createElement("img");
  img.alt = "";  // 商品名を直後にテキストで表示するため、読み上げの重複を避ける
  img.loading = "lazy";
  img.decoding = "async";
  img.addEventListener("error", () => { imageBox.hidden = true; });
  img.src = item.imageUrl;
  imageBox.appendChild(img);
  const name = doc.createElement("span");
  name.className = "affiliate-card-name";
  name.textContent = item.label;
  a.appendChild(imageBox);
  a.appendChild(name);
  return a;
}

// 関連商品欄を描画する。商品名・URLは textContent / href プロパティで設定し、HTML文字列として挿入しない。
// 表示する商品が無ければ欄を非表示のままにして false を返す。
function renderAffiliateSection(doc, items) {
  const section = doc.getElementById("game-affiliate-section");
  const list = doc.getElementById("game-affiliate-list");
  if (!section || !list) return false;
  while (list.firstChild) list.removeChild(list.firstChild);
  if (!items || items.length === 0) {
    section.hidden = true;
    return false;
  }
  for (const item of items) {
    const li = doc.createElement("li");
    let a;
    if (item.imageUrl) {
      li.className = "affiliate-card";
      a = createAffiliateCardLink(doc, item);
    } else {
      a = doc.createElement("a");
      a.textContent = item.label;
    }
    a.href = item.url;
    a.target = "_blank";
    a.rel = AFFILIATE_LINK_REL;
    li.appendChild(a);
    list.appendChild(li);
  }
  section.hidden = false;
  return true;
}

const GAME_DESC_MAX_STREAMERS = 3;
const GAME_DESC_STREAMER_NAMES_MAX_CHARS = 30;
// 正規ゲーム名の設計(統合・分割)を保留中のゲーム。再生リストとの対応が今後変わりうるため、
// VTuber名を挙げず従来の文面のままにする(ポケポケ / Pocket、Overwatch)。
// Overwatch 2 は Overwatch に統合済み(alias)。
const GAME_DESC_LEGACY_GAMES = new Set([
  "ポケモンカードゲーム Pokémon Trading Card Game Pocket",
  "ポケポケ",
  "Overwatch",
]);
// ゲーム名だけではページの役割が伝わらないゲーム(複数作品をまとめた再生リストの受け皿など)の見出し・title・冒頭文と、
// description の書き出し。ここに無いゲームは従来どおり。件数・VTuber名は他のゲームと同じく自動で入る(数値は書かない)。
// URL・canonical・robots・お気に入り等に使う名前はゲーム名のまま変えない。
//   heading: H1・パンくず / title: <title>(" | サイト名" は自動) / lead: 冒頭の説明 / subject: description の「◯◯をまとめたページです」の◯◯
const GAME_PAGE_ROLES = {
  "ポケモンシリーズ": {
    heading: "ポケモン(複数作品まとめ)",
    title: "複数のポケモン作品をまたぐVTuber実況・企画の再生リスト",
    lead: "複数のポケモン作品をまたいで実況した再生リストや、シリーズを通した企画(通しプレイ・縛りなど)をまとめています。作品ごとの実況は、各作品のページから探せます。",
    subject: "複数のポケモン作品をまたぐVTuber実況・企画",
  },
  "星のカービィシリーズ": {
    heading: "カービィ(複数作品まとめ)",
    title: "複数のカービィ作品にわたるVTuber実況の再生リスト",
    lead: "複数のカービィ作品をひとつにまとめた、VTuberの実況再生リストを掲載しています。作品ごとの実況は、各作品のページから探せます。",
    subject: "複数のカービィ作品にわたるVTuber実況",
  },
  "パラノマサイト": {
    heading: "パラノマサイト(シリーズ総合)",
    title: "パラノマサイトを実況しているVTuber一覧｜シリーズ総合",
    lead: "パラノマサイトシリーズのVTuber実況のうち、作品を区別していない再生リストを掲載しています。本所七不思議・伊勢人魚物語の実況は、関連ゲーム欄の各作品のページから探せます。",
    subject: "パラノマサイトシリーズのVTuber実況",
  },
};
const gamePageRoleOf = (game) => (Object.prototype.hasOwnProperty.call(GAME_PAGE_ROLES, game) ? GAME_PAGE_ROLES[game] : null);
// 検索で略称が使われているゲーム(Search Console の実際の検索語句で確認できたものだけ)の title と、
// description の書き出し。正式名称は残して略称を添える。件数・VTuber名は他のゲームと同じく自動で入る。
// H1・パンくず・冒頭文・URL・canonical・お気に入り等はゲーム名のまま変えない。
//   title: <title>("｜サイト名" は自動) / subject: description の「◯◯をまとめたページです」の◯◯
const GAME_ABBREVIATION_META = {
  "ストリートファイター6": {
    title: "ストリートファイター6（スト6）のVTuber実況一覧",
    subject: "ストリートファイター6（スト6）のVTuber実況",
  },
};
// 検索結果での見え方(Search Console の実績で確認した検索語句)に合わせて、title だけを個別に差し替えるゲーム。
// ゲーム名は正式名称のまま・略称は添えない。他のゲームの title は変えない。description・H1・canonical は共通の生成のまま。
//   title: <title>(" | サイト名" は自動)
const GAME_TITLE_OVERRIDES = {
  "Apex Legends": { title: "Apex LegendsのVTuber実況者一覧 | 再生リスト・単発実況" },
};
const gameTitleOverrideOf = (game) => (Object.prototype.hasOwnProperty.call(GAME_TITLE_OVERRIDES, game) ? GAME_TITLE_OVERRIDES[game] : null);
const gameAbbreviationMetaOf = (game) => (Object.prototype.hasOwnProperty.call(GAME_ABBREVIATION_META, game) ? GAME_ABBREVIATION_META[game] : null);
// 複数作品をまとめた収録版(キー)と、その収録作品。どちらも独立したゲームのまま、関連ゲーム欄の先頭で互いへ案内する
// (まとめ版 → 収録作品すべて / 収録作品 → まとめ版)。自動で選ぶ関連ゲームはこれまでどおり後ろに並べる。
// シリーズ総合ページ(キー)と各作品も同じ仕組みで互いへ案内する(総合ページ → 各作品 / 各作品 → 総合ページ)。
const GAME_COLLECTION_LINKS = {
  "逆転裁判123 成歩堂セレクション": ["逆転裁判", "逆転裁判2", "逆転裁判3"],
  "逆転裁判456 王泥喜セレクション": ["逆転裁判4", "逆転裁判5", "逆転裁判6"],
  "パラノマサイト": ["パラノマサイト FILE23 本所七不思議", "パラノマサイト FILE38 伊勢人魚物語"],
};
function collectionLinksOf(game) {
  if (Object.prototype.hasOwnProperty.call(GAME_COLLECTION_LINKS, game)) return GAME_COLLECTION_LINKS[game].slice();
  return Object.keys(GAME_COLLECTION_LINKS).filter((c) => GAME_COLLECTION_LINKS[c].indexOf(game) >= 0);
}

/**
 * このゲームから案内する公開中のゲームシリーズページ(data-series.js の SERIES_PAGES)。無ければ null。
 *   member: シリーズ本編の作品(games)/ hub: 複数作品をまとめた再生リストの受け皿(hubGame)
 * publish が true のシリーズだけを見る(true のシリーズが公開条件を満たすことは check-site が保証する)。
 * relatedGames(別シリーズの関連作品)は所属として扱わない。GAMES の series 欄は使わない(誤った設定が混ざるため)。
 */
function publishedSeriesLinkOf(game, seriesPages) {
  if (!game || !seriesPages) return null;
  for (const id of Object.keys(seriesPages)) {
    const def = seriesPages[id];
    if (!def || def.publish !== true) continue;
    if ((def.games || []).indexOf(game) >= 0) return { id: id, name: def.name, kind: "member" };
    if (def.hubGame && def.hubGame === game) return { id: id, name: def.name, kind: "hub" };
  }
  return null;
}
const seriesPageHref = (id) => "series.html?series=" + encodeURIComponent(id);

function pickGameDescriptionStreamers(items, standalone) {
  const stats = new Map();
  const bump = (streamer, videos, date) => {
    const s = stats.get(streamer) || { name: streamer, count: 0, videos: 0, latest: "" };
    s.count += 1;
    s.videos += videos;
    if (date && date > s.latest) s.latest = date;
    stats.set(streamer, s);
  };
  items.forEach((p) => bump(p.streamer, p.videoCount || 0, p.updatedDate || p.addedDate || ""));
  (standalone || []).forEach((p) => bump(p.streamer, standalonePlayCount(p), p.addedDate || ""));
  return [...stats.values()].sort((a, b) =>
    b.count - a.count || b.videos - a.videos || (a.latest < b.latest ? 1 : a.latest > b.latest ? -1 : 0) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

function buildGameDescription(game, items, standalone) {
  const streamers = pickGameDescriptionStreamers(items, standalone);
  const totalVideos = items.reduce((sum, p) => sum + (p.videoCount || 0), 0) +
    (standalone || []).reduce((sum, p) => sum + standalonePlayCount(p), 0);
  const lastUpdated = items.reduce((latest, p) => {
    const d = p.updatedDate || p.addedDate || "";
    return d && d > latest ? d : latest;
  }, "");
  const standaloneCount = (standalone || []).length;
  if ((!items.length && !standaloneCount) || GAME_DESC_LEGACY_GAMES.has(game)) {
    return gameDisplayName(game) + "を実況しているVTuberの再生リスト・動画をまとめて紹介。実況VTuber" + streamers.length + "組・再生リスト" + items.length + "件" +
      (totalVideos ? "・動画" + totalVideos + "本" : "") + (lastUpdated ? "(最終更新: " + formatDate(lastUpdated) + ")" : "") + "。";
  }
  const named = [];
  let chars = 0;
  for (const s of streamers.slice(0, GAME_DESC_MAX_STREAMERS)) {
    if (named.length && chars + s.name.length > GAME_DESC_STREAMER_NAMES_MAX_CHARS) break;
    named.push(s.name);
    chars += s.name.length;
  }
  const who = named.length === streamers.length
    ? (named.length === 2 ? named[0] + "と" + named[1] : named.join("、"))
    : named.join("、") + "など" + streamers.length + "組";
  const details = [];
  if (totalVideos) details.push("動画" + totalVideos + "本");
  if (lastUpdated) details.push("最終更新 " + formatDate(lastUpdated));
  // 件数は実在するものだけ書く: 再生リストのみ / 再生リスト・単発実況 / 単発実況のみ
  const contents = [];
  if (items.length) contents.push("再生リスト" + items.length + "件");
  if (standaloneCount) contents.push("単発実況" + standaloneCount + "件");
  const role = gamePageRoleOf(game);
  const abbr = gameAbbreviationMetaOf(game);
  // 書き出しは「探せること」を先に伝える。VTuberが1組だけのときは「一覧」と言わない。
  // 役割を明記するページ・略称を添えるページは、従来どおりそれぞれの subject を主語にする。
  const finder = (streamers.length > 1 ? "一覧で" : "") + "探せます。";
  const opening = role || abbr ? (role ? role.subject : abbr.subject) + "を" + finder : gameDisplayName(game) + "を実況するVTuberを" + finder;
  return opening + who + "の" + contents.join("・") +
    (details.length ? "(" + details.join("・") + ")" : "") + "を掲載しています。";
}

(function () {
  const game = getQueryParam("game") || "";

  // このゲームの再生リスト(items)と関連ゲームの候補(related)を受け取って描画する。
  //   通常は分割データ(data/games/NN.js)から受け取る。related は [[ゲーム名, 件数], ...]。
  //   data-playlists.js を使う従来の経路では related が null になり、下で全件から集計する。
  startDetailPage("games", game, getPlaylistsByGame, renderGamePage);

  function renderGamePage(items, relatedFromData) {
    // ゲーム一覧(GAMES)に無く、再生リスト・単発実況も1件も無い名前は存在しないゲームとして扱う。
    // GAMESに登録済みで再生リストがまだ無いゲームは、従来どおり空のページ(noindex)を表示する。
    const hasAnyPlay =
      items.length > 0 ||
      (typeof STANDALONE_PLAYS !== "undefined" && STANDALONE_PLAYS.some((p) => p.game === game));
    if (!gameCatalogOf(game) && !hasAnyPlay) {
      renderNotFoundPage({
        title: game ? "ゲームが見つかりません" : "ゲームが指定されていません",
        message: game
          ? "「" + game + "」というゲームは、ぶいゲーに登録されていません。名前が変わったか、URLが間違っている可能性があります。"
          : "表示するゲームが指定されていません。",
        backHref: "games.html",
        backLabel: "ゲーム一覧へ戻る",
        docTitle: "ゲームが見つかりません | " + SITE_NAME,
      });
      return;
    }

    const role = gamePageRoleOf(game);
    document.getElementById("page-title").textContent = game
      ? (role ? role.heading : gameDisplayName(game))
      : "ゲームが指定されていません";
    document.getElementById("breadcrumb-current").textContent = game ? (role ? role.heading : gameDisplayName(game)) : "不明なゲーム";
    const pageLeadEl = document.getElementById("page-lead");
    if (pageLeadEl && game) {
      pageLeadEl.textContent = role ? role.lead : "VTuberによる" + gameDisplayName(game) + "実況・再生リストをまとめています。";
    }

    if (game) {
      recordRecentlyViewed("game", { key: game, label: gameDisplayName(game), url: gameUrl(game) });
      initFavoriteButton(document.getElementById("favorite-btn"), "game", { key: game, label: gameDisplayName(game), url: gameUrl(game) });
    }

    const catalog = gameCatalogOf(game);
    const metaEl = document.getElementById("page-meta");
    // 公開中のシリーズページがあれば、同じ行(シリーズ表示)をそのページへのリンクにする(新しい行は増やさない)
    const seriesLink = publishedSeriesLinkOf(game, typeof SERIES_PAGES === "undefined" ? null : SERIES_PAGES);
    if (metaEl && seriesLink) {
      const a = document.createElement("a");
      a.href = seriesPageHref(seriesLink.id);
      a.textContent = seriesLink.kind === "hub" ? seriesLink.name + "のVTuber実況(作品別一覧)" : seriesLink.name + "の作品別一覧";
      metaEl.replaceChildren(seriesLink.kind === "hub" ? "作品別に探す: " : "シリーズ: ", a);
      metaEl.hidden = false;
    } else if (metaEl && catalog && catalog.series) {
      metaEl.textContent = "シリーズ: " + catalog.series;
      metaEl.hidden = false;
    }

    const standalone = (typeof STANDALONE_PLAYS === "undefined" ? [] : STANDALONE_PLAYS).filter((p) => p.game === game);
    // 単発実況だけのゲームは、空の「再生リストを探す」を先頭に出さない(単発実況の欄が本題になる)
    if (items.length === 0 && standalone.length) document.getElementById("grid").closest("section").hidden = true;

    // 再生リスト・単発実況が1件も無いゲームは、実質的に中身が無い空のページに
    // なるため、検索結果には出さない(noindex)が、他ページからのリンクは辿れる
    // ようにする(follow)。GAMES(data-core.js)にだけ登録されていて
    // PLAYLISTS側のデータがまだ無いゲームが対象。
    if (game && items.length === 0 && standalone.length === 0) {
      let robotsMeta = document.querySelector('meta[name="robots"]');
      if (!robotsMeta) {
        robotsMeta = document.createElement("meta");
        robotsMeta.setAttribute("name", "robots");
        document.head.appendChild(robotsMeta);
      }
      robotsMeta.setAttribute("content", "noindex,follow");
    }

    // ---------- 統計(実況VTuber数・再生リスト数・動画数・最終更新日) ----------
    const streamerNames = new Set();
    items.forEach((p) => streamerNames.add(p.streamer));
    standalone.forEach((p) => streamerNames.add(p.streamer));

    const totalVideos =
      items.reduce((sum, p) => sum + (p.videoCount || 0), 0) +
      standalone.reduce((sum, p) => sum + standalonePlayCount(p), 0);

    const lastUpdated = items.reduce((latest, p) => {
      const d = p.updatedDate || p.addedDate || "";
      return d && d > latest ? d : latest;
    }, "");

    document.getElementById("stat-streamers").textContent = streamerNames.size ? formatNumberJa(streamerNames.size) + "組" : "-";
    document.getElementById("stat-playlists").textContent = formatNumberJa(items.length) + "件";
    document.getElementById("stat-videos").textContent = totalVideos ? formatNumberJa(totalVideos) + "本" : "-";
    document.getElementById("stat-updated").textContent = lastUpdated ? formatDate(lastUpdated) : "-";

    // ---------- 実況データサマリー ----------
    // 上の統計(実況VTuber数・再生リスト数・動画数・最終更新日)だけを使って短い文章にする。
    // ゲーム内容・発売日等の推測は一切行わない。再生リストが1件以上あるゲームでは全件表示する
    // (許可リストは使わず、既存の集計結果 items/streamerNames/totalVideos/lastUpdated から動的に
    // 生成しているため、927ゲームへの対応は自動的に完了している)。0件・未取得の項目は文章に含めない。
    const summaryWrap = document.getElementById("game-summary-wrap");
    const summaryNote = document.getElementById("game-summary-note");
    if (summaryWrap && summaryNote && items.length > 0 && streamerNames.size > 0) {
      // VTuberが1名だけの場合に限り、実データから確実に取れる名前をそのまま文章に入れる。
      // 2名以上のときは個人名を列挙せず人数だけを使う。
      const soleStreamer = streamerNames.size === 1 ? streamerNames.values().next().value : null;
      let summaryText = soleStreamer
        ? soleStreamer + "による" + formatNumberJa(items.length) + "件の実況再生リストを掲載しています。"
        : formatNumberJa(streamerNames.size) + "名のVTuberによる" + formatNumberJa(items.length) + "件の実況再生リストを掲載しています。";

      const detailParts = [];
      if (totalVideos > 0) detailParts.push("登録動画は" + formatNumberJa(totalVideos) + "本");
      if (lastUpdated) detailParts.push("最終更新は" + formatDateJa(lastUpdated) + "です");
      if (detailParts.length) summaryText += detailParts.join("、") + "。";

      summaryNote.textContent = summaryText;
      summaryWrap.hidden = false;
    }

    if (game) {
      const representativeThumb = items.find((p) => getPlaylistThumbnailUrl(p));
      const abbr = gameAbbreviationMetaOf(game);
      const titleOverride = gameTitleOverrideOf(game);
      setPageMeta(
        abbr ? abbr.title + "｜" + SITE_NAME : titleOverride ? titleOverride.title + " | " + SITE_NAME : (role ? role.title : gameDisplayName(game) + "を実況しているVTuber一覧") + " | " + SITE_NAME,
        buildGameDescription(game, items, standalone),
        "/game.html?game=" + encodeURIComponent(game),
        representativeThumb ? getPlaylistThumbnailUrl(representativeThumb) : null
      );
    }

    // 「動画数の多い実況」が「再生リストを探す」の実データ集合と実質同じ内容になる場合、
    // セクションごと非表示にする。件数の一致ではなく、一意なplaylist id集合が
    // 完全に一致するかで判定するため、データが増減しても自動で正しく動作する。
    function isSameItemSet(subset, mainSet) {
      if (subset.length !== mainSet.length) return false;
      const mainIds = new Set(mainSet.map((p) => p.id));
      return subset.every((p) => mainIds.has(p.id));
    }

    // ---------- 動画数の多い実況(上位3件) ----------
    // 並びは従来と同じ calculatePopularity 降順。popularity は全件未設定のため、実際の基準は登録動画数(videoCount)。
    // 見出しを実際の基準に合わせ(QUALITY-06C)、各行に動画数を出す。選定・件数・並び順は変えない。
    // 「最近更新」は「再生リストを探す」の並び替えと役割が重複するため、
    // ゲーム詳細ページの表示からは削除した(データ・他ページの機能はそのまま)。
    const popularItems = items
      .slice()
      .sort((a, b) => calculatePopularity(b) - calculatePopularity(a))
      .slice(0, 3);

    const featuredSection = document.getElementById("game-featured-section");

    if (featuredSection && popularItems.length && !isSameItemSet(popularItems, items)) {
      featuredSection.hidden = false;
      renderPlaylistDiscoverList("game-popular-list", popularItems, "", { showGame: false, showVideoCount: true });
    }

    // ---------- このゲームを実況しているVTuber ----------
    const streamerStats = {};
    const streamerOrder = [];
    function bumpStreamer(name, videoCount) {
      if (!streamerStats[name]) {
        streamerStats[name] = { playlistCount: 0, videoCount: 0 };
        streamerOrder.push(name);
      }
      streamerStats[name].playlistCount += 1;
      streamerStats[name].videoCount += videoCount;
    }
    items.forEach((p) => bumpStreamer(p.streamer, p.videoCount || 0));
    standalone.forEach((p) => bumpStreamer(p.streamer, standalonePlayCount(p)));

    const streamerList = streamerOrder
      .map((name) => ({ name: name, stat: streamerStats[name] }))
      .sort((a, b) => b.stat.videoCount - a.stat.videoCount || a.name.localeCompare(b.name, "ja"));

    // 実況しているVTuberは全員をリンクとして描画する。多いゲーム(最大200組超)でもページが長くならないよう、
    // 最初の10組だけを表示し、残りは <details> の中に入れて折りたたむ(開閉はブラウザ標準の機能で、
    // 開かなくてもリンクは DOM にあるため、検索エンジンも各VTuberページへ辿れる)。
    const STREAMERS_SHOWN_INITIALLY = 10;
    const streamerSection = document.getElementById("game-streamer-section");
    const streamerGrid = document.getElementById("game-streamer-grid");
    const streamerMore = document.getElementById("game-streamer-more");
    const streamerRest = document.getElementById("game-streamer-rest");
    if (streamerSection && streamerGrid && streamerList.length) {
      streamerSection.hidden = false;
      const addCards = (list, entries) => entries.forEach(({ name, stat }) => {
        list.appendChild(createStreamerCard(name, stat.playlistCount));
      });
      streamerGrid.innerHTML = "";
      addCards(streamerGrid, streamerList.slice(0, STREAMERS_SHOWN_INITIALLY));

      const restStreamers = streamerList.slice(STREAMERS_SHOWN_INITIALLY);
      if (streamerMore && streamerRest && restStreamers.length) {
        streamerRest.innerHTML = "";
        addCards(streamerRest, restStreamers);
        document.getElementById("game-streamer-rest-count").textContent = restStreamers.length;
        streamerMore.hidden = false;
        // 長い一覧の末尾からも閉じられるようにする(閉じたら見出し位置へ戻す)
        document.getElementById("game-streamer-close").addEventListener("click", () => {
          streamerMore.open = false;
          const summary = streamerMore.querySelector("summary");
          summary.focus();
          if (summary.getBoundingClientRect().top < 0) summary.scrollIntoView({ block: "center" });
        });
      }
    }

    // ---------- 関連ゲーム ----------
    // 共通する実況者の割合(コサイン類似度)を基本に、同じジャンル・同じシリーズを加味して選ぶ(QUALITY-06B)。
    // 実況者は再生リスト + 単発実況から重複なく数える。選定は common.js の relatedGamesOf で、通常は生成済みの
    // 分割データ(data/games/NN.js の related。関連度の高い順 [ゲーム名, 掲載件数])をそのまま使い、並べ替え・ランダム表示はしない。
    // 分割データが使えない従来の経路(related が null)だけ、同じ関数で全データから算出する。
    let relatedCandidates;
    if (relatedFromData) {
      relatedCandidates = relatedFromData.map(([name, count]) => ({ name: name, count: count }));
    } else {
      const index = buildRelatedGamesIndex(getAllPlaylists(), typeof STANDALONE_PLAYS === "undefined" ? [] : STANDALONE_PLAYS, GAMES);
      relatedCandidates = relatedGamesOf(index, game).map(([name, count]) => ({ name: name, count: count }));
    }
    // まとめ版と収録作品(GAME_COLLECTION_LINKS)は先頭に必ず出す。件数はそのゲームの掲載件数(実況が無いものは出さない)
    const collectionLinks = collectionLinksOf(game)
      .map((name) => ({ name: name, count: listingCountOfGame(name) }))
      .filter((x) => x.count > 0);
    const relatedGames = collectionLinks.concat(
      relatedCandidates.filter((x) => !collectionLinks.some((c) => c.name === x.name)).slice(0, 6));

    // ---------- ジャンル別ページへの入口(公開中のジャンル=ホラーのみ。再生リストの過半数がホラーのゲーム) ----------
    const genreLink = document.getElementById("game-genre-link");
    if (genreLink && items.length && items.filter((p) => p.genre === "horror").length * 2 > items.length) {
      genreLink.hidden = false;
    }

    const relatedSection = document.getElementById("game-related-section");
    const relatedList = document.getElementById("game-related-list");
    if (relatedSection && relatedList && relatedGames.length) {
      relatedSection.hidden = false;
      relatedList.innerHTML = "";
      relatedGames.forEach(({ name, count }) => {
        relatedList.appendChild(createCountIndexItem(gameUrl(name), gameDisplayName(name), count));
      });
    }

    // ---------- 独自編集コンテンツ(data-game-editorial.js に登録されているゲームのみ、折りたたみで表示) ----------
    // GAME_EDITORIAL に該当ゲームのキーが無い場合は折りたたみ自体を表示しない(従来のページ構成のまま)。
    const editorial = (typeof GAME_EDITORIAL === "undefined" ? null : GAME_EDITORIAL[game]) || null;
    if (editorial) {
      const editorialSection = document.getElementById("game-editorial-section");
      const editorialToggle = document.getElementById("game-editorial-toggle");
      const editorialToggleLabel = document.getElementById("game-editorial-toggle-label");
      const editorialArrow = editorialToggle ? editorialToggle.querySelector(".editorial-toggle-arrow") : null;
      const editorialPanel = document.getElementById("game-editorial-panel");

      const introBox = document.getElementById("game-editorial-intro-box");
      const introEl = document.getElementById("game-editorial-intro");
      if (introBox && introEl && editorial.intro) {
        introEl.textContent = editorial.intro;
        introBox.hidden = false;
      }

      const watchingBox = document.getElementById("game-editorial-watching-box");
      const watchingEl = document.getElementById("game-editorial-watching");
      if (watchingBox && watchingEl && editorial.watchingPoints) {
        watchingEl.textContent = editorial.watchingPoints;
        watchingBox.hidden = false;
      }

      const howToBox = document.getElementById("game-editorial-howto-box");
      const howToEl = document.getElementById("game-editorial-howto");
      if (howToBox && howToEl && editorial.howToFind) {
        howToEl.textContent = editorial.howToFind;
        howToBox.hidden = false;
      }

      const recommendBox = document.getElementById("game-editorial-recommend-box");
      const recommendEl = document.getElementById("game-editorial-recommend");
      if (recommendBox && recommendEl && editorial.recommendedFor) {
        recommendEl.textContent = editorial.recommendedFor;
        recommendBox.hidden = false;
      }

      // 折りたたみ本体の表示・開閉(ボタンを押すたびに開く/閉じるを繰り返せる)。
      if (editorialSection) editorialSection.hidden = false;
      if (editorialToggleLabel) editorialToggleLabel.textContent = gameDisplayName(game) + "の実況について・探し方";
      if (editorialToggle && editorialPanel) {
        editorialToggle.addEventListener("click", () => {
          const nowExpanded = editorialToggle.getAttribute("aria-expanded") !== "true";
          editorialToggle.setAttribute("aria-expanded", String(nowExpanded));
          editorialPanel.hidden = !nowExpanded;
          if (editorialArrow) editorialArrow.textContent = nowExpanded ? "▲" : "▼";
        });
      }
    }

    // ---------- 関連商品(data-affiliate.js に登録されているゲームのみ表示) ----------
    renderAffiliateSection(document, affiliateItemsOf(game, typeof GAME_AFFILIATE === "undefined" ? null : GAME_AFFILIATE));

    // ---------- 再生リストカード ----------
    function createPlaylistCard(item) {
      const genre = genreById[item.genre] || genreById.other;

      const article = document.createElement("article");
      article.className = "playlist-card";
      article.tabIndex = 0;
      article.setAttribute("role", "button");
      article.setAttribute("aria-label", item.title + " を開く");

      // サムネイル優先順位: ①再生リストのサムネイル → ②VTuberアイコン → ③頭文字。
      // (優先順位・失敗時の切り替えは createPlaylistThumbnail 側で共通管理)
      article.appendChild(createPlaylistThumbnail(item, {
        width: 180,
        height: 101,
        containerTag: "div",
        containerClass: "playlist-card-thumb",
        placeholderClass: "playlist-card-thumb-placeholder",
      }));

      const body = document.createElement("div");
      body.className = "playlist-card-body";

      const top = document.createElement("div");
      top.className = "playlist-card-top";
      const badge = document.createElement("span");
      badge.className = "badge badge--" + genre.color;
      badge.textContent = genre.label;
      top.appendChild(badge);
      const dateSpan = document.createElement("span");
      dateSpan.className = "playlist-card-date";
      const d = item.updatedDate || item.addedDate;
      dateSpan.textContent = d ? formatDate(d) + " 更新" : "";
      top.appendChild(dateSpan);
      body.appendChild(top);

      const h3 = document.createElement("h3");
      h3.className = "playlist-card-title";
      h3.textContent = item.title;
      body.appendChild(h3);

      // 企画の再生リストは「企画: ◯◯ 使用ゲーム: ゲーム名」を補足する(判定は common.js の playlistEventOf)
      const ev = playlistEventOf(item);
      if (ev) {
        const evLine = document.createElement("p");
        evLine.className = "playlist-card-event";
        evLine.appendChild(createPlaylistEventLabel(ev));
        evLine.appendChild(document.createTextNode(" 使用ゲーム: " + gameDisplayName(ev.game)));
        body.appendChild(evLine);
      }

      const streamerLink = document.createElement("a");
      streamerLink.className = "playlist-card-streamer";
      streamerLink.href = streamerUrl(item.streamer);
      streamerLink.textContent = item.streamer;
      body.appendChild(streamerLink);

      const meta = document.createElement("p");
      meta.className = "playlist-card-meta";
      meta.textContent = "動画数: " + (item.videoCount ? item.videoCount + "本" : "-");

      article.appendChild(body);
      // 動画数はサムネイルの下まで使う全幅の1行(style.css の .playlist-card > .playlist-card-meta)
      article.appendChild(meta);

      const open = () => {
        recordRecentlyViewed("playlist", playlistRecentEntry(item));
        window.open(playlistUrl(item), "_blank", "noopener");
      };
      article.addEventListener("click", (e) => {
        if (e.target.closest("a")) return;
        open();
      });
      article.addEventListener("keydown", (e) => {
        if (e.target.closest("a")) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });

      return article;
    }

    function renderCards(container, pageItems, emptyMessage) {
      container.innerHTML = "";
      if (!pageItems.length) {
        const empty = document.createElement("div");
        empty.className = "empty-state";
        empty.textContent = emptyMessage;
        container.appendChild(empty);
        return;
      }
      const fragment = document.createDocumentFragment();
      pageItems.forEach((item) => fragment.appendChild(createPlaylistCard(item)));
      container.appendChild(fragment);
    }

    const grid = document.getElementById("grid");
    document.getElementById("result-count").textContent =
      items.length + " 件の再生リスト / " + standalone.length + " 件の単発・PLなし実況";

    const setPageItems = initPagination((pageItems) => {
      renderCards(grid, pageItems, "このゲームの再生リストはまだ登録されていません。");
    }, 10);

    const sortSelect = document.getElementById("sort-select");
    function applySort() {
      const key = sortSelect ? sortSelect.value : "updatedDate";
      const dir = key === "streamer" ? 1 : -1;
      setPageItems(sortByColumn(items, key, dir));
    }
    if (sortSelect) sortSelect.addEventListener("change", applySort);
    applySort();

    // ---------- 単発・専用再生リストなし実況(既存機能のまま) ----------
    const section = document.getElementById("standalone-section");
    const sg = document.getElementById("standalone-grid");
    const ss = document.getElementById("standalone-summary");
    if (section && standalone.length) {
      section.hidden = false;
      ss.innerHTML = "";
      const chip = document.createElement("span");
      chip.className = "summary-chip";
      chip.textContent = standalone.length + "件";
      ss.appendChild(chip);
      // 同じVTuberの実況を表示上1カードにまとめ、最新の動画投稿日が新しい順に10件ずつ並べる(common.js)
      initStandaloneGroupList(standalone, { showGame: false });
    }

    // ---------- ページ内ジャンプリンク(いま表示されているセクションだけ) ----------
    initPageJumpNav([
      { id: "game-playlist-section", label: "再生リスト" },
      { id: "standalone-section", label: "単発・PLなし実況" },
      { id: "game-streamer-section", label: "実況VTuber" },
      { id: "game-featured-section", label: "動画数の多い実況" },
      { id: "game-editorial-section", label: "実況について・探し方" },
      { id: "game-affiliate-section", label: "関連商品" },
      { id: "game-related-section", label: "関連ゲーム" },
    ]);
  }
})();
