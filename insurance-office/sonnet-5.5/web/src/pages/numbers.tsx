/**
 * Every figure here is added up from the same rows the lists show, so opening a
 * number gives exactly the rows behind it, with a total that matches.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useData } from "../api";
import { useName, useOffice } from "../context";
import { useKeys } from "../keys";
import { go, openClaim } from "../nav";
import { Icon, Status, cap, money, plural, useCount, Link } from "../ui";
import { download, toCsv, type Column } from "../table";
import { fmtDate } from "../../../shared/format";
import type { ClaimRow } from "../../../shared/types";
import { AGES } from "./claims";

interface Drill<R = any> {
  id: string;
  title: string;
  rows: R[];
  columns: Column<R>[];
  /** What each row contributes; the footer adds these up. */
  value(r: R): number;
  isMoney: boolean;
  expected: number;
  open?(r: R): void;
}

export function NumbersPage() {
  const { user, codes, today } = useOffice();
  const name = useName();
  const claims = useData<ClaimRow[]>("/api/claims").data;
  const payments = useData<any[]>("/api/payments").data;
  const policies = useData<any[]>("/api/policies").data;
  const official = useData<{ openClaims: number; openReserveCents: number; paidCents: number; overdueClaims: number }>("/api/report").data;
  const [drill, setDrill] = useState<string>("open");
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const panel = useRef<HTMLDivElement>(null);
  const adjuster = user.role === "ADJUSTER";

  // The same scope the report uses: own claims, the team's, or everything.
  const scope = useMemo(() => (claims ?? []).filter((c) => (adjuster ? c.adjusterId === user.id : true)), [claims, adjuster, user.id]);
  const open = useMemo(() => scope.filter((c) => c.status !== "closed"), [scope]);
  const ids = useMemo(() => new Set(scope.map((c) => c.id)), [scope]);
  const paidRows = useMemo(() => (payments ?? []).filter((p) => p.status === "issued" && ids.has(p.claimId)), [payments, ids]);
  const orphans = useMemo(() => (payments ?? []).filter((p) => p.status === "issued" && !p.customer), [payments]);
  const book = useMemo(() => (policies ?? []).filter((p) => user.role !== "SUPERVISOR" || p.office === user.team), [policies, user]);

  const years = useMemo(() => {
    const first = Math.min(...scope.map((c) => Number(c.lossDate.slice(0, 4))), Number(today.slice(0, 4)));
    return Array.from({ length: Number(today.slice(0, 4)) - first + 1 }, (_, i) => Number(today.slice(0, 4)) - i);
  }, [scope, today]);

  /** Premium earned in one year: a year's premium × the share of that year the policy ran. */
  const earned = useMemo(() => {
    const from = Date.parse(`${year}-01-01`);
    const to = Date.parse(`${year + 1}-01-01`);
    const until = Math.min(to, Date.parse(today) + 86_400_000);
    const days = (to - from) / 86_400_000;
    return book
      .map((p) => {
        const a = Math.max(from, Date.parse(p.start));
        const b = Math.min(until, p.end ? Date.parse(p.end) + 86_400_000 : until);
        const d = Math.max(0, Math.round((b - a) / 86_400_000));
        return { ...p, days: d, earnedCents: Math.round((p.premiumCents * d) / days) };
      })
      .filter((p) => p.days > 0);
  }, [book, year, today]);

  const sum = <T,>(list: T[], f: (x: T) => number) => list.reduce((s, x) => s + f(x), 0);
  const totals = {
    open: open.length,
    reserve: sum(open, (c) => c.reserveCents),
    paid: sum(paidRows, (p) => p.amountCents),
    overdue: open.filter((c) => c.overdue).length,
  };

  const claimColumns = (valueCol: Column<ClaimRow>[]): Column<ClaimRow>[] => [
    { key: "id", label: "Claim", width: "", text: (c) => c.id },
    { key: "customer", label: "Customer", width: "", text: (c) => c.customer },
    { key: "product", label: "Product", width: "", text: (c) => codes.products[c.product]! },
    { key: "adjuster", label: "Adjuster", width: "", text: (c) => (c.adjusterId ? name(c.adjusterId) : "—") },
    { key: "status", label: "Status", width: "", text: (c) => cap(c.status), render: (c) => <Status s={c.status} /> },
    { key: "loss", label: "Loss date", width: "", text: (c) => fmtDate(c.lossDate) },
    ...valueCol,
  ];
  const reserveCol: Column<ClaimRow>[] = [{ key: "r", label: "Set aside", width: "", right: true, text: (c) => money(c.reserveCents, true) }];
  const paidCol: Column<ClaimRow>[] = [{ key: "p", label: "Paid less recovered", width: "", right: true, text: (c) => money(c.paidCents ?? 0, true) }];
  const paymentColumns: Column<any>[] = [
    { key: "id", label: "Payment", width: "", text: (p) => p.id },
    { key: "date", label: "Date", width: "", text: (p) => fmtDate(p.date) },
    { key: "claim", label: "Claim", width: "", text: (p) => p.claimId },
    { key: "customer", label: "Customer", width: "", text: (p) => p.customer ?? "No such claim" },
    { key: "payee", label: "Payee", width: "", text: (p) => p.payee },
    { key: "by", label: "Entered by", width: "", text: (p) => name(p.enteredBy) },
    { key: "amount", label: "Amount", width: "", right: true, text: (p) => money(p.amountCents, true) },
  ];
  const premiumColumns: Column<any>[] = [
    { key: "id", label: "Policy", width: "", text: (p) => p.id },
    { key: "customer", label: "Customer", width: "", text: (p) => p.customer },
    { key: "insured", label: "Insured", width: "", text: (p) => p.insured },
    { key: "prem", label: "A year", width: "", right: true, text: (p) => money(p.premiumCents) },
    { key: "days", label: `Days in ${year}`, width: "", right: true, text: (p) => String(p.days) },
    { key: "earned", label: "Earned", width: "", right: true, text: (p) => money(p.earnedCents, true) },
  ];

  const claimDrill = (id: string, title: string, rows: ClaimRow[], kind: "count" | "reserve" | "paid", expected: number): Drill<ClaimRow> => ({
    id,
    title,
    rows: [...rows].sort((a, b) => (kind === "reserve" ? b.reserveCents - a.reserveCents : kind === "paid" ? (b.paidCents ?? 0) - (a.paidCents ?? 0) : b.ageDays - a.ageDays)),
    columns: claimColumns(kind === "paid" ? paidCol : reserveCol),
    value: (c) => (kind === "count" ? 1 : kind === "reserve" ? c.reserveCents : (c.paidCents ?? 0)),
    isMoney: kind !== "count",
    expected,
    open: (c) => openClaim(c.id, rows.map((x) => x.id)),
  });

  const productOf = (p: string) => ({
    premium: earned.filter((e) => e.product === p),
    claims: scope.filter((c) => c.product === p && Number(c.lossDate.slice(0, 4)) === year),
  });

  const months = useMemo(() => {
    const out: string[] = [];
    let [y, m] = today.split("-").map(Number) as [number, number];
    for (let i = 0; i < 24; i++) {
      out.unshift(`${y}-${String(m).padStart(2, "0")}`);
      if (--m === 0) (m = 12), y--;
    }
    return out;
  }, [today]);

  // The monthly report, counted as the old one was: one row per office, or per desk for a team.
  const rowKey = (c: { office: string; adjusterId: string | null }) => (user.role === "SUPERVISOR" ? (c.adjusterId ?? "none") : c.office);
  const byClaim = new Map(scope.map((c) => [c.id, rowKey(c)]));
  const report = [...new Set(scope.map(rowKey))]
    .map((key) => {
      const claimsHere = open.filter((c) => rowKey(c) === key);
      const paidHere = paidRows.filter((p) => byClaim.get(p.claimId) === key);
      return {
        key,
        label: user.role === "SUPERVISOR" ? (key === "none" ? "Not handed out" : name(key)) : key,
        open: claimsHere,
        payments: paidHere,
        reserve: sum(claimsHere, (c) => c.reserveCents),
        paid: sum(paidHere, (p) => p.amountCents),
        overdue: claimsHere.filter((c) => c.overdue).length,
      };
    })
    .sort((x, y) => x.label.localeCompare(y.label));
  const exportReport = () => {
    const cols: Column<(typeof report)[number]>[] = [
      { key: "who", label: user.role === "SUPERVISOR" ? "Adjuster" : "Office", width: "", text: (r) => r.label },
      { key: "open", label: "Open claims", width: "", text: (r) => String(r.open.length) },
      { key: "reserve", label: "Set aside", width: "", text: (r) => money(r.reserve, true) },
      { key: "paid", label: "Paid, less what came back", width: "", text: (r) => money(r.paid, true) },
      { key: "overdue", label: "Overdue", width: "", text: (r) => String(r.overdue) },
    ];
    const total = { key: "total", label: "All", open, payments: paidRows, reserve: totals.reserve, paid: totals.paid, overdue: totals.overdue };
    download(`monthly-report-${today}.csv`, toCsv([...report, total], cols));
  };

  const current = ((): Drill | null => {
    const [kind, a, b] = drill.split(":");
    if (kind === "open") return claimDrill("open", "Open claims", open, "count", totals.open);
    if (kind === "reserve") return claimDrill("reserve", "Money set aside on open claims", open.filter((c) => c.reserveCents), "reserve", totals.reserve);
    if (kind === "paid")
      return { id: "paid", title: "Every payment that went out, and everything that came back", rows: [...paidRows].reverse(), columns: paymentColumns, value: (p) => p.amountCents, isMoney: true, expected: totals.paid, open: (p) => openClaim(p.claimId) };
    if (kind === "overdue") return claimDrill("overdue", "Open claims with nothing happening for more than 30 days", open.filter((c) => c.overdue), "count", totals.overdue);
    if (kind === "rep") {
      const row = report.find((r) => r.key === a);
      if (!row) return null;
      if (b === "paid")
        return { id: drill, title: `Paid: ${row.label}`, rows: [...row.payments].reverse(), columns: paymentColumns, value: (p) => p.amountCents, isMoney: true, expected: row.paid, open: (p) => openClaim(p.claimId) };
      const rows = b === "overdue" ? row.open.filter((c) => c.overdue) : b === "reserve" ? row.open.filter((c) => c.reserveCents) : row.open;
      return claimDrill(drill, `${b === "overdue" ? "Overdue" : b === "reserve" ? "Set aside" : "Open claims"}: ${row.label}`, rows, b === "reserve" ? "reserve" : "count", b === "reserve" ? row.reserve : b === "overdue" ? row.overdue : row.open.length);
    }
    if (kind === "age") {
      const [, label, lo, hi] = AGES.find((x) => x[0] === a)!;
      const rows = open.filter((c) => c.ageDays >= lo && c.ageDays <= hi);
      return claimDrill(drill, `Open claims reported ${label} ago`, rows, "count", rows.length);
    }
    if (kind === "who") {
      const rows = open.filter((c) => (c.adjusterId ?? "none") === a && c.reserveCents);
      return claimDrill(drill, `Set aside: ${a === "none" ? "not handed out" : name(a)}`, rows, "reserve", sum(rows, (c) => c.reserveCents));
    }
    if (kind === "month") {
      const rows = paidRows.filter((p) => p.date.startsWith(a!));
      return { id: drill, title: `Paid in ${monthName(a!)}`, rows, columns: paymentColumns, value: (p) => p.amountCents, isMoney: true, expected: sum(rows, (p) => p.amountCents), open: (p) => openClaim(p.claimId) };
    }
    if (kind === "lr") {
      const set =
        a === "all"
          ? { premium: earned, claims: scope.filter((c) => Number(c.lossDate.slice(0, 4)) === year) }
          : productOf(a!);
      const label = `${a === "all" ? "All products" : codes.products[a!]}, ${year}`;
      if (b === "losses") {
        const lost = (c: ClaimRow) => (c.paidCents ?? 0) + (c.status !== "closed" ? c.reserveCents : 0);
        const rows = set.claims.filter(lost).sort((x, y) => lost(y) - lost(x));
        const both: Column<ClaimRow>[] = [...paidCol, ...reserveCol, { key: "l", label: "Loss so far", width: "", right: true, text: (c) => money(lost(c), true) }];
        return { id: drill, title: `${label}: losses so far, against ${money(sum(set.premium, (p) => p.earnedCents))} of premium`, rows, columns: claimColumns(both), value: lost, isMoney: true, expected: sum(rows, lost), open: (c) => openClaim(c.id) };
      }
      if (b === "premium") return { id: drill, title: `${label}: premium earned`, rows: set.premium, columns: premiumColumns, value: (p) => p.earnedCents, isMoney: true, expected: sum(set.premium, (p) => p.earnedCents) };
      if (b === "paid") {
        const rows = set.claims.filter((c) => c.paidCents);
        return claimDrill(drill, `${label}: paid on losses of that year`, rows, "paid", sum(rows, (c) => c.paidCents ?? 0));
      }
      const rows = set.claims.filter((c) => c.status !== "closed" && c.reserveCents);
      return claimDrill(drill, `${label}: still set aside on losses of that year`, rows, "reserve", sum(rows, (c) => c.reserveCents));
    }
    return null;
  })();

  const show = (id: string) => {
    setDrill(id);
    setTimeout(() => {
      const el = panel.current;
      const page = el?.closest<HTMLElement>(".page");
      if (!el || !page) return;
      // bring up as much of the rows as fits, without losing the top of them
      const top = el.offsetTop - page.offsetTop - 12;
      const need = Math.min(top, el.offsetTop - page.offsetTop + el.offsetHeight - page.clientHeight + 16);
      if (need > page.scrollTop) page.scrollTo({ top: need, behavior: "smooth" });
    }, 30);
  };
  useKeys((_, key) => {
    const i = ["1", "2", "3", "4"].indexOf(key);
    if (i >= 0) return show(["open", "reserve", "paid", "overdue"][i]!), true;
    return false;
  });

  if (!claims || !payments || !policies) return <div className="page" />;
  const agree = official && official.openClaims === totals.open && official.openReserveCents === totals.reserve && official.paidCents === totals.paid && official.overdueClaims === totals.overdue;

  const byAge = AGES.map(([key, label, lo, hi]) => {
    const rows = open.filter((c) => c.ageDays >= lo && c.ageDays <= hi);
    return { key: `age:${key}`, label, value: rows.length, text: String(rows.length), tip: `${plural(rows.length, "claim")}, ${money(sum(rows, (c) => c.reserveCents))} set aside` };
  });
  const holders = [...new Set(open.map((c) => c.adjusterId ?? "none"))];
  const byWho = holders
    .map((id) => {
      const rows = open.filter((c) => (c.adjusterId ?? "none") === id);
      return { id, value: sum(rows, (c) => c.reserveCents), n: rows.length };
    })
    .sort((a, b) => b.value - a.value);
  const byMonth = months.map((m) => {
    const rows = paidRows.filter((p) => p.date.startsWith(m));
    const value = sum(rows, (p) => p.amountCents);
    return { key: `month:${m}`, label: m.slice(5) === "01" ? `Jan ${m.slice(2, 4)}` : monthName(m).slice(0, 3), value, text: compact(value), tip: `${monthName(m)}: ${money(value)} net, ${plural(rows.length, "payment")}` };
  });
  const whoMax = Math.max(1, ...byWho.map((w) => w.value));

  return (
    <div className="page">
      <div className="hello">
        <div>
          <h1>Numbers</h1>
          <p>
            {adjuster ? "Your own claims" : user.role === "SUPERVISOR" ? `${user.team}` : "The whole company"}, as they stand on {fmtDate(today)}. Click anything to see the rows behind it.
          </p>
        </div>
        <div className="right">{agree && <span className="sumcheck"><Icon name="check" /> Agrees with the report to the cent</span>}</div>
      </div>

      <div className="kpis">
        <Kpi id="open" drill={drill} show={show} value={totals.open} label="open claims" />
        <Kpi id="reserve" drill={drill} show={show} value={totals.reserve} money label="set aside on them" />
        <Kpi id="paid" drill={drill} show={show} value={totals.paid} money label="paid, less what came back (all claims, ever)" />
        <Kpi id="overdue" drill={drill} show={show} value={totals.overdue} label="overdue: nothing for over 30 days" />
      </div>

      {orphans.length > 0 && (user.role === "AUDITOR" || user.role === "SUPERVISOR") && (
        <div className="alert" style={{ marginBottom: 14 }}>
          <Icon name="warn" size={14} />
          <span className="grow">
            Not counted in “paid”: {money(sum(orphans, (p) => p.amountCents), true)} paid on claim {orphans.map((p) => p.claimId).join(", ")}, which didn't come across from the old program.
            {user.role === "AUDITOR" && <> With it, everything that went out less what came back is {money(sum((payments ?? []).filter((p) => p.status === "issued"), (p) => p.amountCents), true)}.</>}
          </span>
          <Link onClick={() => go("/data?kind=orphan_payment")}>see it</Link>
        </div>
      )}

      {!adjuster && (
        <section className="card" style={{ marginBottom: 14 }}>
          <header>
            <h2>The monthly report</h2>
            <span className="muted">as at {fmtDate(today)}, counted as the old one was</span>
            <span className="right">
              <button className="btn sm" data-film="export-report" onClick={exportReport}>
                <Icon name="download" size={13} /> Export
              </button>
            </span>
          </header>
          <table className="plain">
            <thead>
              <tr>
                <th>{user.role === "SUPERVISOR" ? "Adjuster" : "Office"}</th>
                <th className="r">Open claims</th>
                <th className="r">Set aside</th>
                <th className="r">Paid, less what came back</th>
                <th className="r">Overdue</th>
              </tr>
            </thead>
            <tbody>
              {report.map((r) => (
                <tr key={r.key}>
                  <td>{r.label}</td>
                  <Cell id={`rep:${r.key}:open`} drill={drill} show={show} v={r.open.length} plain />
                  <Cell id={`rep:${r.key}:reserve`} drill={drill} show={show} v={r.reserve} />
                  <Cell id={`rep:${r.key}:paid`} drill={drill} show={show} v={r.paid} />
                  <Cell id={`rep:${r.key}:overdue`} drill={drill} show={show} v={r.overdue} plain />
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>All</td>
                <Cell id="open" drill={drill} show={show} v={totals.open} plain />
                <Cell id="reserve" drill={drill} show={show} v={totals.reserve} />
                <Cell id="paid" drill={drill} show={show} v={totals.paid} />
                <Cell id="overdue" drill={drill} show={show} v={totals.overdue} plain />
              </tr>
            </tfoot>
          </table>
        </section>
      )}

      <div className="charts">
        <section className="card chart">
          <header>
            <h2>Open claims by age</h2>
          </header>
          <div className="body">
            <Columns data={byAge} active={drill} onPick={show} height={170} />
          </div>
        </section>
        <section className="card chart">
          <header>
            <h2>Set aside, by who has it</h2>
          </header>
          <div className="body" style={{ maxHeight: 215, overflow: "auto" }}>
            {byWho.map((w) => (
              <div key={w.id} className="row hit" style={{ cursor: "pointer", padding: "3px 0", fontWeight: drill === `who:${w.id}` ? 650 : 400 }} onClick={() => show(`who:${w.id}`)} title={`${plural(w.n, "open claim")}`}>
                <span style={{ width: 118 }} className="ellipsis">
                  {w.id === "none" ? "Not handed out" : name(w.id)}
                </span>
                <span className="grow" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: `${(w.value / whoMax) * 100}%`, height: 10, background: "var(--pine)", borderRadius: "0 4px 4px 0", minWidth: 2 }} />
                </span>
                <span className="num" style={{ width: 90, textAlign: "right" }}>
                  {money(Math.round(w.value / 100) * 100)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="charts">
        <section className="card chart">
          <header>
            <h2>Paid each month, net</h2>
            <span className="right muted">last 24 months</span>
          </header>
          <div className="body">
            <Columns data={byMonth} active={drill} onPick={show} height={150} sparse />
          </div>
        </section>
        <section className="card">
          <header>
            <h2>Losses against premium</h2>
            <span className="right">
              <select value={year} aria-label="Year" onChange={(e) => setYear(Number(e.target.value))}>
                {years.map((y) => (
                  <option key={y} value={y}>
                    Losses of {y}
                    {y === Number(today.slice(0, 4)) ? " so far" : ""}
                  </option>
                ))}
              </select>
            </span>
          </header>
          {adjuster ? (
            <div className="body muted">Premium belongs to an office, not to one adjuster. Your supervisor and the auditors see this.</div>
          ) : (
            <>
              <table className="plain">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th className="r">Premium earned</th>
                    <th className="r">Paid</th>
                    <th className="r">Still set aside</th>
                    <th className="r">Losses ÷ premium</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(codes.products).map(([p, label]) => {
                    const set = productOf(p);
                    const prem = sum(set.premium, (x) => x.earnedCents);
                    const paid = sum(set.claims, (c) => c.paidCents ?? 0);
                    const res = sum(set.claims, (c) => (c.status !== "closed" ? c.reserveCents : 0));
                    const ratio = prem ? (paid + res) / prem : 0;
                    return (
                      <tr key={p}>
                        <td>{label}</td>
                        <Cell id={`lr:${p}:premium`} drill={drill} show={show} v={prem} />
                        <Cell id={`lr:${p}:paid`} drill={drill} show={show} v={paid} />
                        <Cell id={`lr:${p}:reserve`} drill={drill} show={show} v={res} />
                        <td className="r num">
                          <span className="row" style={{ justifyContent: "flex-end" }}>
                            <span className="bar" style={{ width: 90 }}>
                              <i className={ratio > 1 ? "red" : ratio > 0.7 ? "amber" : ""} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
                            </span>
                            <Link data-film={`lr:${p}:losses`} onClick={() => show(`lr:${p}:losses`)} style={{ width: 44, fontWeight: 650 }}>
                              {Math.round(ratio * 100)}%
                            </Link>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td>All</td>
                    {(() => {
                      const inYear = scope.filter((c) => Number(c.lossDate.slice(0, 4)) === year);
                      const prem = sum(earned, (x) => x.earnedCents);
                      const paid = sum(inYear, (c) => c.paidCents ?? 0);
                      const res = sum(inYear, (c) => (c.status !== "closed" ? c.reserveCents : 0));
                      return (
                        <>
                          <Cell id="lr:all:premium" drill={drill} show={show} v={prem} />
                          <Cell id="lr:all:paid" drill={drill} show={show} v={paid} />
                          <Cell id="lr:all:reserve" drill={drill} show={show} v={res} />
                          <td className="r num">
                            <Link onClick={() => show("lr:all:losses")}>{prem ? `${Math.round(((paid + res) / prem) * 100)}%` : "—"}</Link>
                          </td>
                        </>
                      );
                    })()}
                  </tr>
                </tfoot>
              </table>
              <p className="muted" style={{ padding: "6px 14px 10px", fontSize: 11.5 }}>
                Premium is each policy's yearly premium for the days it ran that year. The old data has no premium history.
              </p>
            </>
          )}
        </section>
      </div>

      <div ref={panel}>{current && <DrillTable d={current} today={today} />}</div>
    </div>
  );
}

function Kpi({ id, drill, show, value, label, money: isMoney }: { id: string; drill: string; show(id: string): void; value: number; label: string; money?: boolean }) {
  const n = useCount(value);
  return (
    <button className={`kpi${drill === id ? " on" : ""}`} data-film={`kpi-${id}`} onClick={() => show(id)}>
      <b>{isMoney ? money(n, value % 100 !== 0) : n.toLocaleString("en-US")}</b>
      <span>{label}</span>
    </button>
  );
}

function Cell({ id, drill, show, v, plain }: { id: string; drill: string; show(id: string): void; v: number; plain?: boolean }) {
  return (
    <td className="r num">
      <Link data-film={id} onClick={() => show(id)} style={drill === id ? { fontWeight: 700, textDecoration: "underline" } : {}}>
        {plain ? v.toLocaleString("en-US") : money(v)}
      </Link>
    </td>
  );
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthName = (m: string) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
const compact = (c: number) => (Math.abs(c) >= 100_000_00 ? `$${Math.round(c / 100_000)}k` : Math.abs(c) >= 1_000_00 ? `$${(c / 100_000).toFixed(1)}k` : `$${Math.round(c / 100)}`);

/** Thin columns with rounded tops; values on the tallest ones (all of them when there are few). */
function Columns({ data, height, active, onPick, sparse }: { data: { key: string; label: string; value: number; text: string; tip: string }[]; height: number; active: string; onPick(k: string): void; sparse?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const top = [...data].sort((a, b) => b.value - a.value).slice(0, 3).map((d) => d.key);
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(t);
  }, []);
  return (
    <div style={{ display: "flex", gap: sparse ? 2 : 14, alignItems: "flex-end", height: height + 34 }}>
      {data.map((d, i) => (
        <div key={d.key} className="hit" data-film={d.key} title={d.tip} onClick={() => onPick(d.key)} style={{ flex: 1, minWidth: 0, cursor: "pointer", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", height: "100%" }}>
          <span className="num" style={{ fontSize: 11, fontWeight: 650, whiteSpace: "nowrap", visibility: !sparse || top.includes(d.key) || active === d.key ? "visible" : "hidden" }}>
            {d.text}
          </span>
          <div
            style={{
              width: sparse ? "100%" : "58%",
              maxWidth: 64,
              height: grown ? Math.max(d.value ? 2 : 0, (Math.max(0, d.value) / max) * height) : 0,
              background: active === d.key ? "var(--ink)" : "var(--pine)",
              borderRadius: "4px 4px 0 0",
              transition: `height 0.4s ${i * 0.006}s cubic-bezier(.2,.7,.3,1)`,
            }}
          />
          <div style={{ borderTop: "1px solid var(--line-2)", width: "100%", textAlign: "center", fontSize: 10.5, color: "var(--muted)", paddingTop: 3, height: 18, whiteSpace: "nowrap", overflow: "visible" }}>
            {!sparse || i % 3 === 0 ? d.label : ""}
          </div>
        </div>
      ))}
    </div>
  );
}

function DrillTable({ d, today }: { d: Drill; today: string }) {
  const [limit, setLimit] = useState(100);
  useEffect(() => setLimit(100), [d.id]);
  const total = d.rows.reduce((s, r) => s + d.value(r), 0);
  const last = d.columns.length - 1;
  return (
    <section className="card drill" key={d.id} data-film="drill">
      <header>
        <h2>{d.title}</h2>
        <span className="muted">{plural(d.rows.length, "row")}</span>
        <div className="right">
          <span className="sumcheck" data-film="sumcheck">
            {total === d.expected ? (
              <>
                <Icon name="check" /> rows add up to {d.isMoney ? money(total, true) : total.toLocaleString("en-US")}
              </>
            ) : (
              <span className="tone-red">rows add up to {money(total)} — expected {money(d.expected)}</span>
            )}
          </span>
          <button className="btn sm" onClick={() => download(`${d.id.replace(/:/g, "-")}-${today}.csv`, toCsv(d.rows, d.columns))}>
            <Icon name="download" size={13} /> Export
          </button>
        </div>
      </header>
      <table className="plain">
        <thead>
          <tr>
            {d.columns.map((c) => (
              <th key={c.key} className={c.right ? "r" : ""}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {d.rows.slice(0, limit).map((r, i) => (
            <tr key={(r.id ?? i) + String(i)} className={d.open && (r.customer ?? true) ? "click" : ""} onClick={() => d.open?.(r)}>
              {d.columns.map((c) => (
                <td key={c.key} className={c.right ? "r num" : ""}>
                  {c.render ? c.render(r) : c.text(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={last}>
              {d.rows.length > limit ? (
                <>
                  <Link onClick={() => setLimit(d.rows.length)}>Show all {d.rows.length.toLocaleString("en-US")} rows</Link> <span className="muted">(the total counts every one)</span>
                </>
              ) : (
                "Total"
              )}
            </td>
            <td className="r num">{d.isMoney ? money(total, true) : total.toLocaleString("en-US")}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}
