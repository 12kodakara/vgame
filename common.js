/**
 * ページ共通で使うユーティリティ・テーブル描画・サイドバー処理。
 * data-core.js (GENRES, STREAMERS, GAMES) より後に読み込むこと。
 * PLAYLISTS/STANDALONE_PLAYS を使う関数(allPlayEntries 等)を呼ぶページでは
 * data-playlists.js も先に読み込んでおくこと。
 */

const genreById = Object.fromEntries(GENRES.map((g) => [g.id, g]));

const agencyByStreamer = {};
STREAMERS.forEach((s) => {
  agencyByStreamer[s.name] = (s.group || "その他").split(" ")[0];
});
function agencyOf(streamerName) {
  return agencyByStreamer[streamerName] || "その他";
}

const streamerByName = Object.fromEntries(STREAMERS.map((s) => [s.name, s]));

/**
 * ============================================================
 * 再生リストへのデータアクセス
 * ============================================================
 * UI側(各ページのJS)はPLAYLISTS配列を直接検索・走査せず、必ずここの
 * 関数を経由すること。将来、件数が増えて data/games/*.js のようにファイルを
 * 分割したり、取得方法(fetch等)を変える場合も、変更箇所をここだけに
 * 閉じ込められる。
 * getPlaylistsByGame / getPlaylistsByStreamer は初回呼び出し時に1回だけ
 * ゲーム別・実況者別の索引(Map)を作り、以降はO(1)で参照する
 * (ページ側で PLAYLISTS.filter(...) を毎回行っていた6,500件の全件走査を
 * 索引参照に置き換えるパフォーマンス改善も兼ねている)。
 */
let _playlistsByGameIndex = null;
let _playlistsByStreamerIndex = null;

function buildPlaylistIndexes() {
  _playlistsByGameIndex = new Map();
  _playlistsByStreamerIndex = new Map();
  getAllPlaylists().forEach((p) => {
    if (!_playlistsByGameIndex.has(p.game)) _playlistsByGameIndex.set(p.game, []);
    _playlistsByGameIndex.get(p.game).push(p);
    if (!_playlistsByStreamerIndex.has(p.streamer)) _playlistsByStreamerIndex.set(p.streamer, []);
    _playlistsByStreamerIndex.get(p.streamer).push(p);
  });
}

/** 全再生リストを返す(data-playlists.js を読み込んでいないページでは空配列)。 */
function getAllPlaylists() {
  if (typeof PLAYLISTS === "undefined") return [];
  if (_guardSrc === PLAYLISTS && _guardOut) return _guardOut;
  _guardSrc = PLAYLISTS;
  _guardOut = guardPlaylistRecords(PLAYLISTS, Date.now());
  return _guardOut;
}

/**
 * YouTube API 由来の項目(動画数・最近更新日・サムネイルURL)の期限ガード(DISCOVER-187F-T)。
 * 取得日時(data-fetched.js の FETCHED)と規則(fetch-age.js の FetchAge)が読み込まれているときに、
 * 取得から28日以上たった項目を取り除く(運営者の登録項目には触れない)。何も取り除かなければ元の配列をそのまま返す。
 * 取得日時が無い項目は FETCHED.graceUntil の規則で扱う(現在日時で補完しない)。
 * 規則の読み込みに失敗したとき(_fetchGuardLoadFailed)は、安全側として API 由来の項目をすべて取り除く。
 */
let _guardSrc = null, _guardOut = null;
let _fetchGuardLoadFailed = false;
const API_VOLATILE_FIELDS = ["videoCount", "updatedDate", "thumbnailUrl"];
function guardPlaylistRecords(list, nowMs) {
  if (_fetchGuardLoadFailed) {
    return list.map((p) => { const r = Object.assign({}, p); API_VOLATILE_FIELDS.forEach((f) => { delete r[f]; }); if (r.titleOrigin !== "own" && r.titleOrigin !== "site") r.title = (r.game || "") + " 実況"; return r; });
  }
  if (typeof FetchAge === "undefined" || typeof FETCHED === "undefined" || !FETCHED || !FETCHED.items) return list;
  const grace = { start: FETCHED.graceStart || "", until: FETCHED.graceUntil || "" };   // 取得日時が不明な項目の猶予(上限は fetch-age.js が固定。設定では延ばせない)
  let changed = false;
  const out = new Array(list.length);
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const g = FetchAge.guardRecord(p, FETCHED.items[p.id], nowMs, grace);
    if (g.removed.length) { changed = true; out[i] = g.record; } else out[i] = p;
  }
  return changed ? out : list;
}

/**
 * 単発・専用再生リストなし実況の一覧(STANDALONE_PLAYS)に期限ガードを適用して返す(DISCOVER-187F-T-1)。
 * 動画ごとの取得日時(FETCHED_S.items[動画ID])のうち最も古いものを、その実況の取得日時とする(1本でも不明なら不明)。
 * 期限切れ(28日以上)・猶予切れの不明は、動画の公開日を外し、API 由来のタイトルを「ゲーム名 実況」に置き換える(登録関係・件数は変えない)。
 * 規則・記録が読み込まれていない環境では何も変えず元の配列を返す。
 */
let _stSrc = null, _stOut = null;
function getAllStandalone() {
  if (typeof STANDALONE_PLAYS === "undefined") return [];
  if (_stSrc === STANDALONE_PLAYS && _stOut) return _stOut;
  _stSrc = STANDALONE_PLAYS;
  _stOut = guardStandaloneEntries(STANDALONE_PLAYS, Date.now());
  return _stOut;
}
function standaloneVideoId(url) {
  const m = /[?&]v=([\w-]{11})(?:[&#]|$)/.exec(String(url || ""));
  return m ? m[1] : "";
}
function guardStandaloneEntries(list, nowMs) {
  if (typeof FetchAge === "undefined" || typeof FETCHED_S === "undefined" || !FETCHED_S || !FETCHED_S.items) return list;
  const grace = { start: FETCHED_S.graceStart || "", until: FETCHED_S.graceUntil || "" };
  let changed = false;
  const out = new Array(list.length);
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    let oldest = null, unknown = false;
    (e.videos || []).forEach((v) => {
      const st = FETCHED_S.items[standaloneVideoId(v && v.url)];
      if (!st) { unknown = true; return; }
      if (oldest === null || st < oldest) oldest = st;
    });
    const g = FetchAge.guardStandalone(e, unknown ? undefined : oldest, nowMs, grace);
    if (g.hidden) changed = true;
    out[i] = g.record;
  }
  return changed ? out : list;
}

/** 生成データに入れる期限 { o, d }(取得日時の記録がある項目のうち、表示してよい最も早い期限)。記録が無ければ null。 */
function computeApiValidUntil(nowMs) {
  if (typeof FetchAge === "undefined" || typeof FETCHED === "undefined" || !FETCHED || !FETCHED.items) return null;
  const v = FetchAge.validUntil(Object.keys(FETCHED.items).map((k) => FETCHED.items[k]), nowMs);
  return v.o || v.d || v.t ? v : null;
}

/**
 * 生成データ(トップ・新着・ジャンル・詳細)に入っている期限(marker = { o, d }。UTC の ISO)を過ぎていたら、
 * その種類の API 由来の項目を取り除いた新しい配列を返す(収集・更新が止まって再生成されない場合の安全側の動作)。
 * marker が無い(取得日時の記録が無い)ときは何も変えない。
 */
function stripExpiredApiFields(records, marker, nowMs) {
  if (!marker || !Array.isArray(records)) return records;
  const kinds = { o: ["videoCount"], d: ["updatedDate", "thumbnailUrl"], t: ["title"] };
  const drop = [];
  Object.keys(kinds).forEach((k) => {
    const t = marker[k] ? Date.parse(marker[k]) : NaN;
    if (!isNaN(t) && nowMs >= t) kinds[k].forEach((f) => drop.push(f));
  });
  if (!drop.length) return records;
  return records.map((p) => {
    const r = Object.assign({}, p);
    drop.forEach((f) => {
      if (f === "title") { if (r.titleOrigin !== "own" && r.titleOrigin !== "site") r.title = (r.game || "") + " 実況"; } else delete r[f];
    });
    return r;
  });
}

/**
 * data-playlists.js を最初から読み込まないページ(トップページ。数MBあるため、
 * 初期表示には事前集計の data-home.js を使う)で、再生リスト全体が必要になった時点に
 * 1回だけ読み込む。既に読み込み済みなら即座に解決する。
 * 読み込み後は、空配列を前提に作られていた索引・キャッシュを作り直させる。
 */
let _playlistsDataPromise = null;
let _suggestInputsAttached = false; // 検索候補の入力欄がある画面か(initSearchSuggest が立てる)
function loadPlaylistsData() {
  if (typeof PLAYLISTS !== "undefined") return Promise.resolve();
  if (!_playlistsDataPromise) {
    _playlistsDataPromise = loadFetchGuardScripts().then(() => new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "data-playlists.js";
      script.onload = () => {
        _guardSrc = null; _guardOut = null;
        _playlistsByGameIndex = null;
        _playlistsByStreamerIndex = null;
        _searchSuggestPlaylistIndexCache = null;
        resolve();
        // 検索候補のある画面では、最初の入力で索引づくりの待ちが出ないよう、読み込み直後の空き時間に作っておく
        if (_suggestInputsAttached) runWhenIdle(() => searchSuggestPlaylistIndex(), 1500);
      };
      script.onerror = () => {
        _playlistsDataPromise = null;
        reject(new Error("data-playlists.js を読み込めませんでした"));
      };
      document.head.appendChild(script);
    }));
  }
  return _playlistsDataPromise;
}

/** 期限ガードの規則(fetch-age.js)と取得日時の記録(data-fetched.js)を読み込む。読み込めなければ安全側(API 由来の項目を出さない)に倒す。 */
function loadFetchGuardScripts() {
  if (typeof FetchAge !== "undefined" && typeof FETCHED !== "undefined") return Promise.resolve();
  const load = (src) => new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error(src + " を読み込めませんでした"));
    document.head.appendChild(s);
  });
  return load("fetch-age.js").then(() => load("data-fetched.js")).catch((e) => {
    _fetchGuardLoadFailed = true;
    if (typeof console !== "undefined") console.warn(e.message + "。YouTube 由来の項目の期限を確認できないため表示しません。");
  });
}

/**
 * 初回の描画の前には中身が空で、JS が一覧を作った後に高さが大きく変わるページ(検索結果・一覧・新着・トップ)では、
 * <body class="is-loading"> のあいだ動的な領域を visibility:hidden にしておき(場所は確保したまま)、
 * 最初の描画が済んだらこの関数で外す。表示された後に位置がずれる(CLS)のを防ぐ。
 * 何かの理由で呼ばれなくても、DOMContentLoaded の3秒後には外れる(中身が隠れたままにならない保険)。
 */
function markContentReady() {
  if (document.body && document.body.classList) document.body.classList.remove("is-loading");
}
document.addEventListener("DOMContentLoaded", () => {
  if (document.body && document.body.classList.contains("is-loading")) setTimeout(markContentReady, 3000);
});

/** ブラウザの空き時間に fn を実行する(requestIdleCallback が無い環境では少し待ってから)。timeout ミリ秒を過ぎたら空きを待たず実行。 */
function runWhenIdle(fn, timeout) {
  if (typeof requestIdleCallback === "function") requestIdleCallback(fn, { timeout: timeout });
  else setTimeout(fn, Math.min(timeout, 300));
}

/**
 * 通信量を抑えたい接続(データ節約設定・2G/3G)かどうか。
 * navigator.connection が無いブラウザでは、節約が求められているか分からないので false(= 通常どおり読み込んでよい)。
 */
function isSavingData() {
  const conn = typeof navigator !== "undefined" && (navigator.connection || navigator.mozConnection || navigator.webkitConnection);
  if (!conn) return false;
  return !!conn.saveData || /(^|-)2g$|^3g$/.test(conn.effectiveType || "");
}

/** このページが「再生リストを必要になった時点で読み込む」設定か(<body data-lazy-playlists>)。 */
function isLazyPlaylistsPage() {
  return !!(document.body && document.body.hasAttribute("data-lazy-playlists"));
}

/**
 * ============================================================
 * 詳細ページ用の分割データ(data/games/NN.js・data/streamers/NN.js)
 * ============================================================
 * ゲーム詳細・VTuber詳細ページは data-playlists.js(数MB)を読み込まず、表示する
 * ゲーム/VTuberが入っている分割ファイル1つだけを読み込む。分割ファイルは
 * generate-detail-data.js が生成し、名前のハッシュで DETAIL_SHARD_COUNT 個に振り分けている
 * (detailShardIndex は generate-detail-data.js と同じ計算。値を変えるときは両方そろえること)。
 * 各エントリ: { playlists: そのゲーム/VTuberの再生リスト, related: [[名前, 件数], ...] }
 */
const DETAIL_SHARD_COUNT = 64;
const DETAIL_DATA_VERSION = 1;
const _detailShardEntries = {};
const _detailShardPromises = {};

/** 名前 → 分割ファイル番号(FNV-1a 32bit、UTF-16 コード単位)。 */
function detailShardIndex(key) {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h % DETAIL_SHARD_COUNT;
}

/** 分割ファイル側から呼ばれる登録関数。形式(version)が違うものは使わない。 */
function registerDetailShard(kind, index, version, entries, apiValidUntil) {
  if (version === DETAIL_DATA_VERSION && entries && apiValidUntil) {
    // 生成データに入っている期限(apiValidUntil)を過ぎていたら、API 由来の項目を出さない(DISCOVER-187F-T)
    const now = Date.now();
    Object.keys(entries).forEach((k) => {
      const e = entries[k];
      if (e && Array.isArray(e.playlists)) e.playlists = stripExpiredApiFields(e.playlists, apiValidUntil, now);
    });
  }
  _detailShardEntries[kind + ":" + index] = version === DETAIL_DATA_VERSION ? entries : null;
}

/**
 * kind("games" / "streamers")の key(ゲーム名 / VTuber名)のエントリを読み込む。
 * 該当が無ければ null で解決する。分割ファイルが読めない・形式が違う場合は reject する
 * (呼び出し側は data-playlists.js を読み込む従来の方法に切り替える)。
 */
function loadDetailEntry(kind, key) {
  const index = detailShardIndex(key);
  const id = kind + ":" + index;
  if (!_detailShardPromises[id]) {
    _detailShardPromises[id] = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "data/" + kind + "/" + String(index).padStart(2, "0") + ".js";
      script.onload = () => {
        const entries = _detailShardEntries[id];
        if (entries) resolve(entries);
        else reject(new Error(script.src + " の形式が想定と異なります"));
      };
      script.onerror = () => {
        delete _detailShardPromises[id];
        reject(new Error(script.src + " を読み込めませんでした"));
      };
      document.head.appendChild(script);
    });
  }
  return _detailShardPromises[id].then((entries) =>
    (Object.prototype.hasOwnProperty.call(entries, key) ? entries[key] : null));
}

/**
 * 詳細ページの起動処理。data-playlists.js が読み込み済みなら従来どおり全件から、
 * そうでなければ分割データから render(items, related) を呼ぶ。分割データが使えない場合は
 * data-playlists.js を読み込んで従来どおりに戻す(related は null = ページ側で全件から集計)。
 */
function startDetailPage(kind, key, getItemsFromAll, render) {
  if (typeof PLAYLISTS !== "undefined") {
    render(getItemsFromAll(key), null);
    return;
  }
  loadDetailEntry(kind, key)
    .then((entry) => render(entry ? entry.playlists : [], entry ? entry.related : []))
    .catch(() => loadPlaylistsData().then(() => render(getItemsFromAll(key), null)));
}

/** 指定したゲーム名の再生リストだけを返す(該当が無ければ空配列)。 */
function getPlaylistsByGame(gameName) {
  if (!_playlistsByGameIndex) buildPlaylistIndexes();
  return _playlistsByGameIndex.get(gameName) || [];
}

/** 指定した実況者名の再生リストだけを返す(該当が無ければ空配列)。 */
function getPlaylistsByStreamer(streamerName) {
  if (!_playlistsByStreamerIndex) buildPlaylistIndexes();
  return _playlistsByStreamerIndex.get(streamerName) || [];
}

/**
 * 各HTMLの <head> に書かれた canonical / og:url の「ドメイン部分」を
 * data-core.js の SITE_URL に合わせて上書きする(パス部分はHTMLに書かれた
 * ものをそのまま使う)。各HTMLのcanonical/og:url自体は既に正しい公開URLを
 * 直接記述しているため通常はここで書き換わる内容は無いが、SITE_URLとの
 * 不一致(ドメイン変更時の更新漏れ等)を防ぐ保険として実行している。
 * game.html/streamer.html等が後から呼ぶ setPageMeta() は、そのページの
 * 正しいパスを使って改めて上書きするので、ここでの処理と競合しない。
 *
 * SITE_URL が GitHub Pages のプロジェクトページ(例: ".../vgame")のように
 * パスの一部を含む場合、絶対URLの pathname にもそのパスが含まれるため、
 * 単純に "SITE_URL + pathname" で連結すると "/vgame/vgame/..." のように
 * 重複してしまう。そのため、URLのオリジン(ドメイン部分)が既に SITE_URL の
 * オリジンと一致する場合はパスに一切手を加えず、オリジンが異なる場合
 * (ドメイン移行時)のみオリジン部分だけを置き換える。
 */
function syncSiteUrl() {
  function withSiteUrl(url) {
    try {
      const siteOrigin = new URL(SITE_URL).origin;
      const u = new URL(url, SITE_URL);
      if (u.origin === siteOrigin) return url;
      return siteOrigin + u.pathname + u.search + u.hash;
    } catch (e) {
      return url;
    }
  }
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) canonical.setAttribute("href", withSiteUrl(canonical.getAttribute("href")));
  const ogUrl = document.querySelector('meta[property="og:url"]');
  if (ogUrl) ogUrl.setAttribute("content", withSiteUrl(ogUrl.getAttribute("content")));
  // og:image/twitter:image はサイト共通のOGP画像(og-image.png)を指す静的タグ
  // (game.html/streamer.html では後から setPageMeta() が個別画像で上書きする)。
  // ドメイン部分だけをここで SITE_URL に合わせる。
  const ogImage = document.querySelector('meta[property="og:image"]');
  if (ogImage) ogImage.setAttribute("content", withSiteUrl(ogImage.getAttribute("content")));
  const twitterImage = document.querySelector('meta[name="twitter:image"]');
  if (twitterImage) twitterImage.setAttribute("content", withSiteUrl(twitterImage.getAttribute("content")));
}
syncSiteUrl();

/**
 * 画面に表示されている .breadcrumb-wiki(リンク+末尾の現在ページ名)から
 * BreadcrumbList構造化データ(JSON-LD)を生成し、<head>に追加/更新する。
 * ページ独自のJSがタイトルを決めるページ(game.html/streamer.html等)では、
 * パンくずの末尾(#breadcrumb-current)がまだ空の間は何もしない
 * (setPageMeta() が呼ばれるタイミングで確定した内容を使って再実行される)。
 */
function injectBreadcrumbJsonLd() {
  const nav = document.querySelector(".breadcrumb-wiki");
  if (!nav) return;

  const items = [];
  let currentText = "";
  nav.childNodes.forEach((node) => {
    if (node.nodeType === 1 && node.tagName === "A") {
      items.push({ name: node.textContent.trim(), href: node.getAttribute("href") });
    } else {
      const text = (node.textContent || "").replace(/[›\s]+/g, " ").trim();
      if (text) currentText = text;
    }
  });
  if (!currentText || !items.length) return;
  items.push({ name: currentText, href: null });

  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => {
      const li = { "@type": "ListItem", position: i + 1, name: it.name };
      if (it.href) li.item = new URL(it.href, SITE_URL).href;
      return li;
    }),
  };

  let script = document.getElementById("breadcrumb-jsonld");
  if (!script) {
    script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "breadcrumb-jsonld";
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

/**
 * トップページ専用: WebSite + SearchAction構造化データ(JSON-LD)を<head>に追加する。
 * Googleがサイトリンク検索ボックスの表示を検討する際の手がかりになる
 * (表示するかどうかはGoogle側の判断のため保証はない)。home.js からのみ呼び出す。
 */
function injectWebSiteJsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL + "/",
    potentialAction: {
      "@type": "SearchAction",
      target: SITE_URL + "/search.html?q={search_term_string}",
      "query-input": "required name=search_term_string",
    },
  };
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.id = "website-jsonld";
  script.textContent = JSON.stringify(data);
  document.head.appendChild(script);
}
injectBreadcrumbJsonLd();

/**
 * STREAMERSの group("ホロライブ 0期生"など)から事務所名を除いた
 * ユニット名("0期生")を返す。group が事務所名と完全一致する場合(例: "ぶいすぽ")は
 * ユニット名が存在しないとみなし、空文字を返す。
 */
function unitLabelOf(group) {
  const value = group || "その他";
  const agency = value.split(" ")[0];
  return value.slice(agency.length).trim();
}

function uniqueSorted(values) {
  return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b, "ja"));
}

/** カタカナをひらがなに変換する(長音符・濁点結合文字等はそのまま)。 */
function katakanaToHiragana(str) {
  return str.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

/**
 * 検索用の文字列を正規化する。
 * NFKCで全角英数字・全角スペース等を揃え、カタカナ→ひらがな変換で表記揺れ
 * (例: 「サイレン」⇔「さいれん」)も吸収し、大文字小文字も吸収する。
 */
function normalizeSearchText(value) {
  return foldVuSounds(katakanaToHiragana(String(value == null ? "" : value).normalize("NFKC")))
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * 「ヴ」行をバ行に揃える(検索専用。ヴァ→ば・ヴィ→び・ヴ→ぶ・ヴェ→べ・ヴォ→ぼ)。
 * ひらがな化の後に行うので、ゔぁ/ゔぃ/ゔぇ/ゔぉ(小書き)を先に、単独の ゔ を最後に置き換える。
 * 例: 「ヴァロラント」と「バロラント」「ばろらんと」を同じ語として照合する。
 */
function foldVuSounds(str) {
  return str
    .replace(/ゔぁ/g, "ば").replace(/ゔぃ/g, "び").replace(/ゔぇ/g, "べ").replace(/ゔぉ/g, "ぼ")
    .replace(/ゔ/g, "ぶ");
}

/** 正規化済みの検索語を空白で区切った語の配列にする(空なら空配列)。 */
function searchTokens(normalizedQuery) {
  return String(normalizedQuery || "").split(" ").filter(Boolean);
}

/** 語がすべて文字列(正規化済み)に含まれるか(AND検索。語の順序・どの項目に含まれるかは問わない)。 */
function matchesAllTokens(normalizedText, tokens) {
  return tokens.length > 0 && tokens.every((t) => normalizedText.includes(t));
}

const gameByName = Object.fromEntries(GAMES.map((g) => [g.name, g]));

function gameCatalogOf(gameName) {
  return gameByName[gameName] || null;
}

/**
 * ジャンルの参照(QUALITY-13A-4C-3)。ゲームマスター(GAMES の genre)を正とする共通処理。ページごとに判定を持たない。
 *   1. GAMES に作品があり有効な genre がある → それ
 *   2. GAMES に作品はあるが genre が無い(未分類) → null(旧 genre にはフォールバックしない。「その他」にもしない)
 *   3. GAMES に作品が無い → 実況データ側の有効な genre(互換)
 *   4. それも無ければ null(未分類)
 * ゲーム名は正式名の完全一致のみ(あいまい一致で別作品の genre を拾わない)。
 */
const GENRE_ID_SET = new Set(GENRES.map((g) => g.id));
function genreIdOfGame(gameName, entryGenre) {
  const g = gameByName[gameName];
  if (g) return g.genre && GENRE_ID_SET.has(g.genre) ? g.genre : null;
  return entryGenre && GENRE_ID_SET.has(entryGenre) ? entryGenre : null;
}
/** 実況データ(再生リスト・単発実況・まとめ)1件のジャンルID。未分類は null。 */
function genreIdOf(item) {
  return item ? genreIdOfGame(item.game, item.genre) : null;
}
/**
 * 画面に出すジャンル(バッジ・並び替え用)。未分類と、公開前(pending)の新ジャンルは hidden: true の空表示にする
 * (新ジャンルを意図せず公開しない。pending を外せば自動で表示される)。
 */
const GENRE_NONE_DISPLAY = Object.freeze({ id: "", label: "", color: "none", hidden: true });
function displayGenreOf(item) {
  const id = genreIdOf(item);
  const g = id && genreById[id];
  return g && !g.pending ? g : GENRE_NONE_DISPLAY;
}

/**
 * 検索対象にするゲーム名・日本語名・読み・別名・シリーズを1本の文字列にする。
 * ゲームの一覧は読み込み後に変わらないので、結果はゲーム名ごとに1回だけ作って使い回す
 * (再生リストの検索・候補の絞り込みで、同じゲームについて何千回も正規化し直さないため)。
 */
const _gameSearchTextCache = new Map();
function gameSearchText(gameName) {
  let text = _gameSearchTextCache.get(gameName);
  if (text === undefined) {
    const game = gameCatalogOf(gameName);
    text = !game ? normalizeSearchText(gameName) : normalizeSearchText([
      game.name,
      game.nameJa,
      game.kana,
      ...(game.aliases || []),
      game.series,
    ].filter(Boolean).join(" "));
    _gameSearchTextCache.set(gameName, text);
  }
  return text;
}

/** ゲーム1件の検索用の正規化済みデータ(名前・日本語名/読み/別名・全文)。ゲームごとに1回だけ作る。 */
const _gameSearchIndexCache = new Map();
function gameSearchIndex(g) {
  let idx = _gameSearchIndexCache.get(g.name);
  if (!idx) {
    idx = {
      nameNorm: normalizeSearchText(g.name),
      alt: [g.nameJa, g.kana].concat(g.aliases || []).filter(Boolean).map(normalizeSearchText),
      text: gameSearchText(g.name),
    };
    _gameSearchIndexCache.set(g.name, idx);
  }
  return idx;
}

/** VTuber1人の検索用の正規化済みデータ(名前・名前/読み/別名・それに事務所を足したもの)。VTuberごとに1回だけ作る。 */
const _streamerSearchIndexCache = new Map();
function streamerSearchIndex(s) {
  let idx = _streamerSearchIndexCache.get(s.name);
  if (!idx) {
    const hay = normalizeSearchText([s.name, s.kana, s.aliases && s.aliases.join(" ")].filter(Boolean).join(" "));
    idx = { nameNorm: normalizeSearchText(s.name), hay: hay, hayGroup: normalizeSearchText([hay, s.group].filter(Boolean).join(" ")) };
    _streamerSearchIndexCache.set(s.name, idx);
  }
  return idx;
}

/** ゲームの検索スコア(完全一致100 > 前方一致90 > 別名・読み等の部分一致70 > 複数語AND 50)。q は正規化済み。 */
function scoreGameForSearch(g, q, tokens) {
  const idx = gameSearchIndex(g);
  const nameNorm = idx.nameNorm;
  if (nameNorm === q) return 100;
  if (nameNorm.startsWith(q)) return 90;
  // 登録済みの別名・日本語名・読みと完全一致/前方一致(例: マイクラ)も、名前に準じて高く扱う
  const alt = idx.alt;
  if (alt.indexOf(q) >= 0) return 95;
  if (alt.some((a) => a.startsWith(q))) return 85;
  const text = idx.text;
  if (text.includes(q)) return 70;
  const t = tokens || searchTokens(q);
  if (t.length > 1 && matchesAllTokens(text, t)) return 50;
  return 0;
}

function playFormatLabel(format) {
  return ({ single: "単発", multi: "複数回・PLなし", "mixed-playlist": "雑多PL内" })[format] || "再生リスト";
}

function standalonePlayCount(item) {
  return item.videoCount || ((item.videos || []).length);
}

/**
 * 一覧ページ(ゲーム一覧・50音行・VTuber一覧)の件数バッジに出す件数 = 再生リスト件数 + 単発実況件数(data-counts.js)。
 * 単発実況だけのゲーム・VTuberが「0件」と表示されないようにする。人気順などの集計は従来どおり再生リスト件数だけを使う。
 */
function listingCountOfGame(name) {
  return ((typeof PLAYLIST_COUNTS_BY_GAME !== "undefined" && PLAYLIST_COUNTS_BY_GAME[name]) || 0) +
    ((typeof STANDALONE_COUNTS_BY_GAME !== "undefined" && STANDALONE_COUNTS_BY_GAME[name]) || 0);
}

/**
 * ゲーム一覧(games.html)のジャンル検索ロジック(QUALITY-13C-1)。DOM・URL・履歴には触れない純粋関数群。
 * 対象は GAMES 全作品(実況0件・単発のみ・連続実況のみも含む)。ジャンルはゲームマスター(GAMES.genre)が正。
 * UI(チップ・折りたたみ)とURL連携は次工程。ここは「18ジャンルを内部では全部扱える」「公開できるのは pending でないものだけ」を分けて持つ。
 */
// UI専用の表示順(GENRES の定義順・IDは変更しない)。GENRES にあるIDだけが有効。
const GENRE_UI_ORDER = ["action", "action_rpg", "rpg", "fps", "horror", "mystery", "adventure", "puzzle", "sim", "sandbox", "sports", "racing", "rhythm", "party", "romance", "social", "mmo", "other"];
/** 内部で有効なジャンルID(18種。pending も含む)。 */
function isKnownGenreId(id) {
  return typeof id === "string" && GENRE_ID_SET.has(id);
}
/** 公開UIから選べるジャンルID(pending を除く)を UI 順で返す。pending を外せば自動で増える。 */
function publicGenreIdsInUiOrder() {
  const rank = new Map(GENRE_UI_ORDER.map((id, i) => [id, i]));
  return GENRES.filter((g) => !g.pending).map((g) => g.id)
    .sort((a, b) => (rank.has(a) ? rank.get(a) : 999) - (rank.has(b) ? rank.get(b) : 999));
}
/** URL等で指定されたジャンルIDの正規化。無効なら null。opts.publicOnly: true なら pending のジャンルも無効にする(公開UI用)。 */
function normalizeGenreParam(id, opts) {
  if (!isKnownGenreId(id)) return null;
  if (opts && opts.publicOnly && genreById[id] && genreById[id].pending) return null;
  return id;
}
/** ジャンル別の作品数(全 GAMES 基準。実況件数ではなく作品数。1作品=1ジャンル)。初回だけ集計して使い回す。 */
let _genreGameCounts = null;
function genreGameCounts() {
  if (_genreGameCounts) return _genreGameCounts;
  const byGenre = Object.create(null);
  GENRES.forEach((g) => { byGenre[g.id] = 0; });
  let unclassified = 0;
  GAMES.forEach((g) => {
    const id = genreIdOfGame(g.name, undefined);
    if (id) byGenre[id] += 1; else unclassified += 1;   // 未分類は「その他」に含めない
  });
  _genreGameCounts = { total: GAMES.length, byGenre: byGenre, unclassified: unclassified };
  return _genreGameCounts;
}
/**
 * ゲーム検索。処理順は ①キーワード → ②ジャンル → ③並び替え。ページ送りは呼び出し側(initPagination)。
 *   opts.q     : 検索語(未正規化でよい)。空ならキーワード条件なし
 *   opts.genre : ジャンルID。無効なIDは「指定なし」と同じ。指定時は未分類作品を除外(通常検索では含む)
 *   opts.sort  : "relevance"(キーワードあり時の既定) / "count"(実況数順。ジャンルのみの既定) / "kana"(50音順)
 *                キーワードなしで relevance が来たら count に読み替える
 * 戻り値: { matches: [{ g, score }], genre: 有効なジャンルID or null, sort: 実際に使った並び順 }
 */
function searchGames(opts) {
  opts = opts || {};
  const q = normalizeSearchText(opts.q || "");
  const genre = normalizeGenreParam(opts.genre);
  let sort = opts.sort === "count" || opts.sort === "kana" || opts.sort === "relevance" ? opts.sort : (q ? "relevance" : "count");
  if (!q && sort === "relevance") sort = "count";
  const tokens = q ? searchTokens(q) : null;
  let matches = [];
  GAMES.forEach((g) => {
    if (genre && genreIdOfGame(g.name, undefined) !== genre) return;
    const score = q ? scoreGameForSearch(g, q, tokens) : 1;
    if (score > 0) matches.push({ g: g, score: score });
  });
  const cnt = (m) => listingCountOfGame(m.g.name);
  if (sort === "count") matches.sort((a, b) => cnt(b) - cnt(a));
  else if (sort === "kana") matches.sort((a, b) => ((a.g.kana || a.g.name) < (b.g.kana || b.g.name) ? -1 : (a.g.kana || a.g.name) > (b.g.kana || b.g.name) ? 1 : (a.g.name < b.g.name ? -1 : a.g.name > b.g.name ? 1 : 0)));
  else matches.sort((a, b) => b.score - a.score || cnt(b) - cnt(a));
  return { matches: matches, genre: genre, sort: sort };
}
/**
 * 関連ゲームの選定(QUALITY-06B)。ブラウザ・派生データ生成(generate-detail-data.js)の両方で同じ関数を使う。
 * 純粋関数(DOMに触れない)。ページ閲覧時に全データを集計しないよう、通常は生成済みの結果を使う。
 *
 *   スコア = 共通する実況者数 ÷ √(このゲームの実況者数 × 候補ゲームの実況者数)(コサイン類似度)
 *            × 同じジャンルなら 1.5 × 同じシリーズなら 2.0(両方に当てはまれば掛け合わせる)
 *   実況者は 再生リスト + 単発実況(専用再生リストなし連続実況を含む)の実況者を、ゲームごとに重複なく数える。
 *   ジャンル「その他」は同ジャンル扱いにしない。シリーズは GAMES の series 欄(「◯◯のゲーム」という
 *   会社・ブランドのまとまりはシリーズ扱いにしない)。タイトルの部分一致では判定しない。
 *   実況者が5組以上のゲームでは、共通実況者が1組だけの候補は偶然の一致として除く(同じシリーズなら残す)。
 *   並びは スコア降順 → 掲載件数の多い順 → ゲーム名(文字コード順)で固定。ランダム要素なし。
 *   戻り値: [[ゲーム名, 掲載件数(再生リスト+単発実況)], ...] を最大 limit 件(候補が少なければ少ないまま)。
 */
const RELATED_GAMES_CANDIDATES = 9;   // 表示は最大6件。まとめ版・収録作品の先頭固定分(最大3件)を除いても6件残る数
function buildRelatedGamesIndex(playlists, standalone, games) {
  const sets = new Map(), listing = new Map(), votes = new Map(), seriesOf = new Map();
  (games || []).forEach((g) => {
    const s = g && g.series;
    if (g && s && !/のゲーム$/.test(s)) seriesOf.set(g.name, s);
  });
  const add = (p) => {
    if (!p || !p.game || !p.streamer) return;
    if (!sets.has(p.game)) sets.set(p.game, new Set());
    sets.get(p.game).add(p.streamer);
    listing.set(p.game, (listing.get(p.game) || 0) + 1);
    const v = votes.get(p.game) || {};
    const gid = genreIdOf(p);
    if (gid) v[gid] = (v[gid] || 0) + 1;
    votes.set(p.game, v);
  };
  (playlists || []).forEach(add);
  (standalone || []).forEach(add);
  const genreOf = new Map();
  votes.forEach((v, game) => {
    const top = Object.keys(v).sort((a, b) => v[b] - v[a] || (a < b ? -1 : 1))[0];
    if (top && top !== "other") genreOf.set(game, top);
  });
  return { sets, listing, genreOf, seriesOf };
}
function relatedGamesOf(index, game, limit) {
  const mine = index.sets.get(game);
  if (!mine || !mine.size) return [];
  const out = [];
  index.sets.forEach((theirs, other) => {
    if (other === game) return;
    let shared = 0;
    mine.forEach((s) => { if (theirs.has(s)) shared++; });
    if (!shared) return;
    const sameSeries = !!index.seriesOf.get(game) && index.seriesOf.get(game) === index.seriesOf.get(other);
    const sameGenre = !!index.genreOf.get(game) && index.genreOf.get(game) === index.genreOf.get(other);
    if (mine.size >= 5 && shared === 1 && !sameSeries) return;
    const score = (shared / Math.sqrt(mine.size * theirs.size)) * (sameGenre ? 1.5 : 1) * (sameSeries ? 2 : 1);
    out.push({ name: other, score: Math.round(score * 1e9), count: index.listing.get(other) || 0 });
  });
  out.sort((a, b) => b.score - a.score || b.count - a.count || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return out.slice(0, limit || RELATED_GAMES_CANDIDATES).map((x) => [x.name, x.count]);
}

function listingCountOfStreamer(name) {
  return ((typeof PLAYLIST_COUNTS_BY_STREAMER !== "undefined" && PLAYLIST_COUNTS_BY_STREAMER[name]) || 0) +
    ((typeof STANDALONE_COUNTS_BY_STREAMER !== "undefined" && STANDALONE_COUNTS_BY_STREAMER[name]) || 0);
}

function standalonePrimaryUrl(item) {
  if (item.format === "mixed-playlist" && item.mixedPlaylistUrl) return item.mixedPlaylistUrl;
  const first = (item.videos || [])[0];
  return first ? first.url : "";
}

// ---------- 単発実況の動画投稿日(表示順・日付の表示) ----------
// 使う日付は動画の公開日(videos[].publishedDate)だけ。サイトへの登録日(addedDate)やデータの更新日は使わない。
// 動画が日付順に並んでいることには依存せず、全動画を見て最古・最新を決める。

/** 実在する YYYY-MM-DD ならそのまま、それ以外(空・形式違い・存在しない日付)は null */
function standaloneValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(value + "T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value ? value : null;
}

/**
 * 実況1件の動画投稿日の範囲 { oldest, latest }。1本でも公開日が不明・不正な場合や、登録済みの動画が
 * 本数(videoCount)に足りない場合は、最古・最新を確定できないので両方 null(推測で補わない)。
 */
function standaloneDateRange(item) {
  const videos = (item && item.videos) || [];
  const dates = videos.map((v) => standaloneValidDate(v && v.publishedDate));
  if (!dates.length || dates.length < standalonePlayCount(item) || !dates.every(Boolean)) return { oldest: null, latest: null };
  let oldest = dates[0], latest = dates[0];
  dates.forEach((d) => { if (d < oldest) oldest = d; if (d > latest) latest = d; });
  return { oldest: oldest, latest: latest };
}

/** 実況1件の最新の動画投稿日(YYYY-MM-DD)。分からなければ null */
function standaloneLatestDate(item) {
  return standaloneDateRange(item).latest;
}

/**
 * 検索結果(再生リスト・単発実況)の並び替え。entries は関連度順で渡す。元の配列は変えない。
 *   mode: relevance(渡された順) / updated-desc・updated-asc(更新日。再生リストは updatedDate、単発実況は最新の動画投稿日)
 *         / posted-desc・posted-asc(投稿日。単発実況の最古の動画投稿日。再生リストには定義が無いので全件不明=順序は変わらない)
 *         / videos-desc(動画数が多い順)
 * 日付・動画数が不明な実況は昇順・降順とも末尾に置き、推測で補わない。同じ値は渡された順のまま(安定)。
 */
function sortSearchEntries(entries, mode) {
  const list = entries || [];
  const isStandalone = (e) => e.sourceType === "standalone" || Array.isArray(e.sections); // 集約したグループ(sections を持つ)も単発実況扱い
  const keyOf = {
    "updated-desc": [(e) => (isStandalone(e) ? standaloneDateRange(e).latest : standaloneValidDate(e.updatedDate)), -1],
    "updated-asc": [(e) => (isStandalone(e) ? standaloneDateRange(e).latest : standaloneValidDate(e.updatedDate)), 1],
    "posted-desc": [(e) => (isStandalone(e) ? standaloneDateRange(e).oldest : null), -1],
    "posted-asc": [(e) => (isStandalone(e) ? standaloneDateRange(e).oldest : null), 1],
    "videos-desc": [(e) => { const n = isStandalone(e) ? standalonePlayCount(e) : e.videoCount; return typeof n === "number" && n > 0 ? n : null; }, -1],
  }[mode];
  if (!keyOf) return list.slice();
  const get = keyOf[0], dir = keyOf[1];
  return list.map((e, i) => ({ e: e, i: i, v: get(e) }))
    .sort((a, b) => ((a.v === null) - (b.v === null)) || (a.v === b.v || a.v === null ? 0 : (a.v < b.v ? -1 : 1) * dir) || a.i - b.i)
    .map((x) => x.e);
}

/**
 * 最新の動画投稿日が新しい順に並べた新しい配列を返す(元の配列は変えない)。
 * 日付が不明な実況は末尾。同じ日付(不明同士を含む)は渡された順のまま(安定)。
 */
function sortStandaloneByLatest(list) {
  return (list || []).map((item, i) => ({ item: item, i: i, d: standaloneLatestDate(item) }))
    .sort((a, b) => ((a.d === null) - (b.d === null)) || (a.d === b.d ? 0 : a.d < b.d ? 1 : -1) || a.i - b.i)
    .map((x) => x.item);
}

// ---------- 単発実況のサムネイル(YouTube動画のサムネイル画像) ----------
// 単発実況一覧・作品詳細・VTuber詳細・検索の単発実況カードで共通に使う(single は対象の動画、multi は先頭の動画が代表画像)。
// 画像URLは登録済みの動画URL(「YouTubeで見る」と同じURL)の動画IDから作る。手動では登録しない。
// 動画IDが取れないURL(雑多な再生リストのURLなど)は推測で補わず、代替表示にする。
function youtubeVideoIdOf(url) {
  let u;
  try { u = new URL(url); } catch (e) { return null; }
  let id = null;
  if (/^(www\.|m\.)?youtube\.com$/.test(u.hostname) && u.pathname === "/watch") id = u.searchParams.get("v");
  else if (u.hostname === "youtu.be") id = u.pathname.slice(1);
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

/**
 * 単発実況カードの先頭に置くサムネイル(「YouTubeで見る」と同じURLへのリンク)。eager が true なら遅延読み込みしない。
 * 読み込む順は、高解像度の画面では 640px から、それ以外は 480px から始め、無ければ 320px へ下げる
 * (srcset の幅指定を使うと naturalWidth が画面の密度で割られ、下の 120×90 の判定ができなくなるため使わない)。
 * 段数が決まっているので、失敗しても再読み込みを繰り返さない。すべて失敗したら代替表示にする。
 */
function createStandaloneThumbnail(item, url, eager, sizes) {
  // sizes: 読み込む順を指定する(表の小さな枠用)。省略時はカード向け
  const stages = sizes || ((window.devicePixelRatio || 1) >= 1.5 ? ["sddefault", "hqdefault", "mqdefault"] : ["hqdefault", "mqdefault"]);
  const link = document.createElement("a");
  link.className = "singles-thumb";
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";

  function showFallback() {
    link.innerHTML = "";
    const fallback = document.createElement("span");
    fallback.className = "singles-thumb-fallback";
    fallback.textContent = "▶ YouTubeで見る";
    link.appendChild(fallback);
    link.setAttribute("aria-label", (item.title || gameDisplayName(item.game)) + "(YouTubeで見る)");
  }

  const id = youtubeVideoIdOf(url);
  if (!id) {
    showFallback();
    return link;
  }
  const img = document.createElement("img");
  img.width = 480;
  img.height = 270;
  img.alt = (item.title || gameDisplayName(item.game)) + "(YouTube動画のサムネイル)";
  img.decoding = "async";
  img.loading = eager ? "eager" : "lazy";
  let stage = 0;
  function apply() {
    img.src = "https://i.ytimg.com/vi/" + id + "/" + stages[stage] + ".jpg";
  }
  function next() {
    stage++;
    if (stage >= stages.length) showFallback();
    else apply();
  }
  // 存在しないサイズには YouTube が 120×90 の灰色画像を HTTP 404 で返す(error にならず表示される)ため、その大きさなら次へ
  img.addEventListener("load", () => { if (img.naturalWidth === 120 && img.naturalHeight === 90) next(); });
  img.addEventListener("error", next);
  apply();
  link.appendChild(img);
  return link;
}

function allPlayEntries() {
  const playlistEntries = getAllPlaylists().map((p) => Object.assign({ format: "series", sourceType: "playlist" }, p));
  const standaloneEntries = getAllStandalone().map((p) => Object.assign({ sourceType: "standalone" }, p));
  return playlistEntries.concat(standaloneEntries);
}

/** ゲーム名・VTuber名のように種類が限られて何度も出てくる短い文字列の正規化結果を使い回す。 */
const _normNameCache = new Map();
function normalizeNameCached(str) {
  let v = _normNameCache.get(str);
  if (v === undefined) { v = normalizeSearchText(str); _normNameCache.set(str, v); }
  return v;
}

function searchScore(item, rawQuery) {
  const q = normalizeSearchText(rawQuery);
  if (!q) return 0;
  const game = gameSearchText(item.game); // 正規化済み(ゲームごとに1回だけ作って使い回す)
  const gameName = normalizeNameCached(item.game);
  const title = normalizeSearchText(item.title);
  const streamer = normalizeNameCached(item.streamer);
  if (gameName === q || streamer === q || title === q) return 100;
  if (gameName.startsWith(q) || streamer.startsWith(q) || title.startsWith(q)) return 80;
  if (game.includes(q)) return 70;
  if (title.includes(q) || streamer.includes(q)) return 60;
  // 複数キーワード(空白区切り)は、ゲーム・タイトル・実況者・事務所のどこかにすべて含まれるものだけ(語順は問わない)。
  // 上のフレーズ一致より下に置くので、単一語・従来のフレーズ一致の結果と順位は変わらない。
  const tokens = searchTokens(q);
  if (tokens.length > 1) {
    const s = streamerByName[item.streamer];
    const hay = [game, title, streamer, normalizeSearchText(s && s.group)].join(" ");
    if (matchesAllTokens(hay, tokens)) return 50;
  }
  return 0;
}
function gameDisplayName(gameName) {
  return gameName;
}

/**
 * 50音順(あいうえお順)のグループ分け用テーブル。
 * 濁音・半濁音・小書き文字は、対応する清音の文字にまとめる。
 */
const KANA_NORMALIZE = {
  ぁ: "あ", ぃ: "い", ぅ: "う", ぇ: "え", ぉ: "お", ゔ: "う",
  が: "か", ぎ: "き", ぐ: "く", げ: "け", ご: "こ",
  ざ: "さ", じ: "し", ず: "す", ぜ: "せ", ぞ: "そ",
  だ: "た", ぢ: "ち", づ: "つ", で: "て", ど: "と", っ: "つ",
  ば: "は", び: "ひ", ぶ: "ふ", べ: "へ", ぼ: "ほ",
  ぱ: "は", ぴ: "ひ", ぷ: "ふ", ぺ: "へ", ぽ: "ほ",
  ゃ: "や", ゅ: "ゆ", ょ: "よ", ゎ: "わ",
  ゐ: "わ", ゑ: "わ",
};

const KANA_ORDER =
  "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん".split("");

/**
 * 行(あ・か・さ…)ごとの構成文字。ゲーム一覧ページの2段ナビで使用。
 */
const KANA_ROW_GROUPS = [
  { row: "あ", members: ["あ", "い", "う", "え", "お"] },
  { row: "か", members: ["か", "き", "く", "け", "こ"] },
  { row: "さ", members: ["さ", "し", "す", "せ", "そ"] },
  { row: "た", members: ["た", "ち", "つ", "て", "と"] },
  { row: "な", members: ["な", "に", "ぬ", "ね", "の"] },
  { row: "は", members: ["は", "ひ", "ふ", "へ", "ほ"] },
  { row: "ま", members: ["ま", "み", "む", "め", "も"] },
  { row: "や", members: ["や", "ゆ", "よ"] },
  { row: "ら", members: ["ら", "り", "る", "れ", "ろ"] },
  { row: "わ", members: ["わ", "を", "ん"] },
];

function kanaGroupOf(kana) {
  const c = (kana || "").charAt(0);
  const base = KANA_NORMALIZE[c] || c;
  return KANA_ORDER.indexOf(base) !== -1 ? base : "他";
}

/**
 * GAMES配列を kana(読み仮名) の50音順に並べ、頭文字(あ・い・う…)ごとに
 * { row: "あ", names: [ゲーム名, ...] } の配列にまとめて返す。
 */
function groupGamesByKana() {
  const byGroup = {};
  GAMES.forEach((g) => {
    const key = kanaGroupOf(g.kana || g.name);
    if (!byGroup[key]) byGroup[key] = [];
    byGroup[key].push(g);
  });

  const groups = [];
  KANA_ORDER.concat("他").forEach((label) => {
    if (!byGroup[label]) return;
    const names = byGroup[label]
      .slice()
      .sort((a, b) => {
        if (a.order != null && b.order != null) return a.order - b.order;
        return (a.kana || a.name).localeCompare(b.kana || b.name, "ja");
      })
      .map((g) => g.name);
    groups.push({ row: label, names: names });
  });
  return groups;
}

function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

/**
 * 関数の呼び出しを遅延させ、短時間に連続で呼ばれた場合は最後の1回だけ実行する。
 * 検索欄に入力するたびに大量データ(数千件)を再描画するような処理を、
 * 入力が落ち着くまで待ってから1回だけ行うようにするために使う。
 */
function debounce(fn, delayMs) {
  let timer = null;
  return function debounced(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delayMs);
  };
}

/**
 * ページタイトル・description・OGPタグ(og:title/og:description/og:url)・
 * canonicalリンクをまとめて更新する。ゲーム別・実況者別ページなど、内容に応じて
 * これらを動的に変えるページで使う。
 * canonicalPath : サイトルートからの相対パス(例: "/game.html?game=Minecraft")。
 *                 渡した場合のみ canonical と og:url を SITE_URL + canonicalPath で
 *                 設定・更新する(省略時は canonical に触れない)。
 * imageUrl      : SNSシェア用画像(og:image/twitter:image)。渡した場合のみ設定し、
 *                 twitter:card も "summary_large_image" に切り替える
 *                 (代表的な再生リストのサムネイルなど、既に存在するURLを渡す想定。
 *                 画像を新規生成・アップロードする仕組みではない)。
 */
/**
 * 存在しないゲーム/VTuberのURLを開いたときの「見つかりません」表示。
 * 見出し・パンくずを差し替え、統計や各セクションを隠して、一覧へ戻る導線だけを出す。
 * URLの値は利用者の入力なので、DOM APIと textContent だけで組み立てる。
 * 隠す要素はCSS側で display が指定されているものがあるため、hidden属性ではなく style で隠す。
 *
 * opts: title(見出し) / message(説明文) / backHref / backLabel(戻り先リンク) / docTitle(<title>)
 */
function renderNotFoundPage(opts) {
  // 一覧の描画待ち用に確保している本文の高さ(style.css の .is-not-found-page)を外す
  document.body.classList.add("is-not-found-page");
  const content = document.querySelector("main.wiki-content .content-box");
  const titleEl = document.getElementById("page-title");
  if (titleEl) titleEl.textContent = opts.title;
  const breadcrumbEl = document.getElementById("breadcrumb-current");
  if (breadcrumbEl) breadcrumbEl.textContent = opts.title;
  const favoriteBtn = document.getElementById("favorite-btn");
  if (favoriteBtn) favoriteBtn.style.display = "none";

  if (content) {
    Array.from(content.children).forEach((el) => {
      const keep = el.matches(".breadcrumb-wiki") || el.contains(titleEl);
      if (!keep) el.style.display = "none";
    });
    const box = document.createElement("section");
    box.className = "section-box";
    const message = document.createElement("p");
    message.className = "page-lead";
    message.textContent = opts.message;
    const back = document.createElement("p");
    const link = document.createElement("a");
    link.href = opts.backHref;
    link.textContent = opts.backLabel;
    back.appendChild(link);
    box.appendChild(message);
    box.appendChild(back);
    content.appendChild(box);
  }

  document.title = opts.docTitle;
  let robotsMeta = document.querySelector('meta[name="robots"]');
  if (!robotsMeta) {
    robotsMeta = document.createElement("meta");
    robotsMeta.setAttribute("name", "robots");
    document.head.appendChild(robotsMeta);
  }
  robotsMeta.setAttribute("content", "noindex,follow");
}

function setPageMeta(title, description, canonicalPath, imageUrl) {
  document.title = title;

  function upsertMeta(selector, attrs) {
    let el = document.querySelector(selector);
    if (!el) {
      el = document.createElement("meta");
      Object.keys(attrs).forEach((key) => { if (key !== "content") el.setAttribute(key, attrs[key]); });
      document.head.appendChild(el);
    }
    el.setAttribute("content", attrs.content);
  }

  upsertMeta('meta[name="description"]', { name: "description", content: description });
  upsertMeta('meta[property="og:title"]', { property: "og:title", content: title });
  upsertMeta('meta[property="og:description"]', { property: "og:description", content: description });
  upsertMeta('meta[name="twitter:title"]', { name: "twitter:title", content: title });
  upsertMeta('meta[name="twitter:description"]', { name: "twitter:description", content: description });

  if (canonicalPath) {
    const url = SITE_URL + canonicalPath;
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.setAttribute("rel", "canonical");
      document.head.appendChild(link);
    }
    link.setAttribute("href", url);
    upsertMeta('meta[property="og:url"]', { property: "og:url", content: url });
  }

  if (imageUrl) {
    upsertMeta('meta[property="og:image"]', { property: "og:image", content: imageUrl });
    upsertMeta('meta[name="twitter:image"]', { name: "twitter:image", content: imageUrl });
    upsertMeta('meta[name="twitter:card"]', { name: "twitter:card", content: "summary_large_image" });
  }

  injectBreadcrumbJsonLd();
}

/**
 * 単発・専用再生リストなし実況(STANDALONE_PLAYS)1件分の <article class="play-card"> を作る。
 * opts.showGame: trueならタイトル行にゲーム名リンクを表示(実況者別ページ用)。
 *                falseなら実況者名リンクを表示(ゲーム別・検索ページ用)。
 */
function createStandaloneCard(item, opts) {
  opts = opts || {};
  const article = document.createElement("article");
  // 単発実況一覧(singles.js)のカードと同じ見た目(先頭にサムネイル)。画像は遅延読み込み
  article.className = "play-card singles-card";
  setTrackContext(article, item.game, item.streamer, item.format);
  const thumbUrl = standalonePrimaryUrl(item);
  if (thumbUrl) article.appendChild(createStandaloneThumbnail(item, thumbUrl, false));

  const h3 = document.createElement("h3");
  if (opts.showGame) {
    const gameLink = document.createElement("a");
    gameLink.href = gameUrl(item.game);
    gameLink.textContent = gameDisplayName(item.game);
    h3.appendChild(gameLink);
    h3.appendChild(document.createTextNode(" "));
  } else {
    h3.appendChild(document.createTextNode(item.title + " "));
  }
  const badge = document.createElement("span");
  badge.className = "format-badge";
  badge.textContent = playFormatLabel(item.format);
  h3.appendChild(badge);
  article.appendChild(h3);

  const p1 = document.createElement("p");
  if (opts.showGame) {
    p1.textContent = item.title || "";
  } else {
    const streamerLink = document.createElement("a");
    streamerLink.href = streamerUrl(item.streamer);
    streamerLink.textContent = item.streamer;
    p1.appendChild(streamerLink);
  }
  article.appendChild(p1);

  const p2 = document.createElement("p");
  p2.textContent = "動画数: " + standalonePlayCount(item) + "本";
  article.appendChild(p2);

  const actions = document.createElement("div");
  actions.className = "play-actions";
  const url = standalonePrimaryUrl(item);
  if (url) {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "YouTubeで見る";
    actions.appendChild(a);
  }
  if (opts.showGameDetailLink) {
    const a = document.createElement("a");
    a.href = gameUrl(item.game);
    a.textContent = "ゲーム詳細";
    actions.appendChild(a);
  }
  article.appendChild(actions);
  const videoList = createStandaloneVideoList(item);
  if (videoList) article.appendChild(videoList);

  return article;
}

/**
 * 複数回・PLなし(multi)の単発実況カードの末尾に付ける「全○本を見る」。登録されている全動画へのリンクを
 * 登録順のまま並べる(サムネイルと「YouTubeで見る」は先頭の動画だけを指すため)。
 * HTML 標準の details/summary で開閉する(初期状態は閉じる。キーボードでも Enter / Space で開閉できる)。
 * multi 以外、または動画が1本以下なら null を返し、カードには何も足さない。
 */
function createStandaloneVideoList(item) {
  const videos = item.videos || [];
  if (item.format !== "multi" || videos.length < 2) return null;
  const details = document.createElement("details");
  details.className = "standalone-videos";
  const summary = document.createElement("summary");
  summary.textContent = "全" + videos.length + "本を見る";
  details.appendChild(summary);
  const list = document.createElement("ol");
  videos.forEach((v) => {
    const li = document.createElement("li");
    if (v.publishedDate) {
      const time = document.createElement("time");
      time.dateTime = v.publishedDate;
      time.textContent = formatDate(v.publishedDate);
      li.appendChild(time);
    }
    const a = document.createElement("a");
    a.href = v.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = v.title || v.url;
    li.appendChild(a);
    list.appendChild(li);
  });
  details.appendChild(list);
  return details;
}

/**
 * ============================================================
 * 単発・専用再生リストなし実況の「表示上の集約」(ゲーム詳細・VTuber詳細)
 * ============================================================
 * 同じゲーム×同じVTuberの実況(単発・複数動画のまとめ)を、表示の上だけ1つのグループ(1カード)にまとめる。
 * 登録データ(STANDALONE_PLAYS)は読むだけで、変更・統合・削除はしない(件数・動画本数の集計も従来のまま)。
 *   - 元の実況ごとのタイトル(企画名)・動画のタイトル/URL/公開日は、グループの sections にそのまま残す
 *   - 同じ動画(動画ID。取れないURLはURL文字列)は1本にまとめる。動画数は重複を除いた実数
 *   - 日付は公開日(publishedDate)だけを使い、不明・不正な日付は推測で補わない(範囲は standaloneDateRange が null を返す)
 *   - 雑多な再生リスト内(mixed-playlist)の実況は、リンク先が別なのでまとめず、1件ずつ別のグループにする
 */
function groupStandaloneByGameStreamer(list) {
  const groups = [];
  const byKey = new Map();
  (list || []).forEach((item) => {
    const mixed = item.format === "mixed-playlist";
    const key = mixed ? "id\n" + item.id : item.game + "\n" + item.streamer;
    let g = byKey.get(key);
    if (!g) {
      g = { key: key, id: "agg:" + key, game: item.game, streamer: item.streamer, sections: [], seen: new Set(), gap: 0, mixedPlaylistUrl: mixed ? (item.mixedPlaylistUrl || "") : "" };
      byKey.set(key, g);
      groups.push(g);
    }
    const videos = [];
    (item.videos || []).forEach((v) => {
      if (!v) return;
      const vid = youtubeVideoIdOf(v.url) || v.url || ("title:" + v.title);
      if (g.seen.has(vid)) return;
      g.seen.add(vid);
      videos.push(v);
    });
    // 登録本数(videoCount)に対して動画が足りない分。日付の範囲を確定できなくする(standaloneDateRange)
    g.gap += Math.max(0, standalonePlayCount(item) - (item.videos || []).length);
    if (videos.length || mixed) g.sections.push({ entry: item, videos: videos });
  });
  groups.forEach((g) => {
    delete g.seen;
    // 元の実況(企画)は、最新の公開日が新しい順に並べる(日付が不明なものは末尾。同じ日は登録順)
    g.sections = sortStandaloneByLatest(g.sections.map((s) => ({ s: s, videos: s.videos }))).map((x) => x.s);
    g.videos = g.sections.reduce((all, s) => all.concat(s.videos), []);
    g.videoCount = g.videos.length + g.gap;
    g.format = g.mixedPlaylistUrl ? "mixed-playlist" : (g.videos.length > 1 ? "multi" : "single");
    g.genre = g.sections.length ? genreIdOfGame(g.game, g.sections[0].entry.genre) : null;
    g.title = g.sections.length === 1 ? g.sections[0].entry.title : gameDisplayName(g.game) + " 配信まとめ";
    // サムネイルとリンクは最新の動画。公開日が分かる動画のうち最も新しいもの(同じ日は後の登録)、1本も分からなければ先頭の動画
    let best = null, bestDate = null;
    g.videos.forEach((v) => {
      const d = standaloneValidDate(v.publishedDate);
      if (d && (bestDate === null || d >= bestDate)) { best = v; bestDate = d; }
    });
    g.latestVideo = best || g.videos[0] || null;
    g.url = g.mixedPlaylistUrl || (g.latestVideo ? g.latestVideo.url : "");
  });
  return groups;
}

/** 実況1件・グループの日付の表示(YYYY/MM/DD。不明は「—」) */
function standaloneDateText(value) {
  const d = standaloneValidDate(value);
  return d ? d.replace(/-/g, "/") : "—";
}

/**
 * 集約したグループの動画一覧(開閉できる)。元の実況ごとの区分(企画名)を見出しとして残し、全動画を公開日・リンク付きで並べる。
 * 動画が2本未満なら null。HTML 標準の details/summary(初期状態は閉じる。開閉の状態は矢印で分かる)。
 */
function createStandaloneGroupVideos(group) {
  if (group.videos.length < 2) return null;
  const details = document.createElement("details");
  details.className = "standalone-videos";
  const summary = document.createElement("summary");
  summary.textContent = "全" + group.videos.length + "本を見る";
  details.appendChild(summary);
  // 本数が多くてもカードが縦に伸びすぎないよう、一覧は枠の中でスクロールする(CSS の .standalone-videos-body)
  const body = document.createElement("div");
  body.className = "standalone-videos-body";
  details.appendChild(body);
  const titled = group.sections.length > 1;
  group.sections.forEach((s) => {
    if (!s.videos.length) return;
    if (titled) {
      const head = document.createElement("p");
      head.className = "standalone-section-head";
      head.textContent = s.entry.title + "(" + s.videos.length + "本)";
      body.appendChild(head);
    }
    const list = document.createElement("ol");
    list.setAttribute("data-track-format", s.entry.format || "");
    s.videos.forEach((v) => {
      const li = document.createElement("li");
      const known = standaloneValidDate(v.publishedDate);
      const date = document.createElement(known ? "time" : "span");
      if (known) date.dateTime = known;
      date.textContent = standaloneDateText(v.publishedDate);
      li.appendChild(date);
      const a = document.createElement("a");
      a.href = v.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = v.title || v.url;
      li.appendChild(a);
      list.appendChild(li);
    });
    body.appendChild(list);
  });
  return details;
}

/**
 * 集約したグループ1件分のカード(再生リストカード .playlist-card と同じ見た目: 左にサムネイル・右に実況情報)。
 * opts.showGame: true なら「ゲーム名」を(VTuber詳細用)、false なら「VTuber名」を(ゲーム詳細用)出す。
 * サムネイル・タイトルは最新の動画(YouTube)へのリンク。カード全体はクリックの対象にしない(動画一覧の開閉と両立させるため)。
 */
function createStandaloneGroupCard(group, opts) {
  opts = opts || {};
  const range = standaloneDateRange(group);
  const genre = displayGenreOf(group);
  const article = document.createElement("article");
  article.className = "playlist-card standalone-card";
  setTrackContext(article, group.game, group.streamer, standaloneGroupTrackFormat(group));

  if (group.url) {
    // 枠は再生リストカードと同じ 120px。320px の画像から読み、無ければ 480px、それも無ければ代替表示
    const thumb = createStandaloneThumbnail({ title: group.title, game: group.game }, group.url, false, ["mqdefault", "hqdefault"]);
    thumb.className = "playlist-card-thumb";
    article.appendChild(thumb);
  }

  const body = document.createElement("div");
  body.className = "playlist-card-body";

  const top = document.createElement("div");
  top.className = "playlist-card-top";
  const badge = document.createElement("span");
  badge.className = "badge badge--" + genre.color;
  badge.textContent = genre.label;
  if (genre.hidden) badge.hidden = true;
  top.appendChild(badge);
  const format = document.createElement("span");
  format.className = "format-badge";
  format.textContent = playFormatLabel(group.format);
  top.appendChild(format);
  body.appendChild(top);

  const h3 = document.createElement("h3");
  h3.className = "playlist-card-title";
  if (group.url) {
    const a = document.createElement("a");
    a.className = "title-link";
    a.href = group.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = group.title;
    a.title = group.title;
    h3.appendChild(a);
  } else {
    h3.textContent = group.title;
  }
  body.appendChild(h3);

  // opts.showBoth: ゲーム名とVTuber名の両方(検索結果用)。それ以外は showGame でどちらか一方
  const whos = opts.showBoth ? [["game", group.game], ["streamer", group.streamer]] : [[opts.showGame ? "game" : "streamer", opts.showGame ? group.game : group.streamer]];
  whos.forEach(([kind, name]) => {
    const who = document.createElement("a");
    who.className = "playlist-card-streamer";
    who.href = kind === "game" ? gameUrl(name) : streamerUrl(name);
    who.textContent = kind === "game" ? gameDisplayName(name) : name;
    body.appendChild(who);
  });

  const meta = document.createElement("p");
  meta.className = "playlist-card-meta";
  [["動画数: " + group.videos.length + "本"], ["投稿日: " + standaloneDateText(range.oldest)], ["更新日: " + standaloneDateText(range.latest)]].forEach((t) => {
    const span = document.createElement("span");
    span.textContent = t[0];
    meta.appendChild(span);
  });
  article.appendChild(body);
  // 動画数・投稿日・更新日は、サムネイルの下まで使う全幅の1行(サムネイルの横に積むとカードが縦に伸びて余白ができるため)
  article.appendChild(meta);

  const videos = createStandaloneGroupVideos(group);
  if (videos) article.appendChild(videos);
  return article;
}

/**
 * 再生リスト1件分のカード(ゲーム詳細の「再生リストを探す」と検索結果で共通)。左にサムネイル・右にジャンル・タイトル・VTuber名、下に動画数。
 * opts.showGame: true ならゲーム名のリンクも出す(検索結果用)。クリック・Enter でYouTubeの再生リストを新しいタブで開く。
 */
function createPlaylistCard(item, opts) {
  opts = opts || {};
  const genre = displayGenreOf(item);

  const article = document.createElement("article");
  article.className = "playlist-card";
  article.tabIndex = 0;
  article.setAttribute("role", "button");
  article.setAttribute("aria-label", item.title + " を開く");
  setTrackContext(article, item.game, item.streamer);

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
  if (genre.hidden) badge.hidden = true;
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

  // 検索結果など、ゲームとVTuberの両方を見分ける必要がある場所では、ゲーム名も出す(opts.showGame)
  if (opts.showGame) {
    const gameLink = document.createElement("a");
    gameLink.className = "playlist-card-streamer";
    gameLink.href = gameUrl(item.game);
    gameLink.textContent = gameDisplayName(item.game);
    body.appendChild(gameLink);
  }
  const streamerLink = document.createElement("a");
  streamerLink.className = "playlist-card-streamer";
  streamerLink.href = streamerUrl(item.streamer);
  streamerLink.textContent = item.streamer;
  body.appendChild(streamerLink);

  const meta = document.createElement("p");
  meta.className = "playlist-card-meta";
  meta.textContent = "YouTube上の動画数: " + (item.videoCount ? item.videoCount + "本" : "-");

  article.appendChild(body);
  // 動画数はサムネイルの下まで使う全幅の1行(style.css の .playlist-card > .playlist-card-meta)
  article.appendChild(meta);

  const open = () => {
    recordRecentlyViewed("playlist", playlistRecentEntry(item));
    trackCardOpen(article, item);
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

/**
 * ゲーム詳細・VTuber詳細の「単発・専用再生リストなし実況」欄に、集約したカードを最新の動画投稿日が新しい順で並べる。
 * 10件ずつ(10 / 20 / 50 / 100 件表示)にページ分けし、集約・並べ替えをした後に分割する。再生リスト欄とは別の要素で独立して操作する。
 * 必要な要素(standalone-* の id)が無いページでは、ページ分けせず全件を並べる。
 * standalone: 欄に出す単発実況(STANDALONE_PLAYS のうちそのゲーム・VTuberのもの)。opts.showGame は createStandaloneGroupCard と同じ。
 */
function initStandaloneGroupList(standalone, opts) {
  opts = opts || {};
  const grid = document.getElementById("standalone-grid");
  if (!grid) return null;
  const count = document.getElementById("standalone-result-count");
  function groupsOf(list) {
    const grouped = sortStandaloneByLatest(groupStandaloneByGameStreamer(list));
    const videoTotal = grouped.reduce((sum, g) => sum + g.videos.length, 0);
    if (count) {
      count.textContent = grouped.length + " 件(同じ" + (opts.showGame ? "ゲーム" : "VTuber") + "の実況を1件にまとめて表示 / 登録 " +
        list.length + " 件・動画 " + videoTotal + " 本)";
    }
    return grouped;
  }
  const groups = groupsOf(standalone);
  const el = (id) => document.getElementById(id);
  const elements = { pagesize: el("standalone-pagesize-select"), prev: el("standalone-page-prev"), next: el("standalone-page-next"),
    indicator: el("standalone-page-indicator"), jumpForm: el("standalone-page-jump-form"), jumpInput: el("standalone-page-jump-input") };
  const draw = (pageItems) => {
    grid.innerHTML = "";
    const fragment = document.createDocumentFragment();
    pageItems.forEach((g) => fragment.appendChild(createStandaloneGroupCard(g, opts)));
    grid.appendChild(fragment);
    // 絞り込みで0件になったとき(opts.emptyMessage を渡すページだけ)
    if (!pageItems.length && opts.emptyMessage) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = opts.emptyMessage;
      grid.appendChild(empty);
    }
  };
  if (!Object.values(elements).every(Boolean)) {
    draw(groups);
    return { groups: groups, update: (list) => draw(groupsOf(list)) };
  }
  const setItems = initPagination(draw, 10, { elements: elements });
  // 一覧を差し替える(絞り込み用)。1ページ目へ戻る。ページ送りの操作は初期化し直さない。
  function show(grouped) {
    setItems(grouped);
    // 表示件数の最小(10件)以下なら、件数・ページ送りの操作は要らないので隠す
    const hideControls = grouped.length <= 10;
    ["standalone-controls", "standalone-pagination"].forEach((id) => { const e = el(id); if (e) e.hidden = hideControls; });
  }
  show(groups);
  return { groups: groups, setItems: setItems, update: (list) => show(groupsOf(list)) };
}

/**
 * ============================================================
 * VTuberアイコンの表示サイズに合わせた取得
 * ============================================================
 * data-core.js の icon は YouTube チャンネルアイコンの 800〜900px 版(1枚100KB前後)だが、
 * 画面上の表示は 36〜120px。yt3 の画像URLは末尾の「=s数字」で配信サイズを指定できるため、
 * 表示サイズの 1x/2x/3x 版を srcset で渡し、端末の画素密度に合う1枚だけを取得させる
 * (高DPI端末でもぼやけない)。元のURLより大きくはしない。形式が違うURLは元のまま使う。
 * data-core.js の値そのもの(og:image 等で使う元URL)は変えない。
 */
const YT3_ICON_URL = /^(https:\/\/yt3\.(?:ggpht|googleusercontent)\.com\/[^=?#]+)=s(\d+)((?:-[a-z0-9]+)*)$/i;

/** アイコンURLを表示サイズ cssPx(1x基準)向けに返す。{ src, srcset }。yt3 形式でなければ srcset は "" */
function sizedIconSources(url, cssPx) {
  const m = YT3_ICON_URL.exec(url || "");
  if (!m || !(cssPx > 0)) return { src: url, srcset: "" };
  const original = Number(m[2]);
  const at = (density) => m[1] + "=s" + Math.min(original, Math.ceil(cssPx * density)) + m[3];
  return { src: at(2), srcset: at(1) + " 1x, " + at(2) + " 2x, " + at(3) + " 3x" };
}

/** <img> に表示サイズ向けのアイコンURLを設定する(srcset 非対応環境では src の2x版を使う)。 */
function setIconImageSource(img, url, cssPx) {
  const s = sizedIconSources(url, cssPx);
  if (s.srcset) img.srcset = s.srcset;
  img.src = s.src;
}

/**
 * 実況者カード <li class="streamer-card"> を1件作る(アイコン画像・失敗時は
 * 頭文字のプレースホルダー・名前・件数)。streamers.html・game.html(このゲームを
 * 実況しているVTuber)・トップページ(人気VTuber)で同じ見た目のカードが
 * 必要なため共通化している。アイコンは一覧内で多数作られるため遅延読み込みにする。
 */
function createStreamerCard(name, count) {
  const s = streamerByName[name];
  const li = document.createElement("li");
  li.className = "streamer-card";

  const a = document.createElement("a");
  a.href = streamerUrl(name);

  function showPlaceholder() {
    const placeholder = document.createElement("span");
    placeholder.className = "streamer-card-icon streamer-card-icon--placeholder";
    placeholder.textContent = name.charAt(0);
    a.prepend(placeholder);
  }

  if (s && s.icon) {
    const img = document.createElement("img");
    img.className = "streamer-card-icon";
    setIconImageSource(img, s.icon, 64); // .streamer-card-icon は 64px 四方
    img.alt = "";
    img.loading = "lazy";
    img.addEventListener("error", () => { img.remove(); showPlaceholder(); }, { once: true });
    a.appendChild(img);
  } else {
    showPlaceholder();
  }

  const nameSpan = document.createElement("span");
  nameSpan.className = "streamer-card-name";
  nameSpan.textContent = name;
  a.appendChild(nameSpan);

  const countSpan = document.createElement("span");
  countSpan.className = "count";
  countSpan.textContent = "(" + count + "件)";
  a.appendChild(countSpan);

  li.appendChild(a);
  return li;
}

/**
 * 索引一覧の1行 <li><a>ラベル</a><span class="count">(N件)</span></li> を作る。
 * 五十音行索引・実況したゲーム一覧など、同じ形の行が複数ページで必要なため共通化している。
 * innerHTML文字列組み立てではなく textContent を使うので、ラベルのエスケープも不要。
 */
function createCountIndexItem(url, label, count) {
  const li = document.createElement("li");

  const a = document.createElement("a");
  a.href = url;
  a.textContent = label;
  li.appendChild(a);

  const countSpan = document.createElement("span");
  countSpan.className = "count";
  countSpan.textContent = "(" + count + "件)";
  li.appendChild(countSpan);

  return li;
}

/**
 * 五十音行ごとのゲーム件数索引(あ行〜わ行、全10行)を container(<ul>)に描画する。
 * games.html・トップページの「ゲームから探す」で同じ内容が必要なため共通化している。
 */
function renderGameRowIndex(container) {
  if (!container) return;
  container.innerHTML = "";

  const countByKana = {};
  groupGamesByKana().forEach((group) => { countByKana[group.row] = group.names.length; });

  KANA_ROW_GROUPS.forEach((rowGroup) => {
    const count = rowGroup.members.reduce((sum, k) => sum + (countByKana[k] || 0), 0);
    container.appendChild(createCountIndexItem(
      "games-row.html?row=" + encodeURIComponent(rowGroup.row),
      rowGroup.row + "行",
      count
    ));
  });
}

function playlistUrl(item) {
  return "https://www.youtube.com/playlist?list=" + encodeURIComponent(item.playlistId);
}

/**
 * ============================================================
 * 再生リストサムネイル
 * ============================================================
 * item.thumbnailUrl は fetch-thumbnails.ps1 が YouTube Data API
 * (playlists.list、50件まとめ取得)で事前に取得し、data-playlists.js に
 * 保存した値をそのまま使う。ページ閲覧時にAPIへアクセスすることは無い。
 */

/**
 * YouTube が「サムネイルなし」の再生リストに返す灰色のプレースホルダー画像。
 * HTTP 404 だが画像本体が付いて返るため、ブラウザは error を発火せずそのまま表示し、
 * VTuberアイコンへのフォールバックが働かない。サムネイル未取得と同じ扱いにする。
 */
const YOUTUBE_NO_THUMBNAIL_URL = /^https?:\/\/i\.ytimg\.com\/img\/no_thumbnail\.jpg(?:[?#].*)?$/;

/** 再生リストのサムネイルURL(未取得・YouTubeのプレースホルダーなら null)。API通信は行わない。 */
function getPlaylistThumbnailUrl(item) {
  const url = (item && item.thumbnailUrl) || null;
  if (url && YOUTUBE_NO_THUMBNAIL_URL.test(url)) return null;
  return url;
}

/**
 * 表示サイズに合う画像URLを選ぶ。保存されているURLが maxresdefault(1280x720)のとき、
 * 表示幅 × 画面の解像度が mqdefault(320x180)で足りるなら、通信量の少ない mqdefault を使う。
 * 保存URLが maxresdefault 以外(mqdefault など)ならそのまま返す。URLの推測で別形式へ変えることはしない。
 * 戻り値: { src: 最初に読む画像, fallback: 失敗時の低解像度画像 or null }
 */
// 画像の種類は URL のパス部分で判定する。末尾に ?v=… などのクエリ・#断片が付いていてもよい(付いていれば mqdefault 側にもそのまま引き継ぐ)
const MAXRES_THUMB_RE = /^(https:\/\/i\.ytimg\.com\/vi\/[A-Za-z0-9_-]{11}\/)maxresdefault\.jpg([?#].*)?$/;
function pickPlaylistThumbSources(url, displayWidth, dpr) {
  const m = MAXRES_THUMB_RE.exec(url || "");
  if (!m) return { src: url, fallback: null };
  const low = m[1] + "mqdefault.jpg" + (m[2] || "");
  const need = (displayWidth || 320) * (dpr || 1);
  return need <= 320 ? { src: low, fallback: null } : { src: url, fallback: low };
}

/**
 * YouTube は存在しない mqdefault / maxresdefault に HTTP 404 を返しつつ、120x90 の灰色画像を本体に付ける。
 * ブラウザはこれを error ではなく load として扱うため、読み込み後の実寸で判定する(実測: 404・120x90・image/jpeg)。
 * 正常な mqdefault は 320x180、maxresdefault は 1280x720 前後なので、幅120px以下だけを代替画像とみなす。
 * 対象は mqdefault / maxresdefault のURLだけ(default.jpg などは 120x90 が正常なので判定しない)。
 */
const PLACEHOLDER_CHECK_RE = /\/(maxresdefault|mqdefault(_live)?)\.jpg(?:[?#].*)?$/;
function isYoutubePlaceholderImage(url, naturalWidth, naturalHeight) {
  if (!PLACEHOLDER_CHECK_RE.test(url || "")) return false;
  return naturalWidth > 0 && naturalWidth <= 120 && naturalHeight <= 90;
}

/**
 * 再生リストの「人気度」を1つの値に集約する関数。現段階では手動設定の
 * popularity(データ側)を最優先し、未設定(0/undefined)の場合は動画数を
 * 代用スコアとして使う。将来的に更新日の新しさ・クリック数・閲覧数などを
 * 組み合わせたスコアリングへ変える場合も、呼び出し側(ランキング・
 * 「人気実況」セクション等)は item.popularity を直接参照せずこの関数を
 * 通すことで、変更箇所をここ1つに閉じ込められる。
 */
function calculatePopularity(item) {
  return (item && (item.popularity || item.videoCount)) || 0;
}

/**
 * ============================================================
 * 最近見た履歴・お気に入り(localStorageのみ、バックエンド無し)
 * ============================================================
 * プライベートブラウジングや設定でlocalStorageが使えない環境でも致命的な
 * エラーにならないよう、読み書きは必ず safeStorageGet/Set 経由で行う
 * (失敗時は「保存できない」だけにして機能自体は静かに無効化する)。
 */
const RECENTLY_VIEWED_KEY = "vgame_recently_viewed_v1";
const RECENTLY_VIEWED_LIMIT = 20;
const FAVORITES_KEY = "vgame_favorites_v1";

function safeStorageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

function safeStorageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch (e) {
    return false;
  }
}

function loadJsonRecord(key, shape) {
  const raw = safeStorageGet(key);
  let parsed = null;
  if (raw) {
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      parsed = null;
    }
  }
  const result = {};
  Object.keys(shape).forEach((k) => {
    result[k] = (parsed && Array.isArray(parsed[k])) ? parsed[k] : [];
  });
  return result;
}

/**
 * 最近見たゲーム/VTuber/再生リストを記録する。type: "game" | "streamer" | "playlist"。
 * entry: { key(重複判定用の一意な値), label(表示名), url(リンク先), sub(補足、省略可) }
 * 同じkeyが既にあれば先頭へ移動(重複を増やさない)。最大 RECENTLY_VIEWED_LIMIT 件。
 */
function recordRecentlyViewed(type, entry) {
  if (!entry || !entry.key) return;
  const data = loadJsonRecord(RECENTLY_VIEWED_KEY, { game: [], streamer: [], playlist: [] });
  if (!data[type]) return;
  const filtered = data[type].filter((x) => x.key !== entry.key);
  filtered.unshift({ key: entry.key, label: entry.label, url: entry.url, sub: entry.sub || "", viewedAt: Date.now() });
  data[type] = filtered.slice(0, RECENTLY_VIEWED_LIMIT);
  safeStorageSet(RECENTLY_VIEWED_KEY, JSON.stringify(data));
}

/** type別、または省略時は3種類を viewedAt 降順にまとめた配列を返す。 */
function getRecentlyViewed(type) {
  const data = loadJsonRecord(RECENTLY_VIEWED_KEY, { game: [], streamer: [], playlist: [] });
  if (type) return data[type] || [];
  return []
    .concat(data.game.map((x) => Object.assign({ type: "game" }, x)))
    .concat(data.streamer.map((x) => Object.assign({ type: "streamer" }, x)))
    .concat(data.playlist.map((x) => Object.assign({ type: "playlist" }, x)))
    .sort((a, b) => b.viewedAt - a.viewedAt);
}

/** クリック/タップで実際にリンクへ遷移するタイミングでのみ記録する(表示だけでは記録しない)。 */
function attachRecentlyViewedTracking(el, type, entry) {
  el.addEventListener("click", () => recordRecentlyViewed(type, entry));
}

/** 再生リスト(item)を「最近見た再生リスト」のentry形式に変換する共通ヘルパー。 */
function playlistRecentEntry(item) {
  return {
    key: item.id || item.playlistId || item.title,
    label: item.title,
    url: playlistUrl(item),
    sub: item.streamer + " ／ " + gameDisplayName(item.game),
  };
}

function loadFavorites() {
  return loadJsonRecord(FAVORITES_KEY, { game: [], streamer: [] });
}

function isFavorite(type, key) {
  const data = loadFavorites();
  return !!(data[type] && data[type].some((x) => x.key === key));
}

/** お気に入りの追加/削除を切り替える。戻り値: 切り替え後にお気に入りかどうか(true/false)。 */
function toggleFavorite(type, entry) {
  const data = loadFavorites();
  if (!data[type]) return false;
  const exists = data[type].some((x) => x.key === entry.key);
  if (exists) {
    data[type] = data[type].filter((x) => x.key !== entry.key);
  } else {
    data[type] = [{ key: entry.key, label: entry.label, url: entry.url }].concat(data[type]);
  }
  safeStorageSet(FAVORITES_KEY, JSON.stringify(data));
  return !exists;
}

/**
 * ゲーム/VTuber詳細ページの☆ボタンを初期化する。button要素に現在の状態を
 * 反映し、クリックでお気に入りを切り替える。
 */
function initFavoriteButton(button, type, entry) {
  if (!button) return;
  function render(active) {
    button.innerHTML = "";
    const star = document.createElement("span");
    star.className = "favorite-btn-star";
    star.textContent = active ? "★" : "☆";
    button.appendChild(star);
    button.appendChild(document.createTextNode(active ? " お気に入り済み" : " お気に入りに追加"));
    button.setAttribute("aria-pressed", String(active));
  }
  render(isFavorite(type, entry.key));
  button.addEventListener("click", () => {
    const active = toggleFavorite(type, entry);
    render(active);
  });
}

/**
 * 検索履歴(以前の「最近の検索語」)は廃止した。以前の版が端末に保存した履歴は、読み込んだときに削除する
 * (以後は保存しないので、削除されるのは最初の1回だけ。保存できない環境では何もしない)。
 */
const LEGACY_RECENT_SEARCHES_KEY = "vgame_recent_searches_v1";
try { window.localStorage.removeItem(LEGACY_RECENT_SEARCHES_KEY); } catch (e) { /* 保存できない環境では何もしない */ }

/** サムネイルもVTuberアイコンも無い/失敗した場合の、実況者名の頭文字プレースホルダー。 */
function createThumbnailPlaceholder(streamerName, placeholderClass) {
  const span = document.createElement("span");
  span.className = placeholderClass;
  span.textContent = (streamerName || "?").charAt(0);
  return span;
}

/**
 * 再生リスト1件分のサムネイルを安全に生成する。
 * 優先順位: ① item.thumbnailUrl(YouTube再生リストのサムネイル)
 *          ② VTuberアイコン(streamerByName から取得)
 *          ③ 実況者名の頭文字
 * どちらの画像も読み込みに失敗した場合は自動的に次の候補へ1段階だけ切り替える
 * (失敗イベントは { once: true } で1回しか登録しないため、無限に読み込みを
 * 再試行することはない)。innerHTMLへ外部データを直接流し込むことはせず、
 * DOM APIと textContent のみを使う。
 *
 * options:
 *   width / height   : <img> の width/height 属性(レイアウトシフト防止用の整数px)。
 *                       既定は一覧向けの 320×180。
 *   containerTag      : ラッパー要素のタグ名。既定 "span"。
 *   containerClass    : ラッパー要素のクラス名。
 *   imgClass          : <img> のクラス名(ラッパー側のCSSで表示サイズ・角丸・
 *                        object-fit 等を制御する場合は省略可)。
 *   placeholderClass  : プレースホルダーのクラス名。
 *   alt               : 代替テキスト。タイトル等が同じリンク内に文字として
 *                        存在する装飾目的の場合は既定の "" のままにする。
 */
function createPlaylistThumbnail(item, options) {
  options = options || {};
  const width = options.width || 320;
  const height = options.height || 180;
  const containerTag = options.containerTag || "span";
  const containerClass = options.containerClass || "";
  const imgClass = options.imgClass || "";
  const placeholderClass = options.placeholderClass || "";
  const alt = options.alt || "";

  const wrap = document.createElement(containerTag);
  if (containerClass) wrap.className = containerClass;

  const streamer = streamerByName[item.streamer];
  const iconUrl = (streamer && streamer.icon) || null;
  const thumbnailUrl = getPlaylistThumbnailUrl(item);

  function showPlaceholder() {
    wrap.innerHTML = "";
    wrap.appendChild(createThumbnailPlaceholder(item.streamer, placeholderClass));
  }

  function showIcon() {
    if (!iconUrl) {
      showPlaceholder();
      return;
    }
    wrap.innerHTML = "";
    const img = document.createElement("img");
    if (imgClass) img.className = imgClass;
    // 正方形のアイコンを 16:9 の枠に object-fit: cover で収めるため、枠の幅に合わせる
    setIconImageSource(img, iconUrl, width);
    img.width = width;
    img.height = height;
    img.alt = alt;
    img.loading = "lazy";
    img.decoding = "async";
    img.addEventListener("error", showPlaceholder, { once: true });
    wrap.appendChild(img);
  }

  if (thumbnailUrl) {
    const img = document.createElement("img");
    if (imgClass) img.className = imgClass;
    img.width = width;
    img.height = height;
    img.alt = alt;
    img.loading = "lazy";
    img.decoding = "async";
    // 画像を決めるのは1回だけ。表示幅は DOM に追加された後に測る(作成時点では 0)。
    // 測れない(非表示・未追加)ときは width 属性の値で判断し、その後の画面サイズ変更では取り直さない。
    let urls = null, stage = 0, finished = false;
    function fail() {
      if (finished) return;
      stage++;
      if (stage < urls.length) img.src = urls[stage];   // 次の候補は各1回だけ(同じURLは再試行しない)
      else { finished = true; showIcon(); }
    }
    function check() {
      if (finished) return;
      if (isYoutubePlaceholderImage(urls[stage], img.naturalWidth, img.naturalHeight)) fail();
      else finished = true;
    }
    img.addEventListener("error", fail);
    img.addEventListener("load", check);
    function start() {
      const measured = (img.clientWidth || (wrap.getBoundingClientRect && wrap.getBoundingClientRect().width) || 0);
      const dpr = (typeof window !== "undefined" && window.devicePixelRatio) || 1;
      const srcs = pickPlaylistThumbSources(thumbnailUrl, measured > 0 ? measured : width, dpr);
      urls = srcs.fallback ? [srcs.src, srcs.fallback] : [srcs.src];
      img.src = urls[0];
    }
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(start);
    else start();
    wrap.appendChild(img);
  } else if (iconUrl) {
    showIcon();
  } else {
    showPlaceholder();
  }

  return wrap;
}

/**
 * 再生リストの企画(data-core.js の PLAYLIST_EVENTS)。企画の再生リストでなければ null。
 * 再生リストの id だけで引く(再生リスト名などの文字列からは判定しない)。
 * 戻り値: { name: 企画名, game: 使用ゲーム(GAMES の name), year: 開催年 or null }
 */
let playlistEventIndex = null;
function playlistEventOf(item) {
  if (!item || typeof PLAYLIST_EVENTS === "undefined" || typeof GAME_EVENTS === "undefined") return null;
  if (!playlistEventIndex) {
    const names = new Map(GAME_EVENTS.map((e) => [e.id, e.name]));
    playlistEventIndex = new Map();
    PLAYLIST_EVENTS.forEach((e) => {
      if (names.has(e.event)) playlistEventIndex.set(e.playlist, { name: names.get(e.event), game: e.game, year: e.year || null });
    });
  }
  // 再生リストの game が後から変わって定義と食い違った場合は、誤った使用ゲームを出さないよう表示しない
  // (食い違いは validate-data.ps1 がエラーにする)
  const ev = playlistEventIndex.get(item.id);
  return ev && ev.game === item.game ? ev : null;
}

/** 「企画: ◯◯2025」のラベル(文字だけ。企画のページは無いのでリンクにはしない)。 */
function createPlaylistEventLabel(ev) {
  const span = document.createElement("span");
  span.className = "event-label";
  span.textContent = "企画: " + ev.name + (ev.year ? String(ev.year) : "");
  return span;
}

/**
 * 再生リストの簡易一覧(順位+サムネイル+タイトル+メタ情報)を container
 * (<ol>/<ul> の id)へ描画する。トップページの「最近追加された実況」、
 * ゲーム/VTuber詳細ページの「人気実況」「最近更新された実況」など、
 * 見た目が共通の箇所で使う(元々ページごとに似た描画処理が重複していたため
 * ここへ集約した)。
 * opts.showGame     : メタ行にゲーム名リンクを表示するか(既定 true。
 *                      ゲーム詳細ページ内で使う場合はゲーム名が自明なので false)。
 * opts.showStreamer : メタ行にVTuber名リンクを表示するか(既定 true。
 *                      VTuber詳細ページ内で使う場合は false)。
 * opts.dateLabel    : 日付の後に付ける文字列(既定 " 更新"。追加日を出す場合は " 追加" 等)。
 * opts.dateField    : 表示する日付フィールド。"updated"(既定、updatedDate優先・
 *                      無ければaddedDate)または "added"(常にaddedDateを表示。
 *                      「最近追加された実況」のように追加日そのものを見せたい場合)。
 * opts.showRank     : false で「#1」等の番号を出さない(既定 true。順位ではない並びの一覧用)。
 */
/**
 * ページ内ジャンプリンク(QUALITY-06D)。ゲーム詳細・VTuber詳細の上部にある <nav id="page-jump-nav"> へ、
 * 「いま実際に表示されているセクション」だけのリンクを作る(非表示・存在しないセクションにはリンクしない)。
 * リンクは通常のアンカー(href="#セクションID")なので、URLのクエリ・ページネーション・絞り込みの状態は変わらない。
 * 移動先が2つ未満ならメニュー自体を出さない。描画の最後(各セクションの表示・非表示が決まった後)に呼ぶ。
 * defs: [{ id: セクション要素のid, label: リンクの文字 }, ...](表示順)
 */
function initPageJumpNav(defs) {
  const nav = document.getElementById("page-jump-nav");
  const list = document.getElementById("page-jump-list");
  if (!nav || !list) return 0;
  list.innerHTML = "";
  defs.forEach((d) => {
    const target = document.getElementById(d.id);
    if (!target || target.hidden) return;
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = "#" + d.id;
    a.textContent = d.label;
    li.appendChild(a);
    list.appendChild(li);
  });
  const n = list.children.length;
  nav.hidden = n < 2;
  return n;
}

function renderPlaylistDiscoverList(containerId, items, emptyMessage, opts) {
  opts = opts || {};
  const showGame = opts.showGame !== false;
  const showStreamer = opts.showStreamer !== false;
  const dateLabel = opts.dateLabel || " 更新";
  const dateField = opts.dateField || "updated";
  // 動画数を出す一覧(「動画数の多い実況」)だけ true。登録データの videoCount をそのまま出し、不明なら何も書かない
  const showVideoCount = opts.showVideoCount === true;
  const list = document.getElementById(containerId);
  if (!list) return;
  list.innerHTML = "";

  if (!items.length) {
    const li = document.createElement("li");
    li.className = "empty-state";
    li.textContent = emptyMessage;
    list.appendChild(li);
    return;
  }

  items.forEach((item, i) => {
    const li = document.createElement("li");
    li.className = "discover-item";
    setTrackContext(li, item.game, item.streamer);

    if (opts.showRank !== false) {
      const rank = document.createElement("span");
      rank.className = "discover-rank";
      rank.textContent = "#" + (i + 1);
      li.appendChild(rank);
    }

    li.appendChild(createPlaylistThumbnail(item, {
      width: 120,
      height: 68,
      containerClass: "row-thumb",
      placeholderClass: "row-thumb-placeholder",
    }));

    const body = document.createElement("div");
    body.className = "discover-body";

    const a = document.createElement("a");
    a.className = "discover-title";
    a.href = playlistUrl(item);
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = item.title;
    attachRecentlyViewedTracking(a, "playlist", playlistRecentEntry(item));
    body.appendChild(a);

    const meta = document.createElement("div");
    meta.className = "discover-meta";
    // 企画の再生リストは「企画: ◯◯ ／ 使用ゲーム: ゲーム名」(ゲーム名を出さない一覧では文字だけ)
    const ev = playlistEventOf(item);
    if (ev) {
      meta.appendChild(createPlaylistEventLabel(ev));
      meta.appendChild(document.createTextNode(" ／ 使用ゲーム: " + (showGame ? "" : gameDisplayName(ev.game) + " ／ ")));
    }
    if (showGame) {
      const gameLink = document.createElement("a");
      gameLink.className = "game-link";
      gameLink.href = gameUrl(item.game);
      gameLink.textContent = gameDisplayName(item.game);
      meta.appendChild(gameLink);
      meta.appendChild(document.createTextNode(" ／ "));
    }
    if (showStreamer) {
      const streamerLink = document.createElement("a");
      streamerLink.className = "streamer-link";
      streamerLink.href = streamerUrl(item.streamer);
      streamerLink.textContent = item.streamer;
      meta.appendChild(streamerLink);
      meta.appendChild(document.createTextNode(" ／ "));
    }
    if (showVideoCount && Number.isInteger(item.videoCount) && item.videoCount >= 0) {
      const count = document.createElement("span");
      count.className = "discover-count";
      count.textContent = "YouTube上の動画数 " + formatNumberJa(item.videoCount) + "本";
      meta.appendChild(count);
      meta.appendChild(document.createTextNode(" ／ "));
    }
    const d = dateField === "added" ? item.addedDate : (item.updatedDate || item.addedDate);
    meta.appendChild(document.createTextNode(formatDate(d) + dateLabel));
    body.appendChild(meta);

    li.appendChild(body);
    list.appendChild(li);
  });
}

/**
 * ゲーム別・実況者別ページへのURLを組み立てる。
 * サイト内でゲーム別・実況者別ページへリンクする箇所は必ずこの2関数を経由させること。
 * 将来 /games/<slug>/ ・ /vtubers/<slug>/ のようなパス形式のURLに移行する場合、
 * この関数の実装だけを変更すれば全ページのリンクに反映される(呼び出し側の変更は不要)。
 * その場合は GAMES/STREAMERS にスラッグ用のフィールドを追加し、ホスティング側で
 * 該当パスへの静的ファイル出力(またはリライトルール)を用意すること。
 */
function gameUrl(gameName) {
  return "game.html?game=" + encodeURIComponent(gameName);
}
function streamerUrl(streamerName) {
  return "streamer.html?streamer=" + encodeURIComponent(streamerName);
}

function formatDate(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  if (isNaN(d.getTime())) return dateStr;
  return d.getFullYear() + "/" + (d.getMonth() + 1) + "/" + d.getDate();
}

/** 文章中で使う「2026年9月7日」形式の日付表記(一覧・カードの表記は formatDate のまま変更しない)。 */
function formatDateJa(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  if (isNaN(d.getTime())) return dateStr;
  return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日";
}

/** 数値を3桁区切りにする(例: 13114 → "13,114")。 */
function formatNumberJa(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * 再生リスト1件分の <tr> を作成する。
 * opts.rank          : 数値を渡すとランキング番号列を表示
 * opts.showNewBadge  : trueでタイトル横に「NEW」バッジを表示
 * opts.showCount     : false で「動画数」列を出さない(おすすめ実況など、YouTube由来の数値を並べない表示用)
 * opts.showDate      : false で「更新日」列を出さない(同上)
 */
function createRow(item, opts) {
  opts = opts || {};
  const genre = displayGenreOf(item);
  const tr = document.createElement("tr");
  tr.tabIndex = 0;
  tr.setAttribute("role", "button");
  tr.setAttribute("aria-label", item.title + " を開く");
  setTrackContext(tr, item.game, item.streamer);

  const cells = [];

  if (opts.rank) {
    const rankTd = document.createElement("td");
    rankTd.className = "rank-cell";
    rankTd.textContent = "#" + opts.rank;
    cells.push(rankTd);
  }

  const genreTd = document.createElement("td");
  genreTd.className = "col-genre";
  genreTd.setAttribute("data-label", "ジャンル");
  const badge = document.createElement("span");
  badge.className = "badge badge--" + genre.color;
  badge.textContent = genre.label;
  if (genre.hidden) badge.hidden = true;
  genreTd.appendChild(badge);
  cells.push(genreTd);

  const titleTd = document.createElement("td");
  titleTd.className = "title-cell";

  const titleRow = document.createElement("div");
  titleRow.className = "row-title-row";

  // 再生リストサムネイル(無ければVTuberアイコン、それも無ければ頭文字)。
  // PC表では表の列は増やさず、タイトルセル内に小さな16:9画像として表示する。
  // スマホのカード表示でもタイトル先頭の同サイズのサムネイルになる
  // (表示サイズ自体は style.css の .row-thumb 側で調整する)。
  // loading="lazy" によりブラウザが画面内に入るまで読み込みを遅らせるため、
  // 現在のページに描画した分だけが対象になる(全件を先読みすることはない)。
  titleRow.appendChild(createPlaylistThumbnail(item, {
    width: 120,
    height: 68,
    containerClass: "row-thumb",
    placeholderClass: "row-thumb-placeholder",
  }));

  const titleTextWrap = document.createElement("div");
  titleTextWrap.className = "row-title-text";
  const titleLink = document.createElement("span");
  titleLink.className = "title-link";
  titleLink.textContent = item.title;
  titleTextWrap.appendChild(titleLink);
  if (opts.showNewBadge) {
    const nb = document.createElement("span");
    nb.className = "new-badge";
    nb.textContent = "NEW";
    titleTextWrap.appendChild(nb);
  }
  if (item.note) {
    const note = document.createElement("div");
    note.className = "note-cell";
    note.textContent = item.note;
    titleTextWrap.appendChild(note);
  }
  // 企画の再生リストは「企画: ◯◯ 使用ゲーム: ゲーム名」を補足する(ゲーム列のリンクはそのまま)
  const ev = playlistEventOf(item);
  if (ev) {
    const evCell = document.createElement("div");
    evCell.className = "event-cell";
    evCell.appendChild(createPlaylistEventLabel(ev));
    evCell.appendChild(document.createTextNode(" 使用ゲーム: " + gameDisplayName(ev.game)));
    titleTextWrap.appendChild(evCell);
  }
  titleRow.appendChild(titleTextWrap);

  titleTd.appendChild(titleRow);
  cells.push(titleTd);

  const gameTd = document.createElement("td");
  gameTd.className = "col-game";
  gameTd.setAttribute("data-label", "ゲーム");
  const gameLink = document.createElement("a");
  gameLink.className = "game-link";
  gameLink.href = gameUrl(item.game);
  gameLink.textContent = gameDisplayName(item.game);
  gameTd.appendChild(gameLink);
  cells.push(gameTd);

  if (opts.showAgency) {
    const agency = agencyOf(item.streamer);
    const agencyTd = document.createElement("td");
    agencyTd.className = "col-agency";
    agencyTd.setAttribute("data-label", "事務所");
    const agencyLink = document.createElement("a");
    agencyLink.className = "agency-link";
    agencyLink.href = "streamers.html?agency=" + encodeURIComponent(agency);
    agencyLink.textContent = agency;
    agencyTd.appendChild(agencyLink);
    cells.push(agencyTd);
  }

  if (opts.showStreamer !== false) {
    const streamerTd = document.createElement("td");
    streamerTd.className = "col-streamer";
    streamerTd.setAttribute("data-label", "VTuber");
    const streamerLink = document.createElement("a");
    streamerLink.className = "streamer-link";
    streamerLink.href = streamerUrl(item.streamer);
    streamerLink.textContent = item.streamer;
    streamerTd.appendChild(streamerLink);
    cells.push(streamerTd);
  }

  if (opts.showCount !== false) {
    const countTd = document.createElement("td");
    countTd.className = "col-count";
    countTd.setAttribute("data-label", "YouTube動画数");
    countTd.textContent = item.videoCount ? item.videoCount + "本" : "-";
    cells.push(countTd);
  }

  if (opts.showDate !== false) {
    const dateTd = document.createElement("td");
    dateTd.className = "col-date";
    dateTd.setAttribute("data-label", "更新日");
    const updateDate = item.updatedDate || item.addedDate;
    dateTd.textContent = updateDate ? formatDate(updateDate) : "-";
    cells.push(dateTd);
  }

  cells.forEach((td) => tr.appendChild(td));

  const open = () => {
    recordRecentlyViewed("playlist", playlistRecentEntry(item));
    trackCardOpen(tr, item);
    window.open(playlistUrl(item), "_blank", "noopener");
  };
  tr.addEventListener("click", (e) => {
    if (e.target.closest("a")) return;
    open();
  });
  tr.addEventListener("keydown", (e) => {
    if (e.target.closest("a")) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open();
    }
  });

  return tr;
}

/**
 * items を <tbody> にテーブル行として描画する。
 * container が空になる場合は emptyMessage を表示する。
 * rowOpts は固定オブジェクト、または (item, index) => opts の関数を渡せる。
 */
function renderTable(tbody, items, emptyMessage, rowOpts) {
  if (!tbody) return;
  tbody.innerHTML = "";

  if (!items.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 8;
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = emptyMessage || "該当する再生リストが見つかりませんでした。";
    td.appendChild(empty);
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  // ページ内の行(最大100件、initPaginationのページサイズ上限)をまとめて
  // 1回だけtbodyに挿入する(1件ずつappendChildすると、その都度レイアウトの
  // 再計算対象になり得るため)。
  const fragment = document.createDocumentFragment();
  items.forEach((item, i) => {
    const opts = typeof rowOpts === "function" ? rowOpts(item, i) : rowOpts;
    fragment.appendChild(createRow(item, opts));
  });
  tbody.appendChild(fragment);
}

/**
 * 表示件数セレクト(#pagesize-select)・前へ/次へボタン(#page-prev/#page-next)・
 * ページ表示(#page-indicator)を使ったページネーションを初期化する。
 * これらの要素が無いページでは何もせず、渡された items をそのまま1ページとして描画する。
 *
 * renderPage(pageItems, start): そのページ分の items を描画するコールバック(start は全体での先頭の位置)。
 * defaultPageSize: 初期表示件数(省略時20)。
 * options(省略可。指定したページだけ動きが増え、従来のページはそのまま):
 *   pageNumbers: ページ番号ボタンを入れる要素(#page-numbers など)
 *   urlParam: ページ番号を URL に残すクエリ名(例 "page")。ページを移ると履歴に積む(戻る・進むで戻れる)。
 *             1ページ目では URL から外す。戻る・進むの復元は呼び出し側が popstate で showPage する
 *   scrollTarget: ページを移ったときに先頭へスクロールする要素
 *   topBar: 表の上にも置くページ送り(中の .page-prev / .page-next / .page-indicator を使う。1ページだけのときは隠す)
 *   elements: 既定の id(pagesize-select / page-prev / page-next / page-indicator / page-jump-form / page-jump-input)の
 *             代わりに使う要素 { pagesize, prev, next, indicator, jumpForm, jumpInput }。同じページに別の一覧(単発実況など)を
 *             置くときに、再生リスト側とは独立して操作できるようにする(省略した項目は既定の id)
 * 戻り値: setItems(items, opts) — 一覧の中身(検索条件やソート順が変わった時)を渡して
 *         1ページ目(opts.page を渡せばそのページ)から描画し直す関数。
 *         setItems.showPage(page) で、履歴に積まずにそのページを描画する(URL からの復元用)。
 *         setItems.pageOf(index) で、全体の index 番目が何ページ目かを返す。
 */
function initPagination(renderPage, defaultPageSize, options) {
  const opts = options || {};
  const own = opts.elements || {};
  const pagesizeSelect = own.pagesize || document.getElementById("pagesize-select");
  const pagePrev = own.prev || document.getElementById("page-prev");
  const pageNext = own.next || document.getElementById("page-next");
  const pageIndicator = own.indicator || document.getElementById("page-indicator");
  const pageJumpForm = own.jumpForm || document.getElementById("page-jump-form");
  const pageJumpInput = own.jumpInput || document.getElementById("page-jump-input");
  const topBar = opts.topBar || null;
  const topPrev = topBar && topBar.querySelector(".page-prev");
  const topNext = topBar && topBar.querySelector(".page-next");
  const topIndicator = topBar && topBar.querySelector(".page-indicator");

  if (pagesizeSelect) pagesizeSelect.value = String(defaultPageSize || 20);

  let items = [];
  let currentPage = 1;
  let totalPages = 1;

  function pageSize() {
    const raw = pagesizeSelect ? parseInt(pagesizeSelect.value, 10) : defaultPageSize || 20;
    return raw > 0 ? raw : (defaultPageSize || 20);
  }

  function render() {
    const size = pageSize();
    const range = pageRange(items.length, currentPage, size);
    totalPages = range.totalPages;
    currentPage = range.page;
    renderPage(items.slice(range.start, range.end), range.start);
    if (pageIndicator) pageIndicator.textContent = currentPage + " / " + totalPages + " ページ";
    if (pagePrev) pagePrev.disabled = currentPage <= 1;
    if (pageNext) pageNext.disabled = currentPage >= totalPages;
    if (pageJumpInput) {
      pageJumpInput.max = String(totalPages);
      pageJumpInput.placeholder = String(currentPage);
    }
    if (opts.pageNumbers) renderPageNumbers(opts.pageNumbers, currentPage, totalPages, (p) => goTo(p));
    if (topBar) {
      topBar.hidden = totalPages <= 1;
      if (topIndicator) topIndicator.textContent = currentPage + " / " + totalPages + " ページ";
      if (topPrev) topPrev.disabled = currentPage <= 1;
      if (topNext) topNext.disabled = currentPage >= totalPages;
    }
  }

  // 利用者の操作でページを移る(URL に残す・先頭へスクロールする設定があればそれも行う)
  function goTo(page) {
    currentPage = page;
    render();
    if (opts.urlParam) writePageToUrl(opts.urlParam, currentPage, true);
    if (opts.scrollTarget && opts.scrollTarget.scrollIntoView) opts.scrollTarget.scrollIntoView({ block: "start" });
  }

  if (pagesizeSelect) pagesizeSelect.addEventListener("change", () => { currentPage = 1; render(); });
  if (pagePrev) pagePrev.addEventListener("click", () => goTo(currentPage - 1));
  if (pageNext) pageNext.addEventListener("click", () => goTo(currentPage + 1));
  if (topPrev) topPrev.addEventListener("click", () => goTo(currentPage - 1));
  if (topNext) topNext.addEventListener("click", () => goTo(currentPage + 1));
  if (pageJumpForm) {
    pageJumpForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const page = parseInt(pageJumpInput.value, 10);
      if (!page) return;
      goTo(Math.min(Math.max(page, 1), totalPages));
      pageJumpInput.value = "";
    });
  }

  function setItems(newItems, setOpts) {
    items = newItems;
    currentPage = (setOpts && setOpts.page) || 1;
    render();
  }
  setItems.showPage = (page) => { currentPage = page || 1; render(); };
  setItems.pageOf = (index) => Math.floor(index / pageSize()) + 1;
  setItems.goTo = goTo;
  return setItems;
}

/**
 * 全 total 件を size 件ずつに分けたときの page ページ目の範囲(page は 1〜最終ページに収める)。
 * 戻り値: { page, totalPages, start, end }(items.slice(start, end) がそのページ)
 */
function pageRange(total, page, size) {
  const totalPages = Math.max(1, Math.ceil(total / size));
  const p = Math.min(Math.max(parseInt(page, 10) || 1, 1), totalPages);
  const start = (p - 1) * size;
  return { page: p, totalPages: totalPages, start: start, end: Math.min(start + size, total) };
}

/**
 * ページ番号ボタンに並べる番号。1ページ目・最終ページ・現在のページの前後 around ページを出し、
 * 間が空く所は "…" にする(1ページだけ空く所は、その番号をそのまま出す)。
 * 例: pageNumberItems(6, 12) → [1, "…", 4, 5, 6, 7, 8, "…", 12]
 */
function pageNumberItems(current, total, around) {
  const span = around == null ? 2 : around;
  const out = [];
  let last = 0;
  for (let p = 1; p <= total; p++) {
    if (p !== 1 && p !== total && Math.abs(p - current) > span) continue;
    if (last && p - last === 2) out.push(last + 1);
    else if (last && p - last > 2) out.push("…");
    out.push(p);
    last = p;
  }
  return out;
}

/** ページ番号ボタン(現在のページは aria-current、1ページしか無ければ空)を container に描画する */
function renderPageNumbers(container, current, total, onSelect) {
  container.innerHTML = "";
  if (total <= 1) return;
  pageNumberItems(current, total).forEach((p) => {
    if (p === "…") {
      const gap = document.createElement("span");
      gap.className = "page-gap";
      gap.textContent = "…";
      container.appendChild(gap);
      return;
    }
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "page-num";
    btn.textContent = String(p);
    btn.setAttribute("aria-label", p + "ページ目");
    if (p === current) btn.setAttribute("aria-current", "page");
    else btn.addEventListener("click", () => onSelect(p));
    container.appendChild(btn);
  });
}

/** URL のクエリ name からページ番号を読む(無い・不正なら 1) */
function readPageFromUrl(name) {
  const n = parseInt(getQueryParam(name) || "", 10);
  return n > 0 ? n : 1;
}

/** ページ番号を URL のクエリ name に書く(1ページ目なら外す)。push なら履歴に積み、そうでなければ置き換える */
function writePageToUrl(name, page, push) {
  const url = new URL(window.location.href);
  if (page > 1) url.searchParams.set(name, String(page));
  else url.searchParams.delete(name);
  if (url.href === window.location.href) return;
  if (push) history.pushState(null, "", url.href);
  else history.replaceState(null, "", url.href);
}

/**
 * ============================================================
 * 再生リスト一覧(playlists.html)・新着再生リスト(new.html)共通の検索・絞り込み
 * ============================================================
 * 更新頻度が高く件数の多い5ゲームは、この2ページの通常表示からだけ外す(登録データ・ゲーム別/VTuber別・
 * サイト内検索・ランキング・トップは対象外)。判定はゲームマスターの正式名との完全一致で、部分一致は使わない
 * (Minecraft Dungeons・League of Legends: Wild Rift などの別作品は外さない)。
 * ゲームの絞り込みでそのゲームを選んだとき、または検索語がそのゲームの名前・別名と一致したときは表示する。
 * extraKeywords: ゲームマスターに別名として無い表記で、検索したときに表示へ戻す語
 */
const LIST_HIDDEN_GAMES = [
  { name: "Minecraft", extraKeywords: [] },
  { name: "Grand Theft Auto V", extraKeywords: [] },
  { name: "Apex Legends", extraKeywords: [] },
  { name: "VALORANT", extraKeywords: ["ヴァロラント"] },
  { name: "League of Legends", extraKeywords: ["LoL"] },
];
const _listHiddenGameByName = new Map(LIST_HIDDEN_GAMES.map((g) => [g.name, g]));

function isListHiddenGame(gameName) {
  return _listHiddenGameByName.has(gameName);
}

/** そのゲームを検索で表示に戻す語(正式名・日本語名・読み・別名・extraKeywords。正規化済み) */
function listHiddenGameKeywords(gameName) {
  const entry = _listHiddenGameByName.get(gameName);
  if (!entry) return [];
  const game = gameCatalogOf(gameName) || {};
  return [gameName, game.nameJa, game.kana, ...(game.aliases || []), ...entry.extraKeywords]
    .filter(Boolean).map(normalizeSearchText);
}

/** 絞り込み条件で明示的に指定された(=表示に戻す)対象ゲームの名前の集合 */
function revealedListHiddenGames(filters) {
  const out = new Set();
  if (filters.game && isListHiddenGame(filters.game)) out.add(filters.game);
  const q = normalizeSearchText(filters.q);
  if (q) {
    const padded = " " + q + " ";
    LIST_HIDDEN_GAMES.forEach((g) => {
      // 検索語全体、または空白で区切った語の並びとして名前・別名が含まれるときだけ(「a」などの部分一致では戻さない)
      if (listHiddenGameKeywords(g.name).some((k) => padded.includes(" " + k + " "))) out.add(g.name);
    });
  }
  return out;
}

/** 検索・絞り込みが1つでも指定されているか(新着ページで全件データを読み込むかの判定) */
function hasPlaylistListFilters(filters) {
  return !!(normalizeSearchText(filters.q) || filters.game || filters.streamer || filters.genre || filters.agency);
}

/**
 * items(並び順はそのまま)に絞り込み条件を当て、対象5ゲームを外す(DOMに触れない純粋関数)。
 * 戻り値: { items: 表示するもの, hiddenCount: 条件には一致したが対象5ゲームのため外した件数 }
 * 外す処理は件数計算・ページ送りより前に行う(呼び出し側は items をそのままページ送りに渡す)。
 */
function filterPlaylistsForList(items, filters) {
  const q = normalizeSearchText(filters.q);
  const revealed = revealedListHiddenGames(filters);
  const shown = [];
  let hiddenCount = 0;
  items.forEach((item) => {
    if (filters.game && item.game !== filters.game) return;
    if (filters.streamer && item.streamer !== filters.streamer) return;
    if (filters.genre && genreIdOf(item) !== filters.genre) return;
    if (filters.agency && agencyOf(item.streamer) !== filters.agency) return;
    if (q) {
      const haystack = normalizeSearchText([
        item.title,
        item.streamer,
        item.note,
        gameSearchText(item.game),
        ...listHiddenGameKeywords(item.game),
      ].filter(Boolean).join(" "));
      if (!matchesAllTokens(haystack, searchTokens(q))) return;
    }
    if (isListHiddenGame(item.game) && !revealed.has(item.game)) {
      hiddenCount++;
      return;
    }
    shown.push(item);
  });
  return { items: shown, hiddenCount: hiddenCount };
}

/** 件数表示に添える「大型5ゲーム n 件は非表示」(外したものが無ければ空文字) */
function listHiddenNote(hiddenCount) {
  return hiddenCount > 0 ? "・大型5ゲーム " + hiddenCount + " 件は非表示" : "";
}

/**
 * 検索欄(#search-input)・ジャンル/ゲーム/事務所/実況者の絞り込み(#genre-select ほか)を初期化する。
 * 選択肢は data-core.js と data-counts.js(件数索引)から作るので、data-playlists.js を読み込まない
 * ページ(新着)でも全件と同じ選択肢になる。URL の q / genre / game / agency / streamer を初期値にする。
 * スマートフォン幅(720px以下)では絞り込み欄(#list-filters の <details>)を折りたためる(PC幅では常に開く)。
 * onChange(): 検索語(入力が落ち着いてから)・絞り込みが変わったときに呼ぶ。
 * options(省略可。単発実況ページ singles.js が使う):
 *   gameCounts / streamerCounts: 選択肢に出すゲーム・実況者の件数索引(省略時は再生リストの件数索引)
 *   extraSelects: [{ el, param }] 追加の絞り込みセレクト。getFilters() に param 名で値が入る
 * 戻り値: { getFilters(), readFromUrl() } — getFilters は現在の条件 { q, genre, game, agency, streamer }、
 *   readFromUrl は URL の条件を入力欄に反映し直す(戻る・進む用)
 */
function initPlaylistListControls(onChange, options) {
  const extraSelects = (options && options.extraSelects) || [];
  const searchInput = document.getElementById("search-input");
  const genreSelect = document.getElementById("genre-select");
  const gameSelect = document.getElementById("game-select");
  const agencySelect = document.getElementById("agency-select");
  const streamerSelect = document.getElementById("streamer-select");
  const details = document.getElementById("list-filters");
  const activeCount = document.getElementById("filter-active-count");

  function fillSelect(selectEl, entries, allLabel) {
    selectEl.innerHTML = "";
    [["", allLabel]].concat(entries).forEach(([value, label]) => {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = label;
      selectEl.appendChild(opt);
    });
  }

  const gameCounts = (options && options.gameCounts) ||
    (typeof PLAYLIST_COUNTS_BY_GAME === "undefined" ? {} : PLAYLIST_COUNTS_BY_GAME);
  const streamerCounts = (options && options.streamerCounts) ||
    (typeof PLAYLIST_COUNTS_BY_STREAMER === "undefined" ? {} : PLAYLIST_COUNTS_BY_STREAMER);
  const agencies = [];
  STREAMERS.forEach((s) => {
    const agency = agencyOf(s.name);
    if (agencies.indexOf(agency) === -1) agencies.push(agency);
  });

  function fillStreamers() {
    const current = streamerSelect.value;
    const agency = agencySelect.value;
    const names = uniqueSorted(Object.keys(streamerCounts).filter((n) => !agency || agencyOf(n) === agency));
    fillSelect(streamerSelect, names.map((n) => [n, n]), "すべて");
    if (names.indexOf(current) !== -1) streamerSelect.value = current;
  }

  fillSelect(genreSelect, GENRES.filter((g) => !g.pending).map((g) => [g.id, g.label]), "すべてのジャンル");
  fillSelect(gameSelect, uniqueSorted(Object.keys(gameCounts)).map((n) => [n, gameDisplayName(n)]), "すべてのゲーム");
  fillSelect(agencySelect, agencies.map((a) => [a, a]), "すべての事務所");

  // URL の値を入力欄へ(URL に無い条件は「すべて」)
  function setFromUrl() {
    searchInput.value = getQueryParam("q") || "";
    [[genreSelect, "genre"], [gameSelect, "game"], [agencySelect, "agency"]]
      .concat(extraSelects.map((x) => [x.el, x.param]))
      .forEach(([el, name]) => { el.value = getQueryParam(name) || ""; });
    fillStreamers();
    streamerSelect.value = getQueryParam("streamer") || "";
  }
  setFromUrl();

  function getFilters() {
    const filters = {
      q: searchInput.value,
      genre: genreSelect.value,
      game: gameSelect.value,
      agency: agencySelect.value,
      streamer: streamerSelect.value,
    };
    extraSelects.forEach((x) => { filters[x.param] = x.el.value; });
    return filters;
  }

  // 指定中の絞り込み(検索語を除く)の数
  function selectedCount() {
    const f = getFilters();
    return [f.genre, f.game, f.agency, f.streamer].concat(extraSelects.map((x) => f[x.param])).filter(Boolean).length;
  }

  // 折りたたみの見出しに、指定中の絞り込みの数を出す(閉じていても条件が分かるように)
  function updateActiveCount() {
    if (!activeCount) return;
    const n = selectedCount();
    activeCount.textContent = n ? "(" + n + "件指定中)" : "";
  }

  function changed() {
    updateActiveCount();
    onChange();
  }

  // 検索欄はキー入力のたびに再描画しないよう、入力が落ち着いてから絞り込む。セレクトは change だけを見る
  searchInput.addEventListener("input", debounce(changed, 150));
  agencySelect.addEventListener("change", () => { fillStreamers(); changed(); });
  [genreSelect, gameSelect, streamerSelect].concat(extraSelects.map((x) => x.el))
    .forEach((el) => el.addEventListener("change", changed));
  genreSelect.addEventListener("change", () => { if (genreSelect.value) trackEvent("genre_select", { genre: genreSelect.value }); });

  if (details && window.matchMedia) {
    const mobile = window.matchMedia("(max-width: 720px)");
    details.open = !mobile.matches || selectedCount() > 0;
    // PC幅では見出しを隠して常に開く(スマホ幅で閉じたまま幅を広げても、絞り込み欄が消えたままにならないように)
    const keepOpenOnWide = () => { if (!mobile.matches) details.open = true; };
    if (mobile.addEventListener) mobile.addEventListener("change", keepOpenOnWide);
    else if (mobile.addListener) mobile.addListener(keepOpenOnWide);
  }
  updateActiveCount();

  return { getFilters: getFilters, readFromUrl: () => { setFromUrl(); updateActiveCount(); } };
}

/**
 * items を sortKey(genre/title/game/agency/streamer/videoCount/updatedDate)で
 * 並び替える。sortKey が null、または dir が 0(偽値)の場合は並び替えを行わず
 * items をそのまま返す(未ソート = 元の順序)。dir は 1 なら昇順、-1 なら降順。
 */
function sortByColumn(items, sortKey, dir) {
  if (!sortKey || !dir) return items;
  function value(item) {
    if (sortKey === "genre") return displayGenreOf(item).label;
    if (sortKey === "videoCount") return item.videoCount || 0;
    if (sortKey === "updatedDate") return item.updatedDate || item.addedDate || "";
    if (sortKey === "agency") return agencyOf(item.streamer);
    return item[sortKey] || "";
  }
  return items.slice().sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
    return String(va).localeCompare(String(vb), "ja") * dir;
  });
}

/**
 * テーブル見出し(data-sort 属性付きの <th class="sortable">、複数可)を
 * クリックで 未ソート → 昇順(▲) → 降順(▼) → 未ソート と切り替えられるようにする。
 * 別の見出しをクリックすると、その列の昇順から始まる(切り替え中の見出しの矢印は消える)。
 * クリックのたびに render(sortKey, dir) を呼び出す。見出しが無いページでは
 * render(defaultKey, defaultDir) を1回呼ぶだけのno-opトリガーを返す。
 * defaultKey/defaultDir: 初期表示時のソート列と方向(省略時は未ソート)。
 * 戻り値: 現在の並び替え状態で render を呼び出すトリガー関数(初回描画にも使う)。
 */
function initColumnSort(render, defaultKey, defaultDir) {
  let sortKey = defaultKey || null;
  let dir = defaultDir || 0;
  const sortableHeaders = document.querySelectorAll(".wiki-table th.sortable[data-sort]");
  if (!sortableHeaders.length) return () => render(sortKey, dir);

  function updateIndicators() {
    sortableHeaders.forEach((th) => {
      const arrow = th.querySelector(".sort-arrow");
      if (!arrow) return;
      arrow.textContent = th.dataset.sort === sortKey ? (dir === 1 ? "▲" : dir === -1 ? "▼" : "") : "";
    });
  }
  updateIndicators();

  sortableHeaders.forEach((th) => {
    th.addEventListener("click", () => {
      const key = th.dataset.sort;
      if (sortKey === key) {
        dir = dir === 1 ? -1 : dir === -1 ? 0 : 1;
        if (dir === 0) sortKey = null;
      } else {
        sortKey = key;
        dir = 1;
      }
      updateIndicators();
      render(sortKey, dir);
    });
  });

  const trigger = () => render(sortKey, dir);
  // 列見出しの並び替えを解除する(別の並び替え手段に切り替えるとき用。render は呼ばない)
  trigger.reset = () => { sortKey = null; dir = 0; updateIndicators(); };
  return trigger;
}

/**
 * サイドバー「再生リストの多いゲーム」の上位5ゲームを data-counts.js の
 * PLAYLIST_COUNTS_BY_GAME(件数索引)から描画する。全ページで軽量に動くよう、
 * 数MBある data-playlists.js には依存しない(未読み込みのページでは何も表示しない)。
 */
function initSidebarPopular() {
  const list = document.getElementById("sidebar-popular-games");
  if (!list) return;

  const counts = typeof PLAYLIST_COUNTS_BY_GAME === "undefined" ? {} : PLAYLIST_COUNTS_BY_GAME;
  const topNames = Object.keys(counts)
    .sort((a, b) => counts[b] - counts[a])
    .slice(0, 5);

  list.innerHTML = "";
  if (!topNames.length) {
    const li = document.createElement("li");
    li.className = "sidebar-popular-empty";
    li.textContent = "データがまだありません。";
    list.appendChild(li);
    return;
  }

  topNames.forEach((name, i) => {
    const li = document.createElement("li");

    const rank = document.createElement("span");
    rank.className = "rank";
    rank.textContent = "#" + (i + 1);
    li.appendChild(rank);

    const a = document.createElement("a");
    a.href = gameUrl(name);
    a.textContent = gameDisplayName(name);
    a.title = gameDisplayName(name);
    li.appendChild(a);

    list.appendChild(li);
  });
}

/**
 * サイドバー「ランダムで実況を探す」ボタン。data-counts.js の件数索引から
 * 実際に再生リストのあるゲーム/実況者をランダムに1件選び、その詳細ページへ移動する。
 */
function initSidebarRandom() {
  const btn = document.getElementById("sidebar-random-btn");
  if (!btn) return;

  btn.addEventListener("click", () => {
    const gameCounts = typeof PLAYLIST_COUNTS_BY_GAME === "undefined" ? {} : PLAYLIST_COUNTS_BY_GAME;
    const streamerCounts = typeof PLAYLIST_COUNTS_BY_STREAMER === "undefined" ? {} : PLAYLIST_COUNTS_BY_STREAMER;
    const gameKeys = Object.keys(gameCounts);
    const streamerKeys = Object.keys(streamerCounts);
    if (!gameKeys.length && !streamerKeys.length) return;

    const pickGame = streamerKeys.length ? (gameKeys.length ? Math.random() < 0.5 : false) : true;
    if (pickGame) {
      window.location.href = gameUrl(gameKeys[Math.floor(Math.random() * gameKeys.length)]);
    } else {
      window.location.href = streamerUrl(streamerKeys[Math.floor(Math.random() * streamerKeys.length)]);
    }
  });
}

/**
 * スマートフォン表示(幅720px以下)のヘッダー: 検索ボタンとメニューボタン(QUALITY-21C-2)。全ページ共通。
 * PC(720px超)ではCSS側でボタン・検索欄を非表示にし、サイドバーは常時表示のまま。
 * - 検索欄・メニュー(サイドバー)はどちらもヘッダーの直下に重ねて出す(本文は動かさない)。開いているのは常に1つだけ
 * - 閉じる操作: 同じボタンの再タップ・外側のタップ・Esc・項目の選択・外側へのフォーカス移動・PC幅への変更
 * - 検索欄は .menu-search として作り、入力候補(initSearchSuggest)と送信(wikiSearchSubmit)は既存のものを使う。
 *   そのため initSearchSuggest より先に呼ぶこと。計測(GA4)は追加しない
 */
function initMobileMenu() {
  const toggle = document.getElementById("mobile-menu-toggle");
  const sidebar = document.getElementById("wiki-sidebar");
  if (!toggle || !sidebar) return;
  const banner = document.querySelector(".wiki-banner");
  const inner = toggle.parentNode;

  const searchBtn = document.createElement("button");
  searchBtn.type = "button";
  searchBtn.id = "header-search-toggle";
  searchBtn.className = "header-search-toggle";
  searchBtn.setAttribute("aria-controls", "header-search-panel");

  const panel = document.createElement("div");
  panel.id = "header-search-panel";
  panel.className = "header-search-panel";
  panel.innerHTML = '<form class="menu-search" role="search" onsubmit="return wikiSearchSubmit(this)">'
    + '<input type="search" name="q" enterkeyhint="search" placeholder="ゲーム名・VTuber名" aria-label="ゲーム名・VTuber を検索">'
    + '<button type="submit">検索</button></form>';

  // 開いている間だけ本文の上に敷く幕。外側のタップはこれが受けるので、下にあるリンクを誤って押すことがない
  const backdrop = document.createElement("div");
  backdrop.className = "header-backdrop";
  backdrop.setAttribute("aria-hidden", "true");

  if (!banner || !inner) return;
  inner.insertBefore(searchBtn, toggle);
  banner.appendChild(panel);
  document.body.appendChild(backdrop);
  const searchInput = panel.querySelector("input");

  let opened = null; // null / "menu" / "search"

  function fitHeight() {
    // メニューの高さの上限 = 画面の高さ - ヘッダーの下端(超える分はメニューの中でスクロール)
    sidebar.style.setProperty("--menu-top", Math.max(0, Math.round(banner.getBoundingClientRect().bottom)) + "px");
  }

  function setOpened(next) {
    if (opened === "search" && next !== "search") searchInput.blur(); // 入力候補も閉じる
    opened = next;
    const menuOpen = next === "menu";
    const searchOpen = next === "search";
    sidebar.classList.toggle("is-open", menuOpen);
    panel.classList.toggle("is-open", searchOpen);
    backdrop.classList.toggle("is-open", menuOpen || searchOpen);
    toggle.setAttribute("aria-expanded", String(menuOpen));
    searchBtn.setAttribute("aria-expanded", String(searchOpen));
    toggle.innerHTML = menuOpen
      ? '<span aria-hidden="true">✕</span> 閉じる'
      : '<span aria-hidden="true">☰</span> メニュー';
    searchBtn.innerHTML = searchOpen
      ? '<span aria-hidden="true">✕</span> 閉じる'
      : '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg> 検索';
    if (menuOpen) { fitHeight(); sidebar.scrollTop = 0; }
    // タップの処理の中で直接フォーカスする(遅らせると iPhone でキーボードが出ない)
    if (searchOpen) searchInput.focus({ preventScroll: true });
  }

  setOpened(null);
  toggle.addEventListener("click", () => setOpened(opened === "menu" ? null : "menu"));
  searchBtn.addEventListener("click", () => setOpened(opened === "search" ? null : "search"));
  backdrop.addEventListener("click", () => setOpened(null));
  // ヘッダーの余白のタップも「外側」として閉じる(ロゴ・ボタン・検索欄は除く)
  // capture で受ける: ボタンの処理が中のアイコンを差し替えた後だと、押された要素がボタンの中だと判定できない
  banner.addEventListener("click", (e) => {
    if (opened && !e.target.closest("a, button, .header-search-panel")) setOpened(null);
  }, true);
  // 項目を選んだら閉じる(同じページ内への移動でもメニューを残さない)
  sidebar.addEventListener("click", (e) => {
    if (opened === "menu" && e.target.closest("a, button")) setOpened(null);
  });
  // Esc。入力候補が出ているときは候補だけを閉じ(既存の動作)、次の Esc で検索欄を閉じる。
  // 候補側の処理より先に「候補が出ていたか」を確かめるため capture で受ける。日本語変換中の Esc は無視する
  document.addEventListener("keydown", (e) => {
    if (!opened || e.key !== "Escape" || e.isComposing) return;
    if (opened === "search" && document.querySelector(".search-suggest-list:not([hidden])")) return;
    const back = opened === "menu" ? toggle : searchBtn;
    setOpened(null);
    back.focus();
  }, true);
  // Tab で外へ出たら閉じる(重なったメニューの下にフォーカスが隠れないように)
  document.addEventListener("focusin", (e) => {
    if (opened && !banner.contains(e.target) && !sidebar.contains(e.target)) setOpened(null);
  });
  window.addEventListener("resize", () => { if (opened === "menu") fitHeight(); });
  if (typeof window.matchMedia === "function") {
    const narrow = window.matchMedia("(max-width: 720px)");
    if (typeof narrow.addEventListener === "function") narrow.addEventListener("change", () => { if (opened && !narrow.matches) setOpened(null); });
  }
}

/**
 * スマートフォン表示(幅720px以下)の「ページ上部へ戻る」ボタン(QUALITY-21B-2)。全ページ共通。
 * 600px を超えてスクロールしたときだけ右下に表示し、押すとページ最上部へ移動する(スムーズスクロール。
 * prefers-reduced-motion のときは即時)。PC 幅では作らない・出さない(CSS も 720px 以下だけ表示)。
 * フッターやページ下部に固定表示される広告(アンカー広告)と重ならないよう、それらが見えている間は
 * ボタンをその分だけ持ち上げる(--btt-lift)。計測(GA4)は送らない。
 */
const BACK_TO_TOP_SHOW_AFTER = 600;
function initBackToTop() {
  if (typeof window.matchMedia !== "function") return;
  const narrow = window.matchMedia("(max-width: 720px)");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  let btn = null;
  let queued = false;

  function create() {
    btn = document.createElement("button");
    btn.type = "button";
    btn.id = "back-to-top";
    btn.className = "back-to-top";
    btn.setAttribute("aria-label", "ページ上部へ戻る");
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M12 19V6M5.5 12.5 12 6l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    btn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: reduce.matches ? "auto" : "smooth" });
      // キーボード・読み上げの位置もページ上部へ(ボタンは最上部で消えるため)
      const first = document.querySelector(".wiki-banner a");
      if (first && typeof first.focus === "function") first.focus({ preventScroll: true });
    });
    document.body.appendChild(btn);
  }

  function update() {
    queued = false;
    if (!narrow.matches) {
      if (btn) btn.classList.remove("is-visible");
      return;
    }
    if (!btn) create();
    const y = window.pageYOffset || document.documentElement.scrollTop || 0;
    btn.classList.toggle("is-visible", y > BACK_TO_TOP_SHOW_AFTER);
    // フッター・固定広告が画面の下に見えている高さの分だけ持ち上げる
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    let lift = 0;
    const footer = document.querySelector(".wiki-footer");
    if (footer) {
      const top = footer.getBoundingClientRect().top;
      if (top < vh) lift = Math.max(lift, vh - top);
    }
    const anchorAd = document.querySelector('ins[data-anchor-status="displayed"], ins[data-anchor-shown="true"]');
    if (anchorAd) {
      const r = anchorAd.getBoundingClientRect();
      if (r.height > 0 && r.top < vh) lift = Math.max(lift, vh - r.top);
    }
    btn.style.setProperty("--btt-lift", Math.round(lift) + "px");
  }

  function schedule() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(update);
  }
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  if (typeof narrow.addEventListener === "function") narrow.addEventListener("change", schedule);
  update();
}

/**
 * サイドバー検索フォームの送信ハンドラ。
 * playlists.html にキーワード付きで遷移する。
 */
function wikiSearchSubmit(form) {
  const q = form.q.value.trim();
  window.location.href = "search.html" + (q ? "?q=" + encodeURIComponent(q) : "");
  return false;
}

/**
 * ============================================================
 * 検索サジェスト(入力候補)
 * ============================================================
 * サイドバー検索・トップページのメイン検索・サイト内検索ページの入力欄に、
 * 入力中の文字列に応じてゲーム/VTuber/再生リストの候補をリアルタイム表示する。
 * 候補をクリックすると該当ページ(ゲーム別/実況者別ページ、または再生リストは
 * YouTube)へ直接移動する。既存の「Enterで送信 → search.htmlへ遷移」という
 * 横断検索の動作(wikiSearchSubmit / search.js の submit ハンドラ)はそのまま維持し、
 * 候補を選ばず送信した場合は従来通り動作する。
 */
const SEARCH_SUGGEST_TYPE_LABELS = { game: "ゲーム", streamer: "VTuber", playlist: "再生リスト" };

let _searchSuggestPlaylistIndexCache = null;
/** PLAYLISTS の title を正規化した索引を(初回利用時に)作って使い回す。件数が多いため。 */
function searchSuggestPlaylistIndex() {
  if (!_searchSuggestPlaylistIndexCache) {
    _searchSuggestPlaylistIndexCache = getAllPlaylists().map((p) => ({
      p: p,
      normTitle: normalizeSearchText(p.title),
      normGame: gameSearchText(p.game),
      normStreamer: normalizeSearchText(p.streamer + " " + ((streamerByName[p.streamer] || {}).group || "")),
    }));
  }
  return _searchSuggestPlaylistIndexCache;
}

/**
 * rawQuery に一致するゲーム/VTuber/再生リストの候補を、種類ごとの偏りを抑えつつ
 * スコア順(完全一致 > 前方一致 > 部分一致)に最大 limit 件返す。
 */
function buildSearchSuggestions(rawQuery, limit) {
  const raw = String(rawQuery == null ? "" : rawQuery).trim();
  if (!raw) return [];
  const q = normalizeSearchText(raw);
  if (!q) return [];
  const tokens = searchTokens(q);

  const results = [];

  GAMES.forEach((g) => {
    const score = scoreGameForSearch(g, q, tokens);
    if (!score) return;
    results.push({ type: "game", label: gameDisplayName(g.name), sub: g.series || "", score: score, key: g.name });
  });

  STREAMERS.forEach((s) => {
    const sx = streamerSearchIndex(s);
    const nameNorm = sx.nameNorm;
    let score = 0;
    if (nameNorm === q) score = 100;
    else if (nameNorm.startsWith(q)) score = 90;
    else if (sx.hay.includes(q)) score = 70;
    else if (tokens.length > 1 && matchesAllTokens(sx.hayGroup, tokens)) score = 50;
    if (!score) return;
    results.push({ type: "streamer", label: s.name, sub: s.group || "", score: score, key: s.name });
  });

  // 再生リストは、同じタイトル(正規化後)を1件にまとめる。候補だけの処理で、検索結果ページには影響しない。
  const seenTitles = new Set();
  const playlistHits = [];
  searchSuggestPlaylistIndex().forEach((entry) => {
    let score = 0;
    if (entry.normTitle === q) score = 100;
    else if (entry.normTitle.startsWith(q)) score = 90;
    else if (entry.normTitle.includes(q)) score = 60;
    else if (tokens.length > 1 && matchesAllTokens(entry.normTitle + " " + entry.normGame + " " + entry.normStreamer, tokens)) score = 50;
    if (score) playlistHits.push({ entry: entry, score: score });
  });
  playlistHits.sort((x, y) => y.score - x.score || (y.entry.p.videoCount || 0) - (x.entry.p.videoCount || 0));
  playlistHits.forEach(({ entry, score }) => {
    if (seenTitles.has(entry.normTitle)) return;
    seenTitles.add(entry.normTitle);
    results.push({
      type: "playlist",
      label: entry.p.title,
      sub: entry.p.streamer + " ／ " + gameDisplayName(entry.p.game),
      score: score,
      playlist: entry.p,
    });
  });

  // 関連度順。同点ならゲーム > VTuber > 再生リスト(sortは安定なので同種内は元の順)
  const typeRank = { game: 0, streamer: 1, playlist: 2 };
  results.sort((a, b) => b.score - a.score || typeRank[a.type] - typeRank[b.type]);

  const perTypeCap = { game: 5, streamer: 5, playlist: 5 };
  const counts = { game: 0, streamer: 0, playlist: 0 };
  const picked = [];
  for (let i = 0; i < results.length && picked.length < limit; i++) {
    const r = results[i];
    if (counts[r.type] >= perTypeCap[r.type]) continue;
    counts[r.type] += 1;
    picked.push(r);
  }
  return picked;
}

function searchSuggestGoTo(item) {
  trackSuggestSelect(item);
  if (item.type === "game") {
    window.location.href = gameUrl(item.key);
  } else if (item.type === "streamer") {
    window.location.href = streamerUrl(item.key);
  } else if (item.type === "playlist") {
    window.open(playlistUrl(item.playlist), "_blank", "noopener");
  }
}

/**
 * input(検索ボックス)1つ分のサジェスト機能を組み立てる。
 * ドロップダウンは document.body 直下に position:fixed で配置し、サイドバーの
 * overflow(スクロール領域)に切り取られないようにする。
 */
function attachSearchSuggest(input) {
  const list = document.createElement("ul");
  list.className = "search-suggest-list";
  list.setAttribute("role", "listbox");
  list.hidden = true;
  document.body.appendChild(list);

  let currentItems = [];
  let activeIndex = -1;
  let debounceTimer = null;

  // 入力欄の直下に置く。見えている範囲は visualViewport(iPhone Safari でキーボードが出ると、ページを動かさずに
  // 表示範囲だけがずれる)で求める。入力欄が見えている範囲の外に出たら false(古い位置に残さず閉じる)。
  // キーボード表示中などで下の余白が狭いときは、はみ出さない高さに抑える(CSS の上限 340px はそのまま)
  // 候補は position:absolute でページ座標(画面上の位置 + スクロール量)に置く。fixed だとキーボード表示中の
  // Safari で基準がずれて入力欄に重なることがあるため、入力欄と同じページの座標系で一緒に動かす
  function positionList() {
    const rect = input.getBoundingClientRect();
    const vv = window.visualViewport;
    const viewTop = vv ? vv.offsetTop : 0;
    const viewBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
    if (rect.bottom < viewTop || rect.top > viewBottom) return false;
    const top = rect.bottom + 4;
    list.style.left = (rect.left + (window.scrollX || 0)) + "px";
    list.style.top = (top + (window.scrollY || 0)) + "px";
    list.style.width = rect.width + "px";
    const room = Math.floor(viewBottom - top - 8);
    list.style.maxHeight = room < 340 ? Math.max(room, 120) + "px" : "";
    return true;
  }

  // 候補を表示している間だけ、スクロール・画面サイズ・visualViewport の変化で位置を計算し直す
  // (表示していない間はリスナーを外す。同じ関数・同じ設定で外すので、重複登録や外し漏れがない)
  let tracking = false;
  let repositionFrame = 0;
  function scheduleReposition() {
    if (repositionFrame) return;
    repositionFrame = requestAnimationFrame(() => {
      repositionFrame = 0;
      if (!list.hidden && !positionList()) closeList();
    });
  }
  function startTracking() {
    if (tracking) return;
    tracking = true;
    window.addEventListener("scroll", scheduleReposition, { passive: true, capture: true });
    window.addEventListener("resize", scheduleReposition);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", scheduleReposition);
      window.visualViewport.addEventListener("scroll", scheduleReposition);
    }
  }
  function stopTracking() {
    if (!tracking) return;
    tracking = false;
    window.removeEventListener("scroll", scheduleReposition, { capture: true });
    window.removeEventListener("resize", scheduleReposition);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener("resize", scheduleReposition);
      window.visualViewport.removeEventListener("scroll", scheduleReposition);
    }
    if (repositionFrame) { cancelAnimationFrame(repositionFrame); repositionFrame = 0; }
  }

  function closeList() {
    list.hidden = true;
    list.innerHTML = "";
    currentItems = [];
    activeIndex = -1;
    stopTracking();
  }

  function updateActive() {
    Array.from(list.children).forEach((li, i) => {
      li.classList.toggle("active", i === activeIndex);
    });
  }

  function showList(items) {
    currentItems = items;
    activeIndex = -1;
    list.innerHTML = "";

    if (!items.length) {
      closeList();
      return;
    }

    items.forEach((item) => {
      const li = document.createElement("li");
      li.className = "search-suggest-item";
      li.setAttribute("role", "option");

      const badge = document.createElement("span");
      badge.className = "search-suggest-badge search-suggest-badge--" + item.type;
      badge.textContent = SEARCH_SUGGEST_TYPE_LABELS[item.type];
      li.appendChild(badge);

      const textWrap = document.createElement("span");
      textWrap.className = "search-suggest-text";

      const main = document.createElement("span");
      main.className = "search-suggest-main";
      main.textContent = item.label;
      textWrap.appendChild(main);

      if (item.sub) {
        const sub = document.createElement("span");
        sub.className = "search-suggest-sub";
        sub.textContent = item.sub;
        textWrap.appendChild(sub);
      }
      li.appendChild(textWrap);

      li.addEventListener("mousedown", (e) => {
        e.preventDefault();
        searchSuggestGoTo(item);
        closeList();
      });

      list.appendChild(li);
    });

    if (!positionList()) {
      closeList();
      return;
    }
    list.hidden = false;
    startTracking();
  }

  // 再生リストを遅延読み込みするページ(トップページなど)では、検索欄にフォーカスした時点(検索の意思がある時点)で
  // data-playlists.js を読み込む。ページを開いただけでは読み込まない。データ節約設定・2G/3G では、フォーカスだけでは
  // 読み込まず、実際に文字を入力してから読み込む。読み込みまでの間もゲーム/VTuberの候補は表示し、
  // 読み込みが済んだら(まだ入力中であれば)再生リストを含めた候補に出し直す。
  function ensurePlaylistsForSuggest(fromFocus) {
    if (typeof PLAYLISTS !== "undefined" || !isLazyPlaylistsPage()) return;
    if (fromFocus && isSavingData()) return;
    loadPlaylistsData().then(() => {
      if (document.activeElement === input && input.value.trim()) {
        showList(buildSearchSuggestions(input.value, 8));
      }
    }).catch(() => { /* 読み込めない場合はゲーム/VTuberの候補のみ(従来の他ページと同じ) */ });
  }

  input.addEventListener("input", () => {
    ensurePlaylistsForSuggest();
    clearTimeout(debounceTimer);
    const value = input.value;
    debounceTimer = setTimeout(() => {
      if (value.trim()) {
        showList(buildSearchSuggestions(value, 8));
      } else {
        closeList();
      }
    }, 120);
  });

  // 空の検索欄では候補を出さない(入力し始めてから出す)
  input.addEventListener("focus", () => {
    ensurePlaylistsForSuggest(true);
    if (input.value.trim()) showList(buildSearchSuggestions(input.value, 8));
  });

  input.addEventListener("keydown", (e) => {
    if (list.hidden || !currentItems.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      activeIndex = Math.min(activeIndex + 1, currentItems.length - 1);
      updateActive();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      activeIndex = Math.max(activeIndex - 1, 0);
      updateActive();
    } else if (e.key === "Enter") {
      if (activeIndex >= 0) {
        e.preventDefault();
        const item = currentItems[activeIndex];
        searchSuggestGoTo(item);
        closeList();
      }
    } else if (e.key === "Escape") {
      closeList();
    }
  });

  input.addEventListener("blur", () => {
    setTimeout(closeList, 100);
  });
}

/**
 * サイドバー検索・トップページのメイン検索・サイト内検索ページの入力欄に
 * 検索サジェストを組み込む。対象が無いページでは何もしない。
 */
function initSearchSuggest() {
  if (typeof GAMES === "undefined" || typeof STREAMERS === "undefined") return;
  const inputs = document.querySelectorAll(
    '.menu-search input[type="search"], .hero-search input[type="search"], #search-form #q'
  );
  inputs.forEach(attachSearchSuggest);
  if (inputs.length) _suggestInputsAttached = true;
}

document.addEventListener("DOMContentLoaded", () => {
  initSidebarPopular();
  initSidebarRandom();
  initMobileMenu();
  initBackToTop();
  initSearchSuggest();
});

/**
 * ============================================================
 * GA4 カスタムイベント計測
 * ============================================================
 * gtag は各HTMLの <head> で定義される(測定IDはそこだけに書く)。GA4 の読み込みに失敗しても gtag() は
 * dataLayer へ積むだけなので、サイトの動作には影響しない。ここでは次を守る。
 *   - 開発環境(localhost・127.x・file://)からは送信しない / gtag が無ければ何もしない / 例外は握りつぶす
 *   - 送るのは既存の正式名称・既存ID(playlistId・動画ID)だけ。URL・自由入力の検索語・推測した値は送らない
 *   - 1回の操作で1回だけ送る(クリックは document の委譲リスナー1つ。同じ操作のキーは trackOnce で抑止)
 */
const TRACK_DEV_HOST_RE = /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1\]|::1)$/;
const TRACK_VALUE_MAX = 100;
const _trackedKeys = new Set();

function isAnalyticsDisabled() {
  try {
    const loc = window.location;
    if (window.__vgAnalyticsOptOut === true) return true; // 管理者の計測除外(計測除外の設定ページで保存した値)
    return loc.protocol === "file:" || TRACK_DEV_HOST_RE.test(loc.hostname) || /\.local$/.test(loc.hostname);
  } catch (e) {
    return true;
  }
}

/** GA4 へイベントを送る。送れたら true。空の値は付けず、文字列は100文字までに切る。 */
function trackEvent(name, params) {
  try {
    if (isAnalyticsDisabled() || typeof window.gtag !== "function") return false;
    const clean = {};
    Object.keys(params || {}).forEach((k) => {
      let v = params[k];
      if (v === undefined || v === null || v === "") return;
      if (typeof v === "string") v = v.slice(0, TRACK_VALUE_MAX);
      clean[k] = v;
    });
    clean.transport_type = "beacon"; // 外部リンクへ遷移しても送信が途切れにくい(遷移は遅らせない)
    window.gtag("event", name, clean);
    return true;
  } catch (e) {
    return false;
  }
}

/** 同じキーのイベントは、このページを開いている間に1回だけ送る(再描画・再計算での二重送信を防ぐ)。 */
function trackOnce(key, name, params) {
  if (_trackedKeys.has(key)) return false;
  _trackedKeys.add(key);
  return trackEvent(name, params);
}

function trackPageName() {
  try {
    const file = window.location.pathname.split("/").pop() || "index.html";
    return file.replace(/\.html$/, "") || "index";
  } catch (e) {
    return "";
  }
}

function setTrackContext(el, game, streamer, format) {
  if (!el || !el.setAttribute) return;
  if (game) el.setAttribute("data-track-game", game);
  if (streamer) el.setAttribute("data-track-streamer", streamer);
  // 単発実況・連続実況の区別は、登録データの format(single / multi / mixed-playlist)をそのまま使う(動画の本数では判断しない)
  if (format) el.setAttribute("data-track-format", format);
}

/** 集約カードの format。登録データの区分を引き継ぐ(カードが指す最新の動画を含む実況の format。雑多PL内は mixed-playlist)。 */
function standaloneGroupTrackFormat(group) {
  if (group.mixedPlaylistUrl) return "mixed-playlist";
  const s = (group.sections || []).find((x) => x.videos.indexOf(group.latestVideo) !== -1) || (group.sections || [])[0];
  return s && s.entry ? s.entry.format : "";
}

/** 一覧の中で何番目か(1始まり)。カード・行・リストの項目のどれかを単位にする。 */
function trackPosition(el) {
  try {
    const item = el.closest && el.closest("li, article, tr");
    if (!item || !item.parentNode) return undefined;
    return Array.prototype.indexOf.call(item.parentNode.children, item) + 1 || undefined;
  } catch (e) {
    return undefined;
  }
}

function trackSelect(params) {
  return trackEvent("select_content", Object.assign({ source_page: trackPageName() }, params));
}

/** 再生リストカード・行全体のクリック/Enter(リンク以外の場所)で開くときの計測。リンクのクリックは委譲側が受け持つ。 */
function trackCardOpen(el, item) {
  trackSelect({
    content_type: "playlist",
    item_id: item.playlistId,
    game_name: item.game,
    vtuber_name: item.streamer,
    link_position: trackPosition(el),
  });
}

/** 検索語として送ってよい値(登録済みのゲーム名・VTuber名・別名と完全一致したものだけ)。無ければ null。 */
let _safeTermMap = null;
function safeSearchTermOf(q) {
  try {
    if (!_safeTermMap) {
      _safeTermMap = new Map();
      const add = (label, official) => { const n = normalizeSearchText(label); if (n && !_safeTermMap.has(n)) _safeTermMap.set(n, official); };
      GAMES.forEach((g) => { add(g.name, g.name); add(g.nameJa, g.name); (g.aliases || []).forEach((a) => add(a, g.name)); });
      STREAMERS.forEach((s) => { add(s.name, s.name); (s.aliases || []).forEach((a) => add(a, s.name)); });
    }
    return _safeTermMap.get(normalizeSearchText(q)) || null;
  } catch (e) {
    return null;
  }
}

/** サイト内検索。結果が確定した時点で呼ぶ。検索語は登録名と一致したときだけ送り、それ以外は件数だけ送る。 */
function trackSearch(raw, resultCount, sourcePage) {
  const q = normalizeSearchText(raw || "");
  if (!q) return false;
  const term = safeSearchTermOf(q);
  return trackOnce("search|" + sourcePage + "|" + q, "search", {
    search_term: term || undefined,
    result_count: resultCount,
    source_page: sourcePage,
  });
}
const trackSearchSettled = debounce(trackSearch, 1200); // 入力途中では送らない(打ち終えてから)

function trackLinkInfo(a) {
  const rawHref = a.getAttribute("href") || "";
  if (rawHref.charAt(0) === "#") return null; // ページ内リンク(目次・先頭へ戻る等)は対象外
  let u;
  try { u = new URL(rawHref, window.location.href); } catch (e) { return null; }
  const ctx = a.closest ? a.closest("[data-track-game], [data-track-streamer]") : null;
  const ctxGame = ctx && ctx.getAttribute("data-track-game");
  const ctxStreamer = ctx && ctx.getAttribute("data-track-streamer");
  const page = trackPageName();
  const pageGame = page === "game" ? getQueryParam("game") : null;
  const pageStreamer = page === "streamer" ? getQueryParam("streamer") : null;
  const position = trackPosition(a);

  if (u.hostname === "hb.afl.rakuten.co.jp" || (a.closest && a.closest(".affiliate-card, #game-affiliate-section"))) {
    return { event: "affiliate_click", params: { game_name: pageGame || ctxGame, affiliate_provider: "rakuten", link_position: position } };
  }
  const isYoutube = /(^|\.)youtube\.com$/.test(u.hostname) || u.hostname === "youtu.be";
  if (isYoutube) {
    const list = u.pathname === "/playlist" ? u.searchParams.get("list") : null;
    const video = u.hostname === "youtu.be" ? u.pathname.slice(1) : u.searchParams.get("v");
    const fmtEl = a.closest ? a.closest("[data-track-format]") : null;
    const fmt = fmtEl && fmtEl.getAttribute("data-track-format");
    let type, id;
    if (fmt) {
      type = fmt === "multi" ? "series" : "standalone"; // 登録データの区分を優先(multi=専用再生リストなしの連続実況、single/mixed-playlist=単発)
      id = list || video;
    } else if (list) {
      type = "playlist"; id = list;
    } else {
      return null; // 区分が分からない動画リンクは推測で分類しない
    }
    if (!id) return null;
    return { event: "select_content", params: { content_type: type, item_id: id, game_name: ctxGame || pageGame, vtuber_name: ctxStreamer || pageStreamer, link_position: position } };
  }
  if (u.origin !== window.location.origin) return null;
  const file = u.pathname.split("/").pop();
  if (file === "game.html") {
    const name = u.searchParams.get("game");
    if (!name) return null;
    const related = a.closest && a.closest("#game-related-section");
    return { event: "select_content", params: { content_type: related ? "related_game" : "game", item_id: name, game_name: name, link_position: position } };
  }
  if (file === "streamer.html") {
    const name = u.searchParams.get("streamer");
    return name ? { event: "select_content", params: { content_type: "vtuber", item_id: name, vtuber_name: name, link_position: position } } : null;
  }
  if (file === "genre.html") {
    const genre = u.searchParams.get("genre");
    return genre ? { event: "genre_select", params: { genre: genre } } : null;
  }
  return null;
}

function onTrackedClick(e) {
  try {
    if (e.type === "auxclick" && e.button !== 1) return;
    const a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    const info = trackLinkInfo(a);
    if (!info) return;
    if (info.event === "select_content") trackSelect(info.params); else trackEvent(info.event, info.params);
  } catch (err) { /* 計測の失敗でサイトの操作は止めない */ }
}

// リスナーは1つだけ(common.js が2回読み込まれても重複させない)。後から作られるリンクもここで拾う
if (typeof document !== "undefined" && document.addEventListener && !window.__vgTrackClickInstalled) {
  window.__vgTrackClickInstalled = true;
  document.addEventListener("click", onTrackedClick);
  document.addEventListener("auxclick", onTrackedClick);
}

function trackSuggestSelect(item) {
  if (!item) return;
  if (item.type === "game") trackEvent("select_content", { content_type: "game", item_id: item.key, game_name: item.key, source_page: "suggest" });
  else if (item.type === "streamer") trackEvent("select_content", { content_type: "vtuber", item_id: item.key, vtuber_name: item.key, source_page: "suggest" });
  else if (item.type === "playlist" && item.playlist) trackEvent("select_content", { content_type: "playlist", item_id: item.playlist.playlistId, game_name: item.playlist.game, vtuber_name: item.playlist.streamer, source_page: "suggest" });
}

/**
 * 情報の出所の注記(DISCOVER-187F-R)。全ページのフッターに1行だけ表示する。
 * YouTube から取得した情報と、ぶいゲー独自の情報を区別して示す(詳細は about.html)。
 */
const SOURCE_NOTE_TEXT = "動画タイトル・サムネイル・動画数・更新日などは YouTube から取得した情報です。ゲーム名・ジャンル・シリーズ・登録件数・おすすめなどはぶいゲー独自の情報で、YouTube・Google 公式の情報ではありません。";
function addSourceNote() {
  const footer = document.querySelector(".wiki-footer");
  if (!footer || footer.querySelector(".footer-source-note")) return;
  const p = document.createElement("p");
  p.className = "footer-source-note";
  p.textContent = SOURCE_NOTE_TEXT;
  const nav = footer.querySelector(".footer-nav");
  if (nav) footer.insertBefore(p, nav); else footer.appendChild(p);
}
if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addSourceNote);
  else addSourceNote();
}
