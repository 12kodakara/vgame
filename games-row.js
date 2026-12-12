(function () {
  const rowParam = getQueryParam("row") || "";
  const rowGroup = KANA_ROW_GROUPS.find((r) => r.row === rowParam);

  document.getElementById("page-title").textContent = rowGroup
    ? rowGroup.row + "行のゲーム一覧"
    : "行が指定されていません";
  document.getElementById("breadcrumb-current").textContent = rowGroup
    ? rowGroup.row + "行"
    : "不明な行";

  const container = document.getElementById("category-list");
  container.innerHTML = "";

  const nav = document.createElement("div");
  nav.className = "kana-nav";
  KANA_ROW_GROUPS.forEach((r) => {
    const a = document.createElement("a");
    a.href = "games-row.html?row=" + encodeURIComponent(r.row);
    a.textContent = r.row;
    if (rowGroup && r.row === rowGroup.row) a.classList.add("active");
    nav.appendChild(a);
  });
  container.appendChild(nav);

  // 行が無い・不正な行のページは中身の無い案内だけなので、検索結果には出さない(リンクは辿れる)
  if (!rowGroup) {
    let robotsMeta = document.querySelector('meta[name="robots"]');
    if (!robotsMeta) {
      robotsMeta = document.createElement("meta");
      robotsMeta.setAttribute("name", "robots");
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.setAttribute("content", "noindex,follow");
    return;
  }

  const groups = groupGamesByKana().filter((g) => rowGroup.members.indexOf(g.row) !== -1);
  const namesOf = {};
  groups.forEach((g) => { namesOf[g.row] = g.names; });
  const totalGames = groups.reduce((sum, g) => sum + g.names.length, 0);

  // canonical は行ページ単位のまま(文字ごとのURLは正規URLにしない)
  setPageMeta(
    rowGroup.row + "行のゲーム一覧 | " + SITE_NAME,
    "VTuberが実況したゲームのうち、「" + rowGroup.row + "行」で始まるタイトルの一覧です。全" + totalGames + "件のゲームからVTuberの実況・再生リストを探せます。",
    "/games-row.html?row=" + encodeURIComponent(rowGroup.row)
  );

  // 行の構成文字(あ・い・う…)。0件の文字も選べる。分類は groupGamesByKana() の既存ルールのまま
  const kanaUrl = (kana) => "games-row.html?row=" + encodeURIComponent(rowGroup.row) + "&kana=" + encodeURIComponent(kana);
  const subNav = document.createElement("div");
  subNav.className = "kana-nav kana-subnav";
  subNav.setAttribute("role", "group");
  subNav.setAttribute("aria-label", rowGroup.row + "行の文字");
  const buttons = {};
  rowGroup.members.forEach((kana) => {
    const a = document.createElement("a");
    a.href = kanaUrl(kana);
    a.textContent = kana;
    a.addEventListener("click", (e) => {
      if (e.preventDefault) e.preventDefault();
      if (selected === kana) return;
      history.pushState(null, "", kanaUrl(kana));
      trackEvent("kana_select", { kana: kana }); // 文字を選ぶ操作のときだけ(初期表示・URL復元・戻る進むでは送らない)
      render();
    });
    buttons[kana] = a;
    subNav.appendChild(a);
  });
  container.appendChild(subNav);

  const body = document.createElement("div");
  container.appendChild(body);

  // 将来の「人気・定番・トレンド」ピックアップ用の差し込み口。今は何も返さず、画面にも何も出さない
  function getRowPicks(row) { return null; }
  function renderRowPicks(parent) {
    const picks = getRowPicks(rowGroup.row);
    if (picks && picks.nodeType) parent.appendChild(picks);
  }

  // URL の ?kana= から選択中の文字を決める。この行に属さない値は未選択(行の初期表示)にする。
  // 旧URLの #kana-◯ も、同じ文字の選択として扱う。?page= は無視する
  function readSelected() {
    const k = getQueryParam("kana");
    if (k != null) return rowGroup.members.indexOf(k) !== -1 ? k : null;
    let h = "";
    try { h = decodeURIComponent((window.location.hash || "").replace(/^#kana-/, "")); } catch (e) { h = ""; }
    return rowGroup.members.indexOf(h) !== -1 ? h : null;
  }

  let selected = null;
  function render() {
    selected = readSelected();
    rowGroup.members.forEach((kana) => {
      const on = kana === selected;
      buttons[kana].classList.toggle("active", on);
      if (on) buttons[kana].setAttribute("aria-current", "true"); else buttons[kana].removeAttribute("aria-current");
    });
    body.innerHTML = "";

    if (selected == null) {
      const guide = document.createElement("p");
      guide.className = "kana-guide";
      guide.textContent = "文字を選択してください。";
      body.appendChild(guide);
      renderRowPicks(body);
      return;
    }

    const names = namesOf[selected] || [];
    const section = document.createElement("div");
    section.className = "section-box";
    const h2 = document.createElement("h2");
    h2.textContent = selected + "(" + names.length + "件)";
    section.appendChild(h2);
    if (!names.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "この文字のゲームはまだ登録されていません。";
      section.appendChild(empty);
    } else {
      const ul = document.createElement("ul");
      ul.className = "index-list";
      const fragment = document.createDocumentFragment();
      names.forEach((name) => {
        fragment.appendChild(createCountIndexItem(gameUrl(name), gameDisplayName(name), listingCountOfGame(name)));
      });
      ul.appendChild(fragment);
      section.appendChild(ul);
    }
    body.appendChild(section);
  }

  // 旧URL(#kana-◯ だけ)で来た場合は、?kana= の形に置き換えておく(履歴は増やさない)
  const legacy = getQueryParam("kana") == null ? readSelected() : null;
  if (legacy) history.replaceState(null, "", kanaUrl(legacy));
  render();
  window.addEventListener("popstate", render);
})();
