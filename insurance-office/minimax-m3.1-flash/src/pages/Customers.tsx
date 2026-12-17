import React, { useEffect, useState } from 'react';
import { api, Person, query } from '../api';
import { Badge, Card, Empty, Icon, Loading } from '../ui';
import { fmtDate, money, productName } from '../format';
import { navigate, Route } from '../App';

export default function Customers({ user, route }: { user: Person; route: Route }) {
  const [q, setQ] = useState(route.query.get('q') || '');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<any>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      api.get(`/api/customers${query({ q })}`).then((d) => { setRows(d.customers); setLoading(false); }).catch(() => setLoading(false));
    }, 130);
    return () => clearTimeout(t);
  }, [q]);

  const show = async (id: string) => {
    const d = await api.get(`/api/customers/${id}`);
    setOpen(d);
  };

  return (
    <div className="page" data-testid="customers-page">
      <div className="page-head">
        <h1>Customers</h1>
        <span className="sub">{rows.length} shown</span>
        <div className="spacer" />
        <div className="searchbox" style={{ maxWidth: 320 }}>
          <span className="icon"><Icon name="search" size={13} /></span>
          <input className="input" placeholder="Name, number, phone…" value={q} onChange={(e) => setQ(e.target.value)} data-testid="customer-search" />
        </div>
      </div>

      <Card flush>
        {loading ? <Loading /> : rows.length === 0 ? <Empty title="Nobody by that name" /> : (
          <table className="grid-table">
            <thead><tr>
              <th>Number</th><th>Name</th><th>Town</th><th>Phone</th><th>Email</th>
              <th>Address</th><th className="right">Policies</th><th className="right">Claims</th><th>With us since</th>
            </tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} onClick={() => show(c.id)}>
                  <td className="mono muted">{c.id}</td>
                  <td className="strong">{c.name}</td>
                  <td>{c.town}</td>
                  <td className="muted">{c.phone}</td>
                  <td className="muted truncate" style={{ maxWidth: 190 }}>{c.email}</td>
                  <td className="truncate" style={{ maxWidth: 180 }}>{c.address}</td>
                  <td className="right">{c.policyCount}</td>
                  <td className="right">{c.claimCount}</td>
                  <td className="muted">{fmtDate(c.since)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(null); }}>
          <div className="modal wide">
            <header className="modal-head">
              <h3>{open.customer.name}</h3>
              <div style={{ flex: 1 }} />
              <button className="btn ghost sm" onClick={() => setOpen(null)}><Icon name="x" size={13} /></button>
            </header>
            <div className="modal-body">
              <div className="grid g2" style={{ gap: 16 }}>
                <div>
                  <div className="kv">
                    <dt>Number</dt><dd className="mono">{open.customer.id}</dd>
                    <dt>Phone</dt><dd>{open.customer.phone}</dd>
                    <dt>Email</dt><dd>{open.customer.email}</dd>
                    <dt>Address</dt><dd>{open.customer.address}<br />{open.customer.town}</dd>
                    <dt>Born</dt><dd>{open.customer.born}</dd>
                    <dt>With us</dt><dd>since {fmtDate(open.customer.since)}</dd>
                  </div>
                </div>
                <div>
                  <div className="k" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--ink-4)', fontWeight: 600 }}>Policies</div>
                  {open.policies.map((p: any) => (
                    <div key={p.id} className="listrow" style={{ padding: '6px 0' }}>
                      <span className="grow">
                        <span className="t mono">{p.id}</span>
                        <span className="s">{productName(p.product)} · {p.insured} · {fmtDate(p.start)} — {p.end ? fmtDate(p.end) : 'running'}</span>
                      </span>
                      <span className="tiny muted money">limit {money(p.limitCents)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <hr className="sep" />
              <div className="k" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--ink-4)', fontWeight: 600 }}>Claims</div>
              <table className="grid-table">
                <thead><tr><th>Claim</th><th>Status</th><th>Product</th><th>Loss</th><th>Reported</th><th>With</th></tr></thead>
                <tbody>
                  {open.claims.map((c: any) => (
                    <tr key={c.id} onClick={() => navigate(`/claims/${c.id}`)}>
                      <td className="mono strong">{c.id}</td>
                      <td><Badge kind={c.status}>{c.status}</Badge></td>
                      <td>{productName(c.product)}</td>
                      <td>{c.loss}</td>
                      <td className="muted">{fmtDate(c.reported)}</td>
                      <td className="muted">{c.adjusterId || 'nobody'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
