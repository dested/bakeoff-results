const FILM_FILE = 'copperleaf_report_FINAL(2).csv';
const CYCLE = 56;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const cursor = document.createElement('div');
cursor.className = 'film-cursor';
cursor.innerHTML = '<div class="ring"></div><div class="dot"></div>';
document.body.appendChild(cursor);

let cx = window.innerWidth / 2;
let cy = window.innerHeight / 2;

function place(x, y) {
  cx = x;
  cy = y;
  cursor.style.transform = `translate(${x - 13}px, ${y - 13}px)`;
}

async function moveTo(selector, { press = false, hold = 260 } = {}) {
  const node = typeof selector === 'string' ? document.querySelector(selector) : selector;
  if (!node) return null;
  node.scrollIntoView({ behavior: 'smooth', block: 'center' });
  await sleep(520);
  const box = node.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  place(x, y);
  await sleep(560);
  if (press) {
    cursor.classList.add('pressing');
    window.FX.sound.tap();
    await sleep(130);
    cursor.classList.remove('pressing');
    node.click();
    await sleep(hold);
  }
  return node;
}

async function typeInto(selector, text, per = 62) {
  const node = document.querySelector(selector);
  if (!node) return;
  node.focus();
  node.value = '';
  for (const ch of text) {
    node.value += ch;
    node.dispatchEvent(new Event('input', { bubbles: true }));
    window.FX.sound.key();
    await sleep(per);
  }
}

async function lightEvery(selector, step = 480) {
  const nodes = [...document.querySelectorAll(selector)];
  for (const node of nodes) {
    node.classList.add('lit');
    window.FX.sound.chime();
    await sleep(step);
    node.classList.remove('lit');
  }
}

function ghost(name, size) {
  const node = document.createElement('div');
  node.className = 'filechip';
  node.innerHTML = `<span class="fic"></span><span><span class="fname">${name.replace(/[<>&]/g, '')}</span><br><span class="fsize">${size}</span></span>`;
  return node;
}

async function runOnce() {
  const FX = window.FX;
  FX.state.film = true;
  document.body.classList.add('film');
  FX.sound.ensure();
  cursor.classList.add('on');
  place(cx, cy);

  await FX.reset();
  window.scrollTo({ top: 0, behavior: 'auto' });
  await sleep(900);

  const zone = document.querySelector('#dropzone');
  const holder = document.querySelector('#dropGhost');
  let response = await fetch(`/demo/${encodeURIComponent(FILM_FILE)}`);
  const buffer = await response.arrayBuffer();
  const size = `${(buffer.byteLength / 1024).toFixed(0)} KB`;
  holder.innerHTML = '';
  holder.appendChild(ghost(FILM_FILE, size));
  holder.hidden = false;
  requestAnimationFrame(() => holder.classList.add('show'));
  zone.classList.add('over');
  FX.sound.drop();
  await sleep(1500);

  const file = new File([buffer], FILM_FILE, { type: 'text/csv' });
  holder.classList.remove('show');
  zone.classList.remove('over');
  await sleep(320);
  await FX.upload(file);
  await sleep(700);

  await lightEvery('#badges .badge', 420);
  await sleep(400);

  document.querySelector('#addsPanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
  await sleep(900);
  await lightEvery('#adds .addrow', 430);
  document.querySelector('#adds .checkline').classList.add('lit');
  await sleep(900);
  document.querySelector('#adds .checkline').classList.remove('lit');
  await sleep(500);

  document.querySelector('#columnsPanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
  await sleep(900);
  await lightEvery('#cols .colcard', 430);
  await sleep(400);

  document.querySelector('#waitingPanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
  await sleep(900);
  const group = document.querySelector('.wgroup');
  if (group) {
    group.classList.add('lit');
    FX.sound.warn();
    await sleep(1100);
  }

  const firstInput = document.querySelector('.fixrow input[data-fix]');
  if (firstInput) {
    const line = firstInput.dataset.fix;
    await moveTo(`.fixrow[data-line="${line}"] input[data-fix]`);
    const was = firstInput.closest('.fixrow').querySelector('.was').textContent;
    await typeInto(`.fixrow[data-line="${line}"] input[data-fix]`, was.replace(/\s+at\s+/i, '@').replace(/@{2,}/g, '@'));
    await sleep(300);
    await moveTo(`.fixrow[data-line="${line}"] .ok`, { press: true });
    await sleep(900);
  }

  const bulk = document.querySelector('button[data-bulk="at"]');
  if (bulk) {
    await moveTo(bulk, { press: true });
    await sleep(1200);
  }
  document.querySelectorAll('.wgroup').forEach((g) => g.classList.remove('lit'));
  await sleep(600);

  document.querySelector('#commitBar').scrollIntoView({ behavior: 'smooth', block: 'center' });
  await sleep(900);
  document.querySelector('#commitBar').classList.add('lit');
  await sleep(700);
  await moveTo('#commitBtn', { press: true, hold: 500 });
  document.querySelector('#commitBar').classList.remove('lit');
  await sleep(1600);

  document.querySelector('#bookPanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
  await sleep(900);
  document.querySelector('.tablewrap').classList.add('lit');
  await sleep(1400);
  document.querySelector('.tablewrap').classList.remove('lit');

  await moveTo('#search');
  await typeInto('#search', 'MacAllister', 70);
  await sleep(1800);
  await typeInto('#search', '', 30);
  await sleep(700);

  document.querySelector('#commitBar').scrollIntoView({ behavior: 'smooth', block: 'center' });
  await sleep(900);
  await moveTo('#undoBtn', { press: true, hold: 500 });
  await sleep(1800);

  window.scrollTo({ top: 0, behavior: 'smooth' });
  await sleep(1400);
  cursor.classList.remove('on');
  await sleep(1200);
}

async function run() {
  if (!new URLSearchParams(location.search).has('film')) return;
  await new Promise((resolve) => {
    if (window.FX && window.FX.ready) resolve();
    else document.addEventListener('fx:ready', resolve, { once: true });
  });
  for (;;) {
    const started = Date.now();
    try {
      await runOnce();
    } catch (error) {
      console.error('film', error);
    }
    await sleep(Math.max(400, CYCLE * 1000 - (Date.now() - started)));
  }
}

window.FILM = { run, CYCLE };
run();