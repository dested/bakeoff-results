/**
 * Where the device is. A browser may know (if the person allows it), but it
 * cannot turn GPS numbers into a street name without the network, so on the
 * web the numbers are used as they are. If the browser can't or won't say,
 * this returns null and the screen offers the roads around the lake instead.
 */
export interface FoundPlace {
  text: string;
  coords: { lat: number; lon: number };
}

function coordWords(lat: number, lon: number) {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;
}

/**
 * ask: false = only if the browser has already been allowed (no permission
 * pop-up in the middle of a claim); true = the person pressed "where I am
 * now", so the browser may ask them.
 */
export async function findPlace(opts: { ask?: boolean } = {}): Promise<FoundPlace | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return null;
    const perm = await (navigator as any).permissions?.query?.({ name: 'geolocation' }).catch(() => null);
    if (perm && perm.state === 'denied') return null;
    if (!opts.ask && (!perm || perm.state !== 'granted')) return null;
    return await new Promise<FoundPlace | null>((resolve) => {
      const t = setTimeout(() => resolve(null), 3000);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          clearTimeout(t);
          const { latitude: lat, longitude: lon } = pos.coords;
          resolve({ text: `GPS ${coordWords(lat, lon)}`, coords: { lat, lon } });
        },
        () => {
          clearTimeout(t);
          resolve(null);
        },
        { timeout: 2800, maximumAge: 120000 },
      );
    });
  } catch {
    return null;
  }
}
