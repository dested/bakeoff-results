import React, { useEffect, useState } from 'react';
import { api, Person } from '../api';
import { Badge, Card, Loading } from '../ui';
import { fmtDate, initials, money, ROLES } from '../format';

export default function People({ user }: { user: Person }) {
  const [people, setPeople] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/people').then((d) => { setPeople(d.people); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const order = ['SUPERVISOR', 'ADJUSTER', 'INTAKE', 'AUDITOR'];

  return (
    <div className="page" data-testid="people-page">
      <div className="page-head">
        <h1>People</h1>
        <span className="sub">{people.length} with a login</span>
      </div>
      {loading ? <Loading /> : order.map((role) => {
        const list = people.filter((p) => p.role === role);
        if (!list.length) return null;
        return (
          <Card key={role} title={`${ROLES[role]} — ${list.length}`} flush>
            <table className="grid-table">
              <thead><tr>
                <th>Name</th><th>Login</th><th>Team</th><th className="right">May pay up to</th><th>Started</th><th>Left</th><th>Status</th>
              </tr></thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id} style={{ cursor: 'default' }}>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <span className="avatar">{initials(p.name)}</span>
                        <span className="strong">{p.name}</span>
                      </span>
                    </td>
                    <td className="mono muted">{p.id}</td>
                    <td>{p.team || <span className="faint">all offices</span>}</td>
                    <td className="right money">{p.paysUpToCents ? money(p.paysUpToCents) : '—'}</td>
                    <td className="muted">{fmtDate(p.started)}</td>
                    <td className="muted">{p.left ? fmtDate(p.left) : '—'}</td>
                    <td>{p.left ? <Badge kind="gray">left</Badge> : <Badge kind="green">here</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        );
      })}
    </div>
  );
}
