import { useEffect, useState } from "react";
import { useName, useOffice } from "../../context";
import { useKeys } from "../../keys";
import { go, openClaim } from "../../nav";
import { Chip, Icon, plural, Link } from "../../ui";
import { AssignDialog, adjustersFor } from "../../dialogs";
import { fmtDay, shortLoss } from "../../../../shared/format";
import type { ClaimRow } from "../../../../shared/types";
import { NewClaimStart, justOpened } from "../newclaim";
import { firstName, useCursor } from "./shared";

export function Intake({ data }: { data: { toHandOn: ClaimRow[]; recent: ClaimRow[]; load: Record<string, number> } }) {
  const { user, today, people } = useOffice();
  const name = useName();
  const [assign, setAssign] = useState<ClaimRow[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  useEffect(() => setPicked((p) => new Set([...p].filter((id) => data.toHandOn.some((c) => c.id === id)))), [data]);
  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  const ids = [...data.toHandOn, ...data.recent].map((c) => c.id);
  const cursor = useCursor(ids, !assign);
  useKeys((_, key) => {
    const c = data.toHandOn.find((x) => x.id === cursor);
    if (key === "x" && c) return toggle(c.id), true;
    if (key === "a" && (picked.size || c)) return setAssign(data.toHandOn.filter((x) => (picked.size ? picked.has(x.id) : x.id === cursor))), true;
    return false;
  }, 2);
  return (
    <div className="page">
      <div className="hello">
        <div>
          <h1>Good morning, {firstName(user.name)}.</h1>
          <p>
            {data.toHandOn.length ? `${plural(data.toHandOn.length, "new claim")} waiting to be handed to an adjuster.` : "Everything that has come in is with somebody."} Who's on the phone?
          </p>
        </div>
      </div>
      {justOpened.by === user.id && (
        <div className="alert blue" style={{ marginBottom: 10 }}>
          <Icon name="check" size={14} />
          <span className="grow">{justOpened.text}</span>
          <Link onClick={() => openClaim(justOpened.id)}>open it</Link>
        </div>
      )}
      <NewClaimStart />
      <div className="two" style={{ gridTemplateColumns: "minmax(0,1.15fr) minmax(0,1fr)", marginTop: 14 }}>
        <section className="card">
          <header>
            <h2>Hand these on</h2>
            <Chip tone={data.toHandOn.length ? "amber" : "green"}>{data.toHandOn.length}</Chip>
            <span className="right muted">
              {picked.size > 0 ? (
                <button className="btn sm primary" onClick={() => setAssign(data.toHandOn.filter((x) => picked.has(x.id)))}>
                  Hand {picked.size} to…
                </button>
              ) : null}
              <kbd>x</kbd> select <kbd>a</kbd> hand over
            </span>
          </header>
          <table className="plain">
            <tbody>
              {data.toHandOn.map((c) => (
                <tr key={c.id} data-cursor={c.id} className={`click${cursor === c.id ? " cursor" : ""}${picked.has(c.id) ? " picked" : ""}`} onClick={() => openClaim(c.id, ids)}>
                  <td style={{ width: 30 }} onClick={(e) => (e.stopPropagation(), toggle(c.id))}>
                    <span className={`box${picked.has(c.id) ? " on" : ""}`}>{picked.has(c.id) && <Icon name="check" size={11} />}</span>
                  </td>
                  <td className="num muted">{c.id}</td>
                  <td>{c.customer}</td>
                  <td className="muted">{shortLoss(c.loss)}</td>
                  <td className="muted">{c.office}</td>
                  <td className="r num muted">{fmtDay(c.reported, today)}</td>
                  <td className="r" onClick={(e) => e.stopPropagation()}>
                    <button className="btn sm" onClick={() => setAssign([c])}>
                      Hand to…
                    </button>
                  </td>
                </tr>
              ))}
              {!data.toHandOn.length && (
                <tr>
                  <td className="muted">Nothing waiting.</td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
        <div className="col">
          <section className="card">
            <header>
              <h2>Who has room</h2>
            </header>
            <table className="plain">
              <tbody>
                {["North Shore", "South Shore", "Harbor"].map((office) => (
                  <tr key={office}>
                    <td className="muted" style={{ width: 96, whiteSpace: "nowrap" }}>
                      {office}
                    </td>
                    <td>
                      <span className="row wrap">
                        {adjustersFor(people, office)
                          .sort((a, b) => (data.load[a.id] ?? 0) - (data.load[b.id] ?? 0))
                          .map((p) => (
                            <Chip key={p.id} tone="outline">
                              {firstName(p.name)}{" "}
                              <Link className="figure" onClick={() => go(`/claims?view=open&adjuster=${p.id}`)}>
                                <b>{data.load[p.id] ?? 0}</b>
                              </Link>
                            </Chip>
                          ))}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="card">
            <header>
              <h2>Came in this week</h2>
              <span className="right muted">{data.recent.length}</span>
            </header>
            <table className="plain">
              <tbody>
                {data.recent.slice(0, 14).map((c) => (
                  <tr key={c.id} data-cursor={c.id} className={`click${cursor === c.id ? " cursor" : ""}`} onClick={() => openClaim(c.id, ids)}>
                    <td className="num muted">{c.id}</td>
                    <td className="ellipsis">{c.customer}</td>
                    <td className="muted">{name(c.adjusterId)}</td>
                    <td className="r num muted">{fmtDay(c.reported, today)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>
      {assign && <AssignDialog claims={assign} onDone={() => setPicked(new Set())} onClose={() => setAssign(null)} />}
    </div>
  );
}

// ---------------------------------------------------------------- auditor
