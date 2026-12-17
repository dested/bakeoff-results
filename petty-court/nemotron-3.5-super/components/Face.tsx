import { Platform, StyleSheet, View, ViewProps } from 'react-native';
import React from 'react';
import { buildDescriptor, makeFace, Friend } from '../lib/friends';
import Svg, { Circle, Rect, Ellipse, Path, Line } from 'react-native-svg';

type Props = {
  friend?: Friend;
  xml?: string;
  width: number;
  height: number;
  style?: any;
} & ViewProps;

function partToElement(p: any, i: number) {
  switch (p.kind) {
    case 'circle':
      return <Circle key={i} cx={p.cx} cy={p.cy} r={p.r} fill={p.fill} stroke={p.stroke} strokeWidth={p.stroke ? 2 : 0} />;
    case 'rect':
      return <Rect key={i} x={p.x} y={p.y} width={p.w} height={p.h} fill={p.fill} rx={p.rx} />;
    case 'ellipse':
      return <Ellipse key={i} cx={p.cx} cy={p.cy} rx={p.rx} ry={p.ry} fill={p.fill} />;
    case 'path':
      return <Path key={i} d={p.d} fill={p.stroke ? 'none' : p.fill} stroke={p.stroke} strokeWidth={p.sw ?? 2} strokeLinecap="round" strokeLinejoin="round" />;
    case 'line':
      return <Line key={i} x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} stroke={p.stroke} strokeWidth={p.sw ?? 2} strokeLinecap="round" />;
  }
  return null;
}

export function Face({ friend, xml, width, height, style, ...rest }: Props) {
  if (Platform.OS === 'web') {
    const svg = xml || (friend ? makeFace(friend) : '');
    const inner = svg.replace(/<svg[^>]*>/, `<svg width="100%" height="100%" viewBox="0 0 140 140">`);
    return (
      <View style={[styles.host, style]} {...(rest as any)}>
        {/* eslint-disable-next-line react-no-dangerous-html */}
        <View style={styles.svgFill} {...({ dangerouslySetInnerHTML: { __html: inner } } as any)} />
      </View>
    );
  }
  return (
    <Svg width={width} height={height} style={style} {...(rest as any)}>
      {friend ? buildDescriptor(friend).map(partToElement) : null}
    </Svg>
  );
}

const styles = StyleSheet.create({
  host: { width: 1, height: 1 },
  svgFill: { width: '100%', height: '100%' },
});
