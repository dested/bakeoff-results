import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path, Ellipse, Rect } from 'react-native-svg';
import { person } from '../data/court';
import { C } from '../theme';

export function Avatar({ id, size = 52, ring = false }: { id: string; size?: number; ring?: boolean }) {
  const p = person(id);
  const f = p.face;
  const hairBack = ['long', 'waves', 'bob'].includes(f.style);
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: p.color, borderWidth: ring ? 2 : 1.5, borderColor: ring ? C.paper2 : C.ink, overflow: 'hidden' }}>
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx="50" cy="50" r="50" fill={p.color}/>
      <Path d="M5 105c3-28 21-37 45-37s42 9 45 37" fill={C.ink}/>
      <Path d="M24 105c2-23 10-32 26-32s25 9 27 32" fill={p.ink} opacity=".22"/>
      {hairBack && <Path d={f.style === 'bob' ? 'M23 27Q50 2 77 27L79 72 63 77H35L20 69Z' : 'M20 29Q50 0 80 29L85 89 63 84H35L15 90Z'} fill={f.hair}/>}
      {f.style === 'afro' && <Path d="M18 43Q7 28 24 22Q20 5 38 11Q50-2 61 11Q80 5 77 22Q95 31 80 47L74 59H25Z" fill={f.hair}/>}
      {f.style === 'buns' && <><Circle cx="24" cy="25" r="15" fill={f.hair}/><Circle cx="76" cy="25" r="15" fill={f.hair}/></>}
      <Rect x="43" y="60" width="14" height="18" rx="6" fill={f.skin}/>
      <Ellipse cx="50" cy="46" rx="26" ry="30" fill={f.skin}/>
      <Ellipse cx="25" cy="48" rx="5" ry="8" fill={f.skin}/><Ellipse cx="75" cy="48" rx="5" ry="8" fill={f.skin}/>
      {f.style === 'crop' && <Path d="M25 39Q22 10 49 13Q78 9 76 39Q62 31 55 20Q43 35 25 39" fill={f.hair}/>}
      {f.style === 'short' && <Path d="M24 38Q20 10 48 13Q78 9 77 41L69 29Q44 34 30 24Z" fill={f.hair}/>}
      {f.style === 'curls' && <Path d="M23 43Q9 33 25 25Q15 10 34 15Q42 2 53 13Q69 3 73 18Q91 19 78 36L75 47 68 29Q47 36 29 28Z" fill={f.hair}/>}
      {(f.style === 'long' || f.style === 'bob') && <Path d="M24 45Q17 8 50 12Q82 8 77 44L69 29Q48 31 35 20L27 49Z" fill={f.hair}/>}
      {f.style === 'waves' && <Path d="M22 47Q12 28 28 21Q27 5 45 13Q63 2 76 18Q90 30 77 49L70 31Q60 34 52 22Q43 36 29 29Z" fill={f.hair}/>}
      {f.style === 'swoop' && <Path d="M23 44Q16 10 50 13Q78 7 79 39Q62 17 29 34L27 48Z" fill={f.hair}/>}
      {f.style === 'buns' && <Path d="M24 42Q19 13 50 16Q81 13 76 43Q56 25 28 36Z" fill={f.hair}/>}
      <Path d="M34 45q5-3 10 0M56 45q5-3 10 0" fill="none" stroke={f.hair} strokeWidth="2.2" strokeLinecap="round"/>
      <Ellipse cx="39" cy="49" rx="2.2" ry="2.8" fill={C.ink}/><Ellipse cx="61" cy="49" rx="2.2" ry="2.8" fill={C.ink}/>
      <Path d="M49 50l-2 7 5 1" fill="none" stroke={p.ink} strokeWidth="1.5" strokeLinecap="round" opacity=".55"/>
      <Path d={f.facialHair ? 'M36 59Q50 77 65 58Q60 76 49 75Q38 73 36 59' : 'M42 62q8 7 16 0'} fill={f.facialHair ? f.hair : 'none'} stroke={f.facialHair ? f.hair : p.ink} strokeWidth="2" strokeLinecap="round"/>
      {f.freckles && <><Circle cx="32" cy="56" r="1" fill={p.ink} opacity=".45"/><Circle cx="36" cy="57" r="1" fill={p.ink} opacity=".45"/><Circle cx="65" cy="56" r="1" fill={p.ink} opacity=".45"/></>}
      {f.glasses && <><Rect x="29" y="42" width="19" height="15" rx="6" fill="none" stroke={C.ink} strokeWidth="2.5"/><Rect x="52" y="42" width="19" height="15" rx="6" fill="none" stroke={C.ink} strokeWidth="2.5"/><Path d="M48 47h4M28 46l-4-2M72 46l4-2" stroke={C.ink} strokeWidth="2.5"/></>}
      {f.earrings && <><Circle cx="24" cy="57" r="3" fill={C.gold} stroke={C.ink} strokeWidth="1"/><Circle cx="76" cy="57" r="3" fill={C.gold} stroke={C.ink} strokeWidth="1"/></>}
    </Svg>
  </View>;
}
