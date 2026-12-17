import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, View } from 'react-native';
import { router } from 'expo-router';
import { useStore } from './store';
import { speak, stopSpeaking, warmVoices } from './voice';
import {
  startAmbience,
  stopAmbience,
  sfxTap,
  sfxSaved,
  sfxSent,
  sfxMessage,
  sfxSignalBack,
  unlockAudio,
} from './sound';

const FINGER = 46;

function findEl(id: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  return document.getElementById(id);
}

function realClick(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const base = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window } as PointerEventInit;
  el.dispatchEvent(new PointerEvent('pointerover', base));
  el.dispatchEvent(new PointerEvent('pointerdown', base));
  el.dispatchEvent(new MouseEvent('mousedown', base));
  el.dispatchEvent(new PointerEvent('pointerup', base));
  el.dispatchEvent(new MouseEvent('mouseup', base));
  el.dispatchEvent(new MouseEvent('click', base));
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function FilmGate() {
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('film') === '1') setActive(true);
    } catch {}
  }, []);
  if (!active) return null;
  return <FilmDirector />;
}

export function FilmDirector() {
  const store = useStore();
  const storeRef = useRef(store);
  storeRef.current = store;

  const pos = useRef(new Animated.ValueXY({ x: 190, y: 780 })).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const alive = useRef(true);
  const [started, setStarted] = useState(false);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const sched = (sec: number, fn: () => void) => {
    const t = setTimeout(() => {
      if (alive.current) fn();
    }, sec * 1000);
    timers.current.push(t);
  };

  const tap = async (id: string, delayAfter = 0) => {
    // wait for the element to exist (navigation may be in flight)
    let el: HTMLElement | null = null;
    for (let i = 0; i < 30; i++) {
      el = findEl(id);
      if (el) break;
      await wait(150);
      if (!alive.current) return;
    }
    if (!el || !alive.current) return;
    try {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch {}
    await wait(480);
    if (!alive.current) return;
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2 - FINGER / 2;
    const y = rect.top + rect.height / 2 - FINGER / 2;
    Animated.spring(pos, {
      toValue: { x, y },
      useNativeDriver: false,
      friction: 9,
      tension: 60,
    }).start();
    await wait(360);
    if (!alive.current) return;
    Animated.sequence([
      Animated.timing(pulse, { toValue: 0.82, duration: 90, useNativeDriver: false }),
      Animated.timing(pulse, { toValue: 1, duration: 140, useNativeDriver: false }),
    ]).start();
    sfxTap();
    realClick(el);
    if (delayAfter) await wait(delayAfter);
  };

  const say = (text: string) => speak(text);

  const runScript = async () => {
    const s = storeRef.current;
    // always start from a clean, connected slate
    s.setForcedOffline(false);
    // reset to a clean slate so the story always starts fresh
    try {
      await s.resetDemo();
    } catch {}
    if (!alive.current) return;
    setStarted(true);

    sched(0.4, () => {
      unlockAudio();
      warmVoices();
      startAmbience();
    });
    sched(0.8, () =>
      say('Ruth just hit a deer on Cedar Lake Road. It is raining, and there is no signal out here.')
    );
    sched(2.2, () => {
      storeRef.current.setForcedOffline(true);
    });
    sched(5.4, () => tap('film-report'));
    sched(6.9, () => tap('film-cat-animal'));
    sched(8.5, () => tap('film-next'));
    sched(9.9, () => tap('film-where-road'));
    sched(11.9, () => say('Is everyone safe? That is the first question.'));
    sched(13.0, () => tap('film-safe-yes'));
    sched(14.1, () => tap('film-people-justme'));
    sched(15.2, () => tap('film-next'));
    sched(16.4, () => tap('film-skip-photos'));
    sched(17.6, () => tap('film-next'));
    sched(19.0, () => say('She files it. Even with no signal.'));
    sched(20.4, () => tap('film-file'));
    sched(21.2, () => sfxSaved());
    sched(21.8, () =>
      say('Saved on her phone. It will send itself the moment there is signal.')
    );
    sched(27.0, () => tap('film-show-card'));
    sched(28.2, () => say('An officer can read it in the dark. No signal needed.'));
    sched(30.0, () => tap('film-show-dark'));
    sched(35.0, () => tap('film-night-done'));
    sched(36.0, () => tap('film-tab-claims'));
    sched(37.6, () => say('Then the signal comes back.'));
    sched(38.4, () => {
      storeRef.current.setForcedOffline(false);
      sfxSignalBack();
    });
    sched(40.6, () => sfxSent());
    sched(42.0, () => tap('film-claim-open'));
    sched(45.4, () => {
      sfxMessage();
      say(
        "Ruth, this is Dana at Harbor and Pine. Nobody hurt is what matters. I have your claim. I will call you within the hour."
      );
    });
    sched(53.5, () => tap('film-tab-home'));
    sched(55.0, () => say('Harbor and Pine. We have got you.'));
    sched(58.5, () => {
      // loop for longer recordings
      stopSpeaking();
      runScript();
    });
  };

  useEffect(() => {
    alive.current = true;
    const t = setTimeout(() => {
      runScript();
    }, 900);
    timers.current.push(t);
    const onGesture = () => {
      unlockAudio().then(() => {
        /* ambience already started if unlocked */
      });
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('pointerdown', onGesture, { once: true });
      window.addEventListener('keydown', onGesture, { once: true });
    }
    return () => {
      alive.current = false;
      clearTimeout(t);
      clearTimers();
      stopSpeaking();
      stopAmbience();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('pointerdown', onGesture);
        window.removeEventListener('keydown', onGesture);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999 }}
    >
      <Animated.View
        style={{
          position: 'absolute',
          transform: [{ translateX: pos.x }, { translateY: pos.y }, { scale: pulse }],
          width: FINGER,
          height: FINGER,
        }}
      >
        <View
          style={{
            flex: 1,
            borderRadius: FINGER / 2,
            backgroundColor: 'rgba(232,163,61,0.35)',
            borderWidth: 3,
            borderColor: '#B97A1C',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              width: 12,
              height: 12,
              borderRadius: 6,
              backgroundColor: '#B97A1C',
            }}
          />
        </View>
      </Animated.View>
    </View>
  );
}