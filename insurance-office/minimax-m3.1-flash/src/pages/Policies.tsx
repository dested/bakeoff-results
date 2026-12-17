import React, { useEffect, useState } from 'react';
import { api, Person, query } from '../api';
import { Badge, Card, Empty, Icon, Loading } from '../ui';
import { fmtDate, lossName, money, productName } from '../format';
import { Route } from '../App';

export default function Policies({ user, route }: { user: Person; route: Route }) {
  const [q, setQ] = useState(route.query.get('q') || '');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      api.get(`/api/policies${query({ q })}`).then((d) => { setRows(d.policies); setLoading(false); }).catch(() => setLoading(false));
    }, 130);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div className="page" data-testid="policies-page">
      <div className="page-head">
        <h1>Policies</h1>
        <span className="sub">{rows.length} shown</span>
        <div className="spacer" />
        <div className="searchbox" style={{ maxWidth: 320 }}>
          <span className="icon"><Icon name="search" size={13} /></span>
          <input className="input" placeholder="Policy number, customer, insured…" value={q} onChange={(e) => setQ(e.target.value)} data-testid="policy-search" />
        </div>
      </div>

      <Card flush>
        {loading ? <Loading /> : rows.length === 0 ? <Empty title="No policy by that" /> : (
          <table className="grid-table">
            <thead><tr>
              <th>Policy</th><th>Customer</th><th>Product</th><th>Covered</th><th>Covers</th>
              <th className="right">Limit</th><th className="right">Deductible</th><th className="right">Premium</th>
              <th>Runs</th><th className="right">Claims</th>
            </tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} style={{ cursor: 'default' }}>
                  <td className="mono strong">{p.id}</td>
                  <td className="truncate" style={{ maxWidth: 190 }}>{p.customerName}</td>
                  <td>{productName(p.product)}</td>
                  <td className="truncate" style={{ maxWidth: 190 }}>{p.insured}</td>
                  <td>
                    <span className="coverchips">
                      {p.covers.map((c: string) => <span key={c} className="coverchip" title={lossName(c)}>{c}</span>)}
                    </span>
                  </td>
                  <td className="right money">{money(p.limitCents)}</td>
                  <td className="right money muted">{money(p.deductibleCents)}</td>
                  <td className="right money muted">{money(p.premiumCents)}</td>
                  <td className="muted">{fmtDate(p.start)} — {p.end ? fmtDate(p.end) : 'running'}{p.endedBecause ? ` (${p.endedBecause})` : ''}</td>
                  <td className="right">{p.claimCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
