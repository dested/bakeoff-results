import React, { useEffect, useState, useRef } from "react"
import {
  BadgeCheck,
  Check,
  CircleCheck,
  CircleX,
  Clock3,
  Copy,
  Hourglass,
  X,
  Undo2,
  TriangleAlert,
  ShieldCheck,
  ShoppingBag,
  Radio,
  ArrowUpRight,
  ArrowDownLeft,
  RefreshCcw,
  Search,
  Info,
  RotateCcw,
} from "lucide-react"
import type { Order, Entry, Desk } from "../src/model"
import { money, review } from "../src/model"
import { products } from "../src/products"
import { Kite } from "./Coast"
export const format = (c: number) => money(c).replace(/\.00$/, "")
export const count = (n: number, noun: string) => n + " " + noun + (n === 1 ? "" : "s")
export const time = (t: number) => new Date(t).toLocaleTimeString("en-GB")
export const age = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000)),
    m = Math.floor(s / 60),
    h = Math.floor(m / 60)
  return h > 23
    ? Math.floor(h / 24) + "d " + (h % 24) + "h"
    : h
      ? h + "h " + (m % 60) + "m"
      : m
        ? m + "m " + (s % 60) + "s"
        : s + "s"
}
export const orderState = (o: Order) =>
  o.status === "failed"
    ? "Declined"
    : o.status === "paid"
      ? "Paid"
      : o.extras.length
        ? "Refunding"
        : o.stage === "queued"
          ? "Queued"
          : o.keeper
            ? "Final check"
            : o.decline
              ? "Verifying"
              : o.code === null && o.flight === "charge"
                ? "Processing"
                : "Checking"
export function Status({ o }: { o: Order }) {
  const Icon =
    o.status === "paid"
      ? CircleCheck
      : o.status === "failed"
        ? CircleX
        : o.extras.length
          ? Undo2
          : o.stage === "queued"
            ? Hourglass
            : Clock3
  return (
    <span className={"state " + o.status}>
      <Icon />
      {orderState(o)}
    </span>
  )
}
export function DisplayKite({ name }: { name: string }) {
  const i = products.findIndex((p) => p.name === name)
  return (
    <span className="kite-icon">
      <Kite mini index={Math.max(i, 0)} />
    </span>
  )
}
export function CopyId({ id }: { id: string }) {
  const [copied, set] = useState(false)
  return (
    <button
      className="copy mono"
      title="Copy order ID"
      onClick={async () => {
        await navigator.clipboard.writeText(id)
        set(true)
        setTimeout(() => set(false), 1600)
      }}
    >
      {id} {copied ? <Check /> : <Copy />}
    </button>
  )
}
export function LogIcon({ kind }: { kind: string }) {
  const [Icon, tone] = (
    {
      new: [ShoppingBag, "blue"],
      paid: [CircleCheck, "green"],
      decline: [CircleX, "red"],
      warning: [TriangleAlert, "amber"],
      refund: [Undo2, "teal"],
      retry: [RefreshCcw, "blue"],
      fix: [ShieldCheck, "teal"],
      send: [ArrowUpRight, "gray"],
      reply: [ArrowDownLeft, "gray"],
      event: [Radio, "violet"],
      check: [Search, "green"],
      info: [Info, "blue"],
    } as any
  )[kind] ?? [Info, "gray"]
  return (
    <span className={"log-icon " + tone}>
      <Icon />
    </span>
  )
}
export function Modal({
  children,
  close,
  side = false,
  name,
}: {
  children: React.ReactNode
  close: () => void
  side?: boolean
  name: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    document.body.style.overflow = "hidden"
    return () => {
      dialog.close()
      document.body.style.overflow = ""
    }
  }, [])
  return (
    <dialog
      aria-label={name}
      ref={ref}
      className={side ? "drawer" : "modal"}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="sheet">
        <button className="close btn-icon" onClick={close} aria-label="Close" data-step="close">
          <X />
        </button>
        {children}
      </div>
    </dialog>
  )
}
export function Help({ close }: { close: () => void }) {
  return (
    <Modal close={close} name="Desk guide">
      <div className="guide">
        <h2>Reading the desk</h2>
        <p>
          Choose any total to see its orders. Select an order for the customer’s message and the complete
          payment history.
        </p>
        <h3>
          <Clock3 /> Waiting
        </h3>
        <p>
          Queued orders have no charge in flight. Checking means money may have moved. We wait at least eight
          seconds and check the ledger before retrying a charge or confirming a refusal.
        </p>
        <h3>
          <Search /> In doubt
        </h3>
        <p>
          One order value for each payment still being checked, including checks for a second debit. For a
          known duplicate, we count only the outstanding return. Queued orders add nothing.
        </p>
        <h3>
          <RotateCcw /> Refunds and fixes
        </h3>
        <p>
          Refunded totals only confirmed returns. Fixed also includes false declines, payments found after
          errors, and safe retries. Banks can take a few days to show returns.
        </p>
        <h3>
          <TriangleAlert /> Needs review
        </h3>
        <p>
          Look here after a minute of waiting, repeated attempts, a delayed refund or conflicting evidence.
          Open the order for guidance. Checks continue automatically. Never charge the card by hand.
        </p>
        <h3>
          <BadgeCheck /> Payment health
        </h3>
        <p>
          We check Tollgate every second, alongside real requests. Click the strip for individual results. An
          outage pauses new charges until a check succeeds. Times use your local clock. Amounts are in USD.
        </p>
      </div>
    </Modal>
  )
}
export function action(o: Order, d: Desk) {
  const offline = d.health === "offline"
  if (o.extras.length)
    return offline
      ? "Refund queued · waiting for Tollgate"
      : "Returning " + money(o.extras.length * o.amountCents) + " to the card"
  if (o.status === "paid")
    return o.stage === "audit" ? "Paid · automatic final check pending" : "Ready to fulfil"
  if (o.status === "failed") return "No charge · customer can use another card"
  if (o.stage === "queued")
    return offline ? "Payment paused until Tollgate returns" : "We’ll request payment automatically"
  if (offline) return "Check the ledger when Tollgate returns"
  if (o.flight === "charge") return "Waiting for a reply from Tollgate"
  if (o.flight === "look") return "Checking Tollgate’s ledger"
  return (
    "Next ledger check " + (o.next > d.now ? "in " + Math.ceil((o.next - d.now) / 1000) + "s" : "scheduled")
  )
}
export type History = { order: Order; timeline: Entry[] }
export function OrderDetail({
  id,
  desk,
  close,
  base,
  offset,
}: {
  id: string
  desk: Desk
  close: () => void
  base: string
  offset: number
}) {
  const [data, setData] = useState<History>()
  const [error, setError] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const summary = desk.orders.find((o) => o.id === id)
  useEffect(() => {
    let gone = false
    const poll = async () => {
      try {
        const r = await fetch(base + "/api/orders/" + id + "/history", { signal: AbortSignal.timeout(4500) })
        if (!r.ok) throw Error()
        const result = await r.json()
        if (!gone) {
          setData((old) => (old && old.timeline.length > result.timeline.length ? old : result))
          setError(false)
        }
      } catch {
        if (!gone) setError(true)
      }
    }
    poll()
    const timer = setInterval(poll, 850)
    return () => {
      gone = true
      clearInterval(timer)
    }
  }, [id, base])
  const o = summary && summary.updated > (data?.order.updated || 0) ? summary : (data?.order ?? summary)
  if (!o) return null
  const warning = review(o, desk.now)
  return (
    <Modal side name={"Order " + o.id} close={close}>
      <div className="detail-heading">
        <span className="eyebrow">Order details</span>
        <CopyId id={o.id} />
      </div>
      <div className="detail-scroll">
        <div className="detail-summary">
          <div className="flex spread">
            <h2>{o.customer}</h2>
            <Status o={o} />
          </div>
          <div className="flex item">
            <DisplayKite name={o.item} />
            <strong>{o.item}</strong>
            <span className="money">{money(o.amountCents)}</span>
          </div>
          <div className="flex spread meta">
            <span>Card •••• {o.last4}</span>
            <span>
              {new Date(o.created + offset).toLocaleDateString("en-US", { month: "short", day: "numeric" })} ·{" "}
              {time(o.created + offset)}
            </span>
          </div>
          <div className={"next " + o.status}>
            <strong>{action(o, desk)}</strong>
            {o.keeper && (
              <div>
                Keeping {money(o.amountCents)} on {o.keeper}
              </div>
            )}
            {o.returned.length > 0 && (
              <div>
                Refunded {money(o.returned.length * o.amountCents)} on {o.returned.join(", ")}
              </div>
            )}
            {o.fixed && <div>{o.fixed}</div>}
            {o.status === "working" && (
              <div>
                Waiting {age(desk.now - o.created)} ·{" "}
                {o.stage === "queued"
                  ? "No charge outstanding"
                  : o.extras.length
                    ? "Extra payment found"
                    : o.keeper
                      ? "Checking for a duplicate"
                      : "Payment not yet verified"}
              </div>
            )}
          </div>
          {warning && (
            <p className="attention">{warning} Automatic checks continue. Don’t charge manually.</p>
          )}
          <div className="customer-note">
            <span className="eyebrow">What the customer sees</span>
            <p>{o.message}</p>
          </div>
          <details className="reference">
            <summary>Order key</summary>
            <code>{o.key}</code>
          </details>
        </div>
        <div className="timeline-head flex spread">
          <h3>Order history</h3>
          <button className="text" onClick={() => setExpanded(!expanded)}>
            {expanded ? "Hide data" : "Show all data"}
          </button>
        </div>
        {error && <p className="attention">History unavailable. Retrying…</p>}
        <div className="timeline">
          {data?.timeline.map((e) => (
            <div className="log" key={e.seq}>
              <LogIcon kind={e.kind} />
              <div className="log-main">
                <div className="flex spread">
                  <strong>{e.title}</strong>
                  <time title={new Date(e.time + offset).toISOString()}>
                    {time(e.time + offset)}.{String(e.time % 1000).padStart(3, "0")}
                  </time>
                </div>
                <p>{e.detail}</p>
                {e.raw && (
                  <details open={expanded || undefined} key={String(expanded)}>
                    <summary>View data</summary>
                    <pre>{JSON.stringify(JSON.parse(e.raw), null, 2)}</pre>
                  </details>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  )
}
