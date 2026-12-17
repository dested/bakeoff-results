// ?film=1 — a 60-second, hands-off run of the real app: an evening with no
// signal, a deer, the card shown to an officer, the claim going out when the
// signal comes back, and the adjuster's first answer. A visible fingertip
// shows every tap. Nothing here is faked: it drives the same screens a person
// would, and the claim goes to the real API.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { setSimulatedOffline } from '../lib/net';
import { audio, out } from '../lib/sound';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function q(id: string): HTMLElement | null {
  const all = Array.from(document.querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[];
  // the visible one (screens underneath in the stack can still be in the DOM)
  for (let i = all.length - 1; i >= 0; i--) {
    const r = all[i].getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return all[i];
  }
  return null;
}

async function until(ok: () => boolean, timeout: number) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout && !ok()) await sleep(100);
}

async function waitFor(id: string, timeout = 9000): Promise<HTMLElement | null> {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const e = q(id);
    if (e) return e;
    await sleep(80);
  }
  return null;
}

function scrollParent(e: HTMLElement | null): HTMLElement | null {
  let p = e?.parentElement ?? null;
  while (p) {
    const st = getComputedStyle(p);
    if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && p.scrollHeight > p.clientHeight + 2) return p;
    p = p.parentElement;
  }
  return null;
}

/** A soft night-rain bed under the film, made on the spot (no audio files). */
function rainBed() {
  const a = audio();
  const o = out();
  if (!a || !o) return { fade: (_v: number, _s: number) => {} };
  const len = a.sampleRate * 3;
  const buf = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let b = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b = 0.97 * b + 0.03 * w;
      d[i] = w * 0.35 + b * 2.2 + (Math.random() < 0.0009 ? (Math.random() - 0.5) * 2.5 : 0);
    }
  }
  const src = a.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2400;
  const hp = a.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 180;
  const g = a.createGain();
  g.gain.value = 0.0001;
  src.connect(lp);
  lp.connect(hp);
  hp.connect(g);
  g.connect(o);
  src.start();
  return {
    fade(v: number, s: number) {
      const t = a.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), t + s);
    },
  };
}

export function FilmLayer() {
  const x = useRef(new Animated.Value(330)).current;
  const y = useRef(new Animated.Value(900)).current;
  const press = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const show = useRef(new Animated.Value(0)).current;
  const started = useRef(false);
  const [, force] = useState(0);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const moveTo = (px: number, py: number, ms = 520) =>
      new Promise<void>((res) =>
        Animated.parallel([
          Animated.timing(x, { toValue: px, duration: ms, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
          Animated.timing(y, { toValue: py, duration: ms, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
        ]).start(() => res()),
      );

    const ensureVisible = async (e: HTMLElement) => {
      const r = e.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.top >= 70 && r.bottom <= vh - 90) return;
      const sp = scrollParent(e);
      if (!sp) return;
      // (React Native Web replaces scrollTo on its scroll views, so move scrollTop ourselves)
      const max = sp.scrollHeight - sp.clientHeight;
      const from = sp.scrollTop;
      const to = Math.max(0, Math.min(max, from + r.top + r.height / 2 - vh * 0.5));
      const t0 = performance.now();
      while (performance.now() - t0 < 550) {
        const k = (performance.now() - t0) / 550;
        sp.scrollTop = from + (to - from) * (1 - Math.pow(1 - k, 3));
        await sleep(16);
      }
      sp.scrollTop = to;
      await sleep(120);
    };

    const tap = async (id: string, opts: { dx?: number; dy?: number; hold?: number; move?: number } = {}) => {
      const e = await waitFor(id);
      if (!e) {
        console.warn('[film] missing', id);
        return false;
      }
      await ensureVisible(e);
      const r = e.getBoundingClientRect();
      const px = r.left + Math.min(r.width / 2, 150) + (opts.dx ?? 0);
      const py = r.top + r.height / 2 + (opts.dy ?? 0);
      await moveTo(px, py, opts.move ?? 520);
      await new Promise<void>((res) => Animated.timing(press, { toValue: 1, duration: 90, useNativeDriver: false }).start(() => res()));
      ring.setValue(0);
      Animated.timing(ring, { toValue: 1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
      const target = (q(id) ?? e) as HTMLElement;
      target.click();
      await sleep(opts.hold ?? 110);
      Animated.timing(press, { toValue: 0, duration: 160, useNativeDriver: false }).start();
      return true;
    };

    const typeInto = async (id: string, text: string, perChar = 55) => {
      const e = (await waitFor(id)) as HTMLInputElement | HTMLTextAreaElement | null;
      if (!e) return;
      await tap(id);
      e.focus();
      const proto = e instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')!.set!;
      for (let i = 1; i <= text.length; i++) {
        setter.call(e, text.slice(0, i));
        e.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(perChar);
      }
      e.blur();
    };

    const scrollBy = async (dy: number, ms = 1400, insideId = 'thread') => {
      const inner = q(insideId);
      const el = scrollParent(inner);
      if (!el) return;
      // a finger drag up the screen
      await moveTo(300, 720, 380);
      Animated.timing(press, { toValue: 0.6, duration: 90, useNativeDriver: false }).start();
      const from = el.scrollTop;
      const max = el.scrollHeight - el.clientHeight;
      const to = Math.min(max, from + dy);
      const t0 = performance.now();
      Animated.timing(y, { toValue: 720 - Math.min(360, Math.abs(to - from) * 0.5), duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start();
      while (performance.now() - t0 < ms) {
        const k = (performance.now() - t0) / ms;
        const e2 = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        el.scrollTop = from + (to - from) * e2;
        await sleep(16);
      }
      el.scrollTop = to;
      Animated.timing(press, { toValue: 0, duration: 140, useNativeDriver: false }).start();
    };

    (async () => {
      const t0 = Date.now();
      const at = async (sec: number) => {
        const wait = t0 + sec * 1000 - Date.now();
        if (wait > 0) await sleep(wait);
      };
      // An evening with no signal on the lake road.
      setSimulatedOffline(true);
      await sleep(400);
      const rain = rainBed();
      rain.fade(0.13, 2.5);
      Animated.timing(show, { toValue: 1, duration: 500, useNativeDriver: false }).start();
      force((n) => n + 1);
      // keep asking for sound, in case the browser lets it start a little later
      const nudge = setInterval(() => {
        const a = audio();
        if (a && a.state === 'running') clearInterval(nudge);
      }, 1000);

      await at(2.3);
      await tap('report-start');
      await at(4.0);
      await tap('safe-yes');
      await at(5.5);
      await tap('thing-car');
      await at(6.9);
      await tap('kind-car-animal');
      await at(9.2);
      await tap('photo-take');
      await at(10.7);
      await tap('camera-shutter', { dy: 0 });
      await at(12.0);
      await tap('camera-shutter');
      await at(13.2);
      await tap('camera-done');
      await at(14.7);
      await tap('photos-next');
      await at(16.1);
      await tap('drivable-yes');
      await at(17.5);
      await tap('others-no');
      await at(19.5);
      await tap('where-ok');
      await at(21.0);
      await typeInto('note-input', 'Deer came out of the ditch by the boat launch.', 38);
      await at(24.0);
      await tap('send-claim');
      // Saved on the phone, no signal. Show the officer the card.
      await at(26.9);
      await tap('done-card');
      await at(31.9);
      await tap('card-close');
      await at(33.3);
      await tap('done-home');
      // Back in signal: the claim goes out by itself.
      await at(35.7);
      rain.fade(0.06, 4);
      setSimulatedOffline(false);
      await until(() => !!q('delivery-sent'), 9000);
      await sleep(1600);
      await tap('recent-claim');
      await sleep(1300);
      await scrollBy(430, 1300);
      await sleep(900);
      await scrollBy(99999, 1500);
      // Teresa's first answer arrives in the thread.
      await until(() => !!q('msg-adjuster'), 12000);
      await sleep(400);
      await scrollBy(99999, 1000);
      const elapsed = () => (Date.now() - t0) / 1000;
      await sleep(2200);
      if (elapsed() < 50) {
        await typeInto('composer-input', 'Thank you, Teresa.', 45);
        await sleep(250);
        await tap('composer-send');
        await sleep(800);
        await scrollBy(99999, 800);
        const n0 = document.querySelectorAll('[data-testid="msg-adjuster"]').length;
        await until(() => document.querySelectorAll('[data-testid="msg-adjuster"]').length > n0 || elapsed() > 55.5, 8000);
        await sleep(300);
        await scrollBy(99999, 900);
        await sleep(Math.max(600, Math.min(2400, (56.8 - elapsed()) * 1000)));
      }
      // Back home: everything calm. The claim is in, Teresa has it.
      if (elapsed() < 58.2) {
        await tap('nav-back');
        await sleep(800);
      }
      await moveTo(330, 820, 700);
      Animated.timing(show, { toValue: 0, duration: 600, useNativeDriver: false }).start();
      rain.fade(0.0001, 3);
    })();
  }, []);

  const size = 54;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 9999 }}>
      <Animated.View
        style={{
          position: 'absolute',
          left: Animated.subtract(x, size / 2) as any,
          top: Animated.subtract(y, size / 2) as any,
          width: size,
          height: size,
          opacity: show,
        }}>
        <Animated.View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 3,
            borderColor: 'rgba(255,255,255,0.95)',
            opacity: ring.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 0.9, 0] }),
            transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2.1] }) }],
          }}
        />
        <Animated.View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: 'rgba(255,255,255,0.42)',
            borderWidth: 2.5,
            borderColor: 'rgba(22,33,28,0.55)',
            shadowColor: '#000',
            shadowOpacity: 0.35,
            shadowRadius: 10,
            transform: [{ scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.78] }) }],
          }}
        />
      </Animated.View>
    </View>
  );
}
