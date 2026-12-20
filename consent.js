/**
 * 利用規約・プライバシーポリシーへの同意(QUALITY-23B)。common.js より前に読み込む。
 *
 * - 同意するまで、次の2つを止める(転送はしない)。
 *   1. YouTube から取得した情報の表示: HTML で class="api-content" を付けた欄と、サムネイル・アイコン画像(style.css の html.consent-pending)。
 *      新しく YouTube 由来の欄を作るときは、この class を付ける。
 *   2. 操作: 検索・絞り込み・並べ替え・お気に入り・ランダム・YouTube への移動など。
 *   サイト独自の情報(ゲーム名・ジャンル・件数・紹介文・VTuber名)、サイト内のリンク、規約・お問い合わせは同意前でも見られる。
 * - クローラーかどうかの判定はしない(だれに対しても同じ動作)。
 * - 保存するのは「同意した規約の版」と「同意した日」だけ。外部には送らない。
 * - アクセス解析・広告の同意ではない。計測除外(vg_analytics_optout)・GA4・AdSense には触れない。
 * - 規約を実質的に変えたら CONSENT_VERSION を上げる(全員に再度同意を求める)。誤字の修正などでは上げない。
 *   terms.html・privacy.html の data-policy-version も同じ値にする(tests/test-consent.js で確認)。
 *   ページに表示する日付(data-policy-date)は文面を変えた日で、版とは別。文面の日付だけが新しくなることがある。
 * - 同意を取り消したら、「最近見た」の閲覧履歴(common.js)もすぐに消す。お気に入り・計測除外などは消さない。
 */
(function () {
  "use strict";
  var CONSENT_VERSION = "2026-12-19";
  var KEY = "vg_consent_v1";             // localStorage: {"version","agreedAt"}
  var LATER_KEY = "vg_consent_later_v1"; // sessionStorage: 「今は同意しない」を選んだ版(タブを閉じるまで)
  var HISTORY_KEY = "vgame_recently_viewed_v1"; // common.js の RECENTLY_VIEWED_KEY と同じ(旧形式も同じキー)
  if (window.vgConsent) return;

  // 同意の前に読めるようにするページ。パネルを自動では出さない(操作しようとしたときだけ出す)
  var INFO_PAGES = ["terms", "privacy", "about", "operator", "contact", "404"];
  var page = (window.location.pathname.split("/").pop() || "index").replace(/\.html$/, "") || "index";
  var isInfoPage = INFO_PAGES.indexOf(page) !== -1 || !!document.querySelector(".as-actions"); // 後者は運営者向けの計測除外の設定ページ
  var root = document.documentElement;
  var memory = null; // 保存できない環境では、このページを開いている間だけ有効
  var panel = null, messageEl = null, returnFocus = null;

  function readRecord() {
    var raw = null;
    try { raw = window.localStorage.getItem(KEY); } catch (e) { return memory; }
    if (!raw) return memory;
    try { return JSON.parse(raw); } catch (e) { return memory; }
  }
  function isAgreed() {
    var r = readRecord();
    return !!r && r.version === CONSENT_VERSION;
  }
  function isLater() {
    try { return window.sessionStorage.getItem(LATER_KEY) === CONSENT_VERSION; } catch (e) { return false; }
  }

  function setPanelHeight() {
    if (panel && !panel.hidden) root.style.setProperty("--consent-h", panel.offsetHeight + "px");
  }

  /** mode: "full"(説明とボタン) / "mini"(1行だけ) / "none" */
  function show(mode, message) {
    if (!panel) build();
    panel.hidden = mode === "none";
    panel.classList.toggle("is-mini", mode === "mini");
    root.classList.toggle("consent-open", mode !== "none");
    messageEl.textContent = message || "";
    messageEl.hidden = !message;
    setPanelHeight();
  }

  function refresh() {
    var ok = isAgreed();
    root.classList.toggle("consent-pending", !ok);
    if (ok) {
      unlockInputs();
      show("none");
    } else if (isInfoPage) {
      show("none");
    } else {
      show(isLater() ? "mini" : "full", !isLater() && readRecord() ? "規約を改定しました。内容をご確認のうえ、もう一度同意をお願いします。" : "");
    }
    updateStatus();
  }

  function today() { // 端末の日付(YYYY-MM-DD)
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function agree() {
    var record = { version: CONSENT_VERSION, agreedAt: today() };
    // 保存できたら memory は使わない(残すと、別のページで取り消した後も、戻る操作で開いたこのページだけ同意済みのままになる)
    try { window.localStorage.setItem(KEY, JSON.stringify(record)); memory = null; } catch (e) { memory = record; }
    try { window.sessionStorage.removeItem(LATER_KEY); } catch (e) { /* 同上 */ }
    var el = returnFocus;
    returnFocus = null;
    refresh();
    if (el && el.isConnected && el.focus) el.focus({ preventScroll: true });
  }
  function later() {
    try { window.sessionStorage.setItem(LATER_KEY, CONSENT_VERSION); } catch (e) { /* 次のページでもう一度表示される */ }
    returnFocus = null;
    show(isInfoPage ? "none" : "mini");
  }
  function withdraw() {
    memory = null;
    try { window.localStorage.removeItem(KEY); } catch (e) { /* 保存されていない */ }
    try { window.localStorage.removeItem(HISTORY_KEY); } catch (e) { /* 同上。開いているほかのページの表示は home.js が消す */ }
    refresh();
  }

  function button(label, className, onClick) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = className;
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }
  function link(href, label) {
    var a = document.createElement("a");
    a.href = href;
    a.textContent = label;
    return a;
  }
  function build() {
    panel = document.createElement("section");
    panel.id = "consent-panel";
    panel.className = "consent-panel";
    panel.setAttribute("aria-label", "利用規約とプライバシーポリシーへの同意");
    panel.hidden = true;

    messageEl = document.createElement("p");
    messageEl.className = "consent-message";
    messageEl.setAttribute("role", "alert");

    var text = document.createElement("p");
    text.className = "consent-text";
    text.append("ぶいゲーは YouTube API Services を利用しています。", link("terms.html", "利用規約"), "と", link("privacy.html", "プライバシーポリシー"),
      "に同意すると、再生リスト・動画の表示、検索、お気に入り、YouTube への移動などを使えます。");

    var actions = document.createElement("div");
    actions.className = "consent-actions";
    actions.append(button("同意して利用する", "consent-agree", agree), button("今は同意しない", "consent-later", later));

    var mini = document.createElement("div");
    mini.className = "consent-mini";
    var miniText = document.createElement("span");
    miniText.textContent = "規約に未同意のため、一部の情報と機能を停止しています。";
    mini.append(miniText, button("同意の内容を見る", "consent-reopen", function () { show("full"); focusAgree(); }));

    panel.append(messageEl, text, actions, mini);
    document.body.insertBefore(panel, document.body.firstChild); // 表示は画面下。読み上げと Tab では先頭に来る
    window.addEventListener("resize", setPanelHeight);
  }
  function focusAgree() {
    var b = panel.querySelector(".consent-agree");
    if (b) b.focus({ preventScroll: true });
  }

  /** プライバシーポリシーの「同意の状態」欄 */
  function updateStatus() {
    var status = document.getElementById("consent-status");
    if (!status) return;
    var r = readRecord(), ok = isAgreed();
    status.textContent = ok ? "このブラウザでは、" + (r.agreedAt || "") + " に同意済みです(規約の版: " + r.version + ")。" : "このブラウザでは、現在の規約にまだ同意していません。";
    document.getElementById("consent-status-agree").hidden = ok;
    document.getElementById("consent-status-withdraw").hidden = !ok;
  }

  // ---------- 同意前の操作を止める ----------
  // 同意に関係なく使えるもの: このパネル・ヘッダーのメニュー開閉・出典のロゴ・計測除外の設定
  var FREE = "#consent-panel, #consent-status-box, .consent-gate, .wiki-banner button, .yt-source, .as-actions, [data-consent-free]";
  var CONTROL = "button, input, select, textarea";
  var CARD = "[role=\"button\"], [role=\"option\"]"; // 再生リストのカード・表の行、検索候補
  var lockedInputs = [];

  function isYouTubeLink(a) {
    try {
      var u = new URL(a.href, window.location.href);
      return (/(^|\.)youtube\.com$/.test(u.hostname) && u.pathname !== "/t/terms") || u.hostname === "youtu.be";
    } catch (e) { return false; }
  }
  /** ページ内の目次のうち、移動先が同意前で隠れている欄のもの */
  function isHiddenSectionLink(a) {
    var href = a.getAttribute("href") || "";
    var to = href.length > 1 && href.charAt(0) === "#" ? document.getElementById(href.slice(1)) : null;
    return !!to && !!to.closest(".api-content");
  }
  /** 同意が必要な操作の対象なら、その要素を返す */
  function gatedTarget(target) {
    if (!target || !target.closest || target.closest(FREE)) return null;
    var a = target.closest("a[href]");
    if (a) return isYouTubeLink(a) || isHiddenSectionLink(a) ? a : null;
    return target.closest(CONTROL) || target.closest(CARD);
  }
  // 選択欄は、ブラウザの一覧が先に開くのを防ぐため CSS で押せなくしている。押された位置で判断する
  function selectAt(e) {
    if (!e.clientX && !e.clientY) return null;
    var list = document.querySelectorAll("select");
    for (var i = 0; i < list.length; i++) {
      var r = list[i].getBoundingClientRect();
      if (r.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return list[i];
    }
    return null;
  }
  function block(e, el) {
    e.preventDefault();
    e.stopImmediatePropagation();
    returnFocus = el || null;
    show("full", el && isHiddenSectionLink(el) ? "この内容を見るには、同意が必要です。" : "この機能を使うには、同意が必要です。");
    focusAgree();
  }
  function onClick(e) {
    if (isAgreed()) return;
    if (e.type === "auxclick" && e.button !== 1) return;
    var free = e.target && e.target.closest && e.target.closest(FREE);
    var el = gatedTarget(e.target) || (free ? null : selectAt(e));
    if (el) block(e, el);
  }
  function onKeydown(e) {
    if (isAgreed()) return;
    var t = e.target;
    if (!t || !t.closest || t.closest(FREE) || t.closest("a[href]")) return; // リンクは click で判断する
    var opens = e.key === "Enter" || e.key === " ";
    var isSelect = t.tagName === "SELECT" && !/^(Tab|Shift|Escape|Control|Alt|Meta)$/.test(e.key);
    var isText = t.matches("input, textarea") && (opens || e.key.length === 1) && !e.ctrlKey && !e.metaKey;
    if (isSelect || isText || (opens && t.closest(CARD))) block(e, t);
  }
  function onSubmit(e) {
    if (!isAgreed() && !(e.target.closest && e.target.closest(FREE))) block(e, document.activeElement);
  }
  // 日本語入力や貼り付けは keydown だけでは止められないため、同意するまで入力欄を読み取り専用にする
  function onFocusin(e) {
    var t = e.target;
    if (isAgreed() || !t || !t.matches || !t.matches("input, textarea") || t.readOnly || t.closest(FREE)) return;
    t.readOnly = true;
    lockedInputs.push(t);
  }
  function unlockInputs() {
    lockedInputs.splice(0).forEach(function (t) { t.readOnly = false; });
  }

  window.addEventListener("click", onClick, true);
  window.addEventListener("auxclick", onClick, true);
  window.addEventListener("keydown", onKeydown, true);
  window.addEventListener("submit", onSubmit, true);
  window.addEventListener("focusin", onFocusin, true);
  // 別のタブでの同意・取り消しを反映する
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY && e.key !== null) return;
    if (!e.newValue) memory = null;
    refresh();
  });
  window.addEventListener("pageshow", function (e) { if (e.persisted) refresh(); });

  // 隠した欄の最初の位置に、理由と同意への入口を置く
  function addGate() {
    var first = document.querySelector("main .section-box.api-content, main .yt-source.api-content, main .search-result-section.api-content");
    if (!first && typeof PICKS !== "undefined" && PICKS && PICKS.playlists && PICKS.playlists.length) first = document.getElementById("picks-view");
    if (!first) return;
    var gate = document.createElement("div");
    gate.className = "consent-gate";
    var p = document.createElement("p");
    p.textContent = page === "search" ? "再生リスト・動画の検索結果は、利用規約とプライバシーポリシーに同意すると表示されます。"
      : "再生リスト・動画など、YouTube から取得した情報は、利用規約とプライバシーポリシーに同意すると表示されます。";
    gate.append(p, button("同意の内容を見る", "consent-reopen", function () { show("full"); focusAgree(); }));
    first.parentNode.insertBefore(gate, first);
  }
  addGate();
  var statusBox = document.getElementById("consent-status-box");
  if (statusBox) {
    document.getElementById("consent-status-agree").addEventListener("click", agree);
    document.getElementById("consent-status-withdraw").addEventListener("click", withdraw);
    statusBox.hidden = false;
  }

  window.vgConsent = { VERSION: CONSENT_VERSION, isAgreed: isAgreed };
  refresh();
})();
