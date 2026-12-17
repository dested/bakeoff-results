import { initAudio } from './audio';

export async function ensureFilmAudio() {
  // Attempt immediately on load. Chrome's recording configuration permits this;
  // normal browsers also unlock the same graph on the first physical touch.
  await initAudio();
  if (typeof document !== 'undefined') {
    const unlock = () => { void initAudio(); document.removeEventListener('pointerdown', unlock); document.removeEventListener('touchstart', unlock); };
    document.addEventListener('pointerdown', unlock, { once: true }); document.addEventListener('touchstart', unlock, { once: true });
  }
}
