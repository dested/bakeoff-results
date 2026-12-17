/** ./run --port <n> */
import { Database } from "bun:sqlite";
import { existsSync, readFileSync, renameSync, statSync } from "node:fs";
import { join, normalize } from "node:path";
import { makeApp } from "./app";
import { configure, SCHEMA_ID } from "./db";
import { importSeed } from "./importer";

const ROOT = join(import.meta.dir, "..");
const argv = process.argv.slice(2);
const portArg = argv.indexOf("--port");
const port = Number(portArg >= 0 ? argv[portArg + 1] : argv.find((a) => a.startsWith("--port="))?.slice(7) ?? 8080);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error("Usage: ./run --port <n>");
  process.exit(2);
}

const pristinePath = join(ROOT, "data", "pristine.db");
const livePath = join(ROOT, "data", "portal.db");
// also re-import when the tables have changed since it was made
const madeWith = () => {
  const db = new Database(pristinePath);
  const v = (db.query("SELECT value FROM meta WHERE key='schema'").get() as { value: string } | null)?.value;
  db.close();
  return v;
};
if (!existsSync(pristinePath) || madeWith() !== SCHEMA_ID) importSeed(pristinePath);
const pristine = new Uint8Array(readFileSync(pristinePath));
// A working database made with different tables can't be used: keep it to one side.
if (existsSync(livePath)) {
  const old = new Database(livePath);
  const made = (old.query("SELECT value FROM meta WHERE key='schema'").get() as { value: string } | null)?.value;
  old.close();
  if (made !== SCHEMA_ID) {
    const aside = `${livePath}.${Date.now()}.old`;
    for (const suffix of ["", "-wal", "-shm"]) if (existsSync(livePath + suffix)) renameSync(livePath + suffix, aside + suffix);
    console.log(`The working database was made by an older version. It is kept as ${aside}; starting from seed/ again.`);
  }
}
// The working database starts as a copy of the import and keeps what people do.
if (!existsSync(livePath)) await Bun.write(livePath, pristine);
const db = configure(new Database(livePath));
db.run("PRAGMA journal_mode = WAL");

const api = makeApp(db, pristine);
const dist = join(ROOT, "dist");

const TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8",
  svg: "image/svg+xml", woff2: "font/woff2", png: "image/png", ico: "image/x-icon", map: "application/json",
};

function file(path: string): Response | null {
  if (!existsSync(path) || !statSync(path).isFile()) return null;
  const ext = path.slice(path.lastIndexOf(".") + 1);
  return new Response(Bun.file(path), {
    headers: {
      "content-type": TYPES[ext] ?? "application/octet-stream",
      "cache-control": ext === "html" ? "no-store" : "max-age=3600",
      "content-security-policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; script-src 'self'",
    },
  });
}

const server = Bun.serve({
  port,
  hostname: "127.0.0.1",
  idleTimeout: 60,
  development: false,
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) return api(req);
    let path = url.pathname;
    try {
      path = decodeURIComponent(path);
    } catch {
      return new Response("That address can't be read.", { status: 400 });
    }
    const safe = normalize(path).replace(/^(\.\.[/\\])+/, "");
    return file(join(dist, safe)) ?? file(join(dist, "index.html")) ?? new Response("Not built yet: run ./build", { status: 503 });
  },
});

console.log(`Harbor & Pine claims: http://127.0.0.1:${server.port}/`);

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => {
    server.stop(true);
    db.close();
    process.exit(0);
  });
}
