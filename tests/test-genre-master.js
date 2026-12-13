/**
 * 18ジャンル定義と、ゲームマスターへのジャンル移行dry-run(apply-genre-master.js)の回帰テスト。
 *   1. GENRES が18件・重複なし・既存10件の id/label/color 不変・新規8件は公開済み(pending なし。QUALITY-13C-5)
 *   2. 新ジャンルの配色(CSS変数・バッジ)が定義され、白文字とのコントラスト4.5以上
 *   3. 絞り込みの選択肢は pending を除く(既存UIに新ジャンルが出ない)
 *   4. 照合: 完全一致のみ自動採用/表記揺れ・別名は候補だけで採用しない/重複・不正ID・監査後の新規・未分類≠その他/決定的
 *   5. dry-run が本番データを書き換えない・--apply と リポジトリ内への出力を拒否する
 *   6. (監査ファイルがある環境のみ)実データで全件照合・全ジャンルIDが有効
 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), cp = require("child_process"), crypto = require("crypto");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
let pass = 0, fail = 0;
function check(name, ok, detail) { if (ok) { pass++; console.log("  [PASS] " + name); } else { fail++; console.log("  [FAIL] " + name + (detail ? "\n         " + detail : "")); } }
const { plan, loadMaster, UNCLASSIFIED } = require("../apply-genre-master.js");
console.log("=== 18ジャンル定義・移行dry-run テスト ===");

// ---- 1. GENRES ----
const m = loadMaster(ROOT);
const G = m.genres;
const OLD = [["action", "アクション"], ["fps", "FPS / TPS"], ["sandbox", "サンドボックス"], ["rpg", "RPG"], ["horror", "ホラー"], ["puzzle", "パズル・謎解き"], ["racing", "レース"], ["sports", "スポーツ"], ["sim", "シミュレーション"], ["other", "その他"]];
const NEW = [["mystery", "推理"], ["adventure", "アドベンチャー"], ["rhythm", "音楽・リズム"], ["party", "パーティー・テーブル"], ["social", "ソシャゲ"], ["action_rpg", "アクションRPG"], ["romance", "恋愛"], ["mmo", "MMO"]];
check("1a. GENRES は18件でIDの重複がない", G.length === 18 && new Set(G.map((g) => g.id)).size === 18);
check("1b. 既存10ジャンルの id・名称・color・並びが不変(FPS / TPSの名称・IDを含む)", OLD.every(([id, label], i) => G[i].id === id && G[i].label === label && G[i].color === id && !G[i].pending));
check("1c. 新規8ジャンルは指定のid・名称で、公開済み(pending なし)", NEW.every(([id, label], i) => G[10 + i].id === id && G[10 + i].label === label && !G[10 + i].pending));
check("1d. 「未分類」をジャンルとして追加していない", !G.some((g) => /未分類|unclassified/.test(g.id + g.label)));

// ---- 2. 配色 ----
const css = read("style.css");
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
let cssOk = true, contrastOk = true;
for (const [id] of NEW) {
  const v = new RegExp("--" + id + ":\\s*(#[0-9a-fA-F]{6})").exec(css);
  if (!v || !new RegExp("\\.badge--" + id + "\\s*\\{\\s*background:\\s*var\\(--" + id + "\\)").test(css)) { cssOk = false; continue; }
  if (1.05 / (lum(v[1]) + 0.05) < 4.5) contrastOk = false;
}
check("2a. 新ジャンルのCSS変数とバッジ(.badge--<id>)が定義されている", cssOk);
check("2b. 新ジャンルのバッジ色は白文字とのコントラスト比4.5以上", contrastOk);

// ---- 3. 絞り込みの選択肢 ----
check("3a. ジャンル絞り込みは pending を除く仕組みを維持し、現在は全18ジャンルが選択肢に出る", /fillSelect\(genreSelect, GENRES\.filter\(\(g\) => !g\.pending\)\.map\(/.test(read("common.js")) && G.filter((g) => !g.pending).length === 18);

// ---- 4. 照合ロジック ----
const games = [{ name: "A作品", kana: "a" }, { name: "B作品", kana: "b", aliases: ["ビー"] }, { name: "C作品", kana: "c" }, { name: "D作品", kana: "d" }, { name: "新規作品", kana: "n" }];
const entries = [{ game: "A作品", genre: "action" }, { game: "A作品", genre: "action" }, { game: "A作品", genre: "rpg" }, { game: "C作品", genre: "other" }, { game: "D作品", genre: "horror" }];
const row = (name, adoption, rec, extra) => Object.assign({ name, adoption, recommendedGenre: rec, currentGenre: "", confidence: "中", basis: "x", duplicate: false }, extra);
const rows = [row("A作品", "B", "adventure"), row("b作品", "B", "party"), row("ビー", "A", "mmo"), row("C作品", "C", "(未分類)"), row("D作品", "A", "存在しないID"), row("消えた作品", "B", "rpg"), row("A作品", "B", "mystery")];
const r = plan({ games, genres: G, playlists: entries, standalone: [], rows });
const d = Object.fromEntries(r.details.map((x) => [x.name, x]));
check("4a. 完全一致のみ採用(A作品: action→adventure)", d["A作品"].after === "adventure" && d["A作品"].action === "変更");
check("4b. 表記揺れ(b作品)・別名(ビー)はB作品へ自動採用しない。候補つきで照合不能に記録", d["B作品"].status === "監査後の新規登録" && d["B作品"].after === UNCLASSIFIED && r.unmatched.some((u) => u.name === "b作品" && u.hints.includes("B作品")) && r.unmatched.some((u) => u.name === "ビー" && u.hints.includes("B作品")));
check("4c. マスターに無い作品は照合不能(改名/削除の可能性)", r.unmatched.some((u) => u.name === "消えた作品" && u.hints.length === 0));
check("4d. C/D/E区分は現行ジャンルを暫定維持(C作品=other)。現行が無いものは未分類(「その他」にしない)", d["C作品"].after === "other" && d["C作品"].action === "暫定維持" && d["新規作品"].after === UNCLASSIFIED && UNCLASSIFIED !== "other");
check("4e. 不正なジャンルIDは採用せず現行を維持し、不正ID件数に計上", r.summary["不正ジャンルID件数"] === 1 && d["D作品"].after === "horror" && r.invalid[0].genre === "存在しないID");
check("4f. 監査データ内の名前重複は競合として記録し、先頭のみ使用(A作品=adventure)", r.conflicts.some((c) => c.name === "A作品" && /監査/.test(c.kind)) && d["A作品"].after === "adventure");
check("4g. 監査後に追加された作品は根拠のないジャンルを設定せず、別集計", r.summary["監査後の新規登録作品数"] === 2 && d["新規作品"].action === "未設定(根拠なし)");
check("4h. 同一入力で結果が同一(決定的)", JSON.stringify(plan({ games, genres: G, playlists: entries, standalone: [], rows })) === JSON.stringify(r));
check("4i. 現行ジャンルはエントリの最多(A作品=action 2件>rpg 1件)", d["A作品"].before === "action");

// ---- 5. 書き換えなし・拒否 ----
const files = ["data-core.js", "data-playlists.js", "data-standalone.js"];
const hash = () => crypto.createHash("sha256").update(files.map(read).join("\u0000")).digest("hex");
const tmpOut = path.join(require("os").tmpdir(), "genre-dryrun-test-" + process.pid);
const migFile = path.join(tmpOut, "mig.json");
fs.mkdirSync(tmpOut, { recursive: true });
fs.writeFileSync(migFile, JSON.stringify([row(m.games[0].name, "B", "adventure")]));
const h0 = hash();
const run = (args) => cp.spawnSync(process.execPath, [path.join(ROOT, "apply-genre-master.js")].concat(args), { encoding: "utf8" });
const ok = run(["--migration", migFile, "--out", path.join(tmpOut, "o")]);
check("5a. dry-run を実行してもデータファイルは変更されない", ok.status === 0 && hash() === h0, ok.stderr);
check("5b. --apply は --backup-dir が無いと拒否し、リポジトリ内のバックアップ先も拒否する", run(["--apply", "--migration", migFile, "--out", path.join(tmpOut, "o")]).status === 2 && run(["--apply", "--backup-dir", path.join(ROOT, "docs", "bk"), "--migration", migFile, "--out", path.join(tmpOut, "o")]).status === 2 && hash() === h0);
check("5c. 監査情報の出力先がリポジトリ内なら拒否する", run(["--migration", migFile, "--out", path.join(ROOT, "docs", "x")]).status === 2 && !fs.existsSync(path.join(ROOT, "docs", "x")));
fs.rmSync(tmpOut, { recursive: true, force: true });

// ---- 5x. 適用(一時コピーの上で検証。本物のdata-core.jsは触らない) ----
const { applyGenres } = require("../apply-genre-master.js");
const mk = (name) => { const d = path.join(require("os").tmpdir(), name + process.pid); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); for (const f of files) fs.copyFileSync(path.join(ROOT, f), path.join(d, f)); fs.writeFileSync(path.join(d, "data-core.js"), fs.readFileSync(path.join(d, "data-core.js"), "utf8").replace(/, genre: "[^"]*"( \},)/g, "$1")); return d; };
const stripG = (t) => t.replace(/, genre: "[^"]*"( \},)/g, "$1");
{
  const d = mk("genre-apply-"); const bk = path.join(d, "bk");
  const orig = fs.readFileSync(path.join(d, "data-core.js"), "utf8");
  const mg = loadMaster(d);
  const base = mg.games.map((g, i) => row(g.name, i === 0 ? "A" : i === 1 ? "C" : "B", i === 0 ? "mystery" : "rpg"));
  const curG = require("../apply-genre-master.js").currentGenres(mg.games, mg.genres, mg.playlists, mg.standalone);
  const ui = mg.games.findIndex((g) => !curG.get(g.name)); // 実況が無く現行ジャンルが無い作品 → 未分類のまま
  base[ui].adoption = "E"; base[ui].recommendedGenre = "(未分類)";
  const r1 = applyGenres({ root: d, rows: base, backupDir: bk });
  const after = fs.readFileSync(path.join(d, "data-core.js"), "utf8");
  const mg2 = loadMaster(d);
  check("5d. 適用: genre追加のみ(genreを除くと元と同一)・並び順不変・バックアップ作成", r1.ok && stripG(after) === orig && mg2.games.every((g, i) => g.name === mg.games[i].name) && fs.readdirSync(bk).length === 1, JSON.stringify(r1));
  check("5e. 適用: 未分類(genre未設定)は other に置き換えない/GENRES(pending設定)は適用で変えない", ui >= 0 && mg2.games[ui].genre === undefined && mg2.games[0].genre === "mystery" && mg2.genres.filter((g) => g.pending).length === mg.genres.filter((g) => g.pending).length);
  const r2 = applyGenres({ root: d, rows: base, backupDir: bk });
  check("5f. 再実行しても追加変更なし(重複追加しない)", r2.ok && r2.added === 0 && fs.readFileSync(path.join(d, "data-core.js"), "utf8") === after);
  fs.rmSync(d, { recursive: true, force: true });
  const d2 = mk("genre-apply-bad-"); const o2 = fs.readFileSync(path.join(d2, "data-core.js"), "utf8");
  const mg3 = loadMaster(d2); const ok3 = mg3.games.map((g) => row(g.name, "B", "rpg"));
  const bad1 = ok3.map((x, i) => (i === 0 ? row(x.name, "B", "存在しないID") : x));
  const bad2 = ok3.concat([row("存在しない作品", "B", "rpg")]);
  const bad3 = ok3.slice(1);
  const rr = [bad1, bad2, bad3].map((rows2) => applyGenres({ root: d2, rows: rows2, backupDir: path.join(d2, "bk") }));
  check("5g. 不正ID・照合不能・監査後の新規登録があると適用を中止し、ファイルは不変", rr.every((x) => x.ok === false) && fs.readFileSync(path.join(d2, "data-core.js"), "utf8") === o2, JSON.stringify(rr));
  fs.rmSync(d2, { recursive: true, force: true });
}

// ---- 6. 実データ(監査ファイルがある環境のみ) ----
// 監査ファイルのパスは環境変数 GENRE_MIGRATION で渡す(公開リポジトリには作業フォルダの場所を書かない)
const realMig = process.env.GENRE_MIGRATION || "";
if (realMig && fs.existsSync(realMig)) {
  const rr = plan({ games: m.games, genres: m.genres, playlists: m.playlists, standalone: m.standalone, rows: JSON.parse(fs.readFileSync(realMig, "utf8")) });
  const s = rr.summary;
  const ids = new Set(G.map((g) => g.id));
  check("6a. 全作品が照合され、照合不能・競合・不正IDが0件(監査時点のデータ)", s["正常照合件数"] === s["ゲームマスター総数"] && s["照合不能件数"] === 0 && s["重複競合件数"] === 0 && s["不正ジャンルID件数"] === 0, JSON.stringify(s));
  check("6b. 移行後の全ジャンルIDが GENRES に存在する(未分類を除く)", rr.details.every((x) => x.after === UNCLASSIFIED || ids.has(x.after)));
  check("6c. 件数の整合: 設定予定=維持+変更、移行前後の合計=マスター総数", s["ジャンル設定予定件数_AB"] === s["現行ジャンル維持件数_AB"] + s["ジャンル変更予定件数_AB"] && Object.values(s["移行後ジャンル別"]).reduce((a, b) => a + b, 0) === s["ゲームマスター総数"] && Object.values(s["移行前ジャンル別"]).reduce((a, b) => a + b, 0) === s["ゲームマスター総数"]);
  check("6d. 「その他(other)」と未分類を別々に集計している", Object.prototype.hasOwnProperty.call(s["移行後ジャンル別"], "other") && Object.prototype.hasOwnProperty.call(s["移行後ジャンル別"], UNCLASSIFIED));
} else console.log("  (監査ファイルが無いため 6 は省略)");

// ---- 7. 本番data-core.jsのGAMES ----
{
  const ids = new Set(G.map((g) => g.id));
  const withG = m.games.filter((g) => g.genre !== undefined);
  check("7a. GAMESのgenreは全てGENRESに存在し(1作品1つ)、otherは明示設定のみ。未設定(未分類)はotherにしない", withG.every((g) => typeof g.genre === "string" && ids.has(g.genre)) && m.games.every((g) => g.genre === undefined || g.genre !== ""));
  check("7b. GAMES総数に変化がなく、名前の重複がない", m.games.length === 1041 && new Set(m.games.map((g) => g.name)).size === 1041);
}

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
