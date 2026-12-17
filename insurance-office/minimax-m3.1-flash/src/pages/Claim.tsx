import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError, ClaimDetail as Detail, Person } from '../api';
import { Badge, Card, Empty, Icon, Loading, Modal, useToast } from '../ui';
import { ageText, daysLabel, fmtDate, fmtDateTime, fmtLongDate, lossName, money, productName, statusText } from '../format';
import { navigate } from '../App';

export default function ClaimDetailPage({ user, id }: { user: Person; id: string }) {
  const toast = useToast();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState<string | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [reserve, setReserve] = useState('');
  const [assignOpen, setAssignOpen] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const detail = await api.get(`/api/claims/${id}/full`);
      setD(detail);
      setReserve(detail.claim.reserveCents ? String(detail.claim.reserveCents / 100) : '');
      setErr(null);
    } catch (e: any) {
      setErr(e.message);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const patch = async (body: any) => {
    if (!d) return;
    setBusy(true);
    try {
      await api.patch(`/api/claims/${id}`, { version: d.claim.version, ...body });
      setConflict(null);
      await load();
      return true;
    } catch (e: any) {
      if (e.status === 409) {
        setConflict(e.message);
        await load();
      } else {
        toast(e.message, 'err');
      }
      return false;
    } finally { setBusy(false); }
  };

  if (err) {
    return (
      <div className="page">
        <Empty title="Cannot open that claim">{err}</Empty>
        <div style={{ textAlign: 'center' }}><button className="btn" onClick={() => navigate('/claims')}>Back to claims</button></div>
      </div>
    );
  }
  if (!d) return <div className="page"><Loading label="Opening the claim" /></div>;

  const c = d.claim;
  const p = d.policy;
  const m = d.money;
  const canMoney = user.role !== 'INTAKE';
  const canWork = user.role !== 'AUDITOR';

  const timeline = buildTimeline(d);
  const waiting = d.payments.filter((x) => x.status === 'waiting');
  const paidTotal = m ? m.paidCents : 0;
  const usedPct = p && p.limitCents ? Math.min(100, (paidTotal / p.limitCents) * 100) : 0;
  const overLimit = p ? paidTotal > p.limitCents : false;

  return (
    <div className="page" data-testid="claim-page">
      <div className="claim-head">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <h1 className="mono">{c.id}</h1>
            <Badge kind={c.status}>{statusText(c.status)}</Badge>
            {c.covered
              ? <Badge kind="green">Covered</Badge>
              : <Badge kind="red" >Not covered</Badge>}
            {waiting.length > 0 && <Badge kind="amber">{waiting.length} waiting for a signature</Badge>}
            {c.status !== 'closed' && c.daysSince > 30 && <Badge kind="red">Nothing for {c.daysSince} days</Badge>}
          </div>
          <div className="meta">
            {c.customerName} · {productName(p?.product)} · {lossName(c.loss)} · loss on {fmtDate(c.lossDate)} · reported {fmtDate(c.reported)}
            {c.ageDays > 0 && <> · open {ageText(c.ageDays)}</>}
          </div>
        </div>
        <div className="spacer" />
        <div className="claim-actions">
          {canWork && <button className="btn" onClick={() => setNoteOpen(true)} data-testid="add-note"><Icon name="note" size={13} /> Note</button>}
          {canMoney && canWork && <button className="btn primary" onClick={() => setPayOpen(true)} data-testid="pay-btn" disabled={c.status === 'closed'}><Icon name="money" size={13} /> Pay</button>}
          {canWork && (user.role === 'SUPERVISOR' || user.role === 'INTAKE') && <button className="btn" onClick={() => setAssignOpen(true)} data-testid="assign-btn">Give to…</button>}
          {canWork && c.status !== 'closed' && (
            <button className="btn" onClick={() => patch({ status: c.status === 'decided' ? 'closed' : 'decided' })} data-testid="status-btn">
              {c.status === 'decided' ? 'Close claim' : 'Mark decided'}
            </button>
          )}
        </div>
      </div>

      {conflict && (
        <div className="banner amber">
          <Icon name="alert" size={14} />
          <div>{conflict}</div>
          <div className="spacer" />
          <button className="btn sm" onClick={() => { setConflict(null); load(); }}>Show me the latest</button>
        </div>
      )}
      {!c.covered && c.coverageNote && (
        <div className="banner red">
          <Icon name="alert" size={14} />
          <div><b>This claim is not covered.</b> {c.coverageNote}</div>
        </div>
      )}
      {d.flags.length > 0 && (
        <div className="banner amber">
          <Icon name="flag" size={14} />
          <div>
            <b>Something in the old records needs a look.</b>
            <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
              {d.flags.map((f, i) => <li key={i}>{f.message}</li>)}
            </ul>
          </div>
        </div>
      )}

      <div className="claim-grid">
        <div>
          <Card title="What happened">
            <div className="factgrid">
              <div className="fact"><div className="k">Loss</div><div className="v">{lossName(c.loss)}</div></div>
              <div className="fact"><div className="k">Date of loss</div><div className="v">{fmtDate(c.lossDate)}</div></div>
              <div className="fact"><div className="k">Reported</div><div className="v">{fmtDate(c.reported)}</div></div>
              <div className="fact"><div className="k">Where</div><div className="v">{c.place || '—'}</div></div>
              <div className="fact"><div className="k">Office</div><div className="v">{c.office}</div></div>
              <div className="fact"><div className="k">Closed</div><div className="v">{c.closed ? fmtDate(c.closed) : '—'}</div></div>
            </div>
            {c.whatHappened && (
              <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--line-2)', fontSize: 13, lineHeight: 1.55 }}>
                {c.whatHappened}
              </div>
            )}
          </Card>

          {canMoney && p && (
            <Card title="Coverage">
              <div className="grid g2" style={{ gap: 16 }}>
                <div>
                  <div className="k" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--ink-4)', fontWeight: 600 }}>What this policy covers</div>
                  <div className="coverchips" style={{ marginTop: 5 }}>
                    {p.covers.map((code) => (
                      <span key={code} className={`coverchip ${code === c.loss ? 'yes' : ''}`} title={lossName(code)}>
                        {code}{code === c.loss ? ' ✓' : ''}
                      </span>
                    ))}
                  </div>
                  {!p.covers.includes(c.loss) && (
                    <div className="tiny" style={{ color: 'var(--red)', marginTop: 6 }}>
                      {lossName(c.loss)} is not on this policy.
                    </div>
                  )}
                  <div style={{ marginTop: 12 }}>
                    <div className="k" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--ink-4)', fontWeight: 600 }}>In force</div>
                    <div style={{ marginTop: 3 }}>
                      {fmtDate(p.start)} — {p.end ? fmtDate(p.end) : 'still running'}
                      {p.endedBecause && <span className="muted"> ({p.endedBecause})</span>}
                    </div>
                    <div className="tiny muted" style={{ marginTop: 2 }}>
                      Loss on {fmtDate(c.lossDate)} {c.lossDate && c.lossDate < p.start ? 'is before it started' : p.end && c.lossDate && c.lossDate > p.end ? 'is after it ended' : 'falls inside it'}.
                    </div>
                  </div>
                </div>
                <div>
                  <div className="k" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--ink-4)', fontWeight: 600 }}>Deductible</div>
                  <div style={{ marginTop: 3, fontSize: 15, fontWeight: 620 }} className="money">{money(p.deductibleCents)}</div>
                  <div className="tiny muted" style={{ marginTop: 2 }}>
                    {c.deductibleApplied
                      ? 'Taken off this claim once, already.'
                      : 'Comes off this claim once, on the first payment.'}
                  </div>
                  <div className="k" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--ink-4)', fontWeight: 600, marginTop: 12 }}>Limit</div>
                  <div style={{ marginTop: 3, fontSize: 15, fontWeight: 620 }} className="money">{money(p.limitCents)}</div>
                  <div className="tiny muted" style={{ marginTop: 2 }}>The most this policy pays on one claim, everything together.</div>
                </div>
              </div>
            </Card>
          )}

          {canMoney && m && p && (
            <Card title="The money"
              actions={<button className="btn sm" onClick={() => setRecoveryOpen(true)}>Record money back</button>}>
              <div className="grid g2" style={{ gap: 18 }}>
                <div>
                  <div className="money-row"><span>Estimate of the work</span><span className="amt">{c.estimateCents != null ? money(c.estimateCents) : '—'}</span></div>
                  <div className="money-row"><span>Deductible <span className="tiny muted">(once)</span></span><span className="amt">−{money(p.deductibleCents)}</span></div>
                  <div className="money-row"><span>Set aside for what is left</span><span className="amt">{money(c.reserveCents)}</span></div>
                  {m.recoveredCents !== 0 && <div className="money-row"><span>Recovered from elsewhere</span><span className="amt money neg">{money(m.recoveredCents)}</span></div>}
                  {m.waitingCents !== 0 && <div className="money-row"><span>Waiting for a signature</span><span className="amt">{money(m.waitingCents)}</span></div>}
                  <div className="money-row total"><span>Paid on this claim</span><span className="amt">{money(m.paidCents)}</span></div>
                </div>
                <div>
                  <div className="k" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--ink-4)', fontWeight: 600 }}>Against the limit</div>
                  <div className="meter"><div className={`fill${overLimit ? ' over' : ''}`} style={{ width: `${usedPct}%` }} /></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }} className="tiny muted">
                    <span>{money(m.paidCents)} used</span>
                    <span>{overLimit ? `${money(m.paidCents - p.limitCents)} over the limit` : `${money(m.remainingCents)} left`}</span>
                  </div>
                  {overLimit && (
                    <div className="banner red" style={{ marginTop: 10, marginBottom: 0 }}>
                      <Icon name="alert" size={13} />
                      <div>The old program paid more than the policy allows. Nothing more can go out on this claim.</div>
                    </div>
                  )}
                  {canWork && (
                    <div className="field" style={{ marginTop: 12 }}>
                      <label>Set aside</label>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input className="input" value={reserve} onChange={(e) => setReserve(e.target.value)} placeholder="0.00" data-testid="reserve-input" />
                        <button className="btn" disabled={busy} onClick={async () => {
                          const v = Math.round(Number(reserve || 0) * 100);
                          const ok = await patch({ reserveCents: v });
                          if (ok) toast('Set aside updated.', 'ok');
                        }} data-testid="reserve-save">Save</button>
                      </div>
                      <div className="hint">Money set aside for what is still to be paid on this claim.</div>
                    </div>
                  )}
                </div>
              </div>

              <div style={{ marginTop: 14 }}>
                <div className="k" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--ink-4)', fontWeight: 600, marginBottom: 5 }}>Payments</div>
                {d.payments.length === 0 ? <div className="tiny faint">Nothing has gone out on this claim yet.</div> : (
                  <table className="grid-table" style={{ border: '1px solid var(--line-2)', borderRadius: 6 }}>
                    <thead><tr>
                      <th>Payment</th><th>Date</th><th>Who gets it</th><th className="right">Amount</th><th>Status</th><th>Entered by</th><th>Signed by</th>
                    </tr></thead>
                    <tbody>
                      {d.payments.map((x) => (
                        <tr key={x.id} style={{ cursor: 'default' }}>
                          <td className="mono">{x.id}</td>
                          <td className="muted">{fmtDate(x.date)}</td>
                          <td>{x.payee}</td>
                          <td className="right money strong">{money(x.amountCents)}</td>
                          <td>{x.status === 'paid' ? <Badge kind="green">Paid</Badge> : x.status === 'waiting' ? <Badge kind="amber">Waiting for a signature</Badge> : <Badge kind="gray">Stopped</Badge>}</td>
                          <td className="muted">{x.enteredBy}</td>
                          <td className="muted">{x.signedBy || (x.status === 'waiting' ? <span className="faint">nobody yet</span> : '—')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </Card>
          )}

          <Card title="Everything that has happened" flush>
            <div style={{ padding: '4px 14px 12px' }}>
              {timeline.length === 0 ? <Empty title="Nothing recorded yet" /> : (
                <div className="timeline">
                  {timeline.slice().reverse().map((e, i) => (
                    <div key={i} className={`tl-item ${e.kind}`}>
                      <div className="tl-head">
                        <span className="who">{e.who}</span>
                        <span className="tl-tag">{e.tag}</span>
                        <span className="when">{fmtDateTime(e.when)}</span>
                      </div>
                      <div className="tl-body">{e.body}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>

        <div>
          <Card title="Customer">
            <div className="kv">
              <dt>Name</dt><dd className="strong">{d.customer?.name}</dd>
              <dt>Number</dt><dd className="mono">{d.customer?.id}</dd>
              <dt>Phone</dt><dd>{d.customer?.phone}</dd>
              <dt>Email</dt><dd className="truncate" style={{ maxWidth: 220 }}>{d.customer?.email}</dd>
              <dt>Address</dt><dd>{d.customer?.address}<br />{d.customer?.town}</dd>
              <dt>With us since</dt><dd>{fmtDate(d.customer?.since)}</dd>
            </div>
            {d.otherPolicies.length > 1 && (
              <>
                <hr className="sep" />
                <div className="k" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--ink-4)', fontWeight: 600 }}>Other policies</div>
                {d.otherPolicies.filter((x) => x.id !== c.policyId).map((x) => (
                  <div key={x.id} className="tiny" style={{ marginTop: 3 }}>
                    <span className="mono">{x.id}</span> · {productName(x.product)} · {fmtDate(x.start)} — {x.end ? fmtDate(x.end) : 'running'}
                  </div>
                ))}
              </>
            )}
          </Card>

          {p && (
            <Card title="Policy">
              <div className="kv">
                <dt>Number</dt><dd className="mono">{p.id}</dd>
                <dt>Product</dt><dd>{productName(p.product)}</dd>
                <dt>Covered</dt><dd>{p.insured}</dd>
                <dt>Office</dt><dd>{p.office}</dd>
                <dt>Premium</dt><dd className="money">{money(p.premiumCents)} a year</dd>
                <dt>Runs</dt><dd>{fmtDate(p.start)} — {p.end ? fmtDate(p.end) : 'still running'}</dd>
              </div>
            </Card>
          )}

          <Card title="Who has it">
            <div className="kv">
              <dt>Adjuster</dt>
              <dd>{d.adjuster ? <>{d.adjuster.name} <span className="tiny muted">({d.adjuster.id})</span>{d.adjuster.left && <Badge kind="gray">left {d.adjuster.left}</Badge>}</> : <span className="faint">nobody yet</span>}</dd>
              <dt>Team</dt><dd>{d.adjuster?.team || c.office}</dd>
              <dt>Status</dt><dd><Badge kind={c.status}>{statusText(c.status)}</Badge></dd>
              <dt>Last activity</dt><dd>{fmtDate(c.lastActivity)} <span className="tiny muted">({daysLabel(c.daysSince)} ago)</span></dd>
            </div>
          </Card>

          <Card title="History" flush>
            <div style={{ maxHeight: 340, overflow: 'auto' }}>
              {d.history.length === 0 ? <div className="tiny faint" style={{ padding: 12 }}>Nothing recorded yet.</div> : (
                <table className="grid-table">
                  <thead><tr><th>When</th><th>Who</th><th>What changed</th></tr></thead>
                  <tbody>
                    {d.history.map((h, i) => (
                      <tr key={i} style={{ cursor: 'default' }}>
                        <td className="muted nowrap">{fmtDate(h.at)}</td>
                        <td className="nowrap">{h.userId}</td>
                        <td className="wrap">
                          <b>{h.field}</b>
                          {h.from ? <> <span className="faint">from</span> {h.from}</> : null}
                          {h.to ? <> <span className="faint">to</span> {h.to}</> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div className="tiny faint" style={{ padding: '7px 12px', borderTop: '1px solid var(--line-2)' }}>
              Nobody can change this. It is written once and kept.
            </div>
          </Card>
        </div>
      </div>

      {noteOpen && <NoteModal onClose={() => setNoteOpen(false)} onDone={(msg) => { setNoteOpen(false); toast(msg, 'ok'); load(); }} claimId={id} />}
      {payOpen && d && <PayModal detail={d} user={user} onClose={() => setPayOpen(false)} onDone={(msg) => { setPayOpen(false); toast(msg, 'ok'); load(); }} />}
      {recoveryOpen && <RecoveryModal onClose={() => setRecoveryOpen(false)} onDone={(msg) => { setRecoveryOpen(false); toast(msg, 'ok'); load(); }} claimId={id} />}
      {assignOpen && d && <AssignModal detail={d} user={user} onClose={() => setAssignOpen(false)} onDone={(msg) => { setAssignOpen(false); toast(msg, 'ok'); load(); }} />}
    </div>
  );
}

function buildTimeline(d: Detail) {
  const out: { at: string; when: string; who: string; tag: string; body: string; kind: string }[] = [];
  for (const n of d.notes) out.push({ at: n.writtenAt, when: n.writtenAt, who: n.by, tag: 'note', body: n.body, kind: 'note' });
  for (const p of d.payments) {
    out.push({
      at: p.date, when: p.date, who: p.enteredBy, tag: p.status === 'waiting' ? 'payment waiting' : p.status === 'void' ? 'payment stopped' : 'payment',
      body: `${money(p.amountCents)} to ${p.payee}${p.status === 'waiting' ? ' — waiting for a second signature' : p.status === 'void' ? ' — stopped before it went out' : ''}${p.signedBy ? `, signed by ${p.signedBy}` : ''}`,
      kind: 'payment',
    });
  }
  for (const h of d.history) {
    if (h.kind === 'payment' || h.kind === 'note') continue;
    out.push({
      at: h.atTime, when: h.atTime, who: h.userId, tag: h.field,
      body: h.from ? `${h.field}: ${h.from} → ${h.to}` : `${h.field}: ${h.to}`,
      kind: 'change',
    });
  }
  return out.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

function NoteModal({ claimId, onClose, onDone }: { claimId: string; onClose: () => void; onDone: (m: string) => void }) {
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    setBusy(true); setErr('');
    try {
      await api.post(`/api/claims/${claimId}/notes`, { body });
      onDone('Note added.');
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  };
  return (
    <Modal title="Add a note" onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!body.trim() || busy} onClick={go} data-testid="note-save">Save the note</button></>}>
      <div className="field">
        <label>Note</label>
        <textarea className="input" rows={5} value={body} onChange={(e) => setBody(e.target.value)}
          placeholder="What you found, who you spoke to, what comes next…" data-testid="note-body" autoFocus />
        {err && <div className="tiny" style={{ color: 'var(--red)' }}>{err}</div>}
        <div className="hint">Notes go on the claim and in the history. They cannot be edited afterwards.</div>
      </div>
    </Modal>
  );
}

function PayModal({ detail, user, onClose, onDone }: { detail: Detail; user: Person; onClose: () => void; onDone: (m: string) => void }) {
  const p = detail.policy!;
  const c = detail.claim;
  const m = detail.money!;
  const suggested = c.estimateCents != null ? Math.max(0, c.estimateCents - (c.deductibleApplied ? 0 : p.deductibleCents)) : null;
  const [amount, setAmount] = useState(suggested != null ? (suggested / 100).toFixed(2) : '');
  const [payee, setPayee] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const cents = Math.round(Number(amount || 0) * 100);
  const limit = user.paysUpToCents ?? 0;
  const overOwnLimit = limit > 0 && cents > limit;
  const remaining = (p.limitCents - m.paidCents - m.waitingCents);
  const overPolicy = cents > remaining;

  const go = async () => {
    setBusy(true); setErr('');
    try {
      const key = `film-${detail.claim.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const r = await api.post(`/api/claims/${detail.claim.id}/payments`, { amountCents: cents, payee, key });
      onDone(r.status === 'waiting'
        ? `Payment of ${money(cents)} is waiting for a second signature.`
        : `Paid ${money(cents)} to ${payee}.`);
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  };

  return (
    <Modal title="Pay on this claim" onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy || cents <= 0 || !payee.trim() || overPolicy} onClick={go} data-testid="pay-submit">
          {overOwnLimit ? 'Send for a signature' : 'Pay it'}
        </button></>}>
      <div className="grid g2" style={{ gap: 12 }}>
        <div className="field">
          <label>Who gets the money</label>
          <input className="input" value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="Beaver Dam Plumbing" data-testid="pay-payee" autoFocus />
        </div>
        <div className="field">
          <label>Amount</label>
          <input className="input" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" data-testid="pay-amount" />
          <div className="hint">Deductible {c.deductibleApplied ? 'already taken off this claim' : 'comes off this payment, once'} — so the estimate less the deductible is {suggested != null ? money(suggested) : 'not known'}.</div>
        </div>
      </div>
      <div style={{ marginTop: 12 }}>
        <div className="money-row"><span>Your limit</span><span className="amt">{money(limit)}</span></div>
        <div className="money-row"><span>Left on the policy limit</span><span className="amt">{money(remaining)}</span></div>
      </div>
      {overOwnLimit && (
        <div className="banner amber" style={{ marginTop: 10, marginBottom: 0 }}>
          <Icon name="alert" size={13} />
          <div>This is more than you may pay on your own. It will wait for a supervisor's signature.</div>
        </div>
      )}
      {overPolicy && (
        <div className="banner red" style={{ marginTop: 10, marginBottom: 0 }}>
          <Icon name="alert" size={13} />
          <div>This is more than the policy allows on this claim. It cannot go out.</div>
        </div>
      )}
      {err && <div className="banner red" style={{ marginTop: 10, marginBottom: 0 }}>{err}</div>}
    </Modal>
  );
}

function RecoveryModal({ claimId, onClose, onDone }: { claimId: string; onClose: () => void; onDone: (m: string) => void }) {
  const [amount, setAmount] = useState('');
  const [payee, setPayee] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    setBusy(true); setErr('');
    try {
      const key = `rec-${claimId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      await api.post(`/api/claims/${claimId}/recoveries`, { amountCents: Math.round(Number(amount) * 100), payee, key });
      onDone('Money coming back recorded.');
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  };
  return (
    <Modal title="Record money coming back" onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !amount || !payee.trim()} onClick={go}>Record it</button></>}>
      <div className="grid g2" style={{ gap: 12 }}>
        <div className="field"><label>Amount</label><input className="input" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" /></div>
        <div className="field"><label>From whom</label><input className="input" value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="County court, restitution" /></div>
      </div>
      {err && <div className="banner red" style={{ marginTop: 10, marginBottom: 0 }}>{err}</div>}
      <div className="hint" style={{ marginTop: 8 }}>Money that comes back counts against what the claim has used up.</div>
    </Modal>
  );
}

function AssignModal({ detail, user, onClose, onDone }: { detail: Detail; user: Person; onClose: () => void; onDone: (m: string) => void }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [value, setValue] = useState(detail.adjuster?.id || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    api.get('/api/people').then((d) => setPeople(d.people.filter((p: Person) => (p.role === 'ADJUSTER' || p.role === 'SUPERVISOR') && p.team === detail.claim.office))).catch(() => {});
  }, [detail.claim.office]);
  const go = async () => {
    setBusy(true); setErr('');
    try {
      await api.patch(`/api/claims/${detail.claim.id}`, { version: detail.claim.version, adjusterId: value });
      onDone('Claim handed on.');
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  };
  return (
    <Modal title="Give this claim to somebody" onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !value} onClick={go}>Hand it over</button></>}>
      <div className="field">
        <label>Adjuster</label>
        <select className="input" value={value} onChange={(e) => setValue(e.target.value)} data-testid="assign-select">
          <option value="">Choose somebody…</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.team}{p.left ? ' (left)' : ''}</option>)}
        </select>
        <div className="hint">Only people in {detail.claim.office} can be given this claim.</div>
      </div>
      {err && <div className="banner red" style={{ marginTop: 10, marginBottom: 0 }}>{err}</div>}
    </Modal>
  );
}
