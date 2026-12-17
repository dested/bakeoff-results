/** Things done from more than one screen: signing, sending back, handing over, writing to many. */
import { useState } from "react";
import { api, changed, useData } from "./api";
import { useName, useOffice } from "./context";
import { useKeys } from "./keys";
import { go } from "./nav";
import { Avatar, Icon, Modal, money, plural, toast } from "./ui";
import { fmtDate, fmtDay } from "../../shared/format";
import type { ClaimRow, Person } from "../../shared/types";

export interface Signable {
  id: string;
  claimId: string;
  amountCents: number;
  payee: string;
  enteredBy: string;
  date: string;
  customer?: string | null;
  warnings?: string[];
  takeOff?: number;
}

export interface BulkResult {
  done: string[];
  refused: { id: string; error: string }[];
  batch?: string;
}

/** Say what happened to many claims at once, and offer to take it back. */
export function reportBulk(results: BulkResult[], said: (n: number) => string) {
  const done = results.reduce((s, r) => s + r.done.length, 0);
  const refused = results.flatMap((r) => r.refused);
  const batches = results.map((r) => r.batch).filter(Boolean) as string[];
  const undo = async () => {
    let back = 0;
    const kept: string[] = [];
    for (const b of batches) {
      const r = await api<BulkResult>("POST", `/api/undo/${b}`).catch((e) => (toast(e.message, true), null));
      if (r) {
        back += r.done.length;
        kept.push(...r.refused.map((x) => x.error));
      }
    }
    toast(`Put ${plural(back, "claim")} back.${kept.length ? ` ${kept.length} left alone: ${kept[0]}` : ""}`, kept.length > 0);
    changed();
  };
  const why = refused.length ? ` ${refused.length} refused — ${refused[0]!.id}: ${refused[0]!.error}` : "";
  toast(said(done) + why, refused.length > 0, batches.length && done ? { label: "Undo", run: () => void undo() } : undefined);
}

export function SignDialog({ payments, onClose, onDone }: { payments: Signable[]; onClose(): void; onDone?: () => void }) {
  const name = useName();
  const { user } = useOffice();
  const [busy, setBusy] = useState(false);
  // as whoever entered it asked; the old program's reserves already counted what was waiting
  const [release, setRelease] = useState(() => payments.every((p) => p.takeOff !== 0));
  const total = payments.reduce((s, p) => s + p.amountCents, 0);
  const one = payments.length === 1 ? payments[0]! : null;
  const full = useData<any>(one ? `/api/claims/${one.claimId}/full` : null).data;
  const listed = useData<any[]>("/api/payments").data ?? [];
  const warnings: string[] = one ? (listed.find((p) => p.id === one.id)?.warnings ?? one.warnings ?? []) : [];
  const ready = !one || !!full;

  const sign = async () => {
    if (busy || !ready) return;
    setBusy(true);
    try {
      if (one) {
        await api("POST", `/api/payments/${one.id}/approve`, { releaseReserve: release });
        toast(`Signed. ${money(one.amountCents)} is on its way to ${one.payee}.`);
      } else {
        const r = await api("POST", "/api/bulk", { action: "approve", releaseReserve: release, items: payments.map((p) => ({ id: p.id })) });
        toast(`Signed ${plural(r.done.length, "payment")}.${r.refused.length ? ` ${r.refused.length} refused: ${r.refused[0].error}` : ""}`, r.refused.length > 0);
      }
      // signing for another office was the only reason to be on their claim
      if (full && full.claim.office !== user.team && location.pathname.startsWith("/claims/")) go("/");
      changed();
      onDone?.();
      onClose();
    } catch (e) {
      toast((e as Error).message, true);
      setBusy(false);
      changed();
    }
  };
  useKeys((_, key) => (key === "Enter" || key === "ctrl+enter" ? (void sign(), true) : false), 4);

  return (
    <Modal
      title={one ? "Put your signature on this payment?" : `Sign ${payments.length} payments?`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Not now
          </button>
          <button className="btn primary" data-film="confirm-sign" disabled={busy || !ready} onClick={sign}>
            Sign {money(total)} <kbd>↵</kbd>
          </button>
        </>
      }
    >
      {one ? (
        <>
          <div className="row">
            <span style={{ fontSize: 28, fontWeight: 650 }} className="num">
              {money(one.amountCents)}
            </span>
            <span className="muted">to</span>
            <b>{one.payee}</b>
          </div>
          {warnings.map((w) => (
            <div key={w} className="alert red">
              <Icon name="warn" size={14} />
              {w}. Open the claim before you sign.
            </div>
          ))}
          <dl className="facts left">
            <dt>Claim</dt>
            <dd>
              {one.claimId} · {one.customer}
            </dd>
            <dt>Entered by</dt>
            <dd>
              {name(one.enteredBy)} on {fmtDate(one.date)}
            </dd>
            {full && (
              <>
                <dt>What happened</dt>
                <dd>{full.claim.story}</dd>
                <dt>Cover</dt>
                <dd>{full.claim.covered ? <span style={{ color: "var(--pine)" }}>✓ Covered on the date of loss</span> : <span className="tone-red">✕ Not covered</span>}</dd>
                <dt>Estimate</dt>
                <dd>
                  {money(full.money.estimateCents)} less {money(full.money.deductibleCents)} deductible
                </dd>
                <dt>Policy limit</dt>
                <dd>
                  {money(full.money.limitCents)} · {money(full.money.netPaidCents)} paid so far
                </dd>
              </>
            )}
          </dl>
        </>
      ) : (
        <table className="plain">
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="num">{p.claimId}</td>
                <td>{p.customer}</td>
                <td>{p.payee}</td>
                <td>{name(p.enteredBy)}</td>
                <td className="r num">{money(p.amountCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <label className="check">
        <input type="checkbox" checked={release} onChange={(e) => setRelease(e.target.checked)} />
        Take {one ? "it" : "them"} off the money set aside
      </label>
    </Modal>
  );
}

export function SendBackDialog({ payment, onClose }: { payment: Signable; onClose(): void }) {
  const [reason, setReason] = useState("");
  const name = useName();
  const full = useData<any>(`/api/claims/${payment.claimId}/full`).data;
  const { user } = useOffice();
  const send = async () => {
    if (!reason.trim()) return;
    try {
      await api("POST", `/api/payments/${payment.id}/stop`, { reason });
      toast(`Sent back to ${name(payment.enteredBy)}.`);
      if (full && full.claim.office !== user.team && location.pathname.startsWith("/claims/")) go("/");
      changed();
      onClose();
    } catch (e) {
      toast((e as Error).message, true);
    }
  };
  useKeys((_, key) => (key === "ctrl+enter" ? (void send(), true) : false), 4);
  return (
    <Modal
      title={`Send ${money(payment.amountCents)} back to ${name(payment.enteredBy)}`}
      onClose={onClose}
      footer={
        <button className="btn primary" disabled={!reason.trim()} onClick={send}>
          Send back <kbd>Ctrl ↵</kbd>
        </button>
      }
    >
      <label className="field">
        Why? They will see this first thing.
        <textarea autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <p className="muted">Until you or another supervisor signs one, anything they pay on this claim will need a signature.</p>
    </Modal>
  );
}

export function useLoads() {
  return useData<{ id: string; open: number }[]>("/api/loads").data ?? [];
}

export function adjustersFor(people: Person[], office: string) {
  return people.filter((p) => p.team === office && p.role === "ADJUSTER" && !p.left);
}

/**
 * Hand one claim, or many, to somebody. Nobody is picked in advance, and moving
 * more than one shows what it does to each desk before it happens.
 */
export function AssignDialog({ claims, onClose, onDone }: { claims: Pick<ClaimRow, "id" | "office" | "version" | "adjusterId">[]; onClose(): void; onDone?: () => void }) {
  const { people } = useOffice();
  const loads = useLoads();
  const offices = [...new Set(claims.map((c) => c.office))];
  const options = offices.length === 1 ? adjustersFor(people, offices[0]!) : [];
  const load = (id: string) => loads.find((l) => l.id === id)?.open ?? 0;
  const lightest = [...options].sort((a, b) => load(a.id) - load(b.id));
  const [on, setOn] = useState(-1);
  const [plan, setPlan] = useState<{ to: string; items: typeof claims }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const max = Math.max(1, ...options.map((p) => load(p.id)));
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? id;

  const give = async (moves: { to: string; items: typeof claims }[]) => {
    if (busy) return;
    setBusy(true);
    const results: BulkResult[] = [];
    try {
      for (const { to, items } of moves) {
        results.push(await api<BulkResult>("POST", "/api/bulk", { action: "assign", adjusterId: to, items: items.map((c) => ({ id: c.id, version: c.version })) }));
      }
      const who = moves.length === 1 ? nameOf(moves[0]!.to) : `${moves.length} people`;
      reportBulk(results, (n) => `${plural(n, "claim")} handed to ${who}.`);
      onDone?.();
    } catch (e) {
      toast((e as Error).message, true);
    }
    changed();
    onClose();
  };
  const choose = (moves: { to: string; items: typeof claims }[]) => (claims.length === 1 ? void give(moves) : setPlan(moves));
  const spread = () => {
    const tally = new Map(options.map((p) => [p.id, load(p.id)]));
    const moves = new Map<string, typeof claims>();
    for (const c of claims) {
      const [to] = [...tally].sort((a, b) => a[1] - b[1])[0]!;
      tally.set(to, tally.get(to)! + 1);
      (moves.get(to) ?? moves.set(to, []).get(to)!).push(c);
    }
    setPlan([...moves].map(([to, items]) => ({ to, items })));
  };

  useKeys((_, key) => {
    if (plan) {
      if (key === "Enter") return void give(plan), true;
      if (key === "Backspace") return setPlan(null), true;
      return false;
    }
    if (key === "ArrowDown" || key === "j") return setOn((v) => Math.min(lightest.length - 1, v + 1)), true;
    if (key === "ArrowUp" || key === "k") return setOn((v) => Math.max(0, v - 1)), true;
    const n = Number(key);
    if (n >= 1 && n <= lightest.length) return choose([{ to: lightest[n - 1]!.id, items: claims }]), true;
    if (key === "s" && claims.length > 1 && options.length > 1) return spread(), true;
    if (key === "Enter" && lightest[on]) return choose([{ to: lightest[on]!.id, items: claims }]), true;
    return key === "Enter";
  }, 4);

  if (plan) {
    const moving = plan.reduce((s, m) => s + m.items.filter((c) => c.adjusterId !== m.to).length, 0);
    return (
      <Modal
        title={`Move ${plural(moving, "claim")}?`}
        onClose={onClose}
        footer={
          <>
            <button className="btn" onClick={() => setPlan(null)}>
              Back
            </button>
            <button className="btn primary" data-film="confirm-assign" disabled={busy} onClick={() => give(plan)}>
              Move them <kbd>↵</kbd>
            </button>
          </>
        }
      >
        <table className="plain">
          <thead>
            <tr>
              <th>Desk</th>
              <th className="r">Open now</th>
              <th className="r">Gets</th>
              <th className="r">Will have</th>
            </tr>
          </thead>
          <tbody>
            {plan.map((m) => {
              const gets = m.items.filter((c) => c.adjusterId !== m.to).length;
              return (
                <tr key={m.to}>
                  <td>{nameOf(m.to)}</td>
                  <td className="r num">{load(m.to)}</td>
                  <td className="r num">+{gets}</td>
                  <td className="r num">
                    <b>{load(m.to) + gets}</b>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Modal>
    );
  }

  return (
    <Modal
      title={claims.length === 1 ? `Hand ${claims[0]!.id} to…` : `Hand ${claims.length} claims to…`}
      onClose={onClose}
      footer={
        claims.length > 1 && options.length > 1 ? (
          <button className="btn" data-film="spread" onClick={spread} disabled={busy}>
            Share out evenly across {options.length} <kbd>s</kbd>
          </button>
        ) : undefined
      }
    >
      {offices.length > 1 ? (
        <p>These claims belong to different offices ({offices.join(", ")}). Select one office at a time.</p>
      ) : (
        <table className="plain">
          <thead>
            <tr>
              <th>Adjuster</th>
              <th className="r">Signs to</th>
              <th className="r">Open now</th>
              <th style={{ width: "30%" }} />
              <th />
            </tr>
          </thead>
          <tbody>
            {lightest.map((p, i) => (
              <tr key={p.id} data-film={`assign-${p.id}`} className={`click${i === on ? " cursor" : ""}`} onMouseMove={() => setOn(i)} onClick={() => choose([{ to: p.id, items: claims }])}>
                <td>
                  <span className="row">
                    <Avatar name={p.name} small />
                    {p.name}
                  </span>
                </td>
                <td className="r num muted">{money(p.limitCents)}</td>
                <td className="r num">{load(p.id)}</td>
                <td>
                  <div className="bar">
                    <i style={{ width: `${(load(p.id) / max) * 100}%` }} className="blue" />
                  </div>
                </td>
                <td className="r">
                  <kbd>{i + 1}</kbd>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Modal>
  );
}

/** "Look at this again on …", for one claim or a selection. */
export function DiaryDialog({ title, start, why: was, onSave, onClose }: { title: string; start: string | null; why: string; onSave(day: string | null, why: string): void; onClose(): void }) {
  const { today } = useOffice();
  const later = (days: number) => new Date(Date.parse(`${today}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
  // next Friday, and never today
  const friday = later((5 - new Date(`${today}T12:00:00Z`).getUTCDay() + 7) % 7 || 7);
  const choices: [string, string][] = [["Tomorrow", later(1)], ["Friday", friday], ["In a week", later(7)], ["In a month", later(30)]];
  const [day, setDay] = useState(start ?? choices[2]![1]);
  const [why, setWhy] = useState(was);
  useKeys((_, key) => {
    if (key === "Enter" || key === "ctrl+enter") return onSave(day, why), true;
    const n = choices[Number(key) - 1];
    if (n) return setDay(n[1]), true;
    return false;
  }, 4);
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          {start && (
            <button className="btn ghost" style={{ marginRight: "auto" }} onClick={() => onSave(null, "")}>
              Take out of the diary
            </button>
          )}
          <button className="btn primary" autoFocus data-film="save-diary" onClick={() => onSave(day, why)}>
            {fmtDay(day, today)} <kbd>↵</kbd>
          </button>
        </>
      }
    >
      <div className="row wrap" style={{ gap: 6 }}>
        {choices.map(([label, value], i) => (
          <button key={label} type="button" className={`pill${day === value ? " on" : ""}`} onClick={() => setDay(value)}>
            <span className="faint">{i + 1} </span>
            {label}
          </button>
        ))}
        <input type="date" aria-label="Another day" value={day} min={today} onChange={(e) => setDay(e.target.value)} />
      </div>
      <label className="field">
        What for (shown on the day)
        <input type="text" value={why} maxLength={140} onChange={(e) => setWhy(e.target.value)} placeholder="Paperwork should be in" />
      </label>
    </Modal>
  );
}
