import React, { useEffect, useState } from 'react';
import { api, Person } from '../api';
import { Badge, Card, Empty, Loading } from '../ui';
import { navigate } from '../App';

const KIND_TEXT: Record<string, string> = {
  'duplicate-payment': 'The same payment twice',
  'orphan-payment': 'A payment with no claim',
  'not-covered': 'Loss outside the policy',
  'over-limit': 'Paid more than the policy allows',
  'over-approval-limit': 'Paid over the limit without a signature',
  'big-recovery-alone': 'Money coming back, handled on its own',
  'closed-with-reserve': 'Closed with money still set aside',
  'reserve-below-paid': 'Less set aside than already paid',
  'assigned-not-started': 'Assigned but never started',
  'unassigned': 'Nobody has it',
  'owner-left': 'The adjuster has left',
  'waiting-signature': 'Waiting for a signature',
  'void-payment': 'Payment stopped before it went out',
  'closed-with-waiting': 'Closed with a payment still waiting',
};

export default function DataQuality({ user }: { user: Person }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    api.get('/api/flags').then((d) => { setData(d); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="page"><Loading label="Checking the records" /></div>;
  if (!data) return <div className="page"><Empty title="Cannot read the data checks" /></div>;

  const kinds = Object.entries(data.summary).sort((a: any, b: any) => b[1] - a[1]);
  const flags = filter ? data.flags.filter((f: any) => f.kind === filter) : data.flags;

  return (
    <div className="page" data-testid="data-page">
      <div className="page-head">
        <h1>Data</h1>
        <span className="sub">What is wrong with the old records, and what was done about it. Nothing is hidden.</span>
      </div>

      <div className="grid g4" style={{ marginBottom: 12 }}>
        {kinds.slice(0, 8).map(([k, n]: any) => (
          <Card key={k}>
            <div className={`stat click${filter === k ? ' on' : ''}`} onClick={() => setFilter(filter === k ? '' : k)}
              style={filter === k ? { background: 'var(--pine-l)' } : undefined}>
              <div className="k">{KIND_TEXT[k] || k}</div>
              <div className="v">{n}</div>
            </div>
          </Card>
        ))}
      </div>

      <Card title={filter ? `${KIND_TEXT[filter] || filter} — ${flags.length}` : `Everything — ${flags.length}`}
        actions={filter ? <button className="btn sm" onClick={() => setFilter('')}>Show everything</button> : undefined} flush>
        {flags.length === 0 ? <Empty title="Nothing in that category" /> : (
          <table className="grid-table">
            <thead><tr><th>Claim</th><th>Payment</th><th>What is wrong</th><th>How bad</th></tr></thead>
            <tbody>
              {flags.slice(0, 400).map((f: any) => (
                <tr key={f.id} onClick={() => f.claimId && navigate(`/claims/${f.claimId}`)} style={{ cursor: f.claimId ? 'pointer' : 'default' }}>
                  <td className="mono">{f.claimId || <span className="faint">none</span>}</td>
                  <td className="mono">{f.paymentId || ''}</td>
                  <td className="wrap" style={{ whiteSpace: 'normal', maxWidth: 760 }}>{f.message}</td>
                  <td><Badge kind={f.severity === 'high' ? 'red' : f.severity === 'medium' ? 'amber' : 'gray'}>{f.severity}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {flags.length > 400 && <div className="tiny faint" style={{ padding: '8px 12px' }}>Showing the first 400 of {flags.length}.</div>}
      </Card>
    </div>
  );
}
