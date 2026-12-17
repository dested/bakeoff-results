/** The money column: the sum, the reserve, the payments, and paying. */
import { useState } from "react";
import { ApiError, api, changed, useOnce } from "../../api";
import { useName, useOffice } from "../../context";
import { Flash, MoneyInput, money, moneyText, parseMoney, toast } from "../../ui";
import { fmtDay } from "../../../../shared/format";
import type { ClaimFull, PaymentRow } from "../../../../shared/types";

export function MoneyCard({
  data, panel, setPanel, patch, onSign, onSendBack,
}: {
  data: ClaimFull;
  panel: Panel;
  setPanel(p: Panel): void;
  patch(body: Record<string, unknown>, version: number, said: string): Promise<boolean>;
  onSign(p: PaymentRow): void;
  onSendBack(p: PaymentRow): void;
}) {
  const { claim: c, money: m, can, payments } = data;
  const { user, today } = useOffice();
  const name = useName();
  const payable = m.estimateCents == null ? null : Math.max(0, m.estimateCents - m.deductibleCents);
  const net = m.netPaidCents ?? 0;
  const waiting = m.waitingCents ?? 0;
  const pct = (v: number) => `${Math.min(100, (v / Math.max(1, m.limitCents)) * 100)}%`;
  const stop = async (p: PaymentRow) => {
    try {
      await api("POST", `/api/payments/${p.id}/stop`, {});
      toast(`${p.id} stopped before it went out.`);
      changed();
    } catch (e) {
      toast((e as Error).message, true);
    }
  };
  return (
    <section className="card" data-film="money">
      <header>
        <h2>Money</h2>
        {!can.seeMoney && <span className="right muted">payments are not shown to intake</span>}
      </header>
      <div className="body">
        <table className="ledger">
          <tbody>
            <tr>
              <td>
                Estimate
                {can.work && c.status !== "closed" && panel !== "estimate" && (
                  <button className="edit" data-film="edit-estimate" onClick={() => setPanel("estimate")}>
                    {m.estimateCents == null ? "enter" : "change"}
                  </button>
                )}
              </td>
              <td>{m.estimateCents == null ? <span className="faint">none yet</span> : money(m.estimateCents, true)}</td>
            </tr>
            {can.seeMoney && (
              <>
                <tr>
                  <td className="muted">Less deductible, once</td>
                  <td className="muted">−{money(m.deductibleCents, true)}</td>
                </tr>
                <tr className="sum">
                  <td>Payable</td>
                  <td>
                    {!c.covered ? <span className="tone-red">nothing: not covered</span> : c.decision === "deny" ? <span className="tone-red">nothing: we don't pay</span> : payable == null ? "—" : money(payable, true)}
                  </td>
                </tr>
                <tr>
                  <td className="muted">Paid out</td>
                  <td className="muted"><Flash value={m.paidOutCents}>{m.paidOutCents ? "−" : ""}{money(m.paidOutCents ?? 0, true)}</Flash></td>
                </tr>
                {waiting > 0 && (
                  <tr>
                    <td className="tone-blue">Waiting for a signature</td>
                    <td className="tone-blue">−{money(waiting, true)}</td>
                  </tr>
                )}
                {(m.recoveredCents ?? 0) > 0 && (
                  <tr>
                    <td className="muted">Recovered from others</td>
                    <td className="muted">{money(m.recoveredCents, true)}</td>
                  </tr>
                )}
                <tr className="big">
                  <td>Still to pay</td>
                  <td data-film="owed">
                    <Flash value={`${c.owedCents} ${c.status}`}>{c.status === "closed" ? <span className="muted">closed</span> : c.owedCents == null ? <span className="faint">—</span> : money(c.owedCents, true)}</Flash>
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>
        {panel === "estimate" && (
          <AmountForm
            label="Estimate to put it right (before the deductible)"
            start={m.estimateCents}
            version={c.version}
            onCancel={() => setPanel(null)}
            onSave={async (v, version) => (await patch({ estimateCents: v }, version, "Estimate saved.")) && setPanel(null)}
          />
        )}

        <div className="row" style={{ marginTop: 12 }}>
          <span className="grow">
            <b>Set aside</b> <span className="muted">reserve</span>
          </span>
          <b className="num" data-film="reserve" style={{ fontSize: 15 }}>
            <Flash value={m.reserveCents}>{money(m.reserveCents, true)}</Flash>
          </b>
          {can.reserve && c.status !== "closed" && panel !== "reserve" && (
            <button className="btn sm ghost" onClick={() => setPanel("reserve")}>
              change <kbd>r</kbd>
            </button>
          )}
        </div>
        {panel === "reserve" && (
          <AmountForm
            label="Money set aside for what is still to be paid"
            start={m.reserveCents}
            version={c.version}
            hint={c.owedCents != null ? `${money(c.owedCents + waiting, true)} is still to go out` : undefined}
            most={m.limitCents}
            onCancel={() => setPanel(null)}
            onSave={async (v, version) => (await patch({ reserveCents: v }, version, "Reserve saved.")) && setPanel(null)}
          />
        )}

        {can.seeMoney && (
          <>
            <div className="gauge" title="How much of the policy limit is used">
              <i style={{ width: pct(net), background: net > m.limitCents ? "var(--red)" : "var(--pine)" }} />
              <i style={{ width: pct(waiting), background: "#4d86b0" }} />
              <i style={{ width: pct(Math.max(0, Math.min(m.reserveCents - waiting, m.limitCents - net - waiting))), background: "#d7c590" }} />
            </div>
            <div className="legend">
              <span>
                <i style={{ background: "var(--pine)" }} />
                paid {money(net)}
              </span>
              <span>
                <i style={{ background: "#d7c590" }} />
                set aside
              </span>
              <span className="right">
                {net > m.limitCents ? <b className="tone-red">{money(net - m.limitCents)} over the limit</b> : <>{money(m.limitRoomCents)} left of {money(m.limitCents)}</>}
              </span>
            </div>
          </>
        )}

        {can.seeMoney && payments && payments.length > 0 && (
          <table className="plain" style={{ margin: "10px -10px 0", width: "calc(100% + 20px)" }}>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} data-film={`pay-${p.id}`} className={p.status === "held" ? "picked" : ""}>
                  <td className="muted num" style={{ whiteSpace: "nowrap" }}>
                    {fmtDay(p.date, today)}
                  </td>
                  <td>
                    <div>{p.payee}</div>
                    <div className="muted" style={{ fontSize: 11.5 }}>
                      {p.status === "held" ? (
                        <span className="tone-blue">waiting for a signature · entered by {name(p.enteredBy)}</span>
                      ) : p.status === "void" ? (
                        <>stopped{p.stopReason ? `: ${p.stopReason}` : " before it went out"}</>
                      ) : p.amountCents < 0 ? (
                        "money back"
                      ) : (
                        <>
                          paid · {name(p.enteredBy)}
                          {p.signedBy && <> · signed {name(p.signedBy)}</>}
                        </>
                      )}
                    </div>
                  </td>
                  <td className="r num" style={{ whiteSpace: "nowrap" }}>
                    <span style={p.status === "void" ? { textDecoration: "line-through", color: "var(--faint)" } : p.amountCents < 0 ? { color: "var(--pine)" } : {}}>
                      {money(p.amountCents, true)}
                    </span>
                    {p.status === "held" && (
                      <div className="row" style={{ justifyContent: "flex-end", gap: 4, marginTop: 3 }}>
                        {user.role === "SUPERVISOR" && p.enteredBy !== user.id && p.amountCents <= (user.limitCents ?? 0) && (
                          <>
                            <button className="btn sm ghost" onClick={() => onSendBack(p)}>
                              Back
                            </button>
                            <button className="btn sm primary" onClick={() => onSign(p)}>
                              Sign
                            </button>
                          </>
                        )}
                        {can.work && p.enteredBy === user.id && (
                          <button className="btn sm ghost danger" onClick={() => stop(p)}>
                            Stop it
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {can.pay && panel !== "pay" && panel !== "recover" && (
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn primary" data-film="open-pay" disabled={!c.covered || c.status === "closed" || c.decision === "deny" || !c.adjusterId} onClick={() => setPanel("pay")}>
              Pay <kbd>p</kbd>
            </button>
            <button className="btn ghost" disabled={net <= 0} onClick={() => setPanel("recover")}>
              Money came back
            </button>
            {!c.covered && <span className="muted">Nothing can be paid: not covered.</span>}
            {c.covered && !c.adjusterId && <span className="muted">Hand it to an adjuster first.</span>}
            {c.covered && c.decision === "deny" && c.status !== "closed" && <span className="muted">Decided not to pay.</span>}
            {c.covered && c.status === "closed" && <span className="muted">Reopen it to pay.</span>}
          </div>
        )}
        {panel === "pay" && <PayForm data={data} onDone={() => setPanel(null)} />}
        {panel === "recover" && <PayForm data={data} recovery onDone={() => setPanel(null)} />}
      </div>
    </section>
  );
}

/** One amount, saved against the version the person was looking at when they started typing. */
function AmountForm({ label, start, version, hint, most, onSave, onCancel }: { label: string; start: number | null; version: number; hint?: string; most?: number; onSave(v: number, version: number): unknown; onCancel(): void }) {
  const [text, setText] = useState(moneyText(start));
  const [base] = useState(version);
  const value = parseMoney(text);
  const once = useOnce();
  const save = () => value != null && void once(() => onSave(value, base));
  return (
    <form
      className="payform"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <label className="field">
        {label}
        <MoneyInput value={text} onChange={setText} autoFocus id="amount-input" />
      </label>
      {version !== base && <div className="alert">This claim changed while you were typing. Saving will ask you what to do.</div>}
      {most !== undefined && value !== null && value > most && <div className="alert">More than the policy pays on one claim ({money(most)}). Check the figure.</div>}
      <div className="row">
        <span className="grow muted">{hint}</span>
        <button type="button" className="btn ghost" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn primary" data-film="save-amount" disabled={value == null}>
          Save <kbd>↵</kbd>
        </button>
      </div>
    </form>
  );
}

function PayForm({ data, recovery, onDone }: { data: ClaimFull; recovery?: boolean; onDone(): void }) {
  const { claim: c, money: m, payments } = data;
  const { user, people, today } = useOffice();
  const name = useName();
  const owed = c.owedCents ?? 0;
  const [amount, setAmount] = useState(recovery || !owed ? "" : moneyText(owed));
  const lastPayee = payments?.filter((p) => p.amountCents > 0 && p.status !== "void").at(-1)?.payee;
  const [payee, setPayee] = useState(recovery ? "" : (lastPayee ?? (data.payees.length > 1 ? data.payees[0]! : "")));
  const [release, setRelease] = useState(true);
  const [busy, setBusy] = useState(false);
  const [sureAbout, setSure] = useState("");
  // One key for this form: however many times it is sent, it is one payment.
  const [key] = useState(() => crypto.randomUUID());
  // What had already gone out when this form was opened.
  const [seen, setSeen] = useState((m.netPaidCents ?? 0) + (m.waitingCents ?? 0));
  const value = parseMoney(amount);
  const limit = user.limitCents ?? 0;
  const needsSignature = !recovery && value != null && (value > limit || !!data.sentBack);
  const signer = people.find((p) => p.role === "SUPERVISOR" && p.team === c.office && p.id !== user.id && !p.left);
  const overPolicy = !recovery && value != null && value > (m.limitRoomCents ?? 0);
  const twin = !recovery && payments?.find((p) => p.status !== "void" && p.amountCents === value && p.payee.toLowerCase() === payee.trim().toLowerCase());
  const overEstimate = !recovery && value != null && c.owedCents != null && value > c.owedCents && !overPolicy;
  const ready = value != null && value > 0 && payee.trim() && !overPolicy;
  // A second look is asked for before anything unusual goes out: the same things
  // a supervisor is warned about before signing.
  const double = !recovery ? data.findings.find((f) => f.kind === "duplicate_claim")?.other : undefined;
  const noEstimate = !recovery && c.estimateCents == null;
  const doubt = !recovery && (twin || overEstimate || double || noEstimate) ? `${value}|${payee}` : "";

  const send = async () => {
    if (!ready || busy) return;
    if (doubt && sureAbout !== doubt) return setSure(doubt);
    setBusy(true);
    try {
      const r = await api<{ status: string }>("POST", `/api/claims/${c.id}/${recovery ? "recoveries" : "payments"}`, {
        amountCents: value, payee: payee.trim(), key, ...(recovery ? {} : { releaseReserve: release, seenCents: seen }),
      });
      toast(
        recovery
          ? `${money(value)} recorded as come back.`
          : r.status === "paid"
            ? `${money(value)} paid to ${payee.trim()}.`
            : `${money(value)} sent to ${signer?.name ?? "a supervisor"} to sign.`,
      );
      changed();
      onDone();
    } catch (e) {
      toast((e as Error).message, true);
      const now = (e as ApiError).data?.seenCents;
      if (typeof now === "number") setSeen(now);
      setBusy(false);
      changed();
    }
  };

  const suggestions = recovery ? ["County court, restitution", "Kestrel Mutual", "Stonebridge Auto & Home", "Redfern Casualty"] : data.payees.slice(0, 4);
  return (
    <form
      className="payform"
      data-film="payform"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <div className="row">
        <h3 className="grow">{recovery ? "Money that came back" : "Pay"}</h3>
        <span className="muted">
          <kbd>Esc</kbd>
        </span>
      </div>
      <label className="field">
        Amount {recovery ? "" : "(deductible already off)"}
        <MoneyInput value={amount} onChange={setAmount} autoFocus id="pay-amount" />
      </label>
      <label className="field">
        {recovery ? "From" : "Pay to"}
        <input type="text" data-film="pay-payee" value={payee} onChange={(e) => setPayee(e.target.value)} maxLength={120} autoComplete="off" />
      </label>
      {suggestions.length > 0 && (
        <div className="row wrap" style={{ gap: 4 }}>
          {suggestions.map((s) => (
            <button type="button" key={s} className={`pill${payee === s ? " on" : ""}`} onMouseDown={(e) => e.preventDefault()} onClick={() => setPayee(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      {double && (
        <div className="alert red">
          This may be the same loss as {double}. Look there before money goes out. {sureAbout === doubt ? "Press again to send it all the same." : ""}
        </div>
      )}
      {noEstimate && (
        <div className="alert">
          There is no estimate on this claim yet. {sureAbout === doubt ? "Press again to send it all the same." : ""}
        </div>
      )}
      {!recovery && m.reserveCents > 0 && (
        <label className="check">
          <input type="checkbox" checked={release} onChange={(e) => setRelease(e.target.checked)} />
          Take it off the money set aside
          {release && value != null && <span className="muted">→ {money(Math.max(0, m.reserveCents - value), true)}</span>}
        </label>
      )}
      {overPolicy && <div className="alert red">That passes the policy limit. {money(m.limitRoomCents, true)} is the most that can still go out.</div>}
      {overEstimate && (
        <div className="alert red">
          Only {money(c.owedCents, true)} is owed on the estimate less the deductible. {sureAbout === doubt ? "Press again to send it all the same." : ""}
        </div>
      )}
      {twin && (
        <div className="alert red">
          {money(twin.amountCents, true)} to {twin.payee} is already on this claim ({fmtDay(twin.date, today)}, {name(twin.enteredBy)}). {sureAbout === doubt ? "Press again if it really is a second one." : ""}
        </div>
      )}
      {needsSignature && !overPolicy && (
        <div className="alert blue">
          {data.sentBack && (value ?? 0) <= limit ? <>A payment was sent back here (“{data.sentBack}”). This one needs a signature: </> : <>Over your {money(limit)}: </>}
          {signer?.name ?? "a supervisor"} has to sign before it goes out.
          {!people.some((p) => p.role === "SUPERVISOR" && !p.left && p.id !== user.id && (p.limitCents ?? 0) >= (value ?? 0)) && " Nobody here can sign that much: it will wait until head office does."}
        </div>
      )}
      <div className="row">
        <span className="grow muted">{!recovery && !needsSignature && value ? "Within your limit: goes out now." : ""}</span>
        <button type="button" className="btn ghost" onClick={onDone}>
          Cancel
        </button>
        <button className="btn primary" data-film="send-payment" disabled={!ready || busy}>
          {recovery ? "Record" : doubt && sureAbout === doubt ? "Yes, send" : needsSignature ? "Send for signature" : "Pay"} {value ? money(value) : ""} <kbd>↵</kbd>
        </button>
      </div>
    </form>
  );
}

export type Panel = null | "pay" | "recover" | "reserve" | "estimate";
