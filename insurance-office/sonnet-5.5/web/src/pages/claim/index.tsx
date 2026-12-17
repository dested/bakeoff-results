/** One claim, whole: customer, policy, what happened, cover, money, notes, history, what's next. */
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api, changed, useData } from "../../api";
import { useName, useOffice } from "../../context";
import { useKeys } from "../../keys";
import { go, lastPlace, openClaim, trail, visited } from "../../nav";
import { Avatar, Chip, Icon, Modal, Status, money, plural, toast, Link } from "../../ui";
import { AssignDialog, DiaryDialog, SendBackDialog, SignDialog } from "../../dialogs";
import { fmtDate, fmtDay, shortLoss } from "../../../../shared/format";
import type { ClaimFull, HistoryRow, PaymentRow } from "../../../../shared/types";
import { fieldName, useHistoryText, Notes, History } from "./timeline";
import { Files } from "./files";
import { MoneyCard, Panel } from "./money";
import { CloseDialog, FactsDialog, DecideDialog, ReopenDialog } from "./dialogs";

export function ClaimPage({ id }: { id: string }) {
  const { data, error } = useData<ClaimFull>(`/api/claims/${id}/full`);
  if (error)
    return (
      <div className="page">
        <div className="card" style={{ maxWidth: 560, margin: "60px auto" }}>
          <div className="body" style={{ paddingTop: 20 }}>
            <h3 style={{ marginBottom: 6 }}>{error.status === 403 ? "Not yours to open" : error.status === 404 ? "No such claim" : "That didn't work"}</h3>
            <p className="muted">{error.message}</p>
            <p style={{ marginTop: 12 }}>
              <button className="btn" onClick={() => go(trail.from || "/")}>
                <Icon name="back" /> Back
              </button>
            </p>
          </div>
        </div>
      </div>
    );
  if (!data) return <div className="page" />;
  return <Claim data={data} />;
}

export function Claim({ data }: { data: ClaimFull }) {
  const { claim: c, policy: p, customer, money: m, can } = data;
  const { user, codes, today } = useOffice();
  const name = useName();
  const [panel, setPanel] = useState<Panel>(null);
  const [tab, setTab] = useState<"notes" | "history">("notes");
  const [assign, setAssign] = useState(false);
  const [closing, setClosing] = useState(false);
  const [deciding, setDeciding] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [diary, setDiaryState] = useState<number | null>(null);
  // the version somebody was looking at when they opened the diary
  const setDiary = (open: boolean) => setDiaryState(open ? data.claim.version : null);
  const [facts, setFacts] = useState(false);
  const [sign, setSign] = useState<PaymentRow | null>(null);
  const [sendBack, setSendBack] = useState<PaymentRow | null>(null);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const viewers = useLive(data);
  const noteBox = useRef<HTMLTextAreaElement>(null);
  const historyText = useHistoryText();
  useEffect(() => visited(user.id, c.id, c.customer), [user.id, c.id, c.customer]);
  useEffect(() => {
    document.title = `${c.id} ${c.customer} · Harbor & Pine`;
    return () => void (document.title = "Harbor & Pine · Claims");
  }, [c.id, c.customer]);

  /** Change the claim, guarding against somebody else having changed it since `version`. */
  const patch = useCallback(
    async (body: Record<string, unknown>, version: number, said: string, then?: () => void): Promise<boolean> => {
      try {
        await api("PATCH", `/api/claims/${c.id}`, { version, ...body });
        toast(said);
        changed();
        then?.();
        return true;
      } catch (e) {
        const err = e as ApiError;
        if (err.status === 409) {
          const key = Object.keys(body)[0]!;
          const theirs = err.data?.claim as Record<string, unknown> | undefined;
          setConflict({
            message: err.message,
            what: fieldName[key] ?? key,
            mine: historyText(key, body[key]),
            theirs: theirs && key in theirs ? historyText(key, theirs[key]) : "changed",
            retry: () => {
              setConflict(null);
              void patch(body, theirs!.version as number, said, then);
            },
          });
          changed();
        } else toast(err.message, true);
        return false;
      }
    },
    [c.id, historyText],
  );

  const at = trail.ids.indexOf(c.id);
  const step = (d: number) => {
    const next = trail.ids[at + d];
    if (at >= 0 && next) openClaim(next);
  };
  const back = () => go(at >= 0 ? trail.from : lastPlace);

  const held = data.payments?.filter((x) => x.status === "held") ?? [];
  const signable = user.role === "SUPERVISOR" ? held.find((x) => x.enteredBy !== user.id && x.amountCents <= (user.limitCents ?? 0)) : undefined;
  const canPay = can.pay && c.status !== "closed" && c.covered && c.decision !== "deny" && !!c.adjusterId;

  /** Starting a claim is one key. Deciding, closing and reopening ask first. */
  const move = (to: string) => {
    if (!can.status || to === c.status) return;
    if (to === "closed") return setClosing(true);
    if (c.status === "closed") return setReopening(true);
    if (to === "decided") return setDeciding(true);
    void patch({ status: to }, c.version, `${c.id} is now ${to}.`);
  };
  const nextStatus = c.status === "new" ? "open" : c.status === "open" ? "decided" : c.status === "decided" ? "closed" : "open";

  const primary = (): { label: string; key: string; run(): void } | null => {
    if (signable) return { label: `Sign ${money(signable.amountCents)}`, key: "y", run: () => setSign(signable) };
    if (c.act === "assign" && can.assign) return { label: "Hand to an adjuster", key: "a", run: () => setAssign(true) };
    if (!can.work) return null;
    if (c.status === "closed") return c.act === "release" ? { label: "Release it", key: "r", run: () => void patch({ reserveCents: 0 }, c.version, "Released.") } : null;
    if (c.status === "new") return { label: "Start working on it", key: "s", run: () => move("open") };
    if (c.act === "pay" && canPay) return { label: `Pay ${money(c.owedCents)}`, key: "p", run: () => setPanel("pay") };
    if (c.act === "decide" && c.status === "open") return { label: "Decide it", key: "s", run: () => setDeciding(true) };
    if (c.act === "estimate") return { label: "Enter the estimate", key: "m", run: () => setPanel("estimate") };
    if (c.act === "close" || (!c.covered && !held.length)) return { label: "Close the claim", key: "s", run: () => setClosing(true) };
    return null;
  };
  const action = primary();

  // "Where's my claim?" is most of what intake hears. One key puts it where the adjuster will see it first.
  const asking = user.role === "INTAKE" && c.status !== "closed";
  const said = `${c.customer.split(" ")[0]} called to ask where it stands.`;
  const logged = useRef(false);
  const logCall = async () => {
    const last = data.notes.at(-1);
    if (logged.current || (last?.text === said && last.at.slice(0, 10) === today)) return toast("Already noted today.");
    logged.current = true;
    try {
      await api("POST", `/api/claims/${c.id}/notes`, { text: said });
      toast(`Noted. ${c.adjusterId ? name(c.adjusterId) : "Whoever takes it"} will see it first.`);
      changed();
    } catch (e) {
      logged.current = false;
      toast((e as Error).message, true);
    }
  };

  useKeys((_, key) => {
    if (key === "w" && asking) return void logCall(), true;
    if (key === "Escape") {
      if (panel) return setPanel(null), true;
      if (document.activeElement && ["TEXTAREA", "INPUT"].includes(document.activeElement.tagName)) return (document.activeElement as HTMLElement).blur(), true;
      return back(), true;
    }
    if (key === "[") return step(-1), true;
    if (key === "]") return step(1), true;
    if (key === "n" && can.note) return setTab("notes"), setTimeout(() => noteBox.current?.focus(), 0), true;
    if (key === "p" && canPay) return setPanel("pay"), true;
    if (key === "r" && can.reserve) return setPanel("reserve"), true;
    if (key === "m" && can.work) return setPanel("estimate"), true;
    if (key === "s" && can.status) return move(nextStatus), true;
    if (key === "a" && can.assign) return setAssign(true), true;
    if (key === "y" && signable) return setSign(signable), true;
    if (key === "d" && signable) return setSendBack(signable), true;
    if (key === "e" && can.work) return setFacts(true), true;
    if (key === "f" && can.work && c.status !== "closed") return setDiary(true), true;
    if (key === "b" && can.pay && (m.netPaidCents ?? 0) > 0) return setPanel("recover"), true;
    if (key === "h") return setTab((t) => (t === "notes" ? "history" : "notes")), true;
    return false;
  });

  const barTone = c.status === "closed" ? "done" : signable ? "red" : c.tone === "red" ? "red" : c.tone === "amber" ? "amber" : "";
  const period = periodBar(p.start, p.end, c.lossDate, today);
  const inPeriod = p.start <= c.lossDate && (!p.end || c.lossDate <= p.end);

  return (
    <div className="page">
      <div className="claim-head">
        <button className="btn ghost" onClick={back} title="Back (Esc)" style={{ marginTop: 6 }}>
          <Icon name="back" />
        </button>
        <div className="grow">
          <div className="id">
            CLAIM {c.id} · {c.office.toUpperCase()}
          </div>
          <h1>
            {c.customer} <span className="muted" style={{ fontWeight: 400 }}>· {codes.losses[c.loss]}</span>
          </h1>
          <div className="chips">
            {c.covered ? (
              <Chip tone="green">
                <Icon name="check" size={12} /> Covered
              </Chip>
            ) : (
              <Chip tone="red">
                <Icon name="cross" size={12} /> Not covered
              </Chip>
            )}
            {c.decision === "deny" && (
              <Chip tone="red" title={c.decisionReason ?? undefined}>
                Decided: we don't pay
              </Chip>
            )}
            <Chip tone="outline">{p.insured}</Chip>
            <Chip tone="outline" title={can.assign ? "Change (a)" : undefined}>
              {c.adjusterId ? (
                <>
                  <Avatar name={name(c.adjusterId)} small /> {name(c.adjusterId)}
                </>
              ) : (
                "Not handed out"
              )}
              {can.assign && (
                <Link data-film="reassign" onClick={() => setAssign(true)}>
                  change
                </Link>
              )}
            </Chip>
            <span className="muted">
              Reported {fmtDay(c.reported, today)}, {plural(c.ageDays, "day")} ago · last touched {c.silentDays === 0 ? "today" : `${plural(c.silentDays, "day")} ago`}
            </span>
          </div>
        </div>
        {viewers.length > 0 && (
          <Chip tone="blue">
            <Icon name="eye" size={13} /> {viewers.map((v) => name(v)).join(", ")} {viewers.length === 1 ? "is" : "are"} looking too
          </Chip>
        )}
        <div className="steps" role="group" aria-label="Status">
          {(["new", "open", "decided", "closed"] as const).map((s) => (
            <button key={s} data-film={`step-${s}`} className={c.status === s ? "on" : ""} disabled={!can.status || (s === "new" && c.status !== "new")} onClick={() => move(s)}>
              {s}
            </button>
          ))}
        </div>
        {at >= 0 && trail.ids.length > 1 && (
          <div className="row" style={{ gap: 4 }}>
            <button className="btn sm ghost" disabled={at === 0} onClick={() => step(-1)} title="Previous ([)">
              ‹
            </button>
            <span className="muted num">
              {at + 1} of {trail.ids.length}
            </span>
            <button className="btn sm ghost" disabled={at === trail.ids.length - 1} onClick={() => step(1)} title="Next (])">
              ›
            </button>
          </div>
        )}
      </div>

      {data.findings.length > 0 && (
        <div className="alerts">
          {uniqueFindings(data.findings).map((f) => (
            <div key={f.id} className={`alert${f.kind.startsWith("paid_") || f.kind === "duplicate_claim" ? " red" : f.kind === "closed_reserve" || f.kind === "recovered_over_paid" ? " blue" : ""}`}>
              <Icon name="warn" size={14} />
              <span className="grow">{f.message}</span>
              {f.kind === "duplicate_claim" && f.other && (
                <Link onClick={() => (data.related.find((r) => r.id === f.other)?.canOpen ? openClaim(f.other!) : toast(`${f.other} is with ${name(data.related.find((r) => r.id === f.other)?.adjusterId)}. Ask them or your supervisor.`, true))}>
                  see {f.other}
                </Link>
              )}
            </div>
          ))}
        </div>
      )}

      <div className={`nextbar ${barTone}`}>
        <span className="label">{c.status === "closed" ? "Done" : "Next"}</span>
        <b>{signable ? `${name(signable.enteredBy)} needs your signature on ${money(signable.amountCents)} to ${signable.payee}` : c.act === "wait" && !c.chasing ? `Waiting for a second signature on ${money(m.waitingCents)}` : c.next}</b>
        {/* a reason only when it adds something the step and the warnings above don't already say */}
        {c.why && c.status !== "closed" && !signable && !/over the policy limit|decided not to pay|Nothing left to do|^Under the deductible|same loss/.test(c.why) && <span className="muted">{c.why}</span>}
        <span className="right row">
          {signable && (
            <button className="btn" onClick={() => setSendBack(signable)}>
              Send back
            </button>
          )}
          {can.work && c.status !== "closed" && (
            <button className="btn ghost" data-film="diary" onClick={() => setDiary(true)} title={c.followUpNote ?? undefined}>
              {c.followUp ? `Look again ${c.followUp === today ? "today" : fmtDay(c.followUp, today)}` : "Look again on…"} <kbd>f</kbd>
            </button>
          )}
          {asking && (
            <button className="btn" onClick={logCall}>
              They're asking where it stands <kbd>w</kbd>
            </button>
          )}
          {action && (
            <button className="btn primary" data-film="next-action" onClick={action.run}>
              {action.label} <kbd>{action.key}</kbd>
            </button>
          )}
        </span>
      </div>

      <div className="claim-grid">
        {/* ---------- cover and people ---------- */}
        <div className="col">
          <section className="card" data-film="coverage">
            <header>
              <h2>Cover</h2>
              <span className="right num muted">{p.id}</span>
            </header>
            <div className="body">
              <div className="period">
                <div className="track" />
                <div className="active" style={{ left: `${period.a}%`, width: `${Math.max(1, period.b - period.a)}%` }} />
                <div className={`loss${inPeriod ? "" : " bad"}`} style={{ left: `${period.loss}%` }} />
                <span className={`losslabel${inPeriod ? "" : " bad"}`} style={period.loss > 60 ? { right: `${100 - period.loss}%` } : { left: `${period.loss}%` }}>
                  loss {fmtDay(c.lossDate, today)}
                </span>
                <span style={{ left: 0 }}>from {fmtDate(p.start)}</span>
                <span style={{ right: 0 }}>{p.end ? `to ${fmtDate(p.end)}` : "still running"}</span>
              </div>
              {p.endedBecause && <p className="muted" style={{ marginBottom: 6 }}>Ended: {p.endedBecause}</p>}
              <div className="covers" style={{ margin: "8px 0 10px" }}>
                {p.covers.map((k) => (
                  <span key={k} className={`chip${k === c.loss ? " hit" : ""}`}>
                    {shortLoss(k)}
                  </span>
                ))}
                {!p.covers.includes(c.loss) && <span className="chip miss">✕ {shortLoss(c.loss)}</span>}
              </div>
              <dl className="facts">
                <dt>Limit per claim</dt>
                <dd className="num">{money(p.limitCents)}</dd>
                <dt>Deductible</dt>
                <dd className="num">{money(p.deductibleCents)}</dd>
                <dt>Premium a year</dt>
                <dd className="num">{money(p.premiumCents)}</dd>
              </dl>
            </div>
          </section>

          <section className="card">
            <header>
              <h2>Customer</h2>
              <span className="right">
                <Link onClick={() => go(`/customers/${customer.id}`)}>{customer.id}</Link>
              </span>
            </header>
            <div className="body">
              <dl className="facts">
                <dt>Phone</dt>
                <dd className="num">{customer.phone}</dd>
                <dt>Email</dt>
                <dd className="ellipsis" title={customer.email ?? undefined}>
                  {customer.email ?? <span className="faint">none</span>}
                </dd>
                <dt>Address</dt>
                <dd>
                  {customer.address}, {customer.town}
                </dd>
                <dt>With us since</dt>
                <dd>
                  {customer.since.slice(0, 4)} · born {customer.born}
                </dd>
              </dl>
              {customer.records.length > 1 && (
                <p style={{ marginTop: 8 }}>
                  <Chip tone="blue">Also filed as {customer.records.filter((r) => r.id !== customer.id).map((r) => r.id).join(", ")}</Chip>
                </p>
              )}
              {data.related.length > 0 && (
                <>
                  <h2 style={{ margin: "12px 0 4px" }}>Other claims</h2>
                  {data.related.slice(0, 5).map((r) => (
                    <div key={r.id} className="row" style={{ padding: "2px 0" }}>
                      {r.canOpen ? (
                        <Link className="num" onClick={() => openClaim(r.id)}>
                          {r.id}
                        </Link>
                      ) : (
                        <span className="num muted" title={`With ${name(r.adjusterId)}`}>
                          {r.id}
                        </span>
                      )}
                      <span className="grow ellipsis muted">{shortLoss(r.loss)}</span>
                      <span className="muted num">{fmtDay(r.lossDate, today)}</span>
                      <Status s={r.status} />
                    </div>
                  ))}
                </>
              )}
              {data.otherPolicies.length > 0 && (
                <>
                  <h2 style={{ margin: "12px 0 4px" }}>Other policies</h2>
                  {data.otherPolicies.slice(0, 4).map((o) => (
                    <div key={o.id} className="row" style={{ padding: "2px 0" }}>
                      <span className="num muted">{o.id.slice(-4)}</span>
                      <span className="grow ellipsis">{o.insured}</span>
                      <span className="muted">{o.end ? "ended" : "live"}</span>
                    </div>
                  ))}
                </>
              )}
            </div>
          </section>
        </div>

        {/* ---------- what happened, notes, history ---------- */}
        <div className="col">
          <section className="card">
            <header>
              <h2>What happened</h2>
              <span className="right">{can.work && <button className="btn sm ghost" onClick={() => setFacts(true)}>Edit facts</button>}</span>
            </header>
            <div className="body">
              <p className="story">{c.story}</p>
              <p className="muted" style={{ marginTop: 6 }}>
                {fmtDate(c.lossDate)} · {c.place}
              </p>
              {c.closedReason && <p style={{ marginTop: 6 }}>Closed: {c.closedReason}</p>}
            </div>
          </section>

          <Files data={data} />

          <section className="card">
            <div className="tabs">
              <button className={tab === "notes" ? "on" : ""} onClick={() => setTab("notes")}>
                Notes <span className="faint">{data.notes.length}</span>
              </button>
              <button className={tab === "history" ? "on" : ""} data-film="tab-history" onClick={() => setTab("history")}>
                History <span className="faint">{data.history.length || ""}</span>
              </button>
            </div>
            {tab === "notes" ? <Notes data={data} box={noteBox} /> : <History data={data} />}
          </section>
        </div>

        {/* ---------- money ---------- */}
        <div className="col">
          <MoneyCard data={data} panel={panel} setPanel={setPanel} patch={patch} onSign={setSign} onSendBack={setSendBack} />
        </div>
      </div>

      {assign && <AssignDialog claims={[c]} onClose={() => setAssign(false)} />}
      {closing && <CloseDialog data={data} onClose={() => setClosing(false)} patch={patch} />}
      {deciding && <DecideDialog data={data} onClose={() => setDeciding(false)} patch={patch} />}
      {reopening && <ReopenDialog data={data} onClose={() => setReopening(false)} patch={patch} />}
      {diary !== null && (
        <DiaryDialog
          title={`Look at ${c.id} again`}
          start={c.followUp}
          why={c.followUpNote ?? ""}
          onClose={() => setDiary(false)}
          onSave={async (day, why) => {
            if (await patch({ followUp: day, followUpNote: why }, diary!, day ? `In the diary for ${fmtDay(day, today)}.` : "Taken out of the diary.")) setDiary(false);
          }}
        />
      )}
      {facts && <FactsDialog data={data} onClose={() => setFacts(false)} patch={patch} />}
      {sign && <SignDialog payments={[{ ...sign, customer: c.customer }]} onClose={() => setSign(null)} />}
      {sendBack && <SendBackDialog payment={sendBack} onClose={() => setSendBack(null)} />}
      {conflict && (
        <Modal
          title="Somebody changed this while you were editing"
          onClose={() => setConflict(null)}
          footer={
            <>
              <button className="btn" autoFocus onClick={() => setConflict(null)}>
                Keep theirs
              </button>
              <button className="btn primary" onClick={conflict.retry}>
                Put mine on top
              </button>
            </>
          }
        >
          <p>{conflict.message}</p>
          <dl className="facts left">
            <dt>{conflict.what} now</dt>
            <dd>
              <b>{conflict.theirs}</b>
            </dd>
            <dt>You were saving</dt>
            <dd>
              <b>{conflict.mine}</b>
            </dd>
          </dl>
          <p className="muted">Nothing of yours has been written yet.</p>
        </Modal>
      )}
    </div>
  );
}

function uniqueFindings(list: ClaimFull["findings"]) {
  const seen = new Set<string>();
  return list.filter((f) => !seen.has(f.message) && seen.add(f.message));
}

/** Polls for other people: who is here, and what they changed. */
function useLive(data: ClaimFull) {
  const [viewers, setViewers] = useState<string[]>([]);
  const { user } = useOffice();
  const name = useName();
  const historyText = useHistoryText();
  const version = useRef(data.claim.version);
  const seen = useRef(data.history.at(-1)?.seq ?? 0);
  version.current = data.claim.version;
  seen.current = Math.max(seen.current, data.history.at(-1)?.seq ?? 0);
  useEffect(() => {
    let live = true;
    const tick = async () => {
      const r = await api<{ version: number; viewers: string[]; changes: HistoryRow[] }>("GET", `/api/claims/${data.claim.id}/live?since=${seen.current}`).catch(() => null);
      if (!live || !r) return;
      setViewers((v) => (v.join() === r.viewers.join() ? v : r.viewers));
      const others = r.changes.filter((h) => h.userId !== user.id && h.seq > seen.current);
      if (others.length) {
        seen.current = r.changes.at(-1)!.seq;
        const h = others.at(-1)!;
        toast(`${name(h.userId)} just changed ${fieldName[h.field]?.toLowerCase() ?? h.field}${h.field === "note" ? "" : `: ${historyText(h.field, h.to)}`}`);
        changed();
      } else if (r.version !== version.current) changed();
    };
    void tick();
    const t = setInterval(tick, 3000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [data.claim.id, user.id, name, historyText]);
  return viewers;
}

function periodBar(start: string, end: string | null, loss: string, today: string) {
  const t = (d: string) => Date.parse(d);
  const last = end ?? today;
  const lo = Math.min(t(start), t(loss));
  const hi = Math.max(t(last), t(loss), t(today));
  const span = Math.max(1, hi - lo);
  // Old policies would squash recent detail, so keep at most eight years in view.
  const from = Math.max(lo, hi - 8 * 365 * 86_400_000, 0);
  const s = hi - from || span;
  const pct = (d: string) => Math.max(0, Math.min(100, ((t(d) - from) / s) * 100));
  return { a: pct(start), b: pct(last), loss: pct(loss) };
}

interface Conflict {
  what: string;
  mine: string;
  theirs: string;
  retry(): void;
  message: string;
}
