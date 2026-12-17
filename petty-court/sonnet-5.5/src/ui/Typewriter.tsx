import React, { useEffect, useRef, useState } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';
import { blip } from '@/audio';
import { TIME_SCALE } from '@/film/flag';
import { C, F } from '@/theme';
import type { Voice } from '@/types';

export function Typewriter({
  text, voice, onDone, style, instant, quiet, cps,
}: { text: string; voice?: Voice; onDone?: () => void; style?: StyleProp<TextStyle>; instant?: boolean; quiet?: boolean; cps?: number }) {
  const [n, setN] = useState(instant ? text.length : 0);
  const done = useRef(onDone);
  done.current = onDone;
  const fired = useRef(false);

  useEffect(() => {
    fired.current = false;
    if (instant) {
      setN(text.length);
      if (!fired.current) {
        fired.current = true;
        done.current?.();
      }
      return;
    }
    setN(0);
    const speed = cps ?? ((voice?.rate ?? 16) * 2.1) / TIME_SCALE;
    let i = 0;
    const iv = setInterval(() => {
      i++;
      setN(i);
      const ch = text[i - 1];
      if (!quiet && voice && ch && /[a-z0-9]/i.test(ch) && i % 2 === 0) blip(voice, i);
      if (i >= text.length) {
        clearInterval(iv);
        if (!fired.current) {
          fired.current = true;
          setTimeout(() => done.current?.(), 120);
        }
      }
    }, Math.max(14, 1000 / speed));
    return () => clearInterval(iv);
  }, [text, instant]);

  return (
    <Text style={[{ fontFamily: F.uiBold, fontSize: 18, lineHeight: 24, color: C.ink }, style]}>
      {text.slice(0, n)}
      <Text style={{ opacity: 0 }}>{text.slice(n)}</Text>
    </Text>
  );
}
