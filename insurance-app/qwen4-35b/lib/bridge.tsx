import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useStore } from './store';
import { categoryFromText, categoryLabel } from './categories';

declare global {
  interface Window {
    __app?: {
      offline(on: boolean): void;
      report(input: { what: string; where: string; when?: string | number; note?: string }): Promise<string>;
      waiting(): number;
    };
  }
}

export function AppBridge() {
  const store = useStore();
  const ref = useRef(store);
  ref.current = store;

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const s = ref.current;
    window.__app = {
      offline(on: boolean) {
        s.setForcedOffline(!!on);
      },
      async report({ what, where, when, note }) {
        const st = ref.current;
        let at = Date.now();
        let whenLabel = 'Just now';
        if (typeof when === 'number') {
          at = when;
        } else if (typeof when === 'string') {
          whenLabel = when;
          const d = new Date(when);
          if (!isNaN(d.getTime())) at = d.getTime();
        }
        const cat = categoryFromText(what);
        const claim = await st.fileClaim({
          category: cat,
          categoryLabel: categoryLabel(cat),
          what,
          where: where || 'Not given',
          when: at,
          whenLabel,
          safety: 'safe',
          people: ['Just me'],
          photos: [],
          note: note || '',
        });
        return claim.id;
      },
      waiting() {
        return ref.current.waitingCount();
      },
    };
    return () => {
      try {
        delete window.__app;
      } catch {
        /* noop */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}