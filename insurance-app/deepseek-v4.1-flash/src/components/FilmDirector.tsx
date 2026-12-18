import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { createPortal } from 'react-dom';

type Touch = { x: number; y: number; down: boolean; hold?: boolean };

const FILM_TOTAL_MS = 60_000;

function filmSearch(): URLSearchParams | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    return new URLSearchParams(window.location.search);
  } catch {
    return null;
  }
}

function isFilm(): boolean {
  return filmSearch()?.get('film') === '1';
}

function filmSpeed(): number {
  const raw = Number(filmSearch()?.get('filmSpeed') || '1');
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  return Math.max(0.25, Math.min(6, raw));
}

export function FilmDirector() {
  const [active, setActive] = useState<boolean>(() => isFilm());
  const [touch, setTouch] = useState<Touch | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!isFilm()) {
      setActive(false);
      return;
    }
    setActive(true);

    const speed = filmSpeed();
    const totalMs = FILM_TOTAL_MS;
    let cancelled = false;
    let stopAudioRetry: (() => void) | null = null;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const started = performance.now();
    document.documentElement.setAttribute('data-film-running', '1');
    document.documentElement.removeAttribute('data-film-done');

    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = setTimeout(() => {
          timers.delete(id);
          resolve();
        }, ms);
        timers.add(id);
      });

    const beat = async (ms: number) => {
      await sleep(ms / speed);
    };

    const elapsedSec = () => ((performance.now() - started) / 1000).toFixed(1);
    const mark = (label: string) => {
      // Handy when timing the film during development.
      // eslint-disable-next-line no-console
      console.info(`[film ${elapsedSec()}s] ${label}`);
    };

    const showTouch = (t: Touch | null) => {
      if (!cancelled) setTouch(t);
    };

    const waitFor = async (testId: string, timeoutMs = 12_000): Promise<HTMLElement> => {
      const begin = performance.now();
      for (;;) {
        if (cancelled) throw new Error('film cancelled');
        // Stack navigators keep earlier screens mounted but hidden, so look for
        // the first matching element that is actually laid out on screen.
        const matches = Array.from(
          document.querySelectorAll(`[data-testid="${testId}"]`),
        ) as HTMLElement[];
        const visible = matches.find((node) => {
          const r = node.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        });
        if (visible) return visible;
        if (performance.now() - begin > timeoutMs) {
          throw new Error(`Film could not find [data-testid="${testId}"]`);
        }
        await sleep(60);
      }
    };

    const waitForBridge = async (timeoutMs = 12_000) => {
      const begin = performance.now();
      for (;;) {
        if (cancelled) throw new Error('film cancelled');
        const bridge = (window as any).__app;
        if (bridge && typeof bridge.offline === 'function') return bridge;
        if (performance.now() - begin > timeoutMs) throw new Error('Film bridge window.__app was not ready');
        await sleep(60);
      }
    };

    const reveal = async (el: HTMLElement) => {
      const fits = (r: DOMRect) => r.top >= 8 && r.bottom <= window.innerHeight - 10;
      let r = el.getBoundingClientRect();
      if (fits(r)) return;
      el.scrollIntoView({ block: 'center', inline: 'center' });
      await beat(420);
      r = el.getBoundingClientRect();
      if (!fits(r)) {
        el.scrollIntoView({ block: 'center', inline: 'center' });
        await sleep(160);
      }
    };

    const tap = async (testId: string, afterMs = 600, holdMs = 0) => {
      const el = await waitFor(testId);
      await reveal(el);
      const r = el.getBoundingClientRect();
      const x = Math.max(18, Math.min(window.innerWidth - 18, r.left + r.width / 2));
      const y = Math.max(18, Math.min(window.innerHeight - 18, r.top + r.height / 2));
      showTouch({ x, y, down: true });
      await beat(Math.max(110, 170));
      if (holdMs > 0) {
        await beat(holdMs);
      }
      el.click();
      await beat(110);
      showTouch({ x, y, down: false });
      await beat(90);
      showTouch(null);
      await beat(afterMs);
      mark(`tapped ${testId}`);
    };

    const revealMessage = async (testId: string) => {
      const el = await waitFor(testId);
      el.scrollIntoView({ block: 'center', inline: 'center' });
      await beat(650);
    };

    const startHtmlAudioFallback = () => {
      try {
        const audio = new Audio('/film-audio.mp3');
        audio.preload = 'auto';
        audio.volume = 0.95;
        audioRef.current = audio;
        (window as any).__filmAudio = audio;
        const unlock = () => {
          try {
            audio.muted = false;
            audio.volume = 0.95;
            void audio.play().catch(() => undefined);
          } catch {
            // ignore
          }
        };
        const fallback = () => {
          audio.muted = false;
          window.addEventListener('pointerdown', unlock, { once: true });
          window.addEventListener('keydown', unlock, { once: true });
          window.addEventListener('touchstart', unlock, { once: true });
        };
        audio
          .play()
          .then(() => {
            setTimeout(() => {
              if (cancelled) return;
              audio.muted = false;
              audio.volume = 0.95;
              void audio.play().catch(() => undefined);
            }, 140);
          })
          .catch(() => {
            audio.muted = false;
            audio.play().catch(fallback);
            fallback();
          });
      } catch {
        // Audio is best-effort; the film still runs.
      }
    };

    const startAudio = () => {
      // Web Audio gives the film a dependable, self-starting soundtrack in
      // browsers that allow audio contexts (including recording harnesses).
      const startWebAudio = async () => {
        const AC: typeof AudioContext | undefined =
          window.AudioContext || (window as any).webkitAudioContext;
        if (!AC) throw new Error('Web Audio is not available');
        const ctx = new AC({ latencyHint: 'playback' });
        audioCtxRef.current = ctx;
        try {
          const res = await fetch('/film-audio.mp3');
          if (!res.ok) throw new Error(`Soundtrack returned ${res.status}`);
          const data = await res.arrayBuffer();
          const buffer = await ctx.decodeAudioData(data);
          if (cancelled) {
            void ctx.close().catch(() => undefined);
            return;
          }
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          const gain = ctx.createGain();
          gain.gain.value = 0.92;
          source.connect(gain);
          gain.connect(ctx.destination);

          let hasStarted = false;
          let startedAt = 0;
          let retryTimer: ReturnType<typeof setInterval> | null = null;
          const clearRetry = () => {
            if (retryTimer) {
              clearInterval(retryTimer);
              retryTimer = null;
            }
            window.removeEventListener('pointerdown', resume);
            window.removeEventListener('keydown', resume);
            window.removeEventListener('touchstart', resume);
            if (stopAudioRetry === clearRetry) stopAudioRetry = null;
          };
          const startSource = () => {
            if (hasStarted || cancelled) return;
            try {
              source.start(0);
              hasStarted = true;
              startedAt = ctx.currentTime;
            } catch {
              // The source was already started; nothing else to do.
            }
            if (hasStarted) clearRetry();
          };
          function resume() {
            if (cancelled || hasStarted) return;
            if (ctx.state === 'running') {
              startSource();
              return;
            }
            ctx
              .resume()
              .then(() => {
                if (ctx.state === 'running') startSource();
              })
              .catch(() => undefined);
          }
          if (ctx.state === 'running') startSource();
          else {
            resume();
            // Some browsers only allow the context to start a moment after the
            // page opens. Keep asking politely until it runs.
            retryTimer = setInterval(resume, 280);
            window.addEventListener('pointerdown', resume);
            window.addEventListener('keydown', resume);
            window.addEventListener('touchstart', resume);
            stopAudioRetry = clearRetry;
          }
          ctx.onstatechange = () => {
            if (ctx.state === 'running') startSource();
          };

          (window as any).__filmAudio = {
            kind: 'webaudio',
            ctx,
            source,
            get paused() {
              return ctx.state !== 'running' || !hasStarted;
            },
            get muted() {
              return false;
            },
            get currentTime() {
              return startedAt ? Math.max(0, ctx.currentTime - startedAt) : 0;
            },
            get duration() {
              return buffer.duration;
            },
          };
        } catch (err) {
          void ctx.close().catch(() => undefined);
          if (audioCtxRef.current === ctx) audioCtxRef.current = null;
          throw err;
        }
      };

      startWebAudio().catch(() => {
        if (cancelled) return;
        startHtmlAudioFallback();
      });
    };

    const run = async () => {
      startAudio();
      await sleep(250);
      if (cancelled) return;
      const bridge = await waitForBridge();
      mark('start');
      await sleep(250);

      // A quiet morning at home.
      await beat(1400);
      bridge.offline(true);
      mark('offline on');
      await beat(2600);

      // Report a claim, entirely offline.
      await tap('home-report-claim', 1300);
      await waitFor('claim-category-auto');
      await tap('claim-category-auto', 1100);
      await tap('claim-what-hit-a-deer', 1700);
      await tap('claim-next', 1500);
      await waitFor('claim-safe-yes');
      await beat(900);
      await tap('claim-safe-yes', 1000);
      await tap('claim-others-none', 1400);
      await tap('claim-details-next', 1800);
      await waitFor('claim-add-photo');
      await beat(500);

      // One photo, then save it safely on the phone.
      await tap('claim-add-photo', 900);
      await waitFor('sample-photo-car-deer');
      await beat(650);
      await tap('sample-photo-car-deer', 500);
      await waitFor('claim-submit');
      await beat(2100);
      await tap('claim-submit', 500);
      await waitFor('saved-home');
      await beat(3300);
      await tap('saved-home', 1600);
      await waitFor('home-card');
      await beat(500);

      // Her card works in the dark, with no bars at all.
      await tap('home-card', 1600);
      await waitFor('card-done');
      await waitFor('card-screen');
      await beat(900);
      const card = await waitFor('card-screen');
      const cr = card.getBoundingClientRect();
      const hx = window.innerWidth / 2;
      const hy = Math.max(280, Math.min(window.innerHeight * 0.47, cr.top + 330));
      showTouch({ x: hx, y: hy, down: true, hold: true });
      mark('holding card');
      await beat(2100);
      showTouch({ x: hx, y: hy, down: false, hold: true });
      await beat(450);
      showTouch(null);
      await beat(550);
      await tap('card-done', 1500);
      await waitFor('home-report-claim');
      await beat(900);

      // Signal comes back. The claim leaves by itself, just once.
      bridge.offline(false);
      mark('offline off — waiting for reply');
      await waitFor('open-reply', 14_000);
      await beat(950);
      await tap('open-reply', 100);
      await waitFor('claim-detail-screen');
      mark('claim detail');
      await beat(1900);

      // Daniel's first answer.
      await revealMessage('claim-latest-adjuster-message');
      mark('adjuster reply in view');

      // Let the final frame and the soundtrack breathe until the minute is up.
      const remaining = totalMs - (performance.now() - started);
      if (remaining > 0) await sleep(remaining - 350);
      if (!cancelled) {
        document.documentElement.setAttribute('data-film-done', '1');
        mark('complete');
      }
    };

    run().catch((err) => {
      if (cancelled) return;
      // eslint-disable-next-line no-console
      console.error('[film] stopped:', err?.message || err);
      document.documentElement.setAttribute('data-film-error', String(err?.message || err));
    });

    return () => {
      cancelled = true;
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
      try {
        audioRef.current?.pause();
      } catch {
        // ignore
      }
      audioRef.current = null;
      try {
        stopAudioRetry?.();
      } catch {
        // ignore
      }
      stopAudioRetry = null;
      try {
        if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
          void audioCtxRef.current.close().catch(() => undefined);
        }
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
      document.documentElement.removeAttribute('data-film-running');
    };
  }, []);

  if (Platform.OS !== 'web' || !active || typeof document === 'undefined') return null;

  const overlay = (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2147483647,
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      {touch ? (
        <div
          style={{
            position: 'absolute',
            left: touch.x - 38,
            top: touch.y - 38,
            width: 76,
            height: 76,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: touch.hold ? 1 : touch.down ? 1 : 0.72,
            transform: `scale(${touch.down ? 0.86 : 1})`,
            transition: 'transform 120ms ease, opacity 150ms ease',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 38,
              background: touch.down ? 'rgba(214,83,56,0.22)' : 'rgba(214,83,56,0.12)',
              border: '2px solid rgba(214,83,56,0.62)',
              boxShadow: touch.hold
                ? '0 0 0 12px rgba(214,83,56,0.10), 0 6px 18px rgba(6,19,15,0.18)'
                : '0 4px 14px rgba(6,19,15,0.16)',
              transition: 'background 120ms ease, box-shadow 160ms ease',
            }}
          />
          <div
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              background: touch.down ? 'rgba(198,67,41,0.95)' : 'rgba(214,83,56,0.82)',
              border: '2px solid #FFF9EC',
              boxShadow: '0 2px 7px rgba(6,19,15,0.3)',
              transition: 'background 120ms ease',
            }}
          />
        </div>
      ) : null}
    </div>
  );

  return createPortal(overlay, document.body);
}

export default FilmDirector;
