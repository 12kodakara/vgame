(function () {
  const input = document.getElementById("q");
  const form = document.getElementById("search-form");
  const playGrid = document.getElementById("play-results");
  input.value = getQueryParam("q") || "";

  // 検索結果の種類(ゲーム・VTuber・再生リスト・単発実況)ごとに独立したページ送り。初期10件・10/20/50/100件から選べる。
  // 再生リストと単発実況には並び替えもある(関連度順が初期値)。全件を描画せず、表示するページ分だけをDOMに作る。
  const PAGE_SIZES = [10, 20, 50, 100];
  let pagerSeq = 0;

  function createResultPager(o) {
    const uid = "sp" + (++pagerSeq);
    const heading = o.list.closest(".search-result-section").querySelector("h2");
    let countEl = o.countEl;
    if (!countEl) {
      countEl = document.createElement("p");
      countEl.className = "result-count";
      o.list.parentNode.insertBefore(countEl, o.list);
    }

    const controls = document.createElement("div");
    controls.className = "controls-row search-pager-controls";
    const sizeSelect = document.createElement("select");
    sizeSelect.setAttribute("aria-label", o.label + "の表示件数");
    PAGE_SIZES.forEach((n) => {
      const opt = document.createElement("option");
      opt.value = String(n);
      opt.textContent = n + "件表示";
      sizeSelect.appendChild(opt);
    });
    controls.appendChild(sizeSelect);
    let sortSelect = null;
    if (o.sorts) {
      sortSelect = document.createElement("select");
      sortSelect.setAttribute("aria-label", o.label + "の並び順");
      o.sorts.forEach(([value, text]) => {
        const opt = document.createElement("option");
        opt.value = value;
        opt.textContent = text;
        sortSelect.appendChild(opt);
      });
      controls.appendChild(sortSelect);
    }
    countEl.parentNode.insertBefore(controls, countEl);

    const bar = document.createElement("div");
    bar.className = "pagination";
    const prev = document.createElement("button");
    prev.type = "button";
    prev.textContent = "← 前へ";
    const indicator = document.createElement("span");
    const next = document.createElement("button");
    next.type = "button";
    next.textContent = "次へ →";
    const jumpForm = document.createElement("form");
    jumpForm.className = "page-jump";
    const jumpLabel = document.createElement("label");
    jumpLabel.htmlFor = uid + "-jump";
    jumpLabel.textContent = "ページ指定";
    const jumpInput = document.createElement("input");
    jumpInput.type = "number";
    jumpInput.id = uid + "-jump";
    jumpInput.min = "1";
    jumpInput.setAttribute("inputmode", "numeric");
    const jumpBtn = document.createElement("button");
    jumpBtn.type = "submit";
    jumpBtn.textContent = "移動";
    jumpForm.append(jumpLabel, jumpInput, jumpBtn);
    bar.append(prev, indicator, next, jumpForm);
    o.after.parentNode.insertBefore(bar, o.after.nextSibling);

    let total = 0;
    const setItems = initPagination((pageItems, start) => {
      o.renderItems(pageItems);
      const size = parseInt(sizeSelect.value, 10) || PAGE_SIZES[0];
      countEl.textContent = (!total ? "0 件"
        : total <= size ? total + " 件"
        : total + " 件中 " + (start + 1) + "～" + (start + pageItems.length) + " 件を表示") + (total && o.note ? o.note() : "");
      // .pagination / .controls-row は display:flex で hidden 属性が効かないので、style で隠す
      bar.style.display = total <= size ? "none" : "";
      sizeSelect.style.display = total <= PAGE_SIZES[0] ? "none" : "";
      controls.style.display = total <= PAGE_SIZES[0] && !sortSelect ? "none" : "";
    }, PAGE_SIZES[0], { elements: { pagesize: sizeSelect, prev: prev, next: next, indicator: indicator, jumpForm: jumpForm, jumpInput: jumpInput }, scrollTarget: heading });

    return {
      sortSelect: sortSelect,
      setItems(items) { total = items.length; setItems(items); },
    };
  }

  let currentPlaylistAll = [];
  let currentPlaylistEmptyMessage = "該当する再生リストが見つかりませんでした。";
  let standaloneAll = [];      // 集約後のカード(同じゲーム×同じVTuber)。ページ分割・並び替えの単位
  let standaloneEntryCount = 0; // 集約前の、検索に一致した登録件数

  const gamePager = createResultPager({ label: "ゲーム", list: document.getElementById("game-results"), after: document.getElementById("game-results"),
    renderItems: (items) => renderResults(document.getElementById("game-results"), items, (x) => {
      const a = document.createElement("a");
      a.href = gameUrl(x.g.name);
      a.textContent = gameDisplayName(x.g.name);
      return resultItem(a, x.g.series ? "シリーズ: " + x.g.series : "");
    }) });
  const streamerPager = createResultPager({ label: "VTuber", list: document.getElementById("streamer-results"), after: document.getElementById("streamer-results"),
    renderItems: (items) => renderResults(document.getElementById("streamer-results"), items, streamerResultItem) });
  const playlistPager = createResultPager({ label: "再生リスト", list: playGrid, after: playGrid,
    countEl: document.getElementById("play-result-count"),
    sorts: [["relevance", "関連度順"], ["updated-desc", "更新日が新しい順"], ["updated-asc", "更新日が古い順"], ["videos-desc", "YouTube上の動画数が多い順"]],
    renderItems: (items) => {
      playGrid.innerHTML = "";
      if (!items.length) { renderEmpty(playGrid, currentPlaylistEmptyMessage); return; }
      const fragment = document.createDocumentFragment();
      items.forEach((p) => fragment.appendChild(createPlaylistCard(p, { showGame: true })));
      playGrid.appendChild(fragment);
    } });
  const standalonePager = createResultPager({ label: "単発実況", list: document.getElementById("standalone-results"), after: document.getElementById("standalone-results"),
    countEl: document.getElementById("standalone-result-count"),
    // 表示件数(集約後のカード数)・元の登録件数・動画本数を区別して示す
    note: () => "(同じゲーム×同じVTuberを1件にまとめて表示 / 登録 " + standaloneEntryCount + " 件・動画 " + standaloneAll.reduce((n, g) => n + g.videos.length, 0) + " 本)",
    sorts: [["relevance", "関連度順"], ["posted-desc", "投稿日が新しい順"], ["posted-asc", "投稿日が古い順"], ["updated-desc", "更新日が新しい順"], ["updated-asc", "更新日が古い順"], ["videos-desc", "動画数が多い順"]],
    renderItems: (items) => {
      const box = document.getElementById("standalone-results");
      box.innerHTML = "";
      items.forEach((g) => box.appendChild(createStandaloneGroupCard(g, { showBoth: true })));
    } });

  function applyPlaylistSort() {
    playlistPager.setItems(sortSearchEntries(currentPlaylistAll, playlistPager.sortSelect.value));
  }
  function applyStandaloneSort() {
    standalonePager.setItems(sortSearchEntries(standaloneAll, standalonePager.sortSelect.value));
  }
  playlistPager.sortSelect.addEventListener("change", applyPlaylistSort);
  standalonePager.sortSelect.addEventListener("change", applyStandaloneSort);

  function renderEmpty(el, msg) {
    el.innerHTML = "";
    const div = document.createElement("div");
    div.className = "empty-state";
    div.textContent = msg;
    el.appendChild(div);
  }

  function resultItem(heading, meta) {
    const div = document.createElement("div");
    div.className = "search-result-item";
    const h3 = document.createElement("h3");
    h3.appendChild(heading);
    div.appendChild(h3);
    const metaDiv = document.createElement("div");
    metaDiv.className = "search-result-meta";
    if (typeof meta === "string") {
      metaDiv.textContent = meta;
    } else {
      metaDiv.appendChild(meta);
    }
    div.appendChild(metaDiv);
    return div;
  }

  function streamerResultItem(s) {
    const div = document.createElement("div");
    div.className = "search-result-item search-result-item--streamer";

    function showPlaceholder() {
      const placeholder = document.createElement("span");
      placeholder.className = "search-result-icon search-result-icon--placeholder";
      placeholder.textContent = s.name.charAt(0);
      div.prepend(placeholder);
    }

    const iconUrl = streamerIconUrl(s.name);
    if (iconUrl) {
      const img = document.createElement("img");
      img.className = "search-result-icon";
      setIconImageSource(img, iconUrl, 36); // .search-result-icon は 36px 四方
      img.alt = "";
      img.loading = "lazy";
      img.addEventListener("error", () => { img.remove(); showPlaceholder(); }, { once: true });
      div.appendChild(img);
    } else {
      showPlaceholder();
    }

    const textWrap = document.createElement("div");
    textWrap.className = "search-result-text";
    const h3 = document.createElement("h3");
    const a = document.createElement("a");
    a.href = streamerUrl(s.name);
    a.textContent = s.name;
    h3.appendChild(a);
    textWrap.appendChild(h3);
    const metaDiv = document.createElement("div");
    metaDiv.className = "search-result-meta";
    metaDiv.textContent = s.group || "";
    textWrap.appendChild(metaDiv);
    div.appendChild(textWrap);

    return div;
  }

  function renderResults(el, items, buildItem) {
    el.innerHTML = "";
    if (!items.length) {
      renderEmpty(el, "該当なし");
      return;
    }
    items.forEach((item) => el.appendChild(buildItem(item)));
  }

  /** 2文字列の最長共通部分文字列(連続一致)の長さ。0件検索時の「近い候補」提案に使う簡易な近似一致。 */
  function longestCommonSubstringLength(a, b) {
    if (!a || !b) return 0;
    let best = 0;
    let prevRow = new Array(b.length + 1).fill(0);
    for (let i = 1; i <= a.length; i++) {
      const row = new Array(b.length + 1).fill(0);
      for (let j = 1; j <= b.length; j++) {
        if (a[i - 1] === b[j - 1]) {
          row[j] = prevRow[j - 1] + 1;
          if (row[j] > best) best = row[j];
        }
      }
      prevRow = row;
    }
    return best;
  }

  function findCloseGames(q, limit) {
    return GAMES
      .map((g) => ({ g, lcs: longestCommonSubstringLength(q, gameSearchText(g.name)) }))
      .filter((x) => x.lcs >= 2)
      .sort((a, b) => b.lcs - a.lcs)
      .slice(0, limit)
      .map((x) => x.g);
  }

  function findCloseStreamers(q, limit) {
    return STREAMERS
      .map((s) => ({
        s,
        lcs: longestCommonSubstringLength(q, normalizeSearchText([s.name, s.kana, s.aliases && s.aliases.join(" ")].filter(Boolean).join(" "))),
      }))
      .filter((x) => x.lcs >= 2)
      .sort((a, b) => b.lcs - a.lcs)
      .slice(0, limit)
      .map((x) => x.s);
  }

  function topGamesByCount(limit, exclude) {
    const counts = typeof PLAYLIST_COUNTS_BY_GAME === "undefined" ? {} : PLAYLIST_COUNTS_BY_GAME;
    const excludeSet = new Set((exclude || []).map((g) => g.name));
    return Object.keys(counts)
      .filter((name) => !excludeSet.has(name))
      .sort((a, b) => counts[b] - counts[a])
      .slice(0, limit)
      .map((name) => ({ name, count: counts[name] }));
  }

  function topStreamersByCount(limit, exclude) {
    const counts = typeof PLAYLIST_COUNTS_BY_STREAMER === "undefined" ? {} : PLAYLIST_COUNTS_BY_STREAMER;
    const excludeSet = new Set((exclude || []).map((s) => s.name));
    return Object.keys(counts)
      .filter((name) => !excludeSet.has(name))
      .sort((a, b) => counts[b] - counts[a])
      .slice(0, limit)
      .map((name) => ({ name, count: counts[name] }));
  }

  /**
   * ゲーム/VTuber/再生リスト/単発実況のすべてで0件だった場合に、
   * 「入力語に近いゲーム・VTuber」「人気のゲーム・VTuber」を代わりに提示する。
   * aliasesで拾いきれない表記ゆれ・誤字でも、何かしら次の行動につなげられるようにする。
   */
  function renderEmptyStateFallback(raw, q) {
    const section = document.getElementById("search-empty-section");
    const counts = typeof PLAYLIST_COUNTS_BY_GAME === "undefined" ? {} : PLAYLIST_COUNTS_BY_GAME;
    const streamerCounts = typeof PLAYLIST_COUNTS_BY_STREAMER === "undefined" ? {} : PLAYLIST_COUNTS_BY_STREAMER;

    document.getElementById("search-empty-term").textContent = raw;

    const closeGames = findCloseGames(q, 5);
    const closeGamesWrap = document.getElementById("search-empty-close-games-wrap");
    const closeGamesList = document.getElementById("search-empty-close-games");
    closeGamesList.innerHTML = "";
    closeGames.forEach((g) => closeGamesList.appendChild(createCountIndexItem(gameUrl(g.name), gameDisplayName(g.name), counts[g.name] || 0)));
    closeGamesWrap.hidden = !closeGames.length;

    const closeStreamers = findCloseStreamers(q, 6);
    const closeStreamersWrap = document.getElementById("search-empty-close-streamers-wrap");
    const closeStreamersList = document.getElementById("search-empty-close-streamers");
    closeStreamersList.innerHTML = "";
    closeStreamers.forEach((s) => closeStreamersList.appendChild(createStreamerCard(s.name, streamerCounts[s.name] || 0)));
    closeStreamersWrap.hidden = !closeStreamers.length;

    const popularGames = topGamesByCount(5, closeGames);
    const popularGamesWrap = document.getElementById("search-empty-popular-games-wrap");
    const popularGamesList = document.getElementById("search-empty-popular-games");
    popularGamesList.innerHTML = "";
    popularGames.forEach(({ name, count }) => popularGamesList.appendChild(createCountIndexItem(gameUrl(name), gameDisplayName(name), count)));
    popularGamesWrap.hidden = !popularGames.length;

    const popularStreamers = topStreamersByCount(6, closeStreamers);
    const popularStreamersWrap = document.getElementById("search-empty-popular-streamers-wrap");
    const popularStreamersList = document.getElementById("search-empty-popular-streamers");
    popularStreamersList.innerHTML = "";
    popularStreamers.forEach(({ name, count }) => popularStreamersList.appendChild(createStreamerCard(name, count)));
    popularStreamersWrap.hidden = !popularStreamers.length;

    section.hidden = false;
  }

  function render() {
    const raw = input.value.trim();
    const q = normalizeSearchText(raw);
    const ge = document.getElementById("game-results");
    const se = document.getElementById("streamer-results");
    const playCount = document.getElementById("play-result-count");
    const standaloneSection = document.getElementById("standalone-section");

    document.title = raw ? "「" + raw + "」の検索結果 | " + SITE_NAME : "サイト内検索 | " + SITE_NAME;

    const emptySection = document.getElementById("search-empty-section");

    if (!q) {
      currentPlaylistEmptyMessage = "検索語を入力してください。";
      currentPlaylistAll = [];
      standaloneAll = [];
      standaloneEntryCount = 0;
      gamePager.setItems([]);
      streamerPager.setItems([]);
      applyPlaylistSort();
      renderEmpty(ge, "検索語を入力してください。");
      renderEmpty(se, "検索語を入力してください。");
      document.getElementById("game-results").parentNode.querySelectorAll(".result-count").forEach((el) => { el.textContent = ""; });
      playCount.textContent = "";
      standaloneSection.hidden = true;
      document.getElementById("search-summary").textContent = "";
      emptySection.hidden = true;
      return;
    }

    // 複数キーワード(空白区切り)は、各項目(ゲーム・VTuber・実況)ごとにすべての語を含むものだけを表示する
    const tokens = searchTokens(q);

    const games = GAMES.map((g) => ({
      g,
      score: scoreGameForSearch(g, q, tokens),
    })).filter((x) => x.score).sort((a, b) => b.score - a.score);

    const sts = STREAMERS.map((s) => {
      const sx = streamerSearchIndex(s);
      const score = sx.nameNorm === q ? 100
        : sx.nameNorm.startsWith(q) ? 90
        : sx.hay.includes(q) ? 70
        : tokens.length > 1 && matchesAllTokens(sx.hayGroup, tokens) ? 50
        : 0;
      return { s, score };
    }).filter((x) => x.score).sort((a, b) => b.score - a.score).map((x) => x.s);

    const scoredEntries = allPlayEntries()
      .map((p) => ({ p, score: searchScore(p, raw) }))
      .filter((x) => x.score)
      .sort((a, b) => b.score - a.score);

    const playlistMatches = scoredEntries
      .filter((x) => x.p.sourceType === "playlist")
      .map((x) => x.p);

    const standaloneMatches = scoredEntries
      .filter((x) => x.p.sourceType === "standalone")
      .map((x) => x.p);

    // 検索語が変わったので、種類ごとに先頭ページから表示し直す(件数の打ち切りはせず、総件数をそのまま出す)
    gamePager.setItems(games);
    streamerPager.setItems(sts);

    currentPlaylistEmptyMessage = "該当する再生リストが見つかりませんでした。";
    currentPlaylistAll = playlistMatches;
    applyPlaylistSort();

    // 検索に一致した実況だけを、同じゲーム×同じVTuberごとに1カードへ集約する(一致順=関連度順を保ち、並び替え・ページ分割は集約後)
    standaloneEntryCount = standaloneMatches.length;
    standaloneAll = groupStandaloneByGameStreamer(standaloneMatches);
    if (standaloneMatches.length) {
      standaloneSection.hidden = false;
      applyStandaloneSort();
    } else {
      standaloneSection.hidden = true;
    }

    document.getElementById("search-summary").textContent =
      "「" + raw + "」の検索結果：ゲーム " + games.length + " / VTuber " + sts.length +
      " / 再生リスト " + playlistMatches.length + " / 単発 " + standaloneMatches.length;

    trackSearch(raw, games.length + sts.length + playlistMatches.length + standaloneMatches.length, "search");

    if (!games.length && !sts.length && !playlistMatches.length && !standaloneMatches.length) {
      renderEmptyStateFallback(raw, q);
    } else {
      emptySection.hidden = true;
    }
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const term = input.value.trim();
    history.replaceState(null, "", "search.html?q=" + encodeURIComponent(term));
    render();
  });
  render();
  markContentReady();
})();
