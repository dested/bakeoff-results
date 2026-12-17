import { S, act, set } from "./store.ts";
import { Amt, KeyBar, Note, Spread, type Line, type Tie } from "./ui.tsx";
import type { Answer, Item } from "./state.ts";
import { money, shortDate } from "../engine/parse.ts";
import { num } from "../engine/explain.ts";
import { paged, piles } from "./matched.tsx";
import { sound } from "./sound.ts";
import { useLayoutEffect, useRef } from "preact/hooks";

let flash: { item: Item; answer: number; until: number } | null = null; let flashT = 0;
export const current = (): Item | undefined => S.book.items.find(i => i.key === S.item) ?? S.book.items[0];

export function accept(n = S.answer) {
  if (flash) { stopFlash(); set({}); return; }              // the last one is still on screen: show the next before taking an answer to it
  const item = current(); if (!item) return; const a = item.answers[n]; if (!a) return;
  const at = S.book.items.indexOf(item), done = S.book.done.length;
  flash = { item, answer: n, until: performance.now() + 480 };
  const next = S.book.items[at + 1]?.key ?? S.book.items[at - 1]?.key ?? "";
  S.item = next; S.answer = 0;
  act(a.act(Date.now()));
  void done;
  clearTimeout(flashT); flashT = window.setTimeout(() => { flash = null; set({}); }, 480);
}
export function stopFlash() { if (flash) { flash = null; clearTimeout(flashT); } }
export function move(d: number) { stopFlash(); const xs = S.book.items; if (!xs.length) return; const i = xs.findIndex(x => x.key === current()!.key); const n = Math.max(0, Math.min(xs.length - 1, i + d)); if (n !== i) sound.tick(-0.4); set({ item: xs[n].key, answer: 0 }); }
export function choose(d: number) { stopFlash(); const it = current(); if (!it) return; const n = Math.max(0, Math.min(it.answers.length - 1, S.answer + d)); if (n !== S.answer) sound.tick(0.3); set({ answer: n }); }
export function later() { const it = current(); if (!it) return; const xs = S.book.items, i = xs.indexOf(it), next = xs[i + 1]?.key ?? xs[0]?.key; S.item = next ?? ""; S.answer = 0; act([{ a: "later", item: it.key, at: Date.now() }], "Put at the end of the list."); }
export function byHand() { const it = current(); if (!it) return; stopFlash(); set({ tab: "hand", all: false, q: "", pick: { bank: it.bank.length <= 1 ? [...it.bank] : [], books: it.books.length <= 1 ? [...it.books] : [] }, side: it.bank.length ? "bank" : "books" }); }

function pages(item: Item, a: Answer, done: boolean) {
  const B = S.book, bank = new Set<number>([...a.context.bank, ...a.bank, ...item.bank]), books = new Set<number>([...a.context.books, ...a.books, ...item.books]);
  for (const l of a.alone) (l.side === "bank" ? bank : books).add(l.idx);
  const ties: Tie[] = [];
  if (a.bank.length && a.books.length) ties.push({ bank: a.bank, books: a.books, kind: done ? "sewn" : "basted", key: a.id });
  if (a.context.bank.length) ties.push({ bank: a.context.bank, books: a.context.books, kind: "sewn", key: "ctx" });
  const fix = a.fix;
  const strike = new Set(a.alone.filter(l => l.side === "books" && /twice|Strike/.test(a.label)).map(l => l.idx));
  const L = (side: "bank" | "books") => (i: number): Line => ({ i, look: a.context[side].includes(i) ? "tied" : "open", mark: a.context[side].includes(i) ? "already matched" : undefined, right: side === "books" && fix?.at === i ? fix.right : undefined, newDay: side === "books" && a.date?.at === i ? a.date.day : undefined, strike: side === "books" && strike.has(i) });
  const sort = (xs: Set<number>) => [...xs].sort((x, y) => x - y);
  return { bank: sort(bank).map(L("bank")), books: sort(books).map(L("books")), ties, loose: a.alone.map(l => ({ side: l.side, i: l.idx })) };
}

export function Think() {
  const B = S.book, item = flash?.item ?? current(), n = flash ? flash.answer : S.answer;
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (S.opening) return; if (current() === B.items[0]) { if (list.current) list.current.scrollTop = 0; return; } const el = list.current?.querySelector(".card.on") as HTMLElement | null; const box = list.current; if (el && box) { if (el.offsetTop < box.scrollTop + 60) box.scrollTop = Math.max(0, el.offsetTop - 60); else if (el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = el.offsetTop + el.offsetHeight - box.clientHeight + 12; } }, [S.item, B.items.length]);
  const tells = B.findings().filter(f => f.level === "tell" && !B.told.has(f.id));
  return (
    <div class="think">
      <aside class="rail" ref={list}>
        {tells.map(f => <button class="alarm" onClick={() => set({ tab: "owner", finding: f.id })}><b>Not a Friday mistake</b><span>{f.title}</span></button>)}
        <h2>{B.items.length ? <>{B.items.length} to think about<small>most money first</small></> : "Nothing left to think about"}</h2>
        {B.items.map(i => (
          <button class={"card" + (item?.key === i.key && !flash ? " on" : "")} key={i.key} onClick={() => { stopFlash(); set({ item: i.key, answer: 0 }); }}>
            <span class="kick">{i.kicker}{B.later.includes(i.key) && " · later"}</span><Amt c={i.cents} /><b>{i.title}</b><span class="det">{i.detail}</span>
          </button>))}
        {B.done.length > 0 && <h2 class="donehead">{B.done.length} done</h2>}
        {[...B.done].reverse().map(d => <button class="card did" key={d.key} title="See it, or take it apart" onClick={() => findDone(d.act)}><b>{d.said || d.title}</b><Amt c={d.cents} /><span class="det">{d.said ? d.title : ""}</span></button>)}
      </aside>
      <main class="desk">
        {item ? <Question item={item} n={n} done={!!flash} /> : <AllDone />}
      </main>
      <KeyBar keys={[["Enter", "take this answer"], ["ArrowUp ArrowDown", "other answers"], ["j", "next"], ["k", "back"], ["s", "later"], ["h", "by hand"], ["n", "note"], ["z", "undo"]]} />
    </div>
  );
}

/** Opens what she decided earlier, where it can be taken apart. */
function findDone(act: number) {
  const B = S.book, a = B.acts[act]; if (!a || (a.a !== "match" && a.a !== "alone")) return;
  const id = a.a === "match" ? a.bank[0] : a.lines[0], b = B.bankOf.get(id), x = b != null ? B.atBank[b] : B.atBooks[B.bookOf.get(id)!]; if (!x) return;
  const p = piles().find(p => p.id === "you"); if (!p) return;
  const pgs = paged(p), n = pgs.findIndex(rows => rows.some(r => r.key === x.key)); if (n < 0) return;
  stopFlash(); set({ tab: "matched", group: "you", page: n, row: pgs[n].findIndex(r => r.key === x.key) });
}

function Question({ item, n, done }: { item: Item; n: number; done: boolean }) {
  const a = item.answers[Math.min(n, item.answers.length - 1)], p = pages(item, a, done);
  const bank = p.bank.filter(l => l.look !== "tied" && a.bank.includes(l.i)).reduce((s, l) => s + S.book.bank(l.i).cents, 0), books = a.books.reduce((s, i) => s + S.book.entry(i).cents, 0);
  const tie = a.bank.length > 0 && a.books.length > 0;
  return (
    <>
      <header class="ask"><h1>{item.title}</h1><p>{item.answers[0].odds === "Very likely" ? "One answer fits well. " : item.answers[0].odds === "Likely" ? "One answer fits better than the others, but look at it. " : "Nothing here is certain. Look before you take one. "}</p></header>
      <Spread key={item.key} bank={p.bank} books={p.books} ties={p.ties} loose={p.loose} fresh={done}
        foot={<div class="foot"><span class="fl">{tie ? money(bank) : ""}</span><span class={"gap" + (tie && bank === books ? " zero" : "")}>{tie ? <><small>difference</small>{money(bank - books, bank !== books)}</> : <><small>no partner</small>{money(a.alone.reduce((s, l) => s + (l.side === "bank" ? S.book.bank(l.idx).cents : S.book.entry(l.idx).cents), 0))}</>}</span><span class="fr">{tie ? money(books) : ""}</span></div>} />
      <ol class="answers">
        {item.answers.map((x, i) => (
          <li class={(i === n ? "on" : "") + (done && i === n ? " taken" : "")} key={x.id}>
            <button onClick={() => (i === S.answer ? accept(i) : (stopFlash(), set({ answer: i })))}>
              <span class={"odds o" + x.odds.replace(/\s/g, "")}>{x.odds}</span>
              <span class="say"><b>{x.label}</b><span class="bec">{x.because.filter(Boolean).map(f => <i>{f}</i>)}{x.doubts.map(f => <i class="but">{f}</i>)}</span></span>
              <span class="res">{x.result}{i === n && <kbd>Enter</kbd>}</span>
            </button>
          </li>))}
      </ol>
      <div class="noteline"><Note k={item.key} hint="A note for the accountant (N)" /></div>
      <Around item={item} />
    </>
  );
}

/** Everything else from the same name, a few weeks either way: the first thing she would go and look for. */
function Around({ item }: { item: Item }) {
  const B = S.book, who = item.books.length ? B.entry(item.books[0]).who : B.w.names.who(B.bank(item.bank[0])); if (!who || who === "Shop" || new Set(item.books.map(i => B.entry(i).who)).size > 1) return null;
  const near = (d: number) => Math.abs(d - item.day) <= 75, seen = item.answers.map(a => a.context), mine = (bs: number[], es: number[]) => bs.some(i => item.bank.includes(i) || seen.some(c => c.bank.includes(i))) || es.some(i => item.books.includes(i) || seen.some(c => c.books.includes(i)));
  const gs = [...B.groups.values()].filter(g => B.entry(g.books[0]).who === who && near(B.bank(g.bank[0]).day) && !mine(g.bank, g.books)).sort((a, b) => Math.abs(B.bank(a.bank[0]).day - item.day) - Math.abs(B.bank(b.bank[0]).day - item.day)).slice(0, 7).sort((a, b) => a.bank[0] - b.bank[0]);
  if (!gs.length) return null;
  return (
    <section class="around"><h2>{who}, around the same time</h2><table><tbody>{gs.map(g => { const b = B.bank(g.bank[0]); return (
      <tr><td>{shortDate(b.day)}</td><td>{g.bank.length > 1 ? `${g.bank.length} payments` : b.text}</td><td class="r">{money(g.bank.reduce((s, i) => s + B.bank(i).cents, 0))}</td><td class="r">{money(g.books.reduce((s, i) => s + B.entry(i).cents, 0))}</td><td>{g.books.map(i => B.entry(i).ref || B.entry(i).kind).join(", ")}</td><td>{g.books.map(i => B.entry(i).id).join(", ")}</td></tr>); })}</tbody></table></section>);
}

function AllDone() {
  const t = S.book.totals();
  return <div class="alldone"><h1>Every line has its place.</h1><p>{S.book.groups.size} matches, {S.book.singles.size} lines explained on their own, {money(t.left)} unaccounted for.</p>{S.book.ledgerGap().any && <p class="warn">{S.book.ledgerGap().text}</p>}
    <p><button class="big" onClick={() => set({ tab: "adds" })}>See that it adds up</button> <button class="big" onClick={() => set({ tab: "over" })}>Make the page for the accountant</button></p></div>;
}
export { num };
