import type { Finish, SwitchChangeEvent } from './state';

export interface RadioDemoController {
  sync: (
    switches: boolean[],
    primaryFinish: Finish,
    reducedMotion: boolean,
    lastChange: SwitchChangeEvent | null
  ) => void;
  dispose: () => void;
}

interface Pulse {
  dir: 1 | -1; // 1: home -> grandma, -1: grandma -> home
  progress: number;
  switchIndex: number;
  turningOn: boolean;
}

export function mountRadioDemo(
  container: HTMLElement,
  initialSwitches: boolean[],
  initialFinish: Finish,
  initialReducedMotion: boolean,
  onToggle: (index: number, side: 'home' | 'grandma') => void
): RadioDemoController {
  let homeSwitches = [...initialSwitches];
  let grandmaSwitches = [...initialSwitches];
  let primaryFinish: Finish = initialFinish;
  let reducedMotion = initialReducedMotion;
  const pulses: Pulse[] = [];
  let rafId = 0;
  let lastTime = performance.now();

  container.innerHTML = `
    <div class="radio-stage">
      <div class="radio-house" data-side="home">
        <div class="radio-house-header">
          <span class="radio-house-label">Your front door</span>
          <span class="radio-house-finish" data-finish-label="home"></span>
        </div>
        <div class="mini-lamp" data-lamp="home" role="group" aria-label="Your front door Porchlight switches">
          <div class="mini-lamp-domes" data-domes="home"></div>
          <div class="mini-lamp-body">
            <div class="mini-lamp-switches" data-switches="home"></div>
          </div>
          <div class="mini-lamp-foot"></div>
        </div>
        <p class="radio-house-hint">Press any switch here</p>
      </div>

      <div class="radio-link-col" aria-hidden="true">
        <canvas class="radio-canvas"></canvas>
        <div class="radio-link-caption">
          <span class="radio-link-title">Its own radio</span>
          <span class="radio-link-sub">Up to three kilometres · No internet</span>
        </div>
      </div>

      <div class="radio-house" data-side="grandma">
        <div class="radio-house-header">
          <span class="radio-house-label">Grandma&rsquo;s hall</span>
          <span class="radio-house-finish" data-finish-label="grandma"></span>
        </div>
        <div class="mini-lamp" data-lamp="grandma" role="group" aria-label="Grandma's hall Porchlight switches">
          <div class="mini-lamp-domes" data-domes="grandma"></div>
          <div class="mini-lamp-body">
            <div class="mini-lamp-switches" data-switches="grandma"></div>
          </div>
          <div class="mini-lamp-foot"></div>
        </div>
        <p class="radio-house-hint">Two streets away &mdash; press here too</p>
      </div>
    </div>
    <p class="radio-status" role="status" aria-live="polite"></p>
  `;

  const homeLampEl = container.querySelector<HTMLElement>('[data-lamp="home"]')!;
  const grandmaLampEl = container.querySelector<HTMLElement>('[data-lamp="grandma"]')!;
  const homeFinishEl = container.querySelector<HTMLElement>('[data-finish-label="home"]')!;
  const grandmaFinishEl = container.querySelector<HTMLElement>('[data-finish-label="grandma"]')!;
  const statusEl = container.querySelector<HTMLElement>('.radio-status')!;
  const canvas = container.querySelector<HTMLCanvasElement>('.radio-canvas')!;
  const ctx = canvas.getContext('2d')!;

  const homeDomes: HTMLElement[] = [];
  const homeBtns: HTMLButtonElement[] = [];
  const grandmaDomes: HTMLElement[] = [];
  const grandmaBtns: HTMLButtonElement[] = [];

  const buildLampSlots = (
    side: 'home' | 'grandma',
    domesArr: HTMLElement[],
    btnsArr: HTMLButtonElement[]
  ) => {
    const domesHost = container.querySelector<HTMLElement>(`[data-domes="${side}"]`)!;
    const switchesHost = container.querySelector<HTMLElement>(`[data-switches="${side}"]`)!;
    for (let i = 0; i < 6; i++) {
      const domeWrap = document.createElement('div');
      domeWrap.className = 'mini-dome-slot';
      domeWrap.innerHTML = `<span class="mini-dome-halo"></span><span class="mini-dome-glass"></span><span class="mini-dome-collar"></span>`;
      domesHost.appendChild(domeWrap);
      domesArr.push(domeWrap);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mini-switch-btn';
      btn.setAttribute('aria-label', `${side === 'home' ? 'Your front door' : "Grandma's hall"} switch ${i + 1}`);
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = `<span class="mini-switch-cap"></span><span class="mini-switch-num">${i + 1}</span>`;
      btn.addEventListener('click', () => onToggle(i, side));
      switchesHost.appendChild(btn);
      btnsArr.push(btn);
    }
  };

  buildLampSlots('home', homeDomes, homeBtns);
  buildLampSlots('grandma', grandmaDomes, grandmaBtns);

  const renderLampState = (
    side: 'home' | 'grandma',
    vals: boolean[],
    finish: Finish
  ) => {
    const lampEl = side === 'home' ? homeLampEl : grandmaLampEl;
    const finishEl = side === 'home' ? homeFinishEl : grandmaFinishEl;
    const domesArr = side === 'home' ? homeDomes : grandmaDomes;
    const btnsArr = side === 'home' ? homeBtns : grandmaBtns;

    lampEl.dataset.finish = finish;
    finishEl.textContent = finish === 'brass' ? 'Brass' : 'Black';

    for (let i = 0; i < 6; i++) {
      const on = Boolean(vals[i]);
      domesArr[i].classList.toggle('is-lit', on);
      btnsArr[i].classList.toggle('is-pressed', on);
      btnsArr[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  };

  const applyAllLamps = () => {
    const secondFinish: Finish = primaryFinish === 'brass' ? 'black' : 'brass';
    renderLampState('home', homeSwitches, primaryFinish);
    renderLampState('grandma', grandmaSwitches, secondFinish);
  };

  const updateStatusText = (
    canonicalSwitches: boolean[],
    lastChange: SwitchChangeEvent | null
  ) => {
    const litCount = canonicalSwitches.filter(Boolean).length;
    if (!lastChange) {
      statusEl.textContent =
        litCount === 0
          ? 'All six lights are off on both lamps.'
          : `${litCount} of 6 lights are glowing on both lamps.`;
      return;
    }
    const n = lastChange.index + 1;
    const action = lastChange.on ? 'lit' : 'switched off';
    if (lastChange.source === 'radio-grandma') {
      statusEl.textContent = `Switch ${n} ${action} in Grandma's hall — synced over radio to your front door (${litCount} of 6 glowing).`;
    } else {
      statusEl.textContent = `Switch ${n} ${action} at your front door — synced over radio to Grandma's hall (${litCount} of 6 glowing).`;
    }
  };

  // Architectural dusk neighborhood skyline & radio link drawing
  const drawCanvas = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(180, Math.floor(rect.width));
    const h = Math.max(100, Math.floor(rect.height));
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const midY = h * 0.66;
    const padX = 14;
    const span = w - padX * 2;

    // Ground horizon line
    ctx.strokeStyle = 'rgba(214, 198, 174, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();

    // Subtle silhouetted quiet Duluth rooftops & spruce trees between the two streets
    ctx.fillStyle = 'rgba(232, 220, 200, 0.065)';
    ctx.strokeStyle = 'rgba(232, 220, 200, 0.18)';
    ctx.lineWidth = 1;

    const drawHouse = (cx: number, bw: number, bh: number, roofH: number) => {
      const left = cx - bw / 2;
      ctx.beginPath();
      ctx.moveTo(left, midY);
      ctx.lineTo(left, midY - bh);
      ctx.lineTo(cx, midY - bh - roofH);
      ctx.lineTo(left + bw, midY - bh);
      ctx.lineTo(left + bw, midY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    const drawPine = (cx: number, th: number) => {
      ctx.beginPath();
      ctx.moveTo(cx, midY - th);
      ctx.lineTo(cx - th * 0.28, midY);
      ctx.lineTo(cx + th * 0.28, midY);
      ctx.closePath();
      ctx.fill();
    };

    drawHouse(padX + span * 0.26, 26, 15, 11);
    drawPine(padX + span * 0.41, 20);
    drawPine(padX + span * 0.47, 15);
    drawHouse(padX + span * 0.62, 28, 17, 12);
    drawPine(padX + span * 0.78, 18);

    // Subtle dashed direct radio arc between the two homes
    const startX = padX;
    const endX = w - padX;
    const startY = midY - 14;
    const ctrlY = Math.max(12, midY - h * 0.56);

    ctx.save();
    ctx.setLineDash([3, 5]);
    ctx.strokeStyle = 'rgba(218, 168, 96, 0.34)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(w / 2, ctrlY, endX, startY);
    ctx.stroke();
    ctx.restore();

    // Terminal dots on each home side
    const anyLit = homeSwitches.some(Boolean);
    const drawNode = (nx: number, ny: number) => {
      ctx.beginPath();
      ctx.arc(nx, ny, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = anyLit ? '#e4a448' : 'rgba(214, 198, 174, 0.38)';
      ctx.fill();
    };
    drawNode(startX, startY);
    drawNode(endX, startY);

    // Active radio pulses gliding along the arc
    for (const p of pulses) {
      const t = p.dir === 1 ? p.progress : 1 - p.progress;
      const inv = 1 - t;
      const px = inv * inv * startX + 2 * inv * t * (w / 2) + t * t * endX;
      const py = inv * inv * startY + 2 * inv * t * ctrlY + t * t * startY;

      // Soft amber trail along the curve
      const steps = 10;
      for (let s = 0; s < steps; s++) {
        const back = Math.max(0, Math.min(1, t - p.dir * (s * 0.028)));
        const bInv = 1 - back;
        const bx = bInv * bInv * startX + 2 * bInv * back * (w / 2) + back * back * endX;
        const by = bInv * bInv * startY + 2 * bInv * back * ctrlY + back * back * startY;
        const alpha = (1 - s / steps) * 0.45 * Math.sin(p.progress * Math.PI);
        ctx.beginPath();
        ctx.arc(bx, by, 2.2 - s * 0.14, 0, Math.PI * 2);
        ctx.fillStyle = p.turningOn
          ? `rgba(255, 188, 92, ${alpha})`
          : `rgba(205, 186, 158, ${alpha})`;
        ctx.fill();
      }

      // Luminous leading point
      const glowGrad = ctx.createRadialGradient(px, py, 0, px, py, 14);
      glowGrad.addColorStop(
        0,
        p.turningOn ? 'rgba(255, 224, 156, 0.95)' : 'rgba(220, 204, 180, 0.85)'
      );
      glowGrad.addColorStop(
        0.4,
        p.turningOn ? 'rgba(242, 148, 48, 0.42)' : 'rgba(180, 165, 142, 0.25)'
      );
      glowGrad.addColorStop(1, 'rgba(242, 148, 48, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(px, py, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = p.turningOn ? '#fff2d0' : '#dcd2c2';
      ctx.fill();
    }

    ctx.restore();
  };

  const tick = (now: number) => {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (pulses.length > 0) {
      let stateUpdated = false;
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.progress += dt * 1.95; // ~510ms calm travel across two streets
        if (p.progress >= 1) {
          if (p.dir === 1) {
            grandmaSwitches[p.switchIndex] = p.turningOn;
          } else {
            homeSwitches[p.switchIndex] = p.turningOn;
          }
          pulses.splice(i, 1);
          stateUpdated = true;
        }
      }
      if (stateUpdated) {
        applyAllLamps();
      }
      drawCanvas();
      if (pulses.length > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    } else {
      rafId = 0;
    }
  };

  const ensureAnimating = () => {
    if (!rafId && pulses.length > 0) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  };

  const ro = new ResizeObserver(() => drawCanvas());
  ro.observe(canvas);

  applyAllLamps();
  updateStatusText(homeSwitches, null);
  drawCanvas();

  return {
    sync(switches, finish, reduced, lastChange) {
      primaryFinish = finish;
      reducedMotion = reduced;

      if (!lastChange || reducedMotion) {
        pulses.length = 0;
        homeSwitches = [...switches];
        grandmaSwitches = [...switches];
        applyAllLamps();
        updateStatusText(switches, lastChange);
        drawCanvas();
        return;
      }

      const idx = lastChange.index;
      const turningOn = lastChange.on;

      if (lastChange.source === 'radio-grandma') {
        grandmaSwitches = [...switches];
        pulses.push({ dir: -1, progress: 0, switchIndex: idx, turningOn });
      } else {
        homeSwitches = [...switches];
        pulses.push({ dir: 1, progress: 0, switchIndex: idx, turningOn });
      }

      applyAllLamps();
      updateStatusText(switches, lastChange);
      drawCanvas();
      ensureAnimating();
    },
    dispose() {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    },
  };
}
