import { S, act, set } from "./store.ts";
import { KeyBar, Note } from "./ui.tsx";
import { money, shortDate } from "../engine/parse.ts";
import { num } from "../engine/explain.ts";
import type { Finding } from "../engine/types.ts";

export const shown = (): Finding | undefined => { const fs = S.book.findings(); return fs.find(f => f.id === S.finding) ?? fs[0]; };
export function walkFinding(d: number) { const fs = S.book.findings(), i = fs.findIndex(f => f.id === shown()?.id); const n = fs[Math.max(0, Math.min(fs.length - 1, i + d))]; if (n) set({ finding: n.id }); }
export function toldNow() { const f = shown(); if (f && f.level !== "fine") act([{ a: "told", id: f.id, on: !S.book.told.has(f.id), at: Date.now() }], f.level === "check" ? (S.book.told.has(f.id) ? "Still a question." : "Marked as looked into.") : S.book.told.has(f.id) ? "Not told yet." : "Marked as told."); }

export function Owner() {
  const B = S.book, fs = B.findings(), f = shown(), tell = fs.filter(x => x.level === "tell"), check = fs.filter(x => x.level === "check"), fine = fs.filter(x => x.level === "fine");
  const part = (title: string, xs: Finding[]) => xs.length > 0 && <><h2>{title}</h2>{xs.map(x => <button class={"card f-" + x.level + (x.id === f?.id ? " on" : "")} onClick={() => set({ finding: x.id })}><b>{x.title}</b>{B.told.has(x.id) && <span class="det">{x.level === "check" ? "looked into" : "told"}</span>}</button>)}</>;
  return (
    <div class="owner">
      <aside class="rail">
        {tell.length === 0 && <h2>Nothing the owner has to hear<small>everything wrong in this year is an ordinary slip</small></h2>}
        {part("The owner has to hear this", tell)}{part("Worth a question", check)}{part("Looked odd, and has a reason", fine)}
      </aside>
      <main class="desk">{f ? <Case f={f} /> : <div class="alldone"><h1>Nothing to tell.</h1><p>No payment, name or account number in this year stands out from the ordinary.</p></div>}</main>
      <KeyBar keys={[["ArrowUp ArrowDown", "next"], ["t", shown()?.level === "check" ? "looked into it" : "told the owner"], ["p", "print"], ["z", "undo"]]} />
    </div>
  );
}

function Case({ f }: { f: Finding }) {
  const B = S.book, told = B.told.has(f.id);
  const es = f.books.map(B.entry), m = (i: number) => B.w.matches.find(m => m.bank.includes(i));
  return (
    <article class={"case sheet " + f.level}>
      <header><h1>{f.title}</h1>{f.level !== "fine" && <button class={"big" + (told ? " done" : "")} onClick={toldNow}>{f.level === "check" ? (told ? "Looked into" : "I have looked into it") : told ? "The owner knows" : "I have told the owner"}</button>}</header>
      {f.level !== "fine" ? <p class="lead">{f.why}</p> : <p class="lead">{f.why}</p>}
      {/^(staff|two|shared)-/.test(f.id) && <Lanes f={f} />}
      <div class="cols">
        {f.rests.length > 0 && <section><h2>What it rests on</h2><ul>{f.rests.map(r => <li>{r}</li>)}</ul></section>}
        {f.unknown.length > 0 && <section><h2>What the files do not show</h2><ul>{f.unknown.map(r => <li>{r}</li>)}</ul></section>}
        {f.ask.length > 0 && <section><h2>What to do next</h2><ul>{f.ask.map(r => <li>{r}</li>)}</ul></section>}
      </div>
      {f.bank.length > 0 && f.level !== "fine" && <section><h2>The lines themselves</h2><table class="lines"><thead><tr><th>bank</th><th>went out</th><th>what the bank printed</th><th class="r">amount</th><th>entry</th><th>written down</th><th>as</th><th>bill number</th><th>by</th></tr></thead>
        <tbody>{f.bank.map(i => { const b = B.bank(i), e = m(i)?.books.map(B.entry) ?? []; return <tr onClick={() => set({ tab: "hand", all: true, q: "", side: "bank", cur: { bank: i, books: e[0]?.idx ?? 0 } })}><td class="id">{b.id}</td><td>{shortDate(b.day)}</td><td>{b.text}</td><td class="r">{money(b.cents)}</td><td class="id">{e.map(x => x.id).join(", ")}</td><td>{[...new Set(e.map(x => shortDate(x.day)))].join(", ")}</td><td>{[...new Set(e.map(x => x.who))].join(", ")}</td><td>{e.map(x => x.ref).join(", ")}</td><td>{e.map(x => x.by).join(", ")}</td></tr>; })}</tbody>
        <tfoot><tr><td colSpan={3}>{num(f.bank.length)} together</td><td class="r">{money(f.bank.reduce((s, i) => s + B.bank(i).cents, 0))}</td><td colSpan={5} /></tr></tfoot></table></section>}
      {f.bank.length === 0 && es.length > 0 && <section><h2>The entries</h2><table class="lines"><tbody>{es.map(e => <tr><td class="id">{e.id}</td><td>{shortDate(e.day)}</td><td>{e.who}</td><td>{e.ref}</td><td class="r">{money(e.cents)}</td><td>{e.by}</td></tr>)}</tbody></table></section>}
      {f.level !== "fine" && <section class="mine"><h2>Your note</h2><Note k={"f:" + f.id} hint={f.level === "check" ? "What you found out" : "When you told them, and what was said"} /></section>}
    </article>
  );
}

/** Every transfer to the accounts involved, through the year, one lane for each name and account. */
function Lanes({ f }: { f: Finding }) {
  const B = S.book, y = B.w.y, accts = new Set(f.bank.map(i => B.bank(i).acct).filter(Boolean)), sup = new Set(f.bank.map(i => B.bank(i).name));
  const lanes = new Map<string, number[]>();
  for (const b of y.bank) if (b.acct && b.cents < 0 && (accts.has(b.acct) || sup.has(b.name))) { const k = `${B.w.names.who(b) ?? b.name}|${b.acct}`; lanes.set(k, [...(lanes.get(k) ?? []), b.idx]); }
  if (!lanes.size) return null;
  const order = [...lanes].sort((a, b) => (accts.has(a[0].split("|")[1]) ? 1 : 0) - (accts.has(b[0].split("|")[1]) ? 1 : 0) || (f.bank.includes(a[1][0]) ? -1 : 1));
  const W = 1000, X0 = 218, H = 46, big = Math.max(...order.flatMap(l => l[1].map(i => -B.bank(i).cents))), x = (d: number) => X0 + ((d - y.firstDay) / 365) * (W - X0 - 14), top = 22;
  const limit = order.some(l => l[1].some(i => f.bank.includes(i)));
  return (
    <figure class="lanes"><svg viewBox={`0 0 ${W} ${top + order.length * H + 6}`} role="img" aria-label="Transfers through the year, by name and account">
      {Array.from({ length: 12 }, (_, m) => { const d = Math.round(Date.UTC(y.year, m, 1) / 864e5); return <g><line x1={x(d)} x2={x(d)} y1={top - 6} y2={top + order.length * H} class="mon" /><text x={x(d) + 3} y="11" class="ml">{shortDate(d).slice(0, 3)}</text></g>; })}
      {order.map(([k, xs], n) => { const [who, no] = k.split("|"), y0 = top + (n + 1) * H - 8, bad = accts.has(no); return <g class={bad ? "bad" : ""}>
        {bad && n === order.findIndex(l => accts.has(l[0].split("|")[1])) && <rect x="0" y={y0 - H + 8} width={W} height={H * order.filter(l => accts.has(l[0].split("|")[1])).length} class="band" />}
        <text x="8" y={y0 - 14} class="who">{who}</text><text x="8" y={y0} class="no">account ..{no}</text><line x1={X0} x2={W - 8} y1={y0} y2={y0} class="base" />
        {xs.map(i => { const b = B.bank(i), h = Math.max(3, (-b.cents / big) * (H - 14)); return <g class={f.bank.includes(i) ? "hit" : ""}><rect x={x(b.day) - 2.5} y={y0 - h} width="5" height={h}><title>{`${b.id}, ${shortDate(b.day)}, ${money(b.cents)}`}</title></rect></g>; })}</g>; })}
    </svg>{limit && <figcaption>Every transfer to these names and accounts this year. Taller is more money, up to {money(big)}.</figcaption>}</figure>
  );
}
