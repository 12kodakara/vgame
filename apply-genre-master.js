#!/usr/bin/env node
/**
 * ゲームマスター(GAMES)への主ジャンル反映 — 移行dry-run(QUALITY-13A-4C-1)。
 *
 * 監査結果(migration-candidates.json)と data-core.js の GAMES を「正式ゲーム名の完全一致」だけで照合し、
 * 反映した場合のジャンル設定・変更・未分類の件数と詳細を出力する。
 * 既定は dry-run(何も書き換えない)。--apply --backup-dir <dir> を明示したときだけ、data-core.js の GAMES に genre を追加する。
 * 適用の安全条件: 照合不能・競合・不正ID・監査後の新規登録・マスター総数の不一致が1件でもあれば中止/書き込みは data-core.js のみ(バックアップ必須)/
 *   追加後に GAMES を読み直して genre 以外が不変・並び順不変・件数が計画と一致することを検証し、失敗なら自動で元に戻す/再実行しても重複追加しない。
 *
 * 使い方:
 *   node apply-genre-master.js --migration <migration-candidates.json> --out <出力フォルダ>   (dry-run)
 *   node apply-genre-master.js --apply --backup-dir <リポジトリ外のフォルダ> --migration <…> --out <…>   (data-core.jsへ追記)
 *   (--out は監査情報を含むため、公開リポジトリの外を指定すること)
 *
 * 照合の方針:
 *   - 完全一致のみ自動採用。表記揺れ・別名・正規化一致は「照合不能(候補つき)」として例外に記録し、自動採用しない。
 *   - 仮キー(G0001…)や配列の並び順では照合しない。
 *   - 採用区分 A/B=推奨ジャンルを設定予定、C/D/E=現行ジャンル(エントリ最多)を暫定維持、現行が無ければ未分類。
 *   - 未分類は「その他(other)」とは別物。ジャンル未設定として扱う。
 * 出力は入力が同じなら毎回同一(時刻等を含めない)。
 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

const UNCLASSIFIED = "(未分類)";
const norm = (s) => String(s || "").normalize("NFKC").toLowerCase().replace(/[\s　™®:：\-–_!！?？・~～。、.&'’"「」『』()（）\[\]]/g, "");

function loadMaster(root) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, "data-core.js"), "utf8") + ";this.GAMES=GAMES;this.GENRES=GENRES;", ctx);
  vm.runInContext(fs.readFileSync(path.join(root, "data-playlists.js"), "utf8") + ";this.PL=PLAYLISTS;", ctx);
  vm.runInContext(fs.readFileSync(path.join(root, "data-standalone.js"), "utf8") + ";this.SP=STANDALONE_PLAYS;", ctx);
  return { games: ctx.GAMES, genres: ctx.GENRES, playlists: ctx.PL, standalone: ctx.SP };
}

/** 実況エントリ(再生リスト+単発)のgenre最多を、ゲームごとの「現行ジャンル」とする(同数はGENRES順)。 */
function currentGenres(games, genres, playlists, standalone) {
  const order = genres.map((g) => g.id);
  const tally = new Map();
  for (const e of playlists.concat(standalone)) {
    if (!e.game || !e.genre) continue;
    const m = tally.get(e.game) || {};
    m[e.genre] = (m[e.genre] || 0) + 1;
    tally.set(e.game, m);
  }
  const cur = new Map();
  for (const g of games) {
    const m = tally.get(g.name);
    if (!m) { cur.set(g.name, null); continue; }
    const ids = Object.keys(m).sort((a, b) => m[b] - m[a] || order.indexOf(a) - order.indexOf(b));
    cur.set(g.name, ids[0]);
  }
  return cur;
}

/** 純粋関数: 照合と移行予定の計算(テストから直接呼べる)。 */
function plan({ games, genres, playlists, standalone, rows }) {
  const genreIds = new Set(genres.map((g) => g.id));
  const cur = currentGenres(games, genres, playlists, standalone);
  const masterNames = new Map(); const dupMaster = [];
  for (const g of games) { if (masterNames.has(g.name)) dupMaster.push(g.name); else masterNames.set(g.name, g); }
  const byName = new Map(); const dupAudit = [];
  for (const r of rows) { if (byName.has(r.name)) dupAudit.push(r.name); else byName.set(r.name, r); }
  const normIndex = new Map();
  for (const g of games) { const k = norm(g.name); (normIndex.get(k) || normIndex.set(k, []).get(k)).push(g.name); }
  const aliasIndex = new Map();
  for (const g of games) for (const a of g.aliases || []) { const k = norm(a); (aliasIndex.get(k) || aliasIndex.set(k, []).get(k)).push(g.name); }

  const details = []; const unmatched = []; const invalid = []; const conflicts = [];
  const matched = new Set();
  for (const g of games) {
    const r = byName.get(g.name);
    const before = cur.get(g.name) || UNCLASSIFIED;
    if (!r) { details.push({ name: g.name, status: "監査後の新規登録", before, after: UNCLASSIFIED, adoption: "", action: "未設定(根拠なし)", confidence: "", basis: "" }); continue; }
    matched.add(g.name);
    let after; let action;
    const rec = r.recommendedGenre;
    if (r.adoption === "A" || r.adoption === "B") {
      if (rec && rec !== UNCLASSIFIED && genreIds.has(rec)) { after = rec; action = rec === before ? "維持(設定)" : "変更"; }
      else { invalid.push({ name: g.name, genre: rec }); after = before; action = "不正ID→暫定維持"; }
    } else {
      after = before; action = before === UNCLASSIFIED ? "未分類" : "暫定維持";
    }
    details.push({ name: g.name, status: "照合済み", before, after, adoption: r.adoption, action, confidence: r.confidence, basis: String(r.basis || r.holdReason || "").slice(0, 160), duplicate: !!r.duplicate, provisional: r.adoption === "B" || r.adoption === "C" || r.adoption === "E" });
  }
  for (const r of rows) {
    if (masterNames.has(r.name) && byName.get(r.name) === r) continue;
    if (masterNames.has(r.name)) continue; // 重複行(監査側)は conflicts に記録
    const hints = [...new Set([...(normIndex.get(norm(r.name)) || []), ...(aliasIndex.get(norm(r.name)) || [])])];
    unmatched.push({ name: r.name, adoption: r.adoption, recommendedGenre: r.recommendedGenre, hints, reason: hints.length ? "表記揺れ/別名の候補あり(自動採用しない)" : "マスターに存在しない(改名・削除の可能性)" });
  }
  for (const n of dupMaster) conflicts.push({ name: n, kind: "マスター内で名前重複" });
  for (const n of dupAudit) conflicts.push({ name: n, kind: "監査データ内で名前重複" });

  const dist = (f) => details.reduce((o, d) => (o[f(d)] = (o[f(d)] || 0) + 1, o), {});
  const matchedDetails = details.filter((d) => d.status === "照合済み");
  const planned = matchedDetails.filter((d) => d.adoption === "A" || d.adoption === "B");
  const horrorBeforeAny = new Set(playlists.concat(standalone).filter((e) => e.genre === "horror").map((e) => e.game)).size;
  const summary = {
    ゲームマスター総数: games.length,
    監査データ総数: rows.length,
    正常照合件数: matchedDetails.length,
    照合不能件数: unmatched.length,
    監査後の新規登録作品数: details.filter((d) => d.status === "監査後の新規登録").length,
    ジャンル設定予定件数_AB: planned.filter((d) => !d.action.startsWith("不正")).length,
    現行ジャンル維持件数_AB: planned.filter((d) => d.action === "維持(設定)").length,
    ジャンル変更予定件数_AB: planned.filter((d) => d.action === "変更").length,
    暫定維持件数_CDE: matchedDetails.filter((d) => d.action === "暫定維持").length,
    未分類予定件数: details.filter((d) => d.after === UNCLASSIFIED).length,
    不正ジャンルID件数: invalid.length,
    重複競合件数: conflicts.length,
    採用区分別: dist2(matchedDetails, (d) => d.adoption),
    移行前ジャンル別: dist2(details, (d) => d.before),
    移行後ジャンル別: dist2(details, (d) => d.after),
    ホラー: { 実況に1件でもhorrorがあるゲーム数_genre_html統計の基準: horrorBeforeAny, 現行最多がhorror: details.filter((d) => d.before === "horror").length, 移行後のホラー作品数: details.filter((d) => d.after === "horror").length },
  };
  return { summary, details, unmatched, invalid, conflicts };
}
function dist2(arr, f) { const o = {}; for (const x of arr) { const k = f(x); o[k] = (o[k] || 0) + 1; } return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))); }

/** GAMESにgenreを追加する(安全条件を満たす場合のみ)。 */
function applyGenres({ root, rows, backupDir }) {
  const core = path.join(root, "data-core.js");
  const m = loadMaster(root);
  const res = plan({ games: m.games, genres: m.genres, playlists: m.playlists, standalone: m.standalone, rows });
  const s = res.summary;
  const stop = [];
  if (res.unmatched.length) stop.push("照合不能 " + res.unmatched.length + "件");
  if (res.conflicts.length) stop.push("重複・競合 " + res.conflicts.length + "件");
  if (res.invalid.length) stop.push("不正ジャンルID " + res.invalid.length + "件");
  if (s["監査後の新規登録作品数"]) stop.push("監査後の新規登録 " + s["監査後の新規登録作品数"] + "件(想定外のマスター変更)");
  if (s["正常照合件数"] !== s["ゲームマスター総数"]) stop.push("照合件数がマスター総数と不一致");
  if (stop.length) return { ok: false, reason: "適用を中止: " + stop.join(" / ") };
  const plannedGenre = new Map(res.details.map((d) => [d.name, d.after === UNCLASSIFIED ? null : d.after]));
  const raw = fs.readFileSync(core, "utf8");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const lines = raw.split(/\r?\n/);
  const start = lines.findIndex((l) => /^const GAMES = \[/.test(l));
  let end = -1; for (let i = start + 1; i < lines.length; i++) if (/^\];/.test(lines[i])) { end = i; break; }
  if (start < 0 || end < 0) return { ok: false, reason: "GAMES配列の範囲を特定できない" };
  let added = 0, already = 0, entryLines = 0; const seen = new Set();
  for (let i = start + 1; i < end; i++) {
    const mm = /^(\s*\{ name: ("(?:[^"\\]|\\.)*"))(.*?)( \},)(\s*)$/.exec(lines[i]);
    if (!mm) continue;
    entryLines++;
    const name = JSON.parse(mm[2]);
    if (seen.has(name)) return { ok: false, reason: "GAMES内で名前が重複: " + name };
    seen.add(name);
    if (!plannedGenre.has(name)) return { ok: false, reason: "計画に無い作品: " + name };
    const g = plannedGenre.get(name);
    const ex = /\bgenre: "([^"]*)"/.exec(mm[3]);
    if (ex) { if (ex[1] !== g) return { ok: false, reason: "既存のgenreが計画と異なる: " + name + " " + ex[1] + "→" + g }; already++; continue; }
    if (g === null) continue; // 未分類はgenreを設定しない
    lines[i] = mm[1] + mm[3] + ", genre: \"" + g + "\"" + mm[4] + mm[5];
    added++;
  }
  if (entryLines !== m.games.length) return { ok: false, reason: "GAMESの行数(" + entryLines + ")とマスター総数(" + m.games.length + ")が不一致" };
  if (!added) return { ok: true, added: 0, already, note: "追加なし(適用済み)", summary: s };
  fs.mkdirSync(backupDir, { recursive: true });
  const bak = path.join(backupDir, "data-core.js.before-genre-" + crypto.createHash("sha256").update(raw).digest("hex").slice(0, 12));
  fs.writeFileSync(bak, raw);
  const others = ["data-playlists.js", "data-standalone.js"].map((f) => crypto.createHash("sha256").update(fs.readFileSync(path.join(root, f))).digest("hex"));
  fs.writeFileSync(core, lines.join(eol));
  // 検証: 失敗したら元に戻す
  const fail = (why) => { fs.writeFileSync(core, raw); return { ok: false, reason: "検証失敗のため元に戻しました: " + why, backup: bak }; };
  let after;
  try { after = loadMaster(root); } catch (e) { return fail("data-core.jsを読み込めない " + e.message); }
  if (after.games.length !== m.games.length) return fail("件数が変化");
  const strip = (g) => { const o = Object.assign({}, g); delete o.genre; return JSON.stringify(o); };
  for (let i = 0; i < m.games.length; i++) {
    if (after.games[i].name !== m.games[i].name) return fail("並び順が変化: " + m.games[i].name);
    if (strip(after.games[i]) !== strip(m.games[i])) return fail("genre以外の項目が変化: " + m.games[i].name);
    const want = plannedGenre.get(m.games[i].name);
    if ((after.games[i].genre || null) !== (m.games[i].genre ? m.games[i].genre : want)) return fail("genreが計画と不一致: " + m.games[i].name);
  }
  if (JSON.stringify(after.genres) !== JSON.stringify(m.genres)) return fail("GENRESが変化");
  const others2 = ["data-playlists.js", "data-standalone.js"].map((f) => crypto.createHash("sha256").update(fs.readFileSync(path.join(root, f))).digest("hex"));
  if (others.join() !== others2.join()) return fail("再生リスト/単発実況データが変化");
  const dist = {}; for (const g of after.games) dist[g.genre || UNCLASSIFIED] = (dist[g.genre || UNCLASSIFIED] || 0) + 1;
  const want = Object.fromEntries(Object.entries(s["移行後ジャンル別"]));
  for (const k of new Set([...Object.keys(dist), ...Object.keys(want)])) if ((dist[k] || 0) !== (want[k] || 0)) return fail("ジャンル別件数が計画と不一致: " + k);
  return { ok: true, added, already, backup: bak, distribution: dist, summary: s };
}

function main(argv) {
  const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const mig = arg("--migration"); const out = arg("--out");
  if (!mig || !out) { console.error("使い方: node apply-genre-master.js --migration <migration-candidates.json> --out <出力フォルダ(公開リポジトリの外)>"); return 2; }
  const root = path.resolve(arg("--root") || __dirname);
  if (path.resolve(out).startsWith(root + path.sep)) { console.error("--out は監査情報を含むため、リポジトリの外を指定してください。"); return 2; }
  const rows = JSON.parse(fs.readFileSync(mig, "utf8"));
  if (argv.includes("--apply")) {
    const bd = arg("--backup-dir");
    if (!bd) { console.error("--apply には --backup-dir <バックアップ先(リポジトリ外)> が必要です。"); return 2; }
    if (path.resolve(bd).startsWith(root + path.sep)) { console.error("--backup-dir はリポジトリの外を指定してください。"); return 2; }
    const r = applyGenres({ root, rows, backupDir: bd });
    console.log(JSON.stringify(Object.assign({}, r, { summary: undefined }), null, 1));
    return r.ok ? 0 : 1;
  }
  const m = loadMaster(root);
  const res = plan({ games: m.games, genres: m.genres, playlists: m.playlists, standalone: m.standalone, rows });
  fs.mkdirSync(out, { recursive: true });
  const w = (f, o) => fs.writeFileSync(path.join(out, f), typeof o === "string" ? o : JSON.stringify(o, null, 1));
  w("dryrun-summary.json", res.summary);
  w("dryrun-details.json", res.details);
  w("dryrun-unmatched.json", { 照合不能: res.unmatched, 不正ジャンルID: res.invalid, 重複競合: res.conflicts, 監査後の新規登録: res.details.filter((d) => d.status === "監査後の新規登録").map((d) => d.name) });
  const csv = ["name,status,before,after,adoption,action,confidence,provisional,duplicate,basis", ...res.details.map((d) => [d.name, d.status, d.before, d.after, d.adoption, d.action, d.confidence, d.provisional, d.duplicate, d.basis].map((v) => '"' + String(v === undefined ? "" : v).replace(/"/g, '""') + '"').join(","))].join("\n");
  w("dryrun-details.csv", "﻿" + csv);
  const hash = crypto.createHash("sha256").update(JSON.stringify([res.summary, res.details, res.unmatched])).digest("hex");
  console.log(JSON.stringify(res.summary, null, 1));
  console.log("結果ハッシュ(同一入力で同一):", hash.slice(0, 16));
  return 0;
}
module.exports = { applyGenres, plan, currentGenres, loadMaster, norm, UNCLASSIFIED };
if (require.main === module) process.exit(main(process.argv.slice(2)));
