/**
 * トップページ(index.html)専用スクリプト。
 * ファーストビュー下の発見コンテンツ5種を表示する。
 *   ⭐ 今週のおすすめゲーム(運営者が選んだときだけ) / 🔄 最近更新された再生リスト / ⭐ 今週のおすすめVTuber
 *   🎮 ゲームから探す(五十音行タイル) / 🎥 VTuberから探す(事務所タイル)
 *
 * 再生リストを使う集計(件数・最近更新・おすすめVTuberの候補)は
 * computeHomeSummary() にまとめてある。トップページでは数MBある data-playlists.js を
 * 読み込まず、generate-home-data.js がこの同じ関数で事前に作った data-home.js
 * (HOME_SUMMARY)を使って表示する。HOME_SUMMARY が無い・形式が合わない場合だけ、
 * data-playlists.js を後から読み込んで同じ関数で集計する(表示内容は同じ)。
 * data-core.js → data-counts.js → data-home.js → common.js の後に読み込むこと。
 */

const HOME_LIST_LIMIT = 5;
const HOME_STREAMER_LIMIT = 10;
// 3: 「最近更新された再生リスト」から除外する VTuber を追加(古い data-home.js が残っていても使わず、その場で集計し直す)
const HOME_SUMMARY_VERSION = 4;   // 4: 動画数の合算によるゲーム別の集計(トップのランキング用)を廃止
// 「最近更新された再生リスト」に表示しない VTuber(STREAMERS の name と完全一致で判定する)。
// この欄だけの除外で、VTuberページ・ゲームページ・検索・登録データには影響しない
const HOME_RECENT_UPDATED_EXCLUDED_STREAMERS = new Set(["博衣こより"]);

// ⭐ 今週のおすすめVTuber: 毎週月曜 04:00(日本時間)に入れ替える週替わりの紹介。閲覧数・配信頻度・登録本数では選ばない。
//   新規登録枠(初回掲載から30日以内)2組 → 発掘枠(掲載作品1〜3)4組 → 一般枠4組の順に埋め、足りない枠は一般枠で補う。
//   同じグループは2組まで。前週の選出者は外し(10組に足りない場合だけ戻す)、長く選ばれていない人から選ぶ。
//   選出履歴は保存せず、第0週から同じ計算をやり直して求める(同じ週・同じデータなら結果は必ず同じ)。
const WEEKLY_PICK_SLOTS = { fresh: 2, discovery: 4 };
const WEEKLY_PICK_GROUP_MAX = 2;
const WEEKLY_PICK_FRESH_DAYS = 30;
const WEEKLY_PICK_DISCOVERY_MAX_GAMES = 3;
const WEEKLY_PICK_EPOCH = Date.UTC(2026, 9, 11, 19, 0, 0); // 第0週の開始 = 2026-10-12(月)04:00 JST
const WEEKLY_PICK_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** 週の番号(第0週より前は第0週として扱う)。 */
function weeklyPickWeekIndex(nowMs) {
  return Math.max(0, Math.floor((nowMs - WEEKLY_PICK_EPOCH) / WEEKLY_PICK_WEEK_MS));
}

/** 文字列の32bitハッシュ(FNV-1a)。同じ週の並びを毎回同じにするために使う。 */
function weeklyPickHash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/**
 * 1週分の選出(DOMに触れない純粋関数)。
 *   candidates: [VTuber名, 掲載件数, 掲載作品数, 初回掲載日(YYYY-MM-DD)] / week: 週の番号
 *   lastPicked: 名前 → 最後に選ばれた週 / prevPicked: 前週の選出者(Set) / groupOf: 名前 → グループ
 */
function pickWeeklyStreamers(candidates, week, lastPicked, prevPicked, groupOf) {
  const startMs = WEEKLY_PICK_EPOCH + week * WEEKLY_PICK_WEEK_MS;
  const jstDate = (ms) => new Date(ms + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const startDate = jstDate(startMs);
  const freshFrom = jstDate(startMs - WEEKLY_PICK_FRESH_DAYS * 24 * 60 * 60 * 1000);
  const last = (name) => (Object.prototype.hasOwnProperty.call(lastPicked, name) ? lastPicked[name] : -1);
  const order = candidates
    .filter((c) => !c[3] || c[3] <= startDate) // その週の開始時点で掲載済みのVTuberだけ
    .slice()
    .sort((a, b) => last(a[0]) - last(b[0]) ||
      weeklyPickHash(week + "|" + a[0]) - weeklyPickHash(week + "|" + b[0]) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const isFresh = (c) => !!c[3] && c[3] >= freshFrom;
  const picked = [];
  const groupCount = {};
  const fill = (test, n, allowPrev) => {
    for (const c of order) {
      if (n <= 0) break;
      const g = groupOf(c[0]);
      if (!test(c) || picked.indexOf(c) >= 0 || (groupCount[g] || 0) >= WEEKLY_PICK_GROUP_MAX) continue;
      if (!allowPrev && prevPicked.has(c[0])) continue;
      picked.push(c);
      groupCount[g] = (groupCount[g] || 0) + 1;
      n--;
    }
  };
  fill(isFresh, WEEKLY_PICK_SLOTS.fresh, false);
  fill((c) => !isFresh(c) && c[2] <= WEEKLY_PICK_DISCOVERY_MAX_GAMES, WEEKLY_PICK_SLOTS.discovery, false);
  fill(() => true, HOME_STREAMER_LIMIT - picked.length, false); // 一般枠と、足りない枠の補充
  fill(() => true, HOME_STREAMER_LIMIT - picked.length, true);  // それでも足りないときだけ前週の選出者も対象
  return picked;
}

/** nowMs の週の「今週のおすすめVTuber」。第0週から順に計算して、前週の選出者と最後に選ばれた週を求める。 */
function weeklyStreamerPicks(candidates, nowMs, groupOf) {
  const target = weeklyPickWeekIndex(nowMs);
  const lastPicked = {};
  let prev = new Set();
  let picks = [];
  for (let w = 0; w <= target; w++) {
    picks = pickWeeklyStreamers(candidates, w, lastPicked, prev, groupOf);
    picks.forEach((c) => { lastPicked[c[0]] = w; });
    prev = new Set(picks.map((c) => c[0]));
  }
  return picks;
}

/**
 * 今週のおすすめゲーム(DISCOVER-187F-R): 運営者が data/picks.js に書いたゲームから、今週表示する分を返す(DOMに触れない純粋関数)。
 *   - 実在するゲーム(knownNames)だけ・重複なし・書いた順。数値(動画数・件数・人気)は使わない。
 *   - 候補が表示数(limit)以下ならそのまま。多いときだけ、週ごとに先頭の位置をずらして入れ替える。
 *   - 候補が無ければ空配列(呼び出し側が欄ごと非表示にする)。
 */
function weeklyPickedGames(picks, knownNames, nowMs, limit) {
  const list = picks && Array.isArray(picks.games) ? picks.games : [];
  const seen = new Set();
  const approved = list.filter((e) => e && typeof e.name === "string" && knownNames.has(e.name) && !seen.has(e.name) && seen.add(e.name));
  const n = approved.length;
  if (!n) return [];
  const start = n <= limit ? 0 : (weeklyPickWeekIndex(nowMs) * limit) % n;
  const shown = [];
  for (let i = 0; i < Math.min(n, limit); i++) shown.push(approved[(start + i) % n]);
  return shown;
}

/**
 * 再生リスト一覧からトップページ用の集計を作る(DOMに触れない純粋関数)。
 * generate-home-data.js(ビルド時)と、HOME_SUMMARY が使えない場合のページ側の両方から呼ぶ。
 */
function computeHomeSummary(playlists, standalonePlays) {
  // ⭐ 今週のおすすめVTuber の候補: 再生リストか単発実況が1件以上あるVTuber全員(名前順)。
  //   [名前, 掲載件数(再生リスト+単発実況), 掲載作品数, 初回掲載日]。選出は表示時に週ごとに行う(weeklyStreamerPicks)。
  function streamerPickCandidates() {
    const byStreamer = {};
    playlists.concat(standalonePlays || []).forEach((p) => {
      if (!p.streamer) return;
      const b = byStreamer[p.streamer] || (byStreamer[p.streamer] = { count: 0, games: new Set(), first: "" });
      b.count += 1;
      b.games.add(p.game);
      if (p.addedDate && (!b.first || p.addedDate < b.first)) b.first = p.addedDate;
    });
    return Object.keys(byStreamer).sort().map((k) => [k, byStreamer[k].count, byStreamer[k].games.size, byStreamer[k].first]);
  }

  // 🔄 最近更新された再生リスト(updatedDate優先、無ければaddedDateが新しい上位)
  //   除外する VTuber は上位を選ぶ前に外すので、表示件数(HOME_LIST_LIMIT)は変わらない
  const recentUpdated = playlists.filter((p) => (p.updatedDate || p.addedDate) && !HOME_RECENT_UPDATED_EXCLUDED_STREAMERS.has(p.streamer))
    .slice()
    .sort((a, b) => new Date(b.updatedDate || b.addedDate) - new Date(a.updatedDate || a.addedDate))
    .slice(0, HOME_LIST_LIMIT);

  return {
    version: HOME_SUMMARY_VERSION,
    playlistCount: playlists.length,
    gameCount: new Set(playlists.map((p) => p.game)).size,
    streamerCount: new Set(playlists.map((p) => p.streamer)).size,
    recentUpdated: recentUpdated,
    streamerPicks: streamerPickCandidates(),
  };
}

/** HOME_SUMMARY がこのページで使える形かどうか(古い形式・生成失敗を検出する)。 */
function isUsableHomeSummary(summary) {
  return !!summary && summary.version === HOME_SUMMARY_VERSION
    && Array.isArray(summary.recentUpdated)
    && Array.isArray(summary.streamerPicks) && typeof summary.playlistCount === "number";
}

(function () {
  // generate-home-data.js から読み込まれた場合は集計関数の定義だけを提供し、描画はしない
  if (typeof window === "undefined" || window.__HOME_SUMMARY_GENERATOR__) return;

  /**
   * 運営者おすすめのゲームを週替わりで並べる(DISCOVER-187F-R)。選ぶのは運営者(data/picks.js)で、ここでは数値を使わない。
   * 候補が表示数(HOME_LIST_LIMIT)以下ならそのまま、多いときは週ごとに先頭の位置をずらして入れ替える。
   */
  function renderPickedGames() {
    const section = document.getElementById("picked-games-section");
    const list = document.getElementById("discover-picked-games");
    if (!section || !list) return;
    const known = new Set((typeof GAMES !== "undefined" ? GAMES : []).map((g) => g.name));
    const shown = weeklyPickedGames(typeof PICKS !== "undefined" ? PICKS : null, known, Date.now(), HOME_LIST_LIMIT);
    if (!shown.length) { section.hidden = true; return; }
    list.innerHTML = "";
    shown.forEach((e) => {
      const li = document.createElement("li");
      li.className = "discover-item";
      const body = document.createElement("div");
      body.className = "discover-body";
      const a = document.createElement("a");
      a.className = "discover-title";
      a.href = gameUrl(e.name);
      a.textContent = gameDisplayName(e.name);
      body.appendChild(a);
      const note = typeof e.note === "string" ? e.note.trim() : "";
      if (note) {
        const meta = document.createElement("div");
        meta.className = "discover-meta";
        meta.textContent = note;
        body.appendChild(meta);
      }
      li.appendChild(body);
      list.appendChild(li);
    });
    section.hidden = false;
  }

  /** 最近更新・おすすめVTuber・おすすめゲームを描画する。 */
  function renderPlaylistSections(summary) {
    // ⭐ 今週のおすすめゲーム(運営者が data/picks.js に書いたゲームだけ。順位・数値は出さない。未登録なら欄ごと非表示)
    renderPickedGames();

    // 🔄 最近更新された再生リスト
    // 生成データに入っている表示期限(apiValidUntil)を過ぎていたら、API 由来の項目を出さない(DISCOVER-187F-T)
    renderPlaylistDiscoverList("discover-recent-updated", stripExpiredApiFields(summary.recentUpdated, summary.apiValidUntil, Date.now()), "更新された再生リストはまだありません。");

    // ⭐ 今週のおすすめVTuber(週替わり10組。選び方は weeklyStreamerPicks)
    const streamerGrid = document.getElementById("discover-popular-streamers");
    if (streamerGrid) {
      streamerGrid.innerHTML = "";
      const picks = weeklyStreamerPicks(summary.streamerPicks, Date.now(), (name) => (streamerByName[name] || {}).group || "");

      if (!picks.length) {
        const empty = document.createElement("div");
        empty.className = "empty-state";
        empty.textContent = "実況者データがまだありません。";
        streamerGrid.appendChild(empty);
      } else {
        picks.forEach((c) => {
          streamerGrid.appendChild(createStreamerCard(c[0], c[1]));
        });
      }
    }
  }

  // 🕒 最近見た実況(localStorageのみ。閲覧履歴がない場合はセクション自体を出さない)
  const recentViewedSection = document.getElementById("recent-viewed-section");
  const recentViewedList = document.getElementById("recent-viewed-list");
  if (recentViewedSection && recentViewedList) {
    const RECENT_VIEWED_ICON = { game: "🎮", streamer: "🎥", playlist: "📺" };
    const RECENT_VIEWED_SHOWN = 10;
    let recentViewed = getRecentlyViewed();
    const found = new Map(); // 再生リストの id → 現在の登録(null = 登録が無くなった / false = 読み込めなかった)
    const setPlaylistLink = (a, entry) => {
      const item = found.get(entry.key);
      if (!item) return; // 読み込めないときは VTuber ページへのリンクのまま
      a.href = playlistUrl(item);
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = RECENT_VIEWED_ICON.playlist + " " + recentPlaylistLabel(item.game);
    };
    const recentViewedClear = document.getElementById("recent-viewed-clear");
    const renderRecentViewed = () => {
      const shown = recentViewed.filter((entry) => entry.type !== "playlist" || found.get(entry.key) !== null).slice(0, RECENT_VIEWED_SHOWN);
      recentViewedSection.hidden = !shown.length; // 0件なら「履歴を消す」ボタンも欄ごと出ない
      recentViewedList.innerHTML = "";
      const waiting = [];
      shown.forEach((entry) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = entry.url;
        a.textContent = (RECENT_VIEWED_ICON[entry.type] || "") + " " + entry.label;
        if (entry.type === "playlist") {
          if (found.has(entry.key)) setPlaylistLink(a, entry);
          else waiting.push({ a: a, entry: entry });
        }
        li.appendChild(a);
        if (entry.sub) {
          const sub = document.createElement("span");
          sub.className = "count";
          sub.textContent = entry.sub;
          li.appendChild(sub);
        }
        recentViewedList.appendChild(li);
      });
      if (!waiting.length) return;
      // YouTube の URL は保存していないので、現在の登録データから補う。登録が無くなったものは外して、次の履歴を繰り上げる
      Promise.all(waiting.map((w) => findRecentPlaylist(w.entry).catch(() => false).then((item) => { found.set(w.entry.key, item); }))).then(() => {
        if (!recentViewed.length) return; // 読み込みを待つ間に消された
        if (waiting.some((w) => found.get(w.entry.key) === null)) renderRecentViewed();
        else waiting.forEach((w) => setPlaylistLink(w.a, w.entry));
      });
    };
    if (recentViewed.length) renderRecentViewed();

    const hideRecentViewed = () => { recentViewed = []; renderRecentViewed(); };
    if (recentViewedClear) {
      recentViewedClear.addEventListener("click", () => {
        if (!window.confirm("「最近見た実況」の履歴をすべて消しますか？\n消した履歴は元に戻せません。")) return;
        if (!clearRecentlyViewed()) { window.alert("履歴を消せませんでした。ブラウザの設定から、当サイトのデータを削除してください。"); return; }
        hideRecentViewed();
        const next = document.getElementById("home-search-title"); // 押したボタンが消えるので、キーボード操作の位置をすぐ上の見出しに移す
        if (next) { next.tabIndex = -1; next.focus({ preventScroll: true }); }
      });
    }
    // 別のタブやページで消した(同意の取り消しを含む)ときは、この画面からも消す。key が null は保存データ全体の削除
    window.addEventListener("storage", (e) => {
      if (e.key === null || (e.key === RECENTLY_VIEWED_KEY && e.newValue === null)) hideRecentViewed();
    });
    window.addEventListener("pageshow", (e) => {
      if (e.persisted && !getRecentlyViewed().length) hideRecentViewed(); // 「戻る」で前の画面がそのまま復元されたとき
    });
  }

  // ⭐ お気に入り(localStorageのみ。未登録の場合はセクション自体を出さない)
  const favoritesSection = document.getElementById("favorites-section");
  const favoritesList = document.getElementById("favorites-list");
  if (favoritesSection && favoritesList) {
    const FAVORITE_ICON = { game: "🎮", streamer: "🎥" };
    const favData = loadFavorites();
    const favorites = favData.game.map((x) => Object.assign({ type: "game" }, x))
      .concat(favData.streamer.map((x) => Object.assign({ type: "streamer" }, x)));
    if (favorites.length) {
      favoritesSection.hidden = false;
      favoritesList.innerHTML = "";
      favorites.forEach((entry) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = entry.url;
        a.textContent = (FAVORITE_ICON[entry.type] || "") + " " + entry.label;
        li.appendChild(a);
        favoritesList.appendChild(li);
      });
    }
  }

  // 件数・最近更新・おすすめVTuber:
  //   通常は事前集計(data-home.js)を使う。data-playlists.js が既に読み込まれている場合や、
  //   事前集計が使えない場合は、全再生リストから同じ関数で集計する。
  if (typeof PLAYLISTS !== "undefined") {
    renderPlaylistSections(computeHomeSummary(getAllPlaylists(), typeof STANDALONE_PLAYS === "undefined" ? [] : STANDALONE_PLAYS));
  } else if (typeof HOME_SUMMARY !== "undefined" && isUsableHomeSummary(HOME_SUMMARY)) {
    renderPlaylistSections(HOME_SUMMARY);
  } else {
    loadPlaylistsData().then(() => renderPlaylistSections(computeHomeSummary(getAllPlaylists(), typeof STANDALONE_PLAYS === "undefined" ? [] : STANDALONE_PLAYS)));
  }

  // 🎮 ゲームから探す(五十音行タイル。games.html と同じ行別件数)
  renderGameRowIndex(document.getElementById("discover-game-rows"));

  // 🎥 VTuberから探す(事務所タイル)
  const agencyList = document.getElementById("discover-agencies");
  if (agencyList) {
    agencyList.innerHTML = "";
    const order = [];
    const countByAgency = {};
    STREAMERS.forEach((s) => {
      const agency = (s.group || "その他").split(" ")[0];
      if (!countByAgency[agency]) {
        countByAgency[agency] = 0;
        order.push(agency);
      }
      countByAgency[agency] += 1;
    });

    order.forEach((agency) => {
      const li = document.createElement("li");
      li.className = "agency-tile";

      const a = document.createElement("a");
      a.href = "streamers.html?agency=" + encodeURIComponent(agency);

      const nameSpan = document.createElement("span");
      nameSpan.className = "agency-tile-name";
      nameSpan.textContent = agency;
      a.appendChild(nameSpan);

      const countSpan = document.createElement("span");
      countSpan.className = "agency-tile-count";
      countSpan.textContent = countByAgency[agency] + "名";
      a.appendChild(countSpan);

      li.appendChild(a);
      agencyList.appendChild(li);
    });
  }

  injectWebSiteJsonLd();
  markContentReady();
})();
