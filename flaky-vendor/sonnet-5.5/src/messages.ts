// The sentences. What the person reads, and what a person on the phone reads. Plain, specific, never alarmed, never wrong.
import { money, type Order } from './types'

export function cardEnd(card: string) {
  const d = card.replace(/\D/g, '')
  return d.length >= 4 ? d.slice(-4) : card.slice(-4)
}

/** What the person reads. Terminal states come from what is on disk (order.pub); the rest from how things stand now. */
export function customerMessage(o: Order, gateOpen: boolean): string {
  const p = o.pub
  if (p.status === 'paid') {
    const base = `Paid — thank you. ${money(o.amountCents)} for your ${o.item}; we're packing it now.`
    if (p.dupCents > 0) {
      if (p.returnedCents >= p.dupCents) return `${base} Our payment company charged your card twice by mistake; the extra ${money(p.dupCents)} has been sent back to you. You have paid for one kite only.`
      return `${base} Our payment company charged your card twice by mistake; we've asked for the extra ${money(p.dupCents)} back and it is on its way to you. You are paying for one kite only.`
    }
    return base
  }
  if (p.status === 'failed') {
    return `Not paid: your card was refused, so nothing has been charged and the order is cancelled. If you still want the kite, please try another card — it starts a fresh order.`
  }
  // The decision has been made but is not yet on disk (a few milliseconds): say nothing that could turn out untrue.
  if (o.status !== 'working') return `We have your order and are confirming the last details of your payment. This page updates by itself.`
  const why = o.inflight === 'charge' ? 'sending' : o.unsure ? 'unsure' : !gateOpen ? 'gate' : o.why
  switch (why) {
    case 'sending':
      return `We have your order and are taking your payment now. This usually takes a few seconds, and there is nothing for you to press or do.`
    case 'unsure':
      return gateOpen
        ? `Not paid yet, and we don't know yet whether your card was charged: we asked for the payment but the answer didn't come back. We are checking with our payment company and will not charge you a second time. This page will say the moment we know. There is no need to order again.`
        : `Not paid yet, and we don't know yet whether your card was charged: we asked for the payment but the answer didn't come back, and our payment company isn't answering right now. As soon as it does we will check, and we will not charge you a second time. Your order is safe, this page will update by itself, and there is no need to order again.`
    case 'gate':
      return `Not paid yet. Our payment company isn't answering right now, so your order is waiting its turn. Nothing has been charged. We keep trying on our own and this page will update the moment it's settled. There is no need to order again.`
    case 'busy':
      return `Not paid yet. Our payment company is busy, so we're giving it a moment before we try again. Nothing has been charged. No need to do anything.`
    case 'retry':
      return `Not paid yet. We checked with our payment company and nothing was charged, so we're taking your payment again — just once.`
    default:
      return `We have your order and are about to take your payment. Nothing has been charged yet, and there is nothing for you to press or do.`
  }
}

export function describeSeen(list: { id: string; cents: number; status: string }[]): string {
  if (!list.length) return 'nothing for this order'
  return list.map((c) => `${c.id} ${money(c.cents)} ${c.status}`).join(', ')
}

export const clock = (ms: number) => new Date(ms).toISOString().slice(11, 19)
