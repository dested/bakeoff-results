import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { createPortal } from 'react-dom';
import { SketchStroke } from '../data/types';
import { playSound, preloadAllSounds, unlockAudio } from '../services/sound';
import { isFilmMode } from '../services/storage';
import { Colors } from '../theme/tokens';
import { getActiveSketchBridge } from './SketchCanvas';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function findVisibleByTestId(testId: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`));
  for (let i = nodes.length - 1; i >= 0; i--) {
    const el = nodes[i];
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0) {
      return el;
    }
  }
  return null;
}

async function waitForTestId(testId: string, timeoutMs = 10000): Promise<HTMLElement | null> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const el = findVisibleByTestId(testId);
    if (el) return el;
    await sleep(80);
  }
  return null;
}

function findScrollableContainer(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const all = Array.from(document.querySelectorAll<HTMLElement>('div'));
  let best: HTMLElement | null = null;
  for (const node of all) {
    const style = window.getComputedStyle(node);
    if (
      (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
      node.scrollHeight > node.clientHeight + 40
    ) {
      const r = node.getBoundingClientRect();
      if (r.width > 240 && r.height > 240) {
        best = node;
      }
    }
  }
  return best;
}

export const FilmOverlay: React.FC = () => {
  const active = isFilmMode();
  const [visible, setVisible] = useState(false);

  const cursorX = useRef(new Animated.Value(215)).current;
  const cursorY = useRef(new Animated.Value(460)).current;
  const cursorScale = useRef(new Animated.Value(1)).current;
  const rippleScale = useRef(new Animated.Value(0.4)).current;
  const rippleOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active || Platform.OS !== 'web') return;

    let cancelled = false;
    unlockAudio();
    preloadAllSounds();

    const moveTo = async (clientX: number, clientY: number, duration = 420) => {
      if (cancelled) return;
      await new Promise<void>((resolve) => {
        Animated.parallel([
          Animated.timing(cursorX, {
            toValue: clientX,
            duration,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(cursorY, {
            toValue: clientY,
            duration,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: true,
          }),
        ]).start(() => resolve());
      });
    };

    const pulseTap = async () => {
      if (cancelled) return;
      rippleScale.setValue(0.35);
      rippleOpacity.setValue(0.9);
      await new Promise<void>((resolve) => {
        Animated.parallel([
          Animated.sequence([
            Animated.timing(cursorScale, { toValue: 0.76, duration: 85, useNativeDriver: true }),
            Animated.spring(cursorScale, { toValue: 1, friction: 5, useNativeDriver: true }),
          ]),
          Animated.timing(rippleScale, {
            toValue: 2.4,
            duration: 360,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(rippleOpacity, {
            toValue: 0,
            duration: 360,
            useNativeDriver: true,
          }),
        ]).start(() => resolve());
      });
    };

    const tapElement = async (testId: string, moveMs = 440, scrollIntoView = true) => {
      if (cancelled) return false;
      const el = await waitForTestId(testId, 10000);
      if (!el || cancelled) return false;

      if (scrollIntoView) {
        try {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          await sleep(250);
        } catch {
          // ignore
        }
      }

      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      await moveTo(cx, cy, moveMs);
      if (cancelled) return false;
      unlockAudio();
      el.click();
      await pulseTap();
      return true;
    };

    const smoothScroll = async (targetScrollTop: number, durationMs = 700) => {
      if (cancelled) return;
      const scroller = findScrollableContainer();
      if (!scroller) return;
      const start = scroller.scrollTop;
      const maxTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      const dest = Math.min(maxTop, targetScrollTop);
      const steps = Math.max(12, Math.round(durationMs / 24));
      for (let i = 1; i <= steps; i++) {
        if (cancelled) return;
        const p = i / steps;
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        scroller.scrollTop = start + (dest - start) * eased;
        await sleep(durationMs / steps);
      }
    };

    const drawAnimatedStroke = async (
      pts: { x: number; y: number }[],
      color: string,
      width: number,
      stepDelay = 68
    ) => {
      const bridge = getActiveSketchBridge();
      if (!bridge || cancelled) return;
      const rect = bridge.getRect();
      if (!rect) return;

      const toClient = (p: { x: number; y: number }) => ({
        cx: rect.x + (p.x / 320) * rect.width,
        cy: rect.y + (p.y / 205) * rect.height,
      });

      const first = toClient(pts[0]);
      await moveTo(first.cx, first.cy, 200);
      if (cancelled) return;

      Animated.timing(cursorScale, { toValue: 0.82, duration: 80, useNativeDriver: true }).start();

      for (let i = 1; i < pts.length; i++) {
        if (cancelled) return;
        const seg: SketchStroke = {
          color,
          width,
          points: [pts[i - 1], pts[i]],
        };
        bridge.addStroke(seg);
        const dest = toClient(pts[i]);
        await moveTo(dest.cx, dest.cy, stepDelay);
      }

      Animated.spring(cursorScale, { toValue: 1, friction: 5, useNativeDriver: true }).start();
    };

    const runChoreography = async () => {
      // Initial beat on Courthouse Docket (~2.0s)
      await sleep(750);
      if (cancelled) return;
      setVisible(true);
      await sleep(1100);

      // 0:01.9: Tap FILE A PETTY CASE!
      await tapElement('hero-file-case-btn', 420, false);

      // 0:02.9: Stamp Marco as Accused
      await sleep(360);
      await tapElement('suspect-marco', 340, false);

      // 0:04.1: Tap "⚡ MORE DRAMATIC" to escalate legalese
      await sleep(380);
      await tapElement('more-dramatic-btn', 360, false);

      // 0:05.3: Switch Exhibit A to Sketch pad
      await sleep(420);
      await tapElement('exhibit-tab-sketch', 340, false);
      await sleep(260);

      // 0:06.3 – 0:10.6: Draw live forensic fry-heist diagram!
      await drawAnimatedStroke(
        [
          { x: 64, y: 112 },
          { x: 82, y: 172 },
          { x: 158, y: 172 },
          { x: 174, y: 112 },
          { x: 64, y: 112 },
        ],
        Colors.ink,
        3.5,
        58
      );
      await drawAnimatedStroke(
        [
          { x: 96, y: 114 },
          { x: 92, y: 82 },
        ],
        '#E0A11B',
        5.5,
        55
      );
      await drawAnimatedStroke(
        [
          { x: 118, y: 112 },
          { x: 120, y: 78 },
        ],
        '#E0A11B',
        5.5,
        55
      );
      // Giant stolen golden curly fry escaping!
      await drawAnimatedStroke(
        [
          { x: 156, y: 92 },
          { x: 184, y: 64 },
          { x: 212, y: 82 },
          { x: 242, y: 54 },
          { x: 266, y: 68 },
        ],
        '#E0A11B',
        6,
        66
      );
      // Crimson accusation arrow
      await drawAnimatedStroke(
        [
          { x: 222, y: 138 },
          { x: 224, y: 96 },
        ],
        Colors.crimson,
        4,
        58
      );

      // Drop forensic Red Circle & #1 Marker stamp
      const bridge = getActiveSketchBridge();
      if (bridge && !cancelled) {
        const rect = bridge.getRect();
        if (rect) {
          await moveTo(rect.x + (236 / 320) * rect.width, rect.y + (68 / 205) * rect.height, 200);
          playSound('stamp', 0.6);
          bridge.addStamp({ id: 'film-st-1', kind: 'circle', x: 236, y: 68 });
          await pulseTap();

          await moveTo(rect.x + (268 / 320) * rect.width, rect.y + (148 / 205) * rect.height, 190);
          playSound('stamp', 0.6);
          bridge.addStamp({ id: 'film-st-2', kind: 'marker1', x: 268, y: 148 });
          await pulseTap();
        }
      }

      // 0:11.0: SLAM & FILE AGAINST MARCO!
      await sleep(180);
      await tapElement('submit-summons-btn', 380, true);

      // 0:12.4: Live Trial opens! Bang the interactive Gavel once ("ORDER!")
      await waitForTestId('bang-gavel-btn', 6000);
      await sleep(750);
      await tapElement('bang-gavel-btn', 340, false);
      await sleep(500);

      // 0:14.2 – 0:20.5: Smoothly scroll to watch Marco's plea & 7-Friend Jury Box vote live!
      await smoothScroll(380, 750);
      await sleep(1600);
      await smoothScroll(700, 950);

      // 0:21.5 – 0:31.5: Automatic 10-second Verdict Showstopper (5s drumroll + gavel slam + GUILTY! + Sentence Scroll)!
      const shareBtn = await waitForTestId('verdict-share-btn', 16000);
      if (cancelled) return;
      if (shareBtn) {
        // Savor the GUILTY! reveal & sentence scroll
        await sleep(2900);
        // Open Verdict Share Card Studio!
        await tapElement('verdict-share-btn', 380, false);
        await sleep(1050);

        // Switch to The Petty Gazette tabloid front page
        await tapElement('share-theme-gazette', 360, false);
        await sleep(1200);

        // Switch to Court TV dark broadcast theme
        await tapElement('share-theme-broadcast', 360, false);
        await sleep(1050);

        // Close Share Studio back to Courtroom
        await tapElement('share-close-btn', 320, false);
      }

      // 0:38.5: Enforce Marco's sentence until it gets SERVED!
      await sleep(300);
      await smoothScroll(1350, 580);
      await sleep(220);

      // Nudge Marco via Bailiff -> Marco delivers Fresh Curly Fry Tribute Polaroid!
      await tapElement('nudge-bailiff-btn', 380, true);

      const acceptBtn = await waitForTestId('accept-served-btn', 7000);
      if (cancelled) return;
      if (acceptBtn) {
        await smoothScroll(1750, 520);
        await sleep(1550);
        // Slam the green SENTENCE SERVED ✓ stamp!
        await tapElement('accept-served-btn', 380, true);
        await sleep(1600);
      }

      // 0:47.5: Back to Docket -> Open Rap Sheets & Grudge Ledger!
      await tapElement('case-back-btn', 360, false);
      await sleep(360);
      await tapElement('tab-records', 360, false);
      await sleep(1400);

      // 0:50.5 – 0:59.0: Scroll smoothly down Marco's updated Dossier -> Grudge Ledger -> Group Hall of Petty Fame!
      await smoothScroll(460, 1700);
      await sleep(1100);
      await smoothScroll(1120, 1800);

      await sleep(1200);
      if (!cancelled) setVisible(false);
    };

    void runChoreography();

    return () => {
      cancelled = true;
    };
  }, [active, cursorX, cursorY, cursorScale, rippleScale, rippleOpacity]);

  if (!active || !visible || Platform.OS !== 'web' || typeof document === 'undefined') {
    return null;
  }

  const overlayNode = (
    <View
      testID="film-overlay-root"
      pointerEvents="none"
      style={styles.overlay}
    >
      <Animated.View
        style={[
          styles.ripple,
          {
            opacity: rippleOpacity,
            transform: [
              { translateX: cursorX },
              { translateY: cursorY },
              { translateX: -22 },
              { translateY: -22 },
              { scale: rippleScale },
            ],
          },
        ]}
      />

      <Animated.View
        style={[
          styles.finger,
          {
            transform: [
              { translateX: cursorX },
              { translateY: cursorY },
              { translateX: -18 },
              { translateY: -18 },
              { scale: cursorScale },
            ],
          },
        ]}
      >
        <View style={styles.fingerCore} />
      </Animated.View>
    </View>
  );

  return createPortal(overlayNode, document.body);
};

const styles = StyleSheet.create({
  overlay: {
    // @ts-ignore web fixed portal overlay above all RN Web modals
    position: 'fixed',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999999,
  },
  ripple: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: Colors.crimson,
    backgroundColor: 'rgba(200, 50, 43, 0.16)',
  },
  finger: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(252, 249, 242, 0.78)',
    borderWidth: 2.5,
    borderColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
  },
  fingerCore: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.crimson,
  },
});
