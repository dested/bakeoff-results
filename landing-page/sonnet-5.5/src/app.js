(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];

  /* ---------- a lamp: six lights, each on or off ---------- */
  function Lamp(el) {
    this.el = el;
    this.sw = $$('.sw', el);
    this.halo = $$('.halo', el);
    this.on = this.sw.map(function (b) { return b.getAttribute('aria-pressed') === 'true'; });
    this.onchange = null;
  }
  Lamp.prototype.set = function (i, v, silent) {
    if (this.on[i] === v) return;
    this.on[i] = v;
    this.sw[i].setAttribute('aria-pressed', v ? 'true' : 'false');
    this.halo[i].classList.toggle('on', v);
    var n = this.count();
    this.el.style.setProperty('--n', n);
    this.el.dataset.n = n;
    if (!silent && this.onchange) this.onchange(i, v);
  };
  Lamp.prototype.count = function () { return this.on.filter(Boolean).length; };

  function wire(lamp, press) {
    lamp.sw.forEach(function (b, i) {
      b.addEventListener('click', function () { press(i); });
    });
  }

  /* ---------- hero lamp ---------- */
  var heroEl = $('[data-lamp=hero]');
  var hero = new Lamp(heroEl);
  var heroCap = $('#hero-cap');
  var touched = false, steps = 0;
  heroCap.setAttribute('aria-live', 'off');
  heroEl.classList.add('hint');
  function heroText() {
    var n = hero.count();
    if (n === 0) return 'Nobody’s home. Press a switch to be the first.';
    if (n === 6) return '<b>All six lights are on.</b> Everyone’s home.';
    return '<b>' + WORDS[n] + (n === 1 ? ' light is' : ' lights are') + ' on.</b> ' + (n === 1 ? 'One person is home.' : WORDS[n] + ' people are home.');
  }
  function heroCapSet() { heroCap.innerHTML = heroText(); }
  hero.onchange = heroCapSet;
  wire(hero, function (i) {
    touched = true;
    heroCap.setAttribute('aria-live', 'polite');
    heroEl.classList.remove('hint');
    hero.set(i, !hero.on[i]);
  });
  heroCapSet();

  // A little life while nobody has touched it: someone comes home, someone leaves.
  if (!reduce) {
    var visible = true, tick = null;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(heroEl);
    }
    var step = function () {
      if (touched || steps >= 7) return;
      if (visible && !document.hidden) {
        var n = hero.count(), cands = [];
        for (var i = 0; i < 6; i++) {
          var nxt = n + (hero.on[i] ? -1 : 1);
          if (nxt >= 1 && nxt <= 4) cands.push(i);
        }
        var j = cands[Math.floor(Math.random() * cands.length)];
        hero.set(j, !hero.on[j]);
        steps++;
      }
      tick = setTimeout(step, 2600);
    };
    tick = setTimeout(step, 3200);
    heroEl.addEventListener('pointerdown', function () { touched = true; }, { once: true });
    heroEl.addEventListener('focusin', function () { touched = true; heroCap.setAttribute('aria-live', 'polite'); heroEl.classList.remove('hint'); }, { once: true });
  }

  /* ---------- two homes ---------- */
  var A = new Lamp($('[data-lamp=pairA]')), B = new Lamp($('[data-lamp=pairB]'));
  var link = $('#link'), pairCap = $('#pair-cap');
  var lag = reduce ? 0 : 700;
  var timers = [];
  function ping(dir) {
    link.classList.remove('ab', 'ba');
    void link.offsetWidth;
    if (!reduce) link.classList.add(dir);
  }
  function pairPress(from, to, dir, i, where) {
    var v = !from.on[i];
    from.set(i, v);
    ping(dir);
    pairCap.innerHTML = 'Switch ' + (i + 1) + ' went ' + (v ? 'on' : 'off') + ' in <b>' + where + '</b>. The radio carries it across…';
    clearTimeout(timers[i]);
    timers[i] = setTimeout(function () {
      to.set(i, v);
      pairCap.innerHTML = 'And it ' + (v ? 'glows' : 'goes dark') + ' in <b>' + (where === 'your hall' ? 'grandma’s hall' : 'your hall') + '</b> too.';
    }, lag);
  }
  A.set(0, true, true); B.set(0, true, true);
  A.set(3, true, true); B.set(3, true, true);
  wire(A, function (i) { pairPress(A, B, 'ab', i, 'your hall'); });
  wire(B, function (i) { pairPress(B, A, 'ba', i, 'grandma’s hall'); });

  /* ---------- product lamp + finish ---------- */
  var P = new Lamp($('[data-lamp=product]'));
  wire(P, function (i) { P.set(i, !P.on[i]); });
  var useEl = $('[data-lamp=product] use');
  var fcap = $('#finish-cap');
  $$('input[name=finish]').forEach(function (r) {
    r.addEventListener('change', function () {
      var black = r.value === 'black';
      P.el.classList.toggle('black', black);
      useEl.setAttribute('href', '#lamp-' + r.value);
      fcap.textContent = (black ? 'Black' : 'Brass') + '. Press the switches; they’re live.';
    });
  });

  /* ---------- the email form ---------- */
  var forms = $$('form.notify');
  function setState(f, state, html) {
    f.dataset.state = state;
    var m = $('.msg', f);
    m.innerHTML = '';
    if (typeof html === 'string') m.textContent = html; else if (html) m.appendChild(html);
    var inp = $('input[name=email]', f);
    if (state === 'error') { inp.setAttribute('aria-invalid', 'true'); } else { inp.removeAttribute('aria-invalid'); }
  }
  forms.forEach(function (f) {
    var inp = $('input[name=email]', f), btn = $('button[type=submit]', f);
    inp.addEventListener('input', function () { if (f.dataset.state === 'error') setState(f, '', ''); });
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (f.dataset.state === 'done') return;
      var r = checkEmail(inp.value);
      if (!r.ok) {
        var frag = document.createDocumentFragment();
        frag.appendChild(document.createTextNode(r.message));
        if (r.suggest) {
          var fix = document.createElement('button');
          fix.type = 'button';
          fix.textContent = 'Use ' + r.suggest;
          fix.addEventListener('click', function () { inp.value = r.suggest; setState(f, '', ''); inp.focus(); });
          frag.appendChild(fix);
        }
        setState(f, 'error', frag);
        inp.focus();
        return;
      }
      inp.value = r.email;
      btn.disabled = true;
      setState(f, 'busy', 'Adding you to the list…');
      var body = JSON.stringify({ email: r.email, website: $('input[name=website]', f).value });
      fetch('/api/notify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body })
        .then(function (res) { return res.json().then(function (j) { return { s: res.status, j: j }; }); })
        .then(function (x) {
          btn.disabled = false;
          if (x.j && x.j.ok) {
            forms.forEach(function (g) {
              var gi = $('input[name=email]', g);
              gi.value = r.email; gi.readOnly = true; $('button[type=submit]', g).disabled = true;
              setState(g, 'done', x.j.message);
            });
          } else {
            setState(f, 'error', (x.j && x.j.message) || 'Something went wrong. Please try again.');
          }
        })
        .catch(function () {
          btn.disabled = false;
          setState(f, 'error', 'We couldn’t reach the server just now. Your address looks fine, so please try again in a moment.');
        });
    });
  });
})();
