import type { HostRef, ScrollRef } from '@/film/targets';
import { quoted } from '@/engine/text';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, PanResponder, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';

import { EvidencePhoto } from '@/art/EvidencePhoto';
import { registerTarget } from '@/film/targets';
import type { Evidence, Stroke } from '@/engine/types';
import { Txt } from './kit';
import { BORDER, C } from './theme';

export function strokePath(pts: number[]): string {
  if (pts.length < 2) return '';
  if (pts.length <= 4) {
    const [x, y] = pts;
    const x2 = pts[2] ?? x + 0.1;
    const y2 = pts[3] ?? y + 0.1;
    return `M${x} ${y}L${x2} ${y2}`;
  }
  let d = `M${pts[0].toFixed(1)} ${pts[1].toFixed(1)}`;
  for (let i = 2; i < pts.length - 2; i += 2) {
    const mx = (pts[i] + pts[i + 2]) / 2;
    const my = (pts[i + 1] + pts[i + 3]) / 2;
    d += `Q${pts[i].toFixed(1)} ${pts[i + 1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  d += `L${pts[pts.length - 2].toFixed(1)} ${pts[pts.length - 1].toFixed(1)}`;
  return d;
}

/** Paper napkin the drawing lives on. */
function NapkinLines({ w, h }: { w: number; h: number }) {
  const lines = [];
  for (let y = 28; y < h; y += 28) lines.push(<Line key={y} x1={0} x2={w} y1={y} y2={y} stroke="#9CC3E6" strokeWidth={1} opacity={0.55} />);
  return (
    <>
      <Rect x={0} y={0} width={w} height={h} fill="#FFFDF6" />
      {lines}
      <Line x1={34} x2={34} y1={0} y2={h} stroke="#F08A8A" strokeWidth={1.2} opacity={0.6} />
    </>
  );
}

export function Drawing({ strokes, w, h, width, style }: { strokes: Stroke[]; w: number; h: number; width: number; style?: StyleProp<ViewStyle> }) {
  const height = (width * h) / w;
  return (
    <View style={[{ width, height }, style]}>
      <Svg width={width} height={height} viewBox={`0 0 ${w} ${h}`}>
        <NapkinLines w={w} h={h} />
        {strokes.map((s, i) => (
          <Path key={i} d={strokePath(s.points)} stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ))}
      </Svg>
    </View>
  );
}

export const INKS = [C.ink, C.red, C.mustardDeep, C.blue, C.green];

/** Finger drawing pad. Calls onChange with the full stroke list. */
export function DrawPad({
  width,
  height,
  color,
  strokes,
  onChange,
  filmId,
  onDrawing,
  hint = 'draw the crime scene',
}: {
  hint?: string;
  width: number;
  height: number;
  color: string;
  strokes: Stroke[];
  onChange: (s: Stroke[]) => void;
  filmId?: string;
  /** true while a finger is down. iOS won't let a child stop its parent ScrollView, so the parent has to stop itself. */
  onDrawing?: (drawing: boolean) => void;
}) {
  const drawingRef = useRef(onDrawing);
  drawingRef.current = onDrawing;
  const [live, setLive] = useState<number[] | null>(null);
  const [filmColor, setFilmColor] = useState<string | null>(null);
  const liveRef = useRef<number[]>([]);
  const strokesRef = useRef(strokes);
  strokesRef.current = strokes;
  const colorRef = useRef(color);
  colorRef.current = filmColor ?? color;
  const ref = useRef<HostRef>(null);
  const lastEmit = useRef(0);

  const finish = () => {
    drawingRef.current?.(false);
    const pts = liveRef.current;
    if (pts.length >= 2) onChange([...strokesRef.current, { color: colorRef.current, width: 5, points: pts.length === 2 ? [...pts, pts[0] + 0.5, pts[1] + 0.5] : pts }]);
    liveRef.current = [];
    setLive(null);
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          drawingRef.current?.(true);
          const { locationX, locationY } = e.nativeEvent;
          liveRef.current = [locationX, locationY];
          setLive([locationX, locationY]);
        },
        onPanResponderMove: (e) => {
          const { locationX, locationY } = e.nativeEvent;
          const p = liveRef.current;
          const lx = p[p.length - 2];
          const ly = p[p.length - 1];
          if (Math.abs(lx - locationX) + Math.abs(ly - locationY) < 2) return;
          p.push(Math.max(0, Math.min(width, locationX)), Math.max(0, Math.min(height, locationY)));
          const now = Date.now();
          if (now - lastEmit.current > 16) {
            lastEmit.current = now;
            setLive([...p]);
          }
        },
        onPanResponderRelease: finish,
        onPanResponderTerminate: finish,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, height],
  );

  useEffect(() => {
    if (!filmId) return;
    return registerTarget(filmId, {
      ref,
      stroke: (pts, done, col) => {
        if (col) {
          colorRef.current = col;
          setFilmColor(col);
        }
        const abs: number[] = [];
        for (let i = 0; i < pts.length; i += 2) abs.push(pts[i] * width, pts[i + 1] * height);
        liveRef.current = abs;
        if (done) finish();
        else setLive(abs);
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filmId, width, height]);

  return (
    <View ref={ref} style={{ width, height, borderRadius: 14, overflow: 'hidden', borderWidth: BORDER, borderColor: C.ink }} {...pan.panHandlers}>
      <Svg width={width} height={height} pointerEvents="none">
        <NapkinLines w={width} h={height} />
        {strokes.map((s, i) => (
          <Path key={i} d={strokePath(s.points)} stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ))}
        {live && live.length >= 2 ? (
          <Path d={strokePath(live.length === 2 ? [...live, live[0] + 0.5, live[1] + 0.5] : live)} stroke={filmColor ?? color} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ) : null}
      </Svg>
      {strokes.length === 0 && !live ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: height / 2 - 30, alignItems: 'center' }}>
          <Txt v="marker" size={20} color={C.ink3}>
            {hint}
          </Txt>
          <Txt v="ui" size={13} color={C.ink3}>
            with your finger. talent not required.
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

/** Renders any evidence at a given width. */
export function EvidenceView({ e, width, showText = true, dark }: { e: Evidence; width: number; showText?: boolean; dark?: boolean }) {
  const caption = e.kind === 'line' ? null : e.text;
  let media: React.ReactNode = null;
  if (e.kind === 'drawing') media = <Drawing strokes={e.strokes} w={e.w} h={e.h} width={width} />;
  else if (e.kind === 'photo')
    media = e.uri ? (
      <Image source={{ uri: e.uri }} style={{ width, height: width * 0.75, backgroundColor: C.paper2 }} resizeMode="cover" />
    ) : (
      <View style={{ width, height: width * 0.75, backgroundColor: C.paper2, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="type" size={13} color={C.ink3}>
          [photo archived. the court remembers it vividly.]
        </Txt>
      </View>
    );
  else if (e.kind === 'locker') media = <EvidencePhoto name={e.photo} width={width} />;
  if (e.kind === 'line') {
    return (
      <View style={{ width, paddingVertical: 4 }}>
        <Txt v="type" size={19} lh={26} color={dark ? C.paper : C.ink}>
          {quoted(e.text)}
        </Txt>
      </View>
    );
  }
  return (
    <View style={{ width }}>
      <View style={{ borderRadius: 10, overflow: 'hidden', borderWidth: 2, borderColor: C.ink }}>{media}</View>
      {showText && caption ? (
        <Txt v="type" size={16} lh={22} color={dark ? C.paper : C.ink} style={{ marginTop: 8 }}>
          {quoted(caption)}
        </Txt>
      ) : null}
    </View>
  );
}
