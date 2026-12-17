import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { offlineEngine } from '@/src/state/offlineEngine';
import { soundEngine } from '@/src/services/sound';

// Film Director — activates ONLY when loaded with ?film=1 on web.
// Drives the real UI through real clicks, scrolling, and typing with a visible
// human fingertip ripple and warm Web Audio foley — ZERO slides, ZERO overlaid captions.

interface TouchVisual {
  x: number;
  y: number;
  visible: boolean;
  pressing: boolean;
  rippleId: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function findElement(selector: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const matches = Array.from(document.querySelectorAll<HTMLElement>(selector));
  // Prefer the last visible match (e.g. top-most modal or active stack screen)
  for (let i = matches.length - 1; i >= 0; i--) {
    const el = matches[i];
    const rect = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    if (
      rect.width > 4 &&
      rect.height > 4 &&
      style.visibility !== 'hidden' &&
      style.display !== 'none' &&
      Number(style.opacity) > 0.05
    ) {
      return el;
    }
  }
  return null;
}

async function waitForElement(selector: string, timeoutMs = 8000): Promise<HTMLElement | null> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const el = findElement(selector);
    if (el) return el;
    await sleep(100);
  }
  return null;
}

function setNativeInputValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor && descriptor.set) {
    descriptor.set.call(el, value);
  } else {
    el.value = value;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

export function FilmDirector() {
  const [touch, setTouch] = useState<TouchVisual>({
    x: 215,
    y: 680,
    visible: false,
    pressing: false,
    rippleId: 0,
  });
  const rippleCounter = useRef(0);
  const activePos = useRef({ x: 215, y: 680 });

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const isFilm = offlineEngine.getSnapshot().filmMode;
    if (!isFilm) return;

    let cancelled = false;

    const moveFingerTo = async (targetX: number, targetY: number, durationMs = 460) => {
      const startX = activePos.current.x;
      const startY = activePos.current.y;
      const startTime = performance.now();

      setTouch((t) => ({ ...t, visible: true }));

      await new Promise<void>((resolve) => {
        const tick = (now: number) => {
          if (cancelled) {
            resolve();
            return;
          }
          const raw = Math.min(1, (now - startTime) / durationMs);
          // Smooth human ease-in-out cubic
          const eased = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
          const x = startX + (targetX - startX) * eased;
          const y = startY + (targetY - startY) * eased;
          activePos.current = { x, y };
          setTouch((prev) => ({ ...prev, x, y, visible: true }));
          if (raw < 1) {
            requestAnimationFrame(tick);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(tick);
      });
    };

    const tapSelector = async (
      selector: string,
      opts: { moveMs?: number; pauseAfterMs?: number; skipSound?: boolean; liftAfter?: boolean } = {}
    ): Promise<boolean> => {
      const el = await waitForElement(selector, 9000);
      if (!el || cancelled) return false;

      // Ensure element is comfortably visible inside its scroll container
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await sleep(320);
      if (cancelled) return false;

      const rect = el.getBoundingClientRect();
      const cx = Math.max(24, Math.min(window.innerWidth - 24, rect.left + rect.width / 2));
      const cy = Math.max(24, Math.min(window.innerHeight - 24, rect.top + rect.height / 2));

      await moveFingerTo(cx, cy, opts.moveMs ?? 480);
      if (cancelled) return false;

      // Press down + visible touch ripple + soft click
      rippleCounter.current += 1;
      const rid = rippleCounter.current;
      setTouch({ x: cx, y: cy, visible: true, pressing: true, rippleId: rid });
      if (!opts.skipSound) {
        soundEngine.playTap();
      }
      await sleep(110);
      if (cancelled) return false;

      el.click();

      await sleep(140);
      if (cancelled) return false;
      setTouch((prev) => ({ ...prev, pressing: false }));

      // Naturally lift fingertip off screen whenever pausing to read
      if (opts.liftAfter || (opts.pauseAfterMs ?? 0) >= 850) {
        await sleep(160);
        if (cancelled) return false;
        setTouch((prev) => ({ ...prev, visible: false, pressing: false }));
      }

      if (opts.pauseAfterMs) {
        await sleep(opts.pauseAfterMs);
      }
      return true;
    };

    const typeIntoSelector = async (selector: string, appendText: string, charDelayMs = 46) => {
      const el = await waitForElement(selector, 6000);
      if (!el || cancelled) return;

      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await sleep(280);
      const rect = el.getBoundingClientRect();
      await moveFingerTo(rect.left + Math.min(rect.width * 0.45, 160), rect.top + rect.height / 2, 380);
      if (cancelled) return;

      rippleCounter.current += 1;
      setTouch((prev) => ({ ...prev, pressing: true, rippleId: rippleCounter.current }));
      soundEngine.playTap();
      el.focus();
      el.click();
      await sleep(110);
      setTouch((prev) => ({ ...prev, pressing: false }));

      const inputEl = el as HTMLInputElement | HTMLTextAreaElement;
      let current = inputEl.value || '';
      for (const ch of appendText) {
        if (cancelled) return;
        current += ch;
        setNativeInputValue(inputEl, current);
        if (ch !== ' ') soundEngine.playKeyTick();
        await sleep(charDelayMs);
      }
    };

    const hideFinger = () => {
      setTouch((prev) => ({ ...prev, visible: false, pressing: false }));
    };

    const scrollContainerDown = async (selector: string, deltaY: number, durationMs = 700) => {
      const el = findElement(selector);
      if (!el) return;
      // Find nearest scrollable ancestor or the element itself
      let scroller: HTMLElement | null = el;
      while (scroller && scroller.scrollHeight <= scroller.clientHeight + 10) {
        scroller = scroller.parentElement;
      }
      if (!scroller) return;
      const startTop = scroller.scrollTop;
      const start = performance.now();
      await new Promise<void>((resolve) => {
        const step = (now: number) => {
          if (cancelled || !scroller) {
            resolve();
            return;
          }
          const t = Math.min(1, (now - start) / durationMs);
          const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          scroller.scrollTop = startTop + deltaY * eased;
          if (t < 1) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      });
    };

    const runFilm = async () => {
      // 0:00 — Unlock Web Audio & begin soft rainy evening ambience
      soundEngine.unlock();
      await sleep(450);
      if (cancelled) return;
      soundEngine.startRainAmbience(0.085);

      // 0:01.2 — Signal drops out on County Rd 12 in the rain
      await sleep(750);
      if (cancelled) return;
      offlineEngine.setForcedOffline(true);

      // Let viewer absorb Home screen + No Signal banner
      await sleep(1650);
      if (cancelled) return;

      // 0:03 — Tap "Something happened"
      await tapSelector('[data-testid="home-report-claim-btn"]', {
        moveMs: 560,
        pauseAfterMs: 650,
      });

      // 0:05 — Step 1: Confirm everyone is safe, then tap "Hit a deer or animal"
      await tapSelector('[data-testid="report-safe-yes"]', {
        moveMs: 460,
        pauseAfterMs: 420,
      });
      await tapSelector('[data-testid="report-type-deer"]', {
        moveMs: 520,
        pauseAfterMs: 950,
      });

      // 0:08 — Step 2: Time & County Rd 12 already pre-filled! Tap "No, need a tow"
      await tapSelector('[data-testid="report-drivable-no"]', {
        moveMs: 500,
        pauseAfterMs: 1100,
      });
      await tapSelector('[data-testid="report-step2-next"]', {
        moveMs: 460,
        pauseAfterMs: 650,
      });

      // 0:12 — Step 3: "No, just me" already selected; snap a photo in the rainy dusk camera stand-in!
      await tapSelector('[data-testid="report-add-photo-btn"]', {
        moveMs: 480,
        pauseAfterMs: 1200,
      });

      // Camera viewfinder open — snap shutter (realistic shutter sound plays inside modal)
      await tapSelector('[data-testid="camera-shutter-btn"]', {
        moveMs: 520,
        pauseAfterMs: 750,
        skipSound: true,
      });

      // Tap quick chip "Headlight broken" and add short note
      await tapSelector('[data-testid="report-note-chip-headlight-broken"]', {
        moveMs: 460,
        pauseAfterMs: 360,
      });
      await typeIntoSelector(
        '[data-testid="report-note-input"]',
        ' Deer ran out near mile 4. Right side dented.',
        44
      );
      await sleep(360);

      // Continue to Review (Step 4)
      await tapSelector('[data-testid="report-step3-next"]', {
        moveMs: 460,
        pauseAfterMs: 950,
      });

      // 0:24 — Scroll smoothly down Review screen so photo, $250 Comp note & Offline card are visible
      await scrollContainerDown('[data-testid="report-submit-btn"]', 260, 750);
      await sleep(900);

      // Save claim offline! (Calm double-marimba tone plays)
      await tapSelector('[data-testid="report-submit-btn"]', {
        moveMs: 500,
        pauseAfterMs: 2100,
        skipSound: true,
      });

      // 0:30 — Officer walks up in the rain: tap "Show Insurance Card" (100% offline!)
      await tapSelector('[data-testid="report-done-card-btn"]', {
        moveMs: 500,
        pauseAfterMs: 3300,
      });

      // Demonstrate night low-glare toggle briefly while officer checks VIN & Policy #
      await tapSelector('[data-testid="card-contrast-toggle"]', {
        moveMs: 480,
        pauseAfterMs: 1450,
      });

      // Close card — returns to Home screen where offline queued claim is clearly displayed
      await tapSelector('[data-testid="card-close-btn"]', {
        moveMs: 480,
        pauseAfterMs: 1450,
      });

      // 0:39 — Hide finger so viewer sees the claim send BY ITSELF when signal returns!
      hideFinger();
      await sleep(450);
      if (cancelled) return;

      // Signal comes back! Rain softens; banner animates "Sending…" -> "Sent & received" + warm chime!
      soundEngine.fadeRainAmbience(0.032, 2.2);
      offlineEngine.setForcedOffline(false);

      // Wait for auto-sync + confirmation banner to shine (~3.3s)
      await sleep(3300);
      if (cancelled) return;

      // 0:44 — Open the newly received deer claim to see Dan Kowalski's first answer!
      await tapSelector('[data-testid^="home-recent-claim-"]', {
        moveMs: 540,
        pauseAfterMs: 700,
        liftAfter: true,
      });

      // Smoothly scroll down to Dan Kowalski's message thread as his first answer arrives!
      await scrollContainerDown('[data-testid="claim-detail-scroll"]', 620, 900);

      // Wait for Dan Kowalski's live adjuster message to arrive from the server API (plays harbor bell!)
      await waitForElement('[data-testid="thread-msg-adjuster"]', 6500);
      await sleep(350);
      await scrollContainerDown('[data-testid="claim-detail-scroll"]', 420, 650);

      // Pause 3.1s so the viewer reads Dan's warm, reassuring first answer!
      hideFinger();
      await sleep(3100);
      if (cancelled) return;

      // Margaret taps a 1-tap quick reply for the rental SUV & sends!
      await tapSelector('[data-testid^="thread-quick-yes-please"]', {
        moveMs: 520,
        pauseAfterMs: 420,
      });
      await tapSelector('[data-testid="thread-send-btn"]', {
        moveMs: 420,
        pauseAfterMs: 400,
      });

      hideFinger();
      // Gently fade rain to peaceful quiet as Dan's rental confirmation arrives before second 60
      await sleep(1600);
      await scrollContainerDown('[data-testid="claim-detail-scroll"]', 280, 650);
      soundEngine.fadeRainAmbience(0.008, 3.0);
    };

    runFilm().catch(() => {});

    return () => {
      cancelled = true;
      soundEngine.stopRainAmbience();
    };
  }, []);

  if (Platform.OS !== 'web' || !offlineEngine.getSnapshot().filmMode) {
    return null;
  }

  return (
    <View style={styles.layer} pointerEvents="none">
      {touch.visible ? (
        <>
          {/* Expanding tap ripple */}
          {touch.rippleId > 0 ? (
            <View
              key={touch.rippleId}
              style={[
                styles.ripple,
                {
                  left: touch.x - 28,
                  top: touch.y - 28,
                  opacity: touch.pressing ? 0.65 : 0,
                  transform: [{ scale: touch.pressing ? 1.35 : 0.7 }],
                },
              ]}
            />
          ) : null}

          {/* Translucent human fingertip touch indicator */}
          <View
            style={[
              styles.finger,
              {
                left: touch.x - 19,
                top: touch.y - 19,
                transform: [{ scale: touch.pressing ? 0.84 : 1 }],
                backgroundColor: touch.pressing
                  ? 'rgba(184, 71, 21, 0.42)'
                  : 'rgba(250, 246, 238, 0.56)',
              },
            ]}
          >
            <View style={styles.fingerCore} />
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
  },
  finger: {
    position: 'absolute',
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2.5,
    borderColor: 'rgba(22, 48, 43, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  fingerCore: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(22, 48, 43, 0.55)',
  },
  ripple: {
    position: 'absolute',
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 3,
    borderColor: 'rgba(184, 71, 21, 0.72)',
    backgroundColor: 'rgba(184, 71, 21, 0.14)',
  },
});
