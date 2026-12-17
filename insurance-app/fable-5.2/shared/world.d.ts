import type { Snapshot } from './types';

/** A fresh copy of the invented world, with every date worked out from `now`. */
export function buildWorld(now?: Date): Snapshot;
