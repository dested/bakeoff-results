import type { View } from './api.ts'
import type { Doing, Filter } from './app.tsx'
import { money, num, when } from './format.ts'

type Props = { view: View; doing: Doing; commit: () => void; undo: () => void; filter: Filter; setFilter: (f: Filter) => void; toBook: () => void }

export function Receipt({ view, doing, commit, undo, filter, setFilter, toBook }: Props) {
  const p = view.plan, d = view.done
  const started = view.locked
  const undone = !started && d.undone
  const joinedIn = d.joined
  const L = ({ t, n, f, cls }: { t: string; n: number; f?: Filter; cls?: string }) =>
    f && n ? <button class={`line ${cls ?? ''} ${filter === f ? 'on' : ''}`} onClick={() => { if (f === 'waiting') document.getElementById('waiting')?.scrollIntoView({ behavior: 'smooth' }); setFilter(filter === f ? 'all' : f) }}><span>{t}</span><i /><b>{num(n)}</b></button>
      : <div class={`line ${cls ?? ''}`}><span>{t}</span><i /><b>{num(n)}</b></div>
  const notCustomers = Object.values(view.junk).reduce((n, j) => n + j.n, 0)
  const claims = view.claims
  const say = started ? 'What happened' : undone ? 'Taken back' : 'What will happen'
  const last = d.commits[d.commits.length - 1]
  const after = started && p.ready > 0
  // The same file a second time: say so, instead of offering to do nothing in a loud voice.
  const idle = !started && p.ready > 0 && p.added === 0 && p.changed === 0

  return (
    <div class="till">
      <div class="slot" aria-hidden="true" />
      <div class="feed">
        <div class={`paper ${started ? 'kept' : ''} ${undone ? 'void' : ''}`}>
          <p class="shop">FOXGLOVE</p>
          <p class="mid">{view.name}</p>
          <p class="mid">{started && last ? when(d.commits[0].at) : undone ? when(d.undone!.at) : 'not in the book yet'}</p>
          <hr />
          <h2>{say}</h2>
          <L t="Customers in your file" n={p.rows} cls="strong" />
          <hr />
          {undone ? <>
            <L t="New ones, out again" n={d.undone!.removed} />
            <L t="Changed, put back" n={d.undone!.restored} />
            <hr />
            <L t="Left in the book" n={view.book} cls="strong" />
          </> : started ? <>
            <L t="New in the book" n={d.added} f="new" />
            <L t="Joined to somebody" n={joinedIn} f="joined" />
            {d.changed > 0 && <p class="tiny">{num(d.changed)} of them changed, the rest said nothing new</p>}
            {after && <L t="Ready to follow" n={p.ready} cls="leaf" />}
            <L t="Waiting for you" n={p.waiting} f="waiting" cls={p.waiting ? 'bee' : ''} />
            {p.skipped > 0 && <L t="Left out by you" n={p.skipped} />}
            <hr />
            <L t="Adds up to" n={d.added + joinedIn + (after ? p.ready : 0) + p.waiting + p.skipped} cls="strong sum" />
          </> : <>
            <L t="New customers" n={p.added} f="new" />
            {p.joinedFile > 0 && <L t="Same person twice" n={p.joinedFile} f="joined" />}
            {p.joinedBook > 0 && <L t="In the book already" n={p.joinedBook} f="joined" />}
            {p.joinedBook > 0 && <p class="tiny">{p.changed ? `${num(p.changed)} of them will change` : 'nothing about them changes'}</p>}
            <L t="Waiting for you" n={p.waiting} f="waiting" cls={p.waiting ? 'bee' : ''} />
            {p.skipped > 0 && <L t="Left out by you" n={p.skipped} />}
            <hr />
            <L t="Adds up to" n={p.added + p.joinedFile + p.joinedBook + p.waiting + p.skipped} cls="strong sum" />
          </>}
          {!undone && <>
            <hr />
            {view.owed !== null && <div class="line"><span>Owed to you, in all</span><i /><b>{money(view.owed, view.money)}</b></div>}
            {claims.customers !== undefined && <div class={`line check ${claims.customers === p.rows ? 'ok' : 'off'}`}><span>Your file counts</span><i /><b>{num(claims.customers)}</b></div>}
            {claims.owes !== undefined && <div class={`line check ${claims.owes === view.owed ? 'ok' : 'off'}`}><span>Your file adds up</span><i /><b>{money(claims.owes, view.money)}</b></div>}
            {notCustomers > 0 && <L t="Lines that aren’t customers" n={notCustomers} f="aside" cls="faint" />}
            <div class="line faint"><span>In the book {started ? 'now' : 'afterwards'}</span><i /><b>{num(started ? view.book : p.bookAfter)}</b></div>
          </>}
          {undone && <span class="stamp">Taken back</span>}
          {started && !p.waiting && !p.ready && <span class="stamp in">All in</span>}
        </div>
      </div>
      <div class="acts">
        {idle && <p class="small lead">{p.ready === 1 ? 'This one is' : `These ${num(p.ready)} are`} in the book already. Nothing about them would change.</p>}
        {p.ready > 0 && <button class={`key ${idle ? 'ghost' : 'big'}`} data-film="commit" disabled={!!doing} onClick={commit}>{idle ? 'Put them in again anyway' : undone ? `Put ${p.ready === 1 ? 'it' : 'them'} back in` : started ? `Put ${p.ready === 1 ? 'one more' : num(p.ready) + ' more'} in the book` : `Put ${num(p.ready)} in the book`}</button>}
        {started && p.ready === 0 && !p.waiting && <button class="key big leaf" onClick={toBook}>Open the customer book</button>}
        {started && <button class="key ghost" data-film="undo" disabled={!!doing} onClick={undo}>Take it all back</button>}
        {!started && !undone && !idle && <p class="small">You can take it all back afterwards, today or next week.</p>}
        {started && p.waiting > 0 && p.ready === 0 && <p class="small lead">Put a waiting row right, and it can follow the others in.</p>}
        {started && <p class="small">New customers leave again, changed ones go back to how they were.</p>}
      </div>
    </div>
  )
}
