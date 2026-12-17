import { render } from 'preact';
import { useEffect } from 'preact/hooks';
import '@fontsource-variable/libre-franklin/wght.css';
import './styles.css';
import { query, path } from './lib/router.ts';
import { applyTheme, me, ready, start, toasts, trouble } from './lib/store.ts';
import { Shell } from './ui/Shell.tsx';
import { SignIn } from './pages/SignIn.tsx';
import { Day } from './pages/Day.tsx';
import { ClaimsPage, CustomersPage, PaymentsPage, PoliciesPage } from './pages/Lists.tsx';
import { ClaimPage } from './pages/Claim.tsx';
import { NewClaimPage } from './pages/NewClaim.tsx';
import { CustomerPage } from './pages/Customer.tsx';
import { PaymentPage } from './pages/Payment.tsx';
import { NumbersPage } from './pages/Numbers.tsx';
import { HistoryPage, OldDataPage } from './pages/Records.tsx';

function Page() {
  const [, a, b] = path.value.split('/'), role = me.value!.role;
  const boss = role === 'supervisor' || role === 'auditor';
  if (!a) return <Day />;
  if (a === 'claims') return b ? <ClaimPage id={decodeURIComponent(b)} /> : <ClaimsPage />;
  if (a === 'customers') return b ? <CustomerPage id={decodeURIComponent(b)} /> : <CustomersPage />;
  if (a === 'policies') return <PoliciesPage />;
  if (a === 'new' && (role === 'intake' || role === 'supervisor')) return <NewClaimPage key={query.value.toString()} />;
  if (a === 'payments' && role !== 'intake') return b ? <PaymentPage id={decodeURIComponent(b)} /> : <PaymentsPage />;
  if (a === 'numbers' && boss) return <NumbersPage />;
  if (a === 'history' && boss) return <HistoryPage />;
  if (a === 'old-data' && boss) return <OldDataPage />;
  return <div class="page"><h1>{['payments', 'numbers', 'history', 'old-data', 'new'].includes(a) ? 'This page is not for your role.' : 'There is nothing at this address.'}</h1><p><a class="link" href="/">Back to my day</a></p></div>;
}
function App() {
  useEffect(() => { if (!me.value) document.title = 'Harbor & Pine'; }, [me.value]);
  if (!ready.value) return null;
  if (!me.value) return <><SignIn />{trouble.value && <p class="signin-trouble">{trouble.value}</p>}<div class="toasts">{toasts.value.map(t => <div class="toast toast-no">{t.text}</div>)}</div></>;
  return <Shell><Page key={path.value.split('/')[1]} /></Shell>;
}

applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
if (new URLSearchParams(location.search).get('film') === '1') void import('./film.ts').then(f => f.film(() => render(<App />, document.getElementById('app')!)));
else { void start(); render(<App />, document.getElementById('app')!); }
