import { useState } from "react"
import {
  Activity,
  ArrowUpRight,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Clock3,
  CircleDollarSign,
  ListFilter,
  RotateCcw,
  Search,
  ShoppingBag,
  ShieldCheck,
  TriangleAlert,
  X,
  Wind,
  PackageOpen,
  CircleCheck,
} from "lucide-react"
import { money, review, inDoubt, repaired, type Desk, type Order, type Sample } from "../src/model"
import { Coast } from "./Coast"
import { DisplayKite, Status, age, time, format, count, Modal, OrderDetail, LogIcon, action } from "./ui"

export type View = { d: Desk; offset: number; base: string; shop: () => void; stale: boolean }
const attention = (s: Sample) => s.code === 0 || s.code >= 429 || s.ms > 1000
function Signals({ d, offset, open }: { d: Desk; offset: number; open: (id: string) => void }) {
  const [inspect, set] = useState(false)
  const [filter, setFilter] = useState("All requests")
  const samples = d.samples.filter((s) => d.now - s.time <= 60000)
  const bars = Array.from({ length: 60 }, (_, i) => {
    const start = d.now - 60000 + i * 1000
    const hits = samples.filter((s) => s.time >= start && s.time < start + 1000)
    const state = hits.some((s) => s.code === 503)
      ? "bad"
      : hits.some(attention)
        ? "slow"
        : hits.length
          ? "good"
          : "none"
    return (
      <i
        key={i}
        className={state}
        title={
          time(start + offset) +
          " · " +
          (hits.length
            ? hits.map((h) => h.op + " " + (h.code || "no reply") + " · " + h.ms + " ms").join(" / ")
            : "No samples")
        }
      />
    )
  })
  const latest = [...samples].reverse().find((s) => s.op === "probe")
  const rows = [...samples]
    .reverse()
    .filter((s) => filter === "All requests" || (filter === "Problems" ? attention(s) : s.id))
  return (
    <>
      <button className="signal" aria-label="Open Tollgate response history" onClick={() => set(true)}>
        <div className="bars">{bars}</div>
        <div className="ends">
          <span>60s ago</span>
          <span className="signal-legend">
            {latest
              ? latest.code === 200
                ? "Last check " + latest.ms + " ms"
                : latest.code
                  ? "Last check HTTP " + latest.code
                  : "No reply"
              : "Waiting for check"}{" "}
            <ArrowUpRight />
          </span>
          <span>Now</span>
        </div>
      </button>
      {inspect && (
        <Modal name="Tollgate responses" close={() => set(false)}>
          <div className="guide signals">
            <h2>Tollgate responses</h2>
            <p>Last 60 seconds, newest first. Select a payment request to open its order.</p>
            <div className="bars">{bars}</div>
            <div className="legend">
              {["Normal", "Slow or error", "Unavailable", "No sample"].map((l, i) => (
                <span key={l}>
                  <i className={["good", "slow", "bad", "none"][i]} />
                  {l}
                </span>
              ))}
            </div>
            <div className="tabs">
              {["All requests", "Order requests", "Problems"].map((f) => (
                <button key={f} className={f === filter ? "selected" : ""} onClick={() => setFilter(f)}>
                  {f}
                </button>
              ))}
            </div>
            <div className="results">
              {rows.map((s, i) => (
                <button
                  key={i}
                  disabled={!s.id}
                  className={"response " + (attention(s) ? "problem" : "")}
                  onClick={() => {
                    set(false)
                    open(s.id)
                  }}
                >
                  <time>{time(s.time + offset)}</time>
                  <b>
                    {s.op === "look"
                      ? "Ledger"
                      : s.op === "probe"
                        ? "Probe"
                        : s.op === "refund"
                          ? "Refund"
                          : "Charge"}
                  </b>
                  <span>{s.id || "Health check"}</span>
                  <strong>{s.code || "No reply"}</strong>
                  <span>{s.ms} ms</span>
                </button>
              ))}
              {!rows.length && <p>No matching requests in the last minute.</p>}
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
const filters = [
  "All",
  "Waiting",
  "Paid",
  "Declined",
  "Fixed",
  "In doubt",
  "Refunded",
  "Needs review",
  "Queued",
] as const
type Filter = (typeof filters)[number]
function matches(f: Filter, o: Order, d: Desk) {
  switch (f) {
    case "Waiting":
      return o.status === "working"
    case "Paid":
      return o.status === "paid"
    case "Declined":
      return o.status === "failed"
    case "Fixed":
      return repaired(o)
    case "In doubt":
      return inDoubt(o) > 0
    case "Refunded":
      return !!o.returned.length
    case "Needs review":
      return !!review(o, d.now)
    case "Queued":
      return o.stage === "queued"
    default:
      return true
  }
}
const sum = (items: Order[], fn = (o: Order) => o.amountCents) => items.reduce((s, o) => s + fn(o), 0)
const descriptions: Partial<Record<Filter, string>> = {
  Waiting: "Unfinished payments, oldest first. Queued orders have no charge outstanding.",
  "In doubt":
    "Payments under review for missing or duplicate charges, plus pending refunds. Queued orders are excluded.",
  Refunded: "Extra charges confirmed returned to the original cards.",
  "Needs review": "Contact the customer or Tollgate as advised. Automatic checks continue.",
  Fixed: "Payments recovered after errors, false declines, safe retries and refunded duplicates.",
  Queued: "Saved orders waiting to request payment. No charge outstanding.",
}
function Overview({
  d,
  offset,
  stale,
  filter,
  choose,
  open,
}: View & { filter: Filter; choose: (f: Filter) => void; open: (id: string) => void }) {
  const all = d.orders,
    group = (f: Filter) => all.filter((o) => matches(f, o, d))
  const waiting = group("Waiting"),
    doubtful = group("In doubt"),
    refunded = group("Refunded"),
    manual = group("Needs review"),
    queued = group("Queued")
  const oldest = waiting[waiting.length - 1]
  const totalReturn = refunded.reduce((s, o) => s + o.returned.length, 0)
  const state = stale ? "stale" : d.health
  const [title, desc] = {
    online: [
      "Tollgate is online",
      waiting.length ? "Payments are moving. We’re checking each charge." : "Payments are running smoothly.",
    ],
    offline: ["Tollgate is offline", "New charges are paused. Checks resume automatically."],
    unsteady: ["Tollgate is unsteady", "Some requests are failing or slow. We’re checking the ledger."],
    recovering: [
      "Tollgate is back",
      waiting.length
        ? "Checking payments and working through the queue."
        : "Payments are flowing again. We’re watching for errors.",
    ],
    checking: ["Checking Tollgate", "Testing the connection to our payment provider."],
    stale: ["Connection lost", "Desk updates paused. Reconnecting automatically."],
  }[state]
  const stats = [
    {
      filter: "All",
      text: "Total orders",
      value: String(all.length),
      caption: format(sum(all)) + " ordered",
      icon: ShoppingBag,
      color: "blue",
    },
    {
      filter: "Waiting",
      text: "Waiting",
      value: String(waiting.length),
      caption: oldest ? "Oldest " + age(d.now - oldest.created) : "All clear",
      icon: Clock3,
      color: "amber",
    },
    {
      filter: "In doubt",
      text: "In doubt",
      value: format(sum(all, inDoubt)),
      caption: doubtful.length ? count(doubtful.length, "order") + " to verify" : "No money at risk",
      icon: CircleDollarSign,
      color: "violet",
    },
    {
      filter: "Refunded",
      text: "Refunded",
      value: format(sum(all, (o) => o.amountCents * o.returned.length)),
      caption: count(totalReturn, "extra charge"),
      icon: RotateCcw,
      color: "teal",
    },
    {
      filter: "Needs review",
      text: "Needs review",
      value: String(manual.length),
      caption: manual.length ? "Open for next steps" : "No action needed",
      icon: TriangleAlert,
      color: manual.length ? "red" : "gray",
    },
  ] as const
  return (
    <section className={"overview box weather-" + state}>
      <div className="hero">
        <Coast />
        <div className="health">
          <span className="eyebrow">
            <Activity /> Payment health {d.outage > 0 && !stale && <b> · Down for {age(d.now - d.outage)}</b>}
          </span>
          <h1>
            <span className="pulse" />
            {title}
          </h1>
          <p>{desc}</p>
          <Signals d={d} offset={offset} open={open} />
        </div>
      </div>
      <div className="metrics">
        {stats.map(({ filter: f, text, value, caption, icon: Icon, color }) => (
          <button
            data-step={f}
            key={f}
            onClick={() => choose(f)}
            className={
              "metric " +
              (filter === f && f !== "All" ? "chosen " : "") +
              (manual.length && f === "Needs review" ? "alert" : "")
            }
          >
            <i className={"metric-icon " + color}>
              <Icon />
            </i>
            <div>
              <h3>
                {text}
                <ArrowUpRight />
              </h3>
              <strong className={value.length > 9 ? "long" : ""}>{value}</strong>
              <small>{caption}</small>
            </div>
          </button>
        ))}
      </div>
      {queued.length > 0 && d.outage > 0 && (
        <button className="queue-alert" onClick={() => choose("Queued")}>
          <ShieldCheck />
          {count(queued.length, "order")} safely queued · {format(sum(queued))} not yet requested{" "}
          <ArrowRight />
        </button>
      )}
    </section>
  )
}
function ActivityFeed({ d, offset, open }: { d: Desk; offset: number; open: (id: string) => void }) {
  const [filter, set] = useState("All activity")
  const items = d.feed.filter(
    (e) =>
      filter === "All activity" ||
      (filter === "Issues"
        ? ["warning", "decline"].includes(e.kind)
        : ["fix", "refund", "retry"].includes(e.kind)),
  )
  return (
    <aside className="box events">
      <div className="panel-title">
        <h2>Activity</h2>
        <label className="dropdown">
          <ListFilter />
          {filter}
          <ChevronDown />
          <select aria-label="Filter activity" value={filter} onChange={(e) => set(e.target.value)}>
            {["All activity", "Issues", "Fixes"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="feed">
        {items.map((e) => {
          const o = d.orders.find((o) => o.id === e.id)
          if (!o) return null
          const title =
            e.kind === "warning" && e.title.includes(" · ")
              ? e.title.replace("Charge · HTTP 402", "Checking a decline").replace(" · HTTP ", " error · ")
              : e.title
          return (
            <button key={e.seq} className="log" onClick={() => open(e.id)}>
              <LogIcon kind={e.kind} />
              <div className="log-main">
                <div className="flex spread">
                  <strong>{title}</strong>
                  <time>{time(e.time + offset)}</time>
                </div>
                <p>
                  {o.customer} <span>·</span> {money(o.amountCents)}
                </p>
              </div>
            </button>
          )
        })}
        {!items.length && (
          <div className="empty">
            <div className="quiet">
              <Wind />
            </div>
            <h3>{d.orders.length ? "Nothing here right now" : "All quiet"}</h3>
            <p>
              {d.orders.length
                ? "No matching events in recent activity."
                : "Order updates and payment fixes will appear here."}
            </p>
            {!d.orders.length && (
              <a className="text" href="/?film=1" target="_blank" rel="noopener">
                Watch a Saturday demo <ArrowUpRight />
              </a>
            )}
          </div>
        )}
      </div>
      {items.length > 0 && (
        <div className="foot">
          Showing the latest {filter === "All activity" ? "order activity" : filter.toLowerCase()}
        </div>
      )}
    </aside>
  )
}

export function Dashboard(props: View) {
  const { d, offset, base, shop } = props
  const [filter, setFilter] = useState<Filter>("All"),
    [query, setQuery] = useState(""),
    [id, open] = useState("")
  const [sort, setSort] = useState<"old" | "new" | "amount">("new")
  const [limit, show] = useState(25)
  const choose = (f: Filter) => {
    setFilter(f)
    setQuery("")
    show(25)
    setSort(["Waiting", "In doubt", "Needs review", "Queued"].includes(f) ? "old" : "new")
    if (innerWidth < 800 || innerHeight < 720)
      document.querySelector(".ledger")?.scrollIntoView({ behavior: "smooth" })
  }
  const orders = d.orders.filter(
    (o) =>
      matches(filter, o, d) &&
      [o.id, o.key, o.customer, o.item, o.last4, o.keeper, ...o.returned, ...o.extras]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  )
  if (sort === "old") orders.reverse()
  if (sort === "amount") orders.sort((a, b) => b.amountCents - a.amountCents)
  const tabs = filters.slice(0, 5)
  const help = descriptions[filter]
  const value =
    filter === "In doubt"
      ? sum(orders, inDoubt)
      : filter === "Refunded"
        ? sum(orders, (o) => o.amountCents * o.returned.length)
        : sum(orders)
  return (
    <main className="page desk">
      <Overview {...props} open={open} filter={filter} choose={choose} />
      <div className="panels">
        <section className="box ledger">
          <div className="panel-title">
            <h2>Orders</h2>
            <div className="tools flex">
              <label className="search">
                <Search />
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    show(25)
                  }}
                  placeholder="Search orders"
                  aria-label="Search orders"
                />
                {query && (
                  <button aria-label="Clear search" onClick={() => setQuery("")}>
                    <X />
                  </button>
                )}
              </label>
              <label className="dropdown sort">
                <ListFilter />
                {sort === "new" ? "Newest" : sort === "old" ? "Oldest" : "Amount"}
                <ChevronDown />
                <select
                  aria-label="Sort orders"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as any)}
                >
                  <option value="new">Newest first</option>
                  <option value="old">Oldest first</option>
                  <option value="amount">Highest amount</option>
                </select>
              </label>
            </div>
          </div>
          <div className="tabwrap">
            <div className="tabs">
              {tabs.map((f) => (
                <button
                  data-step={"tab" + f}
                  key={f}
                  className={filter === f ? "selected" : ""}
                  onClick={() => choose(f)}
                >
                  {f}
                  <span>{d.orders.filter((o) => matches(f, o, d)).length}</span>
                </button>
              ))}
              {!tabs.includes(filter) && (
                <button className="selected" onClick={() => choose("All")}>
                  {filter}
                  <X />
                </button>
              )}
            </div>
          </div>
          {(help || filter !== "All" || query) && (
            <div className="explainer">
              <span>
                <b>
                  {count(orders.length, "order")} · {money(value)}
                </b>{" "}
                {help}
              </span>
              <button onClick={() => choose("All")} aria-label="Clear filter">
                <X />
              </button>
            </div>
          )}
          <div className="tr th">
            <span>Customer</span>
            <span>Kite</span>
            <span>Amount</span>
            <span>Payment</span>
            <span>{filter === "Waiting" ? "Waiting" : "Time"}</span>
            <span />
          </div>
          {orders.slice(0, limit).map((o) => {
            const caption = review(o, d.now)
              ? "Needs review"
              : o.extras.length
                ? "Extra charge"
                : o.returned.length
                  ? "Extra refunded"
                  : o.status === "paid"
                    ? o.fixed
                    : ""
            return (
              <button
                key={o.id}
                className="tr order"
                title={action(o, d)}
                data-step={base && o.key.startsWith("morning-shop-") ? "lena" : "row" + o.key}
                onClick={() => open(o.id)}
              >
                <div>
                  <b>{o.customer}</b>
                  <small className="mono">{o.id}</small>
                </div>
                <div className="product-cell">
                  <DisplayKite name={o.item} />
                  <span>{o.item}</span>
                </div>
                <span className="money">{money(o.amountCents)}</span>
                <div>
                  <Status o={o} />
                  {caption && <small className={review(o, d.now) ? "error" : "fix"}>{caption}</small>}
                </div>
                <div className="when">
                  {o.status === "working" ? (
                    <>
                      <b>{age(d.now - o.created)}</b>
                      <small>waiting</small>
                    </>
                  ) : (
                    <time title={new Date(o.created + offset).toLocaleString()}>
                      {time(o.created + offset)}
                    </time>
                  )}
                </div>
                <ChevronRight />
              </button>
            )
          })}
          {!orders.length && (
            <div className="empty">
              <div className="quiet">
                {!d.orders.length ? <PackageOpen /> : query ? <Search /> : <CircleCheck />}
              </div>
              <h3>
                {!d.orders.length
                  ? "Ready for the first order"
                  : query
                    ? "No matching orders"
                    : filter === "Waiting"
                      ? "No one is waiting"
                      : filter === "Needs review"
                        ? "Nothing needs a person"
                        : "No orders in this view"}
              </h3>
              <p>
                {!d.orders.length
                  ? "Orders from the kite shop will appear here automatically."
                  : "Try another view or come back later."}
              </p>
              {!d.orders.length ? (
                <button onClick={shop} className="primary">
                  Visit kite shop <ArrowRight />
                </button>
              ) : (
                <button className="text" onClick={() => choose("All")}>
                  Show all orders
                </button>
              )}
            </div>
          )}
          {orders.length > limit && (
            <button className="more" onClick={() => show(limit + 50)}>
              Show more orders <ChevronDown />
            </button>
          )}
        </section>
        <ActivityFeed d={d} offset={offset} open={open} />
      </div>
      {id && <OrderDetail key={id} id={id} desk={d} base={base} offset={offset} close={() => open("")} />}
    </main>
  )
}
