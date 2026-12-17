import { createServer } from "http";
import { readFile, stat } from "fs/promises";
import { join, extname, normalize } from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const dist = join(__dirname, "dist");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
};

let port = 8080;
for (let i = 0; i < process.argv.length; i++) {
  if (process.argv[i] === "--port" && process.argv[i + 1]) {
    port = parseInt(process.argv[i + 1], 10);
  }
}

const server = createServer(async (req, res) => {
  try {
    let url = req.url.split("?")[0];
    if (url === "/") url = "/index.html";
    const filePath = normalize(join(dist, url));
    if (!filePath.startsWith(dist)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    const st = await stat(filePath);
    if (st.isDirectory()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const data = await readFile(filePath);
    const ext = extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Fluid Maze Solver serving at http://127.0.0.1:${port}/`);
});
