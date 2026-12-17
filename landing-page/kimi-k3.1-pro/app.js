(() => {
  'use strict';

  const switches = [...document.querySelectorAll('.demo-switch')];
  const lights = [...document.querySelectorAll('.lamp-light')];
  const countLabel = document.getElementById('light-count');
  const lampDescription = document.getElementById('lamp-desc');
  const halo = document.querySelector('.lamp-halo');
  const floorGlow = document.querySelector('.floor-glow');

  function updateLamp() {
    const onSwitches = switches.filter((button) => button.getAttribute('aria-pressed') === 'true');
    const count = onSwitches.length;
    const countText = count === 0 ? 'All lights off' : `${count} ${count === 1 ? 'light' : 'lights'} glowing`;
    countLabel.textContent = countText;
    halo.style.opacity = String(0.35 + count * 0.11);
    floorGlow.style.opacity = String(0.04 + count * 0.035);
    lampDescription.textContent = `A small cylindrical brass lamp with six vertical lights and six push switches. ${countText}.`;
  }

  switches.forEach((button) => {
    button.addEventListener('click', () => {
      const switchNumber = button.dataset.switch;
      const willBeOn = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(willBeOn));
      button.setAttribute('aria-label', `Switch ${switchNumber}, light ${willBeOn ? 'on' : 'off'}`);
      const light = lights.find((item) => item.dataset.light === switchNumber);
      light.classList.toggle('is-on', willBeOn);
      updateLamp();
    });
  });

  updateLamp();

  const form = document.getElementById('notify-form');
  const email = document.getElementById('email');
  const message = document.getElementById('form-message');
  const success = document.getElementById('form-success');
  const useAnother = document.getElementById('use-another');

  function validateEmail(value) {
    if (!value) return 'Please enter your email address.';
    if (value.length > 254) return 'That email address is too long. Please check it and try again.';

    const parts = value.split('@');
    if (parts.length !== 2) return 'That address needs one @ and a domain. Try name@example.com.';

    const [local, domain] = parts;
    const localPattern = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~.-]+$/;
    const labelPattern = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;

    if (!local || local.length > 64 || !localPattern.test(local) || local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
      return 'The part before the @ doesn’t look right. Please check it and try again.';
    }
    if (!domain || domain.length > 253 || !domain.includes('.')) {
      return 'Please include a complete domain, like example.com.';
    }

    const labels = domain.split('.');
    if (labels.some((label) => !labelPattern.test(label))) {
      return 'The domain has a character or hyphen in the wrong place. Please check it.';
    }
    if (!/^[A-Za-z]{2,63}$/.test(labels.at(-1))) {
      return 'Please check the ending of the domain, like .com or .org.';
    }
    return '';
  }

  function clearError() {
    email.removeAttribute('aria-invalid');
    message.textContent = '';
  }

  email.addEventListener('input', clearError);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = email.value.trim();
    email.value = value;
    const error = validateEmail(value);

    if (error) {
      email.setAttribute('aria-invalid', 'true');
      message.textContent = error;
      email.focus();
      return;
    }

    clearError();
    form.hidden = true;
    success.hidden = false;
    success.focus();
  });

  useAnother.addEventListener('click', () => {
    success.hidden = true;
    form.hidden = false;
    email.value = '';
    clearError();
    email.focus();
  });
})();
