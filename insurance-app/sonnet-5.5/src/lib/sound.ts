// Native: sounds are not used (haptics are). See sound.web.ts for the web stand-in.
export const sound = {
  setEnabled(_on: boolean) {},
  tick() {},
  success() {},
  message() {},
  offline() {},
  online() {},
  warn() {},
  sent() {},
  card() {},
  rain(_on: boolean) {},
  pad(_f: number[], _s?: number, _l?: number) {},
  state(): string {
    return 'n/a';
  },
};
