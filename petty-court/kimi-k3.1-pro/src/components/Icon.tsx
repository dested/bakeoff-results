import React from 'react';
import Svg, { Path, Circle, Rect, Line, Polyline } from 'react-native-svg';
import { C } from '../theme';

export type IconName = 'scales' | 'plus' | 'arrow' | 'back' | 'home' | 'record' | 'gavel' | 'sound' | 'mute' | 'shield' | 'camera' | 'pen' | 'quote' | 'check' | 'close' | 'share' | 'spark' | 'clock' | 'chevron' | 'fries' | 'charger' | 'hoodie' | 'message' | 'seat' | 'music' | 'snack' | 'photo' | 'download' | 'balance';

export function Icon({ name, size = 24, color = C.ink, strokeWidth = 2 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const common = { fill: 'none', stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return <Svg width={size} height={size} viewBox="0 0 24 24">
    {name === 'scales' && <><Path d="M12 3v17M5 6h14M7 6l-4 7h8L7 6Zm10 0-4 7h8l-4-7ZM8 21h8" {...common}/><Path d="M3 13c.5 3 7.5 3 8 0M13 13c.5 3 7.5 3 8 0" {...common}/></>}
    {name === 'plus' && <Path d="M12 5v14M5 12h14" {...common}/>} 
    {name === 'arrow' && <Path d="M5 12h14m-5-5 5 5-5 5" {...common}/>} 
    {name === 'back' && <Path d="M19 12H5m5-5-5 5 5 5" {...common}/>} 
    {name === 'chevron' && <Path d="m9 5 7 7-7 7" {...common}/>} 
    {name === 'home' && <><Path d="m3 11 9-8 9 8v9H3z" {...common}/><Path d="M9 20v-6h6v6" {...common}/></>}
    {name === 'record' && <><Rect x="4" y="3" width="16" height="18" rx="2" {...common}/><Path d="M8 8h8M8 12h8M8 16h5" {...common}/></>}
    {name === 'gavel' && <><Path d="m14 4 6 6M11 7l6 6M4 21l9-9M3 16l5 5M12 3l3-1 7 7-1 3z" {...common}/><Path d="M3 21h9" {...common}/></>}
    {(name === 'sound' || name === 'mute') && <><Path d="M4 9v6h4l5 4V5L8 9H4Z" {...common}/>{name === 'sound' ? <><Path d="M16 9c1.5 1.7 1.5 4.3 0 6M19 6c3.4 3.3 3.4 8.7 0 12" {...common}/></> : <Path d="m17 9 5 5m0-5-5 5" {...common}/>}</>}
    {name === 'shield' && <><Path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" {...common}/><Path d="m8.5 12 2.2 2.2 4.8-5" {...common}/></>}
    {name === 'camera' && <><Path d="M4 7h4l2-3h4l2 3h4v13H4z" {...common}/><Circle cx="12" cy="13" r="4" {...common}/></>}
    {name === 'photo' && <><Rect x="3" y="4" width="18" height="16" rx="2" {...common}/><Circle cx="9" cy="9" r="2" {...common}/><Path d="m4 18 5-5 3 3 3-4 5 6" {...common}/></>}
    {name === 'pen' && <><Path d="m4 20 4-1 12-12-3-3L5 16zM14 7l3 3" {...common}/></>}
    {name === 'quote' && <><Path d="M5 5h6v6c0 4-2 6-5 7M14 5h6v6c0 4-2 6-5 7" {...common}/></>}
    {name === 'check' && <Polyline points="4,12 9,17 20,6" {...common}/>} 
    {name === 'close' && <Path d="m6 6 12 12M18 6 6 18" {...common}/>} 
    {name === 'share' && <><Circle cx="18" cy="5" r="2.5" {...common}/><Circle cx="6" cy="12" r="2.5" {...common}/><Circle cx="18" cy="19" r="2.5" {...common}/><Path d="m8.3 10.8 7.4-4.5M8.3 13.2l7.4 4.5" {...common}/></>}
    {name === 'download' && <><Path d="M12 3v12m-5-5 5 5 5-5M4 20h16" {...common}/></>}
    {name === 'spark' && <><Path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z" {...common}/><Path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" {...common}/></>}
    {name === 'clock' && <><Circle cx="12" cy="12" r="9" {...common}/><Path d="M12 7v5l4 2" {...common}/></>}
    {name === 'fries' && <><Path d="m7 10-1-7M11 9V2M15 10l1-7M18 11l2-6" {...common}/><Path d="m5 9 2 12h10l2-12zM8 15h8" {...common}/></>}
    {name === 'charger' && <><Rect x="5" y="8" width="12" height="10" rx="3" {...common}/><Path d="M8 8V4M14 8V4M17 13h4v5l-3 3M8 21h6" {...common}/></>}
    {name === 'hoodie' && <><Path d="m8 5-5 4 3 5 2-2v9h8v-9l2 2 3-5-5-4c0 4-8 4-8 0Z" {...common}/><Path d="M10 15h4" {...common}/></>}
    {name === 'message' && <><Path d="M4 4h16v13H9l-5 4z" {...common}/><Path d="M8 9h8M8 13h5" {...common}/></>}
    {name === 'seat' && <><Path d="M6 4v10h12V4M4 12h16v5H4zM6 17v4M18 17v4" {...common}/></>}
    {name === 'music' && <><Path d="M9 18V5l11-2v13M9 9l11-2" {...common}/><Circle cx="6" cy="18" r="3" {...common}/><Circle cx="17" cy="16" r="3" {...common}/></>}
    {name === 'snack' && <><Path d="m5 4 14 2-2 15-12-2z" {...common}/><Path d="m7 9 3 2 3-2 3 2M8 15h7" {...common}/></>}
    {name === 'balance' && <Path d="M4 17h16M7 17V7h10v10M9 7V4h6v3M9 11h6" {...common}/>} 
  </Svg>;
}
