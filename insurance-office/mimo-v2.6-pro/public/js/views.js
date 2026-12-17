/* Page views. Everything here renders into #main and talks to /api. */

const APP_TODAY = '2026-12-01';
const LOSS_NAMES = {
  FIR: 'Fire, smoke and lightning', STM: 'Wind and storm', WTR: 'Water from inside',
  FRZ: 'Frozen pipes', FLD: 'Water from outside', THF: 'Theft and break-ins',
  LIA: 'Harm to other people or their things', COL: 'Collision', GLS: 'Glass',
  ANM: 'Animals', WTH: 'Hail and weather', SNK: 'Sinking and taking on water', ICE: 'Ice and winter lay-up',
};
const PRODUCT_NAMES = { HOME: 'Home', CAR: 'Car', BOAT: 'Boat' };
const ROLES_DESC = {
  INTAKE: 'Intake', ADJUSTER: 'Adjuster', SUPERVISOR: 'Supervisor', AUDITOR: 'Auditor',
};

/* ===================================================================== */
/*  Sign in                                                              */
/* ===================================================================== */
function viewSignin() {
  const main = clear($('#main'));
  $('#topnav').style.display = 'none';
  const wrap = h('div', { class: 'signin-wrap' },
    h('div', { class: 'signin-hero' },
      h('div', { class: 'logo' }, 'H'),
      h('h1', null, 'Harbor & Pine'),
      h('p', null, 'Claims, policies and money for the families around the lake. Pick your name to start.'),
    ),
  );
  const groups = [
    ['North Shore office', p => p.team === 'North Shore'],
    ['South Shore office', p => p.team === 'South Shore'],
    ['Harbor office', p => p.team === 'Harbor'],
    ['Intake — calls and emails', p => p.role === 'INTAKE'],
    ['Audit — read only', p => p.role === 'AUDITOR'],
  ];
  const people = App.people;
  for (const [label, pred] of groups) {
    const list = people.filter(pred);
    if (!list.length) continue;
    wrap.append(h('div', { class: 'team-block' }, h('h2', null, label),
      h('div', { class: 'people-grid' }, list.map(p =>
        h('div', {
          class: 'person' + (p.left ? ' left-person' : ''), tabindex: 0,
          onclick: () => App.signIn(p.id),
          onkeydown: e => { if (e.key === 'Enter') App.signIn(p.id); },
        },
          h('div', { class: 'av' }, initials(p.name)),
          h('div', null,
            h('div', { class: 'nm' }, p.name, p.left ? h('span', { class: 'muted' }, ' · left') : null),
            h('div', { class: 'rl' }, ROLES_DESC[p.role] + (p.team ? ' · ' + p.team : '')),
            p.paysUpToCents != null ? h('div', { class: 'limit num' }, 'pays up to ' + fmtMoney(p.paysUpToCents)) : null,
          ),
        )))));
  }
  main.append(wrap);
}

/* ===================================================================== */
/*  Morning                                                              */
/* ===================================================================== */
async function viewMorning() {
  const main = clear($('#main'));
  const me = App.user;
  main.append(pageHead(
    me.role === 'INTAKE' ? 'Good morning — here is what is coming in'
      : me.role === 'SUPERVISOR' ? `Good morning, ${me.name.split(' ')[0]} — ${me.team}`
      : me.role === 'AUDITOR' ? 'What the book looks like today'
      : `Good morning, ${me.name.split(' ')[0]}`,
    `${fmtDate(APP_TODAY)} · ${ROLES_DESC[me.role]}${me.team ? ' · ' + me.team : ''}`,
    h('button', { class: 'btn secondary', onclick: () => go('/claims') }, 'All claims  /'),
  ));
  const load = h('div', { class: 'progressline' }, h('div', { class: 'go' }));
  main.append(load);
  let data;
  try { data = await API.get('/api/overview'); } catch (e) { main.append(flag('bad', '!', e.message)); return; }
  load.remove();

  const r = data.report;
  const canSeeMoney = me.role !== 'INTAKE';

  /* the three things that can't wait */
  const urgent = [];
  for (const w of data.waiting.slice(0, 3)) {
    urgent.push({
      kind: 'A payment is waiting for your signature', tone: 'hot',
      text: `${fmtMoney(w.amountCents)} to ${w.payee} on claim ${w.claim}, entered by ${personName(w.enteredBy)} on ${fmtDate(w.date)}.`,
      cta: 'Open claim', act: () => go('/claim/' + w.claim),
    });
  }
  for (const o of data.overdueList.slice(0, 3 - urgent.length + 1)) {
    urgent.push({
      kind: `Nothing has happened for ${daysAgo(o.lastActivity)} days`, tone: daysAgo(o.lastActivity) > 60 ? 'hot' : 'warn',
      text: `Claim ${o.id} · ${LOSS_NAMES[o.loss]} on ${fmtDate(o.lossDate || o.reported)} · ${o.adjuster ? personName(o.adjuster) : 'unassigned'}. Last thing done ${agoLabel(o.lastActivity)}.`,
      cta: 'Open claim', act: () => go('/claim/' + o.id),
    });
  }
  if (me.role === 'INTAKE') {
    const news = await API.get('/api/claims?view=all&status=new&size=5').catch(() => ({ rows: [] }));
    urgent.length = 0;
    for (const c of news.rows.slice(0, 3)) {
      urgent.push({
        kind: 'New claim to hand on', tone: 'warn',
        text: `Claim ${c.id} · ${c.customer} · ${LOSS_NAMES[c.loss]} · reported ${fmtDate(c.reported)}.`,
        cta: 'Open claim', act: () => go('/claim/' + c.id),
      });
    }
    if (!urgent.length) urgent.push({ kind: 'Every claim is with somebody', tone: 'ok', text: 'Nothing is waiting to be handed on. Take the next call.', cta: 'Find a customer', act: () => go('/customers') });
  }

  const grid = h('div', { class: 'stat-row' },
    stat('Open claims', r.openClaims, me.role === 'SUPERVISOR' ? 'in your office' : me.role === 'AUDITOR' ? 'everywhere' : 'on your desk', 'hot', () => go('/claims?status=new,open,decided')),
    canSeeMoney ? stat('Set aside', fmtMoney0(r.openReserveCents), 'for what is still to be paid', 'warn', () => go('/numbers')) : stat('Overdue', r.overdueClaims, 'nothing for 30+ days', 'hot', () => go('/claims?overdue=1')),
    canSeeMoney ? stat('Paid out', fmtMoney0(r.paidCents), 'less what came back', 'ok', () => go('/numbers')) : stat('Customers', '2,400', 'on the books', 'ok', () => go('/customers')),
    canSeeMoney ? stat('Overdue', r.overdueClaims, 'nothing for 30+ days', 'hot', () => go('/claims?overdue=1')) : stat('Policies', '3,950', 'running and lapsed', 'ok', () => go('/policies')),
  );
  main.append(grid);

  const urgentPanel = h('div', { class: 'panel' },
    h('div', { class: 'panel-h' }, 'What can\u2019t wait',
      h('div', { class: 'right' }, h('span', { class: 'muted' }, 'the three that come first'))),
    h('div', { class: 'panel-body', style: { padding: '4px 0' } },
      urgent.length ? urgent.map(u =>
        h('div', {
          class: 'note', style: { cursor: 'pointer' }, onclick: u.act,
        },
          h('div', { class: 'who', style: { background: u.tone === 'hot' ? 'var(--bad)' : u.tone === 'warn' ? 'var(--warn)' : 'var(--ok)' } }, '!'),
          h('div', { class: 'body' },
            h('div', { class: 'byline' }, h('b', null, u.kind)),
            h('div', { class: 'txt' }, u.text),
          ),
          h('div', null, h('button', { class: 'btn sm secondary', onclick: e => { e.stopPropagation(); u.act(); } }, u.cta)),
        )) : h('div', { class: 'empty' }, h('div', { class: 'big' }, 'Nothing is on fire.'), 'Nothing has been sitting untouched.'),
    ));
  main.append(urgentPanel);

  /* role-specific lower half */
  if (me.role === 'SUPERVISOR') {
    const bd = await API.get('/api/report/breakdown').catch(() => null);
    const loadRows = (bd && bd.byAdjuster || []).slice(0, 8);
    const maxClaims = Math.max(1, ...loadRows.map(x => x.claims));
    main.append(h('div', { class: 'two-col', style: { 'margin-top': '14px' } },
      h('div', { class: 'panel' },
        h('div', { class: 'panel-h' }, 'Who is holding what', h('div', { class: 'right' },
          h('button', { class: 'btn sm secondary', onclick: () => go('/people') }, 'Whole team'))),
        h('div', { class: 'panel-body' },
          loadRows.map(row => h('div', {
            class: 'bar-row click', onclick: () => go('/claims?view=team&adjuster=' + encodeURIComponent(row.bucket)),
          },
            h('div', null, row.bucket === '(unassigned)' ? 'Unassigned' : personName(row.bucket)),
            h('div', { class: 'track' }, h('div', { class: 'fill' + (row.bucket === '(unassigned)' ? ' bad' : ''), style: { width: (row.claims / maxClaims * 100) + '%' } })),
            h('div', { class: 'amt num' }, row.claims + ' open'),
          )),
        )),
      h('div', { class: 'panel' },
        h('div', { class: 'panel-h' }, 'Waiting for a second signature'),
        h('div', { class: 'panel-body', style: { padding: '4px 0' } },
          data.waiting.length ? data.waiting.map(w => h('div', {
            class: 'note', style: { cursor: 'pointer' }, onclick: () => go('/claim/' + w.claim),
          },
            h('div', { class: 'who', style: { background: 'var(--wait)' } }, '$'),
            h('div', { class: 'body' },
              h('div', { class: 'byline' }, h('b', null, fmtMoney(w.amountCents)), ' to ', w.payee, ' · claim ', w.claim),
              h('div', { class: 'txt' }, `entered by ${personName(w.enteredBy)} on ${fmtDate(w.date)}`),
            ),
            h('div', null, h('button', { class: 'btn sm good', onclick: async e => {
              e.stopPropagation();
              try { await API.post('/api/payments/' + w.id + '/approve'); toast('Signed. The payment has gone out.', 'ok'); App.render(); }
              catch (err) { toast(err.message, 'err'); }
            } }, 'Sign')),
          )) : h('div', { class: 'empty' }, 'Nothing is waiting for you.'),
        )),
    ));
    if (data.withLeft.length) {
      main.append(h('div', { class: 'panel', style: { 'margin-top': '14px' } },
        h('div', { class: 'panel-h' }, 'Still with somebody who has left'),
        h('div', { class: 'panel-body' }, h('div', { class: 'flag warn' }, h('span', { class: 'ic' }, '⚑'),
          h('div', null, h('b', null, data.withLeft.length + ' open claims'), ' are still named for Walt Fenner, who left on 14 Aug 2026. ',
          h('button', { class: 'btn sm secondary', style: { 'margin-left': '6px' }, onclick: () => go('/claims?view=team&adjuster=wfenner&status=new,open,decided') }, 'Move them'))))));
    }
  } else if (me.role === 'INTAKE') {
    main.append(h('div', { class: 'two-col', style: { 'margin-top': '14px' } },
      h('div', { class: 'panel' },
        h('div', { class: 'panel-h' }, 'Find who is calling'),
        h('div', { class: 'panel-body' },
          h('p', { class: 'muted', style: { 'margin-top': '0' } }, 'Half a name, a town, or the last four digits of a policy card. Then open their claim.'),
          quickFindBox(),
        )),
      h('div', { class: 'panel' },
        h('div', { class: 'panel-h' }, 'Open a new claim'),
        h('div', { class: 'panel-body' },
          h('p', { class: 'muted', style: { 'margin-top': '0' } }, 'Call or email: find the policy first, then write down what happened.'),
          h('button', { class: 'btn', onclick: () => go('/claims?new=1') }, 'Open a claim'),
        )),
    ));
  } else if (me.role === 'ADJUSTER') {
    const mine = await API.get('/api/claims?view=mine&status=new,open,decided&sort=lastActivity&dir=asc&size=8').catch(() => ({ rows: [] }));
    main.append(h('div', { class: 'panel', style: { 'margin-top': '14px' } },
      h('div', { class: 'panel-h' }, 'Your desk, oldest news first',
        h('div', { class: 'right' }, h('button', { class: 'btn sm secondary', onclick: () => go('/claims') }, 'All my claims'))),
      claimsTable(mine.rows, { compact: true, onOpen: c => go('/claim/' + c.id) })));
  } else {
    main.append(h('div', { class: 'panel', style: { 'margin-top': '14px' } },
      h('div', { class: 'panel-h' }, 'Where to look',
        h('div', { class: 'right' }, h('button', { class: 'btn sm secondary', onclick: () => go('/exceptions') }, 'Data issues from the old system'))),
      h('div', { class: 'panel-body' },
        h('div', { class: 'three-col' },
          h('div', null, h('div', { class: 'muted' }, 'The book'), h('div', { style: { fontSize: '15px', fontWeight: '600' } }, 'Every claim, policy, note and payment from 2004 on.'),
            h('button', { class: 'btn sm secondary', style: { 'margin-top': '8px' }, onclick: () => go('/claims') }, 'Claims')),
          h('div', null, h('div', { class: 'muted' }, 'The numbers'), h('div', { style: { fontSize: '15px', fontWeight: '600' } }, 'What is open, what is set aside, what has gone out.'),
            h('button', { class: 'btn sm secondary', style: { 'margin-top': '8px' }, onclick: () => go('/numbers') }, 'Numbers')),
          h('div', null, h('div', { class: 'muted' }, 'What we fixed'), h('div', { style: { fontSize: '15px', fontWeight: '600' } }, 'Where the old extract was wrong, and what we did.'),
            h('button', { class: 'btn sm secondary', style: { 'margin-top': '8px' }, onclick: () => go('/exceptions') }, 'Data issues')),
        ))));
  }
}

function stat(label, val, sub, tone, onClick) {
  return h('div', { class: 'stat ' + (tone || ''), onclick: onClick, tabindex: 0, onkeydown: e => { if (e.key === 'Enter') onClick(); } },
    h('div', { class: 'bar' }),
    h('div', { class: 'lbl' }, label),
    h('div', { class: 'val' }, val),
    sub ? h('div', { class: 'sub' }, sub) : null);
}

function quickFindBox() {
  const input = h('input', { type: 'search', placeholder: 'Name, town, phone, or last four of a policy…' });
  const results = h('div', null);
  const run = debounce(async () => {
    clear(results);
    const q = input.value.trim();
    if (q.length < 2) return;
    const data = await API.get('/api/customers?q=' + encodeURIComponent(q) + '&size=6');
    for (const c of data.rows) {
      results.append(h('div', {
        class: 'note', style: { cursor: 'pointer', padding: '8px 4px' },
        onclick: () => go('/customer/' + c.customer),
      },
        h('div', { class: 'who' }, initials(c.name)),
        h('div', { class: 'body' },
          h('div', { class: 'txt' }, h('b', null, c.name), ' · ', c.town),
          h('div', { class: 'byline' }, c.customer, ' · ', c.npol, ' policies · ', c.ncl, ' claims'),
        )));
    }
    if (!data.rows.length) results.append(h('div', { class: 'empty' }, 'Nothing with that in it.'));
  }, 160);
  input.addEventListener('input', run);
  return h('div', null,
    h('div', { class: 'search', style: { width: '100%' } }, h('span', { class: 'icon' }, '⌕'), input),
    h('div', { style: { 'margin-top': '8px' } }, results));
}

/* ===================================================================== */
/*  Claims list                                                          */
/* ===================================================================== */
const listState = {
  q: '', status: '', adjuster: '', office: '', product: '', loss: '', from: '', to: '',
  overdue: '', waiting: '', uncovered: '', view: '', sort: 'lastActivity', dir: 'desc', page: 1, size: 100,
  selected: new Set(), focus: 0, rows: [],
};

function listParams() {
  const p = new URLSearchParams();
  for (const k of ['q', 'status', 'adjuster', 'office', 'product', 'loss', 'from', 'to', 'overdue', 'waiting', 'uncovered', 'view', 'sort', 'dir']) {
    if (listState[k]) p.set(k, listState[k]);
  }
  p.set('page', listState.page); p.set('size', listState.size);
  return p;
}

async function viewClaims(params) {
  const main = clear($('#main'));
  if (params) {
    for (const k of ['q', 'status', 'adjuster', 'office', 'product', 'loss', 'from', 'to', 'overdue', 'waiting', 'uncovered', 'view', 'sort', 'dir', 'page']) {
      if (params.has(k)) listState[k] = params.get(k);
      else if (k !== 'sort' && k !== 'dir' && k !== 'page') listState[k] = '';
    }
    listState.page = parseInt(params.get('page') || '1', 10) || 1;
    listState.selected.clear();
    if (params.get('new') === '1') { setTimeout(() => openNewClaimModal(), 30); }
  }
  const me = App.user;

  main.append(pageHead('Claims', 'Search, filter, work in bulk. Press / to search, arrows to move, Enter to open.',
    h('button', { class: 'btn secondary', onclick: exportCurrent }, 'Export these rows'),
    me.role === 'INTAKE' ? h('button', { class: 'btn', onclick: () => openNewClaimModal() }, 'Open a claim') : null));

  /* saved filters */
  const saved = loadSavedFilters();
  const savedRow = h('div', { class: 'saved-filters' },
    h('span', { class: 'muted', style: { fontSize: '11px' } }, 'Saved:'),
    saved.length ? saved.map(f => h('button', {
      class: 'chipbtn', title: 'Click to use, ctrl-click to delete',
      onclick: e => {
        if (e.ctrlKey || e.metaKey) {
          saveSavedFilters(saved.filter(x => x.name !== f.name)); App.render();
        } else {
          Object.assign(listState, f.params, { page: 1, selected: new Set() }); App.render();
        }
      },
    }, f.name)) : h('span', { class: 'muted', style: { fontSize: '11px' } }, 'none yet — set some filters, then press “Save this view”'),
    h('button', {
      class: 'chipbtn', onclick: () => {
        const name = prompt('Name for this view:');
        if (!name) return;
        const params = {}; for (const k of ['q', 'status', 'adjuster', 'office', 'product', 'loss', 'from', 'to', 'overdue', 'waiting', 'uncovered', 'view', 'sort', 'dir']) params[k] = listState[k];
        saved.push({ name, params }); saveSavedFilters(saved); App.render();
      }
    }, '＋ Save this view'),
  );

  const filterBar = h('div', { class: 'filterbar' },
    h('div', { class: 'search' }, h('span', { class: 'icon' }, '⌕'),
      h('input', {
        type: 'search', placeholder: 'Half a claim number, name, place, policy last four… (/)', value: listState.q,
        oninput: debounce(e => { listState.q = e.target.value; listState.page = 1; renderClaimRows(); }, 180),
      })),
    sel('status', 'Status', [['', 'Any'], ['new', 'New'], ['open', 'Open'], ['decided', 'Decided'], ['closed', 'Closed'], ['new,open,decided', 'Not closed']], listState.status),
    me.role !== 'INTAKE' ? sel('adjuster', 'Adjuster', [['', 'Anyone'], ['none', 'Unassigned'], ...(App.people.filter(p => p.role === 'ADJUSTER').map(p => [p.login, p.name + (p.left ? ' (left)' : '')]))], listState.adjuster) : sel('adjuster', 'Adjuster', [['', 'Anyone'], ['none', 'Unassigned'], ...(App.people.filter(p => p.role === 'ADJUSTER').map(p => [p.login, p.name]))], listState.adjuster),
    sel('office', 'Office', [['', 'All'], ['North Shore', 'North Shore'], ['South Shore', 'South Shore'], ['Harbor', 'Harbor']], listState.office),
    sel('product', 'Product', [['', 'All'], ['HOME', 'Home'], ['CAR', 'Car'], ['BOAT', 'Boat']], listState.product),
    sel('loss', 'Loss', [['', 'All'], ...Object.entries(LOSS_NAMES).map(([k, v]) => [k, k + ' — ' + v])], listState.loss),
    h('input', { type: 'date', value: listState.from, title: 'Reported from', onchange: e => { listState.from = e.target.value; listState.page = 1; renderClaimRows(); } }),
    h('input', { type: 'date', value: listState.to, title: 'Reported to', onchange: e => { listState.to = e.target.value; listState.page = 1; renderClaimRows(); } }),
    toggleChip('overdue', 'Overdue', listState.overdue),
    toggleChip('waiting', 'Needs a signature', listState.waiting),
    toggleChip('uncovered', 'Not covered', listState.uncovered),
    h('button', {
      class: 'chipbtn', onclick: () => {
        Object.assign(listState, { q: '', status: '', adjuster: '', office: '', product: '', loss: '', from: '', to: '', overdue: '', waiting: '', uncovered: '', page: 1 });
        App.render();
      }
    }, 'Clear'),
    h('div', { class: 'spacer' }),
    savedRow,
  );

  const tableWrap = h('div', { id: 'claim-table' });
  main.append(filterBar, h('div', { class: 'panel', style: { 'border-radius': '0 0 7px 7px' } }, tableWrap));
  await renderClaimRows(tableWrap);
}

function sel(key, label, options, value) {
  return h('select', {
    title: label, onchange: e => { listState[key] = e.target.value; listState.page = 1; renderClaimRows(); },
  }, options.map(([v, t]) => h('option', { value: v, selected: v === value }, t)));
}
function toggleChip(key, label, value) {
  return h('button', {
    class: 'chipbtn' + (value ? ' on' : ''), onclick: e => {
      listState[key] = listState[key] ? '' : '1'; listState.page = 1; App.render();
    },
  }, label);
}

async function renderClaimRows(existingWrap) {
  const wrap = existingWrap || $('#claim-table');
  if (!wrap) return;
  clear(wrap);
  wrap.append(h('div', { class: 'progressline' }, h('div', { class: 'go' })));
  let data;
  try { data = await API.get('/api/claims?' + listParams().toString()); } catch (e) {
    clear(wrap); wrap.append(flag('bad', '!', e.message)); return;
  }
  listState.rows = data.rows;
  clear(wrap);

  if (listState.selected.size) {
    wrap.append(h('div', { class: 'bulkbar' },
      h('b', null, listState.selected.size + ' selected'),
      h('button', { class: 'btn sm', onclick: () => bulkModal('adjusterId', 'Give to…', App.people.filter(p => p.role === 'ADJUSTER' && !p.left).map(p => [p.login, p.name])) }, 'Give to'),
      h('button', { class: 'btn sm', onclick: () => bulkModal('status', 'Mark as…', [['open', 'Open'], ['decided', 'Decided'], ['closed', 'Closed']]) }, 'Mark as'),
      h('button', { class: 'btn sm', onclick: () => bulkReserveModal() }, 'Set money aside'),
      h('button', { class: 'btn sm', onclick: exportCurrent }, 'Export'),
      h('div', { class: 'spacer' }),
      h('button', { class: 'btn sm', onclick: () => { listState.selected.clear(); renderClaimRows(); } }, 'Clear selection'),
    ));
  }

  const cols = [
    ['', ''],
    ['id', 'Claim'], ['status', 'Status'], ['loss', 'Loss'], ['lossDate', 'Loss date'],
    ['reported', 'Reported'], ['lastActivity', 'Last thing'], ['customer', 'Customer'],
    ['adjusterId', 'Adjuster'], ['reserveCents', 'Set aside'], ['paidCents', 'Paid'], ['office', 'Office'],
  ];
  const sortArrow = k => listState.sort === k ? h('span', { class: 'arr' }, listState.dir === 'asc' ? '▲' : '▼') : null;
  const table = h('table', { class: 'tbl' },
    h('thead', null, h('tr', null,
      h('th', { style: { width: '30px', cursor: 'default' } }, h('input', {
        type: 'checkbox', title: 'Select all on this page',
        onchange: e => {
          if (e.target.checked) listState.rows.forEach(r => listState.selected.add(r.id));
          else listState.rows.forEach(r => listState.selected.delete(r.id));
          renderClaimRows();
        },
        checked: listState.rows.length > 0 && listState.rows.every(r => listState.selected.has(r.id)),
      })),
      cols.slice(1).map(([k, t]) => k ? h('th', {
        class: listState.sort === k ? 'sorted' : '', onclick: () => {
          if (listState.sort === k) listState.dir = listState.dir === 'asc' ? 'desc' : 'asc';
          else { listState.sort = k; listState.dir = 'asc'; }
          renderClaimRows();
        },
      }, t, sortArrow(k)) : h('th', null, t)),
    )),
    h('tbody', null, data.rows.map((r, i) => claimRow(r, i))),
  );
  wrap.append(h('div', { class: 'tbl-wrap', style: { 'max-height': 'calc(100vh - 320px)' } }, table));
  const totalPages = Math.max(1, Math.ceil(data.total / data.size));
  wrap.append(h('div', { class: 'tbl-foot' },
    h('span', { class: 'num' }, data.total.toLocaleString('en-US'), ' claims'),
    h('span', { class: 'muted' }, '· page ', listState.page, ' of ', totalPages),
    h('div', { class: 'spacer' }),
    h('button', { class: 'btn sm secondary', disabled: listState.page <= 1, onclick: () => { listState.page--; renderClaimRows(); } }, '← Prev'),
    h('button', { class: 'btn sm secondary', disabled: listState.page >= totalPages, onclick: () => { listState.page++; renderClaimRows(); } }, 'Next →'),
    h('span', { class: 'muted' }, 'Enter opens · x selects'),
  ));
}

function claimRow(r, i) {
  const overdue = r.status !== 'closed' && daysAgo(r.lastActivity) > 30;
  return h('tr', {
    class: (listState.selected.has(r.id) ? 'sel ' : '') + (i === listState.focus ? 'focus ' : '') + (overdue ? 'attention' : ''),
    dataset: { id: r.id, idx: i },
    onclick: () => go('/claim/' + r.id),
  },
    h('td', { onclick: e => { e.stopPropagation(); listState.selected.has(r.id) ? listState.selected.delete(r.id) : listState.selected.add(r.id); renderClaimRows(); } },
      h('input', { type: 'checkbox', checked: listState.selected.has(r.id) })),
    h('td', { class: 'mono' }, r.id),
    h('td', null, statusPill(r.status), r.heldCount ? h('span', { class: 'pill waiting', style: { 'margin-left': '4px' } }, 'sign') : null),
    h('td', null, lossTag(r.loss), ' ', h('span', { class: 'muted' }, LOSS_NAMES[r.loss] || '')),
    h('td', { class: 'num' }, fmtDate(r.lossDate)),
    h('td', { class: 'num' }, fmtDate(r.reported)),
    h('td', { class: 'num' + (overdue ? '' : ' muted') }, agoLabel(r.lastActivity), overdue ? h('span', { class: 'pill hot', style: { 'margin-left': '5px' } }, 'overdue') : null),
    h('td', { title: r.customer }, r.customer),
    h('td', null, r.adjusterId ? personName(r.adjusterId) : h('span', { class: 'muted' }, 'unassigned')),
    h('td', { class: 'r num' }, fmtMoney(r.reserveCents)),
    h('td', { class: 'r num' }, r.paidCents == null ? h('span', { class: 'muted' }, '—') : fmtMoney(r.paidCents)),
    h('td', null, r.office),
  );
}

function exportCurrent() {
  const cols = ['id', 'status', 'loss', 'lossDate', 'reported', 'lastActivity', 'adjusterId', 'office', 'product', 'customer', 'customerId', 'policyId', 'place', 'whatHappened', 'reserveCents', 'paidCents'];
  API.get('/api/claims/export?' + listParams().toString()).catch(() => null);
  // server-generated file keeps every filtered row in the same order as the screen
  const a = h('a', { href: '/api/claims/export?' + listParams().toString(), download: 'claims.csv' });
  document.body.append(a); a.click(); a.remove();
  toast('Export started — it holds exactly the rows and columns on the screen.');
}

function bulkModal(field, title, options) {
  const selEl = h('select', { style: { width: '100%' } }, options.map(([v, t]) => h('option', { value: v }, t)));
  modal({
    title, body: h('div', null,
      h('p', null, `This changes `, h('b', null, String(listState.selected.size)), ' claims you have selected.'),
      h('label', { class: 'fld' }, 'To'), selEl),
    confirmLabel: 'Change them',
    onConfirm: async () => {
      try {
        const res = await API.post('/api/claims/bulk', { ids: [...listState.selected], [field]: selEl.value });
        const bad = res.results.filter(r => !r.ok);
        toast(`${res.results.length - bad.length} changed` + (bad.length ? `, ${bad.length} refused: ${bad[0].error}` : ''), bad.length ? 'err' : 'ok');
        listState.selected.clear(); renderClaimRows();
      } catch (e) { toast(e.message, 'err'); }
    },
  });
}
function bulkReserveModal() {
  const input = h('input', { type: 'number', min: 0, step: '1', placeholder: 'dollars', style: { width: '100%' } });
  modal({
    title: 'Set money aside', body: h('div', null,
      h('p', null, 'The same amount goes on ', h('b', null, String(listState.selected.size)), ' claims.'),
      h('label', { class: 'fld' }, 'Amount in dollars'), input),
    confirmLabel: 'Set aside',
    onConfirm: async () => {
      const dollars = Math.round(parseFloat(input.value) * 100);
      if (!(dollars >= 0)) { toast('Put in an amount.', 'err'); return true; }
      try {
        const res = await API.post('/api/claims/bulk', { ids: [...listState.selected], reserveCents: dollars });
        const bad = res.results.filter(r => !r.ok);
        toast(`${res.results.length - bad.length} changed` + (bad.length ? `, ${bad.length} refused` : ''), bad.length ? 'err' : 'ok');
        listState.selected.clear(); renderClaimRows();
      } catch (e) { toast(e.message, 'err'); }
    },
  });
}

function loadSavedFilters() {
  try { return JSON.parse(localStorage.getItem('hpSavedFilters') || '[]'); } catch { return []; }
}
function saveSavedFilters(list) {
  localStorage.setItem('hpSavedFilters', JSON.stringify(list));
}

/* ===================================================================== */
/*  One claim, whole                                                     */
/* ===================================================================== */
async function viewClaim(id) {
  const main = clear($('#main'));
  const load = h('div', { class: 'progressline' }, h('div', { class: 'go' }));
  main.append(load);
  let data;
  try { data = await API.get('/api/claims/' + id + '?full=1'); } catch (e) {
    clear(main);
    main.append(pageHead('Not here', ''),
      flag('bad', '!', h('b', null, 'That claim is not in the book. '), e.message),
      h('button', { class: 'btn secondary', onclick: () => history.back() }, 'Go back'));
    return;
  }
  clear(main);
  const c = data.claim, pol = data.policy, cust = data.customer, cov = data.coverage;
  const me = App.user;
  const held = data.payments ? data.payments.filter(p => p.status === 'held') : [];
  const paid = c.paidCents;
  const deductibleTaken = data.payments && data.payments.some(p => p.amountCents > 0 && p.status !== 'void');
  const suggested = c.estimateCents != null ? Math.max(0, c.estimateCents - pol.deductibleCents - (paid || 0)) : null;

  /* head */
  main.append(h('div', { class: 'claim-head' },
    h('div', { class: 'top' },
      h('h1', null, 'Claim ', c.id),
      statusPill(c.status),
      cov.covered ? h('span', { class: 'pill cover' }, 'covered') : h('span', { class: 'pill nocover' }, 'not covered'),
      lossTag(c.loss), h('span', { style: { fontWeight: '600' } }, LOSS_NAMES[c.loss] || c.loss),
      h('div', { class: 'spacer', style: { flex: 1 } }),
      h('button', { class: 'btn secondary sm', onclick: () => history.back() }, '← Back'),
      h('button', { class: 'btn secondary sm', onclick: () => go('/claim/' + c.id) }, 'Refresh'),
    ),
    h('div', { class: 'story' }, c.whatHappened),
    h('div', { class: 'meta' },
      metaItem('Loss happened', fmtDate(c.lossDate)),
      metaItem('Reported', fmtDate(c.reported) + ' · ' + agoLabel(c.reported)),
      metaItem('Place', c.place || '—'),
      metaItem('Office', c.office),
      metaItem('With', c.adjusterId ? personName(c.adjusterId) : 'unassigned'),
      c.closed ? metaItem('Closed', fmtDate(c.closed)) : metaItem('Last thing done', agoLabel(c.lastActivity)),
    ),
  ));

  /* exception flags */
  for (const ex of data.exceptions) {
    const tone = ex.kind === 'over-policy-limit' || ex.kind === 'orphan-payment' ? 'bad' : 'warn';
    main.append(h('div', { style: { 'margin-top': '10px' } }, flag(tone, tone === 'bad' ? '!' : '⚑',
      h('b', null, ex.kind.replace(/-/g, ' ') + ' from the old system. '), ex.detail)));
  }
  if (held.length && me.role !== 'INTAKE') {
    main.append(h('div', { style: { 'margin-top': '10px' } }, flag('info', '✍',
      h('b', null, held.length === 1 ? 'One payment is waiting for a second signature. ' : held.length + ' payments are waiting for a second signature. '),
      held.map(p => `${fmtMoney(p.amountCents)} to ${p.payee}`),
      me.role === 'SUPERVISOR' && held.length
        ? h('button', { class: 'btn sm good', style: { 'margin-left': '8px' }, onclick: () => approvePayment(held[0].id) }, 'Sign it')
        : ' A supervisor has to sign before it goes out.')));
  }
  if (!cov.covered) {
    main.append(h('div', { style: { 'margin-top': '10px' } }, flag('bad', '⊘',
      h('b', null, 'Not covered. '), cov.reason, ' Money cannot go out on this claim.')));
  }

  /* money strip */
  const remaining = pol.limitCents - (paid || 0);
  const moneyStrip = h('div', { class: 'panel', style: { 'margin-top': '14px' } },
    h('div', { class: 'panel-h' }, 'Money',
      h('div', { class: 'right' }, me.role !== 'INTAKE' && data.canPay ? h('button', { class: 'btn sm', onclick: () => paymentModal(data) }, 'Enter a payment') : null)),
    h('div', { class: 'money-grid' },
      moneyCell('Estimate to put right', c.estimateCents != null ? fmtMoney(c.estimateCents) : '—', c.estimateCents != null ? 'before the deductible' : 'nobody has been out yet'),
      moneyCell('Deductible', fmtMoney(pol.deductibleCents), 'the customer pays this, once'),
      moneyCell('Paid out', paid == null ? '—' : fmtMoney(paid), paid == null ? '' : (deductibleTaken ? 'net of what came back' : '')),
      moneyCell('Policy limit', fmtMoney(pol.limitCents), fmtMoney(Math.max(0, remaining)) + ' can still go out', remaining < 0),
      moneyCell('Set aside', fmtMoney(c.reserveCents), 'for what is still to be paid'),
    ));
  main.append(moneyStrip);

  /* what happens next */
  const nexts = [];
  if (held.length) nexts.push('Get the second signature on the waiting payment before anything else.');
  if (!cov.covered) nexts.push('Decide with the customer: this loss is outside the cover. Nothing can be paid.');
  if (c.status === 'new') nexts.push('Start it: read the facts, then hand it to an adjuster or take it on.');
  if (c.status === 'open' && c.reserveCents === 0) nexts.push('Put money aside so the book shows what this will cost.');
  if (c.status === 'open' && daysAgo(c.lastActivity) > 30) nexts.push('Nothing has happened for ' + daysAgo(c.lastActivity) + ' days. Call the customer or the trade and write a note.');
  if (c.status === 'decided') nexts.push('Decided — pay what is owed (if anything is) and close it.');
  if (c.status === 'closed') nexts.push('Closed and done. Reopen it only if new facts come in.');
  if (suggested != null && suggested > 0 && c.status !== 'closed') nexts.push(`If the estimate holds, ${fmtMoney(suggested - pol.deductibleCents + pol.deductibleCents)} can still be paid: estimate minus the deductible, less what has gone out.`);

  /* layout */
  const layout = h('div', { class: 'claim-layout', style: { 'margin-top': '14px' } });
  const leftCol = h('div', { class: 'claim-main' });
  const rightCol = h('div', { class: 'claim-side' });

  /* left: coverage, payments, notes, history */
  leftCol.append(h('div', { class: 'panel coverage-card' + (cov.covered ? '' : ' no') },
    h('div', { class: 'panel-h' }, 'Does the policy cover it?'),
    h('div', { class: 'panel-body' },
      h('div', { class: 'verdict' }, cov.covered ? 'Yes — this loss is covered.' : 'No — this loss is not covered.'),
      h('div', { class: 'why' }, cov.reason),
      h('div', { class: 'covers' }, cov.covers.map(x => h('span', {
        class: 'tag loss-' + x, style: x === c.loss ? 'outline:2px solid var(--navy);' : 'opacity:.55',
      }, x + ' ' + (LOSS_NAMES[x] || '')))),
      h('div', { class: 'muted', style: { 'margin-top': '8px', fontSize: '11.5px' } },
        `Policy ${pol.id} ran ${fmtDate(pol.start)} to ${pol.end ? fmtDate(pol.end) : 'today'} · the loss was ${fmtDate(c.lossDate)}.`),
    )));

  if (me.role !== 'INTAKE') {
    const pays = data.payments || [];
    leftCol.append(h('div', { class: 'panel' },
      h('div', { class: 'panel-h' }, 'Payments',
        h('div', { class: 'right' },
          pays.length ? h('span', { class: 'muted num' }, fmtMoney(paid) + ' out') : null,
          data.canPay ? h('button', { class: 'btn sm', onclick: () => paymentModal(data) }, 'Enter a payment') : null)),
      pays.length ? h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
        h('thead', null, h('tr', null, ['When', 'Who it went to', 'Amount', 'Status', 'Entered by', 'Second signature'].map(t => h('th', null, t)))),
        h('tbody', null, pays.map(p => h('tr', { onclick: () => go('/claim/' + c.id) },
          h('td', { class: 'num' }, fmtDate(p.date)),
          h('td', null, p.payee),
          h('td', { class: 'r num' }, fmtMoney(p.amountCents)),
          h('td', null, payPill(p)),
          h('td', null, personName(p.enteredBy)),
          h('td', null, p.signedBy ? personName(p.signedBy) : h('span', { class: 'muted' }, '—')),
        )))))
        : h('div', { class: 'empty' }, 'No money has gone out on this claim yet.'),
    ));
  }

  /* notes */
  const notesPanel = h('div', { class: 'panel', id: 'notes' },
    h('div', { class: 'panel-h' }, 'Notes', h('div', { class: 'right' }, h('span', { class: 'muted' }, (data.notes || []).length + ' in the file'))),
    me.role === 'AUDITOR' ? null : h('div', { class: 'note form' },
      h('div', { class: 'who' }, initials(me.name)),
      h('div', { class: 'body' },
        h('textarea', { id: 'note-text', placeholder: 'Write what happened, what was said, what comes next…' }),
        h('div', { class: 'row', style: { 'margin-top': '6px' } },
          h('button', {
            class: 'btn sm', onclick: async () => {
              const t = $('#note-text').value.trim();
              if (!t) { toast('A note needs words in it.', 'err'); return; }
              try {
                await API.post('/api/claims/' + c.id + '/notes', { note: t });
                toast('Note added.', 'ok'); App.render();
              } catch (e) { toast(e.message, 'err'); }
            }
          }, 'Add note'),
          h('span', { class: 'muted' }, 'Notes cannot be edited or deleted afterwards.'),
        ))),
    h('div', { class: 'timeline', style: { padding: '2px 0 6px' } },
      (data.notes || []).slice().reverse().map(n => h('div', { class: 'note' },
        h('div', { class: 'who' }, initials(personName(n.by))),
        h('div', { class: 'body' },
          h('div', { class: 'byline' }, h('b', null, personName(n.by)), ' · ', fmtStamp(n.written)),
          h('div', { class: 'txt' }, n.note),
        ))))
  );
  leftCol.append(notesPanel);

  /* history */
  const historyRows = await API.get('/api/claims/' + c.id + '/history').catch(() => []);
  leftCol.append(h('div', { class: 'panel', id: 'history' },
    h('div', { class: 'panel-h' }, 'History — who changed what',
      h('div', { class: 'right' }, h('span', { class: 'muted' }, 'nothing here can be edited'))),
    h('div', { class: 'timeline' },
      historyRows.length ? historyRows.map(row => {
        const isMoney = row.field === 'payment' && !/waiting/.test(row.to);
        const isWait = /waiting/.test(row.to || '');
        return h('div', { class: 'tl-row ' + (isMoney ? 'money' : isWait ? 'wait' : row.field === 'status' ? 'sys' : '') },
          h('div', { class: 'when' }, fmtDate(row.at)),
          h('div', { class: 'dot' }),
          h('div', { class: 'what' },
            h('b', null, personName(row.userId)), ' ',
            row.field === 'status' ? h('span', { class: 'chg' }, row.from ? `moved it from ${row.from} to ${row.to}` : `opened it as ${row.to}`)
              : row.field === 'adjusterId' ? h('span', { class: 'chg' }, row.to ? `gave it to ${personName(row.to)}` : 'took it back to unassigned')
              : row.field === 'reserveCents' ? h('span', { class: 'chg' }, `set money aside to ${fmtMoney(Number(row.to))}`, row.from ? h('span', { class: 'from' }, ` ${fmtMoney(Number(row.from))}`) : null)
              : row.field === 'payment' ? h('span', { class: 'chg' }, row.to)
              : h('span', { class: 'chg' }, row.field, ' ', row.from, ' → ', row.to),
          ));
      }) : h('div', { class: 'empty' }, 'Nothing yet.'),
    )));
  layout.append(leftCol);

  /* right rail */
  rightCol.append(h('div', { class: 'side-card' },
    h('h3', null, 'What happens next'),
    h('div', { class: 'in' }, nexts.map((t, i) => h('div', { style: { display: 'flex', gap: '8px', padding: '4px 0' } },
      h('span', { style: { 'font-weight': '700', color: 'var(--accent)' } }, (i + 1) + '.'), h('span', null, t))))));

  if (me.role !== 'AUDITOR') {
    rightCol.append(h('div', { class: 'side-card' },
      h('h3', null, 'Where it stands'),
      h('div', { class: 'in' },
        h('div', { class: 'status-steps' }, ['new', 'open', 'decided', 'closed'].map(s =>
          h('button', {
            class: c.status === s ? 'on' : '', disabled: me.role === 'INTAKE',
            onclick: () => patchClaim(c, { status: s }),
          }, s))),
        h('div', { class: 'muted', style: { 'margin-top': '8px', fontSize: '11px' } }, 'Every change is recorded. Version ', c.version, ' of this claim.'),
        me.role === 'SUPERVISOR' || me.role === 'INTAKE' ? h('div', { style: { 'margin-top': '10px' } },
          h('label', { class: 'fld' }, 'With'),
          h('select', {
            style: { width: '100%' }, disabled: me.role === 'INTAKE' && c.status === 'closed',
            onchange: e => patchClaim(c, { adjusterId: e.target.value || null }),
          }, h('option', { value: '' }, 'unassigned'),
            App.people.filter(p => p.role === 'ADJUSTER' && !p.left).map(p => h('option', { value: p.login, selected: p.login === c.adjusterId }, p.name)),
            App.people.filter(p => p.role === 'ADJUSTER' && p.left).map(p => h('option', { value: p.login, selected: p.login === c.adjusterId }, p.name + ' (left)'))),
        ) : null,
      )));
    if (me.role === 'ADJUSTER' || me.role === 'SUPERVISOR') {
      rightCol.append(h('div', { class: 'side-card' },
        h('h3', null, 'Money set aside'),
        h('div', { class: 'in' }, reserveForm(c))));
    }
  }

  rightCol.append(h('div', { class: 'side-card' },
    h('h3', null, 'Customer',
      h('div', { class: 'right' }, h('button', { class: 'btn sm secondary', onclick: () => go('/customer/' + cust.id) }, 'Open'))),
    h('div', { class: 'in' },
      h('div', { style: { fontWeight: '650', fontSize: '14px' } }, cust.name),
      kv('Since', fmtDate(cust.since)),
      kv('Phone', cust.phone, 'mono'),
      cust.email ? kv('Email', cust.email, 'mono') : null,
      kv('Address', cust.address + ', ' + cust.town),
    )));

  rightCol.append(h('div', { class: 'side-card' },
    h('h3', null, 'Policy',
      h('div', { class: 'right' }, h('button', { class: 'btn sm secondary', onclick: () => go('/policy/' + pol.id) }, 'Open'))),
    h('div', { class: 'in' },
      h('div', { style: { fontWeight: '650', fontSize: '13px' } }, PRODUCT_NAMES[pol.product], ' — ', pol.insured),
      kv('Policy', pol.id, 'mono'),
      kv('Runs', fmtDate(pol.start) + ' → ' + (pol.end ? fmtDate(pol.end) : 'running')),
      kv('Limit', fmtMoney(pol.limitCents)),
      kv('Deductible', fmtMoney(pol.deductibleCents)),
      kv('Premium / year', fmtMoney(pol.premiumCents)),
    )));

  layout.append(rightCol);
  main.append(layout);
}

function metaItem(k, v) {
  return h('div', null, h('span', { class: 'muted' }, k + ': '), h('b', null, v));
}
function moneyCell(label, val, hint, hot) {
  return h('div', { class: 'cell' },
    h('div', { class: 'lbl' }, label),
    h('div', { class: 'val num' + (hot ? ' big' : '') }, val),
    hint ? h('div', { class: 'hint' }, hint) : null);
}

async function patchClaim(c, patch) {
  try {
    await API.patch('/api/claims/' + c.id, Object.assign({ version: c.version }, patch));
    toast('Saved.', 'ok');
    App.render();
  } catch (e) {
    if (e.status === 409) {
      modal({
        title: 'Somebody else got there first',
        body: h('div', null, e.message, h('p', { class: 'muted' }, 'Your change was not made. Look at the claim again, then make it once more.')),
        confirmLabel: 'Look again', hideConfirm: false,
        onConfirm: () => { App.render(); },
      });
    } else toast(e.message, 'err');
  }
}

function reserveForm(c) {
  const dollars = h('input', { type: 'number', min: 0, step: '0.01', value: (c.reserveCents / 100).toFixed(2), style: { width: '100%' } });
  return h('div', null,
    h('label', { class: 'fld' }, 'Amount in dollars'),
    dollars,
    h('div', { class: 'muted', style: { margin: '5px 0 8px', fontSize: '11px' } }, 'What is still to be paid on this claim. It shows in the book as set aside.'),
    h('button', {
      class: 'btn sm', onclick: () => {
        const cents = Math.round(parseFloat(dollars.value || '0') * 100);
        if (!(cents >= 0)) { toast('Put in an amount.', 'err'); return; }
        patchClaim(c, { reserveCents: cents });
      }
    }, 'Set aside'));
}

async function approvePayment(id) {
  try {
    await API.post('/api/payments/' + id + '/approve');
    toast('Signed — the payment has gone out.', 'ok'); App.render();
  } catch (e) { toast(e.message, 'err'); }
}

function paymentModal(data) {
  const c = data.claim, pol = data.policy;
  const paid = c.paidCents || 0;
  const remainingLimit = Math.max(0, pol.limitCents - paid);
  const suggested = c.estimateCents != null
    ? Math.max(0, Math.min(c.estimateCents - pol.deductibleCents - paid, remainingLimit))
    : Math.min(100000, remainingLimit);
  const payee = h('input', { type: 'text', placeholder: 'Who the money goes to', style: { width: '100%' } });
  const amount = h('input', { type: 'number', min: '0.01', step: '0.01', value: (suggested / 100).toFixed(2), style: { width: '100%' } });
  const hint = h('div', { class: 'flag info', style: { 'margin-top': '10px' } });
  const me = App.user;
  const limitCents = me.paysUpToCents || 0;
  const updateHint = () => {
    clear(hint);
    const cents = Math.round(parseFloat(amount.value || '0') * 100);
    const overOwn = cents > limitCents;
    const overLimit = paid + cents > pol.limitCents;
    hint.append(h('div', null,
      h('b', null, overOwn ? 'This goes out with a second signature. ' : 'This goes out straight away. '),
      overOwn ? `It is over your own limit of ${fmtMoney(limitCents)}, so a supervisor has to sign it. ` : '',
      overLimit ? h('b', { style: { color: 'var(--bad)' } }, `Careful: the policy can only stand ${fmtMoney(remainingLimit)} more.`) : `The policy can still stand ${fmtMoney(remainingLimit)}.`,
    ));
  };
  amount.addEventListener('input', updateHint);
  modal({
    title: 'Enter a payment on claim ' + c.id,
    body: h('div', null,
      h('p', { class: 'muted', style: { 'margin-top': '0' } }, 'What goes out is already net of the deductible — the customer pays the first ' + fmtMoney(pol.deductibleCents) + ' themselves.'),
      h('label', { class: 'fld' }, 'Payee'), payee,
      h('label', { class: 'fld' }, 'Amount in dollars'), amount,
      hint),
    confirmLabel: 'Send it',
    onConfirm: async () => {
      const cents = Math.round(parseFloat(amount.value || '0') * 100);
      const who = payee.value.trim();
      if (!who) { toast('Say who the money goes to.', 'err'); return true; }
      if (!(cents > 0)) { toast('Put in an amount.', 'err'); return true; }
      try {
        const res = await API.post('/api/claims/' + c.id + '/payments', {
          amountCents: cents, payee: who,
          key: 'ui-' + c.id + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
        });
        toast(res.status === 'waiting'
          ? 'Entered. It is waiting for a second signature.'
          : 'Paid.', 'ok');
        App.render();
      } catch (e) { toast(e.message, 'err'); return true; }
    },
  });
  updateHint();
}

async function openNewClaimModal() {
  const polIn = h('input', { type: 'text', placeholder: 'Last four digits or the full number', style: { width: '100%' } });
  const results = h('div', { style: { 'margin-top': '6px', 'max-height': '180px', overflow: 'auto' } });
  let chosen = null;
  const chosenBox = h('div', { class: 'flag info', style: { display: 'none' } });
  polIn.addEventListener('input', debounce(async () => {
    clear(results); chosen = null; chosenBox.style.display = 'none';
    const q = polIn.value.trim();
    if (q.length < 2) return;
    const data = await API.get('/api/policies?q=' + encodeURIComponent(q) + '&size=5');
    for (const p of data.rows) {
      results.append(h('div', {
        class: 'note', style: { cursor: 'pointer', padding: '7px 4px' },
        onclick: () => {
          chosen = p;
          clear(results); polIn.value = p.policy;
          chosenBox.style.display = 'flex';
          clear(chosenBox); chosenBox.append(h('div', null, h('b', null, p.product === 'HOME' ? 'Home' : p.product === 'CAR' ? 'Car' : 'Boat'), ' — ', p.insured, ' · ', p.customer_name, ' · covers ', p.covers));
        },
      }, h('div', { class: 'body' },
        h('div', { class: 'txt' }, h('b', null, p.policy), ' · ', p.customer_name),
        h('div', { class: 'byline' }, p.product, ' — ', p.insured, ' · covers ', p.covers))));
    }
  }, 160));
  const lossSel = h('select', { style: { width: '100%' } }, Object.entries(LOSS_NAMES).map(([k, v]) => h('option', { value: k }, k + ' — ' + v)));
  const dateIn = h('input', { type: 'date', value: APP_TODAY, style: { width: '100%' } });
  const placeIn = h('input', { type: 'text', placeholder: 'Address or where it happened', style: { width: '100%' } });
  const storyIn = h('textarea', { placeholder: 'What happened, in their words…' });
  const adjSel = h('select', { style: { width: '100%' } },
    h('option', { value: '' }, 'Nobody yet — the office’s'),
    App.people.filter(p => p.role === 'ADJUSTER' && !p.left).map(p => h('option', { value: p.login }, p.name)));
  modal({
    title: 'Open a new claim',
    body: h('div', null,
      h('label', { class: 'fld' }, 'Policy'), polIn, results, chosenBox,
      h('label', { class: 'fld' }, 'What happened'), lossSel,
      h('label', { class: 'fld' }, 'Day of the loss'), dateIn,
      h('label', { class: 'fld' }, 'Place'), placeIn,
      h('label', { class: 'fld' }, 'The story'), storyIn,
      h('label', { class: 'fld' }, 'Hand it to'), adjSel),
    confirmLabel: 'Open it',
    onConfirm: async () => {
      if (!chosen) { toast('Find the policy first.', 'err'); return true; }
      if (!storyIn.value.trim()) { toast('Write down what happened.', 'err'); return true; }
      try {
        const res = await API.post('/api/claims', {
          policyId: chosen.policy, loss: lossSel.value, lossDate: dateIn.value,
          place: placeIn.value.trim(), whatHappened: storyIn.value.trim(),
          adjusterId: adjSel.value || null,
        });
        toast('Claim ' + res.id + ' opened.', 'ok');
        go('/claim/' + res.id);
      } catch (e) { toast(e.message, 'err'); return true; }
    },
  });
}

/* ===================================================================== */
/*  Customers / policies                                                 */
/* ===================================================================== */
async function viewCustomers(params) {
  const main = clear($('#main'));
  const q = (params && params.get('q')) || '';
  main.append(pageHead('Customers', 'Half a name is enough. The last four digits of a policy card also works.'));
  const search = h('input', {
    type: 'search', placeholder: 'Name, town, phone, email, policy…', value: q,
    oninput: debounce(e => { render(e.target.value); }, 180),
  });
  const wrap = h('div', { class: 'panel' });
  main.append(h('div', { class: 'search', style: { 'margin-bottom': '12px', width: '480px' } }, h('span', { class: 'icon' }, '⌕'), search), wrap);
  async function render(term) {
    clear(wrap);
    const data = await API.get('/api/customers?q=' + encodeURIComponent(term || '') + '&size=60').catch(() => ({ rows: [] }));
    if (!data.rows.length) { wrap.append(h('div', { class: 'empty' }, h('div', { class: 'big' }, 'Nothing with that in it.'), 'Try fewer letters.')); return; }
    wrap.append(h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
      h('thead', null, h('tr', null, ['Customer', 'Name', 'Town', 'Phone', 'Email', 'Since', 'Policies', 'Claims'].map(t => h('th', null, t)))),
      h('tbody', null, data.rows.map(c => h('tr', { onclick: () => go('/customer/' + c.customer) },
        h('td', { class: 'mono' }, c.customer),
        h('td', null, h('b', null, c.name)),
        h('td', null, c.town),
        h('td', { class: 'mono' }, c.phone),
        h('td', { class: 'mono muted' }, c.email || '—'),
        h('td', { class: 'num' }, fmtDate(c.since)),
        h('td', { class: 'num' }, c.npol),
        h('td', { class: 'num' }, c.ncl),
      ))))));
  }
  render(q);
}

async function viewCustomer(id) {
  const main = clear($('#main'));
  let data;
  try { data = await API.get('/api/customers/' + id); } catch (e) {
    main.append(pageHead('Not here', ''), flag('bad', '!', e.message)); return;
  }
  const c = data.customer;
  main.append(pageHead(c.name, `${c.customer} · in the book since ${fmtDate(c.since)}`,
    h('button', { class: 'btn secondary', onclick: () => history.back() }, '← Back')));
  main.append(h('div', { class: 'two-col' },
    h('div', { class: 'panel' },
      h('div', { class: 'panel-h' }, 'How to reach them'),
      h('div', { class: 'panel-body' },
        kv('Phone', c.phone, 'mono'), kv('Email', c.email || '—', 'mono'),
        kv('Address', c.address + ', ' + c.town), kv('Born', String(c.born)),
      )),
    h('div', { class: 'panel' },
      h('div', { class: 'panel-h' }, 'Policies'),
      h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
        h('thead', null, h('tr', null, ['Policy', 'What', 'Runs', 'Limit', 'Deductible', 'Covers'].map(t => h('th', null, t)))),
        h('tbody', null, data.policies.map(p => h('tr', { onclick: () => go('/policy/' + p.policy) },
          h('td', { class: 'mono' }, p.policy),
          h('td', null, PRODUCT_NAMES[p.product], ' — ', p.insured),
          h('td', { class: 'num' }, fmtDate(p.start), ' → ', p.end ? fmtDate(p.end) : 'running'),
          h('td', { class: 'r num' }, fmtMoney(p.limit_cents ?? p.limitCents ?? moneyFallback(p, 'limit'))),
          h('td', { class: 'r num' }, fmtMoney(p.deductible_cents ?? p.deductibleCents ?? moneyFallback(p, 'deductible'))),
          h('td', null, p.covers),
        ))))),
  )));
  main.append(h('div', { class: 'panel', style: { 'margin-top': '14px' } },
    h('div', { class: 'panel-h' }, 'Claims'),
    data.claims.length ? h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
      h('thead', null, h('tr', null, ['Claim', 'Status', 'Loss', 'Loss date', 'Reported', 'Set aside', 'Paid'].map(t => h('th', null, t)))),
      h('tbody', null, data.claims.map(cl => h('tr', { onclick: () => go('/claim/' + cl.claim) },
        h('td', { class: 'mono' }, cl.claim), h('td', null, statusPill(cl.status)),
        h('td', null, lossTag(cl.loss)), h('td', { class: 'num' }, fmtDate(cl.loss_date)),
        h('td', { class: 'num' }, fmtDate(cl.reported)),
        h('td', { class: 'r num' }, fmtMoney(cl.reserve_cents)),
        h('td', { class: 'r num' }, App.user.role === 'INTAKE' ? '—' : fmtMoney(cl.paid_cents ?? 0)),
      )))))
      : h('div', { class: 'empty' }, 'No claims yet.')));
}
function moneyFallback() { return null; }

async function viewPolicies(params) {
  const main = clear($('#main'));
  const q = (params && params.get('q')) || '';
  main.append(pageHead('Policies', 'The last four digits of the card are usually all a customer has in front of them.'));
  const search = h('input', { type: 'search', placeholder: 'Policy number, name, what is insured…', value: q, oninput: debounce(e => render(e.target.value), 180) });
  const wrap = h('div', { class: 'panel' });
  main.append(h('div', { class: 'search', style: { 'margin-bottom': '12px', width: '480px' } }, h('span', { class: 'icon' }, '⌕'), search), wrap);
  async function render(term) {
    clear(wrap);
    const data = await API.get('/api/policies?q=' + encodeURIComponent(term || '') + '&size=60').catch(() => ({ rows: [] }));
    if (!data.rows.length) { wrap.append(h('div', { class: 'empty' }, 'Nothing with that in it.')); return; }
    wrap.append(h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
      h('thead', null, h('tr', null, ['Policy', 'Customer', 'What', 'Office', 'Runs', 'Limit', 'Premium', 'Covers'].map(t => h('th', null, t)))),
      h('tbody', null, data.rows.map(p => h('tr', { onclick: () => go('/policy/' + p.policy) },
        h('td', { class: 'mono' }, p.policy),
        h('td', null, p.customer_name),
        h('td', null, PRODUCT_NAMES[p.product], ' — ', p.insured),
        h('td', null, p.office),
        h('td', { class: 'num' }, fmtDate(p.start), ' → ', p.end ? fmtDate(p.end) : 'running'),
        h('td', { class: 'r num' }, fmtMoney(p.limit_cents)),
        h('td', { class: 'r num' }, fmtMoney(p.premium_cents)),
        h('td', null, p.covers),
      ))))));
  }
  render(q);
}

async function viewPolicy(id) {
  const main = clear($('#main'));
  let data;
  try { data = await API.get('/api/policies/' + id); } catch (e) {
    main.append(pageHead('Not here', ''), flag('bad', '!', e.message)); return;
  }
  const p = data.policy, c = data.customer;
  main.append(pageHead(p.policy, `${PRODUCT_NAMES[p.product]} — ${p.insured}`,
    h('button', { class: 'btn secondary', onclick: () => go('/customer/' + c.customer) }, c.name),
    h('button', { class: 'btn secondary', onclick: () => history.back() }, '← Back')));
  main.append(h('div', { class: 'two-col' },
    h('div', { class: 'panel' },
      h('div', { class: 'panel-h' }, 'The cover'),
      h('div', { class: 'panel-body' },
        kv('Customer', c.name + ' (' + c.customer + ')'),
        kv('Office', p.office),
        kv('Runs', fmtDate(p.start) + ' → ' + (p.end ? fmtDate(p.end) : 'running')),
        p.ended_because ? kv('Ended', p.ended_because) : null,
        kv('Limit for one claim', fmtMoney(p.limit_cents)),
        kv('Deductible', fmtMoney(p.deductible_cents)),
        kv('Premium / year', fmtMoney(p.premium_cents)),
        h('div', { class: 'covers', style: { 'margin-top': '10px' } }, p.covers.split(/\s+/).map(x => h('span', { class: 'tag loss-' + x }, x + ' ' + (LOSS_NAMES[x] || '')))),
      )),
    h('div', { class: 'panel' },
      h('div', { class: 'panel-h' }, 'Claims on this policy'),
      data.claims.length ? h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
        h('thead', null, h('tr', null, ['Claim', 'Status', 'Loss', 'Loss date', 'Set aside', 'Paid'].map(t => h('th', null, t)))),
        h('tbody', null, data.claims.map(cl => h('tr', { onclick: () => go('/claim/' + cl.claim) },
          h('td', { class: 'mono' }, cl.claim), h('td', null, statusPill(cl.status)),
          h('td', null, lossTag(cl.loss)), h('td', { class: 'num' }, fmtDate(cl.loss_date)),
          h('td', { class: 'r num' }, fmtMoney(cl.reserve_cents)),
          h('td', { class: 'r num' }, App.user.role === 'INTAKE' ? '—' : fmtMoney(cl.paid_cents ?? 0)),
        )))))
        : h('div', { class: 'empty' }, 'No claims on this policy.')),
  ));
}

/* ===================================================================== */
/*  Numbers (supervisors, auditors)                                      */
/* ===================================================================== */
async function viewNumbers() {
  const main = clear($('#main'));
  const me = App.user;
  main.append(pageHead('The numbers',
    me.role === 'SUPERVISOR' ? me.team + ' office · counted the way the monthly book counts them (as of ' + fmtDate(APP_TODAY) + ')'
      : 'Everything, counted the way the monthly book counts them (as of ' + fmtDate(APP_TODAY) + ')'));
  const load = h('div', { class: 'progressline' }, h('div', { class: 'go' }));
  main.append(load);
  const [rep, bd] = await Promise.all([
    API.get('/api/report').catch(() => null),
    API.get('/api/report/breakdown').catch(() => null),
  ]);
  load.remove();
  if (!rep) { main.append(flag('bad', '!', 'The numbers could not be worked out.')); return; }

  main.append(h('div', { class: 'stat-row' },
    stat('Open claims', rep.openClaims, 'every one that is not closed', '', () => drill('openClaims', 'Open claims')),
    stat('Set aside', fmtMoney0(rep.openReserveCents), 'on those open claims', 'warn', () => drill('openReserveCents', 'Set aside')),
    stat('Paid out', fmtMoney0(rep.paidCents), 'less what came back', 'ok', () => drill('paidCents', 'Paid out')),
    stat('Overdue', rep.overdueClaims, 'nothing for more than 30 days', 'hot', () => drill('overdueClaims', 'Overdue')),
  ));
  main.append(h('div', { class: 'muted', style: { margin: '-4px 0 14px', fontSize: '11.5px' } },
    'Every number opens the rows behind it. Paid counts what went out and what came back, on closed claims too; money waiting for a signature or stopped does not count.'));

  if (!bd) return;
  const barPanel = (title, rows, opts = {}) => h('div', { class: 'panel' },
    h('div', { class: 'panel-h' }, title),
    h('div', { class: 'panel-body' }, rows.map(r => {
      const val = opts.money ? fmtMoney0(r.reserveCents ?? 0) : (r.claims + ' claims');
      const w = opts.pct ? opts.pct(r) : (r.claims / Math.max(1, ...rows.map(x => x.claims)) * 100);
      return h('div', {
        class: 'bar-row click',
        onclick: () => opts.onRow ? opts.onRow(r) : null,
      },
        h('div', null, opts.label ? opts.label(r.bucket) : r.bucket),
        h('div', { class: 'track' }, h('div', { class: 'fill ' + (opts.tone ? opts.tone(r) : ''), style: { width: Math.min(100, w) + '%' } })),
        h('div', { class: 'amt num' }, val));
    })));

  const grid = h('div', { class: 'numbers-grid' },
    h('div', { style: { display: 'flex', 'flex-direction': 'column', gap: '14px' } },
      barPanel('Open claims by age', bd.byAge, {
        money: true, label: b => b, tone: r => /90/.test(r.bucket) ? 'bad' : /61/.test(r.bucket) ? 'warn' : '',
        pct: r => r.claims / Math.max(1, ...bd.byAge.map(x => x.claims)) * 100,
        onRow: r => drill('byAge', 'Open · ' + r.bucket, r.bucket),
      }),
      barPanel('Money set aside and paid, by product', bd.byProduct, {
        label: b => PRODUCT_NAMES[b] || b,
        pct: r => (r.paidCents + r.reserveCents) / Math.max(1, ...bd.byProduct.map(x => x.paidCents + x.reserveCents)) * 100,
        onRow: r => drill('byProduct', PRODUCT_NAMES[r.bucket] + ' claims', r.bucket),
        money: true,
      }),
    ),
    h('div', { style: { display: 'flex', 'flex-direction': 'column', gap: '14px' } },
      barPanel('Open claims by person', bd.byAdjuster, {
        label: b => b === '(unassigned)' ? 'Unassigned' : personName(b),
        pct: r => r.claims / Math.max(1, ...bd.byAdjuster.map(x => x.claims)) * 100,
        onRow: r => drill('byAdjuster', (r.bucket === '(unassigned)' ? 'Unassigned' : personName(r.bucket)) + ' · open', r.bucket),
      }),
      h('div', { class: 'panel' },
        h('div', { class: 'panel-h' }, 'Losses against premium, by product'),
        lossVsPremiumPanel(bd.byProduct)),
    ));
  main.append(grid);
}

function lossVsPremiumPanel(rows) {
  const maxRatio = Math.max(100, ...rows.map(r => r.premiumCents ? Math.round(r.paidCents / r.premiumCents * 100) : 0));
  const body = rows.map(r => {
    const ratio = r.premiumCents ? Math.round(r.paidCents / r.premiumCents * 100) : 0;
    return h('div', {
      class: 'bar-row click',
      onclick: () => drill('byProduct', (PRODUCT_NAMES[r.bucket] || r.bucket) + ' claims', r.bucket),
    },
      h('div', null, PRODUCT_NAMES[r.bucket] || r.bucket),
      h('div', { class: 'track' }, h('div', { class: 'fill ' + (ratio > 70 ? 'bad' : ratio > 45 ? 'warn' : 'ok'), style: { width: Math.min(100, ratio) + '%' } })),
      h('div', { class: 'amt num' }, fmtMoney0(r.paidCents) + ' / ' + fmtMoney0(r.premiumCents) + ' (' + ratio + '%)'),
    );
  });
  return h('div', { class: 'panel-body' }, body,
    h('div', { class: 'muted', style: { 'margin-top': '8px', fontSize: '11px' } },
      'What has been paid against what the product earns in premium. Open the rows to check the sum.'));
}

async function drill(metric, title, bucket) {
  const main = clear($('#main'));
  main.append(pageHead(title, 'These are the rows the number was counted from.',
    h('button', { class: 'btn secondary', onclick: () => go('/numbers') }, '← All numbers')));
  const params = new URLSearchParams({ metric });
  if (bucket) params.set('bucket', bucket);
  const rows = await API.get('/api/report/rows?' + params.toString()).catch(() => []);
  const sumReserve = rows.reduce((a, r) => a + r.reserveCents, 0);
  main.append(h('div', { class: 'panel' },
    h('div', { class: 'panel-h' }, rows.length + ' claims · ' + fmtMoney(sumReserve) + ' set aside'),
    claimsTable(rows.map(r => ({
      id: r.id, status: r.status, loss: '', lossDate: r.lossDate, reported: r.reported,
      lastActivity: r.reported, adjusterId: r.adjusterId, office: r.office,
      reserveCents: r.reserveCents, paidCents: null, customer: '', policyId: r.policyId, heldCount: 0,
    })), { compact: true, onOpen: c => go('/claim/' + c.id) })));
}

/* ===================================================================== */
/*  Payments, people, exceptions                                         */
/* ===================================================================== */
async function viewPayments() {
  const main = clear($('#main'));
  main.append(pageHead('Payments', 'Everything that went out, and what came back.'));
  const wrap = h('div', { class: 'panel' });
  main.append(wrap);
  const data = await API.get('/api/payments?size=80').catch(() => ({ rows: [] }));
  wrap.append(h('div', { class: 'tbl-wrap', style: { 'max-height': 'calc(100vh - 240px)' } }, h('table', { class: 'tbl' },
    h('thead', null, h('tr', null, ['Payment', 'Claim', 'When', 'Who it went to', 'Amount', 'Status', 'Entered by', 'Second signature'].map(t => h('th', null, t)))),
    h('tbody', null, data.rows.map(p => h('tr', { onclick: () => go('/claim/' + p.claim) },
      h('td', { class: 'mono' }, p.id), h('td', { class: 'mono' }, p.claim),
      h('td', { class: 'num' }, fmtDate(p.date)), h('td', null, p.payee),
      h('td', { class: 'r num' }, fmtMoney(p.amountCents)), h('td', null, payPill(p)),
      h('td', null, personName(p.enteredBy)), h('td', null, p.signedBy ? personName(p.signedBy) : '—'),
    ))))));
}

async function viewPeople() {
  const main = clear($('#main'));
  const me = App.user;
  main.append(pageHead('The team', 'Who is holding what right now.'));
  const bd = await API.get('/api/report/breakdown').catch(() => null);
  const rows = (bd && bd.byAdjuster) || [];
  main.append(h('div', { class: 'panel' },
    h('div', { class: 'panel-h' }, 'Open claims by person'),
    h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
      h('thead', null, h('tr', null, ['Person', 'Role', 'Open claims', 'Set aside', 'Pays up to'].map(t => h('th', null, t)))),
      h('tbody', null, rows.map(r => {
        const p = App.people.find(x => x.login === r.bucket) || {};
        return h('tr', { onclick: () => go('/claims?view=team&adjuster=' + encodeURIComponent(r.bucket) + '&status=new,open,decided') },
          h('td', null, h('b', null, r.bucket === '(unassigned)' ? 'Unassigned' : personName(r.bucket)), p.left ? h('span', { class: 'pill hot', style: { 'margin-left': '6px' } }, 'left') : null),
          h('td', null, p.role ? ROLES_DESC[p.role] : '—'),
          h('td', { class: 'num' }, r.claims),
          h('td', { class: 'r num' }, fmtMoney(r.reserveCents)),
          h('td', { class: 'r num' }, p.paysUpToCents != null ? fmtMoney(p.paysUpToCents) : '—'));
      }))))));
}

async function viewExceptions() {
  const main = clear($('#main'));
  main.append(pageHead('What we found in the old system',
    'Nothing here is hidden — every row from the extract is in the portal. This is what was wrong and what we did about it. The full write-up is in DATA.md.'));
  const rows = await API.get('/api/exceptions').catch(() => []);
  const groups = {};
  for (const r of rows) (groups[r.kind] = groups[r.kind] || []).push(r);
  const titles = {
    'orphan-payment': 'Payments on a claim that is missing',
    'uncovered-claim': 'Claims outside the cover',
    'over-policy-limit': 'Claims that went past the policy limit',
    'reserve-on-closed': 'Closed claims still carrying money',
    'with-former-staff': 'Open claims with somebody who has left',
    'voided-and-reissued': 'Payments the old program voided and sent again',
  };
  const descs = {
    'orphan-payment': 'The extract has a payment but no claim to hang it on. The money is kept and counted; it cannot be attached to a claim.',
    'uncovered-claim': 'The loss was outside the policy period, or the policy never covered that kind of loss. The claim stays as it stands and the reason is spelled out on the claim.',
    'over-policy-limit': 'The old program let these go past the limit. History is left alone and flagged; any new money is capped at the limit.',
    'reserve-on-closed': 'These never count as “set aside” in the report, which only counts open claims. They are flagged on the claim.',
    'with-former-staff': 'Walt Fenner left in August 2026. His open claims are named for him still and wait on the supervisor\u2019s morning list to be moved.',
    'voided-and-reissued': 'The old way of undoing a payment was to void it and type it again. Both rows are kept; only the issued one ever went out.',
  };
  for (const [kind, list] of Object.entries(groups)) {
    main.append(h('div', { class: 'panel', style: { 'margin-bottom': '14px' } },
      h('div', { class: 'panel-h' }, titles[kind] || kind,
        h('div', { class: 'right' }, h('span', { class: 'muted' }, list.length + ' of these'))),
      h('div', { class: 'panel-body' },
        h('div', { class: 'flag ' + (kind === 'over-policy-limit' || kind === 'orphan-payment' ? 'bad' : 'warn') },
          h('span', { class: 'ic' }, '⚑'), h('div', null, descs[kind] || '')),
        h('div', { style: { 'margin-top': '8px' } }, list.slice(0, 12).map(r =>
          h('div', { style: { padding: '5px 0', borderBottom: '1px solid var(--line-2)', fontSize: '12.5px' } },
            h('span', { class: 'mono', style: { 'font-weight': '600' } }, r.ref), ' — ', r.detail))),
        list.length > 12 ? h('div', { class: 'muted', style: { 'margin-top': '8px' } }, '…and ' + (list.length - 12) + ' more like these.') : null)));
  }
}

/* shared small claims table */
function claimsTable(rows, opts = {}) {
  if (!rows.length) return h('div', { class: 'empty' }, h('div', { class: 'big' }, 'Nothing here.'));
  return h('div', { class: 'tbl-wrap', style: { 'max-height': opts.max || 'none' } }, h('table', { class: 'tbl' },
    h('thead', null, h('tr', null,
      ['Claim', 'Status', 'Loss', 'Loss date', 'Last thing', 'With', 'Set aside', opts.hidePaid ? null : 'Paid'].filter(Boolean).map(t => h('th', null, t)))),
    h('tbody', null, rows.map(r => {
      const overdue = r.status !== 'closed' && r.lastActivity && daysAgo(r.lastActivity) > 30;
      return h('tr', { class: overdue ? 'attention' : '', onclick: () => opts.onOpen ? opts.onOpen(r) : go('/claim/' + r.id) },
        h('td', { class: 'mono' }, r.id),
        h('td', null, statusPill(r.status), r.heldCount ? h('span', { class: 'pill waiting', style: { 'margin-left': '4px' } }, 'sign') : null),
        h('td', null, r.loss ? lossTag(r.loss) : ''),
        h('td', { class: 'num' }, r.lossDate ? fmtDate(r.lossDate) : '—'),
        h('td', { class: 'num' + (overdue ? '' : ' muted') }, r.lastActivity ? agoLabel(r.lastActivity) : '—', overdue ? h('span', { class: 'pill hot', style: { 'margin-left': '5px' } }, 'overdue') : null),
        h('td', null, r.adjusterId ? personName(r.adjusterId) : h('span', { class: 'muted' }, 'unassigned')),
        h('td', { class: 'r num' }, fmtMoney(r.reserveCents)),
        opts.hidePaid ? null : h('td', { class: 'r num' }, r.paidCents == null ? '—' : fmtMoney(r.paidCents)),
      );
    }))));
}
