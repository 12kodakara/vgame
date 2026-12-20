/**
 * VTuber詳細ページの meta description(og:description / twitter:description も同じ文)を作る(DOM に触れない純粋関数)。
 * そのVTuberが実況したゲームを、登録データから決まる順(再生リストの件数が多い順 → 同数なら動画本数の合計が多い順
 * → 最終更新日が新しい順 → ゲーム名の文字コード順)に最大3件まで挙げ、事実(ゲーム名・種類数・再生リスト件数・
 * 動画本数)だけで説明する。評価を表す言葉(人気・おすすめ等)は使わない。ゲーム名は途中で切らず、長い場合は挙げる数を減らす。
 * 件数は実在するものだけ書く(再生リストのみ / 再生リストと単発実況 / 単発実況のみ)。単発実況のゲームも挙げる対象に含む。
 * 実況したゲームが1件も無い(noindex の)VTuberは従来の文面のまま。
 *   items: そのVTuberの再生リスト / standalone: 単発実況
 */
const STREAMER_DESC_MAX_GAMES = 3;
const STREAMER_DESC_GAME_NAMES_MAX_CHARS = 40;

function pickStreamerDescriptionGames(items, standalone) {
  const stats = new Map();
  const bump = (game, videos, date) => {
    const s = stats.get(game) || { name: game, count: 0, videos: 0, latest: "" };
    s.count += 1;
    s.videos += videos;
    if (date && date > s.latest) s.latest = date;
    stats.set(game, s);
  };
  items.forEach((p) => bump(p.game, p.videoCount || 0, p.updatedDate || p.addedDate || ""));
  (standalone || []).forEach((p) => bump(p.game, standalonePlayCount(p), p.addedDate || ""));
  return [...stats.values()].sort((a, b) =>
    b.count - a.count || b.videos - a.videos || (a.latest < b.latest ? 1 : a.latest > b.latest ? -1 : 0) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

function buildStreamerDescription(streamer, items, standalone) {
  const games = pickStreamerDescriptionGames(items, standalone);
  const totalVideos = items.reduce((sum, p) => sum + (p.videoCount || 0), 0) +
    (standalone || []).reduce((sum, p) => sum + standalonePlayCount(p), 0);
  if (!games.length) {
    return streamer + "が実況したゲームの一覧と再生リストをまとめて紹介。実況したゲーム0種類・再生リスト" + items.length + "件" +
      (totalVideos ? "・動画" + totalVideos + "本" : "") + "を掲載。";
  }
  const named = [];
  let chars = 0;
  for (const g of games.slice(0, STREAMER_DESC_MAX_GAMES)) {
    const label = gameDisplayName(g.name);
    if (named.length && chars + label.length > STREAMER_DESC_GAME_NAMES_MAX_CHARS) break;
    named.push(label);
    chars += label.length;
  }
  const gamesText = named.length === games.length
    ? (named.length === 2 ? named[0] + "と" + named[1] : named.join("、"))
    : named.join("、") + "など" + games.length + "種類のゲーム";
  // 件数は実在するものだけ書く: 再生リストのみ / 再生リスト・単発実況 / 単発実況のみ
  const contents = [];
  if (items.length) contents.push("再生リスト" + items.length + "件");
  if ((standalone || []).length) contents.push("単発実況" + standalone.length + "件");
  return streamer + "のゲーム実況をまとめたページです。" + gamesText + "の" + contents.join("・") +
    (totalVideos ? "(動画" + totalVideos + "本)" : "") + "を掲載しています。";
}

// 個別に文言を決めるVTuberページ(Search Console の実測で「VTuber名 ゲーム」の検索に表示されているページの改善)。
// ここに無いVTuberは従来どおり(title・description・H1 はテンプレートで作る)。URL・canonical・robots は変えない。
// 件数は書かない(データの追加で変わるため。件数は統計の表示・一覧がデータから出す)。
//   title: <title>(サイト名まで含める) / description: meta description / heading: H1 / lead: H1 直下の説明文
//   agency: lead に書いた所属。STREAMERS の所属(agencyOf)と違えば lead を出さない(古い所属を表示しないため)
const STREAMER_PAGE_ROLES = {
  "鏑木ろこ": {
    title: "鏑木ろこが実況したゲーム一覧｜再生リスト｜" + SITE_NAME,
    description: "鏑木ろこが実況したゲームを一覧で紹介。ゲームごとの実況動画や再生リストをまとめています。気になる作品を選んで、鏑木ろこのゲーム実況を探せます。",
    heading: "鏑木ろこが実況したゲーム・再生リスト",
    lead: "にじさんじ所属VTuber・鏑木ろこが実況したゲームを一覧で紹介しています。ゲームごとに実況動画や再生リストをまとめているので、気になる作品を選んで視聴できます。",
    agency: "にじさんじ",
  },
};
const streamerPageRoleOf = (streamer) => (Object.prototype.hasOwnProperty.call(STREAMER_PAGE_ROLES, streamer) ? STREAMER_PAGE_ROLES[streamer] : null);

// H1 と H1 直下の説明文を入れる。データの読み込みを待たずに入れて、描画後に下の内容が押し下げられないようにする
function applyStreamerPageRole(streamer, role) {
  if (!role) return;
  const titleEl = document.getElementById("page-title");
  if (titleEl) titleEl.textContent = role.heading;
  const leadEl = document.getElementById("streamer-lead");
  if (leadEl && role.lead && (!role.agency || agencyOf(streamer) === role.agency)) {
    leadEl.textContent = role.lead;
    leadEl.hidden = false;
  }
}

// ジャンル別の実況作品数(QUALITY-16B-4)。1作品(ゲーム名)は1回だけ数える。ジャンルは genreFn(ゲームマスター優先)が返す ID で、
// 返せないもの(未分類・公開前)は "none" にまとめる。合計は「実況したゲーム数」と一致する。
function gameGenresOf(entries, genreFn) {
  const genres = new Map();
  entries.forEach((p) => {
    if (!genres.has(p.game) || genres.get(p.game) === "none") genres.set(p.game, genreFn(p) || "none");
  });
  return genres;
}
/** [[ジャンルID, 表示名, 作品数], ...]。作品数の多い順(同数は名前順)、「未分類」は最後 */
function genreWorkCountsOf(gameGenres, labelFn) {
  const counts = new Map();
  gameGenres.forEach((id) => counts.set(id, (counts.get(id) || 0) + 1));
  return [...counts]
    .map(([id, n]) => [id, id === "none" ? "未分類" : labelFn(id), n])
    .sort((a, b) => (a[0] === "none") - (b[0] === "none") || b[2] - a[2] || a[1].localeCompare(b[1], "ja"));
}

(function () {
  const streamer = getQueryParam("streamer") || "";
  const pageRole = streamerPageRoleOf(streamer);
  applyStreamerPageRole(streamer, pageRole);

  // このVTuberの再生リスト(items)と「同じゲームを実況しているVTuber」の候補(related)を受け取って描画する。
  //   通常は分割データ(data/streamers/NN.js)から受け取る。related は [[VTuber名, 共通ゲーム数], ...]。
  //   data-playlists.js を使う従来の経路では related が null になり、下で全件から集計する。
  startDetailPage("streamers", streamer, getPlaylistsByStreamer, renderStreamerPage);

  function renderStreamerPage(items, relatedFromData) {
    // 実況者一覧(STREAMERS)に無く、再生リスト・単発実況も1件も無い名前は存在しないVTuberとして扱う。
    // STREAMERSに登録済みで再生リストがまだ無いVTuberは、従来どおり空のページ(noindex)を表示する。
    const hasAnyPlay =
      items.length > 0 ||
      (getAllStandalone().some((p) => p.streamer === streamer));
    // 見出しのアイコン・所属・YouTubeリンクは、全VTuberが持つ情報のため HTML では最初から表示して
    // 場所を確保している(JS の描画で見出しが伸び、下の内容が押し下げられるレイアウトシフトを防ぐ)。
    // 情報が無い場合(存在しないVTuber等)はここで隠す。
    const roster = streamerByName[streamer];
    const iconEl = document.getElementById("streamer-icon");
    const metaEl = document.getElementById("page-meta");
    const socialLinksEl = document.getElementById("social-links");
    const youtubeLinkEl = document.getElementById("social-youtube");
    const xLinkEl = document.getElementById("social-x");
    const iconUrl = roster ? streamerIconUrl(streamer) : null;
    if (iconEl) iconEl.hidden = !roster;
    if (metaEl) metaEl.hidden = !(roster && roster.group);
    if (youtubeLinkEl) youtubeLinkEl.hidden = !(roster && roster.youtube);
    if (xLinkEl) xLinkEl.hidden = !(roster && roster.x);
    if (socialLinksEl) socialLinksEl.hidden = !(roster && (roster.youtube || roster.x));

    if (!roster && !hasAnyPlay) {
      renderNotFoundPage({
        title: streamer ? "VTuberが見つかりません" : "VTuberが指定されていません",
        message: streamer
          ? "「" + streamer + "」というVTuberは、ぶいゲーに登録されていません。名前が変わったか、URLが間違っている可能性があります。"
          : "表示するVTuberが指定されていません。",
        backHref: "streamers.html",
        backLabel: "VTuber一覧へ戻る",
        docTitle: "VTuberが見つかりません | " + SITE_NAME,
      });
      return;
    }

    // 正常に表示できるVTuberだけ計測する(同じページでの再描画では重ねて送らない)
    if (streamer) trackOnce("vtuber_view|" + streamer, "vtuber_view", { vtuber_name: streamer });

    // 再生リストが無く単発実況だけのVTuberは「の再生リスト」と書かない
    // STREAMER_PAGE_ROLES のVTuberは役割の見出し(applyStreamerPageRole で入れ済み)
    document.getElementById("page-title").textContent = pageRole ? pageRole.heading : streamer
      ? streamer + (items.length === 0 && hasAnyPlay ? " のゲーム実況" : " の再生リスト")
      : "実況者が指定されていません";
    document.getElementById("breadcrumb-current").textContent = streamer || "不明な実況者";

    if (metaEl && roster && roster.group) {
      metaEl.textContent = "所属: " + roster.group;
    }

    // 使えるアイコンが無い・読み込めないときは、同じ大きさの丸に名前の頭文字を出す(見出しの高さは変わらない)
    const showIconInitial = () => { iconEl.replaceWith(createThumbnailPlaceholder(streamer, "streamer-icon streamer-icon--placeholder")); };
    if (iconEl && roster && !iconUrl) showIconInitial();
    if (iconEl && iconUrl) {
      iconEl.addEventListener("error", showIconInitial, { once: true });
      setIconImageSource(iconEl, iconUrl, 72); // .streamer-icon は 72px 四方(og:image は元URLのまま)
      iconEl.alt = streamer + " のアイコン";
    }

    if (roster && roster.youtube) youtubeLinkEl.href = roster.youtube;
    if (roster && roster.x) xLinkEl.href = roster.x;

    const standalone = getAllStandalone().filter((p) => p.streamer === streamer);
    // 単発実況だけのVTuberは、空の「すべての再生リスト」を先頭に出さない(単発実況の欄が本題になる)
    if (items.length === 0 && standalone.length) document.getElementById("grid").closest("section").hidden = true;

    // 再生リスト・単発実況が1件も無いVTuberは、ページの本題である再生リストが
    // 空のままになるため、検索結果には出さない(noindex)が、他ページからの
    // リンクは辿れるようにする(follow)。STREAMERS(data-core.js)にだけ登録
    // されていてPLAYLISTS側のデータがまだ無い実況者が対象。
    if (streamer && items.length === 0 && standalone.length === 0) {
      let robotsMeta = document.querySelector('meta[name="robots"]');
      if (!robotsMeta) {
        robotsMeta = document.createElement("meta");
        robotsMeta.setAttribute("name", "robots");
        document.head.appendChild(robotsMeta);
      }
      robotsMeta.setAttribute("content", "noindex,follow");
    }

    // ---------- 統計(実況したゲーム数・再生リスト数) ----------
    const gameCounts = {};
    const gameOrder = [];
    function bumpGame(name) {
      if (!gameCounts[name]) {
        gameCounts[name] = 0;
        gameOrder.push(name);
      }
      gameCounts[name] += 1;
    }
    items.forEach((p) => bumpGame(p.game));
    standalone.forEach((p) => bumpGame(p.game));

    const totalVideos =
      items.reduce((sum, p) => sum + (p.videoCount || 0), 0) +
      standalone.reduce((sum, p) => sum + standalonePlayCount(p), 0);

    document.getElementById("stat-games").textContent = gameOrder.length ? gameOrder.length + "種類" : "-";
    document.getElementById("stat-playlists").textContent = items.length + "件";
    document.getElementById("stat-videos").textContent = totalVideos ? totalVideos + "本" : "-";

    if (streamer) {
      const representativeThumb = items.find((p) => getPlaylistThumbnailUrl(p));
      // STREAMER_PAGE_ROLES のVTuberだけ title・description を差し替える(canonical・og:image は従来どおり)
      setPageMeta(
        pageRole ? pageRole.title : streamer + "のゲーム実況・再生リスト一覧 | " + SITE_NAME,
        pageRole ? pageRole.description : buildStreamerDescription(streamer, items, standalone),
        "/streamer.html?streamer=" + encodeURIComponent(streamer),
        representativeThumb ? getPlaylistThumbnailUrl(representativeThumb) : iconUrl
      );
      recordRecentlyViewed("streamer", { key: streamer, label: streamer, url: streamerUrl(streamer) });
      initFavoriteButton(document.getElementById("favorite-btn"), "streamer", { key: streamer, label: streamer, url: streamerUrl(streamer) });
    }

    // 補助セクション(動画数の多い実況)が「すべての再生リスト」と実質同じ内容に
    // なる場合、その補助セクションごと非表示にする。件数の一致ではなく、
    // 一意なplaylist id集合が完全に一致するか(＝メイン一覧に無い項目も、
    // メイン一覧にしか無い項目も無いか)で判定するため、データが増減しても
    // 閾値の手動調整なしに自動で正しく動作する。
    function isSameItemSet(subset, mainSet) {
      if (subset.length !== mainSet.length) return false;
      const mainIds = new Set(mainSet.map((p) => p.id));
      return subset.every((p) => mainIds.has(p.id));
    }

    // ---------- 動画数の多い実況(このVTuberの再生リストのうち上位5件。基準は calculatePopularity = 実際は登録動画数) ----------
    const popularItems = items
      .slice()
      .sort((a, b) => calculatePopularity(b) - calculatePopularity(a))
      .slice(0, 5);
    if (document.getElementById("streamer-popular-section") && popularItems.length && !isSameItemSet(popularItems, items)) {
      document.getElementById("streamer-popular-section").hidden = false;
      renderPlaylistDiscoverList("streamer-popular-list", popularItems, "", { showStreamer: false, showVideoCount: true });
    }

    // ---------- 同じ事務所・グループのVTuber ----------
    const myAgency = (roster && roster.group ? roster.group : "その他").split(" ")[0];
    const streamerPlaylistCounts = typeof PLAYLIST_COUNTS_BY_STREAMER === "undefined" ? {} : PLAYLIST_COUNTS_BY_STREAMER;
    const agencyMates = STREAMERS
      .filter((s) => s.name !== streamer && (s.group || "その他").split(" ")[0] === myAgency)
      .map((s) => ({ name: s.name, count: streamerPlaylistCounts[s.name] || 0 }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ja"))
      .slice(0, 10);

    const agencySection = document.getElementById("streamer-agency-section");
    const agencyGrid = document.getElementById("streamer-agency-grid");
    if (agencySection && agencyGrid && roster && roster.group && agencyMates.length) {
      agencySection.hidden = false;
      agencyGrid.innerHTML = "";
      agencyMates.forEach(({ name, count }) => {
        agencyGrid.appendChild(createStreamerCard(name, count));
      });
    }

    // ---------- このVTuberが実況したゲーム一覧 ----------
    // 実況したゲームは全件をリンクとして描画する。多い VTuber(最大300件超)でもページが長くならないよう、
    // 最初の10件だけを表示し、残りは <details> の中に入れて折りたたむ(開閉はブラウザ標準の機能で、
    // 開かなくてもリンクは DOM にあるため、検索エンジンも各ゲームページへ辿れる)。
    const GAMES_SHOWN_INITIALLY = 10;
    const gamesSection = document.getElementById("streamer-games-section");
    const gamesList = document.getElementById("streamer-games-list");
    const gamesMore = document.getElementById("streamer-games-more");
    const gamesRest = document.getElementById("streamer-games-rest");
    const gameList = gameOrder
      .map((name) => ({ name: name, count: gameCounts[name] }))
      .sort((a, b) => b.count - a.count || gameDisplayName(a.name).localeCompare(gameDisplayName(b.name), "ja"));
    function fillFilteredGames(list) {
      const addItems = (ul, entries) => entries.forEach(({ name, count }) => {
        ul.appendChild(createCountIndexItem(gameUrl(name), gameDisplayName(name), count));
      });
      gamesList.innerHTML = "";
      addItems(gamesList, list.slice(0, GAMES_SHOWN_INITIALLY));
      const rest = list.slice(GAMES_SHOWN_INITIALLY);
      if (!gamesMore || !gamesRest) return;
      gamesRest.innerHTML = "";
      addItems(gamesRest, rest);
      document.getElementById("streamer-games-rest-count").textContent = rest.length;
      gamesMore.open = false;
      gamesMore.hidden = !rest.length;
    }
    if (gamesSection && gamesList && gameList.length) {
      gamesSection.hidden = false;
      fillFilteredGames(gameList);
      if (gamesMore && gamesRest && gameList.length > GAMES_SHOWN_INITIALLY) {
        // 長い一覧の末尾からも閉じられるようにする(閉じたら見出し位置へ戻す)
        document.getElementById("streamer-games-close").addEventListener("click", () => {
          gamesMore.open = false;
          const summary = gamesMore.querySelector("summary");
          summary.focus();
          if (summary.getBoundingClientRect().top < 0) summary.scrollIntoView({ block: "center" });
        });
      }
    }

    // ---------- ジャンル別の実況作品数(QUALITY-16B-4) ----------
    const gameGenres = gameGenresOf(items.concat(standalone), (p) => {
      const id = genreIdOf(p);
      return id && genreById[id] && !genreById[id].pending ? id : "";
    });
    const genreCounts = genreWorkCountsOf(gameGenres, (id) => genreById[id].label);
    const breakdownEl = document.getElementById("streamer-genre-breakdown");
    if (breakdownEl && genreCounts.length) {
      breakdownEl.textContent = "ジャンル別の実況作品数(掲載分): " + genreCounts.map(([, label, n]) => label + " " + n).join("、");
      breakdownEl.hidden = false;
    }

    // ---------- 同じゲームを実況しているVTuber ----------
    // このVTuberが実況したゲームと、他のVTuberが実況しているゲームの一致数を集計し、
    // 一致数が多いVTuberを上位表示する(本人は除外)。手動登録ではなく既存データから自動算出。
    // 分割データには、この集計結果のうち10番目の件数以上の候補が入っている(並び順はここで決める)。
    let overlapEntries;
    if (relatedFromData) {
      overlapEntries = relatedFromData.map(([name, count]) => ({ name: name, count: count }));
    } else {
      const myGames = new Set(gameOrder);
      const overlapGames = {};
      const overlapOrder = [];
      getAllPlaylists().forEach((p) => {
        if (p.streamer === streamer || !myGames.has(p.game)) return;
        if (!overlapGames[p.streamer]) {
          overlapGames[p.streamer] = new Set();
          overlapOrder.push(p.streamer);
        }
        overlapGames[p.streamer].add(p.game);
      });
      overlapEntries = overlapOrder.map((name) => ({ name: name, count: overlapGames[name].size }));
    }
    const relatedStreamers = overlapEntries
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ja"))
      .slice(0, 10);

    const relatedSection = document.getElementById("streamer-related-section");
    const relatedGrid = document.getElementById("streamer-related-grid");
    if (relatedSection && relatedGrid && relatedStreamers.length) {
      relatedSection.hidden = false;
      relatedGrid.innerHTML = "";
      relatedStreamers.forEach(({ name, count }) => {
        relatedGrid.appendChild(createStreamerCard(name, count));
      });
    }

    // ジャンルの絞り込み。対象は再生リスト・単発実況・実況したゲームの一覧(上の集計や VTuber の欄は変えない)
    let genreFilter = "";
    const byGenre = (list) => (genreFilter ? list.filter((p) => gameGenres.get(p.game) === genreFilter) : list);
    const genreLabel = () => (genreCounts.find(([id]) => id === genreFilter) || [])[1] || "";

    const grid = document.getElementById("grid");
    const resultCount = document.getElementById("result-count");
    function showResultCount() {
      resultCount.textContent = byGenre(items).length + " 件の再生リスト / " + byGenre(standalone).length + " 件の単発・PLなし実況";
    }
    showResultCount();

    const setPageItems = initPagination((pageItems) => {
      renderTable(grid, pageItems, genreFilter
        ? genreLabel() + "の再生リストは登録されていません。"
        : "この実況者の再生リストはまだ登録されていません。", { showStreamer: false });
    }, 20);
    const render = initColumnSort((sortKey, dir) => {
      setPageItems(sortByColumn(byGenre(items), sortKey, dir));
    }, "updatedDate", -1);
    render();

    const section = document.getElementById("standalone-section");
    const sg = document.getElementById("standalone-grid");
    const ss = document.getElementById("standalone-summary");
    let standaloneList = null;
    const standaloneOpts = { showGame: true };
    if (section && standalone.length) {
      section.hidden = false;
      const counts = { single: 0, multi: 0, "mixed-playlist": 0 };
      standalone.forEach((x) => { if (counts[x.format] != null) counts[x.format]++; });
      ss.innerHTML = "";
      Object.keys(counts).filter((k) => counts[k]).forEach((k) => {
        const chip = document.createElement("span");
        chip.className = "summary-chip";
        chip.textContent = playFormatLabel(k) + " " + counts[k] + "件";
        ss.appendChild(chip);
      });
      // 同じゲームの実況を表示上1カードにまとめ、最新の動画投稿日が新しい順に10件ずつ並べる(common.js)
      standaloneList = initStandaloneGroupList(standalone, standaloneOpts);
    }

    // ---------- ジャンルの絞り込み(2ジャンル以上あるVTuberだけ出す) ----------
    const filterRow = document.getElementById("streamer-genre-filter");
    const filterSelect = document.getElementById("streamer-genre-select");
    const filterClear = document.getElementById("streamer-genre-clear");
    if (filterRow && filterSelect && filterClear && genreCounts.length > 1) {
      [["", "すべてのジャンル"]].concat(genreCounts.map(([id, label, n]) => [id, label + "(" + n + "作品)"])).forEach(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        filterSelect.appendChild(option);
      });
      const applyFilter = (value) => {
        genreFilter = value;
        filterSelect.value = value;
        filterClear.hidden = !value;
        standaloneOpts.emptyMessage = value ? genreLabel() + "の単発・PLなし実況は登録されていません。" : "";
        showResultCount();
        render();
        if (standaloneList) standaloneList.update(byGenre(standalone));
        if (gamesList && gameList.length) fillFilteredGames(value ? gameList.filter((g) => gameGenres.get(g.name) === value) : gameList);
      };
      filterSelect.addEventListener("change", () => applyFilter(filterSelect.value));
      filterClear.addEventListener("click", () => { applyFilter(""); filterSelect.focus(); });
      filterRow.hidden = false;
    }

    // ---------- ページ内ジャンプリンク(いま表示されているセクションだけ) ----------
    initPageJumpNav([
      { id: "streamer-playlist-section", label: "再生リスト" },
      { id: "standalone-section", label: "単発・PLなし実況" },
      { id: "streamer-popular-section", label: "動画数の多い実況" },
      { id: "streamer-games-section", label: "実況したゲーム" },
      { id: "streamer-agency-section", label: "同じ事務所のVTuber" },
      { id: "streamer-related-section", label: "同じゲームのVTuber" },
    ]);
  }
})();
