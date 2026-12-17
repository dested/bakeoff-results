/**
 * A browser has no haptics. The stand-in: a short buzz where the device can
 * (Android Chrome), and a soft sound everywhere, so a press is still confirmed
 * by something other than the eyes.
 */
import { sfx } from './sfx';

function buzz(pattern: number | number[]) {
  try {
    (navigator as any).vibrate?.(pattern);
  } catch {}
}

export function tap() {
  buzz(8);
  sfx.tick();
}
export function thump() {
  buzz(18);
  sfx.tock();
}
export function success() {
  buzz([12, 60, 18]);
  sfx.chime();
}
export function warning() {
  buzz([30, 80, 30]);
  sfx.low();
}
export function incoming() {
  buzz(14);
  sfx.ding();
}
export function shutter() {
  buzz(20);
  sfx.shutter();
}
