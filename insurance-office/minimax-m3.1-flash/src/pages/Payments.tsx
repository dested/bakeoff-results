import React, { useEffect, useMemo, useState } from 'react';
import { api, Person } from '../api';
import { Badge, Card, Empty, Icon, Loading, useToast } from '../ui';
import { fmtDate, money } from '../format';
import { navigate } from '../App';

export default function Payments({ user }: { user: Person }) {
  const toast = useToast();
  const [payments, setPayments] = useState<any[]>([]);
  const [status, setStatus] = useState('waiting');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const d = await api.get(`/api/payments${status ? `?status=${status}` : ''}`);
      setPayments(d.payments);
    } catch (e: any) { toast(e.message, 'err'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [status]);

  const approve = async (p: any) => {
    setBusy(p.id);
    try {
      await api.post(`/api/payments/${p.id}/approve`, {});
      toast(`${money(p.amountCents)} to ${p.payee} is signed and paid.`, 'ok');
      load();
    } catch (e: any) { toast(e.message, 'err'); }
    finally { setBusy(''); }
  };

  const canApprove = (p: any) => user.role !== 'INTAKE' && user.role !== 'AUDITOR' && p.enteredBy !== user.id;

  const total = useMemo(() => payments.reduce((s, p) => s + p.amountCents, 0), [payments]);

  return (
    <div className="page" data-testid="payments-page">
      <div className="page-head">
        <h1>Payments</h1>
        <span className="sub">{payments.length} {status ? `· ${money(total)}` : ''}</span>
        <div className="spacer" />
        <div className="seg">
          {[['waiting', 'Waiting for a signature'], ['paid', 'Paid'], ['void', 'Stopped'], ['', 'All']].map(([k, l]) => (
            <button key={k} className={status === k ? 'on' : ''} onClick={() => setStatus(k)} data-testid={`pay-tab-${k || 'all'}`}>{l}</button>
          ))}
        </div>
      </div>

      {user.role === 'INTAKE' ? (
        <Empty title="Payments are not part of the intake view">Intake sees claims, customers and policies, and never the money.</Empty>
      ) : loading ? <Loading /> : payments.length === 0 ? (
        <Card><Empty title="Nothing here">{status === 'waiting' ? 'No payment is waiting for a signature.' : 'No payments with that status.'}</Empty></Card>
      ) : (
        <Card flush>
          <table className="grid-table">
            <thead><tr>
              <th>Payment</th><th>Claim</th><th>Who gets it</th><th className="right">Amount</th>
              <th>Status</th><th>Entered by</th><th>Signed by</th><th>Date</th><th />
            </tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} onClick={() => navigate(`/claims/${p.claimId}`)}>
                  <td className="mono">{p.id}</td>
                  <td className="mono strong">{p.claimId}</td>
                  <td className="truncate" style={{ maxWidth: 220 }}>{p.payee}</td>
                  <td className={`right money strong${p.amountCents < 0 ? ' neg' : ''}`}>{money(p.amountCents)}</td>
                  <td>{p.status === 'paid' ? <Badge kind="green">Paid</Badge> : p.status === 'waiting' ? <Badge kind="amber">Waiting</Badge> : <Badge kind="gray">Stopped</Badge>}</td>
                  <td className="muted">{p.enteredBy}</td>
                  <td className="muted">{p.signedBy || (p.status === 'waiting' ? <span className="faint">nobody yet</span> : '—')}</td>
                  <td className="muted">{fmtDate(p.date)}</td>
                  <td className="right" onClick={(e) => e.stopPropagation()}>
                    {p.status === 'waiting' && canApprove(p) && (
                      <button className="btn sm primary" disabled={busy === p.id} onClick={() => approve(p)} data-testid={`approve-${p.id}`}>
                        {busy === p.id ? '…' : 'Sign it'}
                      </button>
                    )}
                    {p.status === 'waiting' && !canApprove(p) && (
                      <span className="tiny faint">{p.enteredBy === user.id ? 'you entered this' : 'not yours to sign'}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
