(function () {
  var root = document.documentElement;
  var switches = Array.prototype.slice.call(document.querySelectorAll('[data-switch]'));
  var status = document.querySelector('[data-status]');
  var labels = document.querySelectorAll('[data-switch-label]');
  var home = true;

  function paint() {
    root.classList.toggle('is-away', !home);
    switches.forEach(function (b) {
      b.setAttribute('aria-pressed', String(home));
      b.setAttribute('aria-label', b.getAttribute('data-label') + (home ? ' The light is on. Press to switch it off.' : ' The light is off. Press to switch it on.'));
    });
    for (var i = 0; i < labels.length; i++) labels[i].textContent = home ? 'Press your switch' : 'Out. Press it when you\u2019re back';
    if (status) status.textContent = home ? 'You\u2019re home. The light is on.' : 'You\u2019re out. The light is off, in every hall.';
  }
  switches.forEach(function (b) {
    b.setAttribute('data-label', b.getAttribute('aria-label').replace(/ The light is on\..*/, ''));
    b.addEventListener('click', function () { home = !home; paint(); });
  });
  paint();

  var form = document.getElementById('signup');
  if (!form) return;
  var input = document.getElementById('email');
  var message = document.getElementById('email-message');
  var button = form.querySelector('[data-submit]');
  var busy = false;

  function say(text, kind) {
    message.textContent = text;
    message.className = 'form-message' + (kind ? ' ' + kind : '');
    input.setAttribute('aria-invalid', kind === 'error' ? 'true' : 'false');
  }

  function check(value) {
    var v = value.trim();
    if (!v) return 'Please enter an email address.';
    if (v.length > 254) return 'That address is too long to be real.';
    if (/[\s<>()\[\]\\,;:"]/.test(v)) return 'That address has a character in it that email addresses can\u2019t contain. Check for a stray space or comma.';
    var at = v.split('@');
    if (at.length === 1) return 'That address is missing an @. It looks like name@example.com.';
    if (at.length > 2) return 'There\u2019s more than one @ in that address. Check for a typo.';
    var local = at[0], domain = at[1];
    if (!local) return 'There\u2019s nothing before the @. It looks like name@example.com.';
    if (local.length > 64) return 'The part before the @ is too long. Check for a typo.';
    if (!/^[A-Za-z0-9!#$%&'*+/=?^_`{|}~.-]+$/.test(local) || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return 'The part before the @ doesn\u2019t look right. Check for a stray dot.';
    if (!domain.includes('.')) return 'The part after the @ needs a dot, like example.com.';
    if (!/^[A-Za-z0-9.-]+$/.test(domain) || domain.startsWith('.') || domain.startsWith('-') || domain.endsWith('-') || domain.includes('..') || domain.endsWith('.')) return 'The part after the @ doesn\u2019t look right. Check for a typo in the domain.';
    var parts = domain.split('.');
    var last = parts[parts.length - 1];
    if (!/^[A-Za-z]{2,}$/.test(last)) return 'The ending of the address looks too short. Something like .com or .org.';
    if (parts.some(function (p) { return !p.length || p.length > 63 || p.startsWith('-') || p.endsWith('-'); })) return 'The part after the @ doesn\u2019t look right. Check for a typo in the domain.';
    return '';
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    var problem = check(input.value);
    if (problem) {
      say(problem, 'error');
      input.focus();
      return;
    }
    busy = true;
    button.disabled = true;
    button.textContent = 'Adding you\u2026';
    input.removeAttribute('aria-invalid');
    var address = input.value.trim();
    say('', '');
    window.setTimeout(function () {
      input.value = '';
      input.disabled = true;
      button.disabled = true;
      button.textContent = 'You\u2019re on the list';
      button.classList.add('is-done');
      say('Thank you. We\u2019ll write to ' + address + ' when orders open on the first of the month.', 'ok');
      busy = false;
    }, 450);
  });

  input.addEventListener('input', function () {
    if (input.getAttribute('aria-invalid') === 'true' && !check(input.value)) say('', '');
  });
  input.addEventListener('blur', function () {
    if (input.value.trim() && !busy) {
      var problem = check(input.value);
      if (problem) say(problem, 'error');
    }
  });
})();
