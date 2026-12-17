import { SoundEngine } from './audio/soundEngine';
import { GameEngine } from './game/engine';
import { FilmDirector } from './game/filmDirector';
import { MonkeyResult, runMonkey } from './game/monkey';
import { ParentOverlay } from './render/parentOverlay';
import { StorybookRenderer } from './render/renderer';

declare global {
  interface Window {
    __kid: {
      monkey: (seed?: number, seconds?: number) => MonkeyResult;
    };
  }
}

function bootstrap(): void {
  const canvas = document.getElementById('stage') as HTMLCanvasElement | null;
  const parentBackdrop = document.getElementById('parent-backdrop');
  if (!canvas || !parentBackdrop) return;

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;

  const params = new URLSearchParams(window.location.search);
  const isFilmMode = params.get('film') === '1';

  const sound = new SoundEngine();
  let cssWidth = window.innerWidth || 1180;
  let cssHeight = window.innerHeight || 820;

  // In film mode, skip localStorage so every capture starts fresh with the floating crown & clean showcase!
  const engine = new GameEngine(cssWidth, cssHeight, sound, isFilmMode);
  const renderer = new StorybookRenderer();
  const parentOverlay = new ParentOverlay(parentBackdrop, engine);

  engine.onOpenParentGate = () => {
    if (!isFilmMode) {
      parentOverlay.openGate();
    }
  };

  function resizeCanvas(): void {
    cssWidth = Math.max(320, window.innerWidth || 1180);
    cssHeight = Math.max(320, window.innerHeight || 820);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas!.width = Math.round(cssWidth * dpr);
    canvas!.height = Math.round(cssHeight * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    engine.resize(cssWidth, cssHeight);
  }

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // Full multi-touch Pointer Events (tracks every finger simultaneously!)
  const toCanvasCoords = (e: PointerEvent): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  canvas.addEventListener(
    'pointerdown',
    (e: PointerEvent) => {
      e.preventDefault();
      if (canvas.setPointerCapture) {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
      const { x, y } = toCanvasCoords(e);
      engine.handlePointerDown(e.pointerId, x, y);
    },
    { passive: false }
  );

  canvas.addEventListener(
    'pointermove',
    (e: PointerEvent) => {
      if (!engine.pointers.has(e.pointerId)) return;
      e.preventDefault();
      const { x, y } = toCanvasCoords(e);
      engine.handlePointerMove(e.pointerId, x, y);
    },
    { passive: false }
  );

  const endPointer = (e: PointerEvent) => {
    if (!engine.pointers.has(e.pointerId)) return;
    e.preventDefault();
    engine.handlePointerUp(e.pointerId);
  };

  canvas.addEventListener('pointerup', endPointer, { passive: false });
  canvas.addEventListener('pointercancel', endPointer, { passive: false });

  // Prevent accidental pinch-zoom / context menu on iPad
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  // Expose required testing harness: window.__kid.monkey(seed, seconds)
  window.__kid = {
    monkey: (seed: number = 1, seconds: number = 60): MonkeyResult => {
      const result = runMonkey(engine, seed, seconds);
      renderer.render(ctx, engine);
      return result;
    },
  };

  // Film Mode autonomous player (`?film=1`)
  const filmDirector = isFilmMode ? new FilmDirector() : null;
  if (isFilmMode) {
    sound.unlock();
  }

  // Main 60 FPS Animation Loop (with clean real-time sub-stepping in ?film=1 so 60s beats always stay exact!)
  let lastTs = performance.now();
  function frame(now: number): void {
    const elapsedSec = Math.max(0.001, (now - lastTs) / 1000);
    lastTs = now;

    if (filmDirector) {
      let rem = Math.min(0.25, elapsedSec);
      while (rem > 0.0005) {
        const sub = Math.min(0.033, rem);
        filmDirector.step(sub, engine);
        engine.step(sub);
        rem -= sub;
      }
    } else {
      const rawDt = Math.min(0.05, elapsedSec);
      engine.step(rawDt);
    }

    renderer.render(ctx, engine);
    window.requestAnimationFrame(frame);
  }

  // Render first frame immediately so fresh loads are crisp at t=0
  renderer.render(ctx, engine);
  window.requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
