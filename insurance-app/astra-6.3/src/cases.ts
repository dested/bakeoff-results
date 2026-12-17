import { action, Claim, Message, state, thread, unread } from './store'
import { oldDate, shift } from './info'
export function roofCase(): Claim {
  const filed = shift(state().issue, -3)
  return {
    id: 'roof',
    kind: 'home',
    safe: 'yes',
    what: 'Roof damage',
    where: '18 Birch Lane, Grand Marais, MN',
    when: new Date(filed - 3600000).toISOString(),
    note: 'A pine branch fell on the roof in high winds. Shingles came off above the porch.',
    others: 'No',
    who: '',
    photos: [],
    step: 5,
    filed,
    number: 4716,
    arrived: filed,
  }
}
export function paidCase(): Claim {
  return {
    id: 'paid',
    kind: 'marine',
    safe: 'yes',
    what: 'Boat hull damage',
    where: 'Grand Marais Harbor',
    when: new Date(oldDate - 3600000).toISOString(),
    note: 'The hull scraped against the dock during a storm.',
    others: 'No',
    who: '',
    photos: ['sample-marine'],
    step: 5,
    filed: oldDate,
    number: 3259,
    arrived: oldDate,
  }
}
export function caseInfo(id: string) {
  const claim =
    id === 'roof' ? roofCase() : id === 'paid' ? paidCase() : state().claims.find((c) => c.id === id)
  const messages: Message[] = thread(id)
  if (id === 'roof')
    messages.unshift({
      id: 'roof-request',
      claim: id,
      time: shift(state().issue, -1),
      text: 'Hi June, could you send a photo of the damaged part of the roof? Please stay on the ground. I’ll use it to plan the inspection.',
    })
  if (id === 'paid')
    messages.push({
      id: 'payout',
      claim: id,
      time: shift(oldDate, 9),
      text: 'June, we’ve sent $1,240 to your checking account. Your boat repairs are covered after your $250 share.',
    })
  const needs = action(id)
  const last = messages.at(-1)
  const pending = messages.some((m) => m.pending)
  const status = !claim?.arrived
    ? 'Waiting to send'
    : id === 'paid'
      ? 'Paid'
      : needs
        ? 'Action needed'
        : pending
          ? 'Message saved'
          : unread(id)
            ? 'New message'
            : messages.length
              ? 'In review'
              : 'Received'
  return { claim, messages, last, needs, status, pending }
}
