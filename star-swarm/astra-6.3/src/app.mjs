import { Match, play, HZ } from './sim.mjs';
import { atlas, generate } from './maps.mjs';
import { Scene, inks } from './graphics.mjs';
import { icon, sigil } from './icons.mjs';
import { Music } from './music.mjs';

window.__swarm = { play };
const $ = (q) => document.querySelector(q);
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
const canvas = $('#hud'),
  scene = new Scene($('#space'), canvas),
  music = new Music();
const film = new URLSearchParams(location.search).get('film') === '1';
const panel = $('#panel'),
  sheet = $('#sheet'),
  ratios = $('#ratios');
const names = ['Astra', 'Ember', 'Sol', 'Iris', 'Vale', 'Rose'];
const ui = {
  from: null,
  over: null,
  cursor: null,
  percent: 50,
  amount: (a) => Math.ceil((a.n * ui.percent) / 100),
};
let game,
  spec,
  waiting,
  pointer,
  down,
  paused = false,
  speed = 1,
  elapsed = 0,
  last = 0,
  wakeTimer,
  winnerAt,
  alive;
const config = { map: 0, seed: Math.floor(Math.random() * 100000), sides: 2, level: 'hard', watch: false };
const updateRatio = (p) => {
  ui.percent = Math.min(100, Math.max(1, Math.round(p)));
  ratios.setAttribute('aria-valuenow', ui.percent);
  for (let i = 0; i < 4; i++) {
    const el = ratios.children[i],
      on = i === Math.max(0, Math.round(ui.percent / 25) - 1);
    el.classList.toggle('on', on);
    el.textContent = (on ? ui.percent : 25 * (i + 1)) + '%';
  }
  $('output').textContent = ui.percent + '%';
};
const timeText = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)].map((x) => String(x).padStart(2, '0')).join(':');
const mapOf = (cfg) => (cfg.map === -1 ? generate(cfg.seed, cfg.sides) : atlas[cfg.map]);
function scoreInit() {
  const n = game.players.length;
  $('#score').className = n === 2 ? 'duel' : n >= 5 ? 'many crowd' : 'many';
  $('#teams').innerHTML = game.players
    .map(
      (name, i) =>
        '<div class="team" style="color:' +
        inks[i] +
        '">' +
        sigil(i) +
        '<b>' +
        (name === 'you' ? 'You' : names[i]).toUpperCase() +
        '</b><strong></strong></div>'
    )
    .join('');
  $('#balance').innerHTML = game.players
    .map((_, i) => '<span style="color:' + inks[i] + '"></span>')
    .join('');
}
function score() {
  const teams = $('#teams').children;
  const balance = $('#balance').children;
  game.totals.forEach((n, i) => {
    const el = teams[i].lastElementChild;
    teams[i].classList.toggle('out', !n && !game.income[i]);
    if (el.textContent !== String(n)) {
      el.textContent = n;
      balance[i].style.flexGrow = n || 0;
    }
  });
  const value = timeText(game.time);
  if ($('time').textContent !== value) $('time').textContent = value;
}
function wake() {
  if (!spec.watch) return;
  document.body.classList.remove('idle');
  clearTimeout(wakeTimer);
  wakeTimer = setTimeout(() => document.body.classList.add('idle'), 2600);
}
function start(cfg) {
  spec = { ...cfg };
  ui.watch = spec.watch;
  clearTimeout(wakeTimer);
  scene.reset();
  const map = mapOf(spec);
  game = new Match(
    map,
    Array.from({ length: map.sides }, (_, i) => (!i && !spec.watch ? 'you' : spec.level)),
    spec.seed,
    (...args) => {
      scene.event(...args);
      music.effect(...args);
    }
  );
  setSpeed(1);
  paused = false;
  waiting = !spec.watch;
  alive = true;
  pointer = null;
  ui.from = ui.over = ui.cursor = null;
  elapsed = 0;
  last = 0;
  winnerAt = null;
  updateRatio(50);
  document.body.classList.toggle('watch', spec.watch);
  document.body.classList.toggle('idle', spec.watch);
  $('#hint').classList.remove('hide');
  scoreInit();
  score();
  scene.layout(game);
  if (panel.open) panel.close();
}
function suspend() {
  if (panel.open) return;
  paused = true;
  pausePanel();
}
function resume() {
  paused = false;
  last = 0;
  panel.close();
}
function setSpeed(v) {
  speed = v;
  $('#speed span').textContent = String(speed) + '×';
}
function cycle() {
  setSpeed(speed === 1 ? 2 : speed === 2 ? 0.5 : 1);
  music.tick(1);
}
function toggleSound() {
  music.toggle();
  $('#audio').innerHTML = icon(music.muted ? 'mute' : 'sound');
  $('#audio').setAttribute('aria-label', music.muted ? 'Enable sound' : 'Mute sound');
}
const audioStart = () => music.begin();
window.addEventListener('pointerdown', audioStart);
window.addEventListener('keydown', audioStart);
window.addEventListener('pointermove', wake);
window.addEventListener('pointerdown', wake);
window.addEventListener('resize', () => {
  scene.resize();
  scene.layout(game);
  scene.render(game, 0, elapsed, ui);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !paused && !waiting && !spec.watch && game.winner === null) suspend();
});
function pick(pos) {
  let best = null,
    d = Infinity;
  for (const a of game.stars) {
    const r = Math.hypot(pos.x - a.x, pos.y - a.y);
    if (r < Math.max(a.r + 46, 25 / scene.zoom) && r < d) {
      d = r;
      best = a;
    }
  }
  if (!best) {
    best =
      game.stars.find((s) => {
        const label = scene.positions[s.i];
        return Math.hypot(label.x - pos.x, label.y - pos.y) * scene.zoom < 21;
      }) ?? null;
  }
  return best;
}
function select(s) {
  ui.from = s;
  $('#hint').classList.toggle('hide', !waiting || !!s);
  if (s) music.tick(s.k);
}
function point(e) {
  ui.cursor = scene.world(e.clientX, e.clientY);
  ui.over = pick(ui.cursor);
  canvas.style.cursor = ui.over && (ui.from || ui.over.owner === 0) && !spec.watch ? 'pointer' : 'default';
}
canvas.addEventListener('pointerdown', (e) => {
  if (spec.watch || paused || pointer !== null || !alive) return;
  point(e);
  if (e.button !== 0) {
    select(null);
    return;
  }
  pointer = e.pointerId;
  canvas.setPointerCapture(pointer);
  down = { ...ui.cursor, was: ui.from, start: ui.over };
  if (!ui.from && ui.over?.owner === 0) select(ui.over);
});
canvas.addEventListener('pointermove', (e) => {
  if (paused || spec.watch || (pointer !== null && pointer !== e.pointerId)) return;
  point(e);
  if (
    pointer !== null &&
    down.start?.owner === 0 &&
    ui.from !== down.start &&
    Math.hypot(down.x - ui.cursor.x, down.y - ui.cursor.y) * scene.zoom > 12
  )
    select(down.start);
});
canvas.addEventListener('pointerleave', () => {
  if (pointer === null) ui.over = ui.cursor = null;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointercancel', (e) => {
  if (pointer === e.pointerId) {
    pointer = null;
    select(null);
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (e.pointerId !== pointer) return;
  pointer = null;
  if (spec.watch || paused || !alive) return;
  point(e);
  const a = ui.from,
    b = ui.over;
  if (a && b && a !== b && game.send(0, a, b, ui.amount(a))) {
    waiting = false;
    select(null);
  } else if (!b || down.was === b || !a) {
    select(null);
  }
  if (e.pointerType === 'touch') ui.over = ui.cursor = null;
});
let ratioDrag = null;
ratios.onpointerdown = (e) => {
  const rect = ratios.getBoundingClientRect();
  ratioDrag = { x: e.clientX, y: e.clientY, rect, moved: false };
  ratios.setPointerCapture(e.pointerId);
};
ratios.onpointermove = (e) => {
  if (!ratioDrag) return;
  const { x, y, rect } = ratioDrag;
  if (Math.hypot(e.clientX - x, e.clientY - y) > 4) ratioDrag.moved = true;
  if (!ratioDrag.moved) return;
  $('#command').classList.add('dragging');
  updateRatio(((e.clientX - rect.left) / rect.width) * 100);
};
ratios.onpointerup = (e) => {
  if (!ratioDrag) return;
  const { rect, moved } = ratioDrag;
  if (!moved) updateRatio(25 * (1 + Math.floor((e.clientX - rect.left) / rect.width)));
  music.tick(1);
  ratioDrag = null;
  $('#command').classList.remove('dragging');
};
ratios.onpointercancel = () => {
  ratioDrag = null;
  $('#command').classList.remove('dragging');
};
window.addEventListener(
  'wheel',
  (e) => {
    if (!paused && !spec.watch) updateRatio(ui.percent - Math.sign(e.deltaY) * (e.shiftKey ? 1 : 5));
  },
  { passive: true }
);
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (panel.open) {
    if ((e.key === ' ' || e.code === 'KeyP') && $('#resume')) {
      e.preventDefault();
      resume();
    }
    return;
  }
  if (e.key === 'Escape') {
    if (ui.from) select(null);
    else suspend();
  }
  if (e.key === ' ' || e.code === 'KeyP') {
    e.preventDefault();
    suspend();
  }
  if (e.key === '?') help();
  if (e.key === 'Shift') ui.details = true;
  if (e.code === 'KeyM') toggleSound();
  if (e.code === 'KeyF') cycle();
  if (/^[1234]$/.test(e.key)) updateRatio(Number(e.key) * 25);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
    updateRatio(ui.percent + (e.key === 'ArrowRight' ? 1 : -1));
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'Shift') ui.details = false;
});
window.addEventListener('blur', () => {
  ui.details = false;
  ui.over = ui.cursor = null;
});
$('#audio').onclick = toggleSound;
$('#speed').onclick = cycle;
$('#pause').onclick = suspend;
$('#new').onclick = () => setup({ ...spec, watch: false });
$('#help').onclick = () => help();

function draw(now) {
  const delta = last ? Math.max(0, Math.min(0.34, (now - last) * 0.001)) : 0;
  last = now;
  if (!paused) {
    if (!waiting && game.winner === null) {
      elapsed += delta * speed;
      while (elapsed >= 1 / HZ) {
        scene.sim = (game.tick + 1) / HZ;
        game.step();
        elapsed -= 1 / HZ;
        if (game.winner !== null) {
          winnerAt = now;
          music.finish(spec.watch || game.winner === 0);
          elapsed = 0;
          break;
        }
      }
      if (ui.from && ui.from.owner !== 0) select(null);
      if (alive && !game.totals[0] && !game.income[0] && !spec.watch) {
        alive = false;
        select(null);
        if (game.winner === null) result(true);
      }
      score();
    } else if (game.winner !== null) {
      // Let committed waves arrive during the closing ripple. The clock,
      // economy, pilots and match record have already stopped.
      elapsed += delta * speed;
      game.arrivals(game.time + elapsed);
    }
    const sendLabel = ui.from ? ui.amount(ui.from) : 'Send';
    if ($('.send span').textContent !== String(sendLabel)) $('.send span').textContent = sendLabel;
    scene.render(game, delta * (waiting ? 1 : speed), elapsed, ui);
    if (winnerAt && now - winnerAt > (spec.watch ? 3500 : 1750) && !panel.open) {
      if (spec.watch && film) start({ ...spec, seed: (Number(spec.seed) || 0) + 1 });
      else result(false);
    }
  }
  requestAnimationFrame(draw);
}
start(film ? { map: 4, seed: 3938, sides: 4, watch: true, level: 'hard' } : config);
if (film) music.begin();
requestAnimationFrame(draw);

function open(html, close = resume) {
  paused = true;
  pointer = null;
  sheet.innerHTML = html;
  $('#close').onclick = close;
  $('#close').style.display = close ? '' : 'none';
  panel.oncancel = (e) => {
    e.preventDefault();
    if (close) close();
  };
  panel.onclick = (e) => {
    if (e.target !== panel || !close) return;
    const box = panel.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
      close();
  };
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
function info() {
  return (
    game.map.name +
    (game.map.seed !== undefined
      ? ' ' + String(game.map.seed).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
      : '') +
    ' <i>·</i> ' +
    game.players.length +
    ' sides <i>·</i> ' +
    titleCase(spec.level)
  );
}
function titleCase(x) {
  return x[0].toUpperCase() + x.slice(1);
}
function pausePanel() {
  open(
    '<h1>Paused</h1><p class="eyeline">' +
      info() +
      '</p>' +
      '<div class="menu"><button id="resume" class="primary">' +
      icon('play') +
      'Resume</button><button id="again">' +
      icon('reset') +
      'Restart</button><button id="change">' +
      icon('map') +
      'New game</button><button id="learn">' +
      icon('help') +
      'How to play</button></div>'
  );
  $('#resume').onclick = resume;
  $('#again').onclick = () => start({ ...spec, watch: game.players[0] !== 'you' });
  $('#change').onclick = () => setup({ ...spec, watch: false }, pausePanel);
  $('#learn').onclick = () => help(pausePanel);
}
function help(close = resume) {
  open(
    '<h1>How to play</h1><p class="eyeline">Be the last colour left.</p>' +
      '<div class="lessons">' +
      '<div><i>' +
      sigil(0) +
      '</i><p><b>You control cyan.</b> Drag from your star to any other, or tap each in turn. The clock starts on your first order.</p></div>' +
      '<div><i>' +
      icon('send') +
      '</i><p><b>Choose how many.</b> Tap a percentage or slide across the numbers to fine-tune it. Sending to your own star reinforces it.</p></div>' +
      '<div><i>' +
      sigil(2) +
      '</i><p><b>Stars grow your swarm.</b> The number is the local force. One, two or three diamonds produce 7, 11 or 16 units per second. Grey stars are dormant.</p></div>' +
      '<div><i>' +
      sigil(1) +
      '</i><p><b>Win by one.</b> Each attacker cancels one defender. The first survivor takes the star. Opposing swarms on the same route clash in transit.</p></div></div>' +
      '<p class="hotkeys">1–4 &nbsp; Amount &nbsp; · &nbsp; Shift &nbsp; Routes &nbsp; · &nbsp; Space &nbsp; Pause &nbsp; · &nbsp; F &nbsp; Speed</p>' +
      '<button id="ok" class="primary">Got it</button>',
    close
  );
  $('#ok').onclick = close;
}
function preview(map) {
  return (
    '<svg viewBox="0 0 160 80" class="mini">' +
    map.nodes
      .map(
        ([x, y, k, n, c]) =>
          '<circle cx="' +
          x / 10 +
          '" cy="' +
          y / 10 +
          '" r="' +
          (k * 1.04 + 1.5) +
          '" fill="' +
          inks[c ?? 6] +
          '"/>'
      )
      .join('') +
    '</svg>'
  );
}
function setup(cfg, close = resume) {
  const random = cfg.map === -1;
  const parts = random
    ? '<div class="generation"><div id="preview">' +
      preview(mapOf(cfg)) +
      '</div><div class="fields"><label>Sides</label><div id="sides" class="segmented">' +
      [2, 3, 4, 5, 6]
        .map((v) => '<button class="' + (v === cfg.sides ? 'selected' : '') + '">' + v + '</button>')
        .join('') +
      '</div>' +
      '<label for="seed">Seed</label><div class="seed"><input type="text" maxlength="14" id="seed" autocomplete="off" spellcheck="false"><button id="randomize" aria-label="Random seed">' +
      icon('shuffle') +
      '</button></div></div></div>'
    : '<div class="atlas">' +
      atlas
        .map(
          (m, i) =>
            '<button class="' +
            (cfg.map === i ? 'selected' : '') +
            '" data-map="' +
            i +
            '">' +
            preview(m) +
            '<div>' +
            m.name +
            '</div></button>'
        )
        .join('') +
      '</div>';
  open(
    '<h1>New game</h1><div class="switch"><button id="charted" class="' +
      (random ? '' : 'active') +
      '">Handmade</button><button id="generated" class="' +
      (random ? 'active' : '') +
      '">Seeded</button></div>' +
      parts +
      '<p id="idea"></p><label>Opponent</label><div id="levels" class="segmented">' +
      ['easy', 'medium', 'hard']
        .map(
          (l) => '<button class="' + (cfg.level === l ? 'selected' : '') + '">' + titleCase(l) + '</button>'
        )
        .join('') +
      '</div>' +
      '<div class="actions"><button id="watch">' +
      icon('eye') +
      'Watch</button><button class="primary" id="go">Start game' +
      icon('next') +
      '</button></div>',
    close
  );
  const describe = () => {
    const m = mapOf(cfg);
    $('#idea').textContent =
      m.sides + ' sides · ' + (m.idea || 'Every side starts with the same opportunities.');
  };
  describe();
  $('#charted').onclick = () => setup({ ...cfg, map: random ? 0 : cfg.map }, close);
  $('#generated').onclick = () => setup({ ...cfg, map: -1, sides: mapOf(cfg).sides }, close);
  for (const item of document.querySelectorAll('.atlas button')) {
    item.onclick = () => {
      $('.atlas .selected').classList.remove('selected');
      item.classList.add('selected');
      cfg.map = +item.dataset.map;
      describe();
      music.tick(cfg.map % 3);
    };
  }
  const selectOne = (q, cb) => {
    for (const b of $(q).children) {
      b.onclick = () => {
        $(q + ' .selected').classList.remove('selected');
        b.classList.add('selected');
        cb(b.textContent);
      };
    }
  };
  selectOne('#levels', (name) => (cfg.level = name.toLowerCase()));
  if (random) {
    const refresh = () => {
      $('#preview').innerHTML = preview(mapOf(cfg));
      describe();
    };
    selectOne('#sides', (n) => {
      cfg.sides = +n;
      refresh();
    });
    const input = $('#seed');
    input.value = cfg.seed;
    input.oninput = () => {
      cfg.seed = input.value;
      refresh();
    };
    $('#randomize').onclick = () => {
      input.value = cfg.seed = Math.floor(Math.random() * 1000000);
      refresh();
    };
  }
  $('#watch').onclick = () => start({ ...cfg, watch: true });
  $('#go').onclick = () => start({ ...cfg, watch: false });
}
function result(eliminated) {
  const { winner, history, captures } = game;
  const title = eliminated
    ? 'Eliminated'
    : spec.watch
      ? names[winner] + ' wins'
      : winner === 0
        ? 'Victory'
        : 'Defeat';
  const peak = Math.max(...history.flat());
  const lines = game.players
    .map(
      (_, i) =>
        '<polyline stroke="' +
        inks[i] +
        '" points="' +
        history
          .map((row, j) =>
            [(400 * j) / Math.max(1, history.length - 1), 108 - (row[i] * 102) / peak].join(',')
          )
          .join(' ') +
        '"/>'
    )
    .join('');
  const head = spec.watch ? winner : 0;
  const back = () => result(eliminated);
  open(
    '<div class="final" style="--winner:' +
      inks[head] +
      '">' +
      sigil(head) +
      '<h1>' +
      title +
      '</h1><p class="eyeline">' +
      info() +
      '</p></div>' +
      '<div class="chart"><label>Swarm size</label><span>' +
      timeText(game.time) +
      '</span><svg viewBox="0 0 400 110" preserveAspectRatio="none">' +
      lines +
      '</svg></div>' +
      '<div class="stats">' +
      game.players
        .map(
          (l, i) =>
            '<span style="color:' +
            inks[i] +
            '">' +
            sigil(i) +
            (l === 'you' ? 'You' : names[i]) +
            ' <b>' +
            captures[i] +
            '</b></span>'
        )
        .join('') +
      '</div><p class="note">Stars captured</p>' +
      '<div class="actions"><button id="change">' +
      icon('map') +
      'New game</button><button class="primary" id="again">' +
      icon('reset') +
      'Rematch</button></div>' +
      (eliminated ? '<button id="spectate">' + icon('eye') + 'Watch to the end</button>' : ''),
    null
  );
  $('#change').onclick = () => setup({ ...spec, watch: false }, back);
  $('#again').onclick = () => start({ ...spec, watch: game.players[0] !== 'you' });
  if (eliminated)
    $('#spectate').onclick = () => {
      spec.watch = ui.watch = true;
      document.body.classList.add('watch');
      resume();
      wake();
    };
}
