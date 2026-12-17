/** The steps that ask first: deciding, closing, reopening, changing the facts. */
import { useState } from "react";
import { api, changed } from "../../api";
import { useOffice } from "../../context";
import { useKeys } from "../../keys";
import { Modal, MoneyInput, money, moneyText, parseMoney, toast } from "../../ui";
import { daysBetween } from "../../../../shared/format";
import type { ClaimFull } from "../../../../shared/types";

export function CloseDialog({ data, onClose, patch }: { data: ClaimFull; onClose(): void; patch(b: Record<string, unknown>, v: number, s: string, then?: () => void): Promise<boolean> }) {
  const { claim: c, money: m } = data;
  const dupOf = data.findings.find((f) => f.kind === "duplicate_claim")?.other;
  const suggestion = !c.covered
    ? "Not covered"
    : dupOf && (m.paidOutCents ?? 0) === 0
      ? `Same loss as ${dupOf}`
      : c.estimateCents != null && c.estimateCents <= m.deductibleCents
        ? "Under the deductible"
        : (m.paidOutCents ?? 0) > 0
          ? "All done"
          : "";
  const [reason, setReason] = useState(suggestion);
  const [version] = useState(c.version);
  const waiting = m.waitingCents ?? 0;
  const submit = async () => {
    await patch({ status: "closed", closedReason: reason }, version, `${c.id} closed.`, onClose);
  };
  useKeys((_, key) => (key === "Enter" || key === "ctrl+enter" ? (waiting ? true : (void submit(), true)) : false), 4);
  return (
    <Modal
      title={`Close ${c.id}?`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Leave it open
          </button>
          <button className="btn primary" data-film="confirm-close" disabled={waiting > 0} onClick={submit}>
            Close claim <kbd>↵</kbd>
          </button>
        </>
      }
    >
      {waiting > 0 ? (
        <div className="alert red">A claim can't close while {money(waiting)} is waiting for a signature. Have it signed, or stop it first.</div>
      ) : (
        <>
          {(c.owedCents ?? 0) > 0 &&
            (dupOf && reason.startsWith("Same loss") ? (
              <div className="alert blue">Nothing is paid on this one: {dupOf} carries the loss, and the deductible comes off once.</div>
            ) : (
              <div className="alert">{money(c.owedCents, true)} of the estimate has not been paid. Closing means it won't be.</div>
            ))}
          {m.reserveCents > 0 && <p>The {money(m.reserveCents, true)} still set aside is released.</p>}
          <label className="field">
            Why it is finished
            <input type="text" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
        </>
      )}
    </Modal>
  );
}

export function FactsDialog({ data, onClose, patch }: { data: ClaimFull; onClose(): void; patch(b: Record<string, unknown>, v: number, s: string, then?: () => void): Promise<boolean> }) {
  const { claim: c, policy: p } = data;
  const { codes, today } = useOffice();
  const [version] = useState(c.version);
  const [was] = useState({ loss: c.loss, lossDate: c.lossDate, place: c.place, story: c.story });
  const [f, setF] = useState(was);
  const covered = p.start <= f.lossDate && (!p.end || f.lossDate <= p.end) && p.covers.includes(f.loss);
  const save = async () => {
    const body = Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== (was as any)[k]));
    if (!Object.keys(body).length) return onClose();
    await patch(body, version, "Facts saved.", onClose);
  };
  useKeys((_, key) => (key === "ctrl+enter" ? (void save(), true) : false), 4);
  return (
    <Modal title={`Facts of ${c.id}`} onClose={onClose} footer={<button className="btn primary" onClick={save}>Save <kbd>Ctrl ↵</kbd></button>}>
      <div className="row">
        <label className="field grow">
          Kind of loss
          <select value={f.loss} onChange={(e) => setF({ ...f, loss: e.target.value })}>
            {Object.entries(codes.losses).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Date of loss
          <input type="date" value={f.lossDate} max={today} onChange={(e) => setF({ ...f, lossDate: e.target.value })} />
        </label>
      </div>
      <div className={`alert${covered ? " blue" : " red"}`}>{covered ? "Covered by the policy on that date." : "With these facts the claim is not covered."}</div>
      <label className="field">
        Where
        <input type="text" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} />
      </label>
      <label className="field">
        What happened
        <textarea rows={4} value={f.story} onChange={(e) => setF({ ...f, story: e.target.value })} />
      </label>
      <p className="muted">
        {daysBetween(f.lossDate, c.reported)} days between the loss and the report. Every change is kept in the history.
      </p>
    </Modal>
  );
}

export type Patcher = (b: Record<string, unknown>, v: number, s: string, then?: () => void) => Promise<boolean>;

const writeDown = (claimId: string, text: string) => api("POST", `/api/claims/${claimId}/notes`, { text }).then(changed, (e) => toast(e.message, true));

/** Deciding says which way, so the file does too. */
export function DecideDialog({ data, onClose, patch }: { data: ClaimFull; onClose(): void; patch: Patcher }) {
  const { claim: c, money: m } = data;
  const [pay, setPay] = useState(c.covered);
  const [why, setWhy] = useState("");
  const [version] = useState(c.version);
  const ready = pay || why.trim();
  const submit = async () => {
    if (!ready) return;
    await patch({ status: "decided", decision: pay ? "pay" : "deny", decisionReason: why }, version, `${c.id} decided.`, () => {
      void writeDown(c.id, `Decided: ${pay ? "covered, we pay" : "we do not pay"}.${why.trim() ? ` ${why.trim()}` : ""}`);
      onClose();
    });
  };
  useKeys((_, key) => (key === "Enter" || key === "ctrl+enter" ? (void submit(), true) : false), 4);
  return (
    <Modal
      title={`Decide ${c.id}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Not yet
          </button>
          <button className="btn primary" data-film="confirm-decide" disabled={!ready} onClick={submit}>
            Mark decided <kbd>↵</kbd>
          </button>
        </>
      }
    >
      <div className={`alert ${c.covered ? "blue" : "red"}`}>
        {c.covered
          ? m.estimateCents == null
            ? "Covered. There is no estimate yet."
            : `Covered. ${money(c.owedCents, true)} would be payable: estimate less the ${money(m.deductibleCents)} deductible and what has gone out.`
          : "Not covered on these facts."}
      </div>
      <div className="row" style={{ gap: 18 }}>
        <label className="check">
          <input type="radio" name="way" checked={pay} disabled={!c.covered} onChange={() => setPay(true)} /> We pay
        </label>
        <label className="check">
          <input type="radio" name="way" checked={!pay} onChange={() => setPay(false)} /> We don't
        </label>
      </div>
      <label className="field">
        {pay ? "Anything to add (goes on the file)" : "Why not (goes on the file)"}
        <input type="text" autoFocus value={why} onChange={(e) => setWhy(e.target.value)} />
      </label>
    </Modal>
  );
}

export function ReopenDialog({ data, onClose, patch }: { data: ClaimFull; onClose(): void; patch: Patcher }) {
  const { claim: c } = data;
  // what closing it released, if the portal closed it
  const released = [...data.history].reverse().find((h) => h.field === "reserveCents" && h.detail === "Released on closing");
  const [amount, setAmount] = useState(moneyText((released?.from as number | undefined) ?? c.reserveCents));
  const [why, setWhy] = useState("");
  const [version] = useState(c.version);
  const value = parseMoney(amount);
  const ready = why.trim() && value != null;
  const submit = async () => {
    if (!ready) return;
    await patch({ status: "open", reserveCents: value }, version, `${c.id} is open again.`, () => {
      void writeDown(c.id, `Reopened: ${why.trim()}`);
      onClose();
    });
  };
  useKeys((_, key) => (key === "Enter" || key === "ctrl+enter" ? (void submit(), true) : false), 4);
  return (
    <Modal
      title={`Reopen ${c.id}?`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Leave it closed
          </button>
          <button className="btn primary" data-film="confirm-reopen" disabled={!ready} onClick={submit}>
            Reopen <kbd>↵</kbd>
          </button>
        </>
      }
    >
      <label className="field">
        Why it is being reopened
        <input type="text" autoFocus value={why} onChange={(e) => setWhy(e.target.value)} />
      </label>
      <label className="field">
        Money to set aside{released ? " (what closing it released)" : ""}
        <MoneyInput value={amount} onChange={setAmount} />
      </label>
    </Modal>
  );
}
