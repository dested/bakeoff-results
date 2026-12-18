const STORAGE_KEY = 'porchlight:notify';

function validateEmail(raw) {
  const email = raw.trim();
  if (!email) return { ok: false, message: 'Enter your email address so we can write to you.' };
  if (email.length > 254) return { ok: false, message: 'That email address is too long. Please check it.' };
  if (/\s/.test(email)) return { ok: false, message: 'Email addresses can’t contain spaces. Please check it.' };

  const at = email.indexOf('@');
  if (at <= 0 || at !== email.lastIndexOf('@') || at === email.length - 1) {
    return { ok: false, message: 'That doesn’t look like an email address yet. Try something like name@example.com.' };
  }

  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLowerCase();

  if (local.length > 64) return { ok: false, message: 'The part before the @ is too long. Please check it.' };
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local) || local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return { ok: false, message: 'There’s a typo before the @. Please check your email address.' };
  }

  if (!domain.includes('.')) {
    return { ok: false, message: 'The address needs a full ending, like name@example.com.' };
  }
  if (domain.includes('..') || domain.startsWith('.') || domain.endsWith('.')) {
    return { ok: false, message: 'Check the part after the @ — it looks incomplete.' };
  }

  const labels = domain.split('.');
  const labelsValid = labels.every(
    (label) => label.length >= 1 && label.length <= 63 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label),
  );
  if (!labelsValid) {
    return { ok: false, message: 'Check the part after the @ — it should look like example.com.' };
  }

  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,}$/i.test(tld) && !/^xn--[a-z0-9-]{2,}$/i.test(tld)) {
    return { ok: false, message: 'Check the ending of your email address — it should be something like .com or .org.' };
  }

  return { ok: true, email };
}

function makeSuccess(email) {
  const panel = document.createElement('div');
  panel.className = 'signup__success';
  panel.setAttribute('role', 'status');

  const check = document.createElement('span');
  check.className = 'signup__check';
  check.setAttribute('aria-hidden', 'true');
  check.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.4 3.1 3.1L13 4.8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const body = document.createElement('div');
  const title = document.createElement('p');
  title.className = 'signup__success-title';
  title.textContent = 'You’re on the list.';
  const detail = document.createElement('p');
  detail.className = 'signup__success-body';
  detail.append('We’ll write to ');
  const strong = document.createElement('strong');
  strong.textContent = email;
  detail.append(strong, ' when orders open on the 1st.');

  body.append(title, detail);
  panel.append(check, body);
  return panel;
}

function readStoredEmail() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (!value) return null;
    let parsed;
    try {
      parsed = JSON.parse(value);
    } catch {
      parsed = value;
    }
    const email = typeof parsed === 'string' ? parsed : parsed?.email;
    if (typeof email === 'string' && validateEmail(email).ok) return email.trim();
  } catch {
    return null;
  }
  return null;
}

function storeEmail(email) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ email, at: Date.now() }));
  } catch {
    /* storage can be unavailable in private windows; the form still answers */
  }
}

function setupSignups() {
  const forms = [...document.querySelectorAll('[data-signup]')];
  if (!forms.length) return [];

  const states = forms.map((form) => {
    const input = form.querySelector('input[type="email"]');
    const error = form.querySelector('.signup__error');
    const submit = form.querySelector('button[type="submit"]');
    const text = submit?.querySelector('.btn__text');

    function clearError() {
      form.classList.remove('is-invalid');
      input.removeAttribute('aria-invalid');
      if (error) {
        error.hidden = true;
        error.textContent = '';
      }
    }

    function showError(message) {
      form.classList.add('is-invalid');
      input.setAttribute('aria-invalid', 'true');
      if (error) {
        error.textContent = message;
        error.hidden = false;
      }
    }

    input.addEventListener('input', () => {
      if (form.classList.contains('is-invalid')) clearError();
    });

    input.addEventListener('blur', () => {
      if (input.value.trim() && !form.dataset.done) {
        const result = validateEmail(input.value);
        if (!result.ok) showError(result.message);
      }
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (form.dataset.done === 'true') return;
      if (form.dataset.busy === 'true') return;
      const result = validateEmail(input.value);
      if (!result.ok) {
        showError(result.message);
        input.focus();
        return;
      }
      clearError();
      form.dataset.busy = 'true';
      if (submit) submit.disabled = true;
      if (text) text.textContent = 'Adding you…';
      window.setTimeout(() => {
        finishForm(form, result.email);
        remember(result.email, form);
      }, 480);
    });

    return { form, input, error, submit, text, clearError, showError };
  });

  function finishForm(form, email) {
    const error = form.querySelector('.signup__error');
    const note = form.querySelector('.signup__note');
    const field = form.querySelector('.signup__field');
    const existing = form.querySelector('.signup__success');
    if (error) error.hidden = true;
    if (note) note.hidden = true;
    if (field) field.hidden = true;
    if (existing) existing.remove();
    const panel = makeSuccess(email);
    form.append(panel);
    form.dataset.done = 'true';
    form.dataset.busy = 'false';
    form.classList.remove('is-invalid');
  }

  function remember(email, focusForm) {
    storeEmail(email);
    for (const state of states) {
      if (state.form.dataset.done !== 'true') finishForm(state.form, email);
      else {
        const body = state.form.querySelector('.signup__success-body strong');
        if (body) body.textContent = email;
      }
    }
    const panel = focusForm?.querySelector('.signup__success');
    if (panel) {
      panel.tabIndex = -1;
      panel.focus({ preventScroll: true });
    }
  }

  const stored = readStoredEmail();
  if (stored) {
    for (const state of states) finishForm(state.form, stored);
  }

  return states;
}

function setupLamp() {
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    import('./lamp.js')
      .then(({ initLamp }) => initLamp())
      .catch((error) => {
        const stage = document.querySelector('[data-stage]');
        stage?.classList.add('is-fallback');
        console.warn('Porchlight lamp could not be loaded.', error);
      });
  };

  const stage = document.querySelector('[data-stage]');
  stage?.addEventListener('pointerenter', start, { once: true, passive: true });
  stage?.addEventListener('focusin', start, { once: true });

  const schedule = () => window.setTimeout(() => window.requestAnimationFrame(start), 380);
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });
}

setupSignups();
setupLamp();
