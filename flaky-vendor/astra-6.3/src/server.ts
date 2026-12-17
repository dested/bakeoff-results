import { Database } from "bun:sqlite"
import { Engine } from "./engine"
import { morning } from "./film"
import { startVendor } from "../dist/vendor"
import day from "../vendor/day.json"
function arg(key: string) {
  const index = process.argv.indexOf("--" + key)
  return index < 0 ? undefined : process.argv[index + 1]
}
const port = Number(arg("port") || 8000)
const origin = "http://127.0.0.1:" + port
const remote = arg("vendor")?.replace(/\/+$/, "")
const path = ".data/" + (remote ? "remote" : "shop") + "-" + port
function standalone() {
  const db = new Database(path + "-tollgate.sqlite")
  db.exec(
    "PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS bank(id INTEGER PRIMARY KEY, state TEXT)",
  )
  const vendor = startVendor({
    day,
    hook: origin + "/vendor/events",
    port: 0,
    storage: {
      load: () => JSON.parse((db.query("SELECT state FROM bank WHERE id=1").get() as any)?.state ?? "null"),
      save: (s) => {
        db.query("INSERT OR REPLACE INTO bank VALUES(1,?)").run(JSON.stringify(s))
      },
    },
  })
  return "http://127.0.0.1:" + vendor.port
}
const live = new Engine(path + ".sqlite", remote || standalone())
const films = new Map<string, ReturnType<typeof morning>>()
function discardFilm(id: string) {
  const film = films.get(id)
  if (!film) return
  films.delete(id)
  film.stop()
}
const files: Record<string, string> = {
  "/licenses.txt": "dist/licenses.txt",
  "/main.js": "dist/main.js",
  "/main.css": "dist/main.css",
  "/sans.woff2": "dist/sans.woff2",
  "/display.woff2": "dist/display.woff2",
  "/mono.woff2": "dist/mono.woff2",
  "/icon.svg": "web/icon.svg",
}
const answer = (value: any, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } })
const missing = () => answer({ error: "Order not found" }, 404)
Bun.serve({
  port,
  hostname: "127.0.0.1",
  maxRequestBodySize: 1024 * 1024,
  async fetch(req) {
    let p = new URL(req.url).pathname
    const post = req.method === "POST"
    if (post && p === "/demo") {
      if (films.size >= 12) discardFilm(films.keys().next().value!)
      const id = crypto.randomUUID()
      const film = morning(origin + "/demo/" + id + "/vendor/events")
      films.set(id, film)
      setTimeout(() => discardFilm(id), 180000)
      return answer({ id })
    }
    let engine = live
    const demo = p.match(/^\/demo\/([a-f\d-]+)(\/.*)$/)
    if (demo) {
      const session = films.get(demo[1])
      if (!session) return missing()
      engine = session.engine
      p = demo[2]
    }
    if (post) {
      const data: any = await req.json().catch(() => null)
      if (p === "/vendor/events") {
        await engine.event(data)
        return answer({ ok: true })
      }
      if (p === "/api/orders") {
        if (
          !data ||
          !["key", "item", "customer", "card"].every((k) => typeof data[k] === "string" && data[k].trim()) ||
          !Number.isSafeInteger(data.amountCents) ||
          data.amountCents <= 0
        )
          return answer({ error: "Enter a customer, item, card, order key and positive whole cents." }, 400)
        const { key, item, customer, card, amountCents } = data
        const { id, status } = await engine.accept({ key, item, customer, card, amountCents })
        return answer({ id, status })
      }
      return missing()
    }
    if (p === "/api/orders") return answer(engine.list())
    if (p === "/api/desk") return answer(engine.desk())
    const order = p.match(/^\/api\/orders\/([^/]+)(\/history)?$/)
    if (order) {
      const o = order[2] ? engine.detail(order[1]) : engine.one(order[1])
      return o ? answer(o) : missing()
    }
    if (Object.hasOwn(files, p)) return new Response(Bun.file(files[p]))
    if (/^\/(shop|orders|desk|order\/[^/]+)?\/?$/.test(p)) return new Response(Bun.file("web/index.html"))
    return missing()
  },
})
live.start()
console.log("Pinwheel is open at", origin)
