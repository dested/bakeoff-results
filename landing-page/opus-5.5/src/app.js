(() => {
  const NAMES = ['Mom', 'Dad', 'Ada', 'Leo', 'Kai', 'Bea'];
  const lit = [false, true, true, true, false, true];
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const count = document.querySelector('.status .count');
  const last = document.querySelector('.status .last');
  const names = document.querySelectorAll('.names span');
  let touched = false;

  function render() {
    document.querySelectorAll('.lamp.sync').forEach(svg => {
      lit.forEach((on, i) => {
        svg.querySelectorAll('.p' + i).forEach(p => p.classList.toggle('on', on));
        const b = svg.querySelector('.b' + i);
        if (b) b.classList.toggle('on', on);
      });
    });
    document.querySelectorAll('.sw').forEach(b => b.setAttribute('aria-pressed', String(lit[+b.dataset.i])));
    names.forEach((n, i) => n.classList.toggle('on', lit[i]));
    const n = lit.filter(Boolean).length;
    root.style.setProperty('--glow', (0.12 + n / 6 * 0.88).toFixed(3));
    if (count) count.textContent = n;
  }

  function toggle(i, byUser) {
    lit[i] = !lit[i];
    if (byUser) touched = true;
    render();
    if (last) last.textContent = ' · ' + NAMES[i] + (lit[i] ? ' just got home' : ' just left');
  }

  document.querySelectorAll('.sw').forEach(b => b.addEventListener('click', () => toggle(+b.dataset.i, true)));
  document.querySelectorAll('input[name="finish"]').forEach(r => r.addEventListener('change', () => {
    root.classList.toggle('black', r.value === 'black' && r.checked);
    const svg = document.querySelector('.hero-lamp .lamp');
    if (svg) svg.setAttribute('aria-label', 'Porchlight in ' + r.value + '. Its lit panes show who is home.');
  }));
  render();

  // Once, a moment after load: Mom gets home from her shift.
  if (!reduce) setTimeout(() => { if (!touched && !lit[0]) toggle(0, false); }, 1800);

  // ---- Email form: check the address properly, then answer. ----
  const DOMAINS = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'aol.com', 'live.com', 'msn.com', 'comcast.net', 'me.com', 'mac.com', 'protonmail.com', 'proton.me', 'att.net', 'verizon.net', 'charter.net', 'ymail.com', 'gmx.com', 'fastmail.com', 'hey.com'];
  function dist(a, b) {
    const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]);
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[m][n];
  }
  function check(raw) {
    const v = String(raw || '').trim();
    if (!v) return { ok: false, message: 'Type your email address first.' };
    if (v.length > 254) return { ok: false, message: 'That address is too long to be real.' };
    if (/\s/.test(v)) return { ok: false, message: 'Email addresses can’t have spaces in them.' };
    const at = v.lastIndexOf('@');
    if (at < 0) return { ok: false, message: 'That’s missing the @.' };
  if (at === 0) return { ok: false, message: 'Add the part before the @.' };
    const local = v.slice(0, at), domain = v.slice(at + 1).toLowerCase();
    if (local.length > 64 || !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) || /^\.|\.$|\.\./.test(local))
      return { ok: false, message: 'The part before the @ doesn’t look right.' };
    if (!domain) return { ok: false, message: 'Add where it goes after the @, like gmail.com.' };
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain) || /(^|\.)-|-(\.|$)/.test(domain))
      return { ok: false, message: 'The part after the @ doesn’t look like a real address.' };
    if (!/^[a-z]{2,}$/.test(domain.split('.').pop()))
      return { ok: false, message: 'The ending after the last dot doesn’t look right.' };
    return { ok: true, email: local + '@' + domain, local, domain };
  }
  function suggest(r) {
    if (DOMAINS.includes(r.domain)) return null;
    let best = null, bestD = 3;
    for (const d of DOMAINS) { const k = dist(r.domain, d); if (k < bestD) { bestD = k; best = d; } }
    return best && bestD <= 2 ? r.local + '@' + best : null;
  }

  document.querySelectorAll('form.notify').forEach(form => {
    const input = form.querySelector('input[type=email]');
    const msg = form.querySelector('.msg');
    const btn = form.querySelector('button[type=submit]');
    let skipSuggest = '';
    const say = (text, kind) => { msg.textContent = text; msg.className = 'msg ' + (kind || ''); };
    input.addEventListener('input', () => { if (input.getAttribute('aria-invalid')) { input.removeAttribute('aria-invalid'); say(''); } });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const r = check(input.value);
      if (!r.ok) { input.setAttribute('aria-invalid', 'true'); say(r.message, 'err'); input.focus(); return; }
      const s = suggest(r);
      if (s && skipSuggest !== r.email) {
        skipSuggest = r.email;
        msg.className = 'msg err';
        msg.textContent = 'Did you mean ';
        const fix = document.createElement('button');
        fix.type = 'button'; fix.className = 'fix'; fix.textContent = s;
        fix.addEventListener('click', () => { input.value = s; say(''); input.focus(); });
        msg.append(fix, '? Press “Tell me” again to keep what you typed.');
        return;
      }
      btn.disabled = true; say('Checking…');
      try {
        const res = await fetch('/api/notify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: r.email }) });
        const data = await res.json();
        if (!res.ok || !data.ok) { input.setAttribute('aria-invalid', 'true'); say(data.message || 'That didn’t work. Please check the address.', 'err'); return; }
        form.classList.add('done');
        say('Thank you. We’ll write to ' + data.email + ' once, on January 1, when orders open.', 'ok');
        msg.setAttribute('tabindex', '-1'); msg.focus({ preventScroll: true });
      } catch {
        say('We couldn’t reach the server just now. Please try again in a moment.', 'err');
      } finally { btn.disabled = false; }
    });
  });
})();
