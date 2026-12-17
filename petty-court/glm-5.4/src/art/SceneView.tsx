import React, { memo } from 'react';
import { Image, Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { fonts } from '../theme';
import { strokesToPaths, type Op, type Scene } from './scene';

const WEIGHT: Record<string, string> = {
  sansMedium: '500',
  sansBold: '700',
  monoBold: '700',
};

function Shape({ op }: { op: Op }) {
  switch (op.k) {
    case 'rect':
      return <Rect x={op.x} y={op.y} width={op.w} height={op.h} rx={op.r ?? 0} ry={op.r ?? 0} fill={op.fill ?? 'none'} stroke={op.stroke} strokeWidth={op.stroke ? op.sw ?? 1 : 0} strokeDasharray={op.dash ? `${op.dash} ${op.dash}` : undefined} />;
    case 'circle':
      return <Circle cx={op.cx} cy={op.cy} r={op.r} fill={op.fill ?? 'none'} stroke={op.stroke} strokeWidth={op.stroke ? op.sw ?? 1 : 0} />;
    case 'ellipse':
      return <Ellipse cx={op.cx} cy={op.cy} rx={op.rx} ry={op.ry} fill={op.fill ?? 'none'} stroke={op.stroke} strokeWidth={op.stroke ? op.sw ?? 1 : 0} />;
    case 'path':
      return (
        <Path
          d={op.d}
          fill={op.fill && op.fill !== 'none' ? op.fill : 'none'}
          stroke={op.stroke}
          strokeWidth={op.stroke ? op.sw ?? 1 : 0}
          strokeLinecap={op.cap ?? 'round'}
          strokeLinejoin={op.join ?? 'round'}
          strokeDasharray={op.dash ? `${op.dash} ${op.dash}` : undefined}
          opacity={op.opacity ?? 1}
        />
      );
    case 'draw':
      return (
        <>
          {op.bg ? <Rect x={op.x} y={op.y} width={op.w} height={op.h} rx={op.r ?? 0} fill={op.bg} /> : null}
          {strokesToPaths(op.strokes, op.x, op.y, op.w, op.h).map((s, i) => (
            <Path key={i} d={s.d} fill="none" stroke={s.stroke} strokeWidth={s.sw} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </>
      );
    default:
      return null;
  }
}

function TextOp({ op }: { op: Extract<Op, { k: 'text' }> }) {
  const lh = op.size * 1.15;
  const top = op.y - op.size * 0.8 - (lh - op.size) / 2;
  const tx = op.align === 'center' ? '-50%' : op.align === 'right' ? '-100%' : '0%';
  return (
    <Text
      style={[
        styles.t,
        {
          left: op.x,
          top,
          fontFamily: fonts[op.font],
          fontSize: op.size,
          lineHeight: lh,
          color: op.color,
          letterSpacing: op.ls ?? 0,
          opacity: op.opacity ?? 1,
          fontStyle: op.italic ? 'italic' : 'normal',
          transform: [{ translateX: tx as `${number}%` }, op.rot ? { rotate: `${op.rot}deg` } : { rotate: '0deg' }],
        },
      ]}
      numberOfLines={1}
      allowFontScaling={false}
    >
      {op.text}
    </Text>
  );
}

export const SceneView = memo(function SceneView({ scene, style, testID }: { scene: Scene; style?: StyleProp<ViewStyle>; testID?: string }) {
  const shapes = scene.ops.filter((o) => o.k !== 'text' && o.k !== 'image');
  const texts = scene.ops.filter((o) => o.k === 'text') as Extract<Op, { k: 'text' }>[];
  const images = scene.ops.filter((o) => o.k === 'image') as Extract<Op, { k: 'image' }>[];
  return (
    <View style={[{ width: scene.w, height: scene.h, overflow: 'hidden', backgroundColor: scene.bg ?? 'transparent' }, style]} testID={testID} collapsable={false}>
      <Svg width={scene.w} height={scene.h} viewBox={`0 0 ${scene.w} ${scene.h}`} style={StyleSheet.absoluteFill}>
        {shapes.map((o, i) => (
          <Shape key={i} op={o} />
        ))}
      </Svg>
      {images.map((img, i) => (
        <Image
          key={i}
          source={{ uri: img.src }}
          style={{ position: 'absolute', left: img.x, top: img.y, width: img.w, height: img.h, borderRadius: img.r ?? 0 }}
          resizeMode="cover"
        />
      ))}
      {texts.map((t, i) => (
        <TextOp key={i} op={t} />
      ))}
    </View>
  );
});

/** Renders a face-sized scene for quick previews */
export function toDataUriSvg(_scene: Scene): string {
  if (Platform.OS !== 'web') return '';
  return '';
}
