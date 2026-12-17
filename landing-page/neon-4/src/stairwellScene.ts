// Coded architectural twilight scene: "Looking down from the top of the stairs."
// Reacts live to the exact same 6 switches as the 3D hero lamp and radio demo.

export interface StairwellController {
  update: (switches: boolean[], reducedMotion: boolean) => void;
  dispose: () => void;
}

export function mountStairwellScene(
  canvas: HTMLCanvasElement,
  initialSwitches: boolean[],
  initialReducedMotion: boolean
): StairwellController {
  const ctx = canvas.getContext('2d')!;
  let targets: number[] = initialSwitches.map((v) => (v ? 1 : 0));
  let values: number[] = [...targets];
  let reducedMotion = initialReducedMotion;
  let rafId = 0;
  let lastTime = performance.now();

  const draw = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(240, Math.floor(rect.width));
    const h = Math.max(220, Math.floor(rect.height));

    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Total amber glow intensity from all lit switches (0 to 1)
    const litSum = values.reduce((a, b) => a + b, 0);
    const roomWarmth = Math.min(1, litSum / 3.4);

    // 1. Deep quiet late-night stairwell backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#0f0e0d');
    bgGrad.addColorStop(0.55, '#151311');
    bgGrad.addColorStop(1, '#1a1612');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Architectural perspective coordinates: looking down steep narrow stairs toward front hall
    const hallLeft = w * 0.24;
    const hallRight = w * 0.76;
    const hallTop = h * 0.14;
    const hallFloorY = h * 0.67;

    // 2. Warm amber light spill cast onto front hall plaster wall and entryway floor
    const lampX = w * 0.52;
    const lampY = h * 0.505;

    if (litSum > 0.01) {
      // Broad soft hallway bounce
      const wallGlow = ctx.createRadialGradient(
        lampX,
        lampY,
        4,
        lampX,
        lampY,
        w * (0.42 + roomWarmth * 0.26)
      );
      wallGlow.addColorStop(0, `rgba(255, 180, 82, ${0.42 * roomWarmth + 0.12})`);
      wallGlow.addColorStop(0.35, `rgba(232, 134, 42, ${0.22 * roomWarmth + 0.05})`);
      wallGlow.addColorStop(0.75, `rgba(170, 84, 20, ${0.07 * roomWarmth})`);
      wallGlow.addColorStop(1, 'rgba(120, 56, 12, 0)');
      ctx.fillStyle = wallGlow;
      ctx.fillRect(0, 0, w, h);
    }

    // 3. Left & right dark plaster stairwell walls converging downward
    ctx.fillStyle = '#121110';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(hallLeft, hallTop);
    ctx.lineTo(hallLeft, hallFloorY);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#11100f';
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(hallRight, hallTop);
    ctx.lineTo(hallRight, hallFloorY);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Subtle warm bounced light catching the inner stairwell walls
    if (litSum > 0.01) {
      const leftWallLight = ctx.createLinearGradient(hallLeft, hallFloorY, 0, h * 0.35);
      leftWallLight.addColorStop(0, `rgba(245, 158, 64, ${0.14 * roomWarmth})`);
      leftWallLight.addColorStop(1, 'rgba(245, 158, 64, 0)');
      ctx.fillStyle = leftWallLight;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(hallLeft, hallTop);
      ctx.lineTo(hallLeft, hallFloorY);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      const rightWallLight = ctx.createLinearGradient(hallRight, hallFloorY, w, h * 0.35);
      rightWallLight.addColorStop(0, `rgba(245, 158, 64, ${0.18 * roomWarmth})`);
      rightWallLight.addColorStop(1, 'rgba(245, 158, 64, 0)');
      ctx.fillStyle = rightWallLight;
      ctx.beginPath();
      ctx.moveTo(w, 0);
      ctx.lineTo(hallRight, hallTop);
      ctx.lineTo(hallRight, hallFloorY);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }

    // 4. Distant front door paneling & faint moonlight glass sidelight on left of front hall
    const doorX = hallLeft + (hallRight - hallLeft) * 0.08;
    const doorW = (hallRight - hallLeft) * 0.34;
    const doorY = hallTop + (hallFloorY - hallTop) * 0.06;
    const doorH = hallFloorY - doorY;

    ctx.strokeStyle = 'rgba(210, 194, 170, 0.10)';
    ctx.lineWidth = 1;
    ctx.strokeRect(doorX, doorY, doorW, doorH);
    // Faint moonlit narrow door glass pane
    const paneGrad = ctx.createLinearGradient(doorX, doorY, doorX, doorY + doorH * 0.45);
    paneGrad.addColorStop(0, 'rgba(138, 162, 190, 0.14)');
    paneGrad.addColorStop(1, 'rgba(105, 128, 156, 0.04)');
    ctx.fillStyle = paneGrad;
    ctx.fillRect(doorX + doorW * 0.18, doorY + doorH * 0.09, doorW * 0.64, doorH * 0.36);
    ctx.strokeRect(doorX + doorW * 0.18, doorY + doorH * 0.54, doorW * 0.64, doorH * 0.34);

    // 5. Hallway entryway console table beside the front door (right side of front hall)
    const tableW = (hallRight - hallLeft) * 0.46;
    const tableX = lampX - tableW * 0.5;
    const tableTopY = lampY + 7;
    const tableH = hallFloorY - tableTopY;

    // Table legs & slender wooden apron
    ctx.fillStyle = '#0e0c0b';
    ctx.fillRect(tableX, tableTopY, tableW, 5);
    ctx.fillRect(tableX + 5, tableTopY + 5, 3.5, tableH - 5);
    ctx.fillRect(tableX + tableW - 8.5, tableTopY + 5, 3.5, tableH - 5);

    // Warm reflection strip along console tabletop
    if (litSum > 0.01) {
      const topSheen = ctx.createLinearGradient(tableX, tableTopY, tableX + tableW, tableTopY);
      topSheen.addColorStop(0, 'rgba(255, 174, 72, 0)');
      topSheen.addColorStop(0.5, `rgba(255, 192, 96, ${0.42 * roomWarmth + 0.12})`);
      topSheen.addColorStop(1, 'rgba(255, 174, 72, 0)');
      ctx.fillStyle = topSheen;
      ctx.fillRect(tableX + 2, tableTopY, tableW - 4, 2);
    }

    // 6. Porchlight sitting on the hall console table (seen from top of stairs!)
    const lampW = Math.min(62, tableW * 0.68);
    const lampBodyH = 8.5;
    const lampLeft = lampX - lampW / 2;

    // Solid brass housing silhouette
    ctx.fillStyle = litSum > 0.01 ? '#574226' : '#2a241d';
    ctx.fillRect(lampLeft, lampY - 1.5, lampW, lampBodyH);
    ctx.fillStyle = `rgba(232, 184, 108, ${0.22 + roomWarmth * 0.38})`;
    ctx.fillRect(lampLeft, lampY - 1.5, lampW, 1.5);

    // Six warm little glass domes along the top of the lamp
    for (let i = 0; i < 6; i++) {
      const g = values[i];
      const dx = lampLeft + (lampW / 6) * (i + 0.5);
      const dy = lampY - 4.2;

      if (g > 0.01) {
        const halo = ctx.createRadialGradient(dx, dy, 0.5, dx, dy, 16);
        halo.addColorStop(0, `rgba(255, 232, 172, ${0.9 * g})`);
        halo.addColorStop(0.32, `rgba(255, 168, 64, ${0.46 * g})`);
        halo.addColorStop(1, 'rgba(240, 122, 24, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(dx, dy, 16, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tiny physical frosted capsule
      ctx.beginPath();
      ctx.arc(dx, dy, 2.5, Math.PI, 0);
      ctx.lineTo(dx + 2.5, lampY - 1.5);
      ctx.lineTo(dx - 2.5, lampY - 1.5);
      ctx.closePath();
      ctx.fillStyle =
        g > 0.01
          ? `rgba(255, ${Math.round(182 + 64 * g)}, ${Math.round(92 + 112 * g)}, ${0.45 + 0.55 * g})`
          : 'rgba(130, 124, 114, 0.24)';
      ctx.fill();
    }

    // 7. Descending wooden stair treads in the foreground (from bottom edge up into the hall)
    const stairCount = 8;
    for (let s = 0; s < stairCount; s++) {
      const t0 = s / stairCount; // 0 = top stair nearest viewer, 1 = hall floor
      const t1 = (s + 1) / stairCount;
      // Perspective non-linear spacing: closer treads are taller
      const y0 = h - Math.pow(t0, 0.72) * (h - hallFloorY);
      const y1 = h - Math.pow(t1, 0.72) * (h - hallFloorY);
      const xLeft0 = t0 * hallLeft;
      const xRight0 = w - t0 * (w - hallRight);
      const xLeft1 = t1 * hallLeft;
      const xRight1 = w - t1 * (w - hallRight);

      // Horizontal wood tread catching faint warm glow from the hall below
      const closenessToHall = t1 * t1;
      const treadBase = 16 + Math.round(closenessToHall * 8);
      ctx.fillStyle = `rgb(${treadBase + Math.round(roomWarmth * closenessToHall * 26)}, ${
        treadBase - 1 + Math.round(roomWarmth * closenessToHall * 14)
      }, ${treadBase - 3 + Math.round(roomWarmth * closenessToHall * 4)})`;
      ctx.beginPath();
      ctx.moveTo(xLeft0, y0);
      ctx.lineTo(xRight0, y0);
      ctx.lineTo(xRight1, y1);
      ctx.lineTo(xLeft1, y1);
      ctx.closePath();
      ctx.fill();

      // Subtle stair nosing edge catching the amber glint from below
      ctx.strokeStyle =
        litSum > 0.01
          ? `rgba(244, 172, 86, ${0.06 + closenessToHall * roomWarmth * 0.28})`
          : 'rgba(200, 188, 172, 0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(xLeft1, y1);
      ctx.lineTo(xRight1, y1);
      ctx.stroke();
    }

    // 8. Quiet wooden handrail descending along the left wall
    ctx.strokeStyle = litSum > 0.01 ? 'rgba(130, 96, 58, 0.45)' : 'rgba(95, 86, 76, 0.26)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.04, h * 0.46);
    ctx.lineTo(hallLeft + 4, hallFloorY - 28);
    ctx.stroke();

    // Soft dark architectural vignette framing
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.18, w * 0.5, h * 0.5, w * 0.75);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(8, 7, 6, 0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    ctx.restore();
  };

  const tick = (now: number) => {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    let moving = false;

    for (let i = 0; i < 6; i++) {
      const diff = targets[i] - values[i];
      if (Math.abs(diff) > 0.002) {
        if (reducedMotion) {
          values[i] = targets[i];
        } else {
          values[i] += diff * Math.min(1, dt * 7.5);
        }
        moving = true;
      } else {
        values[i] = targets[i];
      }
    }

    draw();
    if (moving) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = 0;
    }
  };

  const ro = new ResizeObserver(() => draw());
  ro.observe(canvas);
  draw();

  return {
    update(switches, reduced) {
      reducedMotion = reduced;
      targets = switches.map((v) => (v ? 1 : 0));
      if (reducedMotion) {
        values = [...targets];
        draw();
      } else if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    },
    dispose() {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    },
  };
}
