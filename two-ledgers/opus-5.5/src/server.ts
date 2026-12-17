// Serves the built page, the year in seed/, and any year opened later. What Orla does is kept in data/, next to this program.
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { readYear } from "./engine/parse.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), ".."), dist = join(root, "dist"), data = join(root, "data");
const arg = (n: string, d: string) => { const i = process.argv.indexOf(n), eq = process.argv.find(a => a.startsWith(n + "=")); return eq ? eq.slice(n.length + 1) : i > 0 ? process.argv[i + 1] : d; };
const port = Number(arg("--port", process.env.PORT ?? "4173"));
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".map": "application/json", ".txt": "text/plain; charset=utf-8" };

const dirOf = (id: string) => (id === "seed" ? join(root, "seed") : join(data, "years", id));
const goodId = (id: string) => id === "seed" || (/^[\w-]{1,40}$/.test(id) && existsSync(join(dirOf(id), "bank.csv")));
const workFile = (id: string) => join(data, `work-${id}.json`);
const label = (id: string) => { const y = readYear(readFileSync(join(dirOf(id), "bank.csv"), "utf8"), readFileSync(join(dirOf(id), "books.csv"), "utf8")); return String(y.year); };
const labels = new Map<string, string>();
const info = (id: string) => { if (!labels.has(id)) labels.set(id, label(id)); const same = id !== "seed" && labels.get("seed") === labels.get(id); const n = id.match(/-(\d+)$/); return { id, label: labels.get(id)! + (n ? `, copy ${n[1]}` : same ? ", opened by you" : ""), seed: id === "seed" }; };
function write(file: string, text: string) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file + ".new", text); renameSync(file + ".new", file); }
function readWork(id: string) { try { const w = JSON.parse(readFileSync(workFile(id), "utf8")); if (Array.isArray(w.acts)) return w as { rev: number; acts: unknown[] }; } catch { /* none yet */ } return { rev: 0, acts: [] as unknown[] }; }

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x"), path = decodeURIComponent(url.pathname);
  const send = (code: number, body: string | Buffer, type = "application/json; charset=utf-8") => { res.writeHead(code, { "content-type": type, "cache-control": "no-store" }); res.end(req.method === "HEAD" ? undefined : body); };
  const body = async () => { let s = ""; for await (const c of req) { s += c; if (s.length > 4e7) throw new Error("That file is too large."); } return JSON.parse(s); };
  try {
    if (path.startsWith("/api/")) {
      const host = (req.headers.host ?? "").replace(/:\d+$/, ""), from = req.headers.origin;
      if (!["127.0.0.1", "localhost", "[::1]"].includes(host) || (from && new URL(from).host !== req.headers.host)) return send(403, '{"error":"Only from this computer."}');
      if (path === "/api/years" && req.method === "GET") {
        const mine = existsSync(join(data, "years")) ? readdirSync(join(data, "years")).filter(goodId) : [];
        return send(200, JSON.stringify([info("seed"), ...mine.map(info).sort((a, b) => b.label.localeCompare(a.label))]));
      }
      if (path === "/api/years" && req.method === "POST") {
        const { bank, books } = await body(), y = readYear(String(bank), String(books));
        if (!y.bank.length || !y.books.length || y.bank.some(b => !b.id || Number.isNaN(b.day)) || y.books.some(e => !e.id || Number.isNaN(e.day))) return send(400, '{"error":"Those two files do not look like a bank statement and the books."}');
        let id = String(y.year), n = 2; while (existsSync(dirOf(id)) && (readFileSync(join(dirOf(id), "bank.csv"), "utf8") !== bank || readFileSync(join(dirOf(id), "books.csv"), "utf8") !== books)) id = `${y.year}-${n++}`;
        write(join(dirOf(id), "bank.csv"), bank); write(join(dirOf(id), "books.csv"), books); return send(200, JSON.stringify(info(id)));
      }
      const m = path.match(/^\/api\/years\/([\w-]+)\/(bank\.csv|books\.csv|work)$/);
      if (m && goodId(m[1])) {
        if (m[2] !== "work") return send(200, readFileSync(join(dirOf(m[1]), m[2])), "text/csv; charset=utf-8");
        if (req.method === "GET") return send(200, JSON.stringify(readWork(m[1])));
        if (req.method === "PUT") {
          const w = await body(), old = readWork(m[1]); if (!Array.isArray(w.acts)) return send(400, '{"error":"Nothing to save."}');
          if (w.rev !== old.rev) return send(409, JSON.stringify(old));
          write(workFile(m[1]), JSON.stringify({ rev: old.rev + 1, acts: w.acts })); return send(200, JSON.stringify({ rev: old.rev + 1 }));
        }
      }
      return send(404, '{"error":"Not here."}');
    }
    const file = normalize(join(dist, path === "/" ? "index.html" : path));
    if (!file.startsWith(dist) || !existsSync(file)) return send(404, "Not here.", "text/plain");
    send(200, readFileSync(file), TYPES[extname(file)] ?? "application/octet-stream");
  } catch (e) { if (!res.headersSent) send(500, JSON.stringify({ error: (e as Error).message })); else res.end(); }
});
server.on("error", e => { console.error(String(e)); process.exit(1); });
if (!existsSync(join(dist, "app.js"))) { console.error("There is no built page yet. Run ./build once, then ./run again."); process.exit(1); }
server.listen(port, "127.0.0.1", () => console.log(`Tern Street, the year is open at http://127.0.0.1:${port}/`));
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => process.exit(0));
