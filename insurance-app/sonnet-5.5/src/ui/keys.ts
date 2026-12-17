/** Space bar presses radios and switches (the browser's Pressable only does Enter for those roles). */
export const spaceToPress = (fn: () => void) =>
  ({
    onKeyDown: (e: any) => {
      if (e?.key === ' ' || e?.key === 'Spacebar') {
        e.preventDefault?.();
        fn();
      }
    },
  }) as any;
