// What people read. One place, so the shop, the desk and the API always say the same thing.
import type { OrderRow } from './store'
import type { Engine } from './engine'
import { finalAt } from './engine'

export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`

/** Where an order stands, for people. */
export type Stand = {
  /** Short label for the desk. */
  label: string
  /** paid, failed, doubt (money may have been taken), waiting (nothing taken yet), asking (request in flight). */
  kind: 'paid' | 'failed' | 'doubt' | 'waiting' | 'asking'
  message: string
  /** When we expect to know, if we don't yet. */
  knowBy: number | null
}

const KITES = ['Sky Ribbon', 'Red Comet', 'Box Lantern', 'Delta Swift', 'Paper Crane', 'Storm Rider']

export function describe(e: Engine, o: OrderRow): Stand {
  const amount = money(o.amount)
  const kite = o.item
  // Our own kites get "your kite"; anything else just "your order".
  const packed = KITES.some((k) => o.item.startsWith(k)) ? 'Your kite is being packed.' : "It's being packed." 
  if (o.status === 'paid') {
    const extra = e.chargesOf(o.id).filter((c) => c.id !== o.kept_charge && !c.kept)
    const owed = extra.filter((c) => c.status !== 'refunded')
    if (extra.length > 0 && owed.length > 0) {
      return {
        label: 'Paid · refund on its way',
        kind: 'paid',
        message: `Paid: ${amount} for your ${kite}. Our card company, Tollgate, charged your card ${extra.length + 1 === 2 ? 'twice' : `${extra.length + 1} times`} by mistake, so we are sending the extra ${money(owed.reduce((s, c) => s + c.amount, 0))} back to you now. ${packed}`,
        knowBy: null,
      }
    }
    if (extra.length > 0) {
      return {
        label: 'Paid · extra refunded',
        kind: 'paid',
        message: `Paid: ${amount} for your ${kite}. Our card company, Tollgate, charged your card ${extra.length + 1 === 2 ? 'twice' : `${extra.length + 1} times`} by mistake; we have sent the extra ${money(extra.reduce((s, c) => s + c.amount, 0))} back to your card. It can take a few days to show on your statement. ${packed}`,
        knowBy: null,
      }
    }
    // "Once" only when we know: until the books are final, Tollgate might still turn out to have taken it twice.
    if (o.phase !== 'settled') return { label: 'Paid', kind: 'paid', message: `Paid: we took ${amount} for your ${kite}. ${packed}`, knowBy: null }
    return { label: 'Paid', kind: 'paid', message: `Paid: we took ${amount} for your ${kite}, once. ${packed}`, knowBy: null }
  }
  if (o.status === 'failed') {
    return {
      label: 'Declined',
      kind: 'failed',
      message: `Your card was declined, and nothing was taken. If you'd like to try another card, you can place the order again.`,
      knowBy: null,
    }
  }
  const a = e.lastAttempt(o.id)
  const down = e.health === 'down'
  const now = Date.now()
  if (!a) {
    if (down)
      return {
        label: 'Waiting for Tollgate',
        kind: 'waiting',
        message: `Your order is saved. Our card company, Tollgate, is down right now, so we haven't asked for your ${amount} yet. We'll take it the moment Tollgate is back and this page will say so. There is nothing you need to do, and no need to order again.`,
        knowBy: null,
      }
    return { label: 'Asking Tollgate', kind: 'asking', message: `Your order is saved. We're asking our card company, Tollgate, for ${amount} now.`, knowBy: null }
  }
  if (a.outcome === null) {
    // A request in flight only counts as doubt once it is slower than a normal answer.
    return { label: 'Asking Tollgate', kind: now - a.sent_at > 2_500 ? 'doubt' : 'asking', message: `Your order is saved. We've asked our card company, Tollgate, for ${amount} and are waiting for its answer.`, knowBy: null }
  }
  if (a.outcome === 'declined') {
    const by = finalAt(a)
    const secs = Math.max(1, Math.ceil((by - now) / 1000))
    return {
      label: 'Declined? Checking',
      kind: 'doubt',
      message: down
        ? `Tollgate says your card was declined, but it is sometimes wrong, and it has gone down before we could check. We won't tell you it failed until we're sure nothing was taken. Your order is saved; please don't order again yet.`
        : `Tollgate says your card was declined. It is sometimes wrong, so we're checking its books to be sure nothing was taken. We'll know in about ${secs} second${secs === 1 ? '' : 's'}; please don't order again yet.`,
      knowBy: by,
    }
  }
  if (a.outcome === 'busy' || a.outcome === 'down' || a.outcome === 'unreachable') {
    if (down)
      return {
        label: 'Waiting for Tollgate',
        kind: 'waiting',
        message: `Your order is saved. Our card company, Tollgate, is down right now. Nothing has been taken yet; we'll take ${amount} the moment it's back, and only once. There is nothing you need to do, and no need to order again.`,
        knowBy: null,
      }
    return {
      label: 'Trying again',
      kind: 'waiting',
      message:
        a.outcome === 'busy'
          ? `Your order is saved. Tollgate, our card company, was too busy to take payment just now, and nothing was taken. We're asking again; there is nothing you need to do.`
          : `Your order is saved. Tollgate, our card company, said it was unavailable, so nothing was taken. We're asking again; there is nothing you need to do, and no need to order again.`,
      knowBy: null,
    }
  }
  // error, silent, broken, lost: unknown.
  const by = finalAt(a)
  const secs = Math.max(1, Math.ceil((by - now) / 1000))
  if (down)
    return {
      label: 'Unknown · Tollgate down',
      kind: 'doubt',
      message: `Your order is saved. Our card company, Tollgate, stopped answering while taking your ${amount}, and it is down right now, so nobody knows yet whether the money was taken. When it's back we will read its books before doing anything, so you can't be charged twice. This page will update by itself; please don't order again.`,
      knowBy: null,
    }
  return {
    label: 'Unknown · checking',
    kind: 'doubt',
    message:
      now < by
        ? `Your order is saved. Tollgate didn't give us a clear answer, so we don't know yet whether your ${amount} was taken. We won't ask again until we're sure it wasn't, so you can't be charged twice. We'll know in about ${secs} second${secs === 1 ? '' : 's'}; please don't order again.`
        : `Your order is saved. Tollgate didn't give us a clear answer, so we're reading its books to see whether your ${amount} was taken. You can't be charged twice, and this page will update by itself; please don't order again.`,
    knowBy: by,
  }
}
