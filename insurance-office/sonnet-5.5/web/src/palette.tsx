/** Find anybody by half a name, a policy's last four digits, a phone or a claim number; or jump anywhere. */
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "./api";
import { useOffice, useName } from "./context";
import { useKeys } from "./keys";
import { go, openClaim, recent } from "./nav";
import { Icon, Status, Chip } from "./ui";
import { fmtDate } from "../../shared/format";

interface Hit {
  group: string;
  key: string;
  icon: string;
  node: ReactNode;
  run(): void;
}

export function highlight(text: string, q: string): ReactNode {
  const words = q.toLowerCase().split(/\s+/).filter((w) => w.length > 0);
  if (!words.length) return text;
  const plain = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (plain.length !== text.length) return text;
  const marks = new Array(text.length).fill(false);
  for (const w of words) {
    for (let i = plain.indexOf(w); i >= 0; i = plain.indexOf(w, i + 1)) marks.fill(true, i, i + w.length);
  }
  const out: ReactNode[] = [];
  for (let i = 0; i < text.length; ) {
    let j = i;
    while (j < text.length && marks[j] === marks[i]) j++;
    const piece = text.slice(i, j);
    out.push(marks[i] ? <mark key={i}>{piece}</mark> : <Fragment key={i}>{piece}</Fragment>);
    i = j;
  }
  return out;
}

/** Two letters, or three digits, before it is worth looking. */
const tooShort = (q: string) => q.trim().length < (/^\d+$/.test(q.trim()) ? 3 : 2);

export function Palette({ initial, onClose, pages }: { initial: string; onClose(): void; pages: { label: string; path: string; keys: string }[] }) {
  const [q, setQ] = useState(initial);
  const [on, setOn] = useState(0);
  const [found, setFound] = useState<{ q: string; customers: any[]; claims: any[]; more: number }>({ q: "", customers: [], claims: [], more: 0 });
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const { codes, user, people } = useOffice();
  const name = useName();
  const opens = user.role === "INTAKE" || user.role === "SUPERVISOR";

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    if (tooShort(q)) return setFound({ q: "", customers: [], claims: [], more: 0 });
    let live = true;
    const t = setTimeout(async () => {
      const r = await api("GET", `/api/search?q=${encodeURIComponent(q)}`).catch(() => null);
      if (live && r) {
        setFound({ q, ...r });
        setOn(0);
      }
    }, 70);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const hits = useMemo<Hit[]>(() => {
    const done = (fn: () => void) => () => {
      onClose();
      fn();
    };
    const out: Hit[] = [];
    for (const c of found.customers) {
      const live = c.policies.filter((p: any) => !p.end);
      out.push({
        group: "Customers",
        key: c.id,
        icon: "customers",
        run: done(() => go(`/customers/${c.id}`)),
        node: (
          <>
            <b>{highlight(c.name, found.q)}</b>
            <span className="muted ellipsis grow">
              {highlight(c.address, found.q)}, {c.town} · {c.phone}
            </span>
            {c.matched?.startsWith("HP") && <Chip tone="blue">{c.matched}</Chip>}
            <span className="faint">
              {c.id} · {live.length} live polic{live.length === 1 ? "y" : "ies"}
            </span>
          </>
        ),
      });
    }
    for (const c of found.claims) {
      out.push({
        group: "Claims",
        key: c.id,
        icon: "claims",
        run: done(() => openClaim(c.id)),
        node: (
          <>
            <b className="num">{c.id}</b>
            <span className="ellipsis grow">
              {c.customer} · {codes.losses[c.loss]}
            </span>
            <span className="faint">{fmtDate(c.lossDate)}</span>
            <span className="muted">{name(c.adjusterId)}</span>
            <Status s={c.status} />
          </>
        ),
      });
    }
    const needle = q.trim().toLowerCase();
    if (!needle) {
      for (const c of recent(user.id)) {
        out.push({
          group: "Just looked at",
          key: `recent-${c.id}`,
          icon: "claims",
          run: done(() => openClaim(c.id)),
          node: (
            <>
              <b className="num">{c.id}</b>
              <span className="grow">{c.customer}</span>
            </>
          ),
        });
      }
    }
    for (const p of pages) {
      if (needle && !p.label.toLowerCase().includes(needle)) continue;
      out.push({
        group: "Go to",
        key: p.path,
        icon: "arrow",
        run: done(() => go(p.path)),
        node: (
          <>
            <span className="grow">{p.label}</span>
            <kbd>{p.keys}</kbd>
          </>
        ),
      });
    }
    if (needle && opens && found.customers[0]) {
      out.push({
        group: "Do",
        key: "new",
        icon: "claims",
        run: done(() => go(`/new?customer=${found.customers[0].id}`)),
        node: <span className="grow">New claim for {found.customers[0].name}</span>,
      });
    }
    return out;
  }, [found, q, pages, people]);

  const enterWanted = useRef(false);
  const stale = !tooShort(q) && found.q !== q;
  useEffect(() => {
    if (enterWanted.current && !stale) {
      enterWanted.current = false;
      hits[0]?.run();
    }
  }, [stale, hits]);
  useKeys((_, key) => {
    const to = (i: number) => {
      const n = Math.max(0, Math.min(hits.length - 1, i));
      setOn(n);
      list.current?.querySelectorAll(".item")[n]?.scrollIntoView({ block: "nearest" });
      return true;
    };
    if (key === "Escape") return onClose(), true;
    if (key === "ArrowDown") return to(on + 1);
    if (key === "ArrowUp") return to(on - 1);
    if (key === "Enter") return stale ? (enterWanted.current = true) : hits[on]?.run(), true;
    return "native";
  }, 5);

  let group = "";
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal palette" role="dialog" aria-modal onKeyDown={(e) => e.key === "Tab" && e.preventDefault()}>
        <input
          ref={input}
          className="q"
          type="text"
          data-film="search-input"
          placeholder="Name, last four of a policy, phone, claim number…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          spellCheck={false}
          autoComplete="off"
        />
        <div className="results" ref={list}>
          {hits.map((h, i) => {
            const head = h.group !== group;
            group = h.group;
            return (
              <Fragment key={h.group + h.key}>
                {head && <div className="group">{h.group}</div>}
                <div className={`item${i === on ? " on" : ""}`} data-film={`hit-${h.key}`} onMouseMove={() => setOn(i)} onClick={h.run}>
                  <Icon name={h.icon} />
                  {h.node}
                </div>
              </Fragment>
            );
          })}
          {found.more > 0 && <div className="group">{found.more} more customers — keep typing</div>}
          {!hits.length && <div className="grid-empty">{tooShort(q) ? "Keep typing…" : found.q === q ? `Nobody and nothing matches “${q}”.` : "Looking…"}</div>}
        </div>
      </div>
    </div>
  );
}
