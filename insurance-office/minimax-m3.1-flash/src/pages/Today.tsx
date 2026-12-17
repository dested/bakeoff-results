import React, { useEffect, useMemo, useState } from 'react';
import { api, ClaimRow, Person, Report } from '../api';
import { Badge, Card, Empty, Icon, Loading, useToast } from '../ui';
import { ageText, fmtDate, lossName, money, moneyShort, productName, statusText } from '../format';
import { navigate } from '../App';

export default function Today({ user }: { user: Person }) {
  const toast = useToast();
  const [report, setReport] = useState<Report | null>(null);
  const [rows, setRows] = useState<ClaimRow[]>([]);
  const [waiting, setWaiting] = useState<any[]>([]);
  const [dash, setDash] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const scope = user.role === 'ADJUSTER' ? 'mine' : user.role === 'SUPERVISOR' ? 'team' : 'all';

  useEffect(() => {
    let alive = true;
    const load = async () => {
      setLoading(true);
      const [claims, waitingRes, dashRes, reportRes] = await Promise.all([
        api.get(`/api/claims?scope=${scope}&status=new,open,decided&pageSize=500&sort=reported&dir=desc`),
        user.role === 'INTAKE' ? Promise.resolve({ payments: [] }) : api.get('/api/payments?status=waiting'),
        user.role === 'SUPERVISOR' || user.role === 'AUDITOR' ? api.get('/api/reports/dashboard') : Promise.resolve(null),
        user.role === 'INTAKE' ? Promise.resolve(null) : api.get('/api/report'),
      ]);
      if (!alive) return;
      setRows(claims.rows);
      setWaiting(waitingRes.payments);
      setDash(dashRes);
      setReport(reportRes);
      setLoading(false);
    };
    load().catch((e) => { toast(e.message, 'err'); setLoading(false); });
    return () => { alive = false; };
  }, [user, scope]);

  const scored = useMemo(() => rows.map((r) => ({ row: r, score: score(r), why: why(r) })).sort((a, b) => b.score - a.score), [rows]);
  const top = scored.slice(0, 3);

  if (loading) return <div className="page"><Loading label="Getting the morning together" /></div>;

  return (
    <div className="page" data-testid="today-page">
      <div className="page-head">
        <h1>{greeting()}, {user.name.split(' ')[0]}</h1>
        <span className="sub">{todayLine(user)}</span>
      </div>

      {user.role === 'INTAKE' && <IntakeMorning rows={rows} />}
      {user.role === 'ADJUSTER' && <AdjusterMorning report={report} rows={rows} top={top} ranked={scored} />}
      {user.role === 'SUPERVISOR' && <SupervisorMorning report={report} dash={dash} rows={rows} waiting={waiting} />}
      {user.role === 'AUDITOR' && <AuditorMorning report={report} dash={dash} rows={rows} waiting={waiting} />}
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

function todayLine(user: Person) {
  if (user.role === 'ADJUSTER') return 'Here is what cannot wait.';
  if (user.role === 'SUPERVISOR') return 'Your team, and what needs you.';
  if (user.role === 'INTAKE') return 'Claims to open and hand on.';
  return 'Everything, read only.';
}

function score(r: ClaimRow) {
  let s = 0;
  if (r.daysSince > 30) s += 1000 + r.daysSince * 2;
  if (r.waitingCount > 0) s += 800;
  if (!r.covered) s += 600;
  if (r.reserveCents > 250000) s += 200;
  if (r.status === 'new') s += 150;
  s += Math.min(200, r.ageDays);
  return s;
}

function why(r: ClaimRow): { text: string; tone: string } {
  if (r.daysSince > 30) return { text: `Nothing has happened for ${r.daysSince} days`, tone: 'red' };
  if (r.waitingCount > 0) return { text: 'A payment is waiting for a signature', tone: 'amber' };
  if (!r.covered) return { text: r.coverageNote || 'Not covered by the policy', tone: 'red' };
  if (r.status === 'new') return { text: 'Just reported, nobody has started', tone: 'blue' };
  if (r.reserveCents > 250000) return { text: `${money(r.reserveCents)} set aside on it`, tone: 'amber' };
  return { text: `${ageText(r.ageDays)} old`, tone: 'gray' };
}

function AdjusterMorning({ report, rows, top, ranked }: { report: Report | null; rows: ClaimRow[]; top: any[]; ranked: any[] }) {
  const mine = top.filter((t) => t.row.adjusterId);
  return (
    <>
      <div className="grid g4" style={{ marginBottom: 12 }}>
        <Card>
          <div className="stat">
            <div className="k">Open claims</div>
            <div className="v">{report?.openClaims ?? '—'}</div>
            <div className="d">{rows.length} not closed</div>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <div className="k">Set aside</div>
            <div className="v money">{moneyShort(report?.openReserveCents)}</div>
            <div className="d">still to be paid</div>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <div className="k">Paid out</div>
            <div className="v money">{moneyShort(report?.paidCents)}</div>
            <div className="d">on your claims, all time</div>
          </div>
        </Card>
        <Card>
          <div className="stat" style={{ cursor: 'pointer' }} onClick={() => navigate('/claims?flag=overdue&scope=mine')}>
            <div className="k">Overdue</div>
            <div className={`v ${report?.overdueClaims ? '' : ''}`} style={{ color: report?.overdueClaims ? 'var(--red)' : undefined }}>{report?.overdueClaims ?? '—'}</div>
            <div className="d">nothing for 30 days</div>
          </div>
        </Card>
      </div>

      <Card title="These three cannot wait" className="">
        {mine.length === 0 ? <Empty title="Nothing is waiting on you" /> : (
          <div className="grid g3">
            {mine.map((t) => (
              <button key={t.row.id} className="urgent" onClick={() => navigate(`/claims/${t.row.id}`)} data-testid={`urgent-${t.row.id}`}>
                <div className="top">
                  <span className="cid mono">{t.row.id}</span>
                  <Badge kind={t.row.status}>{statusText(t.row.status)}</Badge>
                </div>
                <div className="why" style={{ color: t.why.tone === 'red' ? 'var(--red)' : t.why.tone === 'amber' ? 'var(--amber)' : 'var(--ink-3)' }}>{t.why.text}</div>
                <div className="who truncate">{t.row.customerName} · {productName(t.row.product)} · {lossName(t.row.loss)}</div>
                <div className="tags">
                  <span className="pill">{t.row.ageDays} days old</span>
                  {t.row.reserveCents > 0 && <span className="pill">{money(t.row.reserveCents)} set aside</span>}
                  {t.row.paidCents > 0 && <span className="pill">{money(t.row.paidCents)} paid</span>}
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      <Card title="Your claims, worst first" flush
        actions={<button className="btn sm" onClick={() => navigate('/claims?scope=mine')}>See all</button>}>
        {rows.length === 0 ? <Empty title="No open claims" /> : (
          <table className="grid-table">
            <thead><tr>
              <th>Claim</th><th>Customer</th><th>Why</th><th>Status</th><th>Reported</th>
              <th className="right">Age</th><th className="right">Set aside</th><th className="right">Paid</th><th />
            </tr></thead>
            <tbody>
              {ranked.slice(0, 40).map(({ row, why: w }: any) => (
                <tr key={row.id} onClick={() => navigate(`/claims/${row.id}`)}>
                  <td className="mono strong">{row.id}</td>
                  <td className="truncate" style={{ maxWidth: 170 }}>{row.customerName}</td>
                  <td style={{ color: w.tone === 'red' ? 'var(--red)' : w.tone === 'amber' ? 'var(--amber)' : 'var(--ink-3)' }}>{w.text}</td>
                  <td><Badge kind={row.status}>{statusText(row.status)}</Badge></td>
                  <td className="muted">{fmtDate(row.reported)}</td>
                  <td className="right muted">{row.ageDays}d</td>
                  <td className="right money">{moneyShort(row.reserveCents)}</td>
                  <td className="right money">{moneyShort(row.paidCents)}</td>
                  <td className="right">{row.waitingCount > 0 && <Badge kind="amber">waiting</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}

function SupervisorMorning({ report, dash, rows, waiting }: { report: Report | null; dash: any; rows: ClaimRow[]; waiting: any[] }) {
  const unassigned = rows.filter((r) => !r.adjusterId);
  const left = rows.filter((r) => r.adjusterId && r.flagCount > 0);
  return (
    <>
      <div className="grid g4" style={{ marginBottom: 12 }}>
        <Card><div className="stat"><div className="k">Open on the team</div><div className="v">{report?.openClaims ?? '—'}</div><div className="d">in {dash?.byAdjuster?.length || 0} hands</div></div></Card>
        <Card><div className="stat"><div className="k">Set aside</div><div className="v money">{moneyShort(report?.openReserveCents)}</div><div className="d">across the team</div></div></Card>
        <Card><div className="stat"><div className="k">Waiting for you</div><div className="v" style={{ color: waiting.length ? 'var(--amber)' : undefined }}>{waiting.length}</div><div className="d">{moneyShort(waiting.reduce((s, w) => s + w.amountCents, 0))} to sign</div></div></Card>
        <Card><div className="stat"><div className="k">Overdue</div><div className="v" style={{ color: report?.overdueClaims ? 'var(--red)' : undefined }}>{report?.overdueClaims ?? '—'}</div><div className="d">nothing for 30 days</div></div></Card>
      </div>

      <div className="grid g2" style={{ alignItems: 'start' }}>
        <Card title="The team" flush>
          <table className="grid-table">
            <thead><tr><th>Adjuster</th><th className="right">Open</th><th className="right">Overdue</th><th className="right">Set aside</th><th className="right">Paid out</th></tr></thead>
            <tbody>
              {(dash?.byAdjuster || []).map((a: any) => (
                <tr key={a.adjusterId} onClick={() => navigate(`/claims?scope=team&adjuster=${a.adjusterId}`)}>
                  <td className="strong">{a.adjusterId}</td>
                  <td className="right">{a.openClaims}</td>
                  <td className="right" style={{ color: a.overdueClaims ? 'var(--red)' : undefined }}>{a.overdueClaims}</td>
                  <td className="right money">{moneyShort(a.openReserveCents)}</td>
                  <td className="right money faint">—</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="Waiting for a signature" flush
          actions={<button className="btn sm" onClick={() => navigate('/payments?status=waiting')}>Open the queue</button>}>
          {waiting.length === 0 ? <Empty title="Nothing is waiting" /> : (
            <div>
              {waiting.slice(0, 6).map((w) => (
                <div key={w.id} className="listrow">
                  <span className="grow">
                    <span className="t">{money(w.amountCents)} to {w.payee}</span>
                    <span className="s">Claim <span className="mono">{w.claimId}</span> · entered by {w.enteredBy} on {fmtDate(w.date)}</span>
                  </span>
                  <button className="btn sm" onClick={() => navigate(`/claims/${w.claimId}`)}>Open</button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {unassigned.length > 0 && (
        <Card title="Claims nobody has taken" flush
          actions={<button className="btn sm" onClick={() => navigate('/claims?scope=unassigned')}>See all</button>}>
          {unassigned.slice(0, 8).map((r) => (
            <div key={r.id} className="listrow" onClick={() => navigate(`/claims/${r.id}`)} style={{ cursor: 'pointer' }}>
              <span className="mono strong" style={{ width: 70 }}>{r.id}</span>
              <span className="grow">
                <span className="t">{r.customerName}</span>
                <span className="s">{lossName(r.loss)} · {r.office} · reported {fmtDate(r.reported)}</span>
              </span>
              <button className="btn sm" onClick={(e) => { e.stopPropagation(); navigate(`/claims/${r.id}`); }}>Give it to somebody</button>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}

function IntakeMorning({ rows }: { rows: ClaimRow[] }) {
  const unassigned = rows.filter((r) => !r.adjusterId);
  const recent = rows.filter((r) => r.adjusterId).slice(0, 10);
  return (
    <>
      <div className="grid g3" style={{ marginBottom: 12 }}>
        <Card><div className="stat"><div className="k">Waiting to be picked up</div><div className="v">{unassigned.length}</div><div className="d">new claims with nobody on them</div></div></Card>
        <Card><div className="stat"><div className="k">Reported, being worked</div><div className="v">{rows.length - unassigned.length}</div><div className="d">already with an adjuster</div></div></Card>
        <Card><div className="stat"><div className="k">Oldest waiting</div><div className="v">{unassigned.length ? Math.max(...unassigned.map((u) => u.ageDays)) : 0}d</div><div className="d">since it was reported</div></div></Card>
      </div>

      <Card title="Claims waiting to be picked up" flush
        actions={<button className="btn sm" onClick={() => navigate('/claims?scope=unassigned')}>See all</button>}>
        {unassigned.length === 0 ? <Empty title="Everything has been handed on" /> : (
          <table className="grid-table">
            <thead><tr><th>Claim</th><th>Customer</th><th>Policy</th><th>Loss</th><th>Reported</th><th className="right">Age</th><th /></tr></thead>
            <tbody>
              {unassigned.map((r) => (
                <tr key={r.id} onClick={() => navigate(`/claims/${r.id}`)}>
                  <td className="mono strong">{r.id}</td>
                  <td className="truncate" style={{ maxWidth: 200 }}>{r.customerName}</td>
                  <td className="mono muted">{r.policyId}</td>
                  <td>{lossName(r.loss)}</td>
                  <td className="muted">{fmtDate(r.reported)}</td>
                  <td className="right muted">{r.ageDays}d</td>
                  <td className="right"><button className="btn sm" onClick={(e) => { e.stopPropagation(); navigate(`/claims/${r.id}`); }}>Hand on</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card title="Recently handed on" flush>
        {recent.length === 0 ? <Empty title="Nothing yet" /> : recent.map((r) => (
          <div key={r.id} className="listrow" onClick={() => navigate(`/claims/${r.id}`)} style={{ cursor: 'pointer' }}>
            <span className="mono strong" style={{ width: 70 }}>{r.id}</span>
            <span className="grow">
              <span className="t">{r.customerName}</span>
              <span className="s">{lossName(r.loss)} · with {r.adjusterId} since {fmtDate(r.reported)}</span>
            </span>
            <Badge kind={r.status}>{statusText(r.status)}</Badge>
          </div>
        ))}
      </Card>
    </>
  );
}

function AuditorMorning({ report, dash, rows, waiting }: { report: Report | null; dash: any; rows: ClaimRow[]; waiting: any[] }) {
  return (
    <>
      <div className="grid g4" style={{ marginBottom: 12 }}>
        <Card><div className="stat"><div className="k">Open claims</div><div className="v">{report?.openClaims ?? '—'}</div><div className="d">of {rows.length + (report?.openClaims ? 0 : 0)} not closed</div></div></Card>
        <Card><div className="stat"><div className="k">Set aside</div><div className="v money">{moneyShort(report?.openReserveCents)}</div><div className="d">money still held back</div></div></Card>
        <Card><div className="stat"><div className="k">Paid out</div><div className="v money">{moneyShort(report?.paidCents)}</div><div className="d">everything, less money recovered</div></div></Card>
        <Card><div className="stat"><div className="k">Overdue</div><div className="v" style={{ color: report?.overdueClaims ? 'var(--red)' : undefined }}>{report?.overdueClaims ?? '—'}</div><div className="d">nothing for 30 days</div></div></Card>
      </div>
      <div className="grid g2">
        <Card title="Open claims by age" flush>
          <table className="grid-table">
            <thead><tr><th>Age</th><th className="right">Claims</th><th className="right">Set aside</th></tr></thead>
            <tbody>
              {(dash?.byAge || []).map((b: any) => (
                <tr key={b.bucket} onClick={() => navigate(`/claims?status=new,open,decided`)}>
                  <td>{b.bucket}</td><td className="right">{b.claims}</td><td className="right money">{moneyShort(b.reserveCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title="By product" flush>
          <table className="grid-table">
            <thead><tr><th>Product</th><th className="right">Claims</th><th className="right">Paid</th><th className="right">Premium</th></tr></thead>
            <tbody>
              {(dash?.byProduct || []).map((b: any) => (
                <tr key={b.product}>
                  <td>{productName(b.product)}</td><td className="right">{b.claims}</td>
                  <td className="right money">{moneyShort(b.paidCents)}</td><td className="right money faint">{moneyShort(b.premiumCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
      <Card title="Payments waiting for a signature">
        {waiting.length === 0 ? <Empty title="Nothing is waiting" /> : (
          <table className="grid-table">
            <thead><tr><th>Payment</th><th>Claim</th><th>Who gets it</th><th className="right">Amount</th><th>Entered by</th><th>Since</th></tr></thead>
            <tbody>
              {waiting.map((w) => (
                <tr key={w.id} onClick={() => navigate(`/claims/${w.claimId}`)}>
                  <td className="mono">{w.id}</td><td className="mono">{w.claimId}</td><td>{w.payee}</td>
                  <td className="right money strong">{money(w.amountCents)}</td><td>{w.enteredBy}</td><td className="muted">{fmtDate(w.date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
