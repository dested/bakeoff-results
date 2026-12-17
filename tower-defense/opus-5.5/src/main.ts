import { Game, api } from './game';
import { TOWERS, ENEMY } from './sim/data';
import { Director, Watch } from './film';
import win from '../win.json';

(window as any).__td = api; // scripts can play before anything is drawn
const q = new URLSearchParams(location.search);

const T = (n: string) => { if (q.has('debug')) console.log(n, Math.round(performance.now())); };
if (q.get('film')) { const b = document.getElementById('boot'); b?.querySelector('p')?.remove(); }
async function start() {
  await Promise.race([Promise.all(['700 20px Fraunces', 'italic 700 20px Fraunces', '500 20px "Alegreya Sans"', '800 20px "Alegreya Sans"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 1500))]);
  T('fonts'); const el = document.getElementById('stage')!;
  const g = new Game(el, q.get('q') === 'low' ? 'low' : 'high'); (window as any).__game = g;
  T('game built'); const pics = (ks: string[]) => Object.fromEntries(ks.map(k => [k, `icons/${k}.png`])) as any;
  g.hud.build(pics(Object.keys(ENEMY)), pics(TOWERS.map(t => t.id)));
  await g.view.prepare(T); T('ready');
  g.watch = () => { g.sound.start(); const w = new Watch(g, win as any); g.onFrame = dt => w.frame(dt); };
  if (q.get('film')) { g.film = true; document.body.classList.add('film'); g.sound.start(); const d = new Director(g, win as any); (window as any).__film = d; d.start(); g.onFrame = dt => d.frame(dt); }
  else { g.bind(el); if (q.get('watch')) g.watch(); else g.showTitle(); }
  { const b = document.getElementById('boot'); b?.classList.add('out'); setTimeout(() => b?.remove(), 1000); } g.run(); (window as any).__ready = true;
}
start().catch(e => { console.error(e); const b = document.getElementById('boot'); if (b) b.innerHTML = '<p style="top:50%"></p>', b.firstElementChild!.textContent = 'This needs WebGL2, and the browser would not start it: ' + e.message; });
