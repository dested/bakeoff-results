// Exhibit A: a photo, a finger drawing, or one damning sentence.
import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Image, Platform, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import * as ImagePicker from 'expo-image-picker';
import { C, F, OUTLINE } from '@/theme';
import type { Evidence, Stroke } from '@/engine/types';
import { CrimeSticker, Icon } from '@/art';
import { T } from './kit';
import type { ViewRef } from './layout';
import { play } from '@/sound';

export const PAD_ASPECT = 4 / 3;

function strokePath(s: Stroke, w: number, h: number): string {
  if (s.length < 2) return '';
  if (s.length === 2) return `M${(s[0] * w).toFixed(1)} ${(s[1] * h).toFixed(1)} l0.1 0.1`;
  let d = `M${(s[0] * w).toFixed(1)} ${(s[1] * h).toFixed(1)}`;
  for (let i = 2; i < s.length - 2; i += 2) {
    const mx = ((s[i] + s[i + 2]) / 2) * w;
    const my = ((s[i + 1] + s[i + 3]) / 2) * h;
    d += ` Q${(s[i] * w).toFixed(1)} ${(s[i + 1] * h).toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  d += ` L${(s[s.length - 2] * w).toFixed(1)} ${(s[s.length - 1] * h).toFixed(1)}`;
  return d;
}

export function Strokes({ strokes, width, color = C.ink, weight }: { strokes: Stroke[]; width: number; color?: string; weight?: number }) {
  const h = width / PAD_ASPECT;
  return (
    <Svg width={width} height={h} viewBox={`0 0 ${width} ${h}`} pointerEvents="none">
      {strokes.map((s, i) => (
        <Path key={i} d={strokePath(s, width, h)} stroke={color} strokeWidth={weight ?? Math.max(3, width * 0.016)} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
    </Svg>
  );
}

export interface DrawPadHandle {
  clear: () => void;
  undo: () => void;
  getStrokes: () => Stroke[];
  /** used by the film's finger: feed points as a thumb would */
  begin: (x: number, y: number) => void;
  move: (x: number, y: number) => void;
  /** where the pad is on screen (web) */
  rect: () => { x: number; y: number; w: number; h: number } | null;
}

export const DrawPad = forwardRef<DrawPadHandle, { width: number; onChange?: (n: number) => void }>(function DrawPad({ width, onChange }, ref) {
  const height = width / PAD_ASPECT;
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const live = useRef<Stroke[]>([]);
  const origin = useRef({ x: 0, y: 0 });
  const viewRef = useRef<ViewRef>(null);
  const lastSound = useRef(0);

  const commit = () => {
    setStrokes(live.current.map((s) => s.slice()));
    onChange?.(live.current.length);
  };
  const begin = (x: number, y: number) => {
    live.current.push([x, y]);
    commit();
  };
  const move = (x: number, y: number) => {
    const s = live.current[live.current.length - 1];
    if (!s) return;
    const lx = s[s.length - 2];
    const ly = s[s.length - 1];
    if (Math.abs(lx - x) + Math.abs(ly - y) < 0.006) return;
    s.push(Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y)));
    const now = Date.now();
    if (now - lastSound.current > 240) {
      lastSound.current = now;
      play('scribble', { volume: 0.32, rate: 0.9 + Math.random() * 0.3 });
    }
    commit();
  };
  useImperativeHandle(ref, () => ({
    clear: () => {
      live.current = [];
      commit();
    },
    undo: () => {
      live.current.pop();
      commit();
    },
    getStrokes: () => live.current.map((s) => s.slice()),
    begin,
    move,
    rect: () => {
      if (Platform.OS !== 'web') return null;
      const el = document.querySelector('[data-testid="drawpad"]') as HTMLElement | null;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    },
  }));

  const toLocal = (e: any) => {
    const ne = e.nativeEvent;
    return { x: (ne.pageX - origin.current.x) / width, y: (ne.pageY - origin.current.y) / height };
  };
  const onLayout = (_e: LayoutChangeEvent) => {
    viewRef.current?.measureInWindow((x: number, y: number) => {
      origin.current = { x, y };
    });
  };

  return (
    <View
      ref={viewRef}
      testID="drawpad"
      onLayout={onLayout}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        const ne = e.nativeEvent;
        // measure again at touch time: the pad may have slid into place since layout
        viewRef.current?.measureInWindow((x: number, y: number) => {
          origin.current = { x, y };
        });
        if (typeof ne.locationX === 'number' && Platform.OS !== 'web') {
          origin.current = { x: ne.pageX - ne.locationX, y: ne.pageY - ne.locationY };
        }
        const p = toLocal(e);
        begin(p.x, p.y);
      }}
      onResponderMove={(e) => {
        const p = toLocal(e);
        move(p.x, p.y);
      }}
      style={{ width, height, backgroundColor: '#FFFDF6', borderRadius: 18, borderWidth: OUTLINE, borderColor: C.ink, overflow: 'hidden', ...(Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'crosshair', userSelect: 'none' } as any) : null) }}>
      {/* faint ruled lines, like a legal pad */}
      {Array.from({ length: 7 }, (_, i) => (
        <View key={i} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: ((i + 1) * height) / 8, height: 1.5, backgroundColor: '#DCEBFA' }} />
      ))}
      <View pointerEvents="none" style={{ position: 'absolute', left: 34, top: 0, bottom: 0, width: 1.5, backgroundColor: '#FFC9C4' }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
        <Strokes strokes={strokes} width={width - OUTLINE * 2} />
      </View>
      {strokes.length === 0 ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Icon name="pencil" size={30} color={C.muted} />
          <T v="type" color={C.muted}>
            Draw what happened. Art is not on trial.
          </T>
        </View>
      ) : null}
    </View>
  );
});

function Tape({ left, rotate }: { left: number; rotate: number }) {
  return <View style={{ position: 'absolute', top: -9, left, width: 54, height: 18, backgroundColor: '#FFE9A8', opacity: 0.92, borderWidth: 1.5, borderColor: 'rgba(27,21,48,0.25)', transform: [{ rotate: `${rotate}deg` }] }} />;
}

/** How a piece of evidence looks once it is in front of the court. */
export function EvidenceView({ ev, width, tag = 'EXHIBIT A', tilt = -1.5 }: { ev: Evidence; width: number; tag?: string | null; tilt?: number }) {
  let inner: React.ReactNode;
  if (ev.kind === 'sentence') {
    inner = (
      <View style={{ padding: 14, paddingTop: 18 }}>
        <View style={{ position: 'absolute', left: 10, top: 6, opacity: 0.18 }}>
          <Icon name="quote" size={34} color={C.ink} />
        </View>
        <T v="type" size={Math.max(14, Math.min(18, width * 0.055))} style={{ lineHeight: Math.max(20, Math.min(26, width * 0.08)) }}>
          {ev.text}
        </T>
        <T v="label" color={C.muted} style={{ marginTop: 8 }}>
          Sworn statement · one sentence
        </T>
      </View>
    );
  } else if (ev.kind === 'drawing') {
    inner = (
      <View style={{ padding: 8 }}>
        <View style={{ backgroundColor: '#FFFDF6', borderRadius: 8, overflow: 'hidden' }}>
          <Strokes strokes={ev.strokes} width={width - 16 - OUTLINE * 2} />
        </View>
        <T v="label" color={C.muted} style={{ marginTop: 6, marginLeft: 4 }}>
          Drawn from memory · by finger
        </T>
      </View>
    );
  } else if (ev.kind === 'photo') {
    const w = width - 20 - OUTLINE * 2;
    inner = (
      <View style={{ padding: 10 }}>
        <Image source={{ uri: ev.uri }} style={{ width: w, height: w * 0.75, borderRadius: 6, backgroundColor: C.paper2 }} resizeMode="cover" />
        <T v="label" color={C.muted} style={{ marginTop: 6 }}>
          Photograph · unretouched, allegedly
        </T>
      </View>
    );
  } else if (ev.kind === 'sketch') {
    const s = Math.min(width * 0.52, 190);
    inner = (
      <View style={{ padding: 10, alignItems: 'center' }}>
        <View style={{ alignSelf: 'stretch', alignItems: 'center', backgroundColor: C.paper, borderRadius: 8, paddingVertical: 10 }}>
          <CrimeSticker cat={ev.cat} size={s} />
        </View>
        <T v="label" color={C.muted} style={{ marginTop: 6, alignSelf: 'flex-start' }}>
          Court sketch artist's impression
        </T>
      </View>
    );
  } else {
    inner = (
      <View style={{ padding: 14 }}>
        <T v="type" color={C.muted}>
          No evidence submitted. Bold strategy.
        </T>
      </View>
    );
  }
  return (
    <View style={{ width, transform: [{ rotate: `${tilt}deg` }] }}>
      <View style={{ backgroundColor: C.card, borderRadius: 12, borderWidth: OUTLINE, borderColor: C.ink, boxShadow: `0px 4px 0px ${C.ink}` }}>{inner}</View>
      <Tape left={width * 0.12} rotate={-6} />
      {tag ? (
        <View style={{ position: 'absolute', right: 10, top: -11, backgroundColor: C.red, borderRadius: 6, borderWidth: 2, borderColor: C.ink, paddingHorizontal: 7, paddingVertical: 1, transform: [{ rotate: '3deg' }] }}>
          <T style={{ fontFamily: F.black, fontSize: 10.5, letterSpacing: 1.2, color: C.white }}>{tag}</T>
        </View>
      ) : null}
    </View>
  );
}

// ---------- photographs ----------
async function shrinkForWeb(uri: string): Promise<string> {
  // keep photos small enough to live in this browser's storage
  return new Promise((resolve) => {
    try {
      const img = new (window as any).Image();
      img.onload = () => {
        const max = 720;
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * k);
        cv.height = Math.round(img.height * k);
        cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
        resolve(cv.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => resolve(uri);
      img.src = uri;
    } catch {
      resolve(uri);
    }
  });
}

/** Returns a uri, or null if the person changed their mind or there is no camera. */
export async function getPhoto(from: 'camera' | 'library'): Promise<string | null> {
  try {
    if (from === 'camera' && Platform.OS !== 'web') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return null;
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.5 });
      if (res.canceled || !res.assets?.length) return null;
      return res.assets[0].uri;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5 });
    if (res.canceled || !res.assets?.length) return null;
    const uri = res.assets[0].uri;
    return Platform.OS === 'web' ? await shrinkForWeb(uri) : uri;
  } catch {
    return null;
  }
}
