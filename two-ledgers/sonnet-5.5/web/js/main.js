import * as C from './core.js';
import * as A from './audio.js';
import * as UI from './ui.js';

async function boot() {
  await C.loadData();
  await UI.store.load();
  UI.store.rebuild();
  document.addEventListener('keydown', UI.onKey);
  document.addEventListener('click', UI.onClick);
  document.addEventListener('input', UI.onInput);
  UI.render();
  window.tern = { C, A, UI };
  if (C.FILM) {
    const { runFilm } = await import('./film.js');
    runFilm(UI);
  }
}
boot().catch(e => { document.getElementById('main').innerHTML = '<div style="padding:60px;font:500 20px Georgia,serif;color:#a8302a">Could not open the year: ' + String(e && e.message || e) + '</div>'; });
