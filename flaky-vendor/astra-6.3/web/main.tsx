import { useState, useEffect, useRef } from "react"
import { createRoot } from "react-dom/client"
import { LayoutDashboard, ShoppingBag, Package, CircleHelp, Volume2, VolumeX } from "lucide-react"
import type { Desk, Input } from "../src/model"
import { Dashboard } from "./Desk"
import { Shop } from "./Shop"
import { Help, time } from "./ui"
import { grain } from "./Coast"
import { sound, playFilm } from "./sound"
const film = new URLSearchParams(location.search).get("film") === "1"
const load = (name: string, def: any) =>
  film ? def : (JSON.parse(localStorage.getItem("pinwheel-" + name) ?? "null") ?? def)
const save = (name: string, data: any) => {
  if (!film) localStorage.setItem("pinwheel-" + name, JSON.stringify(data))
}
const root = createRoot(document.getElementById("root")!)
grain()
function App({ base }: { base: string }) {
  const [d, set] = useState<Desk>()
  // Checkout and the periodic refresh can return out of order.
  const show = (value: Desk) => set((prior) => (prior && prior.now > value.now ? prior : value))
  const [path, to] = useState(film ? "/" : location.pathname.replace(/\/$/, "") || "/")
  const [stale, fail] = useState(false)
  const [audio, mute] = useState(film)
  const [help, toggle] = useState(false)
  const [mine, remember] = useState<string[]>(() => load("orders", []))
  const [pending, send] = useState<Input | null>(() => load("pending", null))
  const [problem, warn] = useState(false)
  const [started, start] = useState(false)
  const offset = useRef(0)
  const submitting = useRef(false)
  const go = (url: string, replace = false) => {
    if (!film) history[replace ? "replaceState" : "pushState"](null, "", url)
    to(url)
    window.scrollTo({ top: 0, behavior: "instant" })
  }
  function buy(order: Input) {
    if (pending || submitting.current) return
    submitting.current = true
    save("pending", order)
    send(order)
  }
  useEffect(() => {
    const nav = () => to(location.pathname)
    window.addEventListener("popstate", nav)
    let alive = true,
      timer: number
    const poll = async () => {
      try {
        const res = await fetch(base + "/api/desk", { signal: AbortSignal.timeout(3000) })
        if (!res.ok) throw Error()
        const value: Desk = await res.json()
        if (film) offset.current = new Date(2026, 5, 13, 10, 24).getTime() - value.since
        if (alive) {
          show(value)
          fail(false)
          sound.update(value)
        }
      } catch {
        if (alive) fail(true)
      }
      if (alive) timer = window.setTimeout(poll, film ? 440 : 850)
    }
    poll()
    return () => {
      alive = false
      clearTimeout(timer)
      window.removeEventListener("popstate", nav)
    }
  }, [])
  useEffect(() => {
    if (!pending) return
    let done = false,
      timer: number
    async function submit() {
      try {
        const r = await fetch(base + "/api/orders", {
          method: "POST",
          body: JSON.stringify(pending),
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(4000),
        })
        if (!r.ok) throw Error()
        const { id } = await r.json()
        const response = await fetch(base + "/api/desk", { signal: AbortSignal.timeout(4000) })
        if (!response.ok) throw Error()
        const desk = await response.json()
        if (done) return
        const ids = [id, ...new Set([...mine, ...load("orders", [])])].filter((x, i, l) => l.indexOf(x) === i)
        save("orders", ids)
        remember(ids)
        save("pending", null)
        send(null)
        warn(false)
        show(desk)
        submitting.current = false
        go("/order/" + id)
      } catch {
        if (!done) {
          warn(true)
          timer = window.setTimeout(submit, 1600)
        }
      }
    }
    submit()
    return () => {
      done = true
      clearTimeout(timer)
    }
  }, [pending])
  useEffect(() => {
    sound.enable(audio)
  }, [audio])
  useEffect(() => {
    if (film && d && !started) {
      start(true)
      playFilm()
    }
  }, [d, started])
  const page = path.startsWith("/shop") ? 1 : path.startsWith("/order") ? 2 : 0
  useEffect(() => {
    document.title = ["Order desk", "Kite shop", "My orders"][page] + " · Pinwheel"
  }, [page])
  const date = d ? new Date(d.now + offset.current) : new Date()
  const links = [
    ["Order desk", "/", LayoutDashboard],
    ["Kite shop", "/shop", ShoppingBag],
    ["My orders", "/orders", Package],
  ] as const
  return (
    <>
      <header>
        <div className="header page">
          <button className="logo" onClick={() => go("/")}>
            <img src="/icon.svg" alt="" />
            Pinwheel
          </button>
          <nav>
            {links.map(([label, url, Icon], i) => (
              <button
                key={url}
                data-step={"nav" + i}
                onClick={() => go(url)}
                className={page === i ? "current" : ""}
              >
                <Icon />
                {label}
              </button>
            ))}
          </nav>
          <div className="right flex">
            {film && <span className="demo">Saturday demo</span>}
            <span className={"live " + (stale ? "lost" : "")}>
              <i />
              {stale ? "Offline" : "Live"}
            </span>
            <span className="today">
              {date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
            </span>
            <time>{time(+date)}</time>
            <button
              className="btn-icon"
              onClick={() => mute((a) => !a)}
              aria-label={audio ? "Mute sound" : "Enable sound"}
              title={audio ? "Mute sound" : "Enable sound"}
            >
              {audio ? <Volume2 /> : <VolumeX />}
            </button>
            <button
              className="btn-icon"
              onClick={() => toggle(true)}
              title="Desk guide"
              aria-label="Desk guide"
            >
              <CircleHelp />
            </button>
          </div>
        </div>
      </header>
      {d ? (
        page === 0 ? (
          <Dashboard d={d} offset={offset.current} stale={stale} base={base} shop={() => go("/shop")} />
        ) : (
          <Shop
            key={path}
            d={d}
            go={go}
            mine={mine}
            offset={offset.current}
            receipt={path === "/orders" ? "mine" : path.split("/")[2] || ""}
            base={base}
            pending={pending}
            buy={buy}
            stale={stale}
          />
        )
      ) : (
        <div className="loading">{stale ? "Reconnecting to Pinwheel…" : "Opening Pinwheel…"}</div>
      )}
      {pending && (
        <div className="submitting" role="alert">
          {problem
            ? "Waiting for a connection. We’ll keep trying with the same order. No need to press again."
            : "Saving your order…"}
        </div>
      )}
      {help && <Help close={() => toggle(false)} />}
    </>
  )
}
async function boot() {
  const base = film ? "/demo/" + (await (await fetch("/demo", { method: "POST" })).json()).id : ""
  root.render(<App base={base} />)
}
boot()
