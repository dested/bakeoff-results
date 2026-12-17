import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * A full-screen layer on a phone: put the screen reader on it, so VoiceOver
 * isn't left on whatever is underneath. (The browser version, dialog.web.ts,
 * also fences off the page behind and gives focus back afterwards.)
 */
export function useDialogFocus(focusRef: { current: any }, _onEscape?: () => void) {
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        if (focusRef.current) (AccessibilityInfo as any).sendAccessibilityEvent?.(focusRef.current, 'focus');
      } catch {}
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
