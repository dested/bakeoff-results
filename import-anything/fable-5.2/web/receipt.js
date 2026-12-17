// The receipt: every row in the file, on paper, adding up.
import { html } from '/vendor/preact-htm.js';
import { int, money, plural, stampTime } from '/say.js';

const line = (l, r, c = '') => html`<div class=${`rl ${c}`}><span>${l}</span><span>${r}</span></div>`;

export const slipOf = i => ({ name: i.name, at: i.at, state: i.state, rows: i.rows, log: i.log, tally: i.tally, small: true });

const counts = (t, inBook, waiting) => html`${line(inBook ? 'New in your book' : 'New to your book', int(t.new))}
    ${t.joinedFile > 0 && line('Again in this file, joined', int(t.joinedFile))}${t.joinedBook > 0 && line('Already in your book, joined', int(t.joinedBook))}${!t.joinedFile && !t.joinedBook && line('Same person again', '0')}
    ${waiting || line('Waiting for you', int(t.waiting))}${t.parked > 0 && line('Left out by you', int(t.parked))}
    ${line('', int(t.new + t.joinedFile + t.joinedBook + t.waiting + t.parked), 'b sum')}`;

export function Receipt({ v, small, toWaiting }) {
  const t = v.tally, last = v.log[v.log.length - 1], inBook = v.state === 'in', undone = v.state === 'undone';
  const stamp = inBook && last ? html`<div class="room"><div class="stamp in">In the book<small>${stampTime(v.log.find(x => x.did === 'in').at)}</small></div></div>` : undone ? html`<div class="room"><div class="stamp void">Taken back<small>${stampTime(last.at)}</small></div></div>` : '';
  const head = html`<div class="ttl">FOXGLOVE</div><div class="ctr">${v.name}</div><div class="ctr dim">${stampTime(v.at)}</div>`;
  if (small) {
    return html`<div class="receipt">${head}${stamp}<hr />
      ${line('Rows with a customer', int(v.rows), 'b')}
      ${undone ? html`${line('Gone from the book', int(last.gone))}${last.restored > 0 && line('Back to how they were', int(last.restored))}${last.stay > 0 && line('Stay, another list has them', int(last.stay))}` : counts(t, true)}</div>`;
  }
  const total = t.new + t.joinedFile + t.joinedBook + t.waiting + t.parked;
  const asideBits = [[v.aside.filter(a => a.why === 'heading' || a.why === 'heading-again').length, 'of headings'], [v.aside.filter(a => a.why === 'title').length, 'of title'], [v.aside.filter(a => a.why === 'page' || a.why === 'report').length, 'about the report'], [v.aside.filter(a => a.why === 'section' || a.why === 'rule').length, 'in between'], [v.aside.filter(a => a.why === 'told').length, 'you said isn’t one'], [v.aside.filter(a => a.why === 'total').length, 'of totals'], [v.blanks, 'blank']].filter(([n]) => n);
  const c = v.claim, s = v.sums;
  return html`<div class="receipt" id="receipt">${head}
    ${stamp}<hr />
    ${line('Rows with a customer', int(v.rows), 'big')}<hr />
    ${undone ? html`${line('Gone from the book', int(last.gone))}${line('Back to how they were', int(last.restored))}${last.stay > 0 && line('Stay, another list has them', int(last.stay))}${line('Customers in your book', int(v.book), 'b sum')}` : html`
    ${counts(t, inBook && !t.ready, html`<div class="rl"><span>Waiting for you</span><span>${t.waiting && toWaiting ? html`<button onClick=${toWaiting} aria-label=${`${t.waiting} waiting, show them`}>${int(t.waiting)}</button>` : int(t.waiting)}</span></div>`)}
    <div class=${total === v.rows ? 'ok' : 'off'}>${total === v.rows ? '✓ Every row is accounted for' : 'This doesn’t add up. Please tell us.'}</div>
    `}
    ${(s.any || c) && html`<hr />`}
    ${s.any && html`<div class="b">Money in your file</div>${line(`${int(s.owedBy)} owe you`, money(s.owed, v.currency))}${s.creditBy > 0 && line(`you owe ${int(s.creditBy)}`, money(-s.credit, v.currency))}${s.creditBy > 0 && line('Together', money(s.net, v.currency), 'b')}${!undone && (s.twice !== 0 || s.held !== 0) && html`${s.twice !== 0 && line('said again, counted once', money(-s.twice, v.currency))}${s.held !== 0 && line(t.waiting ? 'on rows not in yet' : 'on rows left out', money(-s.held, v.currency))}${line(inBook ? 'In your book from this' : 'Goes in your book', money(s.net - s.twice - s.held, v.currency), 'b')}`}`}
    ${c && html`<hr /><div class="b">Your file’s own total, line ${c.line}</div>
      ${c.count !== undefined && line(`${int(c.count)} customers`, c.count === c.ourCount ? html`<span class="ok">✓ same here</span>` : html`<span class="off">${int(c.ourCount)} here</span>`)}
      ${c.cents !== undefined && line(money(c.cents, v.currency), c.cents === c.ourCents ? html`<span class="ok">✓ same here</span>` : html`<span class="off">${money(c.ourCents, v.currency)} here</span>`)}`}
    ${asideBits.length > 0 && html`<hr /><div class="dim">Not customers: ${asideBits.map(([n, w]) => `${n} ${n === 1 ? 'line' : 'lines'} ${w}`).join(', ')}.</div>`}
    ${!undone && html`<hr />`}
    ${undone ? '' : inBook && !t.ready ? line('Customers in your book', int(v.book), 'b')
      : html`${line('Your book now', int(v.book))}${line('Your book after', int(v.bookAfter), 'b')}`}
  </div>`;
}
