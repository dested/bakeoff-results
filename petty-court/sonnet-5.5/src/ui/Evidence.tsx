import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, PanResponder, Platform, ScrollView, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Exhibit } from '@/art/Exhibits';
import { Icon } from '@/art/icons';
import { registerTarget } from '@/film/registry';
import type { Evidence, Stroke } from '@/store/model';
import { C, F } from '@/theme';
import { EXHIBIT_IDS, type ExhibitId } from '@/types';
import { Btn } from './Btn';
import { Sheet } from './Sheet';
import { T } from './T';
import { Tap } from './Tap';

/* ───────── display ───────── */

export function strokesToPath(points: [number, number][]): string {
  if (!points.length) return '';
  if (points.length === 1) return `M${points[0][0]} ${points[0][1]} l0.1 0.1`;
  let d = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i][0] + points[i + 1][0]) / 2;
    const my = (points[i][1] + points[i + 1][1]) / 2;
    d += ` Q${points[i][0].toFixed(1)} ${points[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const l = points[points.length - 1];
  d += ` L${l[0].toFixed(1)} ${l[1].toFixed(1)}`;
  return d;
}

export const SKETCH_W = 300;
export const SKETCH_H = 220;

export function SketchView({ strokes, width, height }: { strokes: Stroke[]; width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${SKETCH_W} ${SKETCH_H}`}>
      {strokes.map((s, i) => (
        <Path key={i} d={s.d} stroke={s.color} strokeWidth={s.w} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
    </Svg>
  );
}

/** One piece of evidence, pinned like an exhibit. */
export function EvidenceCard({ ev, label, size = 150, tilt = -2 }: { ev: Evidence; label?: string; size?: number; tilt?: number }) {
  const h = size * 0.82;
  return (
    <View style={{ width: size, transform: [{ rotate: `${tilt}deg` }] }}>
      <View
        style={{
          width: size, height: h, backgroundColor: C.paper, borderWidth: 3, borderColor: C.ink, borderRadius: 6, padding: 6, alignItems: 'center', justifyContent: 'center',
          boxShadow: `0px 4px 0px 0px ${C.ink}`, overflow: 'hidden',
        }}
      >
        {ev.kind === 'photo' && ev.uri ? (
          <Image source={{ uri: ev.uri }} style={{ width: size - 18, height: h - 18, borderRadius: 3 }} resizeMode="cover" />
        ) : ev.kind === 'sketch' && ev.strokes ? (
          <SketchView strokes={ev.strokes} width={size - 18} height={(size - 18) * (SKETCH_H / SKETCH_W)} />
        ) : ev.kind === 'exhibit' && ev.exhibit ? (
          <Exhibit id={ev.exhibit} size={size - 22} />
        ) : (
          <T f="type" size={Math.max(11, size / 11)} color={C.ink} lh={Math.max(14, size / 9)} style={{ padding: 4 }} numberOfLines={7}>
            {ev.text}
          </T>
        )}
      </View>
      {label ? (
        <View style={{ position: 'absolute', top: -10, left: -8, backgroundColor: C.red, borderWidth: 2.5, borderColor: C.ink, borderRadius: 4, paddingHorizontal: 7, paddingVertical: 1, transform: [{ rotate: '-6deg' }] }}>
          <T f="display" size={12} color={C.white} lh={16}>
            {label}
          </T>
        </View>
      ) : null}
    </View>
  );
}

/* ───────── photo ───────── */

async function toDataUri(uri: string): Promise<string | null> {
  try {
    const r = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 640 } }], { compress: 0.55, format: ImageManipulator.SaveFormat.JPEG, base64: true });
    return r.base64 ? `data:image/jpeg;base64,${r.base64}` : r.uri;
  } catch {
    return uri;
  }
}

export async function pickPhoto(source: 'camera' | 'library'): Promise<string | null> {
  try {
    if (source === 'camera') {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return null;
      }
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.5 });
      if (res.canceled || !res.assets?.[0]) return null;
      return toDataUri(res.assets[0].uri);
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5 });
    if (res.canceled || !res.assets?.[0]) return null;
    return toDataUri(res.assets[0].uri);
  } catch {
    return null;
  }
}

export function PhotoSheet({ visible, onClose, onPick, exhibitHint }: { visible: boolean; onClose: () => void; onPick: (ev: Evidence) => void; exhibitHint?: ExhibitId }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const go = async (src: 'camera' | 'library') => {
    setBusy(true);
    setNote('');
    const uri = await pickPhoto(src);
    setBusy(false);
    if (uri) {
      onPick({ kind: 'photo', uri });
      onClose();
    } else {
      setNote(src === 'camera' ? 'No camera (or no permission)? No problem: pick a photo, or let the court artist draw it.' : 'Nothing picked. The court artist is free all day.');
    }
  };
  return (
    <Sheet visible={visible} onClose={onClose} height={560}>
      <T f="display" size={24} color={C.ink}>
        EXHIBIT: PHOTO
      </T>
      <T f="ui" size={14} color={C.plum3} style={{ marginTop: 2, marginBottom: 10 }}>
        Photos stay on this phone. Nobody is tagged. Nothing is uploaded.
      </T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn label="Camera" icon="camera" tone="gold" grow onPress={() => go('camera')} disabled={busy} />
        <Btn label="Library" icon="image" tone="paper" grow onPress={() => go('library')} disabled={busy} />
      </View>
      {note ? (
        <T f="uiBold" size={13} color={C.red2} style={{ marginTop: 8 }}>
          {note}
        </T>
      ) : null}
      <T f="uiHeavy" size={13} color={C.ink} upper ls={1} style={{ marginTop: 14, marginBottom: 6, opacity: 0.7 }}>
        Or: the court artist's drawing
      </T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4, paddingRight: 8 }}>
        {[...(exhibitHint ? [exhibitHint] : []), ...EXHIBIT_IDS.filter((e) => e !== exhibitHint)].map((id) => (
          <Tap
            key={id}
            onPress={() => {
              onPick({ kind: 'exhibit', exhibit: id });
              onClose();
            }}
            style={{ width: 118, height: 118, borderRadius: 14, backgroundColor: C.paper2, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', boxShadow: `0px 3px 0px 0px ${C.ink}` }}
          >
            <Exhibit id={id} size={100} />
          </Tap>
        ))}
      </ScrollView>
    </Sheet>
  );
}

/* ───────── sketch ───────── */

const PEN_COLORS = [C.ink, C.red, C.blue, C.green2, C.gold2];

export function SketchSheet({ visible, onClose, onDone, title = 'COURT SKETCH' }: { visible: boolean; onClose: () => void; onDone: (ev: Evidence) => void; title?: string }) {
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [color, setColor] = useState<string>(PEN_COLORS[0]);
  const [thick, setThick] = useState(4);
  const live = useRef<[number, number][] | null>(null);
  const [, force] = useState(0);
  const colorRef = useRef(color);
  colorRef.current = color;
  const thickRef = useRef(thick);
  thickRef.current = thick;
  const layout = useRef({ w: SKETCH_W, h: SKETCH_H });

  const toLocal = (x: number, y: number): [number, number] => [(x / layout.current.w) * SKETCH_W, (y / layout.current.h) * SKETCH_H];

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          live.current = [toLocal(e.nativeEvent.locationX, e.nativeEvent.locationY)];
          force((n) => n + 1);
        },
        onPanResponderMove: (e) => {
          if (!live.current) return;
          live.current.push(toLocal(e.nativeEvent.locationX, e.nativeEvent.locationY));
          force((n) => n + 1);
        },
        onPanResponderRelease: () => end(),
        onPanResponderTerminate: () => end(),
      }),
    [],
  );
  const end = () => {
    const pts = live.current;
    live.current = null;
    if (pts && pts.length) setStrokes((s) => [...s, { d: strokesToPath(pts), color: colorRef.current, w: thickRef.current }]);
  };

  // the film autopilot can draw too (normalised 0..1 points)
  const stateRef = useRef({ strokes });
  stateRef.current.strokes = strokes;
  useEffect(() => {
    if (!visible) return;
    return registerTarget('sketch.pad', {
      measure: async () => (await measurePad.current()) ?? null,
      press: () => {},
      extra: {
        point: (x: number, y: number, start: boolean) => {
          const p = toLocal(x * layout.current.w, y * layout.current.h);
          if (start || !live.current) live.current = [p];
          else live.current.push(p);
          force((n) => n + 1);
        },
        lift: () => end(),
        color: (c: string) => setColor(c as any),
      },
    });
  }, [visible]);
  const padRef = useRef<any>(null);
  const measurePad = useRef<() => Promise<{ x: number; y: number; w: number; h: number } | null>>(async () => null);
  measurePad.current = () =>
    new Promise((res) => {
      (padRef.current as any)?.measureInWindow?.((x: number, y: number, w: number, h: number) => res({ x, y, w, h }));
    });

  useEffect(() => {
    if (!visible) {
      setStrokes([]);
      live.current = null;
    }
  }, [visible]);

  const all = live.current ? [...strokes, { d: strokesToPath(live.current), color, w: thick }] : strokes;
  return (
    <Sheet visible={visible} onClose={onClose} height={560}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T f="display" size={24} color={C.ink}>
          {title}
        </T>
        <T f="uiBold" size={13} color={C.plum3}>
          Draw with a finger
        </T>
      </View>
      <View
        ref={padRef}
        onLayout={(e) => (layout.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        style={{ marginTop: 10, width: '100%', aspectRatio: SKETCH_W / SKETCH_H, backgroundColor: '#FFFBF0', borderWidth: 3, borderColor: C.ink, borderRadius: 10, overflow: 'hidden' }}
      >
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
          <SketchView strokes={all} width={layout.current.w || 300} height={layout.current.h || 220} />
        </View>
        {all.length === 0 ? (
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
            <T f="marker" size={20} color={C.ink} style={{ opacity: 0.25 }}>
              draw the scene of the crime
            </T>
          </View>
        ) : null}
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} {...pan.panHandlers} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
        {PEN_COLORS.map((c) => (
          <Tap key={c} onPress={() => setColor(c)} sound="tick" style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c, borderWidth: color === c ? 4 : 2, borderColor: color === c ? C.gold : C.ink }} />
        ))}
        <View style={{ flex: 1 }} />
        <Tap onPress={() => setThick(thick === 4 ? 9 : 4)} sound="tick" style={{ width: 44, height: 34, borderRadius: 10, backgroundColor: C.paper2, borderWidth: 2.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 26, height: thick === 4 ? 4 : 9, borderRadius: 5, backgroundColor: C.ink }} />
        </Tap>
        <Tap onPress={() => setStrokes((s) => s.slice(0, -1))} sound="tick" style={{ width: 44, height: 34, borderRadius: 10, backgroundColor: C.paper2, borderWidth: 2.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="undo" size={20} color={C.ink} />
        </Tap>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        <Btn label="Clear" tone="paper" size="md" onPress={() => setStrokes([])} />
        <Btn
          label="Attach sketch"
          tone="gold"
          size="md"
          grow
          film="sketch.attach"
          disabled={strokes.length === 0}
          onPress={() => {
            onDone({ kind: 'sketch', strokes });
            onClose();
          }}
        />
      </View>
    </Sheet>
  );
}
