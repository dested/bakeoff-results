/** Intake: find who is calling, pick the policy, write it down, hand it on. */
import { useEffect, useMemo, useRef, useState } from "react";
import { api, changed, useData } from "../api";
import { useName, useOffice } from "../context";
import { useKeys } from "../keys";
import { go, openClaim } from "../nav";
import { Avatar, Chip, Icon, Status, plural, toast, money, Link } from "../ui";
import { adjustersFor, useLoads } from "../dialogs";
import { highlight } from "../palette";
import { daysBetween, fmtDate, fmtDay } from "../../../shared/format";

/** Claims half taken down, by policy, and the last one opened: a call gets interrupted. */
const drafts = new Map<string, { loss: string; lossDate: string; place: string; story: string; adjuster: string }>();
export const justOpened = { by: "", id: "", text: "" };

export function NewClaimStart({ autoFocus = true }: { autoFocus?: boolean }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; customers: any[]; more: number }>({ q: "", customers: [], more: 0 });
  const [on, setOn] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) box.current?.focus();
  }, [autoFocus]);
  useEffect(() => {
    if (q.trim().length < 2) return setFound({ q: "", customers: [], more: 0 });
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
  const pick = (c: any) => go(`/new?customer=${c.id}`);
  // Enter pressed before the answer is in means "the first of what I typed", not of what was there.
  const enterWanted = useRef(false);
  const stale = q.trim().length >= 2 && found.q !== q;
  useEffect(() => {
    if (enterWanted.current && !stale) {
      enterWanted.current = false;
      if (found.customers[0]) pick(found.customers[0]);
    }
  }, [stale, found]);
  useKeys((_, key) => {
    if (document.activeElement !== box.current) {
      if (key === "f") return box.current?.focus(), true;
      return false;
    }
    if (key === "ArrowDown") return setOn((v) => Math.min(found.customers.length - 1, v + 1)), true;
    if (key === "ArrowUp") return setOn((v) => Math.max(0, v - 1)), true;
    if (key === "Enter" && stale) return (enterWanted.current = true), true;
    if (key === "Enter" && found.customers[on]) return pick(found.customers[on]), true;
    if (key === "Escape") return setQ(""), box.current!.blur(), true;
    return false;
  }, 2);
  return (
    <section className="card">
      <div className="body" style={{ paddingTop: 14 }}>
        <div className="row">
          <Icon name="phone" size={20} />
          <input ref={box} type="text" data-film="caller" style={{ flex: 1, fontSize: 16, padding: "8px 12px" }} placeholder="Who's calling? Half a name, the last four of their policy, or their phone number" value={q} onChange={(e) => setQ(e.target.value)} spellCheck={false} />
        </div>
        {found.q && (
          <table className="plain" style={{ marginTop: 6 }}>
            <tbody>
              {found.customers.slice(0, 7).map((c, i) => (
                <tr key={c.id} data-film={`caller-${c.id}`} className={`click${i === on ? " cursor" : ""}`} onMouseMove={() => setOn(i)} onClick={() => pick(c)}>
                  <td>
                    <b>{highlight(c.name, found.q)}</b>
                  </td>
                  <td>
                    {highlight(c.address, found.q)}, {c.town}
                  </td>
                  <td className="num">{c.phone}</td>
                  <td className="muted">born {c.born}</td>
                  <td>
                    {c.policies.filter((p: any) => !p.end).map((p: any) => (
                      <Chip key={p.id} tone={c.matched === p.id ? "blue" : "outline"}>
                        {p.product.toLowerCase()} ··{p.id.slice(-4)}
                      </Chip>
                    ))}
                  </td>
                </tr>
              ))}
              {!found.customers.length && (
                <tr>
                  <td className="muted">Nobody matches. Try their street, or fewer letters.</td>
                </tr>
              )}
              {found.more > 0 && (
                <tr>
                  <td className="muted" colSpan={5}>
                    {found.more} more — keep typing
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

export function NewClaimPage({ params }: { params: URLSearchParams }) {
  const { user } = useOffice();
  const customerId = params.get("customer");
  const policyId = params.get("policy");
  if (user.role !== "INTAKE" && user.role !== "SUPERVISOR") return <div className="page">Claims are opened by intake.</div>;
  if (!customerId)
    return (
      <div className="page">
        <h1 style={{ marginBottom: 12 }}>New claim</h1>
        <NewClaimStart />
      </div>
    );
  return <ForCustomer key={`${customerId}:${policyId}`} customerId={customerId} policyId={policyId} />;
}

function ForCustomer({ customerId, policyId }: { customerId: string; policyId: string | null }) {
  const { data } = useData<any>(`/api/customers/${customerId}`);
  const { today, codes, user } = useOffice();
  const [on, setOn] = useState(0);
  const policies: any[] = (data?.policies ?? []).filter((p: any) => user.role !== "SUPERVISOR" || p.office === user.team);
  const policy = policies.find((p) => p.id === policyId) ?? null;
  const pick = (p: any) => go(`/new?customer=${customerId}&policy=${p.id}`, true);
  useKeys((_, key) => {
    if (policy) return false;
    if (key === "j" || key === "ArrowDown") return setOn((v) => Math.min(policies.length - 1, v + 1)), true;
    if (key === "k" || key === "ArrowUp") return setOn((v) => Math.max(0, v - 1)), true;
    if (key === "Enter" && policies[on]) return pick(policies[on]), true;
    if (key === "Escape") return go("/new"), true;
    return false;
  }, 1);
  if (!data) return <div className="page" />;
  const main = data.records.find((r: any) => r.id === customerId) ?? data.records[0];
  return (
    <div className="page">
      <div className="claim-head">
        <button className="btn ghost" onClick={() => history.back()} style={{ marginTop: 6 }}>
          <Icon name="back" />
        </button>
        <div className="grow">
          <div className="id">NEW CLAIM</div>
          <h1>{main.name}</h1>
          <div className="chips">
            <span className="muted">
              {main.phone} · {main.address}, {main.town} · born {main.born}
              {data.records.length > 1 ? ` · also filed as ${data.records.filter((r: any) => r.id !== main.id).map((r: any) => r.id).join(", ")}` : ""}
            </span>
          </div>
        </div>
      </div>
      {!policy ? (
        <section className="card">
          <header>
            <h2>Which policy?</h2>
            <span className="right muted">
              <kbd>j</kbd> <kbd>k</kbd> <kbd>↵</kbd>
            </span>
          </header>
          <table className="plain">
            <tbody>
              {policies.map((p, i) => (
                <tr key={p.id} data-film={`policy-${p.id}`} className={`click${i === on ? " cursor" : ""}`} onClick={() => pick(p)} style={p.end && p.end < today ? { color: "var(--muted)" } : {}}>
                  <td className="num">
                    {p.id.slice(0, -4)}
                    <b>{p.id.slice(-4)}</b>
                  </td>
                  <td>{codes.products[p.product]}</td>
                  <td>{p.insured}</td>
                  <td>{p.office}</td>
                  <td>{p.end ? <Chip>ended {fmtDate(p.end)}</Chip> : <Chip tone="green">running since {p.start.slice(0, 4)}</Chip>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <Form policy={policy} customer={main} claims={data.claims} onBack={() => go(`/new?customer=${customerId}`, true)} />
      )}
    </div>
  );
}

function Form({ policy, customer, claims, onBack }: { policy: any; customer: any; claims: any[]; onBack(): void }) {
  const { codes, today, people, user } = useOffice();
  const name = useName();
  const loads = useLoads();
  const load = (id: string) => loads.find((l) => l.id === id)?.open ?? 0;
  const staff = useMemo(() => [...adjustersFor(people, policy.office)].sort((a, b) => load(a.id) - load(b.id)), [people, policy.office, loads]);
  // what had been typed for this policy, if the clerk looked away mid-call
  const draftKey = `${user.id}:${policy.id}`;
  const draft = drafts.get(draftKey);
  const [loss, setLoss] = useState(draft?.loss ?? "");
  // Left empty on purpose: a date nobody chose is the easiest mistake to make here.
  const [lossDate, setDate] = useState(draft?.lossDate ?? "");
  const [place, setPlace] = useState(draft?.place ?? `${customer.address}, ${customer.town}`);
  const [story, setStory] = useState(draft?.story ?? "");
  const [adjuster, setAdjuster] = useState(draft?.adjuster ?? "");
  useEffect(() => void drafts.set(draftKey, { loss, lossDate, place, story, adjuster }), [draftKey, loss, lossDate, place, story, adjuster]);
  const dateBox = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const chosen = adjuster;
  const storyBox = useRef<HTMLTextAreaElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  const ago = (days: number) => new Date(Date.parse(`${today}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

  const inPeriod = !lossDate || (policy.start <= lossDate && (!policy.end || lossDate <= policy.end));
  const kind = loss ? policy.covers.includes(loss) : null;
  const near = claims.filter((c) => c.policyId === policy.id && lossDate && Math.abs(daysBetween(c.lossDate, lossDate)) <= 3);
  const ready = loss && lossDate && place.trim() && story.trim();
  const kinds = Object.keys(codes.losses).filter((k) =>
    policy.product === "CAR" ? ["COL", "GLS", "THF", "ANM", "WTH", "LIA", "STM", "FIR"].includes(k) : policy.product === "BOAT" ? ["COL", "STM", "THF", "LIA", "SNK", "ICE", "FIR"].includes(k) : ["FIR", "STM", "WTR", "THF", "LIA", "FRZ", "FLD"].includes(k),
  );

  const submit = async () => {
    if (busy) return;
    if (!ready) {
      const missing = !loss ? "what kind of loss it is" : !lossDate ? "when it happened" : !place.trim() ? "where it happened" : "what happened";
      (!lossDate && loss ? dateBox.current : !story.trim() && loss ? storyBox.current : first.current)?.focus();
      return toast(`Still to ask: ${missing}.`, true);
    }
    setBusy(true);
    try {
      const c = await api("POST", "/api/claims", { policyId: policy.id, loss, lossDate, place, story, adjusterId: chosen || null });
      toast(`${c.id} opened${chosen ? ` and handed to ${name(chosen)}` : ""}.`);
      drafts.delete(draftKey);
      justOpened.by = user.id;
      justOpened.id = c.id;
      justOpened.text = `${c.id} opened for ${customer.name}${chosen ? `, handed to ${name(chosen)}` : ", not yet handed out"}.`;
      changed();
      if (user.role === "INTAKE") go("/");
      else openClaim(c.id);
    } catch (e) {
      toast((e as Error).message, true);
      setBusy(false);
    }
  };
  useKeys((_, key) => {
    if (key === "ctrl+enter") return void submit(), true;
    if (key === "Escape") {
      // first out of the field, and only then off the page
      const at = document.activeElement as HTMLElement | null;
      if (at && ["INPUT", "TEXTAREA", "SELECT"].includes(at.tagName)) return at.blur(), true;
      return onBack(), true;
    }
    // A number picks the kind of loss and moves on: to the date if nobody has said, else to their words.
    const k = kinds[Number(key) - 1];
    if (k) return setLoss(k), (lossDate ? storyBox.current : dateBox.current)?.focus(), true;
    return false;
  }, 2);

  return (
    <div className="two" style={{ gridTemplateColumns: "minmax(0,1fr) 380px" }}>
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="body col" style={{ paddingTop: 14 }}>
          <div>
            <h2 style={{ marginBottom: 6 }}>What kind of loss</h2>
            <div className="row wrap" style={{ gap: 6 }}>
              {kinds.map((k, i) => (
                <button type="button" key={k} ref={i === 0 ? first : undefined} data-film={`loss-${k}`} className={`pill${loss === k ? " on" : ""}`} onClick={() => setLoss(k)} title={policy.covers.includes(k) ? "On the policy" : "Not on the policy"}>
                  <span className="faint">{i + 1} </span>
                  {policy.covers.includes(k) ? "" : "✕ "}
                  {codes.losses[k]}
                </button>
              ))}
            </div>
          </div>
          <div className="row">
            <label className="field">
              When it happened
              <input ref={dateBox} type="date" data-film="loss-date" value={lossDate} max={today} onChange={(e) => setDate(e.target.value)} />
            </label>
            <span className="row" style={{ gap: 4, alignSelf: "flex-end" }}>
              <button type="button" className={`pill${lossDate === today ? " on" : ""}`} onClick={() => setDate(today)}>
                Today
              </button>
              <button type="button" className={`pill${lossDate === ago(1) ? " on" : ""}`} onClick={() => setDate(ago(1))}>
                Yesterday
              </button>
            </span>
            <label className="field grow">
              Where
              <input type="text" value={place} onChange={(e) => setPlace(e.target.value)} />
            </label>
          </div>
          <label className="field">
            What happened, in their words
            <textarea ref={storyBox} rows={5} data-film="story" value={story} onChange={(e) => setStory(e.target.value)} />
          </label>
          <div className="row">
            <label className="field grow">
              Hand to ({policy.office})
              <select value={chosen} onChange={(e) => setAdjuster(e.target.value)} data-film="hand-to">
                <option value="">Nobody yet{staff[0] ? ` (${staff[0].name} has the most room)` : ""}</option>
                {staff.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {load(p.id)} open, signs to {money(p.limitCents)}
                  </option>
                ))}
              </select>
            </label>
            <span className="right row" style={{ alignSelf: "flex-end" }}>
              <button type="button" className="btn ghost" onClick={onBack}>
                Other policy
              </button>
              <button className="btn primary" data-film="open-claim" disabled={busy}>
                Open the claim <kbd>Ctrl ↵</kbd>
              </button>
            </span>
          </div>
        </div>
      </form>
      <div className="col">
        <section className="card">
          <header>
            <h2>Cover, as you type</h2>
          </header>
          <div className="body">
            <div className={`alert${lossDate && (!inPeriod || kind === false) ? " red" : " blue"}`} data-film="cover-check" style={{ marginBottom: 10 }}>
              {!lossDate
                ? "Say when it happened."
                : !inPeriod
                ? `The policy ${lossDate < policy.start ? `didn't start until ${fmtDate(policy.start)}` : `ended on ${fmtDate(policy.end)}`}. Take it down anyway; it isn't covered.`
                : kind === null
                  ? "The policy was running that day. Pick the kind of loss."
                  : kind
                    ? "Covered: running that day, and this kind of loss is on the policy."
                    : "This kind of loss is not on the policy. Take it down anyway."}
            </div>
            <dl className="facts">
              <dt>Policy</dt>
              <dd className="num">{policy.id}</dd>
              <dt>Insured</dt>
              <dd>{policy.insured}</dd>
              <dt>Deductible</dt>
              <dd>{money(policy.deductibleCents)}</dd>
              <dt>Limit</dt>
              <dd>{money(policy.limitCents)}</dd>
            </dl>
          </div>
        </section>
        {near.length > 0 && (
          <section className="card">
            <header>
              <h2>Already open?</h2>
              <Chip tone="red">{near.length}</Chip>
            </header>
            <div className="body">
              <p style={{ marginBottom: 6 }}>{plural(near.length, "claim")} on this policy within three days of that date. Check before opening another.</p>
              {near.map((c) => (
                <div key={c.id} className="row" style={{ padding: "3px 0" }}>
                  <Link className="num" onClick={() => openClaim(c.id)}>
                    {c.id}
                  </Link>
                  <span className="muted">{fmtDay(c.lossDate, today)}</span>
                  <Status s={c.status} />
                  <span className="grow ellipsis muted">{c.story}</span>
                </div>
              ))}
            </div>
          </section>
        )}
        <section className="card">
          <header>
            <h2>Who has room</h2>
          </header>
          <div className="body">
            {staff.map((p) => (
              <div key={p.id} className="row" style={{ padding: "3px 0", cursor: "pointer", fontWeight: chosen === p.id ? 650 : 400 }} onClick={() => setAdjuster(p.id)}>
                <Avatar name={p.name} small />
                <span className="grow">{p.name}</span>
                <span className="muted num">{load(p.id)} open</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
