const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function runFilm(HP) {
  const { S, $, api, post, patch, go, render, toast, banner, crumb, startSession, patchClaim, moveCursor, sound } = HP;
  const cursor = $('cursor');
  cursor.classList.remove('hidden');
  sound.startAmbient();
  const prog = document.createElement('div');
  prog.className = 'film-progress'; document.querySelector('.main').appendChild(prog);

  let n = 0;
  const TOTAL = 26;
  const step = async (fn, hold = 1500) => {
    n++; S.filmStep = n; prog.style.width = (n / TOTAL * 100) + '%';
    try { await fn(); } catch (e) { console.warn('film step', e); }
    await sleep(hold * 0.72);
  };
  const point = (sel, clickToo = false) => {
    const e = document.querySelector(sel); if (!e) return;
    const r = e.getBoundingClientRect();
    cursor.style.left = (r.left + Math.min(r.width / 2, 90)) + 'px';
    cursor.style.top = (r.top + r.height / 2) + 'px';
    if (clickToo) { e.classList.add('flash'); setTimeout(() => e.classList.remove('flash'), 650); e.click(); }
  };
  const type = async (sel, text, fast = 22) => {
    const e = document.querySelector(sel); if (!e) return;
    e.focus(); e.value = '';
    if (e.type === 'number') {
      e.value = text; await sleep(180);
    } else {
      for (const ch of text) { e.value += ch; await sleep(fast); }
    }
    e.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const pay = async (payee, amount, claim) => {
    await type('#pay-payee', payee, 24);
    await type('#pay-amount', String(amount), 55);
    point('[data-pay]', true);
    await sleep(900);
    const d = await api(`/api/claims/${claim}/detail`);
    const p = d.payments.filter(x => x.source === 'portal' && x.payee === payee).at(-1);
    return p ? { id: p.payment, status: p.status } : null;
  };
  const note = async (text) => {
    await type('#note-text', text, 14);
    point('[data-note]', true);
    await sleep(700);
  };

  await step(async () => {
    crumb('Morning', 'A guided morning at the claims desk');
    point('.urgent-grid .urgent:first-child');
    sound.chime();
  }, 2400);

  await step(async () => {
    point('[data-list="overdue=1"]', true);
    await sleep(300);
    await go('claims', { ...S.list, q: '', status: '', office: '', adjuster: '', product: '', covered: '', flag: '', drill: '', overdue: 1, waiting: 0, unassigned: 0, sort: 'lastActivity', dir: 'asc' });
    sound.tick();
  }, 2100);

  await step(async () => { point('#list-body tr[data-row="0"]'); moveCursor(1); moveCursor(1); moveCursor(-1); sound.tick(); }, 1500);

  await step(async () => { point('#list-body tr[data-row="0"]', true); await sleep(500); await go('detail', { id: '26-0186' }); }, 2200);

  await step(async () => { point('.dt-cols > .dt-stack:first-child .card'); await sleep(300); await note('Fred called back. Glass invoice is in, paying it today and closing the file. -DH'); }, 2200);

  await step(async () => {
    const r = await pay('Lakeview Glass', '120.00', '26-0186');
    sound.pay(); toast(r ? `${r.id} ${r.status} · deductible already off` : 'Payment did not go out', !r);
    await render();
  }, 2300);

  await step(async () => { await render(); point('[data-status="closed"]', true); await sleep(700); await patchClaim('26-0186', { status: 'closed' }); }, 1900);

  await step(async () => { point('[data-go="claims"]', true); await sleep(400); await go('claims', { ...S.list, overdue: 1, sort: 'lastActivity', dir: 'asc' }); }, 1600);

  await step(async () => { point('#list-body tr[data-row="0"]', true); await sleep(300); await go('detail', { id: '26-0071' }); sound.tick(); }, 2100);

  await step(async () => { await note('Roof estimate in from the contractor. Needs a cheque above my limit. -DH'); }, 1900);

  await step(async () => {
    const r = await pay('Northshore Roofing', '12500.00', '26-0071');
    sound.chime(); toast(r ? `${r.id} ${r.status} · over Dell's limit, so it waits for a signature` : 'Payment did not go out', !r);
    await render();
  }, 2600);

  await step(async () => {
    point('[data-status="closed"]', true);
    await sleep(400);
    try {
      const c = await api('/api/claims/26-0071');
      await patch('/api/claims/26-0071', { version: c.version, status: 'closed' });
    } catch (e) { sound.err(); toast(e.message, true); banner('The rule holds: ' + e.message); }
  }, 2400);

  await step(async () => { point('[data-go="queue"], .side-me', true); await sleep(300); await startSession('moakes'); sound.chime(); }, 2300);

  await step(async () => { point('[data-go="queue"]', true); await sleep(300); await go('queue'); }, 2200);

  await step(async () => {
    const d = await api('/api/morning');
    const q = d.queue.find(x => x.claim === '26-0071');
    point(`[data-approve="${q ? q.payment : ''}"]`, true);
    await sleep(900); await go('queue');
    sound.pay(); toast('Second signature given · payment went out');
  }, 2300);

  await step(async () => { point('[data-approve="P31256"]', true); await sleep(900); await go('queue'); sound.chime(); toast('Legacy HELD payment signed too'); }, 2100);

  await step(async () => { point('.side-me', true); await sleep(300); await startSession('dhutchins'); sound.tick(); }, 1900);

  await step(async () => { await go('detail', { id: '26-0071' }); point('[data-status="closed"]'); }, 1700);
  await step(async () => { await render(); point('[data-status="closed"]', true); await sleep(600); await patchClaim('26-0071', { status: 'closed' }); }, 1800);

  await step(async () => { await go('detail', { id: '26-0238' }); point('.dt-head'); sound.tick(); }, 1900);
  await step(async () => { await render(); point('[data-status="closed"]', true); await sleep(600); await patchClaim('26-0238', { status: 'closed' }); }, 1800);

  await step(async () => { point('[data-go="claims"]', true); await sleep(400); await go('claims', { ...S.list, overdue: 0, status: '', drill: '', sort: 'claim', dir: 'asc', q: '26-' }); sound.tick(); }, 2100);

  await step(async () => { point('.side-me', true); await sleep(300); await startSession('moakes'); }, 1700);
  await step(async () => { point('[data-go="numbers"]', true); await sleep(400); await go('numbers'); sound.chime(); }, 2600);
  await step(async () => { point('.bignums .big:first-child', true); await sleep(500); await go('claims', { ...S.list, drill: 'all', q: '', status: '', overdue: 0, sort: 'claim', dir: 'asc' }); }, 2100);

  await step(async () => { point('[data-go="morning"]', true); await sleep(400); await go('morning'); sound.chime(); toast('Three claims worked, from the list to done'); }, 2800);
  prog.style.width = '100%';
  cursor.classList.add('hidden');
}
