/* Boot, routing, chrome, keyboard. */
const App = {
  user: null, people: [], route: null,

  async boot() {
    const params = new URLSearchParams(location.search);
    if (params.get('film') === '1') {
      document.body.classList.add('film');
      this.film = true;
      try { await API.post('/api/film'); } catch (e) { /* still run against the book */ }
    }
    try {
      this.people = await API.get('/api/people');
    } catch (e) {
      this.people = [];
    }
    window.PEOPLE_BY_ID = Object.fromEntries(this.people.map(p => [p.id, p]));
    try {
      this.user = await API.get('/api/session');
    } catch (e) {
      this.user = null;
    }
    window.addEventListener('hashchange', () => this.render());
    window.addEventListener('keydown', e => this.keys(e));
    this.render();
    if (this.film && typeof Film !== 'undefined') Film.start();
  },

  async signIn(login) {
    try {
      this.user = await API.post('/api/session', { userId: login });
      location.hash = '/morning';
      this.render();
    } catch (e) {
      toast(e.message, 'err');
    }
  },

  async signOut() {
    await API.del('/api/session').catch(() => null);
    this.user = null;
    location.hash = '/signin';
    this.render();
  },

  navItems() {
    const r = this.user.role;
    const items = [['/morning', 'Morning']];
    items.push(['/claims', 'Claims']);
    if (r === 'SUPERVISOR') items.push(['/people', 'Team']);
    items.push(['/customers', 'Customers'], ['/policies', 'Policies']);
    if (r !== 'INTAKE') items.push(['/payments', 'Payments']);
    if (r === 'SUPERVISOR' || r === 'AUDITOR') items.push(['/numbers', 'Numbers']);
    items.push(['/exceptions', 'Data issues']);
    return items;
  },

  chrome() {
    const top = clear($('#topbar')), nav = clear($('#topnav')), foot = clear($('#foot'));
    if (!this.user) { $('#topnav').style.display = 'none'; foot.append(h('span', null, 'Harbor & Pine · claims portal')); return; }
    $('#topnav').style.display = '';
    top.append(
      h('div', { class: 'brand', style: { cursor: 'pointer' }, onclick: () => go('/morning') },
        h('div', { class: 'logo' }, 'H'),
        h('div', null,
          h('div', { class: 'name' }, 'Harbor & Pine'),
          h('div', { class: 'sub' }, 'Claims')),
      ),
      h('div', { class: 'spacer' }),
      h('div', { class: 'who' },
        h('div', { class: 'nm' }, this.user.name),
        h('div', { class: 'chip' }, ROLES_DESC[this.user.role] + (this.user.team ? ' · ' + this.user.team : '')),
        this.user.paysUpToCents != null ? h('div', { class: 'chip' }, 'pays up to ' + fmtMoney0(this.user.paysUpToCents)) : null,
        h('button', { onclick: () => this.signOut() }, 'Sign out'),
      ),
    );
    const path = relPath().split('?')[0];
    for (const [href, label] of this.navItems()) {
      nav.append(h('a', {
        href: '#' + href,
        class: (path === href || (href !== '/morning' && path.startsWith(href))) ? 'on' : '',
      }, label));
    }
    nav.append(h('div', { class: 'kbd-hint' },
      h('kbd', null, '/'), ' search · ', h('kbd', null, '↑↓'), ' move · ', h('kbd', null, 'Enter'), ' open · ', h('kbd', null, '?'), ' keys'));
    foot.append(
      h('span', null, 'Harbor & Pine — North Shore, South Shore and Harbor'),
      h('span', null, 'Book taken from the old program on the evening of 1 Dec 2026'),
      h('span', null, 'Reports counted as of ' + fmtDate(APP_TODAY)),
      h('span', { class: 'spacer', style: { flex: 1 } }),
      h('span', null, 'Nothing here can be undone quietly: every change is on the claim’s history.'),
    );
  },

  async render() {
    if (this._rendering) { this._rerender = true; return; }
    this._rendering = true;
    try { await this.renderNow(); }
    finally {
      this._rendering = false;
      if (this._rerender) { this._rerender = false; return this.render(); }
    }
  },

  async renderNow() {
    this.chrome();
    const path = relPath();
    const [p, qs] = path.split('?');
    const params = new URLSearchParams(qs || '');
    const seg = p.split('/').filter(Boolean);
    if (!this.user) { viewSignin(); return; }
    switch (seg[0]) {
      case undefined: case 'morning': return viewMorning();
      case 'claims': return viewClaims(params);
      case 'claim': return viewClaim(seg[1]);
      case 'customers': return viewCustomers(params);
      case 'customer': return viewCustomer(seg[1]);
      case 'policies': return viewPolicies(params);
      case 'policy': return viewPolicy(seg[1]);
      case 'payments': return viewPayments();
      case 'numbers': return viewNumbers();
      case 'people': return viewPeople();
      case 'exceptions': return viewExceptions();
      case 'numbers/rows': return drill(params.get('metric'), params.get('title') || 'Rows', params.get('bucket'));
      default: return viewMorning();
    }
  },

  keys(e) {
    const tag = (e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
    if (e.key === 'Escape') {
      const modalWrap = $('#modal');
      if (modalWrap.classList.contains('on')) { modalWrap.classList.remove('on'); clear(modalWrap); return; }
      if (typing) { e.target.blur(); return; }
      return;
    }
    if (typing) return;
    if (!this.user) return;

    if (e.key === '?') {
      modal({
        title: 'Keys', hideConfirm: true,
        body: h('div', null,
          h('div', { class: 'kv' }, h('span', { class: 'k' }, '/'), h('span', { class: 'v' }, 'search claims')),
          h('div', { class: 'kv' }, h('span', { class: 'k' }, '↑ ↓ or j k'), h('span', { class: 'v' }, 'move along the rows')),
          h('div', { class: 'kv' }, h('span', { class: 'k' }, 'Enter'), h('span', { class: 'v' }, 'open the claim')),
          h('div', { class: 'kv' }, h('span', { class: 'k' }, 'x'), h('span', { class: 'v' }, 'select the row')),
          h('div', { class: 'kv' }, h('span', { class: 'k' }, 'e'), h('span', { class: 'v' }, 'export what is on the screen')),
          h('div', { class: 'kv' }, h('span', { class: 'k' }, 'g then m / c / n'), h('span', { class: 'v' }, 'morning, claims, numbers')),
          h('div', { class: 'kv' }, h('span', { class: 'k' }, 'Esc'), h('span', { class: 'v' }, 'close this')),
        ),
      });
      return;
    }
    if (e.key === '/') {
      const input = document.querySelector('.filterbar .search input') || document.querySelector('.search input');
      if (input) { input.focus(); input.select(); e.preventDefault(); return; }
      go('/claims');
      setTimeout(() => { const i = document.querySelector('.filterbar .search input'); if (i) i.focus(); }, 60);
      e.preventDefault();
      return;
    }
    if (e.key === 'g') { this._g = true; setTimeout(() => this._g = false, 900); return; }
    if (this._g) {
      if (e.key === 'm') { go('/morning'); this._g = false; return; }
      if (e.key === 'c') { go('/claims'); this._g = false; return; }
      if (e.key === 'n') { go('/numbers'); this._g = false; return; }
      if (e.key === 'p') { go('/policies'); this._g = false; return; }
      if (e.key === 'h') { go('/exceptions'); this._g = false; return; }
    }

    /* claims list keys */
    const rows = [...document.querySelectorAll('#claim-table tbody tr')];
    if (rows.length) {
      const cur = rows.findIndex(r => r.classList.contains('focus'));
      const move = to => {
        listState.focus = Math.max(0, Math.min(rows.length - 1, to));
        rows.forEach((r, i) => r.classList.toggle('focus', i === listState.focus));
        rows[listState.focus].scrollIntoView({ block: 'nearest' });
      };
      if (e.key === 'ArrowDown' || e.key === 'j') { move((cur < 0 ? -1 : cur) + 1); e.preventDefault(); return; }
      if (e.key === 'ArrowUp' || e.key === 'k') { move((cur < 0 ? 1 : cur) - 1); e.preventDefault(); return; }
      if (e.key === 'Enter' && cur >= 0) {
        const id = rows[cur].dataset.id;
        go('/claim/' + id); e.preventDefault(); return;
      }
      if (e.key === 'x' && cur >= 0) {
        const id = rows[cur].dataset.id;
        listState.selected.has(id) ? listState.selected.delete(id) : listState.selected.add(id);
        renderClaimRows(); e.preventDefault(); return;
      }
    }
    if (e.key === 'e') {
      const btn = [...document.querySelectorAll('button')].find(b => /Export/.test(b.textContent));
      if (btn) { btn.click(); e.preventDefault(); }
    }
    if (e.key === 'Escape' && relPath().startsWith('/claim/')) go('/claims');
  },
};

document.addEventListener('DOMContentLoaded', () => App.boot());
