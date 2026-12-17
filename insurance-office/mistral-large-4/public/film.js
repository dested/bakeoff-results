'use strict';
window.Film = (function () {
  let ctx = null;
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  const Sfx = {
    ac: null, master: null,
    ensure() {
      if (!this.ac) {
        try {
          this.ac = new (window.AudioContext || window.webkitAudioContext)();
          this.master = this.ac.createGain();
          this.master.gain.value = 0.9;
          this.master.connect(this.ac.destination);
          this.pad();
        } catch (e) { return; }
      }
      if (this.ac.state === 'suspended') this.ac.resume().catch(() => {});
    },
    pad() {
      const ac = this.ac;
      const g = ac.createGain(); g.gain.value = 0.028; g.connect(this.master);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(g);
      [110, 164.81, 220.5].forEach((f, i) => {
        const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.detune.value = (i - 1) * 4;
        const og = ac.createGain(); og.gain.value = i === 2 ? 0.25 : 0.5;
        o.connect(og); og.connect(lp); o.start();
      });
    },
    env(node, t0, a, peak, d) {
      node.gain.setValueAtTime(0.0001, t0);
      node.gain.linearRampToValueAtTime(peak, t0 + a);
      node.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
    },
    tick() {
      if (!this.ac || this.ac.state !== 'running') return;
      const t0 = this.ac.currentTime;
      const o = this.ac.createOscillator(); o.type = 'triangle'; o.frequency.value = 1900;
      const g = this.ac.createGain(); this.env(g, t0, 0.002, 0.05, 0.03);
      o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + 0.05);
    },
    type() {
      if (!this.ac || this.ac.state !== 'running') return;
      const t0 = this.ac.currentTime;
      const o = this.ac.createOscillator(); o.type = 'square'; o.frequency.value = 620 + Math.random() * 240;
      const g = this.ac.createGain(); this.env(g, t0, 0.001, 0.018, 0.018);
      o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + 0.03);
    },
    chime() {
      if (!this.ac || this.ac.state !== 'running') return;
      const t0 = this.ac.currentTime;
      [659.25, 830.61, 987.77].forEach((f, i) => {
        const o = this.ac.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const g = this.ac.createGain(); this.env(g, t0 + i * 0.07, 0.01, 0.06, 0.5);
        o.connect(g); g.connect(this.master); o.start(t0 + i * 0.07); o.stop(t0 + i * 0.07 + 0.6);
      });
    },
    low() {
      if (!this.ac || this.ac.state !== 'running') return;
      const t0 = this.ac.currentTime;
      const o = this.ac.createOscillator(); o.type = 'sine'; o.frequency.value = 196;
      const g = this.ac.createGain(); this.env(g, t0, 0.01, 0.07, 0.45);
      o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + 0.6);
    },
  };

  function pulse(selOrEl, ms) {
    const el = typeof selOrEl === 'string' ? document.querySelector(selOrEl) : selOrEl;
    if (!el) return null;
    el.classList.add('film-ring');
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setTimeout(() => el.classList.remove('film-ring'), ms || 1600);
    return el;
  }
  function click(el) { if (el) { Sfx.tick(); el.click(); } }
  async function waitFor(fn, timeout, label) {
    const t0 = Date.now();
    while (Date.now() - t0 < (timeout || 8000)) {
      let v;
      try { v = fn(); } catch (e) { v = null; }
      if (v) return v;
      await sleep(120);
    }
    console.warn('film waitFor timeout:', label);
    return null;
  }
  async function typeInto(el, text, cps) {
    if (!el) return;
    el.focus();
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    for (const ch of text) {
      el.value += ch;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      Sfx.type();
      await sleep(1000 / (cps || 34));
    }
  }
  function setVal(el, v) {
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function openClaimFromList(claimId) {
    ctx.go('#/claims?mine=1&sort=urgency');
    await waitFor(() => document.querySelector(`tr[data-claim="${claimId}"] .row-sel`) || document.querySelector(`tr[data-claim="${claimId}"]`), 9000, 'list row ' + claimId);
    await sleep(500);
    const tr = document.querySelector(`tr[data-claim="${claimId}"]`);
    pulse(tr, 1200);
    await sleep(650);
    click(tr);
    await waitFor(() => document.querySelector('.cid') && document.querySelector('.cid').textContent.includes(claimId), 9000, 'claim page ' + claimId);
    await sleep(700);
  }

  async function addNote(text) {
    const ta = await waitFor(() => document.querySelector('#note-text'), 6000, 'note textarea');
    pulse(ta, 900);
    await sleep(400);
    await typeInto(ta, text, 40);
    await sleep(350);
    const btn = document.querySelector('#note-add');
    pulse(btn, 900);
    click(btn);
    await waitFor(() => document.querySelector('#notes-list') && document.querySelector('#notes-list').textContent.includes(text.slice(0, 24)), 8000, 'note saved');
    await sleep(500);
  }

  async function setReserve(cents) {
    const inp = await waitFor(() => document.querySelector('#c-reserve'), 6000, 'reserve input');
    pulse(inp, 900);
    await sleep(350);
    setVal(inp, String(cents));
    await sleep(300);
    const btn = document.querySelector('#c-reserve-save');
    pulse(btn, 900);
    click(btn);
    await waitFor(() => ctx.S.claim && ctx.S.claim.claim.version >= 2, 8000, 'reserve saved');
    await sleep(500);
  }

  async function setStatus(status) {
    const sel = await waitFor(() => document.querySelector('#c-status'), 6000, 'status select');
    pulse(sel, 1000);
    await sleep(400);
    setVal(sel, status);
    await sleep(900);
  }

  async function makePayment(amountCents, payee, expect) {
    const amt = await waitFor(() => document.querySelector('#pay-amount'), 6000, 'pay amount');
    pulse(amt, 900);
    await sleep(350);
    if (amountCents === 'suggest') {
      const sug = document.querySelector('#pay-suggest');
      click(sug);
      await sleep(400);
    } else {
      await typeInto(amt, String(amountCents), 24);
    }
    const payeeEl = document.querySelector('#pay-payee');
    pulse(payeeEl, 900);
    await sleep(300);
    await typeInto(payeeEl, payee, 40);
    await sleep(300);
    const btn = document.querySelector('#pay-send');
    pulse(btn, 1100);
    click(btn);
    await waitFor(() => {
      const body = document.querySelector('#pay-body');
      return body && body.textContent.includes(expect);
    }, 9000, 'payment ' + expect);
    if (expect === 'paid') Sfx.chime(); else Sfx.low();
    await sleep(900);
  }

  async function approve(paymentId) {
    const sel = paymentId ? `[data-approve="${paymentId}"]` : '#pay-body [data-approve]';
    const btn = await waitFor(() => document.querySelector(sel), 9000, 'approve ' + (paymentId || 'waiting'));
    pulse(btn, 1200);
    await sleep(500);
    click(btn);
    await waitFor(() => {
      const b = document.querySelector('#pay-body');
      return b && !b.querySelector('[data-approve]') && b.textContent.includes('paid');
    }, 9000, 'approved');
    Sfx.chime();
    await sleep(900);
  }

  async function signInAs(login) {
    const out = document.querySelector('#signout');
    if (out) { click(out); await sleep(700); }
    const card = await waitFor(() => document.querySelector(`.person-card[data-login="${login}"]`), 8000, 'person card ' + login);
    pulse(card, 1400);
    await sleep(800);
    click(card);
    await waitFor(() => ctx.S.user && ctx.S.user.login === login, 9000, 'signed in ' + login);
    await sleep(900);
  }

  async function run() {
    for (;;) {
      try {
        await fetch('/film/api/film/reset', { method: 'POST' });
        await sleep(600);
        Sfx.ensure();
        setInterval(() => Sfx.ensure(), 800);

        await signInAs('gadeyemi');
        ctx.go('#/');
        await waitFor(() => document.querySelector('.urgent-card'), 9000, 'morning');
        await sleep(2600);

        await openClaimFromList('26-0177');
        await addNote('Spoke with the insured; water damage confirmed on site. Photos received by email.');
        await setReserve(275494);
        await setStatus('decided');
        await makePayment('suggest', "Cutter's Bend Restoration", 'paid');
        await setStatus('closed');
        await sleep(1400);

        await openClaimFromList('26-0174');
        await addNote('Storm damage to the roof; contractor quote attached. Over my limit, so it needs a second signature.');
        await makePayment(1888343, 'Two Ladders Roofing', 'waiting');
        await sleep(1200);

        await signInAs('cbellamy');
        ctx.go('#/');
        await waitFor(() => document.querySelector('.stat-cards'), 9000, 'supervisor morning');
        await sleep(2200);
        ctx.go('#/claim/26-0174');
        await waitFor(() => document.querySelector('.cid') && document.querySelector('.cid').textContent.includes('26-0174'), 9000, 'claim 26-0174 as supervisor');
        await sleep(900);
        await approve(null);
        await setStatus('closed');
        await sleep(1200);

        await signInAs('gadeyemi');
        await openClaimFromList('26-0064');
        await addNote('Frozen pipe in the crawl space; plumber invoice matches the estimate. Final payment.');
        await makePayment('suggest', 'Beaver Dam Plumbing', 'paid');
        await setStatus('closed');
        await sleep(1600);

        ctx.go('#/');
        await waitFor(() => document.querySelector('.stat-cards'), 9000, 'final morning');
        await sleep(3200);
      } catch (e) {
        console.warn('film step failed', e);
        await sleep(2000);
      }
    }
  }

  return {
    start(c) {
      ctx = c;
      setTimeout(run, 700);
    },
  };
})();
