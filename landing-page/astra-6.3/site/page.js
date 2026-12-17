const lamp = document.querySelector('.lamp');
const finishes = document.querySelectorAll('[data-finish]');
// The two halls are a working diagram of the same six switches.
const switches = [...lamp.querySelectorAll('button')];
const signal = document.querySelector('.radio');
const halls = [...document.querySelectorAll('.mini')];
switches.forEach((original, i) => {
  const copies = halls.map((hall) => {
    const key = document.createElement('button');
    key.setAttribute('aria-label', original.getAttribute('aria-label'));
    key.setAttribute('aria-pressed', original.getAttribute('aria-pressed'));
    key.style.setProperty('--n', i);
    hall.append(key);
    return key;
  });
  const group = [original, ...copies];
  group.forEach((key) =>
    key.addEventListener('click', () => {
      const on = key.getAttribute('aria-pressed') !== 'true';
      group.forEach((el) => el.setAttribute('aria-pressed', on));
      if (key !== original) {
        signal.classList.remove('ping');
        requestAnimationFrame(() => requestAnimationFrame(() => signal.classList.add('ping')));
      }
    }),
  );
});
finishes.forEach((choice) => {
  choice.addEventListener('click', () => {
    finishes.forEach((el) => el.setAttribute('aria-pressed', el === choice));
    lamp.classList.toggle('black', choice.dataset.finish === 'black');
  });
});

const theme = document.querySelector('.time');
theme.addEventListener('click', () => {
  const day = document.documentElement.classList.toggle('day');
  theme.setAttribute('aria-checked', !day);
  document.querySelector('meta[name="theme-color"]').content = day ? '#fff1da' : '#0b162b';
});
const menu = document.querySelector('.menu');
const menuOpen = () => menu.getAttribute('aria-expanded') === 'true';
const collapse = () => menu.setAttribute('aria-expanded', 'false');
menu.addEventListener('click', () => menu.setAttribute('aria-expanded', !menuOpen()));
document.addEventListener('click', (e) => {
  if (!menu.contains(e.target)) collapse();
});
document.addEventListener('focusin', (e) => {
  if (!e.target.closest('.mast')) collapse();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menuOpen()) {
    collapse();
    menu.focus();
  }
});

const form = document.querySelector('.signup form');
const field = document.querySelector('#address');
const answer = document.querySelector('#answer');
const submit = form.querySelector('button');
function showError(message) {
  field.setAttribute('aria-invalid', 'true');
  answer.textContent = message;
  field.focus();
}
field.addEventListener('input', () => {
  field.removeAttribute('aria-invalid');
  answer.textContent = '';
});
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (submit.disabled) return;
  const email = field.value.trim();
  if (!email) return showError('Enter your email address.');
  if (!validEmail(email)) return showError('Try an address like name@example.com.');
  submit.disabled = field.readOnly = true;
  answer.textContent = 'Adding your email…';
  try {
    const response = await fetch('/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (!response.ok) throw new Error();
    form.hidden = true;
    answer.textContent = 'You’re on the list. Orders open January 1.';
    answer.tabIndex = -1;
    answer.focus({ preventScroll: true });
  } catch {
    answer.textContent = 'We couldn’t save your email. Please try again.';
  } finally {
    submit.disabled = field.readOnly = false;
  }
});

document.querySelector('.cta a').addEventListener('click', (event) => {
  event.preventDefault();
  const target = form.hidden ? answer : field;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'center' });
});

// Keep tab order in step with the visible controls as the layout changes.
const portrait = window.matchMedia('(max-width: 939px)');
const header = document.querySelector('.mast');
const signup = document.querySelector('.signup');
const bar = document.querySelector('.footbar');
function arrange() {
  collapse();
  if (portrait.matches) {
    menu.before(theme);
    signup.before(bar);
  } else {
    header.append(theme);
    signup.after(bar);
  }
}
arrange();
portrait.addEventListener('change', arrange);
