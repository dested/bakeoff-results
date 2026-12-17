// Score painted on little wooden blocks, a card after a fall, and nothing else.
const PAINTS = ['#e4694e', '#eeb03a', '#38978f', '#4a78b5'];

// one painted block per place, in the order a first lap tends to meet them
const ROOMS = {
  nursery: ['#e4694e', '<rect x="5" y="5" width="14" height="14" rx="2"/><circle cx="12" cy="12" r="3.4" fill="#e4694e"/>'],
  music: ['#a13f49', '<path d="M10 17a2.8 2.8 0 1 1-2-2.7V6l11-2v11a2.8 2.8 0 1 1-2-2.7V8l-7 1.3z"/>'],
  garden: ['#5d9750', '<path d="M12 3 6 13h3l-3 5h12l-3-5h3zM11 17h2v5h-2z"/>'],
  trains: ['#c4433a', '<path d="M4 5h7v5h7l2 3v4H4z"/><circle cx="8" cy="18" r="2.6"/><circle cx="16" cy="18" r="2.6"/>'],
  clockwork: ['#8a5f2e', '<path d="M10.5 3h3l.5 2.6 2.300 1 2.200-1.500 2 2-1.500 2.200 1 2.300 2.600.5v3l-2.600.5-1 2.300 1.500 2.200-2 2-2.200-1.500-2.300 1-.5 2.600h-3l-.5-2.600-2.300-1-2.200 1.500-2-2 1.500-2.200-1-2.300L1.400 15v-3l2.600-.5 1-2.3-1.5-2.2 2-2 2.2 1.5 2.3-1z" transform="translate(0 -1.500)"/><circle cx="12" cy="12" r="3" fill="#8a5f2e"/>'],
  bath: ['#2f9aa8', '<path d="M12 3s7 8 7 12a7 7 0 0 1-14 0c0-4 7-12 7-12z"/>'],
  kites: ['#3f8fdc', '<path d="M12 2l7 8-7 10-7-10z"/><path d="M12 20q3 1 1 3" fill="none" stroke="#fbf1da" stroke-width="1.6"/>'],
  snow: ['#7fadcf', '<path d="M12 3v18M4 7.500l16 9M20 7.500l-16 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500" fill="none" stroke="#fbf1da" stroke-width="2" stroke-linecap="round"/>'],
  castle: ['#697a95', '<path d="M5 4h3v3h2.500V4h3v3H16V4h3v7l-2 1.500V21H7v-8.500L5 11z"/>'],
  midnight: ['#2b3566', '<path d="M14 3a9 9 0 1 0 7 14.5A8 8 0 0 1 14 3z"/>'],
};

const WHY = {
  gap: 'missed the block',
  cracked: 'that block was split',
  gate: 'clipped the fence',
  hammer: 'the mallet got you',
  train: 'caught by the train',
  roller: 'the ball rolled into you',
  skittle: 'knocked into a skittle',
};

export class Hud {
  constructor() {
    this.score = document.getElementById('score');
    this.best = document.getElementById('best');
    this.combo = document.getElementById('combo');
    this.card = document.getElementById('card');
    this.hint = document.getElementById('hint');
    this.mute = document.getElementById('mute');
    this.sound = document.getElementById('sound');
    this.shown = -1;
  }

  blocks(el, value) {
    const s = String(value);
    while (el.children.length < s.length) el.appendChild(document.createElement('i'));
    while (el.children.length > s.length) el.lastChild.remove();
    [...s].forEach((ch, i) => {
      const c = el.children[i];
      if (c.textContent !== ch) {
        c.textContent = ch;
        c.style.setProperty('--paint', PAINTS[(Number(ch) + i) % PAINTS.length]);
        c.classList.remove('pop');
        void c.offsetWidth;
        c.classList.add('pop');
      }
    });
  }

  setScore(score, best) {
    if (score !== this.shown) {
      this.shown = score;
      this.blocks(this.score, score);
    }
    this.best.textContent = best ? `★ ${best}` : '';
  }

  setCombo(n) {
    if (n >= 2) {
      this.combo.textContent = `×${n}`;
      this.combo.classList.remove('on');
      void this.combo.offsetWidth;
      this.combo.classList.add('on');
    } else this.combo.classList.remove('on');
  }

  showRooms(seen, here) {
    const box = this.card.querySelector('.rooms');
    box.innerHTML = Object.entries(ROOMS)
      .map(([name, [colour, art]]) => `<i class="${seen.has(name) ? 'seen' : ''}${name === here ? ' here' : ''}" style="--paint:${colour}"><svg viewBox="0 0 24 24">${art}</svg></i>`)
      .join('');
  }

  showCard({ score, best, isBest, reason, seed, bounces }) {
    this.card.querySelector('.why').textContent = WHY[reason] || '';
    this.blocks(this.card.querySelector('.final'), score);
    this.card.querySelector('.sub').textContent = isBest ? '★ new best ★' : `★ best ${best}`;
    this.card.querySelector('.seed').textContent = `${bounces} bounces · world ${seed}`;
    this.card.classList.toggle('isbest', isBest);
    this.card.classList.add('on');
  }

  hideCard() {
    this.card.classList.remove('on');
  }

  setHint(mode) {
    this.hint.className = mode || '';
  }
}
