// Game-show furniture: confetti, spotlights, the sentence wheel, vote cards.
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, G, Path, Polygon, Text as SvgText } from 'react-native-svg';

import { sfx } from '@/audio/sfx';
import { mulberry32 } from '@/engine/rng';
import type { PersonId, Vote } from '@/engine/types';
import type { SentenceDef } from '@/engine/types';
import { FaceOf } from './CaseBits';
import { haptic } from './feedback';
import { ND, Txt } from './kit';
import { C, F } from './theme';

// ---------------------------------------------------------------------------------------------
// Confetti (optionally made of fries)

export function Confetti({ count = 70, width, height, fries, burstKey, originY = 0.42, colors }: { count?: number; width: number; height: number; fries?: boolean; burstKey: number; originY?: number; colors?: string[] }) {
  const t = useRef(new Animated.Value(0)).current;
  const pieces = useMemo(() => {
    const r = mulberry32(burstKey * 977 + 3);
    const pal = colors ?? [C.red, C.mustard, C.green, C.blue, C.pink, C.card];
    return Array.from({ length: count }, (_, i) => {
      const ang = -Math.PI / 2 + (r() - 0.5) * Math.PI * 1.25;
      const sp = 0.55 + r() * 0.75;
      const vx = Math.cos(ang) * sp * width * 0.9;
      const vy = Math.sin(ang) * sp * height * 0.75;
      const isFry = fries && i % 3 === 0;
      return {
        vx,
        vy,
        rot: (r() - 0.5) * 1080,
        color: isFry ? '#F7C948' : pal[Math.floor(r() * pal.length)],
        w: isFry ? 6 : 6 + r() * 7,
        h: isFry ? 22 + r() * 10 : 8 + r() * 10,
        round: !isFry && r() < 0.3,
        delay: r() * 0.08,
      };
    });
  }, [burstKey, count, width, height, fries, colors]);
  useEffect(() => {
    if (!burstKey) return;
    t.setValue(0);
    Animated.timing(t, { toValue: 1, duration: 2600, easing: Easing.linear, useNativeDriver: ND }).start();
  }, [burstKey, t]);
  if (!burstKey) return null;
  const ox = width / 2;
  const oy = height * originY;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden' }}>
      {pieces.map((p, i) => {
        const steps = [0, 0.15, 0.35, 0.6, 1];
        const g = height * 1.6; // gravity
        const xs = steps.map((s) => ox + p.vx * Math.min(1, s * 2.2) * (1 - s * 0.25));
        const ys = steps.map((s) => oy + p.vy * Math.min(1, s * 2.4) + g * s * s);
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: p.w,
              height: p.h,
              borderRadius: p.round ? p.w : 1.5,
              backgroundColor: p.color,
              borderWidth: 1.5,
              borderColor: C.ink,
              opacity: t.interpolate({ inputRange: [0, 0.02, 0.85, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: t.interpolate({ inputRange: steps, outputRange: xs }) },
                { translateY: t.interpolate({ inputRange: steps, outputRange: ys }) },
                { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.rot}deg`] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------
// Sweeping spotlights

export function Spotlights({ width, height, color = '#FFF6D8' }: { width: number; height: number; color?: string }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(a, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
        Animated.timing(a, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
      ]),
    );
    l.start();
    return () => l.stop();
  }, [a]);
  const beam = (side: 1 | -1) => (
    <Animated.View
      style={{
        position: 'absolute',
        left: side === -1 ? -width * 0.35 : width * 0.35,
        top: -height * 0.05,
        width: width,
        height: height * 1.1,
        opacity: 0.16,
        transform: [
          { translateY: -height * 0.5 },
          { rotate: a.interpolate({ inputRange: [0, 1], outputRange: side === -1 ? ['-22deg', '14deg'] : ['20deg', '-16deg'] }) },
          { translateY: height * 0.5 },
        ],
      }}>
      <Svg width={width} height={height * 1.1} viewBox="0 0 100 110" preserveAspectRatio="none">
        <Polygon points="48,0 52,0 85,110 15,110" fill={color} />
      </Svg>
    </Animated.View>
  );
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden' }}>
      {beam(-1)}
      {beam(1)}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------
// A juror's vote card that flips

export function VoteCard({ who, vote, flipped, w }: { who: PersonId; vote: Vote; flipped: boolean; w: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (flipped) Animated.spring(a, { toValue: 1, useNativeDriver: ND, speed: 12, bounciness: 9 }).start();
  }, [flipped, a]);
  const h = w * 1.42;
  const front = a.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [0, 0, 1, 1] });
  const back = a.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [1, 1, 0, 0] });
  const scaleX = a.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.02, 1] });
  const lift = a.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -18, 0] });
  const g = vote === 'guilty';
  return (
    <Animated.View style={{ width: w, height: h, transform: [{ translateY: lift }, { scaleX }] }}>
      <Animated.View style={{ position: 'absolute', width: w, height: h, opacity: back, borderRadius: 12, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.mustard, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: w - 14, height: h - 14, borderRadius: 8, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
          <Txt v="display" size={w * 0.38}>
            ?
          </Txt>
        </View>
      </Animated.View>
      <Animated.View style={{ position: 'absolute', width: w, height: h, opacity: front, borderRadius: 12, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.card, alignItems: 'center', overflow: 'hidden' }}>
        <View style={{ marginTop: 6 }}>
          <FaceOf id={who} size={w * 0.8} mood={g ? 'angry' : 'happy'} />
        </View>
        <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: g ? C.red : C.green, borderTopWidth: 2.5, borderColor: C.ink, paddingVertical: 4, alignItems: 'center' }}>
          <Txt v="display" size={Math.min(14, w * 0.19)} color={C.white} center lh={Math.min(15, w * 0.2)}>
            {g ? 'GUILTY' : 'NOT\nGUILTY'}
          </Txt>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------------------------
// The sentence wheel

const SEG_COLORS = [C.red, C.mustard, C.card, C.blue, C.pink, C.green];
const SEG_TEXT = [C.white, C.ink, C.ink, C.white, C.ink, C.white];

function slicePath(cx: number, cy: number, r: number, a0: number, a1: number) {
  const x0 = cx + r * Math.cos(a0);
  const y0 = cy + r * Math.sin(a0);
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy + r * Math.sin(a1);
  return `M${cx} ${cy}L${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}Z`;
}

export function SentenceWheel({ options, land, size, spinKey, onLanded }: { options: SentenceDef[]; land: number; size: number; spinKey: number; onLanded: () => void }) {
  const rot = useRef(new Animated.Value(0)).current;
  const n = options.length;
  const seg = 360 / n;
  const lastSeg = useRef(0);
  useEffect(() => {
    if (!spinKey) return;
    // segment i is centred at angle i*seg (0 = top). To land i under the pointer, rotate by -i*seg.
    const jitter = (spinKey * 37) % (seg * 0.5) - seg * 0.25;
    const target = 360 * 5 + (360 - land * seg) + jitter;
    rot.setValue(0);
    lastSeg.current = 0;
    const id = rot.addListener(({ value }) => {
      const s = Math.floor((value + seg / 2) / seg);
      if (s !== lastSeg.current) {
        lastSeg.current = s;
        sfx('wheel_tick', { volume: 0.7 });
        haptic('select');
      }
    });
    Animated.timing(rot, { toValue: target, duration: 3500, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(() => {
      rot.removeListener(id);
      onLanded();
    });
    return () => rot.removeListener(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinKey]);
  const r = size / 2;
  return (
    <View style={{ width: size, height: size + 20, alignItems: 'center' }}>
      <Animated.View style={{ width: size, height: size, marginTop: 14, transform: [{ rotate: rot.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }) }] }}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Circle cx={r} cy={r} r={r - 2} fill={C.ink} />
          {options.map((o, i) => {
            const a0 = ((i * seg - seg / 2 - 90) * Math.PI) / 180;
            const a1 = ((i * seg + seg / 2 - 90) * Math.PI) / 180;
            return (
              <G key={o.id + i}>
                <Path d={slicePath(r, r, r - 6, a0, a1)} fill={SEG_COLORS[i % SEG_COLORS.length]} stroke={C.ink} strokeWidth={3} />
                <G transform={`rotate(${i * seg} ${r} ${r})`}>
                  <SvgText
                    x={r}
                    y={r * 0.22}
                    fill={SEG_TEXT[i % SEG_TEXT.length]}
                    fontSize={Math.max(10, size * 0.038)}
                    fontFamily={F.uiBlack}
                    fontWeight="800"
                    textAnchor="middle">
                    {wrap(o.short)[0]}
                  </SvgText>
                  <SvgText
                    x={r}
                    y={r * 0.22 + size * 0.045}
                    fill={SEG_TEXT[i % SEG_TEXT.length]}
                    fontSize={Math.max(10, size * 0.038)}
                    fontFamily={F.uiBlack}
                    fontWeight="800"
                    textAnchor="middle">
                    {wrap(o.short)[1]}
                  </SvgText>
                </G>
              </G>
            );
          })}
          <Circle cx={r} cy={r} r={r * 0.16} fill={C.mustard} stroke={C.ink} strokeWidth={4} />
          <Circle cx={r} cy={r} r={r * 0.05} fill={C.ink} />
        </Svg>
      </Animated.View>
      {/* pointer */}
      <View style={{ position: 'absolute', top: 0, alignItems: 'center' }}>
        <Svg width={40} height={44} viewBox="0 0 40 44">
          <Path d="M4 4 L36 4 L20 40 Z" fill={C.card} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
        </Svg>
      </View>
    </View>
  );
}

function wrap(s: string): [string, string] {
  if (s.length <= 12) return [s, ''];
  const words = s.split(' ');
  let a = '';
  let i = 0;
  while (i < words.length && (a + ' ' + words[i]).trim().length <= 13) {
    a = (a + ' ' + words[i]).trim();
    i++;
  }
  if (!a) return [s.slice(0, 12), s.slice(12)];
  return [a, words.slice(i).join(' ')];
}

export { React };
