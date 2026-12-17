/** Sound is only made in the browser build (see sfx.web.ts). On a phone, haptics do this job. */
export const sfx = {
  unlock() {},
  tick() {},
  tock() {},
  chime() {},
  low() {},
  ding() {},
  shutter() {},
  rain(_on: boolean, _level?: number) {},
  radio() {},
  swell() {},
};

export function setQuiet(_on: boolean) {}
