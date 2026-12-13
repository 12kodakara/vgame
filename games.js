(function () {
  const container = document.getElementById("category-list");
  const ul = document.createElement("ul");
  ul.className = "index-list";
  renderGameRowIndex(ul);
  container.innerHTML = "";
  container.appendChild(ul);

  // ---------- ゲーム名・ジャンル検索(GAMESカタログ全体が対象。結果は24件ずつページ分けする) ----------
  // data-playlists.js(約2.4MB)は読み込まず、games.htmlに既に読み込まれている
  // data-core.js(GAMES)・data-counts.js(再生リスト・単発実況の件数)だけで完結させる。
  // 検索・ジャンル絞り込み・並び替えのロジックは common.js の searchGames(QUALITY-13C-1)。ここはUIとURL・履歴の接続だけ。
  const input = document.getElementById("game-search-input");
  const sortSelect = document.getElementById("game-sort-select");
  const relevanceOpt = document.getElementById("game-sort-relevance");
  const countEl = document.getElementById("game-search-count");
  const emptyEl = document.getElementById("game-search-empty");
  const resultsEl = document.getElementById("game-search-results");
  const clearBtn = document.getElementById("game-search-clear");
  const filterEl = document.getElementById("genre-filter");
  const toggleBtn = document.getElementById("genre-filter-toggle");
  const currentEl = document.getElementById("genre-filter-current");
  const chipsEl = document.getElementById("genre-filter-chips");

  function countOf(name) {
    return listingCountOfGame(name);
  }

  // ---------- 状態(URL の genre / q / sort / page が正。戻る・進む・再読み込みで復元する) ----------
  const SORTS = ["relevance", "count", "kana"];
  let genre = null;          // 公開中のジャンルID(pending の新ジャンルや不正IDは null)
  let sortChoice = null;     // 利用者が選んだ並び順(未指定なら null=既定: キーワードあり→関連度順、なし→実況数順)
  const defaultSort = (hasQuery) => (hasQuery ? "relevance" : "count");

  const PAGE_SIZE = 24;
  const pagination = document.getElementById("pagination");
  const setItems = initPagination((pageItems) => {
    resultsEl.innerHTML = "";
    const fragment = document.createDocumentFragment();
    pageItems.forEach(({ g }) => {
      fragment.appendChild(createCountIndexItem(gameUrl(g.name), gameDisplayName(g.name), countOf(g.name)));
    });
    resultsEl.appendChild(fragment);
  }, PAGE_SIZE, { pageNumbers: document.getElementById("page-numbers"), urlParam: "page", scrollTarget: countEl });

  // ---------- ジャンルのチップ(公開中のジャンルを UI 順に。作品数は全 GAMES 基準=検索結果の件数とは別) ----------
  const chipById = new Map();
  const clearChip = document.createElement("button");
  clearChip.type = "button";
  clearChip.className = "genre-clear";
  clearChip.textContent = "ジャンル指定を解除";
  clearChip.hidden = true;
  (function buildChips() {
    const counts = genreGameCounts().byGenre;
    const frag = document.createDocumentFragment();
    publicGenreIdsInUiOrder().forEach((id) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "genre-chip";
      btn.dataset.genre = id;
      btn.setAttribute("aria-pressed", "false");
      btn.appendChild(document.createTextNode(genreById[id].label));
      const small = document.createElement("small");
      small.textContent = String(counts[id] || 0);
      btn.appendChild(small);
      chipById.set(id, btn);
      frag.appendChild(btn);
    });
    frag.appendChild(clearChip);
    chipsEl.appendChild(frag);
    filterEl.hidden = false;
  })();

  function updateChips() {
    chipById.forEach((btn, id) => btn.setAttribute("aria-pressed", id === genre ? "true" : "false"));
    clearChip.hidden = !genre;
    currentEl.textContent = genre ? genreById[genre].label : "すべて";
  }
  const isNarrow = () => window.matchMedia && window.matchMedia("(max-width: 700px)").matches;
  function setOpen(open) {
    filterEl.classList.toggle("is-open", open);
    toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  // ---------- URL ----------
  function currentUrl() { return new URL(window.location.href); }
  // 条件が変わったら1ページ目へ戻す。genre は離散的な操作なので履歴に積む(push)。入力・並び替えは置き換える(replace)
  function writeUrl(push) {
    const url = currentUrl();
    const raw = input.value.trim();
    if (raw) url.searchParams.set("q", raw); else url.searchParams.delete("q");
    if (genre) url.searchParams.set("genre", genre); else url.searchParams.delete("genre");
    if (sortChoice && sortChoice !== defaultSort(!!raw)) url.searchParams.set("sort", sortChoice); else url.searchParams.delete("sort");
    url.searchParams.delete("page");
    if (url.href === window.location.href) return;
    if (push) history.pushState(null, "", url.href); else history.replaceState(null, "", url.href);
  }
  function readStateFromUrl() {
    input.value = getQueryParam("q") || "";
    const rawGenre = getQueryParam("genre");
    genre = normalizeGenreParam(rawGenre, { publicOnly: true });
    const s = getQueryParam("sort");
    sortChoice = SORTS.indexOf(s) >= 0 ? s : null;
    // 不正なジャンルID・公開前のジャンルIDは無効にして、URL からも外す(履歴は増やさない)
    if (rawGenre !== null && rawGenre !== genre) {
      const url = currentUrl();
      if (genre) url.searchParams.set("genre", genre); else url.searchParams.delete("genre");
      history.replaceState(null, "", url.href);
    }
  }

  // ---------- 表示 ----------
  let lastMatchCount = 0;
  // 検索結果の表示を畳む(描画済みの一覧も消す)。.index-list は display:grid なので hidden 属性だけでは隠れない
  function hideResults() {
    resultsEl.innerHTML = "";
    resultsEl.hidden = true;
    countEl.hidden = true;
    countEl.textContent = "";
    pagination.hidden = true;
    lastMatchCount = 0;
  }
  function render(page) {
    const raw = input.value.trim();
    updateChips();

    if (!raw && !genre) {
      container.hidden = false;
      sortSelect.hidden = true;
      emptyEl.hidden = true;
      hideResults();
      return;
    }

    container.hidden = true;
    sortSelect.hidden = false;

    const result = searchGames({ q: raw, genre: genre, sort: sortChoice || undefined });
    const matches = result.matches;
    sortSelect.value = result.sort;          // キーワードなしで関連度順は選べない(実況数順に読み替わる)
    relevanceOpt.disabled = !raw;

    if (!matches.length) {
      hideResults();
      emptyEl.hidden = false;
      return;
    }

    emptyEl.hidden = true;
    countEl.hidden = false;
    countEl.textContent = GAMES.length + "ゲーム中 " + matches.length + "件" + (genre ? "(ジャンル: " + genreById[genre].label + ")" : "");
    lastMatchCount = matches.length;
    resultsEl.hidden = false;
    pagination.hidden = matches.length <= PAGE_SIZE;
    // 範囲外のページ番号は最終ページに直し、URL も合わせる
    const totalPages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
    const shown = Math.min(Math.max(page || 1, 1), totalPages);
    if (shown !== (page || 1) || (shown === 1 && getQueryParam("page") !== null)) writePageToUrl("page", shown, false);
    setItems(matches, { page: shown });
  }

  // キーワード・並び順が変わったとき(履歴は置き換え。1ページ目から)
  function onConditionChange() {
    writeUrl(false);
    render(1);
    // 打ち終えてから1回だけ(入力途中の文字列は送らない。復元・戻る進むでは呼ばない)
    if (input.value.trim()) trackSearchSettled(input.value.trim(), lastMatchCount, "games");
  }

  // ジャンルを選んだとき(利用者の操作だけ。同じジャンルの再タップは解除。解除は計測しない)
  function onGenreClick(id) {
    const next = id === genre ? null : id;
    genre = next;
    writeUrl(true);
    render(1);
    if (next) trackEvent("genre_select", { genre: next, source_page: trackPageName() });
    if (isNarrow()) { setOpen(false); toggleBtn.focus(); }
  }
  chipsEl.addEventListener("click", (e) => {
    const btn = e.target.closest ? e.target.closest("button") : null;
    if (!btn || !chipsEl.contains(btn)) return;
    if (btn === clearChip) {
      genre = null;
      writeUrl(true);
      render(1);
      if (isNarrow()) { setOpen(false); toggleBtn.focus(); }
      return;
    }
    if (btn.dataset.genre) onGenreClick(btn.dataset.genre);
  });
  toggleBtn.addEventListener("click", () => setOpen(!filterEl.classList.contains("is-open")));

  input.addEventListener("input", debounce(onConditionChange, 150));
  sortSelect.addEventListener("change", () => {
    sortChoice = SORTS.indexOf(sortSelect.value) >= 0 ? sortSelect.value : null;
    onConditionChange();
  });
  clearBtn.addEventListener("click", () => {
    input.value = "";
    genre = null;
    onConditionChange();
    input.focus();
  });
  // 戻る・進む: URL の検索条件・ジャンル・ページ番号から表示し直す(計測はしない)
  window.addEventListener("popstate", () => {
    readStateFromUrl();
    render(readPageFromUrl("page"));
  });

  // 「ジャンルから探す」の導線(games.html#genre-filter)で来たときだけ、スマホでも展開してジャンル選択部分へ寄せる。
  // 通常のアクセス(アンカーなし)は従来どおり折りたたみ。ジャンルは自動選択しない(計測もしない)
  function revealGenreFilterIfAnchored() {
    if (window.location.hash !== "#genre-filter") return;
    if (isNarrow()) setOpen(true);
    if (filterEl.scrollIntoView) filterEl.scrollIntoView({ block: "start" });
  }
  window.addEventListener("hashchange", revealGenreFilterIfAnchored);

  // 初期表示: URL に条件があれば、そのページから表示する(計測はしない)
  readStateFromUrl();
  updateChips();
  if (input.value || genre) render(readPageFromUrl("page"));
  revealGenreFilterIfAnchored();
})();
