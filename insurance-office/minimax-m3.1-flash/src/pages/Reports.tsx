import React, { useEffect, useState } from 'react';
import { api, Person } from '../api';
import { Card, Empty, Icon, Loading } from '../ui';
import { money, moneyShort, productName } from '../format';
import { navigate } from '../App';

export default function Reports({ user }: { user: Person }) {
  const [d, setD] = useState<any>(null);
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/api/reports/dashboard'), api.get('/api/report')])
      .then(([dash, rep]) => { setD(dash); setReport(rep); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="page"><Loading label="Counting" /></div>;

  const maxAge = Math.max(1, ...(d?.byAge || []).map((b: any) => b.claims));
  const maxProduct = Math.max(1, ...(d?.byProduct || []).map((b: any) => b.openClaims));

  return (
    <div className="page" data-testid="reports-page">
      <div className="page-head">
        <h1>Reports</h1>
        <span className="sub">{user.role === 'SUPERVISOR' ? 'your team' : 'the whole book'} · every number opens the rows behind it</span>
      </div>

      <div className="grid g4" style={{ marginBottom: 12 }}>
        <Card>
          <div className="stat click" onClick={() => navigate('/claims?status=new,open,decided')}>
            <div className="k">Open claims</div>
            <div className="v">{report?.openClaims}</div>
            <div className="d">not closed</div>
          </div>
        </Card>
        <Card>
          <div className="stat click" onClick={() => navigate('/claims?status=new,open,decided')}>
            <div className="k">Set aside</div>
            <div className="v money">{moneyShort(report?.openReserveCents)}</div>
            <div className="d">money held back</div>
          </div>
        </Card>
        <Card>
          <div className="stat click" onClick={() => navigate('/claims')}>
            <div className="k">Paid out</div>
            <div className="v money">{moneyShort(report?.paidCents)}</div>
            <div className="d">everything, less money recovered</div>
          </div>
        </Card>
        <Card>
          <div className="stat click" onClick={() => navigate('/claims?flag=overdue')}>
            <div className="k">Overdue</div>
            <div className="v" style={{ color: report?.overdueClaims ? 'var(--red)' : undefined }}>{report?.overdueClaims}</div>
            <div className="d">nothing for 30 days</div>
          </div>
        </Card>
      </div>

      <div className="grid g2" style={{ alignItems: 'start' }}>
        <Card title="Open claims by age" flush>
          <div style={{ padding: 14 }} className="bars">
            {(d?.byAge || []).map((b: any) => (
              <div key={b.bucket} className="barrow" style={{ cursor: 'pointer' }}
                onClick={() => navigate('/claims?status=new,open,decided')}>
                <span>{b.bucket}</span>
                <span className="track"><span className={`f${b.bucket === 'over 90 days' ? ' red' : b.bucket === '31-90 days' ? ' amber' : ''}`} style={{ width: `${(b.claims / maxAge) * 100}%`, display: 'block' }} /></span>
                <span className="right">{b.claims} <span className="faint tiny">{moneyShort(b.reserveCents)}</span></span>
              </div>
            ))}
          </div>
          <div className="tiny faint" style={{ padding: '0 14px 12px' }}>Age is counted from the day the claim was reported. The second figure is the money set aside.</div>
        </Card>

        <Card title="Losses against premium, by product" flush>
          <table className="grid-table">
            <thead><tr>
              <th>Product</th><th className="right">Claims</th><th className="right">Open</th>
              <th className="right">Set aside</th><th className="right">Paid</th><th className="right">Premium</th><th className="right">Loss ratio</th>
            </tr></thead>
            <tbody>
              {(d?.byProduct || []).map((b: any) => {
                const ratio = b.premiumCents ? b.paidCents / b.premiumCents : 0;
                return (
                  <tr key={b.product} style={{ cursor: 'default' }}>
                    <td className="strong">{productName(b.product)}</td>
                    <td className="right"><button className="linkbtn" onClick={() => navigate(`/claims?product=${b.product}`)}>{b.claims}</button></td>
                    <td className="right"><button className="linkbtn" onClick={() => navigate(`/claims?product=${b.product}&status=new,open,decided`)}>{b.openClaims}</button></td>
                    <td className="right money">{moneyShort(b.openReserveCents)}</td>
                    <td className="right money strong">{moneyShort(b.paidCents)}</td>
                    <td className="right money faint">{moneyShort(b.premiumCents)}</td>
                    <td className="right" style={{ color: ratio > 1 ? 'var(--red)' : ratio > 0.6 ? 'var(--amber)' : undefined }}>
                      {b.premiumCents ? `${Math.round(ratio * 100)}%` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="tiny faint" style={{ padding: '9px 12px', borderTop: '1px solid var(--line-2)' }}>
            Paid is everything that went out on those claims, less what came back. Premium is the annual premium on the policies behind them.
          </div>
        </Card>
      </div>

      <Card title="Who has what" flush>
        <table className="grid-table">
          <thead><tr>
            <th>Adjuster</th><th className="right">Open claims</th><th className="right">Overdue</th><th className="right">Set aside</th>
            <th style={{ width: '40%' }}>Load</th>
          </tr></thead>
          <tbody>
            {(d?.byAdjuster || []).map((a: any) => (
              <tr key={a.adjusterId} onClick={() => navigate(`/claims?adjuster=${a.adjusterId}&scope=team`)}>
                <td className="strong">{a.adjusterId}</td>
                <td className="right">{a.openClaims}</td>
                <td className="right" style={{ color: a.overdueClaims ? 'var(--red)' : undefined }}>{a.overdueClaims}</td>
                <td className="right money">{moneyShort(a.openReserveCents)}</td>
                <td>
                  <span className="track" style={{ display: 'block', height: 8, background: 'var(--line-2)', borderRadius: 3, overflow: 'hidden' }}>
                    <span className="f" style={{ display: 'block', height: '100%', width: `${(a.openClaims / maxProduct) * 100}%`, background: 'var(--pine)' }} />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
