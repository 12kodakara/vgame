(function () {
  const container = document.getElementById("category-list");
  container.innerHTML = "";

  const agencies = [];
  const byAgency = {};
  STREAMERS.forEach((s) => {
    const agency = (s.group || "その他").split(" ")[0];
    if (!byAgency[agency]) {
      byAgency[agency] = [];
      agencies.push(agency);
    }
    byAgency[agency].push(s);
  });

  // ---------- 名前での絞り込み(QUALITY-21C-2)。data-core.js の STREAMERS だけで完結し、通信はしない ----------
  const filter = document.createElement("div");
  filter.className = "streamer-filter";
  filter.setAttribute("role", "search");
  filter.innerHTML = '<div class="streamer-filter-row">'
    + '<input type="search" id="streamer-filter-input" autocomplete="off" enterkeyhint="done" placeholder="VTuber名で絞り込み" aria-label="VTuber名で絞り込み" aria-describedby="streamer-filter-status">'
    + '<button type="button" id="streamer-filter-clear" hidden>解除</button></div>'
    + '<p class="streamer-filter-status" id="streamer-filter-status" role="status"></p>';
  container.appendChild(filter);

  const nav = document.createElement("div");
  nav.className = "kana-nav streamer-agency-nav";
  container.appendChild(nav);

  const boxByAgency = {};
  const groups = []; // 絞り込み用: { box, navBtn, sections: [{ section, cards: [{ s, li }] }] }

  agencies.forEach((agency) => {
    const box = document.createElement("div");
    box.className = "agency-box";

    const headerRow = document.createElement("div");
    headerRow.className = "menu-row agency-header-row";

    const label = document.createElement("h2");
    label.className = "agency-header-label";
    label.textContent = agency;
    headerRow.appendChild(label);

    box.appendChild(headerRow);

    const body = document.createElement("div");
    body.className = "agency-body";

    const group = { box: box, navBtn: null, sections: [] };
    groups.push(group);

    const units = [];
    const byUnit = {};
    byAgency[agency].forEach((s) => {
      const unit = s.group || "その他";
      if (!byUnit[unit]) {
        byUnit[unit] = [];
        units.push(unit);
      }
      byUnit[unit].push(s);
    });

    units.forEach((unit) => {
      const section = document.createElement("div");
      section.className = "section-box";

      const label = unitLabelOf(unit);
      if (label) {
        const h3 = document.createElement("h3");
        h3.className = "streamer-unit-heading";
        h3.textContent = label;
        section.appendChild(h3);
      }

      const ul = document.createElement("ul");
      ul.className = "streamer-grid";
      const cards = [];
      byUnit[unit].forEach((s) => {
        const count = listingCountOfStreamer(s.name);
        const li = createStreamerCard(s.name, count);
        ul.appendChild(li);
        cards.push({ s: s, li: li });
      });
      group.sections.push({ section: section, cards: cards });
      section.appendChild(ul);

      body.appendChild(section);
    });

    box.appendChild(body);
    container.appendChild(box);
    boxByAgency[agency] = box;

    const navBtn = document.createElement("button");
    navBtn.type = "button";
    navBtn.textContent = agency;
    navBtn.addEventListener("click", () => {
      box.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    nav.appendChild(navBtn);
    group.navBtn = navBtn;
  });

  // 名前・別名に入力した語をすべて含むVTuberだけを残す。該当のいない期・事務所と、その事務所ボタンは隠す
  // (残った事務所ボタンは従来どおり、その事務所の位置へ移動する)
  const input = document.getElementById("streamer-filter-input");
  const clearBtn = document.getElementById("streamer-filter-clear");
  const status = document.getElementById("streamer-filter-status");
  function applyFilter() {
    const tokens = searchTokens(normalizeSearchText(input.value));
    let total = 0;
    groups.forEach((g) => {
      let inAgency = 0;
      g.sections.forEach((sec) => {
        let inSection = 0;
        sec.cards.forEach((c) => {
          const hit = !tokens.length || matchesAllTokens(streamerSearchIndex(c.s).hay, tokens);
          c.li.hidden = !hit;
          if (hit) inSection += 1;
        });
        sec.section.hidden = !inSection;
        inAgency += inSection;
      });
      g.box.hidden = !inAgency;
      g.navBtn.hidden = !inAgency;
      total += inAgency;
    });
    nav.hidden = !total;
    clearBtn.hidden = !input.value;
    status.textContent = !tokens.length
      ? "全" + total + "名"
      : total
        ? total + "名が見つかりました"
        : "該当するVTuberが見つかりませんでした。漢字を含む名前は、読みではなく表記どおりに入力してください。";
  }
  input.addEventListener("input", applyFilter);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing) input.blur(); // スマートフォンのキーボードを閉じて結果を見せる
  });
  clearBtn.addEventListener("click", () => {
    input.value = "";
    applyFilter();
    input.focus();
  });
  applyFilter();

  const targetAgency = getQueryParam("agency");
  if (targetAgency && boxByAgency[targetAgency]) {
    requestAnimationFrame(() => {
      boxByAgency[targetAgency].scrollIntoView({ block: "start" });
    });
  }
})();
