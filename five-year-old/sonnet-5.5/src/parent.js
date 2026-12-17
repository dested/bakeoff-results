// The grown-ups' screen. Reached by holding the small dots in the corner and
// then reading three numbers, which a five-year-old cannot do.

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

export class Parent {
  constructor(el, app) {
    this.el = el;
    this.app = app;
    this.timer = 0;
    el.addEventListener('pointerdown', (e) => {
      // any touch outside the card closes it at once
      if (e.target === el) this.close();
      else this.arm();
      e.stopPropagation();
    });
  }

  get open() {
    return !this.el.hidden;
  }

  arm(ms) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.close(), ms || (this.inside ? 60000 : 12000));
  }

  close() {
    clearTimeout(this.timer);
    this.el.hidden = true;
    this.el.innerHTML = '';
    this.inside = false;
  }

  card(html) {
    this.el.hidden = false;
    this.el.innerHTML = `<div class="card">${html}</div>`;
    this.arm();
    return this.el.firstElementChild;
  }

  gate() {
    const code = [1, 2, 3].map(() => 1 + Math.floor(Math.random() * 9));
    let typed = [];
    const c = this.card(`<h1>For grown-ups</h1>
      <div>Tap these numbers, in order: <b>${code.map((n) => WORDS[n]).join(', ')}</b></div>
      <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-n="${n}">${n}</button>`).join('')}</div>
      <button class="wide" data-close>Back to the game</button>`);
    c.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-close')) return this.close();
      typed.push(Number(b.dataset.n));
      if (typed[typed.length - 1] !== code[typed.length - 1]) return this.close();
      if (typed.length === code.length) this.settings();
    });
  }

  settings() {
    this.inside = true;
    const s = this.app.settings;
    const opt = (min, label) => `<button data-min="${min}" class="${s.minutes === min ? 'on' : ''}">${label}</button>`;
    const c = this.card(`<h1>For grown-ups</h1>
      <div class="row"><span>Volume</span><input type="range" min="0" max="1" step="0.05" value="${s.volume}" data-vol></div>
      <div class="row"><span>Music</span><button data-music class="${s.music ? 'on' : ''}">${s.music ? 'On' : 'Off'}</button></div>
      <div class="row"><span>Gentler farts (you're welcome)</span><button data-quiet class="${s.quiet ? 'on' : ''}">${s.quiet ? 'On' : 'Off'}</button></div>
      <div class="row"><span>Bedtime starts after</span><span>${opt(8, '8 min')} ${opt(15, '15 min')} ${opt(25, '25 min')}</span></div>
      <div class="row"><button data-bed>Start bedtime now</button><button data-day>Wake up, new day</button></div>
      <div class="row"><button data-reset>Forget everything she found</button></div>
      <button class="wide on" data-close>Back to the game</button>
      <p class="small">On an iPad, add this to the Home Screen, then turn on Guided Access (Settings, Accessibility) and triple-click to keep small hands inside the game.</p>`);
    c.addEventListener('input', (e) => {
      if (e.target.hasAttribute('data-vol')) {
        s.volume = Number(e.target.value);
        this.app.applySettings();
      }
    });
    c.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-close')) return this.close();
      if (b.hasAttribute('data-music')) s.music = !s.music;
      else if (b.hasAttribute('data-quiet')) s.quiet = !s.quiet;
      else if (b.dataset.min) s.minutes = Number(b.dataset.min);
      else if (b.hasAttribute('data-bed')) { this.app.bedtimeNow(); return this.close(); }
      else if (b.hasAttribute('data-day')) { this.app.newDay(); return this.close(); }
      else if (b.hasAttribute('data-reset')) {
        if (b.dataset.sure) { this.app.forget(); return this.close(); }
        b.dataset.sure = '1';
        b.textContent = 'Tap again to forget';
        return;
      }
      this.app.applySettings();
      this.settings();
    });
  }
}
