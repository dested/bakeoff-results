import React, { useEffect, useRef, useState } from "react";
import { View, StyleSheet, Animated } from "react-native";
import { useStore } from "@/store";
import { setFilmRig } from "@/filmrig";
import * as Sfx from "@/sfx";
import { C } from "@/theme";

// ?film=1 — a 60-second self-playing demo: real app, real taps (shown as a
// moving dot + ripple), real sound. Used for the recorded film.
export const isFilm = () =>
  typeof window !== "undefined" && new URLSearchParams(window.location.search).get("film") === "1";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Film() {
  const [mounted, setMounted] = useState(false);
  const film = mounted && isFilm();
  const [dot, setDot] = useState<{ x: number; y: number } | null>(null);
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);
  const rippleId = useRef(0);
  const dotAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!film) return;
    setFilmRig(true);
    Sfx.unlock();
    const unlock = () => Sfx.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });

    const visible = (el: Element) => {
      const h = el as HTMLElement;
      const r = h.getBoundingClientRect();
      return h.offsetParent !== null && r.width > 0 && r.height > 0;
    };

    const waitFor = async (sel: string, timeout = 20000): Promise<Element | null> => {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        const els = Array.from(document.querySelectorAll(`[data-testid="${sel}"]`));
        for (const el of els) if (visible(el)) return el;
        await sleep(120);
      }
      console.warn("[film] missing element:", sel);
      return null;
    };

    const tap = async (sel: string, timeout?: number) => {
      const el = await waitFor(sel, timeout);
      if (!el) return false;
      el.scrollIntoView({ block: "center" });
      await sleep(200);
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      setDot({ x, y });
      Animated.timing(dotAnim, { toValue: 1, duration: 100, useNativeDriver: true }).start();
      await sleep(340);
      const id = ++rippleId.current;
      setRipples((rs) => [...rs, { id, x, y }]);
      Sfx.play("tick");
      setTimeout(() => setRipples((rs) => rs.filter((r2) => r2.id !== id)), 650);
      await sleep(300);
      console.log("[film] tap", sel, "at", location.pathname);
      (el as HTMLElement).click();
      setDot(null);
      dotAnim.setValue(0);
      await sleep(120);
      return true;
    };

    (async () => {
      await sleep(1200);
      // 1. file a case: you vs Theo — grand theft fries
      await tap("file-case");
      await sleep(600);
      await tap("accused-theo");
      await sleep(350);
      await tap("step-next");
      await sleep(500);
      await tap("charge-fries");
      await sleep(350);
      await tap("suggest-details");
      await sleep(1500);
      await tap("step-next");
      await sleep(500);
      await tap("ev-text");
      await sleep(350);
      await tap("suggest-sentence");
      await sleep(1900);
      await tap("step-next");
      await sleep(600);
      await tap("file-submit");
      await sleep(900);
      // 2. the trial — jury votes, countdown, verdict (waits through it all)
      await tap("begin-trial");
      await tap("trial-continue", 30000);
      await tap("deliver-verdict", 40000);
      await sleep(700);
      // 3. sentence served + follow-up confirmed
      await tap("serve", 10000);
      await tap("confirm-followup", 10000);
      await sleep(500);
      // 4. share the verdict picture
      await tap("share", 10000);
      await tap("save-image", 10000);
      await sleep(1200);
      await tap("share-back", 10000);
      await sleep(600);
      // 5. the record, then back to the case
      await tap("to-record", 10000);
      await sleep(600);
      await tap("friend-theo", 10000);
      await sleep(900);
      await tap("friend-back", 10000);
      await sleep(500);
      await tap("nav-home", 10000);
      await sleep(500);
      await tap("served-case", 10000);
      await sleep(4000);
    })();

    return () => window.removeEventListener("pointerdown", unlock);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [film]);

  if (!film) return null;

  return (
    <View pointerEvents="none" style={styles.overlay}>
      {dot && (
        <Animated.View
          style={[
            styles.dot,
            { left: dot.x - 13, top: dot.y - 13, opacity: dotAnim, transform: [{ scale: dotAnim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] },
          ]}
        />
      )}
      {ripples.map((r) => (
        <Ripple key={r.id} x={r.x} y={r.y} />
      ))}
    </View>
  );
}

function Ripple({ x, y }: { x: number; y: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 620, useNativeDriver: true }).start();
  }, [a]);
  return (
    <Animated.View
      style={[
        styles.ripple,
        {
          left: x - 18,
          top: y - 18,
          opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
          transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.4, 2.6] }) }],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  overlay: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, zIndex: 9999, elevation: 9999 },
  dot: {
    position: "absolute",
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(255,197,61,0.35)",
    borderWidth: 3,
    borderColor: C.gold,
  },
  ripple: {
    position: "absolute",
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: C.gold,
    backgroundColor: "rgba(255,197,61,0.18)",
  },
});
