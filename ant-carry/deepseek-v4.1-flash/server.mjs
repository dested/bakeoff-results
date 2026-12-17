#!/usr/bin/env node
import http from "node:http";
import { createReadStream, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";

const args = process.argv.slice(2);
let port = 8080;
let root = resolve(process.cwd(), "dist");
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--port" || a === "-p") port = parseInt(args[++i], 10);
  else if (a.startsWith("--port=")) port = parseInt(a.slice(7), 10);
  else if (a === "--root") root = resolve(args[++i]);
  else if (a === "--host") { /* fixed to loopback for safety */ }
}
if (!Number.isFinite(port) || port <= 0 || port > 65535) {
  console.error("usage: run --port <n>");
  process.exit(2);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
};

const server = http.createServer((req, res) => {
  try {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" });
      res.end("method not allowed");
      return;
    }
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname); }
    catch { res.writeHead(400); res.end("bad request"); return; }
    if (pathname.endsWith("/")) pathname += "index.html";
    const rel = normalize(pathname).replace(/^([/\\])+/, "");
    const file = resolve(join(root, rel));
    if (!(file === root || file.startsWith(root + "/"))) {
      res.writeHead(403); res.end("forbidden"); return;
    }
    let st;
    try { st = statSync(file); } catch { res.writeHead(404, { "Content-Type": "text/plain" }); res.end("not found"); return; }
    if (st.isDirectory()) {
      const idx = join(file, "index.html");
      try { st = statSync(idx); } catch { res.writeHead(404); res.end("not found"); return; }
      send(idx, st, req, res); return;
    }
    send(file, st, req, res);
  } catch (e) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end("internal error");
  }
});

function send(file, st, req, res) {
  const ext = extname(file).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  const head = {
    "Content-Type": type,
    "Content-Length": st.size,
    "Cache-Control": ext === ".ttf" || ext === ".woff2" ? "public, max-age=3600" : "no-store, max-age=0",
    "Access-Control-Allow-Origin": "*",
  };
  res.writeHead(200, head);
  if (req.method === "HEAD") { res.end(); return; }
  createReadStream(file).pipe(res);
}

server.on("error", (e) => {
  console.error("server error:", e.message);
  process.exit(1);
});
server.listen(port, "127.0.0.1", () => {
  console.log(`ants simulation serving ${root} at http://127.0.0.1:${port}/`);
});
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 400); });
}
