'use strict';
/* ?film=1 : Orla's hands on the keyboard, played back. It presses the same keys through the same
   code as a person would, nothing is saved, and it starts from the untouched year every time. */
(function () {
  if (!new URLSearchParams(location.search).has('film')) return;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  document.addEventListener('app-ready', async () => {
    const A = window.App, press = async (k, ms) => { A.key(k); await wait(ms == null ? 420 : ms); };
    const many = async (k, n, ms) => { for (let i = 0; i < n; i++) await press(k, ms); };
    const toItem = async (key, ms) => { // walk the list to an item, one key at a time
      for (let guard = 0; guard < 60 && A.ui.qkey !== key; guard++) {
        const q = A.derived().queue, i = q.findIndex(x => x.key === A.ui.qkey), j = q.findIndex(x => x.key === key);
        if (j < 0) return; await press(j > i ? 'ArrowDown' : 'ArrowUp', ms || 230);
      }
    };
    const find = pred => (A.derived().queue.find(pred) || {}).key;
    const t0 = performance.now();
    const until = async s => { const left = s * 1000 - (performance.now() - t0); if (left > 0) await wait(left); };

    // 0s: the year opens on what was matched before she sat down
    A.ui.view = 'matched'; A.render();
    window.Sound.open();
    await wait(2700);
    await many('ArrowDown', 3, 520);
    await press(' ', 1300);           // the page is right; the next one
    await many('ArrowDown', 1, 500);
    await press(' ', 1100);
    await press('f', 900);             // only the ones where the two sides differ
    await many('ArrowDown', 2, 550);
    await until(10.2);

    // what is left: the short list
    await press('1', 1700);
    // (1) the same money written down twice, the biggest thing on the list
    const dup = find(x => x.kind === 'open' && x.tag === 'twice' && x.books.length);
    if (dup) { await toItem(dup); await wait(4700); await press('x', 1400); }
    await until(19.5);
    // (2) a date typed wrong: the reason is on the card, she agrees
    const dated = find(x => x.kind === 'proposal' && /date/.test(x.m.rule)) || find(x => x.kind === 'proposal');
    if (dated) { await toItem(dated, 260); await wait(5200); await press('Enter', 1500); }
    await until(29);
    // (3) an invoice paid in two parts with no number on either: by hand, watching the difference
    const parts = find(x => x.kind === 'proposal' && x.bank.length > 1) || find(x => x.kind === 'proposal');
    if (parts) {
      await toItem(parts, 260); await wait(2600);
      await press('Escape', 800);                       // start from nothing picked
      const it = A.derived().queue.find(x => x.key === parts);
      await press('ArrowRight', 500);
      for (const id of it.bank) { await walkTo('bank', id); await wait(250); await press(' ', 1000); }
      await press('ArrowRight', 500);
      for (const id of it.books) { await walkTo('books', id); await wait(250); await press(' ', 1700); }
      await press('Enter', 1400);
      await press('ArrowLeft', 150); await press('ArrowLeft', 200);
    }
    await until(44.5);

    // it adds up
    await press('3', 1500);
    await many('ArrowDown', 3, 750);
    await until(50.5);

    // what she has to tell the owner
    await press('4', 4200);
    const sc = document.querySelector('.owner'); if (sc) sc.scrollTo({ top: 70, behavior: 'smooth' });

    async function walkTo(side, id) {
      for (let guard = 0; guard < 80; guard++) {
        const rows = Array.from(document.querySelectorAll(`.pane.${side} .row`)), cur = rows.findIndex(r => r.classList.contains('cur')), want = rows.findIndex(r => r.dataset.line === id);
        if (want < 0 || cur === want) return; await press(want > cur ? 'ArrowDown' : 'ArrowUp', 70);
      }
    }
  });
})();
