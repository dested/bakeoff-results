const vib = (pattern: number | number[]) => {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {}
};
export const tap = () => vib(12);
export const pop = () => vib(25);
export const heavy = () => vib([40, 30, 80]);
export const success = () => vib([20, 40, 20, 40, 60]);
export const error = () => vib([80, 40, 120]);
export const drum = () => vib(18);
