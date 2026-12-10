// テスト専用: YouTube Data API v3 の playlists.list だけを真似るローカルのモックサーバー(実APIには接続しない)。
//   node tests/helpers/mock-youtube-playlists-server.js <シナリオJSON> <ポート記録ファイル> <リクエスト記録ファイル>
// シナリオ(動的に読み直す。テストが書き換えると次のリクエストから反映される):
//   { "channels": { "UCxxxx": { "playlists": [ {id,title,description,itemCount,publishedAt} ... ],
//                               "pageSize": 50, "fail": "500" | "quota" | "key" | "drop" | "404", "failTimes": 回数(省略=ずっと) } } }
// 1リクエスト=1行を「リクエスト記録ファイル」に追記する(channelId pageToken)。キーの値は記録しない。
const http = require("http");
const fs = require("fs");
const [scenarioPath, portFile, logFile] = process.argv.slice(2);
const failCount = {};

function readScenario() { return JSON.parse(fs.readFileSync(scenarioPath, "utf8")); }
function send(res, code, obj) { res.writeHead(code, { "Content-Type": "application/json; charset=UTF-8" }); res.end(JSON.stringify(obj)); }

const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://127.0.0.1");
  if (u.pathname === "/quit") { res.end("bye"); server.close(); setTimeout(() => process.exit(0), 50); return; }
  if (u.pathname !== "/playlists") return send(res, 404, { error: { code: 404, errors: [{ reason: "notFound" }] } });
  const ch = u.searchParams.get("channelId");
  const token = u.searchParams.get("pageToken") || "";
  fs.appendFileSync(logFile, `${ch} ${token || "-"}\n`);
  const sc = readScenario();
  const c = sc.channels[ch];
  if (!c) return send(res, 200, { items: [], pageInfo: { totalResults: 0 } });
  if (c.fail) {
    failCount[ch] = (failCount[ch] || 0) + 1;
    if (!c.failTimes || failCount[ch] <= c.failTimes) {
      if (c.fail === "drop") { req.socket.destroy(); return; }
      if (c.fail === "500") return send(res, 500, { error: { code: 500, errors: [{ reason: "backendError" }] } });
      if (c.fail === "404") return send(res, 404, { error: { code: 404, errors: [{ reason: "channelNotFound" }] } });
      if (c.fail === "quota") return send(res, 403, { error: { code: 403, errors: [{ reason: "quotaExceeded" }] } });
      if (c.fail === "key") return send(res, 400, { error: { code: 400, message: "API key not valid. Please pass a valid API key.", errors: [{ reason: "badRequest" }], details: [{ reason: "API_KEY_INVALID" }] } });
    }
  }
  const size = c.pageSize || 50;
  const start = token ? parseInt(token.replace("p", ""), 10) : 0;
  const slice = c.playlists.slice(start, start + size);
  const out = {
    items: slice.map(p => ({
      id: p.id,
      snippet: { title: p.title, description: p.description || "", publishedAt: p.publishedAt || "2026-01-01T00:00:00Z" },
      contentDetails: { itemCount: p.itemCount === undefined ? 5 : p.itemCount }
    })),
    pageInfo: { totalResults: c.playlists.length }
  };
  if (start + size < c.playlists.length) out.nextPageToken = "p" + (start + size);
  send(res, 200, out);
});
server.listen(0, "127.0.0.1", () => { fs.writeFileSync(portFile, String(server.address().port)); });
