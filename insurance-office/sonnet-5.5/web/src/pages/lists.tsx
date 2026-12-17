/** Customers, policies and payments: the other three long lists. */
import { useMemo, useState } from "react";
import { useData } from "../api";
import { useName, useOffice } from "../context";
import { useKeys } from "../keys";
import { go, openClaim } from "../nav";
import { Chip, money, plural } from "../ui";
import { DataTable, useFitted, useSorted, type Column } from "../table";
import { ListToolbar, Select, useListState } from "../listpage";
import { SignDialog } from "../dialogs";
import { fmtDate } from "../../../shared/format";
import { fold } from "./claims";

// Each row's text is folded once and kept, so a keystroke only has to look.
const folded = new WeakMap<object, string>();
const match = (row: object, text: () => string, q: string) => {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  let h = folded.get(row);
  if (h === undefined) folded.set(row, (h = fold(text())));
  return words.every((w) => h.includes(w));
};

// ---------------------------------------------------------------- customers

interface CustomerRow {
  id: string; name: string; born: number; phone: string; email: string | null; address: string; town: string; since: string;
  personKey: string; policies: number; policyIds: string; openClaims: number; claims: number; records: number; office: string;
}

export function CustomersPage() {
  const { today, user } = useOffice();
  const { data } = useData<CustomerRow[]>("/api/customers");
  const list = useListState("customers", { view: "all", q: "", town: "", office: "" }, { key: "name", dir: 1 }, {});
  const f = list.filters;
  const filtered = useMemo(
    () =>
      (data ?? []).filter((r) => {
        if (f.view === "open" && !r.openClaims) return false;
        if (f.view === "twice" && r.records < 2) return false;
        if (f.town && r.town !== f.town) return false;
        if (f.office && r.office !== f.office) return false;
        if (!f.q) return true;
        if (/^\d{3,}$/.test(f.q.trim())) {
          const q = f.q.trim();
          return r.policyIds.split(" ").some((p) => p.endsWith(q)) || r.phone.replace(/\D/g, "").endsWith(q) || r.id.includes(q);
        }
        return match(r, () => `${r.name} ${r.address} ${r.town} ${r.email ?? ""} ${r.id} ${r.phone} ${r.policyIds}`, f.q);
      }),
    [data, f],
  );
  const columns: Column<CustomerRow>[] = useMemo(
    () => [
      { key: "name", label: "Name", width: "minmax(170px,1.3fr)", text: (r) => r.name, sort: (r) => `${r.name.split(" ").at(-1)} ${r.name}` },
      { key: "id", label: "Number", width: "88px", text: (r) => r.id },
      { key: "town", label: "Town", width: "minmax(110px,0.8fr)", text: (r) => r.town },
      { key: "address", label: "Address", from: 1440, width: "minmax(150px,1fr)", text: (r) => r.address },
      { key: "phone", label: "Phone", width: "130px", text: (r) => r.phone },
      { key: "born", label: "Born", from: 1360, width: "60px", right: true, text: (r) => String(r.born), sort: (r) => r.born },
      { key: "since", label: "Since", width: "108px", text: (r) => fmtDate(r.since), sort: (r) => r.since },
      { key: "policies", label: "Policies", width: "76px", right: true, text: (r) => String(r.policies), sort: (r) => r.policies },
      { key: "open", label: "Open claims", width: "96px", right: true, text: (r) => String(r.openClaims), sort: (r) => r.openClaims, render: (r) => (r.openClaims ? <b>{r.openClaims}</b> : <span className="faint">0</span>) },
      { key: "claims", label: "All claims", width: "86px", right: true, text: (r) => String(r.claims), sort: (r) => r.claims },
      { key: "records", label: "", width: "92px", text: (r) => (r.records > 1 ? "Filed twice" : ""), render: (r) => (r.records > 1 ? <Chip tone="blue">Filed twice</Chip> : "") },
    ],
    [],
  );
  const fitted = useFitted(columns, "customers");
  const shown = fitted.shown;
  const rows = useSorted(filtered, columns, list.sort);
  const towns = [...new Set((data ?? []).map((r) => r.town))].sort();
  return (
    <div className="page fill">
      <div className="row" style={{ marginBottom: 10 }}>
        <h1>Customers</h1>
      </div>
      <ListToolbar
        list="customers"
        state={list}
        fitted={fitted}
        rows={rows}
        fileName={`customers-${today}.csv`}
        placeholder="Half a name, street, phone or last four"
        pills={[["all", "Everyone", data?.length], ["open", "With an open claim", data?.filter((r) => r.openClaims).length], ["twice", "Filed twice", data?.filter((r) => r.records > 1).length]]}
        selects={
          <>
            <Select label="Town" value={f.town!} onChange={(v) => list.set({ town: v })} options={towns.map((t) => [t, t])} />
            <Select label="Office" value={f.office!} onChange={(v) => list.set({ office: v })} options={[["North Shore", "North Shore"], ["South Shore", "South Shore"], ["Harbor", "Harbor"]]} />
          </>
        }
      />
      <DataTable
        rows={rows}
        columns={shown}
        rowId={(r) => r.id}
        sort={list.sort}
        onSort={list.setSort}
        onOpen={(r) => go(`/customers/${r.id}`)}
        resetKey={JSON.stringify(f)}
        place={`${user.id}:customers`}
        empty={data ? "Nobody matches." : "Loading…"}
        footer={
          <span>
            <b>{rows.length.toLocaleString("en-US")}</b> customer records
          </span>
        }
      />
    </div>
  );
}

// ---------------------------------------------------------------- policies

interface PolicyRow {
  id: string; customerId: string; customer: string; office: string; product: string; insured: string; covers: string;
  limitCents: number; deductibleCents: number; premiumCents: number; start: string; end: string | null; endedBecause: string | null; active: number; claims: number;
}

export function PoliciesPage({ params }: { params: URLSearchParams }) {
  const { codes, today, user } = useOffice();
  const { data } = useData<PolicyRow[]>("/api/policies");
  const list = useListState("policies", { view: "live", q: "", product: "", office: "" }, { key: "id", dir: 1 }, Object.fromEntries(params));
  const f = list.filters;
  const filtered = useMemo(
    () =>
      (data ?? []).filter(
        (r) =>
          (f.view === "live" ? r.active : f.view === "ended" ? !r.active : true) &&
          (!f.product || r.product === f.product) &&
          (!f.office || r.office === f.office) &&
          (/^\d{4}$/.test(f.q?.trim() ?? "") ? r.id.endsWith(f.q!.trim()) || r.insured.includes(f.q!.trim()) : match(r, () => `${r.id} ${r.customer} ${r.insured}`, f.q ?? "")),
      ),
    [data, f],
  );
  const columns: Column<PolicyRow>[] = useMemo(
    () => [
      { key: "id", label: "Policy", width: "118px", text: (r) => r.id, render: (r) => <span className="num">{r.id}</span> },
      { key: "customer", label: "Customer", width: "minmax(140px,1fr)", text: (r) => r.customer },
      { key: "product", label: "Product", width: "70px", text: (r) => codes.products[r.product]! },
      { key: "insured", label: "Insured", width: "minmax(180px,1.4fr)", text: (r) => r.insured },
      { key: "office", label: "Office", from: 1500, width: "104px", text: (r) => r.office },
      { key: "limit", label: "Limit", width: "96px", right: true, text: (r) => money(r.limitCents), sort: (r) => r.limitCents },
      { key: "ded", label: "Deductible", width: "94px", right: true, text: (r) => money(r.deductibleCents), sort: (r) => r.deductibleCents },
      { key: "prem", label: "Premium", width: "86px", right: true, text: (r) => money(r.premiumCents), sort: (r) => r.premiumCents },
      { key: "start", label: "From", width: "108px", text: (r) => fmtDate(r.start), sort: (r) => r.start },
      { key: "end", label: "To", width: "108px", text: (r) => (r.end ? fmtDate(r.end) : "running"), sort: (r) => r.end ?? "9999" },
      { key: "why", label: "Ended because", from: 1620, width: "minmax(90px,0.7fr)", text: (r) => r.endedBecause ?? "" },
      { key: "claims", label: "Claims", width: "66px", right: true, text: (r) => String(r.claims), sort: (r) => r.claims },
    ],
    [codes],
  );
  const fitted = useFitted(columns, "policies");
  const shown = fitted.shown;
  const rows = useSorted(filtered, columns, list.sort);
  return (
    <div className="page fill">
      <div className="row" style={{ marginBottom: 10 }}>
        <h1>Policies</h1>
      </div>
      <ListToolbar
        list="policies"
        state={list}
        fitted={fitted}
        rows={rows}
        fileName={`policies-${today}.csv`}
        placeholder="Name, last four or what's insured"
        pills={[["live", "Running today", data?.filter((r) => r.active).length], ["ended", "Ended", data?.filter((r) => !r.active).length], ["all", "All", data?.length]]}
        selects={
          <>
            <Select label="Product" value={f.product!} onChange={(v) => list.set({ product: v })} options={Object.entries(codes.products)} />
            <Select label="Office" value={f.office!} onChange={(v) => list.set({ office: v })} options={[["North Shore", "North Shore"], ["South Shore", "South Shore"], ["Harbor", "Harbor"]]} />
          </>
        }
      />
      <DataTable
        rows={rows}
        columns={shown}
        rowId={(r) => r.id}
        sort={list.sort}
        onSort={list.setSort}
        onOpen={(r) => go(`/customers/${r.customerId}`)}
        resetKey={JSON.stringify(f)}
        place={`${user.id}:policies`}
        empty={data ? "No policy matches." : "Loading…"}
        footer={
          <>
            <span>
              <b>{rows.length.toLocaleString("en-US")}</b> policies
            </span>
            <span>
              premium a year <b className="num">{money(rows.reduce((s, r) => s + r.premiumCents, 0))}</b>
            </span>
          </>
        }
      />
    </div>
  );
}

// ---------------------------------------------------------------- payments

export function PaymentsPage({ params }: { params: URLSearchParams }) {
  const { user, today } = useOffice();
  const name = useName();
  const { data, error } = useData<any[]>("/api/payments");
  const list = useListState("payments", { view: user.role === "SUPERVISOR" ? "held" : "all", q: "", by: "" }, { key: "date", dir: -1 }, Object.fromEntries(params));
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [signing, setSigning] = useState(false);
  const f = list.filters;
  const filtered = useMemo(
    () =>
      (data ?? []).filter(
        (r) =>
          (f.view === "held" ? r.status === "held" : f.view === "back" ? r.amountCents < 0 : f.view === "out" ? r.status === "issued" && r.amountCents > 0 : f.view === "void" ? r.status === "void" : true) &&
          (!f.by || r.enteredBy === f.by) &&
          match(r, () => `${r.id} ${r.claimId} ${r.payee} ${r.customer ?? ""} ${name(r.enteredBy)}`, f.q ?? ""),
      ),
    [data, f, name],
  );
  const columns: Column<any>[] = useMemo(
    () => [
      { key: "id", label: "Payment", width: "80px", text: (r) => r.id },
      { key: "date", label: "Date", width: "108px", text: (r) => fmtDate(r.date), sort: (r) => `${r.date} ${r.id}` },
      { key: "claim", label: "Claim", width: "84px", text: (r) => r.claimId },
      { key: "customer", label: "Customer", width: "minmax(130px,1fr)", text: (r) => r.customer ?? "No such claim", render: (r) => r.customer ?? <Chip tone="red">No such claim</Chip> },
      { key: "payee", label: "Payee", width: "minmax(160px,1.2fr)", text: (r) => r.payee },
      {
        key: "status", label: "Status", width: "112px", text: (r) => (r.status === "held" ? "Waiting" : r.status === "void" ? "Stopped" : r.amountCents < 0 ? "Came back" : "Paid"),
        render: (r) =>
          r.status === "held" ? <Chip tone={r.warnings.length ? "red" : "blue"} title={r.warnings.join("\n")}>Waiting{r.warnings.length ? " !" : ""}</Chip> : r.status === "void" ? <Chip>Stopped</Chip> : r.amountCents < 0 ? <Chip tone="green">Came back</Chip> : <span className="muted">Paid</span>,
      },
      { key: "by", label: "Entered by", width: "120px", text: (r) => name(r.enteredBy) },
      { key: "signed", label: "Signed by", from: 1360, width: "118px", text: (r) => (r.signedBy ? name(r.signedBy) : "") },
      { key: "amount", label: "Amount", width: "112px", right: true, text: (r) => money(r.amountCents, true), sort: (r) => r.amountCents },
    ],
    [name],
  );
  const fitted = useFitted(columns, "payments");
  const shown = fitted.shown;
  const rows = useSorted(filtered, columns, list.sort);
  const mayBeSigned = rows.filter((r) => picked.has(r.id) && r.canSign);
  const chosen = mayBeSigned.length === 1 ? mayBeSigned : mayBeSigned.filter((r) => !r.warnings.length);
  const supervisor = user.role === "SUPERVISOR";
  useKeys((_, key) => {
    if (key === "y" && chosen.length) return setSigning(true), true;
    return false;
  }, 2);
  if (error) return <div className="page">{error.message}</div>;
  const out = rows.filter((r) => r.status === "issued" && r.amountCents > 0).reduce((s, r) => s + r.amountCents, 0);
  const back = rows.filter((r) => r.status === "issued" && r.amountCents < 0).reduce((s, r) => s - r.amountCents, 0);
  const waiting = rows.filter((r) => r.status === "held").reduce((s, r) => s + r.amountCents, 0);
  return (
    <div className="page fill">
      <div className="row" style={{ marginBottom: 10 }}>
        <h1>Payments</h1>
        {supervisor && <span className="muted">select with x, sign with y</span>}
      </div>
      <ListToolbar
        list="payments"
        state={list}
        fitted={fitted}
        rows={rows}
        fileName={`payments-${today}.csv`}
        placeholder="Payee, claim or customer"
        pills={[["held", "Awaiting signature", data?.filter((r) => r.status === "held").length], ["all", "All", data?.length], ["out", "Paid out", undefined], ["back", "Money back", undefined], ["void", "Stopped", undefined]]}
        selects={
          user.role !== "ADJUSTER" && (
            <Select label="Entered by" value={f.by!} onChange={(v) => list.set({ by: v })} options={[...new Set((data ?? []).map((r) => r.enteredBy))].map((id) => [id as string, name(id as string)])} />
          )
        }
      />
      {chosen.length > 0 && (
        <div className="bulkbar">
          <b>{plural(chosen.length, "payment")} selected</b>
          {chosen.length < mayBeSigned.length && <span>({mayBeSigned.length - chosen.length} with warnings left out)</span>}
          <span className="num">{money(chosen.reduce((s, r) => s + r.amountCents, 0), true)}</span>
          <span className="right" />
          <button className="btn sm" onClick={() => setSigning(true)}>
            Sign {chosen.length} <kbd>y</kbd>
          </button>
        </div>
      )}
      <DataTable
        rows={rows}
        columns={shown}
        rowId={(r) => r.id}
        sort={list.sort}
        onSort={list.setSort}
        onOpen={(r) => (r.customer ? openClaim(r.claimId, rows.filter((x) => x.customer).map((x) => x.claimId)) : go("/data?kind=orphan_payment"))}
        selected={supervisor ? picked : undefined}
        onSelected={supervisor ? setPicked : undefined}
        resetKey={JSON.stringify(f)}
        place={`${user.id}:payments`}
        empty={data ? "No payment matches." : "Loading…"}
        footer={
          <>
            <span>
              <b>{rows.length.toLocaleString("en-US")}</b> payments
            </span>
            <span>
              went out <b className="num">{money(out, true)}</b>
            </span>
            <span>
              came back <b className="num">{money(back, true)}</b>
            </span>
            <span>
              net <b className="num">{money(out - back, true)}</b>
            </span>
            {waiting > 0 && (
              <span>
                waiting <b className="num">{money(waiting, true)}</b>
              </span>
            )}
          </>
        }
      />
      {signing && <SignDialog payments={chosen} onDone={() => setPicked(new Set())} onClose={() => setSigning(false)} />}
    </div>
  );
}
