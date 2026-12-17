import { useEffect, useMemo, useState } from "react";
import { peekAt } from "../../api";
import { useName, useOffice } from "../../context";
import { useKeys } from "../../keys";
import { go, openClaim } from "../../nav";
import { Avatar, Chip, Icon, Status, money, plural, Link } from "../../ui";
import { AssignDialog, SendBackDialog, SignDialog, type Signable } from "../../dialogs";
import { fmtDay, shortLoss } from "../../../../shared/format";
import type { ClaimRow } from "../../../../shared/types";
import { Stat, firstName, useCursor, Splits, Figure } from "./shared";

export function Supervisor({ data }: { data: any }) {
  const { user, people, today } = useOffice();
  const name = useName();
  const [signing, setSigning] = useState<Signable[] | null>(null);
  const [back, setBack] = useState<Signable | null>(null);
  const [assign, setAssign] = useState<ClaimRow[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const sigs = data.signatures as any[];
  const mine = sigs.filter((s) => s.canSign);
  // Anything with a warning is signed one at a time, after a look.
  const clean = mine.filter((s) => !s.warnings.length);
  const [allSigs, setAllSigs] = useState(false);
  const shownSigs = allSigs || sigs.length <= 6 ? sigs : sigs.slice(0, 5);
  const free = useMemo(() => [...data.orphaned, ...data.unassigned] as ClaimRow[], [data]);
  useEffect(() => setPicked((p) => new Set([...p].filter((id) => free.some((c) => c.id === id)))), [free]);

  const ids = useMemo(() => [...sigs.map((s) => s.claimId), ...free.map((c) => c.id), ...data.attention.map((c: ClaimRow) => c.id)], [sigs, free, data]);
  const cursor = useCursor(ids, !signing && !back && !assign);
  useKeys((_, key) => {
    const sig = sigs.find((s) => s.claimId === cursor && s.canSign);
    if (key === "y" && sig) return setSigning([sig]), true;
    if (key === "x" && free.some((c) => c.id === cursor)) {
      setPicked((p) => {
        const n = new Set(p);
        if (!n.delete(cursor!)) n.add(cursor!);
        return n;
      });
      return true;
    }
    if (key === "a" && (picked.size || free.some((c) => c.id === cursor))) {
      return setAssign(free.filter((c) => (picked.size ? picked.has(c.id) : c.id === cursor))), true;
    }
    return false;
  }, 2);

  const team = data.team as any[];
  const load = (t: any) => t.open + t.overdue * 2 + t.fresh * 2 + t.urgent;
  const heaviest = Math.max(...team.filter((t) => !t.left).map(load), 1);
  const maxOpen = Math.max(...team.map((t) => t.open), 1);
  const leaver = team.find((t) => t.left && t.open);

  const headline = [
    mine.length ? `${plural(mine.length, "payment")} ${mine.length === 1 ? "needs" : "need"} your signature` : "Nothing waiting for your signature",
    leaver ? `${firstName(name(leaver.id))}'s ${plural(leaver.open, "claim")} have nobody working them` : null,
    data.unassigned.length ? `${plural(data.unassigned.length, "new claim")} to hand out` : null,
  ].filter(Boolean);

  return (
    <div className="page">
      <div className="hello">
        <div>
          <h1>Good morning, {firstName(user.name)}.</h1>
          <p>{headline.join(". ")}.</p>
        </div>
        <div className="stats">
          <Stat value={data.totals.open} label="open in your team" onClick={() => go("/claims?view=open")} />
          <Stat value={data.totals.overdue} label="overdue" tone="amber" onClick={() => go("/claims?view=overdue")} />
          <Stat value={data.totals.reserveCents} label="set aside" asMoney onClick={() => go("/numbers")} />
        </div>
      </div>

      <div className="col">
        {sigs.length > 0 && (
          <section className="card">
            <header>
              <h2>Second signature</h2>
              <Chip tone={mine.length ? "red" : ""}>{sigs.length}</Chip>
              <div className="right">
                {clean.length > 1 && (
                  <button className="btn sm" onClick={() => setSigning(clean)}>
                    Sign {clean.length === mine.length ? "all" : ""} {clean.length}
                    {clean.length < mine.length ? " without warnings" : ""} · {money(clean.reduce((s, p) => s + p.amountCents, 0))}
                  </button>
                )}
                <span className="muted">
                  <kbd>y</kbd> sign
                </span>
              </div>
            </header>
            <table className="plain">
              <thead>
                <tr>
                  <th>Claim</th>
                  <th>Customer</th>
                  <th>Pay to</th>
                  <th>Entered by</th>
                  <th>Cover</th>
                  <th className="r">Waiting</th>
                  <th className="r">Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shownSigs.map((s) => (
                  <tr key={s.id} data-cursor={s.claimId} data-film={`sig-${s.claimId}`} className={`click${cursor === s.claimId ? " cursor" : ""}`} onMouseMove={() => peekAt(s.claimId)} onClick={() => openClaim(s.claimId, sigs.map((x) => x.claimId))}>
                    <td className="num">{s.claimId}</td>
                    <td>{s.claim.customer}</td>
                    <td>
                      {s.payee}
                      {s.warnings.map((w: string) => (
                        <div key={w}>
                          <Chip tone="red">
                            <Icon name="warn" size={11} /> {w}
                          </Chip>
                        </div>
                      ))}
                    </td>
                    <td>
                      {name(s.enteredBy)} <span className="faint">up to {money(people.find((p) => p.id === s.enteredBy)?.limitCents)}</span>
                    </td>
                    <td>{s.claim.covered ? <Chip tone="green">✓ {shortLoss(s.claim.loss)}</Chip> : <Chip tone="red">Not covered</Chip>}</td>
                    <td className="r num muted">{s.date === today ? "today" : `since ${fmtDay(s.date, today)}`}</td>
                    <td className="r num">
                      <b>{money(s.amountCents)}</b>
                    </td>
                    <td className="r" style={{ whiteSpace: "nowrap" }} onClick={(e) => e.stopPropagation()}>
                      <button className="btn sm ghost" disabled={!s.canSign} onClick={() => setBack(s)}>
                        Send back
                      </button>{" "}
                      <button className="btn sm primary" data-film={`sign-${s.claimId}`} disabled={!s.canSign} onClick={() => setSigning([s])}>
                        Sign
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shownSigs.length < sigs.length && (
              <p style={{ padding: "4px 14px 8px" }}>
                <Link onClick={() => setAllSigs(true)}>Show the other {sigs.length - shownSigs.length}</Link>
              </p>
            )}
          </section>
        )}

        {data.splits.length > 0 && <Splits rows={data.splits} />}

        <section className="card">
          <header>
            <h2>Who has what</h2>
            <span className="right legend">
              <span>
                <i style={{ background: "#c4533f" }} />
                overdue
              </span>
              <span>
                <i style={{ background: "#4d86b0" }} />
                not started
              </span>
              <span>
                <i style={{ background: "var(--pine)" }} />
                under way
              </span>
            </span>
          </header>
          <table className="plain">
            <thead>
              <tr>
                <th>Adjuster</th>
                <th style={{ width: "22%" }}>Open claims</th>
                <th className="r">Overdue</th>
                <th className="r">Not started</th>
                <th className="r">To pay</th>
                <th className="r">Awaiting signature</th>
                <th className="r">Set aside</th>
                <th className="r">Longest quiet</th>
                <th className="r">Closed, 30 days</th>
              </tr>
            </thead>
            <tbody>
              {team.map((t) => (
                <tr key={t.id} className="click" data-film={`team-${t.id}`} onClick={() => go(`/claims?view=open&adjuster=${t.id}`)}>
                  <td>
                    <span className="row">
                      <Avatar name={name(t.id)} small />
                      {name(t.id)}
                      {t.left ? <Chip tone="red">left {fmtDay(t.left, today)}</Chip> : load(t) === heaviest ? <Chip tone="amber">most stretched</Chip> : null}
                    </span>
                  </td>
                  <td>
                    <span className="row">
                      <span className="num" style={{ width: 26, textAlign: "right" }}>
                        {t.open}
                      </span>
                      <span className="bar grow">
                        <i className="red" style={{ width: `${(t.overdue / maxOpen) * 100}%` }} />
                        <i className="blue" style={{ width: `${(t.fresh / maxOpen) * 100}%` }} />
                        <i style={{ width: `${(Math.max(0, t.open - t.overdue - t.fresh) / maxOpen) * 100}%` }} />
                      </span>
                    </span>
                  </td>
                  <Figure to={`/claims?view=overdue&adjuster=${t.id}`} tone={t.overdue ? "tone-red" : "faint"}>{t.overdue}</Figure>
                  <Figure to={`/claims?view=new&adjuster=${t.id}`}>{t.fresh}</Figure>
                  <Figure to={`/claims?view=topay&adjuster=${t.id}`}>{t.toPay}</Figure>
                  <Figure to={`/claims?view=waiting&adjuster=${t.id}`}>{t.waiting}</Figure>
                  <Figure to={`/claims?view=open&adjuster=${t.id}`}>{money(t.reserveCents, t.reserveCents % 100 !== 0)}</Figure>
                  <td className="r num">{t.open ? `${t.quietest} d` : "—"}</td>
                  <Figure to={`/claims?view=closed30&adjuster=${t.id}`}>{t.closed30}</Figure>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <div className="two" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)" }}>
          <section className="card">
            <header>
              <h2>Nobody is working these</h2>
              <Chip tone={free.length ? "amber" : "green"}>{free.length}</Chip>
              <div className="right">
                <button className="btn sm ghost" data-film="pick-orphans" onClick={() => setPicked(new Set(picked.size === free.length ? [] : free.map((c) => c.id)))}>
                  {picked.size === free.length && free.length ? "Select none" : "Select all"}
                </button>
                <button className="btn sm primary" data-film="assign-selected" disabled={!picked.size} onClick={() => setAssign(free.filter((c) => picked.has(c.id)))}>
                  Hand {picked.size || ""} to… <kbd>a</kbd>
                </button>
              </div>
            </header>
            <div style={{ maxHeight: 330, overflow: "auto" }}>
              <table className="plain">
                <tbody>
                  {free.map((c) => (
                    <tr key={c.id} data-cursor={c.id} className={`click${cursor === c.id ? " cursor" : ""}${picked.has(c.id) ? " picked" : ""}`} onClick={() => openClaim(c.id, free.map((x) => x.id))}>
                      <td style={{ width: 30 }} onClick={(e) => (e.stopPropagation(), setPicked((p) => new Set(p.has(c.id) ? [...p].filter((x) => x !== c.id) : [...p, c.id])))}>
                        <span className={`box${picked.has(c.id) ? " on" : ""}`}>{picked.has(c.id) && <Icon name="check" size={11} />}</span>
                      </td>
                      <td className="num muted">{c.id}</td>
                      <td className="ellipsis">{c.customer}</td>
                      <td>
                        {c.adjusterId && <Chip tone="red">{firstName(name(c.adjusterId))} left</Chip>} <Status s={c.status} />
                      </td>
                      <td className="r num">{c.reserveCents ? money(c.reserveCents) : ""}</td>
                      <td className="r num muted">{c.ageDays} d</td>
                    </tr>
                  ))}
                  {!free.length && (
                    <tr>
                      <td className="muted">Every open claim has somebody.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <header>
              <h2>Needs a look</h2>
              <span className="right">
                <Link onClick={() => go("/claims?view=overdue")}>all overdue</Link>
              </span>
            </header>
            <div style={{ maxHeight: 330, overflow: "auto" }}>
              <table className="plain">
                <tbody>
                  {data.attention.map((c: ClaimRow) => (
                    <tr key={c.id} data-cursor={c.id} className={`click${cursor === c.id ? " cursor" : ""}`} onClick={() => openClaim(c.id, data.attention.map((x: ClaimRow) => x.id))}>
                      <td className="num muted">{c.id}</td>
                      <td>{firstName(name(c.adjusterId))}</td>
                      <td className="ellipsis" style={{ maxWidth: 320 }}>
                        <span className="tone-red">{c.why}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>

      {signing && <SignDialog payments={signing} onClose={() => setSigning(null)} />}
      {back && <SendBackDialog payment={back} onClose={() => setBack(null)} />}
      {assign && <AssignDialog claims={assign} onDone={() => setPicked(new Set())} onClose={() => setAssign(null)} />}
    </div>
  );
}

// ---------------------------------------------------------------- intake
