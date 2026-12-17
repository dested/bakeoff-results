// The film mode (?film=1) runs the real app, but the jury is rigged to convict
// so the demo shows the full arc: crime → trial → verdict → sentence served.
export let FILM_RIG = false;
export const setFilmRig = (v: boolean) => {
  FILM_RIG = v;
};
