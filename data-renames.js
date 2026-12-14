/**
 * 旧ゲーム名のURL(game.html?game=旧名)を、現在のゲーム名のURLへ転送するための対応表(QUALITY-14A-3)。
 * game.html だけが読み込む。GAMES の aliases(検索用の別名)とは別物で、ここにあるURLだけを転送する。
 *
 * 書き方(1行に1件。この形以外は validate-data.ps1 がエラーにする):
 *   { from: "旧ゲーム名", to: "現在のゲーム名" },
 * ルール: to は GAMES の正式名 / from は GAMES に無い名前 / from は重複しない / to を from にしない(多段転送をしない)。
 * もう一度改名するときは、古い行の to も最新の名前に書き換える。
 *
 * 転送は HTTP 301 ではなく JavaScript(location.replace)。GitHub Pages では 301 を返せないため。
 * ルールに反する行は、実行時にも転送しない。
 */
const GAME_URL_RENAMES = [
  { from: "ポケモン ポコピア", to: "ぽこ あ ポケモン" },
  { from: "ポケモンカードゲーム Pokémon Trading Card Game Pocket", to: "Pokémon Trading Card Game Pocket" },
  { from: "ポケポケ", to: "Pokémon Trading Card Game Pocket" },
  { from: "Dave the Diver", to: "デイヴ・ザ・ダイバー" },
  { from: "Black Myth: Wukong", to: "黒神話：悟空" },
  { from: "風来のシレン6 とぐろ島探検録", to: "不思議のダンジョン 風来のシレン6 とぐろ島探検録" },
  { from: "風来のシレン6", to: "不思議のダンジョン 風来のシレン6 とぐろ島探検録" },
  { from: "風来のシレン5plus フォーチュンタワーと運命のダイス", to: "不思議のダンジョン 風来のシレン5plus フォーチュンタワーと運命のダイス" },
  { from: "風来のシレン5+", to: "不思議のダンジョン 風来のシレン5plus フォーチュンタワーと運命のダイス" },
  { from: "ドラゴンの島", to: "Voice of Cards ドラゴンの島" },
];

/** 対応表の形とルールの検査。問題の説明を配列で返す(問題が無ければ空)。gameNames は GAMES の name の配列。 */
function vgValidateRenames(list, gameNames) {
  if (!Array.isArray(list)) return ["対応表が配列ではありません"];
  const errors = [];
  const names = new Set(gameNames);
  const isEntry = (e) => !!e && typeof e.from === "string" && typeof e.to === "string" && e.from !== "" && e.to !== "";
  const sources = new Set(list.filter(isEntry).map((e) => e.from));
  const targets = new Map(list.filter(isEntry).map((e) => [e.from, e.to]));
  const seen = new Set();
  list.forEach((e, i) => {
    if (!isEntry(e)) { errors.push("不正な形式: " + (i + 1) + "件目"); return; }
    if (seen.has(e.from)) errors.push("転送元の重複: " + e.from);
    seen.add(e.from);
    if (e.from === e.to) { errors.push("自己参照: " + e.from); return; }
    if (names.has(e.from)) errors.push("現在の正式ゲーム名と衝突: " + e.from);
    if (sources.has(e.to)) {
      let cur = e.to;
      const path = new Set([e.from]);
      while (targets.has(cur) && !path.has(cur)) { path.add(cur); cur = targets.get(cur); }
      errors.push((path.has(cur) ? "循環参照: " : "多段転送: ") + e.from + " → " + e.to);
    } else if (!names.has(e.to)) {
      errors.push("転送先が存在しない: " + e.to);
    }
  });
  return errors;
}

/** 旧ゲーム名 name の転送先。対応が無い・重複・自己参照・多段になる場合は null(転送先の実在は呼び出し側で確認する)。 */
function vgFindRename(list, name) {
  if (!Array.isArray(list) || !name) return null;
  const hits = list.filter((e) => e && e.from === name);
  if (hits.length !== 1) return null;
  const to = hits[0].to;
  if (typeof to !== "string" || !to || to === name) return null;
  return list.some((e) => e && e.from === to) ? null : to;
}

/** head で使う: このURL(location.search)が対応表の旧名かどうか。該当する間は GA4 を開始しない。 */
function vgPendingRename(search) {
  return vgFindRename(GAME_URL_RENAMES, new URLSearchParams(search).get("game"));
}

/** ?game= だけを新しい名前に置き換える(他のパラメータはそのまま)。 */
function vgRenamedSearch(search, to) {
  let done = false;
  const parts = [];
  String(search).replace(/^\?/, "").split("&").forEach((seg) => {
    if (!new URLSearchParams(seg).has("game")) { if (seg) parts.push(seg); return; }
    if (!done) parts.push("game=" + encodeURIComponent(to));
    done = true;
  });
  return "?" + parts.join("&");
}

/** 転送先で使う: 転送元が受け取っていた参照元URL(1回だけ)。無ければ ""。GA4 の流入元を保つため。 */
function vgTakeRenamedReferrer() {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem("vg_rename_ref") || "null");
    if (!saved) return "";
    window.sessionStorage.removeItem("vg_rename_ref");
    return saved.search === window.location.search && typeof saved.ref === "string" ? saved.ref : "";
  } catch (e) {
    return "";
  }
}

/** お気に入り・最近見たゲーム(localStorage)の旧名を現在の名前へ読み替える。キー名は common.js と同じ。 */
function vgMigrateStoredGames(storage, list, gameNames) {
  const names = new Set(gameNames);
  ["vgame_favorites_v1", "vgame_recently_viewed_v1"].forEach((key) => {
    try {
      const data = JSON.parse(storage.getItem(key) || "null");
      if (!data || !Array.isArray(data.game)) return;
      let changed = false;
      const seen = new Set();
      const next = [];
      data.game.forEach((item) => {
        const to = item && vgFindRename(list, item.key);
        if (to && names.has(to) && !names.has(item.key)) {
          item = Object.assign({}, item, { key: to, label: to, url: "game.html?game=" + encodeURIComponent(to) });
          changed = true;
        }
        if (item && seen.has(item.key)) { changed = true; return; }
        if (item) seen.add(item.key);
        next.push(item);
      });
      if (!changed) return;
      data.game = next;
      storage.setItem(key, JSON.stringify(data));
    } catch (e) { /* 保存できない環境では何もしない */ }
  });
}

/**
 * data-core.js の直後で呼ぶ。転送先の実在を確認できたら location.replace で移る(戻る操作に旧URLを残さない)。
 * 確認できなければ転送せず、保留していた GA4 を開始する。
 */
function vgApplyRename() {
  const names = new Set(typeof GAMES !== "undefined" ? GAMES.map((g) => g.name) : []);
  const from = new URLSearchParams(window.location.search).get("game");
  const to = vgFindRename(GAME_URL_RENAMES, from);
  if (to && names.has(to) && !names.has(from)) {
    const search = vgRenamedSearch(window.location.search, to);
    try {
      window.sessionStorage.setItem("vg_rename_ref", JSON.stringify({ search: search, ref: document.referrer || "" }));
    } catch (e) { /* 保存できなくても転送はする */ }
    window.__vgRedirecting = true;
    window.location.replace("game.html" + search + window.location.hash);
    return;
  }
  if (to && typeof window.vgStartAnalytics === "function") window.vgStartAnalytics();
  if (GAME_URL_RENAMES.length) {
    try { vgMigrateStoredGames(window.localStorage, GAME_URL_RENAMES, Array.from(names)); } catch (e) { /* 保存領域が使えない */ }
  }
}
