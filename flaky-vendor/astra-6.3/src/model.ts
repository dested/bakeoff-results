export type Input = { key: string; customer: string; item: string; amountCents: number; card: string }
export type Status = "working" | "paid" | "failed"
export type Stage = "queued" | "verify" | "return" | "audit" | "done"
export type Order = Omit<Input, "card"> & {
  id: string
  created: number
  updated: number
  settled: number
  last4: string
  status: Status
  stage: Stage
  message: string
  tries: number
  reads: number
  misses: number
  refunds: number
  next: number
  started: number
  safe: number
  code: number | null
  decline: boolean
  interrupted: boolean
  keeper: string
  extras: string[]
  returned: string[]
  issue: string
  flight: null | "charge" | "look" | "refund"
  lastReply: string
  fixed: string
}
export type Internal = Order & { card: string }
export type Entry = {
  seq: number
  id: string
  time: number
  kind: string
  title: string
  detail: string
  raw?: string
}
export type Sample = { time: number; start: number; id: string; op: string; code: number; ms: number }
export type Desk = {
  now: number
  orders: Order[]
  feed: Entry[]
  health: "online" | "offline" | "unsteady" | "checking" | "recovering"
  samples: Sample[]
  since: number
  outage: number
  lastOutage: number
}
export const money = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
export function review(o: Order, now: number) {
  if (o.issue) return o.issue
  if (o.extras.length && now - o.created > 45000) return "Check the outstanding refund with Tollgate."
  if (o.status === "working" && now - o.created >= 60000)
    return "Waiting over a minute. Contact the customer with an update."
  if (o.tries >= 4 && o.status === "working") return "Repeated empty checks. Ask Tollgate to investigate."
  return ""
}
export const inDoubt = (o: Order) =>
  o.amountCents * (o.extras.length || Number(o.status === "working" && o.stage === "verify"))
export const repaired = (o: Order) => Boolean((o.status === "paid" && o.fixed) || o.returned.length)
