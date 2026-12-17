import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { SketchStamp, SketchStroke } from '../data/types';
import { triggerHaptic } from '../services/haptics';
import { playSound } from '../services/sound';
import { Colors, Fonts, Radii } from '../theme/tokens';

interface SketchCanvasProps {
  strokes: SketchStroke[];
  stamps: SketchStamp[];
  onChange: (strokes: SketchStroke[], stamps: SketchStamp[]) => void;
  height?: number;
}

const PEN_COLORS = [
  { id: 'ink', color: Colors.ink, label: 'Ink', width: 3.5 },
  { id: 'red', color: Colors.crimson, label: 'Crime', width: 4 },
  { id: 'gold', color: '#E0A11B', label: 'Fry', width: 5.5 },
  { id: 'teal', color: Colors.teal, label: 'Note', width: 3.5 },
];

const STAMP_PALETTE: { kind: SketchStamp['kind']; label: string }[] = [
  { kind: 'marker1', label: '#1' },
  { kind: 'circle', label: 'O' },
  { kind: 'fry', label: 'FRY' },
  { kind: 'x', label: 'X' },
];

export function pointsToSvgPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 0.5).toFixed(1)} ${(p.y + 0.5).toFixed(1)}`;
  }
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const mx = ((prev.x + curr.x) / 2).toFixed(1);
    const my = ((prev.y + curr.y) / 2).toFixed(1);
    d += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} ${mx} ${my}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export const renderSketchStampSvg = (stamp: SketchStamp) => {
  switch (stamp.kind) {
    case 'marker1':
      return (
        <G key={stamp.id} transform={`translate(${stamp.x} ${stamp.y})`}>
          <Polygon points="-12,12 12,12 9,-12 -9,-12" fill={Colors.highlighter} stroke={Colors.ink} strokeWidth={2} />
          <SvgText x="0" y="6" textAnchor="middle" fontSize="13" fontWeight="900" fill={Colors.ink}>
            1
          </SvgText>
        </G>
      );
    case 'circle':
      return (
        <Circle
          key={stamp.id}
          cx={stamp.x}
          cy={stamp.y}
          r={22}
          fill="none"
          stroke={Colors.crimson}
          strokeWidth={3.2}
          strokeDasharray="6 4"
        />
      );
    case 'fry':
      return (
        <G key={stamp.id} transform={`translate(${stamp.x} ${stamp.y})`}>
          <Path
            d="M -18 8 Q -6 -10 4 0 Q 14 10 22 -8"
            fill="none"
            stroke={Colors.ink}
            strokeWidth={9}
            strokeLinecap="round"
          />
          <Path
            d="M -18 8 Q -6 -10 4 0 Q 14 10 22 -8"
            fill="none"
            stroke="#F6C84C"
            strokeWidth={5}
            strokeLinecap="round"
          />
        </G>
      );
    case 'x':
      return (
        <G key={stamp.id} transform={`translate(${stamp.x} ${stamp.y})`} stroke={Colors.crimson} strokeWidth={4} strokeLinecap="round">
          <Line x1="-11" y1="-11" x2="11" y2="11" />
          <Line x1="11" y1="-11" x2="-11" y2="11" />
        </G>
      );
    default:
      return null;
  }
};

// Bridge so ?film=1 can draw live strokes onto the mounted SketchCanvas
type FilmDrawBridge = {
  addStroke: (stroke: SketchStroke) => void;
  addStamp: (stamp: SketchStamp) => void;
  getRect: () => { x: number; y: number; width: number; height: number } | null;
};

let activeSketchBridge: FilmDrawBridge | null = null;
export function getActiveSketchBridge(): FilmDrawBridge | null {
  return activeSketchBridge;
}

export const SketchCanvas: React.FC<SketchCanvasProps> = ({
  strokes,
  stamps,
  onChange,
  height = 205,
}) => {
  const [activePenIdx, setActivePenIdx] = useState(0);
  const [activeStamp, setActiveStamp] = useState<SketchStamp['kind'] | null>(null);
  const [draftStroke, setDraftStroke] = useState<SketchStroke | null>(null);
  const canvasSize = useRef({ width: 320, height });
  const padRef = useRef<React.ComponentRef<typeof View> | null>(null);

  const strokesRef = useRef(strokes);
  const stampsRef = useRef(stamps);
  strokesRef.current = strokes;
  stampsRef.current = stamps;

  const activePenRef = useRef(PEN_COLORS[0]);
  activePenRef.current = PEN_COLORS[activePenIdx];
  const activeStampRef = useRef(activeStamp);
  activeStampRef.current = activeStamp;
  const draftRef = useRef<SketchStroke | null>(null);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    activeSketchBridge = {
      addStroke: (stroke) => {
        const next = [...strokesRef.current, stroke];
        strokesRef.current = next;
        onChangeRef.current(next, stampsRef.current);
      },
      addStamp: (stamp) => {
        const next = [...stampsRef.current, stamp];
        stampsRef.current = next;
        onChangeRef.current(strokesRef.current, next);
      },
      getRect: () => {
        if (typeof document === 'undefined') return null;
        const el = document.querySelector('[data-testid="sketch-pad"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left, y: r.top, width: r.width, height: r.height };
      },
    };
    return () => {
      activeSketchBridge = null;
    };
  }, []);

  const clampPt = useCallback((x: number, y: number) => {
    const w = canvasSize.current.width || 320;
    const h = canvasSize.current.height || height;
    // Normalize to 320 x 205 viewBox coordinates so sketches scale cleanly everywhere!
    const nx = Math.max(4, Math.min(316, (x / w) * 320));
    const ny = Math.max(4, Math.min(201, (y / h) * 205));
    return { x: nx, y: ny };
  }, [height]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        const pt = clampPt(locationX, locationY);

        if (activeStampRef.current) {
          playSound('stamp', 0.6);
          triggerHaptic('medium');
          const nextStamp: SketchStamp = {
            id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: activeStampRef.current,
            x: pt.x,
            y: pt.y,
          };
          onChangeRef.current(strokesRef.current, [...stampsRef.current, nextStamp]);
          return;
        }

        const pen = activePenRef.current;
        const stroke: SketchStroke = {
          color: pen.color,
          width: pen.width,
          points: [pt],
        };
        draftRef.current = stroke;
        setDraftStroke(stroke);
      },
      onPanResponderMove: (evt) => {
        if (activeStampRef.current || !draftRef.current) return;
        const { locationX, locationY } = evt.nativeEvent;
        const pt = clampPt(locationX, locationY);
        const pts = draftRef.current.points;
        const last = pts[pts.length - 1];
        if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 2.2) return;
        const updated: SketchStroke = {
          ...draftRef.current,
          points: [...pts, pt],
        };
        draftRef.current = updated;
        setDraftStroke(updated);
      },
      onPanResponderRelease: () => {
        if (draftRef.current) {
          const committed = draftRef.current;
          draftRef.current = null;
          setDraftStroke(null);
          onChangeRef.current([...strokesRef.current, committed], stampsRef.current);
        }
      },
      onPanResponderTerminate: () => {
        if (draftRef.current) {
          const committed = draftRef.current;
          draftRef.current = null;
          setDraftStroke(null);
          onChangeRef.current([...strokesRef.current, committed], stampsRef.current);
        }
      },
    })
  ).current;

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height: h } = e.nativeEvent.layout;
    if (width > 0 && h > 0) {
      canvasSize.current = { width, height: h };
    }
  };

  const handleUndo = () => {
    playSound('tap');
    triggerHaptic('light');
    if (stamps.length > 0 && (strokes.length === 0 || activeStamp)) {
      onChange(strokes, stamps.slice(0, -1));
    } else if (strokes.length > 0) {
      onChange(strokes.slice(0, -1), stamps);
    } else if (stamps.length > 0) {
      onChange(strokes, stamps.slice(0, -1));
    }
  };

  const handleClear = () => {
    playSound('paper');
    triggerHaptic('medium');
    onChange([], []);
  };

  const isEmpty = strokes.length === 0 && stamps.length === 0 && !draftStroke;

  return (
    <View style={styles.container}>
      {/* Drawing Surface */}
      <View
        ref={padRef}
        testID="sketch-pad"
        onLayout={handleLayout}
        style={[styles.pad, { height }]}
        {...panResponder.panHandlers}
      >
        <Svg width="100%" height="100%" viewBox="0 0 320 205" preserveAspectRatio="none">
          {/* Forensic graph grid lines */}
          <Rect width="320" height="205" fill="#FDFBF4" />
          {[32, 64, 96, 128, 160, 192, 224, 256, 288].map((x) => (
            <Line key={`vx-${x}`} x1={x} y1={0} x2={x} y2={205} stroke="#DCE5EA" strokeWidth={0.9} />
          ))}
          {[34, 68, 102, 136, 170].map((y) => (
            <Line key={`hy-${y}`} x1={0} y1={y} x2={320} y2={y} stroke="#DCE5EA" strokeWidth={0.9} />
          ))}

          {/* Committed strokes */}
          {strokes.map((s, idx) => (
            <Path
              key={`st-${idx}`}
              d={pointsToSvgPath(s.points)}
              fill="none"
              stroke={s.color}
              strokeWidth={s.width}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* Live in-progress stroke */}
          {draftStroke && (
            <Path
              d={pointsToSvgPath(draftStroke.points)}
              fill="none"
              stroke={draftStroke.color}
              strokeWidth={draftStroke.width}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Stamps */}
          {stamps.map((st) => renderSketchStampSvg(st))}
        </Svg>

        {isEmpty && (
          <View pointerEvents="none" style={styles.placeholder}>
            <Text style={styles.placeholderTitle}>DRAW THE CRIME SCENE</Text>
            <Text style={styles.placeholderSub}>
              Sketch the stolen fry, drop a #1 marker, point fingers
            </Text>
          </View>
        )}

        <View pointerEvents="none" style={styles.cornerTag}>
          <Text style={styles.cornerTagText}>EXHIBIT A • SKETCH</Text>
        </View>
      </View>

      {/* Tool Strip */}
      <View style={styles.toolbar}>
        <View style={styles.toolGroup}>
          {PEN_COLORS.map((p, idx) => {
            const active = activeStamp === null && activePenIdx === idx;
            return (
              <Pressable
                key={p.id}
                onPress={() => {
                  playSound('tap');
                  setActiveStamp(null);
                  setActivePenIdx(idx);
                }}
                style={[styles.colorDotWrap, active && styles.toolActive]}
              >
                <View style={[styles.colorDot, { backgroundColor: p.color }]} />
              </Pressable>
            );
          })}
        </View>

        <View style={styles.divider} />

        <View style={styles.toolGroup}>
          {STAMP_PALETTE.map((st) => {
            const active = activeStamp === st.kind;
            return (
              <Pressable
                key={st.kind}
                onPress={() => {
                  playSound('tap');
                  setActiveStamp(active ? null : st.kind);
                }}
                style={[styles.stampChip, active && styles.stampChipActive]}
              >
                <Text style={[styles.stampChipText, active && styles.stampChipTextActive]}>
                  {st.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.actionGroup}>
          <Pressable onPress={handleUndo} style={styles.miniBtn}>
            <Text style={styles.miniBtnText}>Undo</Text>
          </Pressable>
          <Pressable onPress={handleClear} style={styles.miniBtn}>
            <Text style={styles.miniBtnText}>Clear</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  pad: {
    width: '100%',
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.ink,
    overflow: 'hidden',
    backgroundColor: '#FDFBF4',
    position: 'relative',
    // Prevent scroll fighting while finger-sketching on web touch
    // @ts-ignore web style
    touchAction: 'none',
  },
  placeholder: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  placeholderTitle: {
    fontFamily: Fonts.monoBold,
    fontSize: 13,
    color: Colors.inkMuted,
    letterSpacing: 1.2,
  },
  placeholderSub: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    color: Colors.inkMuted,
    textAlign: 'center',
    marginTop: 4,
  },
  cornerTag: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: Colors.highlighter,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  cornerTagText: {
    fontFamily: Fonts.monoBold,
    fontSize: 9,
    color: Colors.ink,
    letterSpacing: 0.8,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  toolGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  colorDotWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.borderSoft,
    backgroundColor: Colors.paperWhite,
  },
  toolActive: {
    borderColor: Colors.ink,
    borderWidth: 2.5,
    backgroundColor: Colors.highlighterSoft,
  },
  colorDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  divider: {
    width: 1,
    height: 20,
    backgroundColor: Colors.borderSoft,
  },
  stampChip: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    backgroundColor: Colors.paperWhite,
  },
  stampChipActive: {
    backgroundColor: Colors.crimson,
  },
  stampChipText: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.ink,
  },
  stampChipTextActive: {
    color: Colors.paperWhite,
  },
  actionGroup: {
    flexDirection: 'row',
    gap: 5,
  },
  miniBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: Colors.parchmentWarm,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
  },
  miniBtnText: {
    fontFamily: Fonts.mono,
    fontSize: 10,
    color: Colors.inkSoft,
  },
});
