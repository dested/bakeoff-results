const FIELDS = [
  ['name', 'Name'],
  ['email', 'Email'],
  ['phone', 'Phone number'],
  ['street', 'Street'],
  ['city', 'Town or city'],
  ['postcode', 'Postcode'],
  ['since', 'Since'],
  ['owesCents', 'What they owe'],
  ['mayEmail', 'May we email'],
  ['extra', 'Kept aside'],
];

const FIELD_LABEL = Object.fromEntries(FIELDS);

const GROUP_TITLE = {
  email: 'emails that are not emails',
  phone: 'phone numbers the spreadsheet has spoiled',
  date: 'dates that do not exist',
  money: 'amounts that cannot be read',
  name: 'rows with no name on them',
  contact: 'rows with no email and no phone number',
  postcode: 'postcodes the spreadsheet has spoiled',
};

const state = {
  detail: null,
  book: [],
  currency: '',
  film: false,
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function api(path, options) {
  const res = await fetch(path, options);
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { error: text };
  }
  if (!res.ok) throw new Error((body && body.error) || `the server said ${res.status}`);
  return body;
}

const json = (body) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/* ---------------------------------------------------------------- sound */

const sound = (() => {
  let ctx = null;
  let on = true;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, at, dur, gain = 0.05, type = 'sine') {
    const c = ensure();
    if (!c || !on || c.state !== 'running') return;
    const t = c.currentTime + at;
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(at, dur, gain = 0.03) {
    const c = ensure();
    if (!c || !on || c.state !== 'running') return;
    const frames = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, frames, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = c.createBufferSource();
    const amp = c.createGain();
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    src.buffer = buf;
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(c.destination);
    src.start(c.currentTime + at);
  }

  return {
    ensure,
    get blocked() {
      return blocked;
    },
    set enabled(value) {
      on = value;
      if (value) ensure();
    },
    tap() {
      tone(660, 0, 0.07, 0.035, 'triangle');
    },
    key() {
      noise(0, 0.05, 0.02);
    },
    drop() {
      tone(392, 0, 0.16, 0.05, 'sine');
      tone(587, 0.07, 0.2, 0.04, 'sine');
    },
    read() {
      tone(523, 0, 0.1, 0.03, 'sine');
      tone(784, 0.09, 0.16, 0.03, 'sine');
    },
    warn() {
      tone(311, 0, 0.14, 0.04, 'triangle');
      tone(294, 0.13, 0.2, 0.035, 'triangle');
    },
    fix() {
      tone(784, 0, 0.09, 0.04, 'sine');
      tone(1046, 0.07, 0.14, 0.035, 'sine');
    },
    commit() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.075, 0.3, 0.045, 'sine'));
    },
    undo() {
      [1046, 784, 659, 523].forEach((f, i) => tone(f, i * 0.07, 0.26, 0.04, 'sine'));
    },
    chime() {
      tone(880, 0, 0.5, 0.025, 'sine');
    },
  };
})();

/* ---------------------------------------------------------------- look */

function money(cents) {
  if (cents == null) return '';
  const whole = Math.abs(cents) / 100;
  const text = whole.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (cents < 0 ? '\u2212' : '') + (state.currency || '') + text;
}

function toast(message) {
  const node = $('#toast');
  node.textContent = message;
  node.hidden = false;
  node.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => {
    node.classList.remove('show');
    setTimeout(() => {
      node.hidden = true;
    }, 300);
  }, 2600);
}

function scrollToPanel(sel, block = 'center') {
  const node = typeof sel === 'string' ? $(sel) : sel;
  if (node) node.scrollIntoView({ behavior: state.film ? 'smooth' : 'auto', block });
}

function lit(sel, ms = 1400) {
  const node = typeof sel === 'string' ? $(sel) : sel;
  if (!node) return;
  node.classList.add('lit', 'pulse');
  setTimeout(() => node.classList.remove('lit', 'pulse'), ms);
}

/* ---------------------------------------------------------------- render */

function renderBadges() {
  const d = state.detail;
  if (!d) return;
  const items = [];
  items.push(['Read as', d.encoding === 'windows-1252' ? 'Windows-1252' : d.encoding === 'utf-16' ? 'UTF-16' : 'UTF-8']);
  items.push(['Separated by', d.delimiter]);
  items.push(['Headings', d.hasHeadings ? `on line ${d.headerLine}` : 'none \u2014 worked out from the values']);
  const nameCol = d.columns.find((c) => c.field === 'name');
  if (nameCol && nameCol.swap) items.push(['Names', 'written last name first \u2014 turned round']);
  const kept = d.columns.filter((c) => c.field === 'extra').length;
  if (kept) items.push([`${kept} column${kept > 1 ? 's' : ''}`, 'kept aside, not thrown away']);
  $('#badges').innerHTML = items
    .map(([k, v]) => `<li class="badge"><span>${esc(k)}</span> <b>${esc(v)}</b></li>`)
    .join('');
  $('#fileName').textContent = d.fileName;
  const bits = [`${d.counts.lines} lines`, `${d.width} columns`];
  if (!d.hasHeadings) bits.push('no headings at all');
  $('#fileNote').textContent = bits.join(' \u00b7 ');
}

function renderAdds() {
  const d = state.detail;
  const c = d.counts;
  const rows = [];
  rows.push({ n: c.lines, what: 'lines in the file', cls: '' });
  if (c.heading) rows.push({ n: c.heading, what: 'headings, in the middle of the file too', cls: 'dim', indent: 1 });
  if (c.title) rows.push({ n: c.title, what: 'titles and page numbers', cls: 'dim', indent: 1 });
  if (c.footer) rows.push({ n: c.footer, what: 'totals and other footers', cls: 'dim', indent: 1 });
  if (c.blank) rows.push({ n: c.blank, what: 'blank lines', cls: 'dim', indent: 1 });
  rows.push({ n: c.data, what: 'rows with a customer in them', cls: 'total', indent: 0 });
  rows.push({ n: c.ready, what: 'ready to go in', cls: 'good', indent: 1 });
  rows.push({ n: c.data - c.ready, what: 'waiting to be put right', cls: c.data - c.ready ? 'warn' : 'dim', indent: 1 });

  $('#adds').innerHTML = rows
    .map(
      (r) =>
        `<div class="addrow ${r.cls}" style="padding-left:${10 + (r.indent || 0) * 22}px"><span class="n">${r.n}</span><span class="what">${esc(r.what)}</span><span></span></div>`
    )
    .join('') +
    `<div class="checkline"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 7" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${esc(
      `${c.data} rows with a customer = ${c.ready} ready + ${c.data - c.ready} waiting. Nothing was thrown away.`
    )}</span></div>`;

  renderPreview();
}

function renderPreview() {
  const p = state.detail.preview;
  const say = [];
  if (p.added) say.push(`<b>${p.added}</b> new customer${p.added > 1 ? 's' : ''}`);
  if (p.changed) say.push(`<b>${p.changed}</b> joined somebody already in the book`);
  if (p.waiting) say.push(`<b>${p.waiting}</b> thing${p.waiting > 1 ? 's' : ''} still waiting`);
  const list = say.join(', ');
  let before;
  if (p.added || p.changed) before = `When you put them in: ${list}.`;
  else if (p.alreadyIn && p.waiting) before = `Already in the book: <b>${p.alreadyIn}</b>. ${list}.`;
  else if (p.alreadyIn) before = `Already in the book: <b>${p.alreadyIn}</b>.`;
  else if (p.waiting) before = `Nothing to put in yet: ${list}.`;
  else before = 'Nothing to put in yet.';
  $('#preview').innerHTML = before;
  $('#commitSay').innerHTML = before;
  $('#commitBtn').disabled = !p.added && !p.changed;
  $('#undoBtn').hidden = !state.detail.counts.committed;
}

function renderColumns() {
  const d = state.detail;
  $('#cols').innerHTML = d.columns
    .map((col) => {
      const heading = col.heading || `Column ${col.index + 1}`;
      const options = FIELDS.map(([value, label]) => `<option value="${value}"${value === col.field ? ' selected' : ''}>${esc(label)}</option>`).join('');
      const samples = (col.samples || []).slice(0, 3).map((s) => `<code>${esc(s)}</code>`).join('');
      const notes = [];
      if (col.basis === 'values') notes.push('we worked this out from the values, not from a heading');
      if (col.field === 'extra') notes.push('the book has no place for this, so it is kept with the customer');
      if (col.field === 'name' && !col.sub) notes.push(col.swap ? 'written last name first \u2014 turned round' : 'read as it is written');
      if (col.field === 'mayEmail' && col.negative) notes.push('a mark here means <em>do not</em> email');
      if (col.field === 'since' && (col.samples || []).length && (col.samples || []).every((v) => /^\d{4,6}$/.test(String(v).trim()))) notes.push('the spreadsheet counts these dates from 1900 \u2014 we read the numbers as dates');
      return `<div class="colcard" data-col="${col.index}">
        <div class="chead"><h3>${esc(heading)}</h3><span class="kind">${esc(col.kind || '')}</span></div>
        <div class="to">is <select data-col="${col.index}">${options}</select></div>
        <div class="samples">${samples}</div>
        ${col.field === 'name' && !col.sub ? `<div class="switchrow"><label class="switch"><input type="checkbox" data-swap="${col.index}"${col.swap ? ' checked' : ''}><span class="track"></span></label>written last name first</div>` : ''}
        ${col.field === 'mayEmail' ? `<div class="switchrow"><label class="switch"><input type="checkbox" data-negative="${col.index}"${col.negative ? ' checked' : ''}><span class="track"></span></label>this column marks the ones who would rather not</div>` : ''}
        ${notes.length ? `<p class="note">${notes.join('. ')}.</p>` : ''}
      </div>`;
    })
    .join('');
}

function customerNameFor(line) {
  const record = state.detail.records.find((r) => r.line === line);
  if (!record) return `line ${line}`;
  return record.label || `line ${line}`;
}

function renderWaiting() {
  const d = state.detail;
  const groups = new Map();
  for (const record of d.records) {
    for (const problem of record.problems) {
      const key = `${problem.field}|${problem.kind || problem.field}`;
      if (!groups.has(key)) groups.set(key, { field: problem.field, kind: problem.kind || problem.field, reason: problem.reason, lines: [] });
      groups.get(key).lines.push(record.line);
    }
  }
  $('#waitingCount').textContent = d.waiting.length ? `${d.waiting.length} to put right` : '';
  $('#waitingCount').className = `pill ${d.waiting.length ? 'alert' : 'moss'}`;
  $('#waitingNote').textContent = d.waiting.length
    ? 'These rows are not in the book yet. The rest do not have to wait for them.'
    : 'Every row in this file can come in.';

  if (!groups.size) {
    $('#waiting').innerHTML = '<div class="allgood">Nothing is waiting. Every row in this file can come in.</div>';
    return;
  }

  $('#waiting').innerHTML = [...groups.values()]
    .map((g) => {
      const title = GROUP_TITLE[g.kind] || g.field;
      const raws = g.lines.map((line) => {
        const record = d.records.find((r) => r.line === line);
        const key = g.field.startsWith('extra:') ? g.field : g.field;
        return (record.raw[key] ?? '').toString();
      });
      const same = raws.length > 1 && raws[0] !== '' && raws.every((v) => v === raws[0]);
      const needsAt = g.kind === 'email' && raws.some((v) => /@@/.test(v) || /\s+at\s+/i.test(v));
      const tools = [];
      if (needsAt) tools.push(`<button class="gtool primary" data-bulk="at" data-field="${esc(g.field)}" data-lines="${g.lines.join(',')}">Put the @ back in all ${g.lines.length}</button>`);
      tools.push(`<button class="gtool" data-bulk="clear" data-field="${esc(g.field)}" data-lines="${g.lines.join(',')}">Leave this blank for all ${g.lines.length}</button>`);
      const bulk = same
        ? `<div class="gbulk"><input type="text" data-bulkinput data-field="${esc(g.field)}" data-lines="${g.lines.join(',')}" placeholder="all ${g.lines.length} of them read ${esc(raws[0])}"><button class="gtool primary" data-bulkset="1" data-field="${esc(g.field)}" data-lines="${g.lines.join(',')}">Put this in all ${g.lines.length}</button></div>`
        : '';
      const rows = g.lines
        .map((line) => {
          const record = d.records.find((r) => r.line === line);
          const raw = (record.raw[g.field] ?? '').toString();
          const problem = record.problems.find((p) => p.field === g.field);
          const placeholder = g.kind === 'contact' ? 'an email or a phone number' : g.kind === 'date' ? 'YYYY-MM-DD' : g.kind === 'money' ? 'the amount' : 'type it right';
          return `<div class="fixrow${record.ready ? ' done' : ''}" data-line="${line}">
            <div class="who"><b>${esc(customerNameFor(line))}</b><span class="was">${esc(raw || 'nothing here')}</span></div>
            <div class="inputs"><input type="text" value="" placeholder="${esc(placeholder)}" data-fix="${line}" data-field="${esc(g.field)}" aria-label="${esc(problem ? problem.reason : '')}"><button class="ok" data-fixbtn="${line}" data-field="${esc(g.field)}">Put it right</button></div>
          </div>`;
        })
        .join('');
      return `<details class="wgroup" data-group="${esc(g.kind)}" open>
        <summary><span class="gtitle">${esc(title)}</span><span class="gcount">${g.lines.length} row${g.lines.length > 1 ? 's' : ''}</span></summary>
        <div class="gbody">
          <p class="greason">${esc(g.reason)}</p>
          <div class="gtools">${tools.join('')}</div>
          ${bulk}
          ${rows}
        </div>
      </details>`;
    })
    .join('');
}

function renderBook() {
  const term = ($('#search').value || '').trim().toLowerCase();
  const all = state.book;
  const shown = term
    ? all.filter((c) => [c.name, c.email, c.phone, c.city, c.street, c.postcode].filter(Boolean).join(' ').toLowerCase().includes(term))
    : all;
  const limit = 250;
  const slice = shown.slice(0, limit);
  $('#bookCount').textContent = `${all.length} in the book`;
  $('#emptyBook').hidden = all.length > 0;
  $('#bookTable').querySelector('tbody').innerHTML = slice
    .map((c) => {
      const extras = Object.entries(c.extra || {})
        .map(([k, v]) => `<span class="chip" title="${esc(k)}: ${esc(v)}">${esc(k)}</span>`)
        .join('');
      const may = c.mayEmail === true ? '<span class="yes">yes</span>' : c.mayEmail === false ? '<span class="dont">no</span>' : '<span class="no">not said</span>';
      return `<tr><td class="name">${esc(c.name)}</td><td><span class="mono">${esc(c.email || '')}</span></td><td><span class="mono">${esc(c.phone || '')}</span></td><td>${esc(c.city || '')}</td><td><span class="mono">${esc(c.since || '')}</span></td><td class="owe${c.owesCents < 0 ? ' neg' : ''}">${c.owesCents == null ? '' : esc(money(c.owesCents))}</td><td>${may}</td><td>${extras}</td></tr>`;
    })
    .join('');
  const note = $('#bookNote');
  note.hidden = shown.length <= limit;
  note.textContent = `showing ${limit} of ${shown.length} \u2014 look for somebody to see the rest`;
}

function bumpTally() {
  const node = $('#tallyNum');
  node.textContent = String(state.book.length);
  node.classList.remove('bump');
  void node.offsetWidth;
  node.classList.add('bump');
}

async function refreshBook() {
  state.book = await api('/api/customers');
  bumpTally();
  renderBook();
}

async function loadImport(id) {
  state.detail = await api(`/api/imports/${id}/detail`);
  state.currency = findCurrency(state.detail);
  $('#dropzone').hidden = true;
  for (const sel of ['#filePanel', '#addsPanel', '#columnsPanel', '#waitingPanel', '#commitBar', '#bookPanel']) $(sel).hidden = false;
  renderBadges();
  renderAdds();
  renderColumns();
  renderWaiting();
  renderPreview();
}

function findCurrency(d) {
  for (const col of d.columns) {
    if (col.field !== 'owesCents') continue;
    for (const sample of col.samples || []) {
      const m = /[$\u20ac\u00a3]/.exec(sample);
      if (m) return m[0];
    }
  }
  return '';
}

/* ---------------------------------------------------------------- actions */

async function upload(file) {
  const buffer = await file.arrayBuffer();
  const { id } = await api(`/api/imports?name=${encodeURIComponent(file.name)}`, { method: 'POST', body: buffer });
  await loadImport(id);
  await refreshBook();
  sound.read();
  return id;
}

async function patchRow(line, field, value) {
  await api(`/api/imports/${state.detail.id}/rows/${line}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ [field]: value }) });
  await loadImport(state.detail.id);
  sound.fix();
}

async function bulkRepair(field, lines, repair) {
  await api(`/api/imports/${state.detail.id}/repair`, json({ field, lines: lines.map(Number), repair }));
  await loadImport(state.detail.id);
  sound.fix();
}

async function remapColumn(index, field) {
  await api(`/api/imports/${state.detail.id}/columns/${index}`, json({ field }));
  await loadImport(state.detail.id);
  sound.tap();
}

async function commit() {
  const result = await api(`/api/imports/${state.detail.id}/commit`, { method: 'POST' });
  await refreshBook();
  await loadImport(state.detail.id);
  sound.commit();
  const bits = [];
  if (result.added) bits.push(`${result.added} new`);
  if (result.changed) bits.push(`${result.changed} joined somebody already there`);
  if (result.waiting) bits.push(`${result.waiting} still waiting`);
  toast(bits.length ? `In the book: ${bits.join(', ')}.` : 'Nothing to put in.');
  return result;
}

async function undo() {
  const result = await api(`/api/imports/${state.detail.id}/undo`, { method: 'POST' });
  await refreshBook();
  await loadImport(state.detail.id);
  sound.undo();
  toast(`Taken back: ${result.removed} gone, ${result.restored} as they were.`);
  return result;
}

async function reset() {
  await api('/api/reset', { method: 'POST' });
  state.detail = null;
  $('#dropzone').hidden = false;
  for (const sel of ['#filePanel', '#addsPanel', '#columnsPanel', '#waitingPanel', '#commitBar', '#bookPanel']) $(sel).hidden = true;
  await refreshBook();
}

/* ---------------------------------------------------------------- wiring */

function wire() {
  const zone = $('#dropzone');
  const input = $('#fileInput');

  zone.addEventListener('click', (event) => {
    if (event.target.id === 'pickBtn') return;
    input.click();
  });
  $('#pickBtn').addEventListener('click', (event) => {
    event.stopPropagation();
    input.click();
  });
  input.addEventListener('change', () => {
    if (input.files && input.files[0]) upload(input.files[0]);
  });
  for (const kind of ['dragenter', 'dragover']) {
    zone.addEventListener(kind, (event) => {
      event.preventDefault();
      zone.classList.add('over');
    });
  }
  for (const kind of ['dragleave', 'drop']) {
    zone.addEventListener(kind, (event) => {
      event.preventDefault();
      zone.classList.remove('over');
    });
  }
  zone.addEventListener('drop', (event) => {
    const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (file) upload(file);
  });
  $('#anotherBtn').addEventListener('click', reset);

  $('#commitBtn').addEventListener('click', commit);
  $('#undoBtn').addEventListener('click', undo);
  $('#search').addEventListener('input', renderBook);

  $('#cols').addEventListener('change', async (event) => {
    const select = event.target.closest('select[data-col]');
    if (select) {
      await remapColumn(Number(select.dataset.col), select.value);
      return;
    }
    const swap = event.target.closest('input[data-swap]');
    if (swap) {
      await api(`/api/imports/${state.detail.id}/columns/${swap.dataset.swap}`, json({ field: 'name', swap: swap.checked }));
      await loadImport(state.detail.id);
      sound.tap();
      return;
    }
    const negative = event.target.closest('input[data-negative]');
    if (negative) {
      await api(`/api/imports/${state.detail.id}/columns/${negative.dataset.negative}`, json({ field: 'mayEmail', negative: negative.checked }));
      await loadImport(state.detail.id);
      sound.tap();
    }
  });

  $('#waiting').addEventListener('click', async (event) => {
    const bulk = event.target.closest('button[data-bulk]');
    if (bulk) {
      await bulkRepair(bulk.dataset.field, bulk.dataset.lines.split(','), bulk.dataset.bulk);
      lit(`.wgroup[data-group="${bulk.closest('.wgroup').dataset.group}"]`, 900);
      return;
    }
    const bulkSet = event.target.closest('button[data-bulkset]');
    if (bulkSet) {
      const group = bulkSet.closest('.wgroup');
      const field = bulkSet.dataset.field;
      const lines = bulkSet.dataset.lines.split(',').map(Number);
      const value = $('[data-bulkinput]', group).value;
      for (const line of lines) await patchRow(line, field, value);
      toast(`Put that in all ${lines.length}.`);
      return;
    }
    const fixBtn = event.target.closest('button[data-fixbtn]');
    if (fixBtn) {
      const line = Number(fixBtn.dataset.fixbtn);
      const field = fixBtn.dataset.field;
      const value = $(`input[data-fix="${line}"]`).value;
      if (!value.trim()) {
        toast('Type what it should say first.');
        return;
      }
      await patchRow(line, field === 'contact' ? (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? 'email' : 'phone') : field, value);
    }
  });
  $('#waiting').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    const input = event.target.closest('input[data-fix]');
    if (!input) return;
    const line = Number(input.dataset.fix);
    const field = input.dataset.field;
    const value = input.value;
    if (!value.trim()) return;
    patchRow(line, field === 'contact' ? (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? 'email' : 'phone') : field, value);
  });

  const soundBtn = $('#soundBtn');
  soundBtn.addEventListener('click', () => {
    const on = soundBtn.getAttribute('aria-pressed') !== 'true';
    soundBtn.setAttribute('aria-pressed', String(on));
    sound.enabled = on;
    if (on) sound.tap();
  });

  window.addEventListener('pointerdown', () => sound.ensure(), { once: true });
}

window.FX = {
  state,
  api,
  upload,
  loadImport,
  refreshBook,
  commit,
  undo,
  reset,
  patchRow,
  bulkRepair,
  remapColumn,
  toast,
  scrollTo: scrollToPanel,
  lit,
  sound,
  get ready() {
    return ready;
  },
};

let ready = false;

async function boot() {
  wire();
  await refreshBook();
  ready = true;
  document.dispatchEvent(new Event('fx:ready'));
}

boot();