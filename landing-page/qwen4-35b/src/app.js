(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  const demo = document.getElementById('try');
  if (demo) {
    const lamps = Array.prototype.slice.call(demo.querySelectorAll('[data-lamp]'));
    const switches = Array.prototype.slice.call(demo.querySelectorAll('[data-switch]'));
    const caption = document.getElementById('switch-caption');
    const signal = document.getElementById('signal');
    let on = false;

    const say = (text) => {
      if (caption) caption.textContent = text;
    };

    const render = () => {
      lamps.forEach((lamp) => lamp.classList.toggle('is-on', on));
      switches.forEach((btn) => btn.setAttribute('aria-pressed', String(on)));
    };

    const pulseSignal = () => {
      if (!signal || reduceMotion.matches) return;
      signal.classList.remove('is-pulsing');
      void signal.offsetWidth;
      signal.classList.add('is-pulsing');
    };

    switches.forEach((btn) => {
      btn.addEventListener('click', () => {
        const who = btn.getAttribute('data-switch');
        const possessive = who === 'You' ? 'your' : 'her';
        on = !on;
        render();
        if (on) pulseSignal();
        say(on
          ? who + ' pressed ' + possessive + ' switch. Both lamps are glowing.'
          : who + ' pressed ' + possessive + ' switch again. The light is off.');
      });
    });

    render();
  }

  const form = document.getElementById('signup-form');
  if (form) {
    const input = document.getElementById('email');
    const msg = document.getElementById('form-msg');
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const setMsg = (text, kind) => {
      if (!msg) return;
      msg.textContent = text;
      msg.classList.remove('is-error', 'is-ok');
      if (kind) msg.classList.add('is-' + kind);
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = input.value.trim();
      if (!value) {
        setMsg('Please enter your email address.', 'error');
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      if (!emailRe.test(value)) {
        setMsg('That does not look like an email address — check it and try again.', 'error');
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      setMsg('You are on the list. We will write to you when orders open on the first of the month.', 'ok');
    });

    input.addEventListener('input', () => {
      if (msg && msg.classList.contains('is-error')) {
        setMsg('', null);
        input.removeAttribute('aria-invalid');
      }
    });
  }
})();