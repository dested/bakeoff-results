import React, { useEffect, useState } from 'react';
import { api, Person } from '../api';
import { initials, ROLES } from '../format';

const ORDER = ['SUPERVISOR', 'ADJUSTER', 'INTAKE', 'AUDITOR'];

const BLURB: Record<string, string> = {
  SUPERVISOR: 'Sees the whole team, approves what is over a limit, moves work around.',
  ADJUSTER: 'Works their own claims: facts, notes, coverage, money.',
  INTAKE: 'Opens claims from calls and emails and hands them on.',
  AUDITOR: 'Reads everything, changes nothing.',
};

export default function SignIn({ onPick }: { onPick: (id: string) => void }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [q, setQ] = useState('');

  useEffect(() => {
    api.get('/api/people').then((d) => setPeople(d.people)).catch(() => {});
  }, []);

  const groups = ORDER.map((role) => ({
    role,
    people: people.filter((p) => p.role === role && (!q || p.name.toLowerCase().includes(q.toLowerCase()) || p.id.includes(q.toLowerCase()))),
  })).filter((g) => g.people.length);

  return (
    <div className="signin">
      <div className="signin-card">
        <div className="signin-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="brand-mark" style={{ width: 30, height: 30 }}><svg width="16" height="16" viewBox="0 0 32 32" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 20l7-9 7 9" /><path d="M9 23h14" /></svg></span>
            <div>
              <h1>Harbor &amp; Pine</h1>
              <p>The claims back office. Pick who you are — there are no passwords.</p>
            </div>
            <div style={{ flex: 1 }} />
            <input className="input" style={{ width: 200 }} placeholder="Find somebody…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <div className="people-grid">
          {groups.map((g) => (
            <React.Fragment key={g.role}>
              <div className="role-head">
                {ROLES[g.role]} — {BLURB[g.role]}
              </div>
              {g.people.map((p) => (
                <button key={p.id} className="person" onClick={() => onPick(p.id)} data-testid={`signin-${p.id}`}>
                  <span className="avatar">{initials(p.name)}</span>
                  <span style={{ minWidth: 0 }}>
                    <span className="nm truncate" style={{ display: 'block' }}>{p.name}</span>
                    <span className="rl">{p.team || 'All offices'}{p.left ? ' · left ' + p.left : ''}</span>
                  </span>
                </button>
              ))}
            </React.Fragment>
          ))}
          {!people.length && <div className="empty" style={{ gridColumn: '1/-1' }}>Loading the list of people…</div>}
        </div>
      </div>
    </div>
  );
}
