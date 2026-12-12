/**
 * 運営者おすすめ実況(ranking.html)。
 * 運営者が data/picks.js に書いた再生リストだけを、順位を付けずに表示する(DISCOVER-187F-R)。
 *   - 動画数・再生数などの数値から自動で選ばない。従来の「動画数の多い再生リスト」の集計・生成は廃止した。
 *   - おすすめが未登録(または該当する再生リストが無い)ときは、ページ内の「探し方の入口」(静的HTML)をそのまま表示する。
 *   - 再生リストの詳細(タイトル・サムネイル等)は、おすすめがあるときだけ data-playlists.js を読み込んで取り出す。
 */

/** PICKS.playlists の id を、実在する再生リストに対応づけて返す(重複・存在しない id は除く。書いた順を保つ)。DOMに触れない純粋関数。 */
function resolvePickedPlaylists(picks, playlists) {
  const list = picks && Array.isArray(picks.playlists) ? picks.playlists : [];
  const byId = new Map();
  (playlists || []).forEach((p) => { if (p && p.id) byId.set(p.id, p); });
  const seen = new Set();
  const out = [];
  list.forEach((entry) => {
    const id = entry && typeof entry.id === "string" ? entry.id : "";
    if (!id || seen.has(id) || !byId.has(id)) return;
    seen.add(id);
    const item = Object.assign({}, byId.get(id));
    const note = entry && typeof entry.note === "string" ? entry.note.trim() : "";
    if (note) item.note = note;
    out.push(item);
  });
  return out;
}

(function () {
  if (typeof window === "undefined" || window.__LIST_DATA_GENERATOR__) return;

  function showPicks(items) {
    const hub = document.getElementById("picks-hub");
    const view = document.getElementById("picks-view");
    const grid = document.getElementById("grid");
    if (!hub || !view || !grid) return;
    if (!items.length) { hub.hidden = false; view.hidden = true; return; }
    renderTable(grid, items, "", { showAgency: true, showCount: false, showDate: false });
    const count = document.getElementById("result-count");
    if (count) count.textContent = "運営者が選んだ" + items.length + "件を、順位をつけずに表示しています。";
    hub.hidden = true;
    view.hidden = false;
  }

  const picks = typeof PICKS !== "undefined" ? PICKS : null;
  if (!picks || !Array.isArray(picks.playlists) || !picks.playlists.length) return;   // 未登録: 静的な入口をそのまま表示する

  if (typeof PLAYLISTS !== "undefined") showPicks(resolvePickedPlaylists(picks, getAllPlaylists()));
  else loadPlaylistsData().then(() => showPicks(resolvePickedPlaylists(picks, getAllPlaylists())));
})();
