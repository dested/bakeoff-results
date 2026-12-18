// Lasthearth browser entry: wires state, netcode, input, renderer, UI and audio together.
import { G } from './state.js';
import { createNet } from './net.js';
import { initInput } from './input.js';
import { startFilm } from './film.js';
import * as Render from './render/index.js';
import * as UI from './ui/index.js';
import * as Audio from './audio/index.js';

const logged = new Set();
function guard(name, fn) {
  try { return fn(); } catch (e) { if (!logged.has(name)) { logged.add(name); console.error('[' + name + ']', e); } }
  return undefined;
}

function boot() {
  const canvas = document.getElementById('game');
  const q = new URLSearchParams(location.search);
  G.film = q.has('film') && q.get('film') !== '0';
  const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
  const net = createNet(G, { url });

  guard('initRender', () => Render.initRender(canvas, G));
  guard('initAudio', () => Audio.initAudio(G));
  guard('initUI', () => UI.initUI(G));

  const api = {
    screenToWorld: (x, y) => Render.screenToWorld(x, y),
    pickEntity: (x, y) => Render.pickEntity(x, y),
    uiHit: (ev) => (UI.uiHit ? UI.uiHit(ev) : false),
  };
  let input = null, film = null;
  if (G.film) film = guard('startFilm', () => startFilm(G, net, { url, render: Render, ui: UI, audio: Audio }));
  else input = guard('initInput', () => initInput(G, canvas, api));

  window.addEventListener('resize', () => guard('resize', () => Render.resize && Render.resize()));
  net.connect();

  let last = performance.now() / 1000;
  function loop() {
    requestAnimationFrame(loop);
    const now = performance.now() / 1000;
    let dt = now - last; last = now;
    if (dt > 0.25) dt = 0.25; if (dt < 0) dt = 0;
    G.now = now; G.dt = dt;
    guard('net', () => net.frame(now));
    if (film) guard('film', () => film.update(now, dt));
    if (input) guard('input', () => input.update(now));
    guard('render', () => Render.renderFrame(dt));
    guard('ui', () => UI.updateUI(dt));
  }
  requestAnimationFrame(loop);
  window.LH = { G, net, film, input, render: { screenToWorld: Render.screenToWorld, worldToScreen: Render.worldToScreen, pickEntity: Render.pickEntity } };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
