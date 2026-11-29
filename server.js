import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const seed = JSON.parse(fs.readFileSync("data/seed-n2-phase1.json", "utf8"));
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json" };

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://x");
  if (url.pathname === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  if (url.pathname === "/api/seed") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ total: seed.length, vocab: seed.filter((q) => q.section === "vocab").length, grammar: seed.filter((q) => q.section === "grammar").length }));
    return;
  }
  if (url.pathname === "/api/quiz") {
    const section = url.searchParams.get("section") || "all";
    const n = Math.min(Number(url.searchParams.get("n")) || 10, 50);
    const pool = section === "all" ? seed : seed.filter((q) => q.section === section);
    const arr = [...pool].sort(() => Math.random() - 0.5).slice(0, n);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(arr));
    return;
  }
  let file = url.pathname === "/" ? "/index.html" : url.pathname;
  const fp = path.join("public", file);
  if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
    res.writeHead(200, { "content-type": MIME[path.extname(fp)] || "application/octet-stream" });
    fs.createReadStream(fp).pipe(res);
    return;
  }
  res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
  res.end("Not found");
});

const port = Number(process.env.PORT || 3000);
server.listen(port, "0.0.0.0", () => console.log(`n2-app listening on ${port}`));
