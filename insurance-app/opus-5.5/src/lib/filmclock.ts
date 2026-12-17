// Film only (?film=1): the story happens in the evening, so the app's clock
// is moved to 8:46 PM today (unless it is already evening). Runs before
// anything else reads the time. Not used outside the film.
const film = typeof window !== 'undefined' && /[?&]film=1(&|$)/.test(window.location?.search ?? '');

export let filmClockOffset = 0;

if (film) {
  const Real = Date;
  const now = new Real();
  const h = now.getHours();
  if (h < 18) {
    const target = new Real(now.getTime());
    target.setHours(20, 46, 12, 0);
    filmClockOffset = target.getTime() - now.getTime();
  }
  const offset = filmClockOffset;
  class FilmDate extends Real {
    constructor(...args: any[]) {
      if (args.length === 0) super(Real.now() + offset);
      // @ts-ignore spread into Date's overloads
      else super(...args);
    }
    static now() {
      return Real.now() + offset;
    }
  }
  (globalThis as any).Date = FilmDate;
}
