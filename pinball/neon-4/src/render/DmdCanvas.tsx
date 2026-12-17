import React, { useEffect, useRef } from 'react';
import type { PinballEngine } from '../engine/PinballEngine';

interface DmdCanvasProps {
  engineRef: React.MutableRefObject<PinballEngine>;
  colorScheme: 'amber' | 'cyan' | 'magenta' | 'emerald';
  className?: string;
}

const PALETTES = {
  amber: { hi: '#ffe599', mid: '#ff9d1a', lo: '#662b00', bg: '#0c0602', dotOff: '#1f1005' },
  cyan: { hi: '#e0ffff', mid: '#00f0ff', lo: '#005577', bg: '#020912', dotOff: '#071b29' },
  magenta: { hi: '#ffe3fb', mid: '#ff2bd6', lo: '#6b005a', bg: '#0f0310', dotOff: '#230824' },
  emerald: { hi: '#d9ffef', mid: '#10d998', lo: '#00593d', bg: '#020f0a', dotOff: '#07241a' },
};

/**
 * Authentic 128x32 LED Dot-Matrix Display rendered on HTML5 2D Canvas.
 * Renders pixel-grid scoreboards, flashing Multiball / Jackpot / Combo / Skill Shot animations!
 */
export const DmdCanvas: React.FC<DmdCanvasProps> = ({ engineRef, colorScheme, className }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    // Offscreen crisp buffer (320x88) sampled into 160x44 glowing HD LED dots for razor-crisp legibility!
    const buf = document.createElement('canvas');
    buf.width = 320;
    buf.height = 88;
    const bctx = buf.getContext('2d', { willReadFrequently: true })!;

    let raf = 0;
    const startTime = performance.now();

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const engine = engineRef.current;
      if (!engine) return;
      const pal = PALETTES[colorScheme] ?? PALETTES.cyan;
      const t = (performance.now() - startTime) * 0.001;

      // 1. Render crisp content onto offscreen 320x88 buffer
      bctx.fillStyle = '#000000';
      bctx.fillRect(0, 0, 320, 88);

      const msg = engine.dmdMessage;
      if (msg && msg.remaining > 0) {
        const flash = Math.sin(t * 20) > 0;
        if (msg.style === 'multiball' || msg.style === 'jackpot' || msg.style === 'combo') {
          bctx.strokeStyle = flash ? '#ffffff' : '#999999';
          bctx.lineWidth = 3;
          bctx.strokeRect(4, 4, 312, 80);
        }

        bctx.textAlign = 'center';
        bctx.textBaseline = 'middle';
        bctx.fillStyle = '#ffffff';
        bctx.font = msg.title.length > 14 ? '900 22px "Orbitron", sans-serif' : '900 28px "Orbitron", sans-serif';
        bctx.fillText(msg.title, 160, msg.value ? 24 : 30);

        if (msg.value) {
          bctx.fillStyle = flash ? '#ffffff' : '#dddddd';
          bctx.font = '900 20px "JetBrains Mono", monospace';
          bctx.fillText(msg.value, 160, 52);
        }
        if (msg.subtitle) {
          bctx.fillStyle = '#e0e0e0';
          bctx.font = '700 15px "Chakra Petch", sans-serif';
          bctx.fillText(msg.subtitle, 160, msg.value ? 74 : 62);
        }
      } else {
        // Live Score & Status Matrix
        bctx.fillStyle = '#ffffff';
        bctx.textAlign = 'right';
        bctx.textBaseline = 'middle';
        bctx.font = '900 34px "Orbitron", sans-serif';
        bctx.fillText(engine.score.toLocaleString(), 308, 32);

        bctx.textAlign = 'left';
        bctx.fillStyle = '#cccccc';
        bctx.font = '700 13px "JetBrains Mono", monospace';
        bctx.fillText(`BALL ${engine.ballNumber}/${engine.ballsPerGame}`, 10, 19);
        bctx.fillStyle = engine.multiplier > 1 ? '#ffffff' : '#aaaaaa';
        bctx.fillText(`${engine.multiplier}X MULT`, 10, 38);

        bctx.strokeStyle = '#666666';
        bctx.lineWidth = 2;
        bctx.beginPath();
        bctx.moveTo(10, 56);
        bctx.lineTo(310, 56);
        bctx.stroke();

        bctx.fillStyle = '#dddddd';
        bctx.font = '700 13px "Chakra Petch", sans-serif';
        let statusText = engine.config.name;
        if (engine.tilted) statusText = 'TILT — WAIT FOR DRAIN';
        else if (engine.multiballActive) statusText = `MULTIBALL x${engine.balls.length} • JACKPOTS LIT!`;
        else if (engine.frenzyTimer > 0) statusText = `2X FRENZY • ${Math.ceil(engine.frenzyTimer)}S LEFT`;
        else if (engine.ballSaveTimer > 0) statusText = `BALL SAVE • ${Math.ceil(engine.ballSaveTimer)}S`;
        else if (engine.lockLit) statusText = `LOCK ${engine.lockCount}/${engine.config.rules.multiballLockCount} • SHOOT SCOOP`;

        bctx.fillText(statusText, 10, 72);

        if (engine.hasBallInShooterLane()) {
          const barW = 64;
          bctx.strokeStyle = '#999999';
          bctx.lineWidth = 2;
          bctx.strokeRect(244, 65, barW, 12);
          bctx.fillStyle = '#ffffff';
          bctx.fillRect(247, 68, (barW - 6) * engine.plungerPower, 6);
        }
      }

      // 2. Render authentic LED dot matrix from 320x88 buffer -> 160x44 glowing LEDs
      const pixels = bctx.getImageData(0, 0, 320, 88).data;
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const cols = 160;
      const rows = 44;
      const cellW = canvas.width / cols;
      const cellH = canvas.height / rows;
      const dotR = Math.min(cellW, cellH) * 0.41;

      for (let r = 0; r < rows; r++) {
        const sy = r * 2;
        const cy = (r + 0.5) * cellH;
        for (let c = 0; c < cols; c++) {
          const sx = c * 2;
          // 2x2 max-pool sample so crisp strokes never vanish between LEDs!
          const i0 = (sy * 320 + sx) * 4;
          const i1 = (sy * 320 + sx + 1) * 4;
          const i2 = ((sy + 1) * 320 + sx) * 4;
          const i3 = ((sy + 1) * 320 + sx + 1) * 4;
          const lum = Math.max(pixels[i0], pixels[i1], pixels[i2], pixels[i3]);
          const cx = (c + 0.5) * cellW;

          if (lum > 195) {
            ctx.fillStyle = pal.hi;
          } else if (lum > 100) {
            ctx.fillStyle = pal.mid;
          } else if (lum > 40) {
            ctx.fillStyle = pal.lo;
          } else {
            ctx.fillStyle = pal.dotOff;
          }

          ctx.beginPath();
          ctx.arc(cx, cy, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engineRef, colorScheme]);

  return (
    <canvas
      ref={canvasRef}
      width={512}
      height={128}
      className={className}
      style={{ imageRendering: 'auto' }}
    />
  );
};
