import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'expo-router';

import { playSound } from './sound';

type Handlers = Record<string, (...args: any[]) => void>;

type FilmBusValue = {
  active: boolean;
  register: (id: string, handlers: Handlers) => void;
  unregister: (id: string) => void;
  has: (id: string) => boolean;
  call: (id: string, action: string, ...args: any[]) => void;
  report: (id: string, status: string) => void;
  statusOf: (id: string) => string | null;
};

const FilmBusContext = createContext<FilmBusValue | null>(null);
const FilmFlashContext = createContext<string | null>(null);

export function FilmBusProvider({
  active,
  children,
}: {
  active: boolean;
  children: React.ReactNode;
}) {
  const registry = useRef<Record<string, Handlers>>({});
  const statuses = useRef<Record<string, string>>({});
  const [flashKey, setFlashKey] = useState<string | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const register = useCallback((id: string, handlers: Handlers) => {
    registry.current[id] = handlers;
  }, []);

  const unregister = useCallback((id: string) => {
    delete registry.current[id];
  }, []);

  const has = useCallback((id: string) => !!registry.current[id], []);

  const call = useCallback((id: string, action: string, ...args: any[]) => {
    const fn = registry.current[id]?.[action];
    if (!fn) return;
    setFlashKey(`${id}:${action}`);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlashKey(null), 420);
    fn(...args);
  }, []);

  const report = useCallback((id: string, status: string) => {
    statuses.current[id] = status;
  }, []);

  const statusOf = useCallback((id: string) => statuses.current[id] ?? null, []);

  const value = useMemo(
    () => ({ active, register, unregister, has, call, report, statusOf }),
    [active, register, unregister, has, call, report, statusOf]
  );

  return (
    <FilmBusContext.Provider value={value}>
      <FilmFlashContext.Provider value={flashKey}>{children}</FilmFlashContext.Provider>
    </FilmBusContext.Provider>
  );
}

export function useFilmBus() {
  return useContext(FilmBusContext);
}

export function useFilmFlash(key: string) {
  const flash = useContext(FilmFlashContext);
  return flash === key;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * The film: the court plays itself, start to finish, with sound.
 * It drives the real screens through the same handlers a finger would.
 */
export function FilmDirector() {
  const router = useRouter();
  const bus = useFilmBus();

  useEffect(() => {
    if (!bus) return;
    let cancelled = false;

    const run = async () => {
      const waitFor = async (id: string, timeout = 12000) => {
        const started = Date.now();
        while (Date.now() - started < timeout) {
          if (bus.has(id)) return true;
          await wait(120);
        }
        return false;
      };

      const waitForStatus = async (id: string, wanted: string[], timeout = 40000) => {
        const started = Date.now();
        while (Date.now() - started < timeout) {
          const s = bus.statusOf(id);
          if (s && wanted.includes(s)) return true;
          await wait(150);
        }
        return false;
      };

      // 0 — the court opens
      await wait(1100);
      playSound('bell', { volume: 0.55 });

      // 1 — a friend is about to have a very bad day
      await wait(2100);
      router.push('/file');
      await waitFor('file');
      await wait(800);

      // 2 — name the criminal
      bus.call('file', 'selectDefendant', 'marcus');
      await wait(1250);

      // 3 — name the crime
      bus.call('file', 'selectCharge', 'fries');
      await wait(1350);

      // 4 — attach the evidence
      bus.call('file', 'setEvidenceMode', 'sketch');
      await wait(850);
      bus.call('file', 'addStroke', 'M 40 170 Q 70 120 110 150 T 190 140');
      await wait(700);
      bus.call('file', 'addStroke', 'M 210 40 Q 250 90 240 150 T 270 210');
      await wait(700);
      bus.call('file', 'addStroke', 'M 40 200 L 90 205 M 60 190 L 60 210');
      await wait(1000);

      // 5 — file it
      bus.call('file', 'submit');
      await wait(1300);

      // 6 — the court takes the case and the jury gets to work
      await waitFor('case');
      await waitForStatus('case', ['sentencing', 'done']);
      await wait(3100);

      // 7 — the verdict card
      bus.call('case', 'share');
      await waitFor('card');
      await wait(3400);
      bus.call('card', 'back');
      await wait(1200);

      // 8 — the record of what just happened
      router.push('/record');
      await wait(3800);

      // 9 — everyone who is currently serving something
      router.push('/serve');
      await wait(3200);

      // 10 — the house
      router.push('/pal');
      await wait(3400);

      // 11 — back to the docket, with the case on it
      router.push('/');
      await wait(4000);
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [bus, router]);

  return null;
}
