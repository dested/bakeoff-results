import { useMemo, useState } from "react";
import { api, changed, useData, useOnce } from "../api";
import { useName, useOffice } from "../context";
import { useKeys } from "../keys";
import { openClaim } from "../nav";
import { Chip, Modal, Status, cap, money, plural, toast } from "../ui";
import { DataTable, download, toCsv, useFitted, useSorted, type Column } from "../table";
import { ListToolbar, Select, useListState } from "../listpage";
import { AssignDialog, DiaryDialog, SignDialog, reportBulk, type BulkResult } from "../dialogs";
import { daysBetween, fmtDate, fmtDay, shortLoss } from "../../../shared/format";
import type { ClaimRow } from "../../../shared/types";

export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const PROBLEM = ["paid_outside_cover", "paid_over_limit", "duplicate_claim", "reserve_uncovered", "adjuster_left", "closed_reserve"];
export const AGES: [string, string, number, number][] = [
  ["0-7", "0–7 days", 0, 7],
  ["8-30", "8–30 days", 8, 30],
  ["31-90", "31–90 days", 31, 90],
  ["91-180", "91–180 days", 91, 180],
  ["181+", "over 180 days", 181, 1e9],
];

const VIEWS: [string, string, (r: ClaimRow) => boolean][] = [
  ["open", "Open", (r) => r.status !== "closed"],
  ["overdue", "Overdue", (r) => r.overdue],
  ["diary", "In the diary", (r) => !!r.followUp],
  ["new", "Not started", (r) => r.status === "new"],
  ["topay", "Ready to pay", (r) => r.act === "pay"],
  ["waiting", "Awaiting signature", (r) => (r.waitingCents ?? 0) > 0],
  ["notcovered", "Not covered", (r) => !r.covered && r.status !== "closed"],
  ["problems", "Needs sorting out", (r) => r.flags.some((f) => PROBLEM.includes(f))],
  ["closed", "Closed", (r) => r.status === "closed"],
  // days since it closed = days since it was reported, less how long it took
  ["closed30", "Closed in 30 days", (r) => !!r.closed && r.ageDays - daysBetween(r.reported, r.closed) <= 30],
  ["all", "Everything", () => true],
];

/** What was selected, per person, so that opening one of them doesn't lose the rest. */
const kept = new Map<string, Set<string>>();

export function ClaimsPage({ params }: { params: URLSearchParams }) {
  const { user, codes, people, today } = useOffice();
  const name = useName();
  const { data } = useData<ClaimRow[]>("/api/claims");
  const list = useListState("claims", { view: "open", q: "", adjuster: "", status: "", office: "", product: "", loss: "", age: "" }, { key: "score", dir: -1 }, Object.fromEntries(params));
  const [picked, setPickedState] = useState<Set<string>>(() => kept.get(user.id) ?? new Set());
  const setPicked = (next: Set<string>) => {
    kept.set(user.id, next);
    setPickedState(next);
  };
  const [assign, setAssign] = useState(false);
  const [noting, setNoting] = useState(false);
  const [signing, setSigning] = useState(false);
  const [statusing, setStatusing] = useState(false);
  const [diary, setDiary] = useState(false);
  const intake = user.role === "INTAKE";
  const f = list.filters;

  const views = VIEWS.filter(([k]) => !(intake && ["topay", "waiting"].includes(k)));

  // each row's searchable text, folded once
  const text = useMemo(() => new Map((data ?? []).map((r) => [r.id, fold(`${r.id} ${r.customer} ${r.town} ${r.policyId} ${name(r.adjusterId)} ${codes.losses[r.loss]}`)])), [data, name, codes]);

  const filtered = useMemo(() => {
    const view = views.find((v) => v[0] === f.view)?.[2] ?? (() => true);
    const words = fold(f.q ?? "").split(/\s+/).filter(Boolean);
    const age = AGES.find((a) => a[0] === f.age);
    return (data ?? []).filter(
      (r) =>
        view(r) &&
        (!f.adjuster || (f.adjuster === "none" ? !r.adjusterId : r.adjusterId === f.adjuster)) &&
        (!f.status || r.status === f.status) &&
        (!f.office || r.office === f.office) &&
        (!f.product || r.product === f.product) &&
        (!f.loss || r.loss === f.loss) &&
        (!age || (r.ageDays >= age[2] && r.ageDays <= age[3])) &&
        words.every((w) => text.get(r.id)!.includes(w)),
    );
  }, [data, f, text]);

  const counts = useMemo(() => new Map(views.map(([k, , fn]) => [k, (data ?? []).filter(fn).length])), [data]);

  const columns = useMemo<Column<ClaimRow>[]>(() => {
    const cols: (Column<ClaimRow> | false)[] = [
      { key: "id", label: "Claim", width: "84px", text: (r) => r.id, render: (r) => <span className="num">{r.id}</span> },
      { key: "customer", label: "Customer", width: "minmax(120px,1.1fr)", text: (r) => r.customer },
      { key: "loss", label: "Loss", width: "minmax(92px,0.8fr)", text: (r) => shortLoss(r.loss) },
      { key: "status", label: "Status", width: "92px", text: (r) => cap(r.status), render: (r) => <Status s={r.status} /> },
      { key: "adjuster", label: "Adjuster", width: "minmax(100px,0.7fr)", text: (r) => (r.adjusterId ? name(r.adjusterId) : "—") },
      { key: "lossDate", label: "Loss date", from: 1500, width: "108px", text: (r) => fmtDate(r.lossDate), sort: (r) => r.lossDate },
      { key: "age", label: "Age", from: 1360, width: "68px", right: true, text: (r) => `${r.ageDays} d`, sort: (r) => r.ageDays },
      {
        key: "quiet", label: "Quiet", width: "62px", right: true, text: (r) => (r.status === "closed" ? "—" : `${r.silentDays} d`), sort: (r) => (r.status === "closed" ? -1 : r.silentDays),
        render: (r) => (r.status === "closed" ? <span className="faint">—</span> : <span className={r.overdue ? "tone-red" : ""}>{r.silentDays} d</span>),
      },
      { key: "score", label: "What next", width: "minmax(180px,1.6fr)", text: (r) => r.next, sort: (r) => r.score, render: (r) => <span className={r.tone === "red" ? "tone-red" : ""} title={r.why}>{r.next}</span> },
      !intake && {
        key: "followUp", label: "Look again", from: 1700, width: "100px", text: (r) => (r.followUp ? fmtDay(r.followUp, today) : ""), sort: (r) => r.followUp ?? "9999",
      },
      { key: "reserve", label: "Set aside", width: "108px", right: true, text: (r) => money(r.reserveCents, true), sort: (r) => r.reserveCents },
      !intake && { key: "paid", label: "Paid", width: "108px", right: true, text: (r) => money(r.paidCents, true), sort: (r) => r.paidCents ?? 0 },
      {
        key: "covered", label: "Cover", from: 1440, width: "70px", text: (r) => (r.covered ? "Yes" : "No"),
        render: (r) => (r.covered ? <span className="faint">Yes</span> : <Chip tone="red">No</Chip>),
      },
    ];
    return cols.filter(Boolean) as Column<ClaimRow>[];
  }, [codes, name, intake, today]);

  const fitted = useFitted(columns, "claims");
  const shown = fitted.shown;
  const rows = useSorted(filtered, columns, list.sort);
  const chosen = rows.filter((r) => picked.has(r.id));
  const ids = rows.map((r) => r.id);
  const offices = [...new Set((data ?? []).map((r) => r.office))].sort();
  const adjusters = people.filter((p) => p.role === "ADJUSTER" && (data ?? []).some((r) => r.adjusterId === p.id));
  const canAssign = user.role === "SUPERVISOR" || (intake && chosen.every((c) => c.status === "new" && !c.adjusterId));

  const bulkStatus = async (status: string) => {
    const r = await api<BulkResult>("POST", "/api/bulk", { action: "status", status, items: chosen.map((c) => ({ id: c.id, version: c.version })) }).catch((e) => (toast(e.message, true), null));
    if (!r) return;
    reportBulk([r], (n) => `${plural(n, "claim")} now ${status}.`);
    setPicked(new Set());
    changed();
  };

  const signable = useData<any[]>(user.role === "SUPERVISOR" ? "/api/payments" : null).data ?? [];
  const mayBeSigned = signable.filter((p) => p.status === "held" && p.canSign && chosen.some((c) => c.id === p.claimId));
  // one with a warning is signed on its own, after a look
  const toSign = mayBeSigned.length === 1 ? mayBeSigned : mayBeSigned.filter((p) => !p.warnings.length);

  useKeys((_, key) => {
    if (!chosen.length) return false;
    if (key === "a" && canAssign) return setAssign(true), true;
    if (key === "t" && user.role !== "AUDITOR") return setNoting(true), true;
    if (key === "d" && (user.role === "ADJUSTER" || user.role === "SUPERVISOR")) return setDiary(true), true;
    if (key === "s" && (user.role === "ADJUSTER" || user.role === "SUPERVISOR")) return setStatusing(true), true;
    if (key === "y" && toSign.length) return setSigning(true), true;
    return false;
  }, 2);

  return (
    <div className="page fill">
      <div className="row" style={{ marginBottom: 10 }}>
        <h1>Claims</h1>
        <span className="muted">{user.role === "ADJUSTER" ? "yours, and the office's unassigned" : user.role === "SUPERVISOR" ? user.team : "every office"}</span>
      </div>
      <ListToolbar
        list="claims"
        state={list}
        fitted={fitted}
        rows={rows}
        fileName={`claims-${f.view}-${today}.csv`}
        placeholder="Name, town, claim or policy"
        pills={views.map(([k, l]) => [k, l, counts.get(k)])}
        selects={
          <>
            {user.role !== "ADJUSTER" && (
              <Select label="Adjuster" value={f.adjuster!} onChange={(v) => list.set({ adjuster: v })} options={[["none", "Nobody"], ...adjusters.map((p) => [p.id, p.name] as [string, string])]} />
            )}
            {offices.length > 1 && <Select label="Office" value={f.office!} onChange={(v) => list.set({ office: v })} options={offices.map((o) => [o, o])} />}
            <Select label="Product" value={f.product!} onChange={(v) => list.set({ product: v })} options={Object.entries(codes.products)} />
            <Select label="Loss" value={f.loss!} onChange={(v) => list.set({ loss: v })} options={Object.keys(codes.losses).map((k) => [k, shortLoss(k)])} />
            <Select label="Age" value={f.age!} onChange={(v) => list.set({ age: v })} options={AGES.map((a) => [a[0], a[1]])} />
          </>
        }
      />
      {chosen.length > 0 && (
        <div className="bulkbar">
          <b>{plural(chosen.length, "claim")} selected</b>
          <span className="num">{money(chosen.reduce((s, r) => s + r.reserveCents, 0))} set aside</span>
          <span className="right" />
          {canAssign && (
            <button className="btn sm" data-film="bulk-assign" onClick={() => setAssign(true)}>
              Hand to… <kbd>a</kbd>
            </button>
          )}
          {(user.role === "ADJUSTER" || user.role === "SUPERVISOR") && (
            <>
              <button className="btn sm" onClick={() => setStatusing(true)}>
                Set status <kbd>s</kbd>
              </button>
              <button className="btn sm" onClick={() => setDiary(true)}>
                Look again on… <kbd>d</kbd>
              </button>
            </>
          )}
          {user.role !== "AUDITOR" && (
            <button className="btn sm" onClick={() => setNoting(true)}>
              Add a note <kbd>t</kbd>
            </button>
          )}
          {toSign.length > 0 && (
            <button className="btn sm" onClick={() => setSigning(true)}>
              Sign {toSign.length} <kbd>y</kbd>
            </button>
          )}
          <button className="btn sm" onClick={() => download(`claims-selected-${today}.csv`, toCsv(chosen, shown))}>
            Export selected
          </button>
          <button className="btn sm" onClick={() => setPicked(new Set())}>
            Clear <kbd>Esc</kbd>
          </button>
        </div>
      )}
      <DataTable
        rows={rows}
        columns={shown}
        rowId={(r) => r.id}
        sort={list.sort}
        onSort={list.setSort}
        onOpen={(r) => openClaim(r.id, ids)}
        selected={user.role === "AUDITOR" ? undefined : picked}
        onSelected={user.role === "AUDITOR" ? undefined : setPicked}
        resetKey={JSON.stringify(f)}
        place={`${user.id}:claims`}
        empty={data ? "No claim matches these filters." : "Loading…"}
        footer={
          <>
            <span>
              <b>{rows.length.toLocaleString("en-US")}</b> claims
            </span>
            <span>
              <b>{rows.filter((r) => r.status !== "closed").length.toLocaleString("en-US")}</b> open
            </span>
            <span>
              set aside on the open ones <b className="num">{money(rows.reduce((s, r) => s + (r.status !== "closed" ? r.reserveCents : 0), 0), true)}</b>
            </span>
            {!intake && (
              <span>
                paid, less what came back <b className="num">{money(rows.reduce((s, r) => s + (r.paidCents ?? 0), 0), true)}</b>
              </span>
            )}
          </>
        }
      />
      {assign && <AssignDialog claims={chosen} onDone={() => setPicked(new Set())} onClose={() => setAssign(false)} />}
      {statusing && <BulkStatus claims={chosen} onPick={(s) => (setStatusing(false), void bulkStatus(s))} onClose={() => setStatusing(false)} />}
      {diary && (
        <DiaryDialog
          title={`Look at ${plural(chosen.length, "claim")} again`}
          start={null}
          why=""
          onClose={() => setDiary(false)}
          onSave={async (followUp, followUpNote) => {
            setDiary(false);
            const r = await api<BulkResult>("POST", "/api/bulk", { action: "diary", followUp, followUpNote, items: chosen.map((c) => ({ id: c.id, version: c.version })) }).catch((e) => (toast(e.message, true), null));
            if (!r) return;
            reportBulk([r], (n) => `${plural(n, "claim")} in the diary for ${fmtDay(followUp, today)}.`);
            setPicked(new Set());
            changed();
          }}
        />
      )}
      {noting && <BulkNote claims={chosen} onDone={() => setPicked(new Set())} onClose={() => setNoting(false)} />}
      {signing && <SignDialog payments={toSign} onDone={() => setPicked(new Set())} onClose={() => setSigning(false)} />}
    </div>
  );
}

function BulkNote({ claims, onClose, onDone }: { claims: ClaimRow[]; onClose(): void; onDone(): void }) {
  const [text, setText] = useState("");
  const once = useOnce();
  const save = () => once(async () => {
    if (!text.trim()) return;
    const r = await api("POST", "/api/bulk", { action: "note", text, items: claims.map((c) => ({ id: c.id })) }).catch((e) => (toast(e.message, true), null));
    if (!r) return;
    toast(`Note added to ${plural(r.done.length, "claim")}.${r.refused.length ? ` ${r.refused.length} refused — ${r.refused[0].error}` : ""}`, r.refused.length > 0);
    changed();
    onDone();
    onClose();
  });
  useKeys((_, key) => (key === "ctrl+enter" ? (void save(), true) : false), 4);
  return (
    <Modal title={`One note on ${plural(claims.length, "claim")}`} onClose={onClose} footer={<button className="btn primary" onClick={save} disabled={!text.trim()}>Add note <kbd>Ctrl ↵</kbd></button>}>
      <textarea autoFocus rows={4} value={text} onChange={(e) => setText(e.target.value)} />
    </Modal>
  );
}

/** Says what will happen before it happens. */
function BulkStatus({ claims, onPick, onClose }: { claims: ClaimRow[]; onPick(s: string): void; onClose(): void }) {
  const [to, setTo] = useState<string | null>(null);
  const moving = claims.filter((c) => c.status !== to);
  const released = moving.reduce((s, c) => s + (to === "closed" ? c.reserveCents : 0), 0);
  const owed = moving.filter((c) => (c.owedCents ?? 0) > 0);
  const waiting = moving.filter((c) => (c.waitingCents ?? 0) > 0);
  useKeys((_, key) => {
    const picked = ({ o: "open", d: "decided", c: "closed" } as Record<string, string>)[key];
    if (picked) return setTo(picked), true;
    if (key === "Enter" && to) return onPick(to), true;
    return false;
  }, 4);
  return (
    <Modal
      title={to ? `Make ${plural(moving.length, "claim")} ${to}?` : `Set the status of ${plural(claims.length, "claim")}`}
      onClose={onClose}
      footer={
        to ? (
          <>
            <button className="btn" onClick={() => setTo(null)}>
              Back
            </button>
            <button className="btn primary" data-film="confirm-bulk" onClick={() => onPick(to)}>
              Yes, {moving.length} to {to} <kbd>↵</kbd>
            </button>
          </>
        ) : undefined
      }
    >
      {!to ? (
        (
          [
            ["o", "open", "Being worked on"],
            ["d", "decided", "Decided, not finished"],
            ["c", "closed", "Finished: refused while a payment waits"],
          ] as const
        ).map(([k, s, what]) => (
          <button key={s} className="btn" style={{ justifyContent: "flex-start" }} onClick={() => setTo(s)}>
            <kbd>{k}</kbd> <Status s={s} /> <span className="muted">{what}</span>
          </button>
        ))
      ) : (
        <>
          {to === "closed" && released > 0 && <div className="alert">{money(released, true)} set aside will be released.</div>}
          {to === "closed" && owed.length > 0 && (
            <div className="alert red">
              {plural(owed.length, "claim still has", "claims still have")} money owed: {money(owed.reduce((s, c) => s + (c.owedCents ?? 0), 0), true)} in all. Closing means it is not paid.
            </div>
          )}
          {to === "closed" && waiting.length > 0 && <div className="alert blue">{waiting.length} with a payment waiting will be refused.</div>}
          <p className="muted">
            {moving
              .slice(0, 12)
              .map((c) => c.id)
              .join(", ")}
            {moving.length > 12 ? ` and ${moving.length - 12} more` : ""}. You can undo this straight afterwards.
          </p>
        </>
      )}
    </Modal>
  );
}
