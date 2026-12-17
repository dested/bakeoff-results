const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const BUSINESS_DATE = '2026-12-01';
const PAGE_SIZES = [25, 50, 100];
const ROLES = ['ADJUSTER', 'SUPERVISOR', 'INTAKE', 'AUDITOR'];
const ROLE_LABELS = { ADJUSTER: 'Adjuster', SUPERVISOR: 'Supervisor', INTAKE: 'Intake', AUDITOR: 'Auditor' };
const STATUS_LABELS = { NEW: 'New', OPEN: 'Open', DECIDED: 'Decided', CLOSED: 'Closed' };
const OFFICES = ['North Shore', 'South Shore', 'Harbor'];
const FILTER_KEYS = ['q', 'status', 'office', 'product', 'adjusterId', 'coverage', 'age', 'overdue', 'unassigned', 'metric'];
const DEFAULT_PEOPLE = [
  { id: 'praman', name: 'Priya Raman', role: 'ADJUSTER', team: 'North Shore', payLimitCents: 750000, left: null },
  { id: 'moakes', name: 'Marian Oakes', role: 'SUPERVISOR', team: 'North Shore', payLimitCents: 5000000, left: null },
  { id: 'ksimms', name: 'Kayla Simms', role: 'INTAKE', team: 'First Notice of Loss', payLimitCents: null, left: null },
  { id: 'hstrand', name: 'Helen Strand', role: 'AUDITOR', team: 'Internal Audit', payLimitCents: null, left: null }
];

const state = {
  user: null,
  users: [],
  codes: { products: {}, losses: {} },
  businessDate: BUSINESS_DATE,
  route: null,
  currentHash: '',
  routePromise: null,
  routeToken: 0,
  loading: false,
  dashboard: null,
  analytics: null,
  claims: { rows: [], total: 0, page: 1, pageSize: 50, selected: new Set(), keyboardIndex: -1 },
  savedViews: [],
  detail: null,
  timelineFilter: 'all',
  exceptions: [],
  intakeCustomers: [],
  lastClaimsHash: '#claims?page=1&pageSize=50&sort=lastActivity&dir=desc',
  film: new URLSearchParams(location.search).get('film') === '1',
  filmRunning: false,
  lastFocus: null,
  keySequence: '',
  keyTimer: null
};

const els = {
  auth: $('#auth-screen'),
  authLoading: $('#auth-loading'),
  picker: $('#person-picker'),
  pickerGroups: $('#person-picker-groups'),
  shell: $('#app-shell'),
  nav: $('#main-nav'),
  main: $('#main-content'),
  dialog: $('#app-dialog'),
  dialogContent: $('#dialog-content'),
  toasts: $('#toast-region'),
  globalSearch: $('#global-search'),
  announcer: $('#route-announcer')
};

const ICON_PATHS = {
  morning: '<path d="M3 10.5 10 4l7 6.5M5.5 9v7h9V9M8 16v-4h4v4"/>',
  claims: '<path d="M5 2.5h7l3 3V17H5zM12 2.5V6h3M8 9h4M8 12h4"/>',
  report: '<path d="M3 17V3M3 17h14M6 13v-3M10 13V6M14 13V8"/>',
  exception: '<path d="M10 2.8 18 17H2zM10 7v4M10 14.5v.1"/>',
  intake: '<path d="M10 3v14M3 10h14"/>',
  search: '<circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/>',
  arrow: '<path d="M3 10h13M12 5l5 5-5 5"/>',
  chevron: '<path d="m7 4 6 6-6 6"/>',
  chevronLeft: '<path d="m13 4-6 6 6 6"/>',
  down: '<path d="m5 7 5 5 5-5"/>',
  close: '<path d="m5 5 10 10M15 5 5 15"/>',
  check: '<path d="m4 10 4 4 8-9"/>',
  clock: '<circle cx="10" cy="10" r="7"/><path d="M10 6v4l3 2"/>',
  money: '<rect x="2.5" y="5" width="15" height="10" rx="1"/><circle cx="10" cy="10" r="2.5"/>',
  user: '<circle cx="10" cy="6.5" r="3"/><path d="M4 17c.5-4 2.5-6 6-6s5.5 2 6 6"/>',
  users: '<circle cx="8" cy="7" r="3"/><path d="M2.5 17c.4-3.7 2.2-5.5 5.5-5.5s5.1 1.8 5.5 5.5M13 5.5a3 3 0 0 1 0 5.8M14.5 12c1.8.6 2.7 2.3 3 5"/>',
  pin: '<path d="M15 8c0 4-5 9-5 9S5 12 5 8a5 5 0 0 1 10 0Z"/><circle cx="10" cy="8" r="1.6"/>',
  calendar: '<rect x="3" y="4" width="14" height="13" rx="1"/><path d="M6 2v4M14 2v4M3 8h14"/>',
  phone: '<path d="M6 3 3.5 5c.5 5 4 9 11 11l2-2.5-4-2-1.5 1.5c-2-1-3.5-2.5-4.5-4.5L8 7z"/>',
  mail: '<rect x="2.5" y="4" width="15" height="12" rx="1"/><path d="m3 5 7 6 7-6"/>',
  home: '<path d="m2.5 9 7.5-6 7.5 6M5 8v9h10V8M8 17v-5h4v5"/>',
  shield: '<path d="M10 2.5 16 5v5c0 4-2.5 6.5-6 8-3.5-1.5-6-4-6-8V5z"/><path d="m7 10 2 2 4-4"/>',
  alert: '<circle cx="10" cy="10" r="7.5"/><path d="M10 6v5M10 14v.1"/>',
  note: '<path d="M4 2.5h8l4 4V17H4zM12 2.5V7h4M7 10h6M7 13h4"/>',
  history: '<path d="M4 6a7 7 0 1 1-1 7M4 2v4h4M10 6v4l3 2"/>',
  payment: '<rect x="2.5" y="4" width="15" height="12" rx="1"/><path d="M2.5 8h15M6 12h3"/>',
  edit: '<path d="m12 3 5 5-9 9H3v-5zM10 5l5 5"/>',
  assign: '<circle cx="8" cy="7" r="3"/><path d="M2 17c.5-4 2.5-6 6-6 1.5 0 2.7.4 3.7 1.2M14 12v6M11 15h6"/>',
  lock: '<rect x="4" y="8" width="12" height="9" rx="1"/><path d="M7 8V5a3 3 0 0 1 6 0v3"/>',
  download: '<path d="M10 2v10M6 8l4 4 4-4M3 14v3h14v-3"/>',
  save: '<path d="M3 3h12l2 2v12H3zM6 3v5h7V3M6 17v-5h8v5"/>',
  filter: '<path d="M2 4h16l-6 7v5l-4 2v-7z"/>',
  plus: '<path d="M10 3v14M3 10h14"/>',
  folder: '<path d="M2.5 5h6l2 2h7v10h-15z"/>',
  external: '<path d="M11 3h6v6M17 3l-8 8M15 11v6H3V5h6"/>',
  info: '<circle cx="10" cy="10" r="7.5"/><path d="M10 9v5M10 6v.1"/>',
  more: '<circle cx="4" cy="10" r=".7"/><circle cx="10" cy="10" r=".7"/><circle cx="16" cy="10" r=".7"/>'
};

function icon(name, className = '') {
  return `<svg${className ? ` class="${className}"` : ''} viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ICON_PATHS.info}</svg>`;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]);
}
const h = escapeHtml;

function money(cents, { dash = '—', signed = false } = {}) {
  if (cents === null || cents === undefined || Number.isNaN(Number(cents))) return dash;
  const value = Number(cents) / 100;
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2
  }).format(Math.abs(value));
  if (value < 0) return `−${formatted}`;
  return signed && value > 0 ? `+${formatted}` : formatted;
}

function number(value) {
  return new Intl.NumberFormat('en-US').format(Number(value) || 0);
}

function parseLocalDate(value) {
  if (!value) return null;
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function friendlyDate(value, { year = true } = {}) {
  const date = parseLocalDate(value);
  if (!date) return value ? h(value) : '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}) });
}

function friendlyDateTime(value) {
  if (!value) return '—';
  const [datePart, timePart = ''] = String(value).split(/[T ]/);
  const date = friendlyDate(datePart);
  return `${date}${timePart ? ` · ${h(timePart.slice(0, 5))}` : ''}`;
}

function daysBetween(from, to = state.businessDate) {
  const start = parseLocalDate(from);
  const end = parseLocalDate(to);
  if (!start || !end) return 0;
  return Math.max(0, Math.floor((end - start) / 86400000));
}

function initials(name) {
  return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
}

function titleCase(value) {
  return String(value || '').replace(/([a-z])([A-Z])/g, '$1 $2').replaceAll('_', ' ').replaceAll('-', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase());
}

function roleLabel(role) { return ROLE_LABELS[role] || titleCase(role); }
function productName(code) { return state.codes.products?.[code] || code || '—'; }
function lossName(code, fallback) { return fallback || state.codes.losses?.[code] || code || '—'; }
function userName(id) { return state.users.find(user => user.id === id)?.name || id || 'Unassigned'; }
function statusBadge(status) {
  const normalized = String(status || 'NEW').toUpperCase();
  const label = STATUS_LABELS[normalized] || titleCase(normalized);
  return `<span class="status-badge status-${h(normalized.toLowerCase())}">${h(label)}</span>`;
}
function paymentBadge(status) {
  const normalized = String(status || '').toUpperCase();
  return `<span class="status-badge status-${h(normalized.toLowerCase())}">${h(normalized === 'HELD' ? 'Held' : titleCase(normalized))}</span>`;
}

function parseMoney(value, label = 'Amount') {
  const cleaned = String(value ?? '').replace(/[$,\s]/g, '');
  if (!/^\d+(?:\.\d{0,2})?$/.test(cleaned)) throw new Error(`${label} must be a non-negative dollar amount with no more than two decimal places.`);
  return Math.round(Number(cleaned) * 100);
}

function dollars(cents) { return ((Number(cents) || 0) / 100).toFixed(2); }

async function api(path, options = {}) {
  const request = { credentials: 'same-origin', ...options };
  request.headers = { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) };
  if (request.body && typeof request.body !== 'string') request.body = JSON.stringify(request.body);
  let response;
  try {
    response = await fetch(path, request);
  } catch (error) {
    const networkError = new Error('The claims service could not be reached. Check your connection and try again.');
    networkError.status = 0;
    networkError.cause = error;
    throw networkError;
  }
  const text = await response.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }
  if (!response.ok) {
    const message = typeof data === 'object' && data?.error ? data.error : `The request could not be completed (${response.status}).`;
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
async function waitFor(predicate, timeout = 10000) {
  const started = performance.now();
  while (!predicate()) {
    if (performance.now() - started > timeout) throw new Error('The screen took too long to respond. Please try again.');
    await delay(40);
  }
}

function toast(message, type = 'success', title = '') {
  const node = document.createElement('div');
  const id = `toast-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  node.id = id;
  node.className = `toast ${type === 'error' ? 'error' : ''}`;
  node.setAttribute('role', type === 'error' ? 'alert' : 'status');
  node.innerHTML = `${icon(type === 'error' ? 'alert' : 'check')}<div><strong>${h(title || (type === 'error' ? 'Something needs attention' : 'Done'))}</strong>${h(message)}</div><button type="button" data-action="dismiss-toast" aria-label="Dismiss notification">${icon('close')}</button>`;
  els.toasts.append(node);
  const timer = setTimeout(() => node.remove(), type === 'error' ? 8000 : 4800);
  node.addEventListener('mouseenter', () => clearTimeout(timer), { once: true });
  return node;
}

function handleError(error, context = '') {
  if (error?.status === 409) {
    showConflict(error.message);
    return;
  }
  if (error?.status === 401) {
    showSignIn();
    return;
  }
  toast(`${context ? `${context}: ` : ''}${error?.message || 'An unexpected error occurred.'}`, 'error');
}

function dialogTemplate(title, subtitle, body, footer = '') {
  return `<div class="dialog-header"><div><h2 id="dialog-title">${h(title)}</h2>${subtitle ? `<p>${h(subtitle)}</p>` : ''}</div><button type="button" class="dialog-close" data-action="close-dialog" aria-label="Close dialog">${icon('close')}</button></div><div class="dialog-body">${body}</div>${footer ? `<div class="dialog-footer">${footer}</div>` : ''}`;
}

function openDialog({ title, subtitle = '', body = '', footer = '', wide = false, focus = '' }) {
  if (els.dialog.open) els.dialog.close();
  state.lastFocus = document.activeElement;
  els.dialog.classList.toggle('dialog-wide', wide);
  els.dialogContent.innerHTML = dialogTemplate(title, subtitle, body, footer);
  els.dialog.showModal();
  requestAnimationFrame(() => {
    const target = focus ? $(focus, els.dialog) : $('input:not([type="hidden"]), select, textarea, button:not(.dialog-close)', els.dialog);
    (target || $('.dialog-close', els.dialog))?.focus();
  });
}

function closeDialog(restoreFocus = true) {
  if (els.dialog.open) els.dialog.close();
  if (restoreFocus && state.lastFocus instanceof HTMLElement && document.contains(state.lastFocus)) state.lastFocus.focus();
}

function showDialogError(message) {
  let region = $('#dialog-error', els.dialog);
  if (!region) {
    region = document.createElement('div');
    region.id = 'dialog-error';
    region.setAttribute('role', 'alert');
    $('.dialog-body', els.dialog)?.prepend(region);
  }
  region.className = 'dialog-callout danger';
  region.textContent = message;
  region.scrollIntoView({ block: 'nearest' });
}

function showConflict(message) {
  const id = state.detail?.claim?.id || state.route?.id || '';
  openDialog({
    title: 'This claim changed elsewhere',
    subtitle: 'Your changes have not been saved',
    body: `<p class="dialog-message">${h(message || 'Another person updated this claim after you opened it. Reload the latest version before trying again.')}</p><div class="dialog-callout info">Nothing was overwritten. Review the latest reserve, assignment, and status before reapplying your change.</div>`,
    footer: `<button type="button" class="button" data-action="close-dialog">Keep current screen</button>${id ? `<button type="button" class="button button-primary" data-action="reload-claim" data-claim-id="${h(id)}">Reload latest claim</button>` : ''}`
  });
}

function setSubmitBusy(form, busy, label = 'Working…') {
  const submit = $('button[type="submit"]', form) || (form.id ? document.querySelector(`button[type="submit"][form="${CSS.escape(form.id)}"]`) : null);
  if (!submit) return;
  if (busy) {
    submit.dataset.originalHtml = submit.innerHTML;
    submit.classList.add('loading');
    submit.disabled = true;
    submit.textContent = label;
  } else {
    submit.classList.remove('loading');
    submit.disabled = false;
    if (submit.dataset.originalHtml) submit.innerHTML = submit.dataset.originalHtml;
  }
}

function showSignIn(message = '') {
  closeDialog(false);
  state.user = null;
  els.shell.hidden = true;
  els.auth.hidden = false;
  els.authLoading.hidden = true;
  els.picker.hidden = false;
  renderPersonPicker(state.users.length ? state.users : DEFAULT_PEOPLE, els.pickerGroups, false);
  if (!state.users.length) {
    api('/api/people').then(users => {
      state.users = users;
      if (!els.auth.hidden) renderPersonPicker(users, els.pickerGroups, false);
    }).catch(() => { /* The four recommended workspaces remain available. */ });
  }
  if (message) toast(message, 'error');
}

function renderPersonPicker(users, container, switching) {
  const active = users.filter(user => !user.left);
  const source = active.length ? active : DEFAULT_PEOPLE;
  container.innerHTML = ROLES.map(role => {
    const people = source.filter(user => user.role === role);
    if (!people.length) return '';
    return `<section class="person-group"><h3>${h(roleLabel(role))}${role === 'INTAKE' ? ' · First notice of loss' : ''}</h3><div class="person-options">${people.map(user => {
      const recommended = !switching && user.id === 'praman';
      return `<button type="button" class="person-option ${recommended ? 'recommended' : ''} ${switching && state.user?.id === user.id ? 'current' : ''}" data-action="${switching ? 'switch-user' : 'sign-in'}" data-user-id="${h(user.id)}"><span class="avatar">${h(initials(user.name))}</span><span class="person-option-copy"><strong>${h(user.name)}</strong><small>${h(user.team || (user.role === 'AUDITOR' ? 'All offices' : 'Claims operations'))}${user.payLimitCents ? ` · ${money(user.payLimitCents)} authority` : ''}</small></span>${recommended ? '<span class="recommended-mark">Recommended</span>' : switching && state.user?.id === user.id ? '<span class="recommended-mark">Current</span>' : ''}</button>`;
    }).join('')}</div></section>`;
  }).join('');
}

async function signIn(userId, { navigateHome = true, quiet = false } = {}) {
  const data = await api('/api/session', { method: 'POST', body: { userId } });
  await loadBootstrap(data?.user);
  if (navigateHome) {
    const target = '#morning';
    if (location.hash === target) state.routePromise = renderRoute();
    else location.hash = target;
  }
  if (!quiet) toast(`Signed in as ${state.user.name}.`, 'success', `Welcome, ${state.user.name.split(' ')[0]}`);
}

async function loadBootstrap(sessionUser = null) {
  const data = await api('/api/bootstrap');
  state.user = data.user || sessionUser;
  state.users = data.users || [];
  state.codes = data.codes || { products: {}, losses: {} };
  state.businessDate = data.businessDate || BUSINESS_DATE;
  state.claims.selected.clear();
  state.detail = null;
  els.auth.hidden = true;
  els.shell.hidden = false;
  renderShell();
}

function renderShell() {
  const user = state.user;
  if (!user) return;
  $('#sidebar-user-name').textContent = user.name;
  $('#sidebar-user-role').textContent = `${roleLabel(user.role)}${user.team ? ` · ${user.team}` : ''}`;
  $('#user-avatar').textContent = initials(user.name);
  $('#scope-badge').textContent = user.role === 'AUDITOR' ? 'All offices' : user.role === 'INTAKE' ? 'Intake queue' : user.team || 'My claims';
  $('#readonly-badge').hidden = user.role !== 'AUDITOR';
  const supervisor = user.role === 'SUPERVISOR' || user.role === 'AUDITOR';
  const items = [
    { hash: '#morning', label: 'Morning', icon: 'morning', routes: ['morning'] },
    { hash: state.lastClaimsHash, label: 'Claims', icon: 'claims', routes: ['claims', 'claim'] },
    ...(supervisor ? [{ hash: '#reports', label: 'Reports', icon: 'report', routes: ['reports'] }] : []),
    { hash: '#exceptions', label: 'Data quality', icon: 'exception', routes: ['exceptions'] },
    ...(user.role === 'INTAKE' ? [{ hash: '#intake', label: 'New intake', icon: 'intake', routes: ['intake'] }] : [])
  ];
  els.nav.innerHTML = `<div class="nav-label">Workspace</div>${items.map(item => `<a class="nav-link ${state.route && item.routes.includes(state.route.name) ? 'active' : ''}" href="${h(item.hash)}" data-nav="${item.routes[0]}" title="${h(item.label)}">${icon(item.icon)}<span>${h(item.label)}</span></a>`).join('')}`;
}

function routeFromHash() {
  const raw = location.hash.slice(1) || 'morning';
  const [path, query = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'claim' && parts[1]) return { name: 'claim', id: decodeURIComponent(parts[1]), query: new URLSearchParams() };
  const allowed = ['morning', 'claims', 'reports', 'exceptions', 'intake'];
  return { name: allowed.includes(parts[0]) ? parts[0] : 'morning', query: new URLSearchParams(query) };
}

function claimsHash(filters = {}, base = null) {
  const params = base ? new URLSearchParams(base) : new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === null || value === undefined || value === '' || value === false) params.delete(key);
    else params.set(key, String(value));
  }
  if (!params.has('page')) params.set('page', '1');
  if (!params.has('pageSize')) params.set('pageSize', String(state.claims.pageSize || 50));
  if (!params.has('sort')) params.set('sort', 'lastActivity');
  if (!params.has('dir')) params.set('dir', 'desc');
  return `#claims?${params.toString()}`;
}

function goClaims(filters = {}, { preserve = false } = {}) {
  const base = preserve && state.route?.name === 'claims' ? state.route.query : null;
  if (!preserve) filters.page = 1;
  location.hash = claimsHash(filters, base);
}

async function go(hash) {
  if (location.hash === hash) {
    state.routePromise = renderRoute();
    await state.routePromise;
  } else {
    location.hash = hash;
    await waitFor(() => state.currentHash === hash && !state.loading, 15000);
  }
}

function pageHeader(eyebrow, title, subtitle, actions = '') {
  return `<header class="page-header"><div><p class="eyebrow">${h(eyebrow)}</p><h1>${title}</h1><p>${subtitle}</p></div>${actions ? `<div class="page-header-actions">${actions}</div>` : ''}</header>`;
}

function loadingPage(kind = 'dashboard') {
  const rows = Array.from({ length: kind === 'claims' ? 12 : 5 }, () => `<div class="skeleton-table-row">${'<div class="skeleton skeleton-line"></div>'.repeat(6)}</div>`).join('');
  els.main.innerHTML = `<div class="page" aria-busy="true" aria-label="Loading ${h(kind)}"><div class="skeleton skeleton-header"></div><div class="skeleton skeleton-line" style="width:360px"></div>${kind !== 'claims' ? `<div class="skeleton-kpis">${'<div><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-header" style="width:90px"></div></div>'.repeat(4)}</div>` : '<div style="height:24px"></div>'}<div class="skeleton-table">${rows}</div></div>`;
}

function renderRouteError(error) {
  els.main.innerHTML = `<div class="page"><div class="panel error-state"><div class="state-icon">${icon('alert')}</div><h3>We couldn’t open this view</h3><p>${h(error?.message || 'The claims service returned an unexpected error.')}</p><button type="button" class="button button-primary" data-action="retry-route">Try again</button></div></div>`;
}

async function renderRoute() {
  if (!state.user) return;
  closeDialog(false);
  const route = routeFromHash();
  if ((route.name === 'reports' && !['SUPERVISOR', 'AUDITOR'].includes(state.user.role)) || (route.name === 'intake' && state.user.role !== 'INTAKE')) {
    location.hash = '#morning';
    return;
  }
  state.route = route;
  state.currentHash = location.hash || '#morning';
  state.loading = true;
  const token = ++state.routeToken;
  const sectionNames = { morning: 'Morning', claims: 'Claims', claim: `Claim ${route.id || ''}`, reports: 'Reports', exceptions: 'Data quality', intake: 'New intake' };
  $('#topbar-section').textContent = sectionNames[route.name];
  document.title = `${sectionNames[route.name]} · Harbor & Pine`;
  renderShell();
  loadingPage(route.name === 'claims' ? 'claims' : 'dashboard');
  try {
    if (route.name === 'morning') {
      const needsAnalytics = ['SUPERVISOR', 'AUDITOR'].includes(state.user.role);
      const [dashboard, analytics] = await Promise.all([api('/api/dashboard'), needsAnalytics ? api('/api/analytics') : Promise.resolve(null)]);
      if (token !== state.routeToken) return;
      state.dashboard = dashboard;
      state.analytics = analytics;
      renderDashboard();
    } else if (route.name === 'claims') {
      state.lastClaimsHash = location.hash;
      const query = claimsQuery(route.query);
      const [data, views] = await Promise.all([api(`/api/claims?${query.toString()}`), api('/api/views')]);
      if (token !== state.routeToken) return;
      state.claims.rows = data.rows || [];
      state.claims.total = data.total || 0;
      state.claims.page = data.page || Number(query.get('page')) || 1;
      state.claims.pageSize = data.pageSize || Number(query.get('pageSize')) || 50;
      state.savedViews = views || [];
      state.claims.keyboardIndex = Math.min(state.claims.keyboardIndex, state.claims.rows.length - 1);
      renderClaims();
    } else if (route.name === 'claim') {
      const data = await api(`/api/claims/${encodeURIComponent(route.id)}/full`);
      if (token !== state.routeToken) return;
      state.detail = data;
      renderClaimDetail();
    } else if (route.name === 'reports') {
      const data = await api('/api/analytics');
      if (token !== state.routeToken) return;
      state.analytics = data;
      renderReports();
    } else if (route.name === 'exceptions') {
      const data = await api('/api/exceptions');
      if (token !== state.routeToken) return;
      state.exceptions = data || [];
      renderExceptions();
    } else if (route.name === 'intake') {
      const data = await api('/api/dashboard');
      if (token !== state.routeToken) return;
      state.dashboard = data;
      renderIntake();
    }
    els.announcer.textContent = `${sectionNames[route.name]} loaded`;
  } catch (error) {
    if (token !== state.routeToken) return;
    if (error.status === 401) showSignIn();
    else renderRouteError(error);
  } finally {
    if (token === state.routeToken) state.loading = false;
  }
}

function claimsQuery(source = state.route?.query || new URLSearchParams()) {
  const query = new URLSearchParams();
  for (const key of [...FILTER_KEYS, 'sort', 'dir', 'page', 'pageSize', 'ids']) {
    const value = source.get(key);
    if (value !== null && value !== '') query.set(key, value);
  }
  if (!query.has('page')) query.set('page', '1');
  if (!query.has('pageSize')) query.set('pageSize', '50');
  if (!query.has('sort')) query.set('sort', 'lastActivity');
  if (!query.has('dir')) query.set('dir', 'desc');
  return query;
}

function kpiCard(label, value, meta, filters, { alert = false, iconName = 'claims' } = {}) {
  return `<button type="button" class="kpi-card ${alert ? 'alert' : ''}" data-action="claims-filter" data-filters="${h(JSON.stringify(filters))}"><span class="kpi-label">${icon(iconName, 'kpi-icon')}${h(label)}</span><strong class="kpi-value">${value}</strong><span class="kpi-meta">${h(meta)}</span></button>`;
}

function renderDashboard() {
  const data = state.dashboard || {};
  const report = data.report || {};
  const intake = state.user.role === 'INTAKE';
  const firstName = state.user.name.split(' ')[0];
  const scope = state.user.role === 'AUDITOR' ? 'All offices · read-only review' : state.user.role === 'SUPERVISOR' ? `${state.user.team} team` : intake ? 'First notice of loss · Unassigned intake' : `${state.user.team} · Your book of claims`;
  const priorities = (intake ? data.intakeQueue : data.priorities) || [];
  const actions = intake ? `<a class="button button-primary" href="#intake">${icon('plus')}Record a new loss</a>` : `<a class="button" href="${h(state.lastClaimsHash)}">View all claims${icon('arrow')}</a>`;
  const kpis = intake ? [
    kpiCard('New intake', number(data.intakeQueue?.length ?? report.openClaims), 'Ready for first review', { unassigned: 1, status: 'NEW' }, { iconName: 'intake' }),
    kpiCard('Awaiting handoff', number(data.intakeQueue?.filter(row => !row.adjusterId).length ?? data.intakeQueue?.length), 'Unassigned claims', { unassigned: 1 }, { iconName: 'assign' }),
    kpiCard('Overdue intake', number(report.overdueClaims), 'No activity for over 30 days', { unassigned: 1, overdue: 1 }, { alert: Number(report.overdueClaims) > 0, iconName: 'clock' }),
    kpiCard('Offices reporting', '3', 'North Shore · South Shore · Harbor', { unassigned: 1 }, { iconName: 'home' })
  ] : [
    kpiCard('Open claims', number(report.openClaims), intake ? 'In your intake queue' : state.user.role === 'ADJUSTER' ? 'Across your book' : 'In current scope', { metric: 'open' }, { iconName: 'claims' }),
    kpiCard('Open reserve', money(report.openReserveCents), 'Funds set aside on open claims', { metric: 'reserve' }, { iconName: 'money' }),
    kpiCard('Net paid', money(report.paidCents), 'Issued payments less recoveries', { metric: 'paid' }, { iconName: 'payment' }),
    kpiCard('Overdue', number(report.overdueClaims), 'No activity for over 30 days', { metric: 'overdue', overdue: 1 }, { alert: Number(report.overdueClaims) > 0, iconName: 'clock' })
  ];
  els.main.innerHTML = `<div class="page dashboard-page">${pageHeader('Tuesday, December 1, 2026', `Good morning, ${h(firstName)}.`, h(scope), actions)}<section class="card-grid" aria-label="Claims key performance indicators">${kpis.join('')}</section><div class="dashboard-grid content-section"><div class="stack"><section class="panel"><div class="panel-header"><div><h2>${intake ? 'Intake queue' : 'Today’s priorities'}</h2><p>${intake ? 'New losses waiting for review and handoff' : 'The three claims that most need your attention'}</p></div><a class="text-link" href="${h(claimsHash(intake ? { unassigned: 1 } : { metric: 'open' }))}">See all ${icon('arrow')}</a></div>${renderPriorityList(priorities.slice(0, 3), intake)}</section>${renderAgingPanel(data.aging || [])}${!intake && ['SUPERVISOR', 'AUDITOR'].includes(state.user.role) ? renderWorkloadPanel(state.analytics?.workload || []) : ''}</div><aside class="dashboard-side">${!intake ? renderApprovalsPanel(data.approvals || []) : ''}${renderExceptionsPanel(data.exceptions || [])}</aside></div></div>`;
}

function renderPriorityList(rows, intake = false) {
  if (!rows.length) return `<div class="empty-state compact"><div class="state-icon">${icon('check')}</div><h3>${intake ? 'The intake queue is clear' : 'Your priority list is clear'}</h3><p>${intake ? 'New first notices of loss will appear here as they arrive.' : 'No claims currently need immediate attention. Open the full claims register to review your book.'}</p></div>`;
  return `<div class="priority-list">${rows.map((row, index) => {
    const age = row.daysIdle ?? daysBetween(row.lastActivity || row.reportedDate);
    return `<article class="priority-item"><span class="priority-rank ${row.overdue || row.priorityScore >= 80 ? 'urgent' : ''}"></span><div class="priority-main"><div class="priority-topline"><a class="claim-id-link" href="#claim/${encodeURIComponent(row.id)}">${h(row.id)}</a>${statusBadge(row.status)}${row.overdue ? '<span class="age-label overdue">Overdue</span>' : ''}</div><p class="priority-customer">${h(row.customerName)}</p><p class="priority-description">${h(row.priorityReason || (intake ? 'First notice received; review loss details and assign an adjuster.' : lossName(row.lossCode, row.lossName)))}</p><div class="priority-tags"><span>${icon('clock')}${number(age)} days idle</span><span>${icon('pin')}${h(row.office)}</span><span>${h(productName(row.product))}</span></div></div><div class="priority-side">${!intake ? `<div class="priority-money"><strong>${money(row.reserveCents)}</strong><small>current reserve</small></div>` : ''}<a class="button button-small ${index === 0 ? 'button-primary' : ''}" href="#claim/${encodeURIComponent(row.id)}">${intake ? 'Review & handoff' : 'Open claim'}${icon('arrow')}</a></div></article>`;
  }).join('')}</div>`;
}

function ageFilterValue(bucket, index) {
  const text = String(bucket || '').toLowerCase();
  if (text.includes('0') && text.includes('7')) return '0-7';
  if (text.includes('8') && text.includes('30')) return '8-30';
  if (text.includes('31') && text.includes('60')) return '31-60';
  if (text.includes('61') && text.includes('90')) return '61-90';
  if (text.includes('90') || text.includes('91')) return '90+';
  return ['0-7', '8-30', '31-60', '61-90', '90+'][index] || bucket;
}

function renderAgingPanel(aging) {
  const total = aging.reduce((sum, item) => sum + Number(item.count || 0), 0);
  return `<section class="panel"><div class="panel-header"><div><h2>Open claims by age</h2><p>Time since the loss was reported</p></div><span class="subtle small">${number(total)} total</span></div><div class="panel-body">${total ? `<div class="stacked-bar" aria-label="Open claims age distribution">${aging.map((item, index) => `<button type="button" class="stacked-segment" style="width:${Math.max(1, item.count / total * 100)}%" data-action="claims-filter" data-filters="${h(JSON.stringify({ age: ageFilterValue(item.bucket, index), metric: 'open' }))}" title="${h(item.bucket)}: ${number(item.count)} claims" aria-label="${h(item.bucket)}: ${number(item.count)} claims"></button>`).join('')}</div><div class="chart-list">${aging.map((item, index) => `<button type="button" class="chart-row" data-action="claims-filter" data-filters="${h(JSON.stringify({ age: ageFilterValue(item.bucket, index), metric: 'open' }))}"><span class="chart-label">${h(item.bucket)}</span><span class="chart-track"><span class="chart-fill ${index === aging.length - 1 ? 'red' : index === aging.length - 2 ? 'gold' : ''}" style="width:${Math.max(1, item.count / Math.max(...aging.map(entry => entry.count), 1) * 100)}%"></span></span><strong class="chart-value">${number(item.count)}</strong></button>`).join('')}</div>` : '<p class="muted small">No open claims in this scope.</p>'}</div></section>`;
}

function renderWorkloadPanel(workload) {
  return `<section class="panel"><div class="panel-header"><div><h2>Team workload</h2><p>Open exposure and overdue work by adjuster</p></div><a class="text-link" href="#reports">Full report ${icon('arrow')}</a></div><div class="panel-body">${workload.length ? `<div class="workload-list"><div class="workload-row workload-head"><span>Adjuster</span><span class="text-right">Open</span><span class="text-right">Overdue</span><span class="text-right">Reserve</span></div>${workload.map(row => `<button type="button" class="workload-row" data-action="claims-filter" data-filters="${h(JSON.stringify({ adjusterId: row.adjusterId, metric: 'open' }))}"><span class="workload-name"><span class="avatar">${h(initials(row.name))}</span>${h(row.name)}</span><span class="workload-stat"><strong>${number(row.openClaims)}</strong>claims</span><span class="workload-stat ${row.overdueClaims ? 'text-danger' : ''}"><strong>${number(row.overdueClaims)}</strong>overdue</span><span class="workload-stat"><strong>${money(row.reserveCents)}</strong>open reserve</span></button>`).join('')}</div>` : '<p class="muted small">No assigned workload in this scope.</p>'}</div></section>`;
}

function renderApprovalsPanel(approvals) {
  return `<section class="panel" id="approvals-panel"><div class="panel-header"><div><h2>Held approvals</h2><p>Payments awaiting a second signature</p></div><span class="status-badge status-held">${number(approvals.length)} held</span></div>${approvals.length ? `<div class="approval-list">${approvals.slice(0, 5).map(payment => `<article class="approval-item"><div class="approval-top"><div><a class="claim-id-link" href="#claim/${encodeURIComponent(payment.claimId)}">${h(payment.claimId)}</a><div class="approval-title">${h(payment.payee)}</div></div><strong class="approval-amount">${money(payment.amountCents)}</strong></div><p class="approval-meta">Entered by ${h(payment.enteredByName || userName(payment.enteredBy))} · ${friendlyDate(payment.date)}</p><div class="approval-actions"><a class="text-link" href="#claim/${encodeURIComponent(payment.claimId)}">Review claim ${icon('arrow')}</a>${state.user.role === 'SUPERVISOR' ? `<button type="button" class="button button-small button-primary" data-action="approve-payment" data-payment-id="${h(payment.id)}">Approve ${h(payment.id)}</button>` : '<span class="subtle small">Second signature required</span>'}</div></article>`).join('')}</div>` : `<div class="empty-state compact"><div class="state-icon">${icon('check')}</div><h3>No payments waiting</h3><p>All submitted payments within your scope have been reviewed.</p></div>`}</section>`;
}

function renderExceptionsPanel(exceptions) {
  return `<section class="panel"><div class="panel-header"><div><h2>Data quality</h2><p>Exceptions that may need review</p></div><a class="text-link" href="#exceptions">View all ${icon('arrow')}</a></div>${exceptions.length ? `<div class="exception-list">${exceptions.slice(0, 4).map(item => `<article class="exception-item"><span class="severity-line ${item.severity === 'HIGH' || item.severity === 'high' ? 'high' : ''}"></span><div><h3 class="exception-title">${h(item.title || titleCase(item.type))}</h3><p class="exception-detail">${h(item.detail)}</p><div class="exception-type">${h(titleCase(item.type))}</div></div>${item.claimId ? `<a class="text-link" href="#claim/${encodeURIComponent(item.claimId)}" aria-label="Open claim ${h(item.claimId)}">${icon('chevron')}</a>` : ''}</article>`).join('')}</div>` : `<div class="empty-state compact"><div class="state-icon">${icon('shield')}</div><h3>No exceptions found</h3><p>Policy, payment, and claim checks are all clear.</p></div>`}</section>`;
}

function fieldOptions(options, selected, placeholder = 'All') {
  return `<option value="">${h(placeholder)}</option>${options.map(option => {
    const value = typeof option === 'object' ? option.value : option;
    const label = typeof option === 'object' ? option.label : option;
    return `<option value="${h(value)}" ${String(selected || '') === String(value) ? 'selected' : ''}>${h(label)}</option>`;
  }).join('')}`;
}

function renderClaims() {
  const query = claimsQuery();
  const rows = state.claims.rows;
  const intake = state.user.role === 'INTAKE';
  const adjusters = state.users.filter(user => user.role === 'ADJUSTER').map(user => ({ value: user.id, label: `${user.name}${user.left ? ' (former)' : ''}` }));
  const products = Object.entries(state.codes.products || {}).map(([value, label]) => ({ value, label }));
  const selectedCount = state.claims.selected.size;
  const chips = activeFilterChips(query);
  const pages = Math.max(1, Math.ceil(state.claims.total / state.claims.pageSize));
  const currentPage = Math.min(state.claims.page, pages);
  const from = state.claims.total ? (currentPage - 1) * state.claims.pageSize + 1 : 0;
  const to = Math.min(currentPage * state.claims.pageSize, state.claims.total);
  const actions = `<button type="button" class="button" data-action="export-claims">${icon('download')}Export CSV</button>${intake ? `<a class="button button-primary" href="#intake">${icon('plus')}New intake</a>` : ''}`;
  els.main.innerHTML = `<div class="page claims-page">${pageHeader('Claims register', 'Claims', `${number(state.claims.total)} matching claims · ${h(state.user.role === 'AUDITOR' ? 'All offices, read-only' : state.user.role === 'INTAKE' ? 'Intake scope' : state.user.role === 'ADJUSTER' ? 'Your assigned claims' : `${state.user.team} team`)}`, actions)}<div class="saved-view-bar"><label for="saved-view">Saved views</label><select id="saved-view"><option value="">Choose a saved view…</option>${state.savedViews.map(view => `<option value="${h(view.id)}">${h(view.name)}</option>`).join('')}</select><button type="button" class="button button-small" data-action="apply-view">Apply</button><button type="button" class="button button-small button-quiet" data-action="delete-view">Delete</button><button type="button" class="button button-small button-quiet" data-action="save-view">${icon('save')}Save current</button></div><form id="claims-filter-form" class="claims-toolbar"><div class="claims-toolbar-top"><div class="claims-search">${icon('search')}<label class="sr-only" for="claim-search">Search claims</label><input class="input" id="claim-search" name="q" type="search" value="${h(query.get('q') || '')}" placeholder="Claim ID, customer name, or policy last four" autocomplete="off"></div><button type="submit" class="button button-primary">Search</button><button type="button" class="button" data-action="clear-filters">Clear filters</button></div><div class="filter-grid"><div class="field"><label for="filter-status">Status</label><select id="filter-status" name="status">${fieldOptions(Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })), query.get('status'), 'All statuses')}</select></div><div class="field"><label for="filter-office">Office</label><select id="filter-office" name="office">${fieldOptions(OFFICES, query.get('office'), 'All offices')}</select></div><div class="field"><label for="filter-product">Product</label><select id="filter-product" name="product">${fieldOptions(products, query.get('product'), 'All products')}</select></div><div class="field"><label for="filter-adjuster">Adjuster</label><select id="filter-adjuster" name="adjusterId">${fieldOptions(adjusters, query.get('adjusterId'), 'All adjusters')}</select></div><div class="field"><label for="filter-coverage">Coverage</label><select id="filter-coverage" name="coverage">${fieldOptions([{ value: 'valid', label: 'Valid coverage' }, { value: 'exception', label: 'Coverage exception' }, { value: 'uncovered', label: 'Uncovered loss' }, { value: 'inactive', label: 'Inactive policy' }], query.get('coverage'), 'All coverage')}</select></div><div class="field"><label for="filter-age">Claim age</label><select id="filter-age" name="age">${fieldOptions([{ value: '0-7', label: '0–7 days' }, { value: '8-30', label: '8–30 days' }, { value: '31-60', label: '31–60 days' }, { value: '61-90', label: '61–90 days' }, { value: '90+', label: 'Over 90 days' }], query.get('age'), 'All ages')}</select></div></div>${chips.length ? `<div class="active-filters">${chips.join('')}<span class="result-count">${number(state.claims.total)} results</span></div>` : `<div class="active-filters"><span class="subtle small">No additional filters</span><span class="result-count">${number(state.claims.total)} results</span></div>`}</form>${selectedCount ? `<div class="bulk-bar"><strong>${number(selectedCount)} selected</strong>${state.user.role !== 'AUDITOR' ? `<button type="button" class="button button-small" data-action="bulk-dialog">${icon(intake ? 'assign' : 'edit')}${intake ? 'Bulk handoff' : 'Bulk update'}</button>` : ''}<button type="button" class="button button-small button-quiet" data-action="clear-selection">Clear selection</button></div>` : ''}<section class="panel claims-table-panel" aria-label="Claims results"><div class="table-wrap"><table class="claims-table"><thead><tr><th class="check-col"><input class="checkbox" id="select-page" type="checkbox" aria-label="Select all claims on this page" ${rows.length && rows.every(row => state.claims.selected.has(row.id)) ? 'checked' : ''}></th>${claimSortHeader('id', 'Claim ID', 'id-col', query)}${claimSortHeader('customerName', 'Customer', 'customer-col', query)}${claimSortHeader('lossName', 'Loss', 'loss-col', query)}${claimSortHeader('product', 'Product', 'product-col', query)}${claimSortHeader('status', 'Status', 'status-col', query)}${claimSortHeader('adjusterName', 'Adjuster', 'adjuster-col', query)}${claimSortHeader('office', 'Office', 'office-col', query)}${claimSortHeader('lossDate', 'Loss date', 'date-col', query)}${claimSortHeader('lastActivity', 'Last activity', 'date-col', query)}${claimSortHeader('reserveCents', 'Reserve', 'money-col', query)}${!intake ? claimSortHeader('paidCents', 'Net paid', 'money-col', query) : ''}${claimSortHeader('priorityScore', 'Priority', 'priority-col', query)}</tr></thead><tbody>${rows.length ? rows.map((row, index) => claimRow(row, index, intake)).join('') : `<tr><td colspan="${intake ? 12 : 13}"><div class="empty-state"><div class="state-icon">${icon('search')}</div><h3>No claims match these filters</h3><p>Try a broader search or clear one of the filter chips above.</p><button type="button" class="button" data-action="clear-filters">Clear all filters</button></div></td></tr>`}</tbody></table></div><div class="table-footer"><span class="subtle small">Showing ${number(from)}–${number(to)} of ${number(state.claims.total)}</span>${renderPagination(currentPage, pages)}<label class="page-size">Rows per page<select id="page-size">${PAGE_SIZES.map(size => `<option value="${size}" ${size === state.claims.pageSize ? 'selected' : ''}>${size}</option>`).join('')}</select></label></div></section></div>`;
  const globalValue = query.get('q') || '';
  if (els.globalSearch.value !== globalValue && document.activeElement !== els.globalSearch) els.globalSearch.value = globalValue;
}

function claimSortHeader(field, label, className, query) {
  const active = query.get('sort') === field;
  const direction = query.get('dir') || 'desc';
  return `<th class="${className}" aria-sort="${active ? direction === 'asc' ? 'ascending' : 'descending' : 'none'}"><button type="button" class="sort-button ${active ? `active ${direction}` : ''}" data-action="sort-claims" data-sort="${h(field)}" data-dir="${active && direction === 'asc' ? 'desc' : 'asc'}">${h(label)}</button></th>`;
}

function claimRow(row, index, intake) {
  const selected = state.claims.selected.has(row.id);
  const priorityClass = row.overdue || row.priorityScore >= 80 ? 'high' : row.priorityScore >= 50 ? 'medium' : '';
  return `<tr data-claim-row="${h(row.id)}" data-row-index="${index}" class="${selected ? 'selected' : ''} ${state.claims.keyboardIndex === index ? 'keyboard-row' : ''}" tabindex="-1"><td class="check-col"><input class="checkbox row-checkbox" type="checkbox" data-select-claim="${h(row.id)}" aria-label="Select claim ${h(row.id)}" ${selected ? 'checked' : ''}></td><td><a class="claim-id-link" href="#claim/${encodeURIComponent(row.id)}">${h(row.id)}</a>${row.heldCount && !intake ? `<span class="cell-secondary text-danger">${number(row.heldCount)} held payment</span>` : ''}</td><td><span class="cell-primary">${h(row.customerName)}</span><span class="cell-secondary">${h(row.policyId)}</span></td><td><span class="cell-primary">${h(lossName(row.lossCode, row.lossName))}</span><span class="cell-secondary">${h(row.lossCode)}</span></td><td>${h(productName(row.product))}</td><td>${statusBadge(row.status)}</td><td><span class="cell-primary">${h(row.adjusterName || 'Unassigned')}</span></td><td>${h(row.office)}</td><td class="mono">${friendlyDate(row.lossDate)}</td><td><span class="cell-primary">${friendlyDate(row.lastActivity)}</span><span class="cell-secondary ${row.overdue ? 'text-danger' : ''}">${number(row.daysIdle ?? daysBetween(row.lastActivity))} days idle</span></td><td class="money-col money">${money(row.reserveCents)}</td>${!intake ? `<td class="money-col money">${money(row.paidCents)}</td>` : ''}<td><div class="priority-cell"><span class="priority-meter ${priorityClass}"></span><span><span class="cell-primary">${number(row.priorityScore || 0)}</span><span class="priority-reason" title="${h(row.priorityReason || '')}">${h(row.priorityReason || (row.overdue ? 'Needs attention' : 'Normal priority'))}</span></span></div></td></tr>`;
}

function activeFilterChips(query) {
  const chips = [];
  const labels = {
    q: value => `Search: ${value}`,
    status: value => `Status: ${STATUS_LABELS[value] || value}`,
    office: value => `Office: ${value}`,
    product: value => `Product: ${productName(value)}`,
    adjusterId: value => `Adjuster: ${userName(value)}`,
    coverage: value => `Coverage: ${titleCase(value)}`,
    age: value => `Age: ${value.replace('-', '–')} days`,
    overdue: () => 'Overdue only',
    unassigned: () => 'Unassigned only',
    metric: value => `Metric: ${titleCase(value)}`
  };
  for (const key of FILTER_KEYS) {
    const value = query.get(key);
    if (value) chips.push(`<span class="filter-chip">${h(labels[key](value))}<button type="button" data-action="remove-filter" data-filter-key="${h(key)}" aria-label="Remove ${h(labels[key](value))} filter">${icon('close')}</button></span>`);
  }
  return chips;
}

function renderPagination(current, pages) {
  const candidates = new Set([1, pages, current - 1, current, current + 1]);
  const valid = [...candidates].filter(page => page >= 1 && page <= pages).sort((a, b) => a - b);
  let previous = 0;
  const content = [];
  for (const page of valid) {
    if (previous && page - previous > 1) content.push('<span class="subtle">…</span>');
    content.push(`<button type="button" class="page-button ${page === current ? 'current' : ''}" data-action="claims-page" data-page="${page}" ${page === current ? 'aria-current="page"' : ''}>${page}</button>`);
    previous = page;
  }
  return `<nav class="pagination" aria-label="Claims pages"><button type="button" class="page-button" data-action="claims-page" data-page="${current - 1}" ${current <= 1 ? 'disabled' : ''} aria-label="Previous page">${icon('chevronLeft')}</button>${content.join('')}<button type="button" class="page-button" data-action="claims-page" data-page="${current + 1}" ${current >= pages ? 'disabled' : ''} aria-label="Next page">${icon('chevron')}</button></nav>`;
}

function claimPermissions() {
  const permissions = state.detail?.permissions || {};
  const auditor = state.user.role === 'AUDITOR';
  const intake = state.user.role === 'INTAKE';
  return {
    patch: !auditor && !intake && permissions.canPatch !== false,
    assign: !auditor && permissions.canAssign !== false,
    pay: !auditor && !intake && permissions.canPay !== false,
    note: !auditor && permissions.canNote !== false,
    approve: !auditor && !intake && permissions.canApprove === true
  };
}

function renderClaimDetail() {
  const data = state.detail;
  const claim = data.claim || {};
  const customer = data.customer || {};
  const policy = data.policy || {};
  const permissions = claimPermissions();
  const intake = state.user.role === 'INTAKE';
  const age = daysBetween(claim.reportedDate);
  const description = claim.description || claim.whatHappened || claim.what_happened || data.description || 'No loss narrative has been recorded.';
  const place = claim.place || data.place || 'Loss location not recorded';
  const payments = intake ? null : (data.payments || []);
  const timeline = buildTimeline(data);
  els.main.innerHTML = `<div class="page claim-page"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="${h(state.lastClaimsHash)}">Claims</a>${icon('chevron')}<span>${h(claim.id)}</span></nav><header class="claim-header"><div><div class="claim-title-row"><h1>Claim ${h(claim.id)}</h1>${statusBadge(claim.status)}${claim.overdue ? '<span class="age-label overdue small">Overdue</span>' : ''}${state.user.role === 'AUDITOR' ? '<span class="readonly-badge">Read-only</span>' : ''}</div><p class="claim-customer"><strong>${h(claim.customerName || customer.name)}</strong> · ${h(productName(claim.product || policy.product))} · ${h(claim.office || policy.office)}</p></div><div class="claim-header-side"><div class="claim-header-stat"><small>Reported</small><strong>${friendlyDate(claim.reportedDate)}</strong></div><div class="claim-header-stat"><small>Claim age</small><strong>${number(age)} days</strong></div></div></header>${renderCoverageBanner(claim, policy)}<div class="claim-layout"><div class="claim-main"><section class="panel"><div class="panel-header"><h2>Loss overview</h2><span class="subtle small">${h(claim.lossCode)}</span></div><div class="panel-body"><p class="loss-narrative">${h(description)}</p><p class="loss-place">${icon('pin')}${h(place)}</p><dl class="detail-grid"><div class="detail-item"><dt>Loss type</dt><dd>${h(lossName(claim.lossCode, claim.lossName))}</dd></div><div class="detail-item"><dt>Date of loss</dt><dd>${friendlyDate(claim.lossDate)}</dd></div><div class="detail-item"><dt>Reported</dt><dd>${friendlyDate(claim.reportedDate)}</dd></div><div class="detail-item"><dt>Assigned adjuster</dt><dd>${h(claim.adjusterName || 'Unassigned')}</dd></div><div class="detail-item"><dt>Last activity</dt><dd>${friendlyDateTime(claim.lastActivity)}</dd></div><div class="detail-item"><dt>Closed</dt><dd>${friendlyDate(claim.closedDate)}</dd></div></dl></div></section>${!intake ? renderPaymentsPanel(payments, permissions) : ''}<section class="panel"><div class="panel-header"><div><h2>Notes & history</h2><p>A single chronological record of claim activity</p></div><div class="timeline-tools" aria-label="Timeline filter">${['all', 'notes', 'history'].map(filter => `<button type="button" class="segmented-button ${state.timelineFilter === filter ? 'active' : ''}" data-action="timeline-filter" data-filter="${filter}">${titleCase(filter)}</button>`).join('')}</div></div>${renderTimeline(timeline)}</section></div><aside class="claim-side"><section class="panel"><div class="panel-header"><h2>Customer</h2><span class="subtle small">${h(customer.id || claim.customerId || '')}</span></div><div class="panel-body"><div class="contact-list"><div class="contact-row">${icon('user')}<span><strong>${h(customer.name || claim.customerName)}</strong></span></div>${customer.phone ? `<div class="contact-row">${icon('phone')}<a href="tel:${h(String(customer.phone).replace(/[^+\d]/g, ''))}">${h(customer.phone)}</a></div>` : ''}${customer.email ? `<div class="contact-row">${icon('mail')}<a href="mailto:${h(customer.email)}">${h(customer.email)}</a></div>` : ''}<div class="contact-row">${icon('home')}<span>${h([customer.address, customer.town].filter(Boolean).join(', ') || 'Address not recorded')}</span></div></div></div></section>${renderPolicyPanel(policy, claim)}${renderFinancialPanel(claim, policy, payments, permissions, intake)}${renderDetailExceptions(data.exceptions || [])}<section class="panel"><div class="panel-header"><h2>Next actions</h2></div><div class="panel-body">${data.nextActions?.length ? `<ul class="next-actions">${data.nextActions.map(action => `<li><span class="next-check">${icon('check')}</span><span>${h(action)}</span></li>`).join('')}</ul>` : '<p class="muted small">No outstanding actions. This claim is up to date.</p>'}</div></section></aside></div></div>${renderClaimActionBar(claim, permissions, intake)}`;
}

function renderCoverageBanner(claim, policy) {
  const inactive = (policy.endDate && claim.lossDate && policy.endDate < claim.lossDate) || (policy.startDate && claim.lossDate && policy.startDate > claim.lossDate);
  const covers = normalizeCovers(policy.covers);
  const uncovered = covers.length && !covers.includes(claim.lossCode);
  const covered = claim.covered !== false && !inactive && !uncovered;
  const reason = claim.coverageReason || (inactive ? `Policy is inactive for this loss date${policy.endedBecause ? `: ${policy.endedBecause}` : '.'}` : uncovered ? `${lossName(claim.lossCode, claim.lossName)} is not included in this policy’s covered losses.` : 'The policy was active on the loss date and this loss type is included in coverage.');
  return `<section class="coverage-banner ${covered ? '' : 'negative'}" aria-label="Coverage determination">${icon(covered ? 'shield' : 'alert')}<div><strong>${covered ? 'Coverage appears valid' : inactive ? 'Policy inactive on date of loss' : 'Loss is not covered'}</strong><p>${h(reason)}</p></div><span class="coverage-code">${covered ? 'Covered' : inactive ? 'Inactive' : 'Uncovered'} · ${h(claim.lossCode)}</span></section>`;
}

function normalizeCovers(covers) {
  if (Array.isArray(covers)) return covers;
  if (typeof covers === 'string') return covers.split(/[,\s]+/).filter(Boolean);
  return [];
}

function renderPolicyPanel(policy, claim) {
  const covers = normalizeCovers(policy.covers);
  return `<section class="panel"><div class="panel-header"><h2>Policy & coverage</h2><span class="subtle small">${h(policy.id || claim.policyId)}</span></div><div class="panel-body"><dl class="detail-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div class="detail-item" style="grid-column:1/-1"><dt>Insured</dt><dd>${h(policy.insured || 'Not recorded')}</dd></div><div class="detail-item"><dt>Policy period</dt><dd class="small-value">${friendlyDate(policy.startDate)} – ${policy.endDate ? friendlyDate(policy.endDate) : 'Ongoing'}</dd></div><div class="detail-item"><dt>Annual premium</dt><dd>${money(policy.premiumCents)}</dd></div><div class="detail-item"><dt>Policy limit</dt><dd>${money(policy.limitCents)}</dd></div><div class="detail-item"><dt>Deductible</dt><dd>${money(policy.deductibleCents)}</dd></div>${policy.endedBecause ? `<div class="detail-item" style="grid-column:1/-1"><dt>Policy ended because</dt><dd class="small-value text-danger">${h(policy.endedBecause)}</dd></div>` : ''}</dl><div style="margin-top:15px"><span class="label subtle small">Covered loss types</span><div class="coverage-chips" style="margin-top:7px">${covers.length ? covers.map(code => `<span class="coverage-chip ${code === claim.lossCode ? 'covered' : ''}">${h(lossName(code))}</span>`).join('') : '<span class="subtle small">No coverage codes recorded</span>'}</div></div></div></section>`;
}

function paymentSums(payments = []) {
  const valid = payments.filter(payment => String(payment.status).toUpperCase() === 'ISSUED' || String(payment.status).toUpperCase() === 'PAID');
  const gross = valid.filter(payment => payment.amountCents > 0).reduce((sum, payment) => sum + Number(payment.amountCents), 0);
  const recoveries = valid.filter(payment => payment.amountCents < 0).reduce((sum, payment) => sum + Math.abs(Number(payment.amountCents)), 0);
  const issuedHeld = payments.filter(payment => ['ISSUED', 'PAID', 'HELD', 'WAITING'].includes(String(payment.status).toUpperCase()) && payment.amountCents > 0).reduce((sum, payment) => sum + Number(payment.amountCents), 0);
  return { gross, recoveries, issuedHeld };
}

function renderFinancialPanel(claim, policy, payments, permissions, intake) {
  const sums = paymentSums(payments || []);
  const limitRemaining = Math.max(0, Number(policy.limitCents || 0) - sums.gross + sums.recoveries);
  if (intake) {
    return `<section class="panel"><div class="panel-header"><h2>Financial reserve</h2><span class="readonly-badge">Intake view</span></div><div class="panel-body"><div class="financial-grid"><div class="financial-item"><small>Current reserve</small><strong>${money(claim.reserveCents)}</strong></div><div class="financial-item"><small>Estimate</small><strong>${money(claim.estimateCents)}</strong></div></div><p class="readonly-note">${icon('lock')}Reserve and estimate are read-only for intake. Payment information is available after handoff.</p></div></section>`;
  }
  return `<section class="panel"><div class="panel-header"><h2>Financial position</h2><span class="subtle small">USD</span></div><div class="panel-body"><div class="financial-grid"><div class="financial-item"><small>Repair estimate</small><strong>${money(claim.estimateCents)}</strong><div class="subvalue">Before deductible</div></div><div class="financial-item"><small>Net paid</small><strong>${money(claim.paidCents)}</strong><div class="subvalue">Issued less recoveries</div></div><div class="financial-item"><small>Recoveries</small><strong class="recovery">${money(sums.recoveries)}</strong><div class="subvalue">Money returned</div></div><div class="financial-item"><small>Limit remaining</small><strong>${money(limitRemaining)}</strong><div class="subvalue">After payments & recoveries</div></div><div class="financial-item"><small>Deductible applied</small><strong>${money(policy.deductibleCents)}</strong><div class="subvalue">Once for this claim</div></div><div class="financial-item"><small>Gross issued</small><strong>${money(sums.gross)}</strong><div class="subvalue">Before recoveries</div></div></div><div class="reserve-editor"><form id="reserve-form"><div class="reserve-form-row"><div class="field"><label for="reserve-amount">Current reserve</label><div class="money-input"><input id="reserve-amount" name="reserve" inputmode="decimal" value="${h(dollars(claim.reserveCents))}" ${permissions.patch ? '' : 'disabled'} aria-describedby="reserve-hint"></div><p class="hint" id="reserve-hint">Deductible ${money(policy.deductibleCents)} applied once per claim.</p></div>${permissions.patch ? '<button type="submit" class="button button-secondary">Save reserve</button>' : ''}</div><input type="hidden" name="version" value="${h(claim.version)}"></form>${!permissions.patch ? `<p class="readonly-note">${icon('lock')}Read-only financial access</p>` : ''}</div></div></section>`;
}

function renderPaymentsPanel(payments, permissions) {
  return `<section class="panel" id="payments-section"><div class="panel-header"><div><h2>Payments & recoveries</h2><p>Issued, held, void, and recovered funds</p></div>${permissions.pay ? `<button type="button" class="button button-small" data-action="new-payment">${icon('plus')}New payment</button>` : ''}</div>${payments.length ? `<div class="table-wrap"><table class="payment-table"><thead><tr><th>Payment</th><th>Date</th><th>Payee</th><th class="text-right">Amount</th><th>Status</th><th>Entered / approved by</th><th></th></tr></thead><tbody>${payments.map(payment => `<tr data-payment-row="${h(payment.id)}"><td><span class="payment-id">${h(payment.id)}</span>${payment.amountCents < 0 ? '<span class="cell-secondary">Recovery</span>' : ''}</td><td class="mono">${friendlyDate(payment.date)}</td><td>${h(payment.payee)}</td><td class="text-right money ${payment.amountCents < 0 ? 'recovery' : ''}">${payment.amountCents < 0 ? '−' : ''}${money(Math.abs(payment.amountCents))}</td><td>${paymentBadge(payment.status)}</td><td><span class="cell-primary">${h(payment.enteredByName || userName(payment.enteredBy))}</span><span class="cell-secondary">${payment.signedByName || payment.signedBy ? `Approved by ${h(payment.signedByName || userName(payment.signedBy))}` : payment.status === 'HELD' ? 'Second signature pending' : 'No second signature'}</span></td><td class="text-right">${payment.status === 'HELD' && permissions.approve ? `<button type="button" class="button button-small button-primary" data-action="approve-payment" data-payment-id="${h(payment.id)}">Approve</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty-state compact"><div class="state-icon">${icon('payment')}</div><h3>No payments recorded</h3><p>New payments and recoveries will appear here with their approval status.</p></div>`}</section>`;
}

function buildTimeline(data) {
  const notes = (data.notes || []).map(note => ({ kind: 'note', at: note.at, userName: note.userName || userName(note.userId), body: note.body, id: note.id }));
  const history = (data.history || []).map((entry, index) => ({ kind: 'history', at: entry.at, userName: entry.userName || userName(entry.userId), field: entry.field, from: entry.from, to: entry.to, id: `history-${index}` }));
  return [...notes, ...history].sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

function historyValue(entry, value) {
  if (value === null || value === undefined || value === '') return 'Not recorded';
  if (entry.field === 'reserveCents') return money(value);
  if (entry.field === 'adjusterId') return userName(value);
  if (entry.field === 'status') return titleCase(value);
  if (entry.field === 'payment' && typeof value === 'object') {
    const amount = Number(value.amountCents || 0);
    const kind = amount < 0 ? 'Recovery' : value.status === 'waiting' ? 'Held payment' : 'Issued payment';
    return `${value.id || entry.paymentId || 'Payment'} · ${kind} · ${money(Math.abs(amount))} to ${value.payee || 'recorded payee'}`;
  }
  if (entry.field === 'paymentApproval') {
    if (typeof value === 'object') return `${value.paymentId || entry.paymentId || 'Payment'} · Issued · signed by ${userName(value.signedBy)}`;
    if (value === 'waiting') return 'Waiting for a second signature';
    return `Second signature by ${userName(value)}`;
  }
  if (typeof value === 'object') return Object.entries(value).map(([key, item]) => `${titleCase(key)}: ${typeof item === 'object' ? JSON.stringify(item) : item}`).join(' · ');
  return String(value);
}

function renderTimeline(entries) {
  const filtered = state.timelineFilter === 'all' ? entries : entries.filter(entry => state.timelineFilter === 'notes' ? entry.kind === 'note' : entry.kind === 'history');
  if (!filtered.length) return `<div class="empty-state compact"><div class="state-icon">${icon('note')}</div><h3>No ${state.timelineFilter === 'all' ? 'activity' : state.timelineFilter} yet</h3><p>Claim notes and field changes will form a complete audit trail here.</p></div>`;
  return `<div class="timeline">${filtered.map(entry => `<article class="timeline-entry"><span class="timeline-marker ${entry.kind === 'history' ? 'history' : ''}">${icon(entry.kind === 'note' ? 'note' : 'history')}</span><div><div class="timeline-meta"><strong>${h(entry.userName || 'System')}</strong><time datetime="${h(entry.at)}">${friendlyDateTime(entry.at)}</time><span class="timeline-kind">${entry.kind === 'note' ? 'Note' : h(titleCase(entry.field))}</span></div>${entry.kind === 'note' ? `<p class="timeline-body">${h(entry.body)}</p>` : `<div class="history-change"><span>${h(titleCase(entry.field))}</span><span>${h(historyValue(entry, entry.from))}</span>${icon('arrow')}<strong>${h(historyValue(entry, entry.to))}</strong></div>`}</div></article>`).join('')}</div>`;
}

function renderDetailExceptions(exceptions) {
  return `<section class="panel"><div class="panel-header"><h2>Exceptions</h2>${exceptions.length ? `<span class="status-badge status-held">${number(exceptions.length)}</span>` : ''}</div>${exceptions.length ? `<div class="exception-list">${exceptions.map(item => `<article class="exception-item"><span class="severity-line ${String(item.severity).toLowerCase() === 'high' ? 'high' : ''}"></span><div><h3 class="exception-title">${h(item.title || titleCase(item.type))}</h3><p class="exception-detail">${h(item.detail)}</p><div class="exception-type">${h(titleCase(item.type))}</div></div></article>`).join('')}</div>` : '<div class="panel-body"><p class="muted small" style="margin:0">No data quality exceptions on this claim.</p></div>'}</section>`;
}

function renderClaimActionBar(claim, permissions, intake) {
  if (state.user.role === 'AUDITOR') return `<div class="claim-action-bar"><span class="action-context"><strong>Read-only audit access</strong>Mutating controls are unavailable</span><a class="button" href="${h(state.lastClaimsHash)}">Back to claims</a></div>`;
  return `<div class="claim-action-bar"><span class="action-context"><strong>${h(claim.id)} · Version ${h(claim.version)}</strong>${intake ? 'Review and hand off to an adjuster' : 'Actions are recorded in claim history'}</span>${permissions.note ? `<button type="button" class="button" data-action="add-note">${icon('note')}Add note</button>` : ''}${permissions.assign ? `<button type="button" class="button" data-action="assign-claim">${icon('assign')}${intake ? 'Handoff' : 'Assign / handoff'}</button>` : ''}${!intake && permissions.patch && claim.status !== 'DECIDED' && claim.status !== 'CLOSED' ? `<button type="button" class="button button-secondary" data-action="mark-decided">${icon('check')}Mark decided</button>` : ''}${!intake && permissions.pay && claim.status !== 'CLOSED' ? `<button type="button" class="button" data-action="new-payment">${icon('payment')}New payment</button>` : ''}${!intake && permissions.patch && claim.status !== 'CLOSED' ? `<button type="button" class="button button-primary" data-action="close-claim">Close claim</button>` : ''}</div>`;
}

function renderReports() {
  const data = state.analytics || {};
  const report = data.report || {};
  const products = data.products || [];
  const workload = data.workload || [];
  els.main.innerHTML = `<div class="page reports-page">${pageHeader('Supervisor analytics', 'Claims report', `Tuesday, December 1, 2026 · ${h(state.user.role === 'AUDITOR' ? 'All offices · read-only' : `${state.user.team} team`)}`, `<a class="button" href="${h(state.lastClaimsHash)}">Open claims register${icon('arrow')}</a>`)}<section class="card-grid" aria-label="Report key performance indicators">${kpiCard('Open claims', number(report.openClaims), 'All claims not closed', { metric: 'open' }, { iconName: 'claims' })}${kpiCard('Open reserve', money(report.openReserveCents), 'Reserve on open claims', { metric: 'reserve' }, { iconName: 'money' })}${kpiCard('Net paid', money(report.paidCents), 'Including closed claims', { metric: 'paid' }, { iconName: 'payment' })}${kpiCard('Overdue', number(report.overdueClaims), 'Idle for more than 30 days', { metric: 'overdue', overdue: 1 }, { alert: Number(report.overdueClaims) > 0, iconName: 'clock' })}</section><div class="analytics-grid analytics-section"><div class="stack"><section class="panel"><div class="panel-header"><div><h2>Losses against premium</h2><p>Reserves and net paid by product, with annual premium context</p></div></div>${renderProductReport(products)}</section>${renderWorkloadReport(workload)}</div><aside class="stack">${renderAgingPanel(data.aging || [])}${renderApprovalsPanel(data.approvals || [])}${renderExceptionsPanel(data.exceptions || [])}</aside></div></div>`;
}

function renderProductReport(products) {
  if (!products.length) return '<div class="empty-state compact"><h3>No product data</h3><p>Product report rows will appear when claims are available.</p></div>';
  return `<div class="table-wrap"><table class="report-table"><thead><tr><th>Product</th><th class="text-right">Open</th><th class="text-right">Reserve</th><th class="text-right">Net paid</th><th class="text-right">Premium</th><th>Loss ratio</th></tr></thead><tbody>${products.map(row => {
    const ratio = Number(row.lossRatio || 0);
    const percent = ratio * 100;
    const filter = JSON.stringify({ product: row.product });
    return `<tr><td><button type="button" class="data-link" data-action="claims-filter" data-filters="${h(filter)}">${h(productName(row.product))}</button></td><td class="text-right"><button type="button" class="data-link" data-action="claims-filter" data-filters="${h(JSON.stringify({ product: row.product, metric: 'open' }))}">${number(row.openClaims)}</button></td><td class="text-right money"><button type="button" class="data-link" data-action="claims-filter" data-filters="${h(JSON.stringify({ product: row.product, metric: 'reserve' }))}">${money(row.reserveCents)}</button></td><td class="text-right money"><button type="button" class="data-link" data-action="claims-filter" data-filters="${h(JSON.stringify({ product: row.product, metric: 'paid' }))}">${money(row.paidCents)}</button></td><td class="text-right money"><button type="button" class="data-link" data-action="claims-filter" data-filters="${h(filter)}">${money(row.premiumCents)}</button></td><td><button type="button" class="data-link ratio-cell" data-action="claims-filter" data-filters="${h(filter)}" aria-label="${h(productName(row.product))} loss ratio ${percent.toFixed(1)} percent"><span class="ratio-track"><span class="ratio-fill ${percent > 80 ? 'high' : ''}" style="width:${Math.min(100, Math.max(1, percent))}%"></span></span><span>${percent.toFixed(1)}%</span></button></td></tr>`;
  }).join('')}</tbody></table></div>`;
}

function renderWorkloadReport(workload) {
  return `<section class="panel"><div class="panel-header"><div><h2>Adjuster workload</h2><p>Open claim counts, overdue work, and financial exposure</p></div></div><div class="table-wrap"><table class="report-table"><thead><tr><th>Adjuster</th><th class="text-right">Open claims</th><th class="text-right">Overdue</th><th class="text-right">Open reserve</th></tr></thead><tbody>${workload.length ? workload.map(row => `<tr><td><button type="button" class="data-link workload-name" data-action="claims-filter" data-filters="${h(JSON.stringify({ adjusterId: row.adjusterId }))}"><span class="avatar">${h(initials(row.name))}</span>${h(row.name)}</button></td><td class="text-right"><button type="button" class="data-link" data-action="claims-filter" data-filters="${h(JSON.stringify({ adjusterId: row.adjusterId, metric: 'open' }))}">${number(row.openClaims)}</button></td><td class="text-right"><button type="button" class="data-link ${row.overdueClaims ? 'text-danger' : ''}" data-action="claims-filter" data-filters="${h(JSON.stringify({ adjusterId: row.adjusterId, overdue: 1 }))}">${number(row.overdueClaims)}</button></td><td class="text-right money"><button type="button" class="data-link" data-action="claims-filter" data-filters="${h(JSON.stringify({ adjusterId: row.adjusterId, metric: 'reserve' }))}">${money(row.reserveCents)}</button></td></tr>`).join('') : '<tr><td colspan="4"><div class="empty-state compact"><p>No assigned workload in this scope.</p></div></td></tr>'}</tbody></table></div></section>`;
}

const EXCEPTION_EXPLANATIONS = {
  coverage: 'The recorded loss type, policy period, or coverage codes need review before a coverage decision is relied on.',
  payment: 'A payment amount, status, approval, or recovery differs from the financial controls expected for this claim.',
  reserve: 'The reserve does not agree with the estimate, payment activity, deductible, or current claim state.',
  policy: 'Policy information is missing, inactive, duplicated, or inconsistent with the attached claim.',
  customer: 'Customer contact or identity information is incomplete or appears in more than one record.',
  assignment: 'The claim is unassigned, assigned to a former employee, or sits outside the expected team.',
  activity: 'The claim has passed an activity threshold and may require a note, review, or closure.',
  financial: 'A financial total or policy limit needs reconciliation.'
};

function renderExceptions() {
  const groups = new Map();
  for (const item of state.exceptions) {
    const type = item.type || 'other';
    if (!groups.has(type)) groups.set(type, []);
    groups.get(type).push(item);
  }
  els.main.innerHTML = `<div class="page exceptions-page">${pageHeader('Data quality', 'Exceptions & reconciliation', `${number(state.exceptions.length)} items across ${groups.size} categories · ${h(state.user.role === 'AUDITOR' ? 'All offices' : state.user.team || 'Current scope')}`, `<button type="button" class="button" data-action="retry-route">${icon('history')}Run checks again</button>`)}<div class="exception-summary">${[...groups.entries()].map(([type, items]) => `<span class="exception-category"><strong>${number(items.length)}</strong>${h(titleCase(type))}</span>`).join('')}</div>${groups.size ? [...groups.entries()].map(([type, items]) => `<section class="exception-group"><div class="exception-group-header"><h2>${h(titleCase(type))}</h2><span>${number(items.length)} ${items.length === 1 ? 'item' : 'items'}</span></div><p class="exception-explanation">${h(EXCEPTION_EXPLANATIONS[String(type).toLowerCase()] || 'This record did not pass a data consistency check. Review the explanation and source claim before making a correction.')}</p><div class="panel">${items.map(item => `<article class="exception-full-item"><span class="severity-label ${String(item.severity).toLowerCase() === 'high' ? 'high' : ''}">${h(item.severity || 'Review')}</span><div><h3 class="exception-title">${h(item.title || titleCase(item.type))}</h3><p class="exception-detail">${h(item.detail)}</p><div class="exception-type">${h(item.entityId ? `Entity ${item.entityId}` : type)}</div></div>${item.claimId ? `<a class="button button-small" href="#claim/${encodeURIComponent(item.claimId)}">Open ${h(item.claimId)}${icon('arrow')}</a>` : ''}</article>`).join('')}</div></section>`).join('') : `<div class="panel empty-state"><div class="state-icon">${icon('shield')}</div><h3>All checks are clear</h3><p>No coverage, financial, assignment, policy, or activity exceptions were found in your scope.</p></div>`}</div>`;
}

function renderIntake() {
  const queue = state.dashboard?.intakeQueue || [];
  const losses = Object.entries(state.codes.losses || {}).map(([value, label]) => ({ value, label }));
  const adjusters = state.users.filter(user => user.role === 'ADJUSTER' && !user.left).map(user => ({ value: user.id, label: `${user.name} · ${user.team}` }));
  els.main.innerHTML = `<div class="page intake-page">${pageHeader('First notice of loss', 'Record a new claim', 'Capture the loss accurately, then hand it to the right claims team.', `<a class="button" href="${h(claimsHash({ unassigned: 1 }))}">View intake queue${icon('arrow')}</a>`)}<div class="intake-layout"><section class="panel"><div class="panel-header"><div><h2>Loss details</h2><p>Required fields are marked with an asterisk</p></div></div><div class="panel-body"><form id="new-claim-form"><div class="form-grid"><div class="field full"><label for="intake-policy">Policy ID <span class="required">*</span></label><input id="intake-policy" name="policyId" required autocomplete="off" placeholder="e.g. HP-C-427269"><p class="hint">Use customer lookup to find and select a policy, or enter the full policy ID.</p></div><div class="field"><label for="intake-loss">Loss type <span class="required">*</span></label><select id="intake-loss" name="lossCode" required>${fieldOptions(losses, '', 'Choose loss type')}</select></div><div class="field"><label for="intake-adjuster">Assign adjuster</label><select id="intake-adjuster" name="adjusterId">${fieldOptions(adjusters, '', 'Leave unassigned')}</select></div><div class="field"><label for="intake-loss-date">Date of loss <span class="required">*</span></label><input id="intake-loss-date" name="lossDate" type="date" max="${h(state.businessDate)}" required></div><div class="field"><label for="intake-reported-date">Reported date <span class="required">*</span></label><input id="intake-reported-date" name="reportedDate" type="date" value="${h(state.businessDate)}" max="${h(state.businessDate)}" required></div><div class="field full"><label for="intake-place">Loss location <span class="required">*</span></label><input id="intake-place" name="place" required placeholder="Street address or a clear description of the place"></div><div class="field full"><label for="intake-description">What happened? <span class="required">*</span></label><textarea id="intake-description" name="description" required placeholder="Record the customer’s account plainly, including damage and any immediate safety concerns."></textarea></div><div class="field"><label for="intake-estimate">Initial estimate (USD)</label><div class="money-input"><input id="intake-estimate" name="estimate" inputmode="decimal" placeholder="0.00"></div></div><div class="field"><label for="intake-reserve">Initial reserve (USD)</label><div class="money-input"><input id="intake-reserve" name="reserve" inputmode="decimal" placeholder="0.00"></div></div></div><div style="display:flex;justify-content:flex-end;margin-top:20px"><button type="submit" class="button button-primary button-large">Create claim & open workspace${icon('arrow')}</button></div></form></div></section><aside class="stack"><section class="panel"><div class="panel-header"><div><h2>Customer & policy lookup</h2><p>Search by customer name or policy ID</p></div></div><div class="panel-body"><form id="customer-lookup-form"><div class="field"><label for="customer-query">Customer search</label><div style="display:flex;gap:7px"><input id="customer-query" name="q" type="search" required placeholder="Name or policy"><button type="submit" class="button">Find</button></div></div></form><div id="customer-results" class="customer-results">${renderCustomerResults()}</div></div></section><section class="panel"><div class="panel-header"><div><h2>Waiting for handoff</h2><p>${number(queue.length)} claims in the intake queue</p></div></div>${renderPriorityList(queue.slice(0, 3), true)}</section></aside></div></div>`;
}

function renderCustomerResults() {
  if (!state.intakeCustomers.length) return '<p class="muted small" style="margin:12px 0 0">Search results and available policy periods will appear here.</p>';
  return state.intakeCustomers.map(customer => `<article class="customer-result"><div class="customer-result-top"><strong>${h(customer.name)}</strong><span class="subtle small">${h(customer.id)}</span></div><p>${h([customer.address, customer.town].filter(Boolean).join(', '))}</p><div class="policy-options">${(customer.policies || []).map(policy => `<label class="policy-option"><input type="radio" name="selected-policy" value="${h(policy.id)}" data-action="select-policy"><span>${h(policy.id)} · ${h(policy.product)} · ${friendlyDate(policy.startDate, { year: false })}–${policy.endDate ? friendlyDate(policy.endDate, { year: false }) : 'Ongoing'}</span></label>`).join('') || '<span class="subtle small">No policies found</span>'}</div></article>`).join('');
}

function openPersonMenu() {
  openDialog({
    title: 'Switch workspace',
    subtitle: 'Your role determines claim scope and available actions',
    body: `<div class="person-dialog-groups">${(() => { const container = document.createElement('div'); renderPersonPicker(state.users, container, true); return container.innerHTML; })()}</div><div class="dialog-callout info">Switching person creates a new backend session. Your list filters remain in the URL, but claim permissions and financial visibility update immediately.</div>`,
    wide: false
  });
}

function openShortcuts() {
  const shortcuts = [
    ['/', 'Focus global search'], ['j / k', 'Move down / up a claim row'], ['Enter', 'Open focused claim'], ['x', 'Select focused claim'], ['Shift + X', 'Select a range of rows'], ['g then c', 'Go to claims'], ['g then m', 'Go to morning'], ['g then r', 'Go to reports'], ['?', 'Open this shortcut guide'], ['Esc', 'Close dialog or clear focus']
  ];
  openDialog({ title: 'Keyboard shortcuts', subtitle: 'Move through the claims register without leaving the keyboard', body: `<div class="shortcut-list">${shortcuts.map(([key, label]) => `<div class="shortcut-row"><span>${h(label)}</span><kbd>${h(key)}</kbd></div>`).join('')}</div>` });
}

function openSaveView() {
  openDialog({
    title: 'Save current view',
    subtitle: 'Save the exact filters, search, and sort order',
    body: `<form id="save-view-form"><div class="field"><label for="view-name">View name <span class="required">*</span></label><input id="view-name" name="name" required maxlength="60" placeholder="e.g. North Shore overdue auto claims"><p class="hint">Page position is not saved. The view always opens on its first page.</p></div></form>`,
    footer: '<button type="button" class="button" data-action="close-dialog">Cancel</button><button type="submit" form="save-view-form" class="button button-primary">Save view</button>',
    focus: '#view-name'
  });
}

function openBulkDialog() {
  const ids = [...state.claims.selected];
  if (!ids.length) return;
  const intake = state.user.role === 'INTAKE';
  const adjusters = state.users.filter(user => user.role === 'ADJUSTER' && !user.left);
  openDialog({
    title: intake ? 'Bulk claim handoff' : 'Bulk update claims',
    subtitle: `${ids.length} selected ${ids.length === 1 ? 'claim' : 'claims'}`,
    body: `<form id="bulk-form"><div class="form-grid"><div class="field ${intake ? 'full' : ''}"><label for="bulk-adjuster">Assign to adjuster</label><select id="bulk-adjuster" name="adjusterId"><option value="">Keep current assignment</option>${adjusters.map(user => `<option value="${h(user.id)}">${h(user.name)} · ${h(user.team)}</option>`).join('')}</select></div>${!intake ? `<div class="field"><label for="bulk-status">Set status</label><select id="bulk-status" name="status"><option value="">Keep current status</option>${Object.entries(STATUS_LABELS).filter(([status]) => status !== 'NEW').map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></div>` : ''}</div><div class="dialog-callout info">Only fields you select will change. Any claims that fail validation will be reported individually; successful updates will not be rolled back.</div></form>`,
    footer: `<button type="button" class="button" data-action="close-dialog">Cancel</button><button type="submit" form="bulk-form" class="button button-primary">${intake ? 'Hand off claims' : 'Update claims'}</button>`
  });
}

function openAssignment() {
  const claim = state.detail?.claim;
  if (!claim) return;
  const adjusters = state.users.filter(user => user.role === 'ADJUSTER' && !user.left);
  openDialog({
    title: state.user.role === 'INTAKE' ? 'Hand off claim' : 'Assign claim',
    subtitle: `${claim.id} · ${claim.customerName}`,
    body: `<form id="assignment-form"><div class="field"><label for="assignment-adjuster">Adjuster <span class="required">*</span></label><select id="assignment-adjuster" name="adjusterId" required><option value="">Choose an adjuster…</option>${adjusters.map(user => `<option value="${h(user.id)}" ${claim.adjusterId === user.id ? 'selected' : ''}>${h(user.name)} · ${h(user.team)}</option>`).join('')}</select><p class="hint">The new owner will see this claim in their morning queue.</p></div><input type="hidden" name="version" value="${h(claim.version)}"></form>`,
    footer: `<button type="button" class="button" data-action="close-dialog">Cancel</button><button type="submit" form="assignment-form" class="button button-primary">${state.user.role === 'INTAKE' ? 'Complete handoff' : 'Save assignment'}</button>`
  });
}

function openNote() {
  const claim = state.detail?.claim;
  if (!claim) return;
  openDialog({
    title: 'Add claim note',
    subtitle: `${claim.id} · Notes become part of the permanent claim record`,
    body: `<form id="note-form"><div class="field"><label for="note-body">Note <span class="required">*</span></label><textarea id="note-body" name="body" required maxlength="4000" placeholder="Record a customer conversation, decision, or next step…"></textarea><p class="hint">Be clear and factual. Notes are visible to other claims roles and auditors.</p></div></form>`,
    footer: '<button type="button" class="button" data-action="close-dialog">Cancel</button><button type="submit" form="note-form" class="button button-primary">Add note</button>',
    focus: '#note-body'
  });
}

function suggestedPayment() {
  const { claim, policy, payments = [] } = state.detail;
  const sums = paymentSums(payments);
  return Math.max(0, Number(claim.estimateCents || 0) - Number(policy?.deductibleCents || 0) - sums.issuedHeld);
}

function openPayment() {
  const { claim, policy } = state.detail || {};
  if (!claim) return;
  const suggested = suggestedPayment();
  const sums = paymentSums(state.detail.payments || []);
  const key = `claim-${claim.id}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
  openDialog({
    title: 'New payment',
    subtitle: `${claim.id} · ${claim.customerName}`,
    body: `<form id="payment-form"><div class="calculation-box"><div class="calculation-row"><span>Repair estimate</span><strong>${money(claim.estimateCents)}</strong></div><div class="calculation-row"><span>Less deductible (applied once)</span><strong>−${money(policy.deductibleCents)}</strong></div><div class="calculation-row"><span>Less prior gross issued or held</span><strong>−${money(sums.issuedHeld)}</strong></div><div class="calculation-row total"><span>Suggested payment</span><strong>${money(suggested)}</strong></div></div><div class="form-grid"><div class="field"><label for="payment-amount">Payment amount (USD) <span class="required">*</span></label><div class="money-input"><input id="payment-amount" name="amount" required inputmode="decimal" value="${h(dollars(suggested))}" aria-describedby="payment-after-deductible"></div></div><div class="field"><label for="payment-payee">Payee <span class="required">*</span></label><input id="payment-payee" name="payee" required maxlength="160" placeholder="Person or business receiving payment"></div><div class="field full"><label for="payment-key">Idempotency key <span class="required">*</span></label><input id="payment-key" name="key" required readonly value="${h(key)}"><p class="hint">Generated automatically to prevent a duplicate if the request is retried.</p></div></div><p class="hint" id="payment-after-deductible" style="margin-top:12px">The submitted amount is after deductible. It is not reduced again by the portal.</p><div id="payment-authority-message"></div></form>`,
    footer: '<span class="footer-note">Payment activity is added to claim history</span><button type="button" class="button" data-action="close-dialog">Cancel</button><button type="submit" form="payment-form" class="button button-primary">Submit payment</button>',
    focus: '#payment-payee'
  });
  updatePaymentAuthority();
}

function updatePaymentAuthority() {
  const input = $('#payment-amount', els.dialog);
  const target = $('#payment-authority-message', els.dialog);
  if (!input || !target) return;
  let amount = 0;
  try { amount = parseMoney(input.value); } catch { /* The submit handler presents validation. */ }
  const limit = Number(state.user.payLimitCents || 0);
  target.className = amount > limit ? 'dialog-callout' : 'dialog-callout info';
  target.innerHTML = amount > limit
    ? `<strong>Second signature required.</strong> ${money(amount)} exceeds your ${money(limit)} payment authority. The payment will be held until a supervisor approves it.`
    : `<strong>Within your payment authority.</strong> Your current limit is ${money(limit)} per payment.`;
}

function openCloseClaim() {
  const claim = state.detail?.claim;
  if (!claim) return;
  const held = (state.detail.payments || []).filter(payment => payment.status === 'HELD');
  openDialog({
    title: 'Close this claim?',
    subtitle: `${claim.id} · ${claim.customerName}`,
    body: `<form id="close-claim-form"><p class="dialog-message">Confirm that the coverage decision, payments, reserve, and customer follow-up are complete. Closing adds a permanent entry to the claim history.</p>${held.length ? `<div class="dialog-callout danger">${number(held.length)} payment${held.length === 1 ? ' is' : 's are'} still held for approval. The backend may prevent closure until every pending payment is resolved.</div>` : ''}${Number(claim.reserveCents) !== 0 ? `<div class="dialog-callout">The current reserve is ${money(claim.reserveCents)}. Set it to $0.00 before closing if no further exposure remains.</div>` : ''}<input type="hidden" name="version" value="${h(claim.version)}"></form>`,
    footer: '<button type="button" class="button" data-action="close-dialog">Keep claim open</button><button type="submit" form="close-claim-form" class="button button-danger">Confirm close</button>'
  });
}

async function refreshClaim(id = state.detail?.claim?.id) {
  const data = await api(`/api/claims/${encodeURIComponent(id)}/full`);
  if (state.route?.name === 'claim' && state.route.id === id) {
    state.detail = data;
    renderClaimDetail();
  }
  return data;
}

async function approvePayment(paymentId) {
  const button = $(`[data-action="approve-payment"][data-payment-id="${CSS.escape(paymentId)}"]`);
  if (button) { button.disabled = true; button.classList.add('loading'); }
  try {
    const result = await api(`/api/payments/${encodeURIComponent(paymentId)}/approve`, { method: 'POST' });
    toast(`Payment ${result.id || paymentId} is approved and issued.`, 'success', 'Second signature recorded');
    if (state.route?.name === 'claim') await refreshClaim();
    else state.routePromise = renderRoute();
    if (state.routePromise) await state.routePromise;
    return result;
  } catch (error) {
    if (button) { button.disabled = false; button.classList.remove('loading'); }
    throw error;
  }
}

async function exportClaims() {
  const query = claimsQuery();
  query.delete('page');
  query.delete('pageSize');
  const button = $('[data-action="export-claims"]');
  if (button) { button.disabled = true; button.classList.add('loading'); }
  try {
    const response = await fetch(`/api/export?${query.toString()}`, { credentials: 'same-origin', headers: { Accept: 'text/csv' } });
    if (!response.ok) {
      let message = `Export failed (${response.status}).`;
      try { const data = await response.json(); message = data.error || message; } catch { /* Keep status message. */ }
      const error = new Error(message); error.status = response.status; throw error;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `harbor-pine-claims-${state.businessDate}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`The current ${number(state.claims.total)} filtered claims were exported with the visible role-appropriate columns.`, 'success', 'CSV ready');
  } catch (error) {
    handleError(error, 'Export failed');
  } finally {
    if (button) { button.disabled = false; button.classList.remove('loading'); }
  }
}

function updateRowSelection() {
  for (const row of $$('[data-claim-row]', els.main)) {
    const id = row.dataset.claimRow;
    row.classList.toggle('selected', state.claims.selected.has(id));
    const checkbox = $('[data-select-claim]', row);
    if (checkbox) checkbox.checked = state.claims.selected.has(id);
  }
  const all = state.claims.rows.length > 0 && state.claims.rows.every(row => state.claims.selected.has(row.id));
  const selectPage = $('#select-page');
  if (selectPage) selectPage.checked = all;
}

function focusClaimRow(index) {
  const rows = $$('[data-claim-row]', els.main);
  if (!rows.length) return;
  state.claims.keyboardIndex = Math.max(0, Math.min(rows.length - 1, index));
  rows.forEach((row, rowIndex) => row.classList.toggle('keyboard-row', rowIndex === state.claims.keyboardIndex));
  const row = rows[state.claims.keyboardIndex];
  row.focus({ preventScroll: true });
  row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function selectedFiltersFromForm(form) {
  const data = new FormData(form);
  const filters = {};
  for (const key of FILTER_KEYS) {
    const current = state.route?.name === 'claims' ? state.route.query.get(key) : null;
    if (current) filters[key] = current;
    if (data.has(key)) {
      const value = String(data.get(key) || '').trim();
      if (value) filters[key] = value;
      else delete filters[key];
    }
  }
  return filters;
}

/* Event delegation */
document.addEventListener('click', async event => {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) {
    const row = event.target.closest('[data-claim-row]');
    if (row && !event.target.closest('a,button,input,select,textarea')) location.hash = `#claim/${encodeURIComponent(row.dataset.claimRow)}`;
    return;
  }
  const action = trigger.dataset.action;
  try {
    if (action === 'sign-in' || action === 'switch-user') {
      trigger.disabled = true;
      trigger.classList.add('loading');
      await signIn(trigger.dataset.userId, { navigateHome: true, quiet: state.filmRunning });
      if (els.dialog.open) closeDialog();
    } else if (action === 'person-menu') openPersonMenu();
    else if (action === 'shortcuts') openShortcuts();
    else if (action === 'close-dialog') closeDialog();
    else if (action === 'dismiss-toast') trigger.closest('.toast')?.remove();
    else if (action === 'retry-route') state.routePromise = renderRoute();
    else if (action === 'claims-filter') goClaims(JSON.parse(trigger.dataset.filters || '{}'));
    else if (action === 'clear-filters') goClaims({});
    else if (action === 'remove-filter') goClaims({ [trigger.dataset.filterKey]: null, page: 1 }, { preserve: true });
    else if (action === 'claims-page') goClaims({ page: trigger.dataset.page }, { preserve: true });
    else if (action === 'sort-claims') goClaims({ sort: trigger.dataset.sort, dir: trigger.dataset.dir, page: 1 }, { preserve: true });
    else if (action === 'clear-selection') { state.claims.selected.clear(); renderClaims(); }
    else if (action === 'save-view') openSaveView();
    else if (action === 'apply-view') {
      const id = $('#saved-view')?.value;
      const view = state.savedViews.find(item => String(item.id) === String(id));
      if (!view) return toast('Choose a saved view to apply.', 'error');
      const filters = typeof view.filters === 'string' ? JSON.parse(view.filters) : (view.filters || {});
      goClaims({ ...filters, page: 1 });
    } else if (action === 'delete-view') {
      const id = $('#saved-view')?.value;
      const view = state.savedViews.find(item => String(item.id) === String(id));
      if (!view) return toast('Choose a saved view to delete.', 'error');
      openDialog({ title: 'Delete saved view?', subtitle: view.name, body: '<p class="dialog-message">This only removes the saved filter. No claims are changed.</p>', footer: `<button type="button" class="button" data-action="close-dialog">Cancel</button><button type="button" class="button button-danger" data-action="confirm-delete-view" data-view-id="${h(view.id)}">Delete view</button>` });
    } else if (action === 'confirm-delete-view') {
      trigger.disabled = true;
      await api(`/api/views/${encodeURIComponent(trigger.dataset.viewId)}`, { method: 'DELETE' });
      closeDialog();
      toast('Saved view deleted.');
      state.routePromise = renderRoute();
    } else if (action === 'export-claims') await exportClaims();
    else if (action === 'bulk-dialog') openBulkDialog();
    else if (action === 'assign-claim') openAssignment();
    else if (action === 'add-note') openNote();
    else if (action === 'new-payment') openPayment();
    else if (action === 'close-claim') openCloseClaim();
    else if (action === 'mark-decided') await patchClaim({ status: 'DECIDED' }, 'Claim marked decided.');
    else if (action === 'approve-payment') await approvePayment(trigger.dataset.paymentId);
    else if (action === 'timeline-filter') { state.timelineFilter = trigger.dataset.filter; renderClaimDetail(); }
    else if (action === 'reload-claim') { closeDialog(); await go(`#claim/${encodeURIComponent(trigger.dataset.claimId)}`); toast('Latest claim version loaded.'); }
    else if (action === 'select-policy') { const input = $('#intake-policy'); if (input) input.value = trigger.value; }
    else if (action === 'film-assign') { /* Film uses the same assignment form and submit workflow. */ }
  } catch (error) {
    handleError(error);
    if (trigger.isConnected) { trigger.disabled = false; trigger.classList.remove('loading'); }
  }
});

document.addEventListener('change', event => {
  const target = event.target;
  if (target.matches('#claims-filter-form select')) {
    const filters = selectedFiltersFromForm($('#claims-filter-form'));
    filters.q = $('#claim-search').value.trim();
    goClaims(filters);
  } else if (target.id === 'page-size') {
    goClaims({ pageSize: target.value, page: 1 }, { preserve: true });
  } else if (target.id === 'select-page') {
    for (const row of state.claims.rows) target.checked ? state.claims.selected.add(row.id) : state.claims.selected.delete(row.id);
    renderClaims();
  } else if (target.matches('[data-select-claim]')) {
    target.checked ? state.claims.selected.add(target.dataset.selectClaim) : state.claims.selected.delete(target.dataset.selectClaim);
    renderClaims();
  } else if (target.matches('[data-action="select-policy"]')) {
    const input = $('#intake-policy');
    if (input) input.value = target.value;
  }
});

document.addEventListener('input', event => {
  if (event.target.id === 'payment-amount') updatePaymentAuthority();
});

$('#global-search-form').addEventListener('submit', event => {
  event.preventDefault();
  goClaims({ q: els.globalSearch.value.trim() });
  els.globalSearch.blur();
});

document.addEventListener('submit', async event => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  if (form.id === 'global-search-form') return;
  event.preventDefault();
  try {
    if (form.id === 'claims-filter-form') {
      goClaims(selectedFiltersFromForm(form));
    } else if (form.id === 'save-view-form') {
      setSubmitBusy(form, true, 'Saving…');
      const name = String(new FormData(form).get('name') || '').trim();
      const filters = Object.fromEntries(claimsQuery().entries());
      delete filters.page;
      await api('/api/views', { method: 'POST', body: { name, filters } });
      closeDialog();
      toast(`“${name}” is ready in your saved views.`);
      state.routePromise = renderRoute();
    } else if (form.id === 'bulk-form') {
      const data = new FormData(form);
      const adjusterId = String(data.get('adjusterId') || '');
      const status = String(data.get('status') || '');
      if (!adjusterId && !status) throw new Error('Choose an adjuster or status to update.');
      setSubmitBusy(form, true, 'Updating…');
      const result = await api('/api/claims/bulk', { method: 'POST', body: { ids: [...state.claims.selected], ...(adjusterId ? { adjusterId } : {}), ...(status ? { status } : {}) } });
      closeDialog();
      state.claims.selected.clear();
      if (result.errors?.length) {
        openDialog({ title: `${number(result.updated)} claims updated`, subtitle: 'Some selected claims need individual attention', body: `<p class="dialog-message">Successful changes were saved. Review the errors below, then open each claim to resolve them.</p><div class="dialog-callout danger">${result.errors.map(item => `<div><strong>${h(item.id)}</strong>: ${h(item.error)}</div>`).join('')}</div>`, footer: '<button type="button" class="button button-primary" data-action="close-dialog">Done</button>' });
      } else toast(`${number(result.updated)} claims were updated.`, 'success', 'Bulk update complete');
      state.routePromise = renderRoute();
    } else if (form.id === 'assignment-form') {
      const data = new FormData(form);
      setSubmitBusy(form, true, 'Assigning…');
      await patchClaim({ adjusterId: String(data.get('adjusterId')), version: Number(data.get('version')) }, state.user.role === 'INTAKE' ? 'Claim handed off successfully.' : 'Claim assignment updated.');
      closeDialog();
    } else if (form.id === 'reserve-form') {
      const data = new FormData(form);
      setSubmitBusy(form, true, 'Saving…');
      await patchClaim({ reserveCents: parseMoney(data.get('reserve'), 'Reserve'), version: Number(data.get('version')) }, 'Reserve updated.');
    } else if (form.id === 'note-form') {
      const body = String(new FormData(form).get('body') || '').trim();
      if (!body) throw new Error('Write a note before saving.');
      setSubmitBusy(form, true, 'Adding…');
      await api(`/api/claims/${encodeURIComponent(state.detail.claim.id)}/notes`, { method: 'POST', body: { body } });
      closeDialog();
      await refreshClaim();
      toast('Your note was added to the claim timeline.');
    } else if (form.id === 'payment-form') {
      await submitPaymentForm(form);
    } else if (form.id === 'close-claim-form') {
      const data = new FormData(form);
      setSubmitBusy(form, true, 'Closing…');
      await patchClaim({ status: 'CLOSED', version: Number(data.get('version')) }, 'Claim closed successfully.', { keepDialogOnError: true });
      closeDialog();
    } else if (form.id === 'customer-lookup-form') {
      const query = String(new FormData(form).get('q') || '').trim();
      setSubmitBusy(form, true, 'Finding…');
      state.intakeCustomers = await api(`/api/customers?q=${encodeURIComponent(query)}`);
      const results = $('#customer-results');
      if (results) results.innerHTML = renderCustomerResults();
    } else if (form.id === 'new-claim-form') {
      const data = new FormData(form);
      const body = {
        policyId: String(data.get('policyId') || '').trim(),
        lossCode: String(data.get('lossCode') || ''),
        lossDate: String(data.get('lossDate') || ''),
        reportedDate: String(data.get('reportedDate') || ''),
        place: String(data.get('place') || '').trim(),
        description: String(data.get('description') || '').trim()
      };
      if (String(data.get('adjusterId') || '')) body.adjusterId = String(data.get('adjusterId'));
      if (String(data.get('estimate') || '').trim()) body.estimateCents = parseMoney(data.get('estimate'), 'Estimate');
      if (String(data.get('reserve') || '').trim()) body.reserveCents = parseMoney(data.get('reserve'), 'Reserve');
      setSubmitBusy(form, true, 'Creating…');
      const claim = await api('/api/claims', { method: 'POST', body });
      toast(`${claim.id} was created and is ready for review.`, 'success', 'First notice recorded');
      location.hash = `#claim/${encodeURIComponent(claim.id)}`;
    }
  } catch (error) {
    if (['close-claim-form', 'payment-form', 'assignment-form'].includes(form.id) && error.status !== 409) showDialogError(error.message);
    else handleError(error, 'Could not save');
  } finally {
    if (form.isConnected) setSubmitBusy(form, false);
  }
});

async function patchClaim(changes, successMessage, { keepDialogOnError = false, fresh = false } = {}) {
  const id = state.detail?.claim?.id || state.route?.id;
  let version = changes.version;
  if (fresh) {
    const latest = await api(`/api/claims/${encodeURIComponent(id)}/full`);
    state.detail = latest;
    version = latest.claim.version;
    if (state.route?.name === 'claim' && state.route.id === id) renderClaimDetail();
  }
  const payload = { ...changes, version: version ?? state.detail?.claim?.version };
  const updated = await api(`/api/claims/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload });
  if (successMessage) toast(successMessage);
  await refreshClaim(id);
  return updated;
}

async function submitPaymentForm(form, overrides = {}) {
  const data = new FormData(form);
  const amountCents = overrides.amountCents ?? parseMoney(data.get('amount'), 'Payment amount');
  const payee = String(overrides.payee ?? data.get('payee') ?? '').trim();
  const key = String(overrides.key ?? data.get('key') ?? '').trim();
  if (!payee) throw new Error('Enter the person or business receiving this payment.');
  if (!key) throw new Error('An idempotency key is required. Reopen the payment dialog to generate one.');
  if (amountCents <= 0) throw new Error('Payment amount must be greater than $0.00.');
  setSubmitBusy(form, true, 'Submitting…');
  const result = await api(`/api/claims/${encodeURIComponent(state.detail.claim.id)}/payments`, { method: 'POST', body: { amountCents, payee, key } });
  closeDialog();
  await refreshClaim();
  toast(result.status === 'waiting' ? `Payment ${result.id} is held for a supervisor’s second signature.` : `Payment ${result.id} was issued to ${payee}.`, 'success', result.status === 'waiting' ? 'Approval required' : 'Payment submitted');
  return result;
}

els.dialog.addEventListener('cancel', () => { state.lastFocus?.focus?.(); });
els.dialog.addEventListener('click', event => {
  if (event.target === els.dialog) {
    const rect = els.dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeDialog();
  }
});

document.addEventListener('keydown', event => {
  const editing = event.target.matches('input, textarea, select, [contenteditable="true"]');
  if (event.key === 'Escape') {
    state.keySequence = '';
    if (els.dialog.open) return;
    if (document.activeElement?.matches('input,textarea,select')) document.activeElement.blur();
    return;
  }
  if (editing || els.dialog.open || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === '/') {
    event.preventDefault();
    els.globalSearch.focus();
    els.globalSearch.select();
    return;
  }
  if (event.key === '?') { event.preventDefault(); openShortcuts(); return; }
  if (state.keySequence === 'g') {
    const destinations = { c: state.lastClaimsHash, m: '#morning', r: '#reports' };
    if (destinations[event.key.toLowerCase()]) {
      event.preventDefault();
      location.hash = destinations[event.key.toLowerCase()];
    }
    state.keySequence = '';
    clearTimeout(state.keyTimer);
    return;
  }
  if (event.key.toLowerCase() === 'g') {
    state.keySequence = 'g';
    clearTimeout(state.keyTimer);
    state.keyTimer = setTimeout(() => { state.keySequence = ''; }, 1200);
    return;
  }
  if (state.route?.name !== 'claims') return;
  if (event.key.toLowerCase() === 'j') { event.preventDefault(); focusClaimRow(state.claims.keyboardIndex + 1); }
  else if (event.key.toLowerCase() === 'k') { event.preventDefault(); focusClaimRow(state.claims.keyboardIndex < 0 ? 0 : state.claims.keyboardIndex - 1); }
  else if (event.key === 'Enter' && state.claims.keyboardIndex >= 0) {
    const row = state.claims.rows[state.claims.keyboardIndex];
    if (row) { event.preventDefault(); location.hash = `#claim/${encodeURIComponent(row.id)}`; }
  } else if (event.key.toLowerCase() === 'x') {
    event.preventDefault();
    const index = state.claims.keyboardIndex < 0 ? 0 : state.claims.keyboardIndex;
    const row = state.claims.rows[index];
    if (!row) return;
    if (event.shiftKey && state.claims.rangeAnchor !== undefined) {
      const start = Math.min(state.claims.rangeAnchor, index);
      const end = Math.max(state.claims.rangeAnchor, index);
      for (let i = start; i <= end; i++) state.claims.selected.add(state.claims.rows[i].id);
    } else {
      state.claims.selected.has(row.id) ? state.claims.selected.delete(row.id) : state.claims.selected.add(row.id);
      state.claims.rangeAnchor = index;
    }
    state.claims.keyboardIndex = index;
    renderClaims();
    focusClaimRow(index);
  }
});

window.addEventListener('hashchange', () => { state.routePromise = renderRoute(); });

/* Film mode uses only the real routes, forms, and API-backed mutations. */
function filmHighlight(selector) {
  const element = $(selector);
  if (element) {
    element.classList.remove('film-focus');
    void element.offsetWidth;
    element.classList.add('film-focus');
    element.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  return element;
}

function createAmbientAudio() {
  const sampleRate = 22050;
  const seconds = 8;
  const samples = sampleRate * seconds;
  const buffer = new ArrayBuffer(44 + samples * 2);
  const view = new DataView(buffer);
  const write = (offset, text) => { for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)); };
  write(0, 'RIFF'); view.setUint32(4, 36 + samples * 2, true); write(8, 'WAVE'); write(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); write(36, 'data'); view.setUint32(40, samples * 2, true);
  for (let i = 0; i < samples; i++) {
    const t = i / sampleRate;
    const fade = Math.min(1, t / 1.5, (seconds - t) / 1.5);
    const pad = Math.sin(2 * Math.PI * 130.81 * t) * .024 + Math.sin(2 * Math.PI * 196 * t) * .017 + Math.sin(2 * Math.PI * 261.63 * t) * .01;
    const chime = t < 2.5 ? Math.sin(2 * Math.PI * 523.25 * t) * Math.exp(-t * 1.8) * .018 : 0;
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, (pad + chime) * fade)) * 32767, true);
  }
  const audio = $('#film-audio');
  audio.src = URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
  audio.volume = .22;
  audio.play().catch(() => { /* Autoplay can require a user gesture; film remains fully visible. */ });
}

async function filmAt(started, second, action) {
  const wait = started + second * 1000 - performance.now();
  if (wait > 0) await delay(wait);
  try {
    return await action();
  } catch (error) {
    handleError(error, 'Film step needs attention');
    return null;
  }
}

async function filmSwitch(userId, hash = '#morning') {
  await signIn(userId, { navigateHome: false, quiet: true });
  await go(hash);
}

async function filmFreshPatch(changes, message) {
  return patchClaim(changes, message, { fresh: true });
}

async function runFilm() {
  if (state.filmRunning) return;
  state.filmRunning = true;
  const started = performance.now();
  try {
    createAmbientAudio();
    await go('#morning');
    filmHighlight('.dashboard-page .priority-list');

    await filmAt(started, 5, async () => {
      await go('#claim/26-0585');
      filmHighlight('.loss-narrative');
    });
    await filmAt(started, 11, async () => {
      filmHighlight('[data-action="mark-decided"]');
      await filmFreshPatch({ status: 'DECIDED' }, 'Claim marked decided.');
    });
    await filmAt(started, 15, () => {
      openPayment();
      $('#payment-payee').value = 'Depot Street Body & Paint';
      $('#payment-amount').value = '5670.72';
      $('#payment-key').value = 'film-26-0585-567072';
      updatePaymentAuthority();
      filmHighlight('#payment-form');
    });
    await filmAt(started, 21, async () => {
      const form = $('#payment-form');
      await submitPaymentForm(form, { amountCents: 567072, payee: 'Depot Street Body & Paint', key: 'film-26-0585-567072' });
      filmHighlight('#payments-section');
    });
    await filmAt(started, 25, async () => {
      await filmFreshPatch({ reserveCents: 0 }, 'Reserve reduced to $0.00.');
      filmHighlight('.claim-action-bar');
    });
    await filmAt(started, 28, async () => {
      openCloseClaim();
      filmHighlight('#close-claim-form');
      await delay(700);
      const latest = await api('/api/claims/26-0585/full');
      state.detail = latest;
      const form = $('#close-claim-form');
      $('input[name="version"]', form).value = latest.claim.version;
      await patchClaim({ status: 'CLOSED', version: latest.claim.version }, 'Claim closed successfully.', { keepDialogOnError: true });
      closeDialog();
    });

    await filmAt(started, 32, async () => {
      await go('#claim/26-0269');
      filmHighlight('[data-payment-row="P31347"]');
    });
    await filmAt(started, 36, async () => {
      openCloseClaim();
      filmHighlight('#close-claim-form');
      await delay(500);
      const form = $('#close-claim-form');
      const latest = await api('/api/claims/26-0269/full');
      state.detail = latest;
      $('input[name="version"]', form).value = latest.claim.version;
      setSubmitBusy(form, true, 'Closing…');
      try {
        await patchClaim({ status: 'CLOSED', version: latest.claim.version }, '', { keepDialogOnError: true });
      } catch (error) {
        showDialogError(error.message);
      } finally {
        if (form.isConnected) setSubmitBusy(form, false);
      }
    });

    await filmAt(started, 40, async () => { await filmSwitch('moakes'); filmHighlight('#approvals-panel'); });
    await filmAt(started, 43, async () => {
      filmHighlight('[data-action="approve-payment"][data-payment-id="P31347"]');
      await approvePayment('P31347');
    });
    await filmAt(started, 46, async () => { await go('#claim/26-0269'); filmHighlight('.financial-grid'); });
    await filmAt(started, 49, async () => {
      await filmFreshPatch({ reserveCents: 0 }, 'Reserve reduced to $0.00.');
      openCloseClaim();
      filmHighlight('#close-claim-form');
      await delay(400);
      const latest = await api('/api/claims/26-0269/full');
      state.detail = latest;
      const form = $('#close-claim-form');
      $('input[name="version"]', form).value = latest.claim.version;
      setSubmitBusy(form, true, 'Closing…');
      try {
        await patchClaim({ status: 'CLOSED', version: latest.claim.version }, 'Claim closed successfully.', { keepDialogOnError: true });
        closeDialog();
      } catch (error) {
        showDialogError(error.message);
      } finally {
        if (form.isConnected) setSubmitBusy(form, false);
      }
    });
    await filmAt(started, 52, async () => { await filmSwitch('ksimms', claimsHash({ unassigned: 1 })); });
    await filmAt(started, 54, async () => { await go('#claim/26-0622'); filmHighlight('.claim-action-bar'); });
    await filmAt(started, 56, async () => {
      openAssignment();
      $('#assignment-adjuster').value = 'dhutchins';
      filmHighlight('#assignment-form');
      await delay(500);
      const latest = await api('/api/claims/26-0622/full');
      state.detail = latest;
      $('input[name="version"]', $('#assignment-form')).value = latest.claim.version;
      await patchClaim({ adjusterId: 'dhutchins', version: latest.claim.version }, 'Claim handed off to Dell Hutchins.');
      closeDialog();
    });
    await filmAt(started, 58, async () => {
      await filmSwitch('moakes', '#morning');
      filmHighlight('.card-grid');
    });
  } catch (error) {
    $('#film-audio').pause();
    handleError(error, 'Film workflow paused');
  } finally {
    state.filmRunning = false;
  }
}

async function init() {
  if (state.film) {
    try {
      els.auth.hidden = false;
      els.shell.hidden = true;
      els.authLoading.hidden = false;
      els.picker.hidden = true;
      await api('/api/film/start', { method: 'POST' });
      await signIn('praman', { navigateHome: false, quiet: true });
      state.routePromise = renderRoute();
      await state.routePromise;
      runFilm();
    } catch (error) {
      showSignIn();
      handleError(error, 'Could not start isolated film');
    }
    return;
  }
  try {
    const session = await api('/api/session');
    if (!session?.user) {
      showSignIn();
      return;
    }
    await loadBootstrap(session.user);
    state.routePromise = renderRoute();
  } catch (error) {
    showSignIn();
    if (error.status !== 401) toast(error.message, 'error', 'Session unavailable');
  }
}

init();
