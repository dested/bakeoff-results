import { useState } from "react"
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  CircleX,
  Clock3,
  CreditCard,
  Search,
  ShoppingBag,
  Wind,
  ShieldCheck,
} from "lucide-react"
import type { Desk, Input } from "../src/model"
import { money } from "../src/model"
import { products } from "../src/products"
import { Coast, Kite } from "./Coast"
import { format, Modal, CopyId, DisplayKite, Status } from "./ui"

type ShopProps = {
  go: (path: string) => void
  d: Desk
  offset: number
  receipt: string
  base: string
  mine: string[]
  pending: Input | null
  buy: (input: Input) => void
  stale: boolean
}
export function Shop({ go, d, receipt, base, mine, pending, buy, stale, offset }: ShopProps) {
  const [product, select] = useState(-1)
  const current = products[product]
  const [name, setName] = useState("")
  const [card, setCard] = useState("4242424242424242")
  const [lookup, find] = useState("")
  const close = () => {
    select(-1)
    setName("")
    setCard("4242424242424242")
  }
  if (receipt === "mine") {
    const orders = d.orders.filter((o) => mine.includes(o.id))
    return (
      <main className="page my">
        <div className="box">
          <div className="panel-title">
            <h2>My orders</h2>
            <button className="text" onClick={() => go("/shop")}>
              Kite shop <ArrowRight />
            </button>
          </div>
          <p>Orders placed from this browser. You can also look up an order by its ID.</p>
          <form
            className="lookup flex"
            onSubmit={(e) => {
              e.preventDefault()
              go("/order/" + encodeURIComponent(lookup.toUpperCase().trim()))
            }}
          >
            <label className="search">
              <Search />
              <input
                required
                placeholder="Enter order ID"
                value={lookup}
                onChange={(e) => find(e.target.value)}
              />
            </label>
            <button className="primary">Look up</button>
          </form>
          {orders.map((o) => (
            <button
              data-step="receipt"
              className="my-row flex"
              key={o.id}
              onClick={() => go("/order/" + o.id)}
            >
              <DisplayKite name={o.item} />
              <div>
                <strong>{o.item}</strong>
                <small>
                  {o.id} · {new Date(o.created + offset).toLocaleDateString()}
                </small>
              </div>
              <span className="money">{money(o.amountCents)}</span>
              <Status o={o} />
              <ChevronRight />
            </button>
          ))}
          {!orders.length && (
            <div className="empty">
              <ShoppingBag />
              <h3>No orders on this device yet</h3>
              <button className="primary" onClick={() => go("/shop")}>
                Explore kites <ArrowRight />
              </button>
            </div>
          )}
        </div>
      </main>
    )
  }
  if (receipt) {
    const o = d.orders.find((o) => o.id === receipt)
    return (
      <main className="page receipt">
        <div className="box">
          <div className="hero">
            <Coast />
          </div>
          <div className="receipt-body">
            {o ? (
              <>
                <div className={"seal " + o.status}>
                  {o.status === "paid" ? <CheckCircle2 /> : o.status === "failed" ? <CircleX /> : <Clock3 />}
                </div>
                <span className="eyebrow">
                  {o.status === "paid"
                    ? "Payment confirmed"
                    : o.status === "failed"
                      ? "Payment declined"
                      : "Checking payment"}
                </span>
                <h1>
                  {o.status === "paid"
                    ? "Your kite is paid for!"
                    : o.status === "failed"
                      ? "No money taken"
                      : "We have your order"}
                </h1>
                <p aria-live="polite">{o.message}</p>
                {stale && <p className="attention">Connection lost. We’ll update when you’re back online.</p>}
                <div className="receipt-info">
                  <div className="flex spread">
                    <span>Order for {o.customer}</span>
                    <CopyId id={o.id} />
                  </div>
                  <div className="flex item">
                    <DisplayKite name={o.item} />
                    <strong>{o.item}</strong>
                    <span className="money">{money(o.amountCents)}</span>
                  </div>
                  <div className="flex spread">
                    <span>Card •••• {o.last4}</span>
                    <Status o={o} />
                  </div>
                </div>
                <small>This page updates automatically. Find it anytime in My orders.</small>
              </>
            ) : (
              <>
                <h2>Order not found</h2>
                <p>Check your order ID. You can look it up in My orders.</p>
              </>
            )}
            <div className="receipt-links flex">
              <button onClick={() => go("/orders")} className="text">
                <ArrowLeft /> My orders
              </button>
              <button onClick={() => go("/shop")} className="text">
                Kite shop <ArrowRight />
              </button>
            </div>
          </div>
        </div>
      </main>
    )
  }
  return (
    <main className="page shop">
      <div className="box hero">
        <Coast />
        <div className="health">
          <span className="eyebrow">
            <Wind /> Pinwheel kite shop
          </span>
          <h1>Made for the breeze.</h1>
          <p>Four easy flyers. Line and winder included.</p>
        </div>
      </div>
      <div className="shop-heading flex spread">
        <h2>Choose your kite</h2>
        <span>Free shipping on every kite</span>
      </div>
      <section className="products">
        {products.map((p, i) => (
          <button
            className={"box product p" + i}
            key={p.name}
            onClick={() => select(i)}
            data-step={"buy" + i}
          >
            <div className="illustration">
              <Kite index={i} />
            </div>
            <div className="product-label">
              <div className="flex spread">
                <h3>{p.name}</h3>
                <strong>{format(p.amountCents)}</strong>
              </div>
              <p>
                {p.size} {p.type.toLowerCase()} · {p.wind}
              </p>
              <span className="primary">
                Order kite <ArrowRight />
              </span>
            </div>
          </button>
        ))}
      </section>
      {current && (
        <Modal close={close} name="Checkout">
          <div className={"checkout p" + product}>
            <div className="checkout-item flex">
              <div className="illustration">
                <Kite index={product} />
              </div>
              <div>
                <span className="eyebrow">Your kite</span>
                <h2>{current.name}</h2>
                <p>{current.info}</p>
              </div>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (pending || !name.trim() || !card.trim()) return
                buy({
                  customer: name.trim(),
                  card,
                  item: current.name,
                  amountCents: current.amountCents,
                  key: base ? "morning-shop-" + crypto.randomUUID() : crypto.randomUUID(),
                })
                close()
              }}
            >
              <label>
                Your name
                <input
                  maxLength={100}
                  placeholder="First and last name"
                  value={name}
                  autoComplete="name"
                  data-step="name"
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </label>
              <label>
                Test card
                <div className="payment">
                  <CreditCard />
                  <select data-step="card" value={card} onChange={(e) => setCard(e.target.value)}>
                    <option value="4242424242424242">Visa ending 4242</option>
                    <option value="5555555555554444">Mastercard ending 4444</option>
                    <option value="4000000000000000">Declined card ending 0000</option>
                  </select>
                </div>
              </label>
              <small>Demo checkout · No real money will be taken.</small>
              <div className="total flex spread">
                <span>Total with free shipping</span>
                <strong>{money(current.amountCents)}</strong>
              </div>
              <button data-step="submit" className="primary" disabled={!name.trim() || !!pending}>
                Place order · {money(current.amountCents)} <ArrowRight />
              </button>
              <p className="assurance">
                <ShieldCheck /> Safe to press twice. You’ll get one order.
              </p>
            </form>
          </div>
        </Modal>
      )}
    </main>
  )
}
