import React from 'react';
import { ArrowUpRight, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { BankLine, BookEntry, DrawerInspection, ForensicFinding, LedgerDataset } from '../types';
import { formatMoney, formatShortDate } from '../lib/format';

interface OwnerBriefingViewProps {
  dataset: LedgerDataset;
  bankById: Map<string, BankLine>;
  bookById: Map<string, BookEntry>;
  onInspect: (insp: DrawerInspection) => void;
}

/**
 * Custom SVG timeline chart comparing suspect transfers (crimson) against
 * legitimate transfers to the same vendor (slate) and Orla's $1,000 signature threshold.
 */
const DiversionScatterChart: React.FC<{
  finding: ForensicFinding;
  bankById: Map<string, BankLine>;
  bookById: Map<string, BookEntry>;
  onSelectPair: (bankId: string, bookId?: string) => void;
}> = ({ finding, bankById, bookById, onSelectPair }) => {
  const legit = finding.evidence.legitimate_vendor;
  const suspectPoints = finding.bank
    .map((bid, i) => {
      const b = bankById.get(bid);
      const e = finding.books[i] ? bookById.get(finding.books[i]) : undefined;
      if (!b) return null;
      return { b, e, suspect: true };
    })
    .filter((x): x is { b: BankLine; e: BookEntry | undefined; suspect: boolean } => Boolean(x));

  const legitPoints = (legit?.bank_ids ?? [])
    .map((bid, i) => {
      const b = bankById.get(bid);
      const e = legit?.book_ids[i] ? bookById.get(legit.book_ids[i]) : undefined;
      if (!b) return null;
      return { b, e, suspect: false };
    })
    .filter((x): x is { b: BankLine; e: BookEntry | undefined; suspect: boolean } => Boolean(x));

  const all = [...legitPoints, ...suspectPoints];
  if (all.length === 0) return null;

  const year = parseInt(all[0].b.date.slice(0, 4), 10) || 2025;
  const yearStart = new Date(`${year}-01-01T00:00:00Z`).getTime();
  const yearSpan = 365 * 86400000;

  const W = 960;
  const H = 264;
  const padL = 66;
  const padR = 28;
  const padT = 36;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxCents = Math.max(122000, ...all.map((p) => Math.abs(p.b.amount_cents) + 15000));

  const xOf = (iso: string) => {
    const t = new Date(`${iso}T00:00:00Z`).getTime();
    const frac = Math.max(0, Math.min(1, (t - yearStart) / yearSpan));
    return padL + frac * plotW;
  };

  const yOf = (absCents: number) => padT + plotH * (1 - absCents / maxCents);
  const y1000 = yOf(100000);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  return (
    <div className="chart-card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <strong style={{ fontSize: 14.5 }}>
            All {finding.vendor} Bank Transfers Across {year} vs. Orla’s $1,000 Approval Threshold
          </strong>
          <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
            Interleaved throughout the year — every transfer to account ..{finding.account} sits below $1,000
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 12 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--crimson)', display: 'inline-block' }} />
            <span>
              <strong>..{finding.account}</strong> ({finding.person}, {suspectPoints.length} transfers)
            </span>
          </span>
          {legit && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#64748b', display: 'inline-block' }} />
              <span>
                <strong>..{legit.account}</strong> (Legitimate {finding.vendor}, {legitPoints.length})
              </span>
            </span>
          )}
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {/* Horizontal Gridlines */}
        {[0, 25000, 50000, 75000, 100000].map((v) => {
          const y = yOf(v);
          return (
            <g key={v}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#ebe4d8" strokeWidth={1} />
              <text x={padL - 10} y={y + 4} textAnchor="end" fontSize="11" fill="#78716c" fontFamily="IBM Plex Mono, monospace">
                ${v / 100}
              </text>
            </g>
          );
        })}

        {/* Shaded sub-$1000 self-approval zone */}
        <rect
          x={padL}
          y={y1000}
          width={plotW}
          height={yOf(60000) - y1000}
          fill="rgba(155, 28, 28, 0.05)"
        />

        {/* $1,000 dual-signature threshold line */}
        <line
          x1={padL}
          y1={y1000}
          x2={W - padR}
          y2={y1000}
          stroke="#9b1c1c"
          strokeWidth={1.6}
          strokeDasharray="6 4"
        />
        <text
          x={padL + 8}
          y={y1000 - 9}
          textAnchor="start"
          fontSize="11.5"
          fontWeight={600}
          fill="#9b1c1c"
        >
          $1,000 Orla Dual-Signature Threshold (above this line requires Orla’s signature)
        </text>

        {/* Month axis labels */}
        {months.map((m, idx) => {
          const x = padL + ((idx + 0.5) / 12) * plotW;
          return (
            <text key={m} x={x} y={H - 10} textAnchor="middle" fontSize="11" fill="#78716c">
              {m}
            </text>
          );
        })}

        {/* Legitimate points */}
        {legitPoints.map(({ b, e }) => {
          const cx = xOf(b.date);
          const cy = yOf(Math.abs(b.amount_cents));
          return (
            <g key={b.id} style={{ cursor: 'pointer' }} onClick={() => onSelectPair(b.id, e?.id)}>
              <circle cx={cx} cy={cy} r={5.5} fill="#64748b" fillOpacity={0.78} stroke="#ffffff" strokeWidth={1.5} />
              <title>{`${b.id} ${b.date}: ${formatMoney(b.amount_cents)} (..${b.transfer_acct}, ${e?.entered_by ?? ''}, ${e?.reference ?? ''})`}</title>
            </g>
          );
        })}

        {/* Suspect crimson points */}
        {suspectPoints.map(({ b, e }) => {
          const cx = xOf(b.date);
          const cy = yOf(Math.abs(b.amount_cents));
          const nearThreshold = Math.abs(b.amount_cents) >= 92000;
          const labelY = nearThreshold ? cy + 20 : cy - 12;
          return (
            <g key={b.id} style={{ cursor: 'pointer' }} onClick={() => onSelectPair(b.id, e?.id)}>
              <line x1={cx} y1={yOf(0)} x2={cx} y2={cy} stroke="rgba(155, 28, 28, 0.25)" strokeWidth={1.5} />
              <circle cx={cx} cy={cy} r={7.5} fill="#9b1c1c" stroke="#ffffff" strokeWidth={2} />
              <text
                x={cx}
                y={labelY}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight={600}
                fill="#7f1d1d"
                stroke="#ffffff"
                strokeWidth={3.5}
                paintOrder="stroke"
                fontFamily="IBM Plex Mono, monospace"
              >
                {formatMoney(Math.abs(b.amount_cents))}
              </text>
              <title>{`SUSPECT ${b.id} ${b.date}: ${formatMoney(b.amount_cents)} → ..${b.transfer_acct} (${e?.reference ?? ''}, entered by ${e?.entered_by ?? ''})`}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const OwnerBriefingView: React.FC<OwnerBriefingViewProps> = ({
  dataset,
  bankById,
  bookById,
  onInspect,
}) => {
  const findings = dataset.tell_the_owner_rich;

  if (findings.length === 0) {
    return (
      <div className="view-scroll">
        <div className="owner-container">
          <div
            style={{
              background: 'var(--paper-elevated)',
              border: '1px solid var(--teal-border)',
              borderRadius: 11,
              padding: '36px 32px',
              textAlign: 'center',
            }}
          >
            <CheckCircle2 size={40} color="var(--teal)" style={{ marginBottom: 10 }} />
            <h2 className="serif" style={{ margin: '0 0 8px', fontSize: 25 }}>
              Nothing beyond ordinary bookkeeping mistakes
            </h2>
            <p style={{ color: 'var(--ink-secondary)', maxWidth: 560, margin: '0 auto' }}>
              All transfer accounts, approval thresholds, check sequences, card settlements, and
              reimbursements in {dataset.year} were checked for irregularities. No signs of intentional
              misconduct were found.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="view-scroll" data-owner-view="true">
      <div className="owner-container">
        {findings.map((f, idx) => {
          const ev = f.evidence;
          const legit = ev.legitimate_vendor;
          const reimbBank = (ev.employee_reimbursement_bank_ids ?? [])
            .map((id) => bankById.get(id))
            .filter((x): x is BankLine => Boolean(x));

          return (
            <React.Fragment key={idx}>
              {/* Executive Headline Card */}
              <section className="owner-hero">
                <div className="owner-seal">
                  <ShieldAlert size={13} />
                  <span>Confidential · For the Owner · Priority #{idx + 1}</span>
                </div>
                <h1 className="serif" style={{ margin: '0 0 10px', fontSize: 28, lineHeight: 1.2, color: 'var(--ink)' }}>
                  {f.title}
                </h1>
                <p style={{ margin: '0 0 14px', fontSize: 14.5, lineHeight: 1.55, color: 'var(--ink)' }}>
                  {f.why}
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <span className="badge badge-crimson" style={{ fontSize: 12, padding: '4px 10px' }}>
                    Total Diverted: {formatMoney(f.impact_cents)}
                  </span>
                  <span className="badge badge-crimson" style={{ fontSize: 12, padding: '4px 10px' }}>
                    {f.bank.length} Transfers · Account ..{f.account}
                  </span>
                  {ev.all_under_1000 && (
                    <span className="badge badge-ochre" style={{ fontSize: 12, padding: '4px 10px' }}>
                      100% Below $1,000 Dual-Signature Limit
                    </span>
                  )}
                </div>
              </section>

              {/* Three Converging Pillars of Proof */}
              {ev.suspect_account && (
                <section className="pillars-grid">
                  <div className="pillar-card">
                    <div className="pillar-num">Evidence 01 · Bank Account Match</div>
                    <h3 className="serif" style={{ margin: '0 0 6px', fontSize: 18 }}>
                      Account ..{ev.suspect_account} belongs to {f.person}
                    </h3>
                    <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--ink-secondary)' }}>
                      {reimbBank.length} legitimate monthly expense reimbursements to {f.person} went to
                      account <strong className="mono">..{ev.suspect_account}</strong> — the exact same
                      account that received these {f.bank.length} “{f.vendor}” transfers.
                    </p>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        onInspect({
                          title: `${f.person} Personal Reimbursements (..${ev.suspect_account})`,
                          subtitle: `Proves account ..${ev.suspect_account} is ${f.person}’s personal bank account`,
                          bankIds: ev.employee_reimbursement_bank_ids ?? [],
                          bookIds: ev.employee_reimbursement_book_ids ?? [],
                        })
                      }
                    >
                      <span>View {reimbBank.length} Reimbursements</span>
                      <ArrowUpRight size={13} />
                    </button>
                  </div>

                  {legit && (
                    <div className="pillar-card">
                      <div className="pillar-num">Evidence 02 · Real Vendor Uses ..{legit.account}</div>
                      <h3 className="serif" style={{ margin: '0 0 6px', fontSize: 18 }}>
                        Different account, refs &amp; enterers
                      </h3>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 5 }}>
                        <div>
                          <strong>Real {f.vendor}:</strong> <span className="mono">..{legit.account}</span> ({legit.count} payments, avg {formatMoney(legit.avg_cents)}, refs <span className="mono">{legit.ref_format}</span>, entered by {legit.enterers.join(', ')})
                        </div>
                        <div style={{ color: 'var(--crimson-deep)' }}>
                          <strong>Suspect {f.vendor}:</strong> <span className="mono">..{ev.suspect_account}</span> ({ev.suspect_count} payments, avg {formatMoney(ev.suspect_avg_cents ?? 0)}, refs <span className="mono">{ev.suspect_refs?.slice(0, 3).join(', ')}…</span>, entered ONLY by <strong>{Object.keys(ev.suspect_enterers ?? {}).join(', ')}</strong>)
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pillar-card">
                    <div className="pillar-num">Evidence 03 · Approval Limit Avoidance</div>
                    <h3 className="serif" style={{ margin: '0 0 6px', fontSize: 18 }}>
                      Every payment stays under $1,000
                    </h3>
                    <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
                      Bindery policy requires Orla’s signature above <strong>$1,000</strong>. All{' '}
                      {f.bank.length} transfers to <span className="mono">..{ev.suspect_account}</span> fall
                      between <strong className="mono">{formatMoney(ev.suspect_min_cents ?? 0)}</strong> and{' '}
                      <strong className="mono">{formatMoney(ev.suspect_max_cents ?? 0)}</strong> — more than
                      3× the average legitimate {f.vendor} bill, yet never once crossing $1,000.
                    </p>
                  </div>
                </section>
              )}

              {/* Scatter Timeline Chart */}
              {ev.legitimate_vendor && (
                <DiversionScatterChart
                  finding={f}
                  bankById={bankById}
                  bookById={bookById}
                  onSelectPair={(bid, eid) =>
                    onInspect({
                      title: `${bid} ${eid ? `↔ ${eid}` : ''}`,
                      subtitle: `Click inspection from ${f.vendor} transfer timeline`,
                      bankIds: [bid],
                      bookIds: eid ? [eid] : [],
                    })
                  }
                />
              )}

              {/* Line-by-line Audit Table */}
              <section className="proof-card">
                <div className="proof-card-head" style={{ background: 'var(--crimson-soft)', borderBottomColor: 'var(--crimson-border)' }}>
                  <div>
                    <strong style={{ color: 'var(--crimson-deep)', fontSize: 14 }}>
                      Exact Suspect Transactions ({f.bank.length} Transfers Totaling {formatMoney(f.impact_cents)})
                    </strong>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                      Click any row to inspect the paired bank line, book entry, and {f.person}’s matching reimbursement proof
                    </div>
                  </div>
                </div>
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th style={{ width: 78 }}>Bank Line</th>
                      <th style={{ width: 88 }}>Bank Date</th>
                      <th>Bank Statement Text</th>
                      <th style={{ width: 78 }}>Book Entry</th>
                      <th style={{ width: 108 }}>Reference</th>
                      <th style={{ width: 92 }}>Entered By</th>
                      <th className="num" style={{ width: 112 }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {f.bank.map((bid, i) => {
                      const b = bankById.get(bid);
                      const eid = f.books[i];
                      const e = eid ? bookById.get(eid) : undefined;
                      if (!b) return null;
                      return (
                        <tr
                          key={bid}
                          data-owner-row={bid}
                          className="clickable"
                          onClick={() =>
                            onInspect({
                              title: `Suspect Transfer ${b.id} ↔ ${e?.id ?? ''}`,
                              subtitle: `Sent to account ..${b.transfer_acct} (${f.person}’s personal reimbursement account)`,
                              bankIds: [b.id, ...(ev.employee_reimbursement_bank_ids?.slice(0, 2) ?? [])],
                              bookIds: e ? [e.id] : [],
                              highlightNote: `Compare ${b.id} (${b.text}) directly with ${f.person}’s personal expense transfers to the identical account ..${b.transfer_acct} shown below it.`,
                            })
                          }
                        >
                          <td className="mono" style={{ fontWeight: 600, color: 'var(--crimson)' }}>{b.id}</td>
                          <td className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{formatShortDate(b.date)}</td>
                          <td style={{ fontWeight: 500 }}>{b.text}</td>
                          <td className="mono" style={{ fontWeight: 600, color: 'var(--book-ink)' }}>{e?.id ?? '—'}</td>
                          <td className="mono" style={{ fontWeight: 600, color: 'var(--crimson-deep)' }}>{e?.reference ?? '—'}</td>
                          <td>
                            <span className="badge badge-crimson">{e?.entered_by ?? '—'}</span>
                          </td>
                          <td className="num" style={{ fontWeight: 700, color: 'var(--crimson-deep)' }}>
                            {formatMoney(b.amount_cents)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            </React.Fragment>
          );
        })}

        {/* Separate operational follow-ups (ordinary bookkeeping mistakes worth recovering/checking) */}
        {(() => {
          const dupPays = dataset.only_in_bank_rich
            .filter((x) => x.category === 'duplicate_bank_payment')
            .map((x) => ({ item: x, b: bankById.get(x.id)! }))
            .filter((x) => Boolean(x.b));
          const recDebits = dataset.only_in_bank_rich
            .filter((x) => x.category === 'recurring_unrecorded_debit')
            .map((x) => ({ item: x, b: bankById.get(x.id)! }))
            .filter((x) => Boolean(x.b));

          if (dupPays.length === 0 && recDebits.length === 0) return null;
          const dupTotal = dupPays.reduce((s, x) => s + Math.abs(x.b.amount_cents), 0);
          const recTotal = recDebits.reduce((s, x) => s + Math.abs(x.b.amount_cents), 0);

          return (
            <section className="proof-card" style={{ marginTop: 4 }}>
              <div className="proof-card-head">
                <div>
                  <strong style={{ fontSize: 14 }}>Separate Operational Follow-Ups (Ordinary Mistakes — Not Misconduct)</strong>
                  <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                    Cash-recovery &amp; subscription checks found during reconciliation, kept distinct from the finding above
                  </div>
                </div>
                <span className="badge badge-ochre">Bookkeeping Action</span>
              </div>
              {dupPays.length > 0 && (
                <button
                  type="button"
                  className="proof-row"
                  onClick={() =>
                    onInspect({
                      title: 'Duplicate Vendor Payments (Recoverable)',
                      subtitle: `${dupPays.length} bills paid twice at the bank — request vendor refund or credit`,
                      bankIds: dupPays.map((x) => x.b.id),
                      bookIds: [],
                    })
                  }
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      Duplicate Vendor Payments to Recover ({dupPays.length} transfers)
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      {dupPays
                        .map((x) => `${x.b.mapped_who || x.b.entity} ${formatMoney(Math.abs(x.b.amount_cents))} (${x.b.id})`)
                        .join(' · ')}
                    </div>
                  </div>
                  <span className="proof-amt-link" style={{ color: 'var(--ochre)' }}>
                    {formatMoney(dupTotal)}
                  </span>
                </button>
              )}
              {recDebits.length > 0 && (
                <button
                  type="button"
                  className="proof-row"
                  style={{ borderBottom: 'none' }}
                  onClick={() =>
                    onInspect({
                      title: `Unrecorded Recurring Direct Debits (${recDebits[0].b.entity})`,
                      subtitle: `${recDebits.length} monthly debits never entered in the books — confirm whether authorized`,
                      bankIds: recDebits.map((x) => x.b.id),
                      bookIds: [],
                    })
                  }
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      Unrecorded Recurring Direct Debit: {recDebits[0].b.entity} ({recDebits.length} months)
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      {formatMoney(Math.abs(recDebits[0].b.amount_cents))}/month from{' '}
                      {formatShortDate(recDebits[0].b.date)} to{' '}
                      {formatShortDate(recDebits[recDebits.length - 1].b.date)} — verify subscription &amp; record or cancel
                    </div>
                  </div>
                  <span className="proof-amt-link" style={{ color: 'var(--ochre)' }}>
                    {formatMoney(recTotal)}
                  </span>
                </button>
              )}
            </section>
          );
        })()}
      </div>
    </div>
  );
};
