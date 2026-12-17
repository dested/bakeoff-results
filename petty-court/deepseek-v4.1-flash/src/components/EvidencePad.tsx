import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';
import * as ImagePicker from 'expo-image-picker';
import { C, F } from '@/theme';
import type { DrawPath, EvidenceItem } from '@/lib/types';
import { FILM_MODE } from '@/lib/film';
import { haptic } from '@/lib/haptics';
import { playSfx } from '@/lib/sfx';
import { uid } from '@/lib/engine';
import { Button, IconButton, Pill, Press, T } from './ui';
import { Icon } from './Icon';

export const DRAW_VB = { w: 360, h: 300 };

const COLORS = ['#1C1712', '#EF4B2B', '#2E6B4F', '#2B5B86', '#6B4FA0'];
const WIDTHS = [4, 8, 14];

type Pt = [number, number];

const AUTO_STROKES: { color: string; width: number; pts: Pt[] }[] = [
  { color: '#1C1712', width: 8, pts: [[112, 120], [160, 122], [212, 120], [204, 178], [194, 238], [162, 240], [130, 238], [120, 180], [112, 120]] },
  { color: '#E2AE2B', width: 9, pts: [[137, 114], [131, 84], [127, 62]] },
  { color: '#E2AE2B', width: 9, pts: [[161, 112], [160, 76], [159, 48]] },
  { color: '#E2AE2B', width: 9, pts: [[184, 114], [190, 86], [196, 64]] },
  { color: '#EF4B2B', width: 8, pts: [[130, 206], [146, 192], [162, 206], [178, 192], [194, 206]] },
  { color: '#1C1712', width: 6, pts: [[146, 162], [150, 162]] },
  { color: '#1C1712', width: 6, pts: [[174, 162], [178, 162]] },
  { color: '#1C1712', width: 5, pts: [[150, 176], [156, 182], [162, 184], [168, 182], [174, 176]] },
];

function pointsToD(pts: { x: number; y: number }[]): string {
  if (!pts.length) return '';
  if (pts.length === 1) {
    const p = pts[0];
    return `M${p.x.toFixed(1)} ${p.y.toFixed(1)} L${(p.x + 0.1).toFixed(1)} ${p.y.toFixed(1)}`;
  }
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
}

export function DrawingPreview({
  paths,
  width,
  height,
  style,
}: {
  paths: DrawPath[];
  width?: number | string;
  height?: number | string;
  style?: object;
}) {
  return (
    <Svg viewBox={`0 0 ${DRAW_VB.w} ${DRAW_VB.h}`} width={width ?? '100%'} height={height ?? '100%'} style={style}>
      {paths.map((p, i) => (
        <Path
          key={i}
          d={p.d}
          stroke={p.color}
          strokeWidth={p.width}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}

export function DoodleModal({
  visible,
  onClose,
  onAdd,
  idea,
  title = 'Exhibit A · Doodle',
  autoDraw = FILM_MODE,
}: {
  visible: boolean;
  onClose: () => void;
  onAdd: (paths: DrawPath[]) => void;
  idea?: string;
  title?: string;
  autoDraw?: boolean;
}) {
  const [paths, setPaths] = useState<DrawPath[]>([]);
  const [current, setCurrent] = useState<{ x: number; y: number }[]>([]);
  const [color, setColor] = useState(COLORS[0]);
  const [width, setWidth] = useState(WIDTHS[1]);
  const padSize = useRef({ w: 340, h: 283 });
  const curRef = useRef<{ x: number; y: number }[]>([]);
  const colorRef = useRef(color);
  const widthRef = useRef(width);
  colorRef.current = color;
  widthRef.current = width;

  useEffect(() => {
    if (!visible) return;
    setPaths([]);
    setCurrent([]);
    curRef.current = [];
  }, [visible]);

  // Auto-draw for the film so the pad looks genuinely used.
  useEffect(() => {
    if (!visible || !autoDraw) return;
    let strokeIdx = 0;
    let ptIdx = 0;
    let cancelled = false;
    const added: DrawPath[] = [];
    let timer: any;
    const tick = () => {
      if (cancelled) return;
      const stroke = AUTO_STROKES[strokeIdx];
      if (!stroke) return;
      ptIdx += 1;
      const pts = stroke.pts.slice(0, ptIdx).map(([x, y]) => ({ x, y }));
      if (ptIdx >= stroke.pts.length) {
        added.push({ d: pointsToD(pts), color: stroke.color, width: stroke.width });
        setPaths([...added]);
        setCurrent([]);
        strokeIdx += 1;
        ptIdx = 0;
        if (strokeIdx >= AUTO_STROKES.length) return;
        timer = setTimeout(tick, 55);
      } else {
        setCurrent(pts);
        timer = setTimeout(tick, 22);
      }
    };
    timer = setTimeout(tick, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, autoDraw]);

  const toVB = (e: GestureResponderEvent) => {
    const { w, h } = padSize.current;
    const x = Math.max(0, Math.min(DRAW_VB.w, (e.nativeEvent.locationX / Math.max(1, w)) * DRAW_VB.w));
    const y = Math.max(0, Math.min(DRAW_VB.h, (e.nativeEvent.locationY / Math.max(1, h)) * DRAW_VB.h));
    return { x, y };
  };

  const begin = (e: GestureResponderEvent) => {
    const p = toVB(e);
    curRef.current = [p];
    setCurrent([p]);
  };
  const move = (e: GestureResponderEvent) => {
    const p = toVB(e);
    const last = curRef.current[curRef.current.length - 1];
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < 1.8) return;
    curRef.current = [...curRef.current, p];
    setCurrent(curRef.current);
  };
  const end = () => {
    if (curRef.current.length > 0) {
      const d = pointsToD(curRef.current);
      setPaths((prev) => [...prev, { d, color: colorRef.current, width: widthRef.current }]);
    }
    curRef.current = [];
    setCurrent([]);
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    if (w > 0 && h > 0) padSize.current = { w, h };
  };

  const undo = () => {
    playSfx('tap');
    haptic('light');
    if (curRef.current.length) {
      curRef.current = [];
      setCurrent([]);
    } else {
      setPaths((prev) => prev.slice(0, -1));
    }
  };
  const clear = () => {
    playSfx('tap');
    haptic('medium');
    curRef.current = [];
    setCurrent([]);
    setPaths([]);
  };
  const add = () => {
    const all = [...paths];
    if (curRef.current.length > 1) {
      all.push({ d: pointsToD(curRef.current), color, width });
    }
    if (!all.length) return;
    playSfx('page');
    haptic('success');
    onAdd(all);
    onClose();
  };

  const curPath = useMemo(() => (current.length ? pointsToD(current) : ''), [current]);
  const total = paths.length + (current.length ? 1 : 0);

  if (!visible) return null;
  return (
    <View style={styles.overlay} testID="doodle-overlay">
      <View style={styles.scrim} />
      <View style={styles.sheetWrap} pointerEvents="box-none">
        <View style={styles.sheet}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={[T.mono, { color: C.tomatoDark }]}>EVIDENCE LOCKER</Text>
              <Text style={[T.serif, { fontSize: 22, lineHeight: 26 }]}>{title}</Text>
            </View>
            <IconButton icon="close" onPress={onClose} testID="doodle-close" accessibilityLabel="Close doodle pad" size={36} />
          </View>
          {idea ? (
            <Text style={[T.small, { fontFamily: F.bodyMedium, color: C.inkSoft, marginBottom: 10 }]}>
              {idea}
            </Text>
          ) : null}

          <View
            testID="doodle-pad"
            onLayout={onLayout}
            onStartShouldSetResponder={() => true}
            onResponderGrant={begin}
            onResponderMove={move}
            onResponderRelease={end}
            onResponderTerminate={end}
            onResponderTerminationRequest={() => false}
            style={styles.pad}
          >
            <Svg viewBox={`0 0 ${DRAW_VB.w} ${DRAW_VB.h}`} width="100%" height="100%" style={StyleSheet.absoluteFill as any}>
              <Rect x="0" y="0" width={DRAW_VB.w} height={DRAW_VB.h} fill="#FFFDF8" />
              <G opacity={0.5}>
                {Array.from({ length: 8 }).map((_, i) => (
                  <Path
                    key={`v${i}`}
                    d={`M${(i + 1) * 40} 0 L${(i + 1) * 40} ${DRAW_VB.h}`}
                    stroke="#F0E6D5"
                    strokeWidth={1}
                    strokeDasharray="2 7"
                  />
                ))}
                {Array.from({ length: 6 }).map((_, i) => (
                  <Path
                    key={`h${i}`}
                    d={`M0 ${(i + 1) * 40} L${DRAW_VB.w} ${(i + 1) * 40}`}
                    stroke="#F0E6D5"
                    strokeWidth={1}
                    strokeDasharray="2 7"
                  />
                ))}
              </G>
              {paths.map((p, i) => (
                <Path
                  key={i}
                  d={p.d}
                  stroke={p.color}
                  strokeWidth={p.width}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
              {curPath ? (
                <Path
                  d={curPath}
                  stroke={color}
                  strokeWidth={width}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}
            </Svg>
            {total === 0 ? (
              <View pointerEvents="none" style={styles.padHint}>
                <Icon name="pen" size={20} color={C.inkFaint} />
                <Text style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 1.1, color: C.inkFaint }}>
                  DRAW THE SCENE OF THE CRIME
                </Text>
              </View>
            ) : null}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {COLORS.map((c, i) => (
                <Press
                  key={c}
                  testID={`doodle-color-${i}`}
                  sfx="tap"
                  hapticKind="selection"
                  onPress={() => setColor(c)}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: c,
                    borderWidth: color === c ? 3 : 1.5,
                    borderColor: color === c ? C.butter : C.ink,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {color === c ? (
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c === COLORS[0] ? C.butter : C.paperLight }} />
                  ) : null}
                </Press>
              ))}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              {WIDTHS.map((w, i) => (
                <Press
                  key={w}
                  testID={`doodle-width-${i}`}
                  sfx="tap"
                  hapticKind="selection"
                  onPress={() => setWidth(w)}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    borderWidth: 1.5,
                    borderColor: C.ink,
                    backgroundColor: width === w ? C.butter : C.paperLight,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <View style={{ width: w === 4 ? 6 : w === 8 ? 10 : 16, height: w === 4 ? 6 : w === 8 ? 10 : 16, borderRadius: 10, backgroundColor: C.ink }} />
                </Press>
              ))}
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12 }}>
            <IconButton
              icon="undo"
              size={44}
              onPress={undo}
              bg={total === 0 ? C.paperDeep : C.paperLight}
              color={total === 0 ? C.inkFaint : C.ink}
              testID="doodle-undo"
              accessibilityLabel="Undo stroke"
              sfx={null}
            />
            <IconButton
              icon="trash"
              size={44}
              onPress={clear}
              bg={total === 0 ? C.paperDeep : C.paperLight}
              color={total === 0 ? C.inkFaint : C.ink}
              testID="doodle-clear"
              accessibilityLabel="Clear doodle"
              sfx={null}
            />
            <View style={{ flex: 1 }}>
              <Button label="Add to evidence" variant="primary" size="md" icon="check" onPress={add} sfx={null} disabled={total === 0} testID="doodle-add" />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

async function shrinkOnWeb(uri: string, max = 900, quality = 0.72): Promise<string> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return uri;
  return new Promise((resolve) => {
    try {
      const img = new (window as any).Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, max / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return resolve(uri);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(uri);
        }
      };
      img.onerror = () => resolve(uri);
      img.src = uri;
    } catch {
      resolve(uri);
    }
  });
}

export async function pickEvidencePhoto(): Promise<string | null> {
  try {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm && perm.granted === false && Platform.OS !== 'web') return null;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.5,
      base64: true,
    });
    if (res.canceled) return null;
    const asset = res.assets?.[0];
    if (!asset) return null;
    let dataUri = asset.base64
      ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
      : asset.uri;
    dataUri = await shrinkOnWeb(dataUri);
    return dataUri;
  } catch {
    return null;
  }
}

export function EvidenceItemView({ item, index }: { item: EvidenceItem; index: number }) {
  const letter = String.fromCharCode(65 + (index % 26));
  if (item.kind === 'drawing') {
    return (
      <View style={styles.evidenceBox}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <Pill label={`Exhibit ${letter} · Doodle`} bg={C.butterTint} />
          <Icon name="pen" size={15} color={C.inkSoft} />
        </View>
        <View style={styles.drawingFrame}>
          <DrawingPreview paths={item.paths ?? []} />
        </View>
      </View>
    );
  }
  if (item.kind === 'photo') {
    return (
      <View style={styles.evidenceBox}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <Pill label={`Exhibit ${letter} · Photo`} bg={C.skyTint} />
          <Icon name="camera" size={15} color={C.inkSoft} />
        </View>
        <View style={styles.photoFrame}>
          {item.dataUri ? <Image source={{ uri: item.dataUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : null}
        </View>
      </View>
    );
  }
  return (
    <View style={styles.evidenceBox}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <Pill label={`Exhibit ${letter} · Statement`} bg={C.paperDeep} />
        <Icon name="quote" size={15} color={C.inkSoft} />
      </View>
      <Text style={[T.quote, { fontSize: 15.5, lineHeight: 23, color: C.ink }]}>{item.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 80,
    elevation: 30,
    justifyContent: 'center',
  },
  scrim: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(28,23,18,0.58)',
  },
  sheetWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 24,
  },
  sheet: {
    backgroundColor: C.paperLight,
    borderRadius: 24,
    borderWidth: 2.5,
    borderColor: C.ink,
    padding: 14,
    shadowColor: C.ink,
    shadowOffset: { width: 5, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 16,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  pad: {
    width: '100%',
    aspectRatio: 6 / 5,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: C.ink,
    overflow: 'hidden',
    backgroundColor: '#FFFDF8',
  },
  padHint: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  evidenceBox: {
    backgroundColor: C.card,
    borderRadius: 16,
    borderWidth: 1.8,
    borderColor: C.ink,
    padding: 12,
    marginBottom: 10,
  },
  drawingFrame: {
    width: '100%',
    aspectRatio: 6 / 5,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: C.ink,
    backgroundColor: '#FFFDF8',
    overflow: 'hidden',
  },
  photoFrame: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: C.ink,
    backgroundColor: C.paperDeep,
    overflow: 'hidden',
  },
});
