import React, { useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { C, F } from '../theme';
import { Point } from '../state/CourtState';
import { tapFeedback } from '../lib/audio';
import { Icon } from './Icon';

export function doodlePath(points: Point[]) { return points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '); }

export function DrawingPreview({ strokes, height = 170, color = C.ink }: { strokes?: Point[][]; height?: number; color?: string }) {
  return <View style={{ height, backgroundColor: '#FFFDF8', borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: C.line }}>
    <Svg width="100%" height="100%" viewBox="0 0 300 180" preserveAspectRatio="xMidYMid meet">
      {[30, 60, 90, 120, 150].map(y => <Path key={y} d={`M0 ${y}H300`} stroke={C.blue} strokeWidth=".6" opacity=".45"/>)}
      {strokes?.map((line, i) => <Path key={i} d={doodlePath(line)} fill="none" stroke={i % 3 === 1 ? C.coral : color} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/>)}
      {!strokes?.length && <><Rect x="125" y="55" width="50" height="65" rx="8" fill="none" stroke={C.line} strokeWidth="3"/><Path d="m115 62 40-35m-20 45 40-35M108 120h85" stroke={C.line} strokeWidth="3" strokeLinecap="round"/></>}
    </Svg>
  </View>;
}

export function Doodle({ strokes, onChange }: { strokes: Point[][]; onChange: (p: Point[][]) => void }) {
  const [box, setBox] = useState({ width: 300, height: 180 });
  const current = useRef<Point[]>([]);
  const strokesRef = useRef(strokes); strokesRef.current = strokes;
  const point = (e: { nativeEvent: { locationX: number; locationY: number } }): Point => ({ x: Math.max(0, Math.min(300, e.nativeEvent.locationX / box.width * 300)), y: Math.max(0, Math.min(180, e.nativeEvent.locationY / box.height * 180)) });
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: e => { current.current = [point(e)]; onChange([...strokesRef.current, current.current]); },
    onPanResponderMove: e => { current.current = [...current.current, point(e)]; onChange([...strokesRef.current.slice(0, -1), current.current]); },
    onPanResponderRelease: () => { current.current = []; },
  })).current;
  return <View>
    <View style={styles.canvas} onLayout={e => setBox({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })} {...pan.panHandlers}>
      <DrawingPreview strokes={strokes} height={180}/><View style={styles.drawHint} pointerEvents="none"><Icon name="pen" size={14} color={C.muted}/><Text style={styles.hintText}>Finger Exhibit A here</Text></View>
    </View>
    <View style={styles.tools}>
      <Text style={styles.toolsLabel}>COURT-ADMISSIBLE CRAYON</Text>
      <Pressable accessibilityLabel="Undo last line" onPress={() => { tapFeedback(); onChange(strokes.slice(0, -1)); }} style={styles.tool}><Text style={styles.toolText}>UNDO</Text></Pressable>
      <Pressable accessibilityLabel="Clear drawing" onPress={() => { tapFeedback(); onChange([]); }} style={styles.tool}><Text style={styles.toolText}>CLEAR</Text></Pressable>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  canvas: { height: 180, borderRadius: 14, overflow: 'hidden', borderWidth: 1.5, borderColor: C.ink, backgroundColor: C.paper2 },
  drawHint: { position: 'absolute', bottom: 9, right: 10, flexDirection: 'row', alignItems: 'center', gap: 5, opacity: .7 },
  hintText: { fontFamily: F.medium, fontSize: 9, color: C.muted },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  toolsLabel: { flex: 1, fontFamily: F.bold, fontSize: 8, letterSpacing: 1, color: C.muted },
  tool: { paddingVertical: 5, paddingHorizontal: 8, borderRadius: 6, backgroundColor: C.paper },
  toolText: { fontFamily: F.bold, fontSize: 9, color: C.ink },
});
