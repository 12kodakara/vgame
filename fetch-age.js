/**
 * YouTube API 由来データの「取得日時」と期限の判定(DISCOVER-187F-T)。ブラウザ(<script>)と Node(require)の両方で使える。
 *
 * 期限の考え方(すべて UTC・基準は「最終取得成功日時」だけ。試行・失敗・単なる実行では延びない):
 *   21日以上 … 更新対象(refresh)/ 25日以上 … 警告・優先更新(warn)/ 28日以上 … 公開表示から除外(hide)/
 *   29日以上 … 保存データから削除(purge)。30日(maxDays)を超えて保存・表示しない安全余裕は 1〜2日。
 * 取得日時が無い・不正な項目は「不明(unknown / invalid)」。現在日時で補完しない。
 * 日付だけの値(YYYY-MM-DD)は、その日の 00:00 UTC として扱う(実際の取得時刻より古い=安全側)。
 */
(function () {
  'use strict';
  const DAY = 86400000;
  const POLICY = Object.freeze({ refreshDays: 21, warnDays: 25, hideDays: 28, purgeDays: 29, maxDays: 30 });
  // 項目ごとの取得日時の種類: o=概要の取得(動画数) / d=明細の取得(最近更新日・サムネイル)
  const VOLATILE_FIELDS = Object.freeze({ o: Object.freeze(['videoCount']), d: Object.freeze(['updatedDate', 'thumbnailUrl']), t: Object.freeze(['title']) });
  // 単発・専用再生リストなし実況の動画ごとの項目(s=動画の取得: videos.list)。タイトルは期限切れで運営者の表記(ゲーム名)に置き換える
  const STANDALONE_FIELDS = Object.freeze(['title', 'publishedDate']);
  // 取得日時が不明な項目を表示してよい期限の上限(コードで固定。設定では延ばせない)。猶予は1周期(21日)を超えない。
  const UNKNOWN_HARD_LIMIT = '2027-01-31';
  const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;

  /** 'YYYY-MM-DD' または 'YYYY-MM-DDTHH:MM:SSZ'(UTC)をミリ秒に。不正なら null。 */
  function parseUtc(s) {
    if (typeof s !== 'string') return null;
    let m = DATE_RE.exec(s);
    let y, mo, d, h = 0, mi = 0, se = 0;
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = ISO_RE.exec(s))) { y = +m[1]; mo = +m[2]; d = +m[3]; h = +m[4]; mi = +m[5]; se = +m[6]; }
    else return null;
    const ms = Date.UTC(y, mo - 1, d, h, mi, se);
    const t = new Date(ms);
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d || h > 23 || mi > 59 || se > 59) return null;
    return ms;
  }

  /** 取得日時からの経過日数(小数)。不明・不正・1日を超える未来(時計のずれ・改ざん)は null。 */
  function ageDays(s, nowMs) {
    const t = parseUtc(s);
    if (t === null) return null;
    const a = (nowMs - t) / DAY;
    return a < -1 ? null : Math.max(a, 0);
  }

  /** { state, ageDays }。state: fresh / refresh / warn / hide / purge / unknown(日時なし)/ invalid(読めない・未来) */
  function classify(s, nowMs) {
    if (s === undefined || s === null || s === '') return { state: 'unknown', ageDays: null };
    const a = ageDays(s, nowMs);
    if (a === null) return { state: 'invalid', ageDays: null };
    const state = a >= POLICY.purgeDays ? 'purge' : a >= POLICY.hideDays ? 'hide' : a >= POLICY.warnDays ? 'warn' : a >= POLICY.refreshDays ? 'refresh' : 'fresh';
    return { state, ageDays: a };
  }

  /**
   * 取得日時が不明な項目を表示してよい最終日時(UTC ms)。次の3つのうち最も早いもの(延長できない):
   *   ・graceStart(猶予の開始日。export-fetch-record.js が最初の実行で一度だけ記録する)+ 21日(=1周期。全項目が取り直される長さ)
   *   ・graceUntil(運営者が短くするための指定。長くしても上の上限を超えない)
   *   ・UNKNOWN_HARD_LIMIT(コードで固定した最終期限)
   * graceStart が空のときも UNKNOWN_HARD_LIMIT が上限になる(無期限に表示し続けない)。指定が読めなければ null(=猶予なし)。
   */
  function graceEndMs(graceStart, graceUntil) {
    const ends = [parseUtc(UNKNOWN_HARD_LIMIT)];
    if (graceStart) { const g = parseUtc(graceStart); if (g === null) return null; ends.push(g + POLICY.refreshDays * DAY); }
    if (graceUntil) { const u = parseUtc(graceUntil); if (u === null) return null; ends.push(u); }
    return Math.min.apply(null, ends);
  }

  /**
   * 公開表示してよいか。fresh/refresh/warn は表示、hide/purge/invalid は非表示。
   * unknown(取得日時なし)は猶予(graceEndMs)の間だけ表示し、過ぎたら非表示。猶予は設定で延ばせない。
   * graceInfo は { start, until } か、後方互換で graceUntil(文字列)。取得日時を現在日時で補完することはしない。
   */
  function isVisible(state, nowMs, graceInfo) {
    if (state === 'fresh' || state === 'refresh' || state === 'warn') return true;
    if (state === 'unknown') {
      const gi = typeof graceInfo === 'string' || !graceInfo ? { start: '', until: graceInfo || '' } : graceInfo;
      const end = graceEndMs(gi.start, gi.until);
      return end !== null && nowMs < end;
    }
    return false;
  }

  /** 最終取得成功日時から、次回更新予定・非表示予定・削除予定・保存期限(30日)を求める。成功日時が無ければすべて null。 */
  function schedule(lastSuccessAt) {
    const t = parseUtc(lastSuccessAt);
    if (t === null) return { nextDueAt: null, hideAt: null, purgeAt: null, expiresAt: null };
    const iso = (days) => new Date(t + days * DAY).toISOString().replace(/\.\d+Z$/, 'Z');
    return { nextDueAt: iso(POLICY.refreshDays), hideAt: iso(POLICY.hideDays), purgeAt: iso(POLICY.purgeDays), expiresAt: iso(POLICY.maxDays) };
  }

  /**
   * 取得の試行を反映した新しい項目を返す(元は変えない)。
   *   成功のとき: lastSuccessAt を now にする。失敗のとき: lastSuccessAt・期限は変えない(延ばさない)。
   *   firstFetchedAt は最初の成功日時のまま。時刻が過去に戻る入力(古い実行)は無視する。
   */
  function applyAttempt(entry, ok, nowIso) {
    const e = Object.assign({ firstFetchedAt: null, lastSuccessAt: null, lastAttemptAt: null, consecutiveFailures: 0, status: 'never' }, entry || {});
    const now = parseUtc(nowIso);
    if (now === null) throw new Error('nowIso が不正です');
    const last = parseUtc(e.lastAttemptAt);
    if (last !== null && now < last) return e;
    e.lastAttemptAt = nowIso;
    if (ok) {
      e.lastSuccessAt = nowIso;
      if (!e.firstFetchedAt) e.firstFetchedAt = nowIso;
      e.consecutiveFailures = 0;
      e.status = 'ok';
    } else {
      e.consecutiveFailures += 1;
      e.status = 'failed';
    }
    return Object.assign(e, schedule(e.lastSuccessAt));
  }

  /**
   * 再生リスト1件(コピーを返す)から、期限切れの API 由来項目を取り除く。
   *   stamp = { o, d }(取得日時。無ければ不明)。videoCount は o、updatedDate・thumbnailUrl は d で判定する。
   *   運営者の登録項目(id・title・streamer・game・genre・playlistId・addedDate など)には触れない。
   */
  /** API 由来のタイトルを出せないときの、サイトの表記(ゲーム名がなければ空にせず「実況」)。 */
  function fallbackTitle(rec) { return ((rec && rec.game) || '') + ' 実況'; }

  function guardRecord(rec, stamp, nowMs, graceInfo) {
    const out = Object.assign({}, rec);
    const removed = [];
    for (const kind of ['o', 'd', 't']) {
      if (kind === 't') {
        // 再生リストタイトル(DISCOVER-187F-U): 運営者が独自と明示した(titleOrigin: "own")・サイトが作った(titleOrigin: "site")タイトルは対象外。
        // 由来が確定できないタイトルは API 由来として扱う。期限切れなら「ゲーム名 実況」に置き換える(件数・登録関係は変えない)
        if (out.titleOrigin === 'own' || out.titleOrigin === 'site') continue;
        const stt = classify(stamp ? stamp.t : undefined, nowMs).state;
        if (isVisible(stt, nowMs, graceInfo)) continue;
        const fb = fallbackTitle(out);
        if (out.title !== fb) { out.title = fb; removed.push('title'); }
        continue;
      }
      const st = classify(stamp ? stamp[kind] : undefined, nowMs).state;
      if (isVisible(st, nowMs, graceInfo)) continue;
      for (const f of VOLATILE_FIELDS[kind]) if (f in out) { delete out[f]; removed.push(f); }
    }
    return { record: out, removed };
  }

  // 生成データ(トップ・新着・ジャンル・詳細)から、期限に達する前に除いておく日数。更新の間隔(実績の最長 約32時間)より長くする
  const PUBLISH_AHEAD_DAYS = 2;
  /**
   * 生成データに入れてよいかを判定する時刻(UTC ms)。この時刻までに28日へ達する項目は、生成のときに除く。
   * 生成データの表示期限(validUntil)は全件で1つだけなので、1件でも次の更新までに28日へ達すると、全件の同じ項目が隠れてしまうため。
   * 基準は取得日時の記録の更新日(updatedAt)。次の更新まで値が変わらないので、同じデータからは同じ生成物ができる。
   * 現在より前には決してならない(記録の更新が止まっても、28日以上の項目を入れない)。未来の更新日は現在として扱う。
   */
  function publishCutoffMs(updatedAt, nowMs) {
    const u = parseUtc(updatedAt);
    return Math.max(nowMs, (u === null ? nowMs : Math.min(u, nowMs)) + PUBLISH_AHEAD_DAYS * DAY);
  }

  /**
   * 「この日時を過ぎたら、その種類の項目を表示しない」という期限(UTC・ISO)を種類ごとに返す: { o, d }。
   * 取得日時のある項目のうち、いま表示してよい(28日未満)ものの最も早い期限。該当が無ければ null。
   * 生成データに入れておき、収集・更新が止まって再生成されなくなった場合に、ブラウザ側が期限を過ぎた項目を出さないために使う。
   */
  function validUntil(stamps, nowMs) {
    const out = { o: null, d: null, t: null };
    for (const kind of ['o', 'd', 't']) {
      let min = null;
      for (const st of stamps) {
        const t = parseUtc(st && st[kind]);
        if (t === null) continue;
        const until = t + POLICY.hideDays * DAY;
        if (until <= nowMs) continue;               // すでに非表示の項目は数えない(生成時に取り除かれる)
        if (min === null || until < min) min = until;
      }
      out[kind] = min === null ? null : new Date(min).toISOString().replace(/\.\d+Z$/, 'Z');
    }
    return out;
  }

  /** 単発実況1件(コピーを返す)。stamp はその実況の動画の取得日時のうち最も古いもの(1本でも不明なら不明)。期限切れなら動画の公開日を外し、動画ごとの API 由来のタイトルを運営者の表記(ゲーム名 実況)に置き換える。 */
  function guardStandalone(entry, stamp, nowMs, graceInfo) {
    const st = classify(stamp, nowMs).state;
    if (isVisible(st, nowMs, graceInfo)) return { record: entry, hidden: false };
    const out = Object.assign({}, entry);
    const label = (entry.game || '') + ' 実況';
    // 実況全体のタイトル(entry.title)は運営者の登録名として触れない。動画ごとのタイトル・公開日(API 由来)だけを扱う
    if (Array.isArray(entry.videos)) out.videos = entry.videos.map((v) => { const c = Object.assign({}, v); delete c.publishedDate; c.title = label; return c; });
    return { record: out, hidden: true };
  }

  const api = { fallbackTitle, DAY, POLICY, VOLATILE_FIELDS, STANDALONE_FIELDS, UNKNOWN_HARD_LIMIT, graceEndMs, guardStandalone, parseUtc, ageDays, classify, isVisible, schedule, applyAttempt, guardRecord, validUntil, PUBLISH_AHEAD_DAYS, publishCutoffMs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  globalThis.FetchAge = api;   // ブラウザでは window と同じ。生成スクリプトの vm でも同じ名前で参照できるようにする
})();
