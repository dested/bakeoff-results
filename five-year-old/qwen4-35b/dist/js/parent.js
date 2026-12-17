'use strict';
(function () {
  const G = window.G;
  const P = (G.parent = {});

  let el = null, card = null;
  let gateArmed = true;
  const HOLD = 1.25;
  const MOVE_TOL = 16;

  P.init = function () {
    el = document.getElementById('grownups');
    card = el ? el.querySelector('#grownups-card') : null;
    if (!el) return;
    const btnClose = document.getElementById('btn-close');
    const btnSound = document.getElementById('btn-sound');
    const btnReset = document.getElementById('btn-reset');
    const btnDay = document.getElementById('btn-day');
    const vol = document.getElementById('btn-vol');
    if (btnClose) btnClose.addEventListener('click', P.close);
    if (btnDay) btnDay.addEventListener('click', function () { G.newDay(); });
    if (btnSound) {
      btnSound.addEventListener('click', function () {
        G.soundOn = !G.soundOn;
        btnSound.textContent = 'Sound: ' + (G.soundOn ? 'on' : 'off');
        if (G.soundOn) G.audio.resume();
      });
    }
    if (btnReset) {
      btnReset.addEventListener('click', function () {
        G.clearFav();
        btnReset.textContent = 'Forgotten!';
        setTimeout(function () { btnReset.textContent = 'Forget favourites'; }, 1200);
      });
    }
    if (vol) {
      vol.value = Math.round(G.volume * 100);
      vol.addEventListener('input', function () {
        G.audio.setVolume(Number(vol.value) / 100);
      });
    }
    el.addEventListener('click', function (e) {
      if (e.target === el) P.close();
    });
  };

  P.open = function () {
    if (G.parentOpen || !el) return;
    G.parentOpen = true;
    gateArmed = false;
    el.hidden = false;
    G.input.pointers.clear();
    G.audio.puff();
  };

  P.close = function () {
    if (!G.parentOpen) return;
    G.parentOpen = false;
    el.hidden = true;
    G.input.pointers.clear();
    setTimeout(function () { gateArmed = true; }, 400);
    G.lastInput = G.time;
  };

  P.update = function () {
    if (!el || G.parentOpen || !gateArmed) return;
    if (G.simulating || G.filmMode) return;
    const pts = G.input.pointers;
    if (pts.size < 2) return;
    let allHeld = true;
    let allStill = true;
    const now = G.time;
    pts.forEach(function (p) {
      if (!p.down) allHeld = false;
      if (now - p.t0 < HOLD) allHeld = false;
      if (p.dist > MOVE_TOL) allStill = false;
    });
    if (allHeld && allStill) {
      P.open();
    }
  };
})();