import { useData } from "../../api";
import { useName, useOffice } from "../../context";
import { go, openClaim } from "../../nav";
import { Chip, Icon, money, plural, Link } from "../../ui";
import { fmtDate, fmtDay } from "../../../../shared/format";
import { Stat, firstName, Splits, FINDING_TITLES } from "./shared";

export function Auditor({ data }: { data: any }) {
  const { user, today } = useOffice();
  const name = useName();
  const verify = useData<{ ok: boolean; entries: number; head?: string }>("/api/history/verify").data;
  const order = Object.keys(FINDING_TITLES);
  const findings = [...data.findings].sort((a: any, b: any) => order.indexOf(a.kind) - order.indexOf(b.kind));
  return (
    <div className="page">
      <div className="hello">
        <div>
          <h1>Good morning, {firstName(user.name)}.</h1>
          <p>You can read everything here and change nothing.</p>
        </div>
        <div className="stats">
          <Stat value={data.report.openClaims} label="open claims" onClick={() => go("/claims?view=open")} />
          <Stat value={data.report.openReserveCents} label="set aside" asMoney onClick={() => go("/numbers")} />
          <Stat value={data.report.paidCents} label="paid, all time" asMoney onClick={() => go("/numbers")} />
          <Stat value={data.report.overdueClaims} label="overdue" tone="amber" onClick={() => go("/claims?view=overdue")} />
        </div>
      </div>
      <div className="two">
        <div className="col">
          <section className="card">
            <header>
              <h2>Worth your time</h2>
              <span className="right">
                <Link onClick={() => go("/data")}>every item</Link>
              </span>
            </header>
            <table className="plain">
              <tbody>
                {findings.map((f: any) => (
                  <tr key={f.kind} className="click" onClick={() => go(`/data?kind=${f.kind}`)}>
                    <td style={{ width: 62 }}>
                      <Chip tone={FINDING_TITLES[f.kind]?.[1]}>{f.count}</Chip>
                    </td>
                    <td>{FINDING_TITLES[f.kind]?.[0] ?? f.kind}</td>
                    <td className="r num">{f.amountCents ? money(f.amountCents) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          {data.splits.length > 0 && <Splits rows={data.splits} />}
          <section className="card">
            <header>
              <h2>Waiting for a second signature</h2>
              <span className="right muted">{data.held.length}</span>
            </header>
            <table className="plain">
              <tbody>
                {data.held.map((p: any) => (
                  <tr key={p.id} className="click" onClick={() => openClaim(p.claimId)}>
                    <td className="num muted">{p.claimId}</td>
                    <td>{p.customer}</td>
                    <td>{p.payee}</td>
                    <td>{name(p.enteredBy)}</td>
                    <td className="r num muted">{fmtDay(p.date, today)}</td>
                    <td className="r num">{money(p.amountCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
        <div className="col">
          <section className="card">
            <header>
              <h2>History</h2>
              <span className="right">
                <Link onClick={() => go("/log")}>full log</Link>
              </span>
            </header>
            <div className="body">
              {verify && (
                <div className="row" style={{ color: verify.ok ? "var(--pine)" : "var(--red)", fontWeight: 600, marginBottom: 6 }}>
                  <Icon name={verify.ok ? "lock" : "warn"} />
                  {!verify.ok ? "The chain is broken" : verify.entries ? `Chain checked: ${plural(verify.entries, "entry", "entries")}, none altered` : "Chain checked: nothing altered"}
                </div>
              )}
              {data.recent.map((h: any) => (
                <div key={h.seq} className="row" style={{ padding: "2px 0" }}>
                  <span className="muted num">{h.at.slice(11, 16)}</span>
                  <span className="grow ellipsis">
                    {name(h.userId)} · {h.field} · {h.claimId}
                  </span>
                </div>
              ))}
              {!data.recent.length && <p className="muted">No changes since the data was brought over on {fmtDate("2026-12-01")}.</p>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
