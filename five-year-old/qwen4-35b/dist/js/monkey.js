'use strict';
(function () {
  const G = window.G;
  const kid = (window.__kid = window.__kid || {});

  function randPos(rng) {
    return { x: rng() * G.scene.W, y: rng() * G.scene.H };
  }

  function act(rng, state) {
    const I = G.input;
    const W = G.scene.W, H = G.scene.H;
    const r = rng();
    if (r < 0.42) {
      const p = randPos(rng);
      const id = state.pid++;
      I.down(id, p.x, p.y);
      I.up(id, p.x, p.y);
    } else if (r < 0.68) {
      const x0 = rng() * W, y0 = rng() * H;
      const x1 = rng() * W, y1 = rng() * H;
      const id = state.pid++;
      I.down(id, x0, y0);
      const steps = 3 + Math.floor(rng() * 5);
      for (let i = 1; i <= steps; i++) {
        const tt = i / steps;
        I.move(id, x0 + (x1 - x0) * tt + (rng() - 0.5) * 24, y0 + (y1 - y0) * tt + (rng() - 0.5) * 24);
      }
      I.up(id, x1, y1);
    } else if (r < 0.84) {
      const n = 2 + Math.floor(rng() * 3);
      const ids = [];
      for (let i = 0; i < n; i++) {
        const p = randPos(rng);
        const id = state.pid++;
        ids.push(id);
        I.down(id, p.x, p.y);
      }
      for (const id of ids) {
        I.move(id, rng() * W, rng() * H);
      }
      for (const id of ids) {
        I.up(id, rng() * W, rng() * H);
      }
    } else {
      const p = randPos(rng);
      const n = 2 + Math.floor(rng() * 4);
      for (let i = 0; i < n; i++) {
        const id = state.pid++;
        const jx = p.x + (rng() - 0.5) * 14;
        const jy = p.y + (rng() - 0.5) * 14;
        I.down(id, jx, jy);
        I.up(id, jx, jy);
      }
    }
  }

  function waitReady(cb, tries) {
    tries = tries || 0;
    if (G.booted && G.scene.W > 0) { cb(); return; }
    if (tries > 60) { cb(); return; }
    setTimeout(function () { waitReady(cb, tries + 1); }, 50);
  }

  kid.monkey = function (seed, seconds) {
    seconds = seconds === undefined || seconds === null ? 60 : Number(seconds);
    if (!Number.isFinite(seconds) || seconds <= 0) seconds = 60;
    return new Promise(function (resolve) {
      waitReady(function () {
        let result;
        try {
          const rng = G.mulberry32((seed >>> 0) || 12345);
          const dt = 1 / 60;
          const total = Math.max(1, Math.ceil(seconds / dt));
          const state = { pid: 1 };
          let actions = 0;
          let lastReactionT = 0;
          let longestQuiet = 0;
          let stepCount = 0;
          let errored = false;
          const wasSim = G.simulating;
          const wasParent = G.parentOpen;
          G.simulating = true;
          G.parentOpen = false;
          G.input.pointers.clear();

          function finish() {
            G.simulating = wasSim;
            G.parentOpen = wasParent;
            const reactions = G.reactions;
            const stuck = errored || reactions <= 0 || longestQuiet > 4;
            result = {
              actions: actions,
              reactions: reactions,
              longestQuiet: Math.round(longestQuiet * 1000) / 1000,
              stuck: stuck,
            };
            resolve(result);
          }

          function chunk() {
            const end = Math.min(total, stepCount + 400);
            for (; stepCount < end; stepCount++) {
              const t = stepCount * dt;
              const before = G.reactions;
              try {
                const nAct = 1 + (rng() < 0.45 ? 1 : 0);
                for (let a = 0; a < nAct; a++) {
                  act(rng, state);
                  actions++;
                }
                G.step(dt);
              } catch (e) {
                errored = true;
              }
              const after = G.reactions;
              if (after > before) {
                lastReactionT = t;
              } else {
                const q = t - lastReactionT;
                if (q > longestQuiet) longestQuiet = q;
              }
            }
            if (stepCount < total) {
              setTimeout(chunk, 0);
            } else {
              finish();
            }
          }

          chunk();
        } catch (e) {
          G.simulating = false;
          resolve({ actions: 0, reactions: 0, longestQuiet: 0, stuck: true });
        }
      });
    });
  };

  kid.state = function () {
    return {
      time: G.time,
      playTime: G.playTime,
      skyT: G.skyT,
      ended: G.ended,
      reactions: G.reactions,
      bubbles: G.scene.bubbles.length,
      flowers: G.scene.flowers.length,
      particles: G.parts.filter(function (p) { return p.alive; }).length,
      fav: G.fav.top,
      favCounts: JSON.parse(JSON.stringify(G.fav.counts)),
      rainbowSegs: G.scene.rainbow.segs,
    };
  };

  kid.reset = function () {
    G.clearFav();
    G.input.reset();
    G.scene.reset();
    G.unicornMod.init();
    G.playTime = 0;
    G.skyT = 0;
    G.skyTarget = 0;
    G.ended = false;
    G.endT = 0;
    G.time = 0;
    G.lastInput = 0;
    G.reactions = 0;
  };
})();