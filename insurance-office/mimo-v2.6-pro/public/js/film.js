/* ?film=1 — the morning plays itself. One December day at Harbor & Pine,
   sixty seconds, in the real portal, with sound. Identical every run. */
const Film = {
  started: false,
  timers: [],
  start() {
    if (this.started) return;
    this.started = true;
    if (!new URLSearchParams(location.search).get('film')) return;
    setTimeout(() => this.run(), 350);
  },

  async run() {
    const T0 = performance.now();
    const until = async (t) => {
      const ms = t * 1000 - (performance.now() - T0);
      if (ms > 0) await new Promise(r => setTimeout(r, ms));
    };
    const sleep = ms => new Promise(r => setTimeout(r, ms));

    /* ---------- sound: every note is made here, nothing is loaded ---------- */
    const Sound = {
      ctx: null, ready: false,
      start() {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          this.ctx = new AC();
          this.ready = true;
          const kick = () => {
            if (!this.ctx) return;
            this.ctx.resume().catch(() => {});
            if (this.ctx.state === 'running') {
              window.removeEventListener('pointerdown', kick);
              window.removeEventListener('keydown', kick);
              window.removeEventListener('touchstart', kick);
            }
          };
          window.addEventListener('pointerdown', kick);
          window.addEventListener('keydown', kick);
          window.addEventListener('touchstart', kick);
          this.ctx.resume().catch(() => {});
          const retry = setInterval(() => {
            if (!this.ctx) { clearInterval(retry); return; }
            this.ctx.resume().catch(() => {});
            if (this.ctx.state === 'running') clearInterval(retry);
          }, 500);
          setTimeout(() => clearInterval(retry), 20000);
        } catch (e) { /* silent film */ }
      },
      tone(freq, dur, o = {}) {
        if (!this.ready || this.ctx.state !== 'running') return;
        const t0 = this.ctx.currentTime + (o.delay || 0);
        const gain = o.gain != null ? o.gain : 0.07;
        const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
        osc.type = o.type || 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(gain, t0 + (o.attack || 0.006));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(t0); osc.stop(t0 + dur + 0.03);
      },
      noise(dur, o = {}) {
        if (!this.ready || this.ctx.state !== 'running') return;
        const t0 = this.ctx.currentTime + (o.delay || 0);
        const n = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
        const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
        const src = this.ctx.createBufferSource(); src.buffer = buf;
        const f = this.ctx.createBiquadFilter();
        f.type = o.type || 'bandpass';
        f.frequency.setValueAtTime(o.freq || 1800, t0);
        if (o.slideTo) f.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + dur);
        f.Q.value = o.q || 1.2;
        const g = this.ctx.createGain(); g.gain.value = o.gain != null ? o.gain : 0.08;
        src.connect(f).connect(g).connect(this.ctx.destination);
        src.start(t0);
      },
      click() { this.noise(0.045, { freq: 2400, gain: 0.09 }); this.tone(1500, 0.035, { gain: 0.05 }); },
      tick() { this.tone(2100, 0.028, { gain: 0.035, type: 'triangle' }); },
      key() { this.noise(0.018, { freq: 3200, type: 'highpass', gain: 0.05 }); },
      chime() {
        this.tone(523.25, 0.55, { gain: 0.075 });
        this.tone(659.25, 0.55, { gain: 0.06, delay: 0.09 });
        this.tone(783.99, 0.8, { gain: 0.055, delay: 0.18 });
      },
      ding() { this.tone(987.77, 0.4, { gain: 0.06 }); this.tone(1318.5, 0.5, { gain: 0.045, delay: 0.06 }); },
      done() {
        this.tone(523.25, 0.35, { gain: 0.07 });
        this.tone(659.25, 0.35, { gain: 0.065, delay: 0.12 });
        this.tone(783.99, 0.35, { gain: 0.06, delay: 0.24 });
        this.tone(1046.5, 0.9, { gain: 0.06, delay: 0.36 });
      },
      whoosh() { this.noise(0.3, { freq: 500, slideTo: 1600, gain: 0.05 }); },
    };
    Sound.start();

    /* ---------- the hand on the screen ---------- */
    const cur = document.createElement('div');
    cur.className = 'cursor';
    cur.innerHTML = `<svg width="15" height="15" viewBox="0 0 15 15">
      <path d="M1 1 L1 12.2 L4.3 9.2 L6.4 13.8 L8.4 12.9 L6.3 8.5 L10.6 8.4 Z"
        fill="#fff" stroke="#1d2733" stroke-width="1.1" stroke-linejoin="round"/></svg>`;
    document.body.append(cur);

    const moveTo = (el, ms) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const dist = Math.hypot(x - (parseFloat(cur.style.left) || x), y - (parseFloat(cur.style.top) || y));
      const dur = ms != null ? ms : (dist > 500 ? 850 : dist > 180 ? 620 : 380);
      cur.style.transition = `left ${dur}ms cubic-bezier(.22,.8,.25,1), top ${dur}ms cubic-bezier(.22,.8,.25,1)`;
      cur.style.left = x + 'px'; cur.style.top = y + 'px';
      return dur;
    };
    const waitMove = async (el, ms) => {
      const d = moveTo(el, ms) || 300;
      await sleep(d + 60);
    };
    const tap = async (el) => {
      if (!el) return;
      await waitMove(el);
      Sound.click();
      cur.classList.remove('click'); void cur.offsetWidth; cur.classList.add('click');
      el.click();
      await sleep(420);
    };
    const type = async (el, text, cps = 15) => {
      if (!el) return;
      moveTo(el, 500); await sleep(560);
      el.focus();
      for (const ch of text) {
        el.value += ch;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        Sound.key();
        await sleep(1000 / cps);
      }
      await sleep(220);
    };

    /* ---------- titles and captions ---------- */
    const card = document.createElement('div');
    card.id = 'film-card';
    card.innerHTML = `<div class="fc-inner">
        <div class="fc-logo">Harbor & Pine</div>
        <div class="fc-title">The Claim Book</div>
        <div class="fc-sub">One December morning, as it happens</div>
      </div>`;
    document.body.append(card);
    const caption = document.createElement('div');
    caption.id = 'film-caption';
    document.body.append(caption);
    const say = (text, hold) => {
      caption.style.opacity = '0';
      setTimeout(() => { caption.textContent = text; caption.style.opacity = '1'; }, 200);
      if (hold) this.timers.push(setTimeout(() => { caption.style.opacity = '0'; }, hold * 1000));
    };
    const endCard = (title, sub) => {
      card.classList.remove('in');
      setTimeout(() => {
        card.innerHTML = `<div class="fc-inner"><div class="fc-logo">${title}</div><div class="fc-sub">${sub}</div></div>`;
        card.classList.add('in');
      }, 500);
    };

    /* ---------- finders: every beat is on the real screen ---------- */
    const $ = s => document.querySelector(s);
    const $$ = s => Array.from(document.querySelectorAll(s));
    const byText = (sel, text) =>
      $$(sel).find(e => (e.textContent || '').trim().replace(/\s+/g, ' ').includes(text));
    const byExact = (sel, text) =>
      $$(sel).find(e => (e.textContent || '').trim().replace(/\s+/g, ' ') === text);
    const person = name => $$('.person').find(e => (e.textContent || '').includes(name));
    const ready = async (fn, ms = 6000) => {
      const t0 = performance.now();
      while (performance.now() - t0 < ms) {
        const el = fn();
        if (el) return el;
        await sleep(120);
      }
      return null;
    };

    /* ======================= the film, beat by beat ======================= */
    await until(0.35);
    cur.style.left = window.innerWidth * 0.62 + 'px';
    cur.style.top = window.innerHeight * 0.72 + 'px';
    card.classList.add('in');
    Sound.chime();

    await until(3.4);
    card.classList.remove('in');
    say('December 1, 2026. The book opens on a Tuesday.');

    /* 1 — Dell signs in */
    await until(4.3);
    const dell = await ready(() => person('Dell Hutchins'));
    await tap(dell);
    await ready(() => byText('.stat .lbl', 'Open claims') || byText('.lbl', 'Open claims'));

    /* 2 — the morning, in four numbers */
    await until(7.4);
    say('Dell Hutchins, adjuster. Forty-seven claims on the desk.');
    const stats = $$('.stat');
    for (let i = 0; i < Math.min(4, stats.length); i++) {
      await until(8.0 + i * 0.85);
      await waitMove(stats[i], 420);
      Sound.tick();
    }

    await until(11.9);
    say('Thirteen of them have had nothing done for more than a month.');

    /* 3 — the one that can't wait */
    await until(13.4);
    say('But the one that cannot wait is a payment, waiting to be signed.');
    const openBtn = await ready(() => byExact('#main button', 'Open claim'));
    await tap(openBtn);
    await ready(() => byText('h1', 'Claim '));

    /* 4 — the claim */
    await until(16.2);
    say('Claim 26-0238. An old oak came down on the porch roof in the summer storm.');
    const moneyCells = $$('.money-grid .cell');
    if (moneyCells.length) {
      await waitMove(moneyCells[0], 550); Sound.tick();
      await until(18.6); await waitMove(moneyCells[2], 420); Sound.tick();
    }

    await until(20.3);
    say('The repairers will not start until they are paid.');

    /* 5 — a payment over Dell's own limit */
    await until(21.6);
    const payBtn = await ready(() => byExact('#main button', 'Enter a payment'));
    await tap(payBtn);
    const payeeIn = await ready(() => $('.modal input[type=text]'));
    await until(22.6);
    say('Twelve thousand, four hundred and eighty dollars…');
    await type(payeeIn, 'Orrin Falls Glass Co.');
    const amtIn = await ready(() => $('.modal input[type=number]'));
    moveTo(amtIn, 480); await sleep(540);
    amtIn.value = '';
    amtIn.dispatchEvent(new Event('input', { bubbles: true }));
    for (const ch of '12480') {
      amtIn.value += ch;
      amtIn.dispatchEvent(new Event('input', { bubbles: true }));
      Sound.key();
      await sleep(62);
    }
    for (const step of ['12480.0', '12480.00']) {
      amtIn.value = step;
      amtIn.dispatchEvent(new Event('input', { bubbles: true }));
      Sound.key();
      await sleep(90);
    }
    await until(26.2);
    say('Over Dell\u2019s own limit of ten thousand. So it waits for a second signature.');
    await until(27.2);
    const sendBtn = await ready(() => byText('.modal button', 'Send it'));
    await tap(sendBtn);
    await ready(() => $('.toast') || byText('.flag', 'second signature'));
    Sound.ding();

    /* 6 — signed out */
    await until(31.2);
    say('Dell\u2019s part is done. He hands the morning list to his supervisor.');
    const outBtn = await ready(() => byText('#topbar button', 'Sign out'));
    await tap(outBtn);
    await ready(() => person('Marian Oakes'));

    /* 7 — Marian signs */
    await until(34.2);
    say('Marian Oakes takes the morning list. Four payments wait for a second pair of eyes.');
    const marian = await ready(() => person('Marian Oakes'));
    await tap(marian);
    await ready(() => byText('#main', 'second signature') || byExact('#main button', 'Sign'));
    await until(37.6);
    for (let i = 0; i < 4; i++) {
      const b = await ready(() => byExact('#main button', 'Sign'), 2600);
      if (!b) break;
      await tap(b);
      Sound.ding();
      await sleep(260);
      await ready(() => byExact('#main button', 'Sign') || byText('#main', 'Nothing is waiting'), 2600);
    }

    await until(46.4);
    say('Signed. What was promised is now what the book shows.');
    Sound.done();

    /* 8 — the numbers */
    await until(48.8);
    say('Every number opens the rows behind it.');
    const numLink = await ready(() => byText('#topnav a', 'Numbers'));
    await tap(numLink);
    await ready(() => byText('h1', 'numbers') || byText('.page-head, h1', 'numbers') || $('.numbers-grid'));
    await until(51.6);
    const bars = $$('.bar-row');
    if (bars.length) {
      await waitMove(bars[0], 600); Sound.tick();
      await until(53.4);
      if (bars[Math.min(3, bars.length - 1)]) { await waitMove(bars[Math.min(3, bars.length - 1)], 520); Sound.tick(); }
      await until(55.2);
      if (bars[Math.min(6, bars.length - 1)]) { await waitMove(bars[Math.min(6, bars.length - 1)], 520); Sound.tick(); }
    }

    /* 9 — close */
    await until(57.2);
    caption.style.opacity = '0';
    endCard('Harbor & Pine', 'Every number opens the rows behind it.');
    Sound.chime();
    await until(59.6);
    Sound.tone(523.25, 1.4, { gain: 0.05, type: 'sine' });
  },
};
window.Film = Film;
