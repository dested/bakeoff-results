import { useEffect } from 'react';
import { isFilm } from '../lib/store';

/**
 * For a full-screen layer in the browser (the camera, a photo): move focus
 * into it, put the page behind it out of reach of keyboards and screen
 * readers, and hand focus back to where it was when the layer closes.
 */
export function useDialogFocus(focusRef: { current: any }, onEscape?: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onEscape?.();
    };
    window.addEventListener('keydown', onKey);
    const before = document.activeElement as HTMLElement | null;
    const main = document.getElementById('hp-main');
    main?.setAttribute('inert', '');
    main?.setAttribute('aria-hidden', 'true');
    // (In the film nobody is using a keyboard, and a focus ring would only be noise.)
    const t = setTimeout(() => !isFilm && focusRef.current?.focus?.(), 60);
    return () => {
      window.removeEventListener('keydown', onKey);
      clearTimeout(t);
      main?.removeAttribute('inert');
      main?.removeAttribute('aria-hidden');
      // The button that opened it may still be busy for a moment; try again shortly after.
      const back = () => {
        try {
          if (before && document.contains(before) && document.activeElement === document.body) before.focus();
        } catch {}
      };
      setTimeout(back, 40);
      setTimeout(back, 600);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
