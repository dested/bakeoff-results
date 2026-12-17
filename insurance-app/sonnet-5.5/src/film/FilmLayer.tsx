import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { useStore } from '../lib/store';

let started = false;

/** ?film=1 — plays the demo by itself on the real app. Nothing happens without that flag. */
export function FilmLayer() {
  const film = useStore((s) => s.film);
  const ready = useStore((s) => s.ready);
  useEffect(() => {
    if (Platform.OS !== 'web' || !film || !ready || started) return;
    started = true;
    import('./script').then((m) => m.runFilm()).catch((e) => console.warn('film failed', e));
  }, [film, ready]);
  return null;
}
