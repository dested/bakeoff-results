import React, { useEffect, useState } from 'react';
import { api, Person } from '../api';
import { Card, Empty, Icon, Loading } from '../ui';
import { fmtDate, fmtDateTime } from '../format';
import { navigate } from '../App';

export default function Audit({ user }: { user: Person }) {
  const [entries, setEntries] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      api.get(`/api/audit?q=${encodeURIComponent(q)}&limit=300`).then((d) => { setEntries(d.entries); setLoading(false); }).catch(() => setLoading(false));
    }, 140);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div className="page" data-testid="audit-page">
      <div className="page-head">
        <h1>Audit trail</h1>
        <span className="sub">Every change, who made it and when. It cannot be edited.</span>
        <div className="spacer" />
        <div className="searchbox" style={{ maxWidth: 300 }}>
          <span className="icon"><Icon name="search" size={13} /></span>
          <input className="input" placeholder="Claim, person, field…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <Card flush>
        {loading ? <Loading /> : entries.length === 0 ? <Empty title="Nothing recorded" /> : (
          <table className="grid-table">
            <thead><tr><th>When</th><th>Claim</th><th>Who</th><th>What changed</th></tr></thead>
            <tbody>
              {entries.map((e, i) => (
                <tr key={i} onClick={() => navigate(`/claims/${e.claimId}`)}>
                  <td className="muted nowrap">{fmtDateTime(e.atTime)}</td>
                  <td className="mono">{e.claimId}</td>
                  <td className="nowrap">{e.userId || <span className="faint">the old program</span>}</td>
                  <td className="wrap" style={{ whiteSpace: 'normal' }}>
                    <b>{e.field}</b>
                    {e.from ? <> <span className="faint">from</span> {e.from}</> : null}
                    {e.to ? <> <span className="faint">to</span> {e.to}</> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
