/** What was wrong in the old data, and the log of everything changed since. */
import { useMemo, useState } from "react";
import { useData } from "../api";
import { useName, useOffice } from "../context";
import { go, openClaim } from "../nav";
import { Chip, Icon, money, plural, Link } from "../ui";
import { DataTable, download, toCsv, useSorted, type Column } from "../table";
import { ListToolbar, Select, useListState } from "../listpage";
import { FINDING_TITLES } from "./morning/shared";
import { useHistoryText } from "./claim/timeline";
import { fmtDate } from "../../../shared/format";
import type { Finding, HistoryRow } from "../../../shared/types";

const DONE: Record<string, string> = {
  paid_outside_cover: "Kept exactly as paid. The claim says so, and nothing more can be paid on it.",
  paid_over_limit: "Kept as paid. The claim shows the excess, and the server refuses any further payment.",
  orphan_payment: "Kept in the payment list, marked “no such claim”. Not counted in any claim's total; shown beside the totals.",
  duplicate_claim: "Both claims kept. Each warns about the other, so it is looked at before more is paid. A supervisor can close one.",
  reserve_uncovered: "Left as it was: releasing money is an adjuster's decision. It is on their morning list.",
  adjuster_left: "Put in front of their supervisor to hand out, with a button that shares them evenly.",
  closed_reserve: "Left as recorded. Totals count open claims only; anyone who can work the claim can release it.",
  recovered_over_paid: "Kept as received: the money did come in. Cents, on closed claims.",
  duplicate_customer: "Records linked, not merged: each keeps its number and policies; screens show them as one person.",
  outside_period: "Shown as not covered. The server will not pay them.",
  not_covered_kind: "Shown as not covered. The server will not pay them.",
};

export function DataPage({ params }: { params: URLSearchParams }) {
  const { user, cleanup, counts, today } = useOffice();
  const { data } = useData<Finding[]>("/api/findings");
  const only = params.get("kind");
  const [open, setOpen] = useState<Record<string, number>>({});
  const groups = useMemo(() => {
    const m = new Map<string, Finding[]>();
    const seen = new Set<string>();
    for (const f of data ?? []) {
      const key = `${f.kind}:${f.message}`;
      if (seen.has(key)) continue;
      seen.add(key);
      (m.get(f.kind) ?? m.set(f.kind, []).get(f.kind)!).push(f);
    }
    const order = Object.keys(FINDING_TITLES);
    return [...m].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).filter(([k]) => !only || k === only);
  }, [data, only]);

  return (
    <div className="page">
      <div className="hello">
        <div>
          <h1>Data problems</h1>
          <p>
            Everything from the old program is here: {counts.customers?.toLocaleString("en-US")} customers, {counts.policies?.toLocaleString("en-US")} policies,{" "}
            {counts.claims?.toLocaleString("en-US")} claims, {counts.payments?.toLocaleString("en-US")} payments and {counts.notes?.toLocaleString("en-US")} notes.
            {user.role === "ADJUSTER" ? " Below: what concerns your claims." : ""}
          </p>
        </div>
        {only && (
          <button className="btn right" onClick={() => go("/data")}>
            Show every kind
          </button>
        )}
      </div>

      {!only && (
        <div className="card" style={{ marginBottom: 14 }}>
          <header>
            <h2>Put right on the way in</h2>
          </header>
          <div className="body">
            <div className="row wrap" style={{ gap: 26 }}>
              <span>
                <b className="num">{cleanup.slashDates?.toLocaleString("en-US")}</b> dates written month/day/year (Harbor's old copy) read as such
              </span>
              <span>
                <b className="num">{cleanup.centsRows?.toLocaleString("en-US")}</b> rows kept in cents and <b className="num">{cleanup.usdRows?.toLocaleString("en-US")}</b> in dollars brought to one unit, checked against the notes
              </span>
              <span>
                <b className="num">{cleanup.names}</b> names typed LAST, FIRST and <b className="num">{cleanup.phones}</b> phone numbers put into one form
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="col">
        {groups.map(([kind, list]) => {
          const limit = only ? 500 : (open[kind] ?? 5);
          const [title, tone] = FINDING_TITLES[kind] ?? [kind, "amber"];
          return (
            <section key={kind} className="card">
              <header>
                <Chip tone={tone}>{list.length}</Chip>
                <h3>{title}</h3>
                <span className="right muted">{DONE[kind]}</span>
                <button
                  className="btn sm ghost"
                  title="Show and export every item of this kind"
                  onClick={() => {
                    setOpen((o) => ({ ...o, [kind]: 10_000 }));
                    download(`${kind}-${today}.csv`, toCsv(list, [
                      { key: "ref", label: "Reference", width: "", text: (f) => (kind === "duplicate_customer" ? f.customerId! : (f.paymentId ?? f.claimId!)) },
                      { key: "what", label: "What is wrong", width: "", text: (f) => f.message },
                      { key: "amount", label: "Amount", width: "", text: (f) => (f.amountCents ? money(f.amountCents) : "") },
                    ]));
                  }}
                >
                  <Icon name="download" size={13} />
                </button>
              </header>
              <table className="plain">
                <tbody>
                  {list.slice(0, limit).map((f) => (
                    <tr
                      key={f.id}
                      className={kind === "orphan_payment" ? "" : "click"}
                      onClick={() => (kind === "duplicate_customer" ? go(`/customers/${f.customerId}`) : kind === "orphan_payment" ? undefined : openClaim(f.claimId!, list.map((x) => x.claimId!).filter(Boolean)))}
                    >
                      <td className="num muted" style={{ width: 90 }}>
                        {kind === "duplicate_customer" ? f.customerId : (f.paymentId ?? f.claimId)}
                      </td>
                      <td>{f.message}</td>
                      <td className="r num" style={{ width: 110 }}>
                        {f.amountCents ? money(f.amountCents) : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {list.length > limit && (
                <p style={{ padding: "4px 14px 10px" }}>
                  <Link onClick={() => setOpen((o) => ({ ...o, [kind]: 10_000 }))}>Show all {plural(list.length, "item")}</Link>
                </p>
              )}
            </section>
          );
        })}
        {data && !groups.length && <p className="muted">Nothing here concerns you.</p>}
      </div>
    </div>
  );
}

const FIELD: Record<string, string> = {
  status: "Status", adjusterId: "Adjuster", reserveCents: "Set aside", estimateCents: "Estimate", loss: "Kind of loss",
  lossDate: "Date of loss", place: "Place", story: "What happened", payment: "Payment", recovery: "Money back", note: "Note",
  name: "Name", phone: "Phone", email: "E-mail", address: "Address", town: "Town", followUp: "Look again", file: "File", decision: "Decision",
};

export function LogPage() {
  const { today, user } = useOffice();
  const name = useName();
  const show = useHistoryText();
  const { data, error } = useData<HistoryRow[]>("/api/history");
  const verify = useData<{ ok: boolean; entries: number; head?: string; brokenAt?: number }>("/api/history/verify").data;
  const list = useListState("log", { view: "all", q: "", by: "", field: "" }, { key: "seq", dir: -1 }, {});
  const f = list.filters;
  const filtered = useMemo(
    () =>
      (data ?? []).filter(
        (h) => (!f.by || h.userId === f.by) && (!f.field || h.field === f.field) && (!f.q || `${h.claimId} ${name(h.userId)} ${show(h.field, h.from)} ${show(h.field, h.to)} ${h.detail ?? ""}`.toLowerCase().includes(f.q.toLowerCase())),
      ),
    [data, f, name, show],
  );
  const columns: Column<HistoryRow>[] = useMemo(
    () => [
      { key: "seq", label: "#", width: "60px", right: true, text: (h) => String(h.seq), sort: (h) => h.seq },
      { key: "at", label: "When", width: "160px", text: (h) => `${fmtDate(h.at)} ${h.at.slice(11, 19)}` , sort: (h) => h.seq },
      { key: "who", label: "Who", width: "140px", text: (h) => name(h.userId) },
      { key: "claim", label: "Claim", width: "84px", text: (h) => h.claimId ?? "" },
      { key: "field", label: "What", width: "120px", text: (h) => FIELD[h.field] ?? h.field },
      { key: "from", label: "From", width: "minmax(100px,0.7fr)", text: (h) => show(h.field, h.from) },
      { key: "to", label: "To", width: "minmax(160px,1.2fr)", text: (h) => show(h.field, h.to) },
      { key: "detail", label: "Detail", width: "minmax(160px,1fr)", text: (h) => (h.detail === "money" ? "" : (h.detail ?? "")) },
    ],
    [name, show],
  );
  const rows = useSorted(filtered, columns, list.sort);
  if (error) return <div className="page">{error.message}</div>;
  return (
    <div className="page fill">
      <div className="row" style={{ marginBottom: 10 }}>
        <h1>History</h1>
        {verify && (
          <span className="right" style={{ color: verify.ok ? "var(--pine)" : "var(--red)", fontWeight: 600 }}>
            <Icon name={verify.ok ? "lock" : "warn"} /> {verify.ok ? `${plural(verify.entries, "entry", "entries")}, chain intact${verify.head ? ` · ${verify.head}` : ""}` : `Chain broken at #${verify.brokenAt}`}
          </span>
        )}
      </div>
      <ListToolbar
        list="log"
        state={list}
        columns={columns}
        rows={rows}
        fileName={`history-${today}.csv`}
        placeholder="Claim, person or value"
        selects={
          <>
            <Select label="Who" value={f.by!} onChange={(v) => list.set({ by: v })} options={[...new Set((data ?? []).map((h) => h.userId))].map((id) => [id, name(id)])} />
            <Select label="What" value={f.field!} onChange={(v) => list.set({ field: v })} options={Object.entries(FIELD)} />
          </>
        }
      />
      <DataTable
        rows={rows}
        columns={columns}
        rowId={(h) => String(h.seq)}
        sort={list.sort}
        onSort={list.setSort}
        onOpen={(h) => h.claimId && openClaim(h.claimId)}
        resetKey={JSON.stringify(f)}
        place={`${user.id}:log`}
        empty={data ? "Nothing has been changed since the data came across." : "Loading…"}
        footer={
          <span>
            <b>{rows.length.toLocaleString("en-US")}</b> entries · nobody can edit or delete them
          </span>
        }
      />
    </div>
  );
}
