import type {
  CritterKind,
  ParentSettings,
  PlayStats,
  SavedFavourite,
  UnicornOutfit,
} from './types';

const STORAGE_KEY = 'queen_of_cloudmeadow_v1';

export interface PersistedData {
  outfits: Record<string, UnicornOutfit>;
  unlockedUnicorns: string[];
  hatchedCritters: CritterKind[];
  favourites: SavedFavourite[];
  settings: ParentSettings;
  stats: PlayStats;
}

export const DEFAULT_SETTINGS: ParentSettings = {
  sessionMinutes: 15,
  volume: 'normal',
  fartLevel: 'full',
};

export const DEFAULT_STATS: PlayStats = {
  bubblesPopped: 0,
  rainbowsPainted: 0,
  treatsFed: 0,
  tootsGiggled: 0,
  crittersHatched: 0,
  spellsCast: 0,
  sessionsPlayed: 1,
};

export function createDefaultPersistedData(): PersistedData {
  return {
    outfits: {},
    unlockedUnicorns: ['buttercup', 'berry'],
    hatchedCritters: [],
    favourites: [],
    settings: { ...DEFAULT_SETTINGS },
    stats: { ...DEFAULT_STATS },
  };
}

export function loadPersistedData(): PersistedData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultPersistedData();
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    const def = createDefaultPersistedData();
    return {
      outfits: parsed.outfits && typeof parsed.outfits === 'object' ? parsed.outfits : def.outfits,
      unlockedUnicorns: Array.isArray(parsed.unlockedUnicorns)
        ? parsed.unlockedUnicorns
        : def.unlockedUnicorns,
      hatchedCritters: Array.isArray(parsed.hatchedCritters)
        ? parsed.hatchedCritters
        : def.hatchedCritters,
      favourites: Array.isArray(parsed.favourites) ? parsed.favourites.slice(0, 8) : def.favourites,
      settings: {
        ...def.settings,
        ...(parsed.settings || {}),
      },
      stats: {
        ...def.stats,
        ...(parsed.stats || {}),
        sessionsPlayed: ((parsed.stats && parsed.stats.sessionsPlayed) || 0) + 1,
      },
    };
  } catch {
    return createDefaultPersistedData();
  }
}

export function savePersistedData(data: PersistedData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota/private-mode storage errors silently
  }
}

export function clearPersistedData(): PersistedData {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return createDefaultPersistedData();
}
