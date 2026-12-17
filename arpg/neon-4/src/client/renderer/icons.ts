// Crisp procedural inline SVG icons for skills, classes, equipment slots, and buffs (zero external assets!)

const ICON_PATHS: Record<string, { color: string; bg: string; svg: string }> = {
  // Ironbound
  cleave: {
    color: '#ffb966',
    bg: '#381e12',
    svg: '<path d="M10 38 L34 10 L39 14 L15 41 Z" fill="currentColor"/><path d="M8 22 C18 8 34 8 40 24" stroke="#ff7426" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
  },
  bash: {
    color: '#ffd67a',
    bg: '#362410',
    svg: '<path d="M24 7 L38 13 V25 C38 33 31 39 24 42 C17 39 10 33 10 25 V13 Z" fill="currentColor" opacity="0.9"/><path d="M24 12 V36 M15 22 H33" stroke="#362410" stroke-width="3"/>',
  },
  whirlwind: {
    color: '#ff9642',
    bg: '#381712',
    svg: '<path d="M24 9 A15 15 0 1 1 10 28" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M24 15 A9 9 0 1 0 33 24" stroke="#ffe19e" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="24" cy="24" r="3" fill="#fff"/>',
  },
  leap: {
    color: '#ff7034',
    bg: '#3b150e',
    svg: '<path d="M10 35 Q22 6 36 29" stroke="currentColor" stroke-width="3.5" fill="none" stroke-dasharray="4 2"/><path d="M26 36 L36 30 L42 38 Z" fill="#ffd26b"/><ellipse cx="34" cy="37" rx="10" ry="3.5" stroke="#ff9642" stroke-width="2" fill="none"/>',
  },
  banner: {
    color: '#ffd25c',
    bg: '#36220f',
    svg: '<rect x="14" y="8" width="3.5" height="33" fill="#d4b483"/><path d="M17.5 10 H36 L31 20 L36 29 H17.5 Z" fill="currentColor"/><circle cx="25" cy="19.5" r="3" fill="#6b1a14"/>',
  },
  aegis: {
    color: '#ff9b2b',
    bg: '#42190c',
    svg: '<circle cx="24" cy="24" r="15" stroke="currentColor" stroke-width="3" fill="rgba(255,140,30,0.22)"/><path d="M24 11 L32 22 L24 37 L16 22 Z" fill="#ffe082"/>',
  },

  // Ashen Weaver
  bolt: {
    color: '#73c6ff',
    bg: '#10243d',
    svg: '<path d="M11 35 L25 21 L22 18 L37 10 L29 25 L26 22 L13 37 Z" fill="currentColor"/>',
  },
  fireball: {
    color: '#ff7d26',
    bg: '#3b140d',
    svg: '<path d="M24 8 C33 15 37 22 35 30 C33 36 29 40 24 40 C17 40 12 34 13 26 C14 20 18 15 24 8 Z" fill="currentColor"/><circle cx="24" cy="29" r="6" fill="#ffe88a"/>',
  },
  frostnova: {
    color: '#8ce6ff',
    bg: '#0e283b',
    svg: '<path d="M24 7 V41 M7 24 H41 M12 12 L36 36 M36 12 L12 36" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="24" r="5" fill="#e6fbff"/>',
  },
  lightning: {
    color: '#7ab8ff',
    bg: '#141e42',
    svg: '<path d="M28 7 L14 25 H24 L19 41 L35 21 H25 Z" fill="currentColor"/>',
  },
  blink: {
    color: '#c98aff',
    bg: '#23133b',
    svg: '<circle cx="15" cy="31" r="6" stroke="currentColor" stroke-width="2.5" fill="none" opacity="0.55"/><path d="M20 27 L31 16" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 2"/><circle cx="33" cy="14" r="7" fill="currentColor"/>',
  },
  singularity: {
    color: '#bf6bff',
    bg: '#1f0d36',
    svg: '<circle cx="24" cy="24" r="14" stroke="currentColor" stroke-width="2.5" fill="none" stroke-dasharray="6 3"/><circle cx="24" cy="24" r="8" fill="#12051f" stroke="#e4b3ff" stroke-width="2.5"/><circle cx="24" cy="24" r="3" fill="#fff"/>',
  },

  // Nightstalker
  arrow: {
    color: '#d8e9ff',
    bg: '#18242b',
    svg: '<path d="M10 38 L35 13" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><path d="M25 11 L38 10 L37 23 Z" fill="#63eb9e"/><path d="M9 32 L16 39" stroke="#63eb9e" stroke-width="2.5"/>',
  },
  daggers: {
    color: '#5cf09a',
    bg: '#102b20',
    svg: '<path d="M24 9 L28 32 L24 38 L20 32 Z" fill="currentColor"/><path d="M11 16 L21 31 L18 35 L9 24 Z" fill="currentColor" opacity="0.8"/><path d="M37 16 L27 31 L30 35 L39 24 Z" fill="currentColor" opacity="0.8"/>',
  },
  shadowstep: {
    color: '#9e7aff',
    bg: '#1a142b',
    svg: '<path d="M12 36 C12 24 22 18 24 10 C26 18 36 24 36 36 Q24 30 12 36 Z" fill="currentColor"/><circle cx="20" cy="24" r="2" fill="#4dff9d"/><circle cx="28" cy="24" r="2" fill="#4dff9d"/>',
  },
  trap: {
    color: '#73ff57',
    bg: '#152b12',
    svg: '<path d="M14 29 C14 20 20 15 24 11 C28 15 34 20 34 29 A10 10 0 0 1 14 29 Z" fill="currentColor" opacity="0.85"/><circle cx="21" cy="28" r="2.5" fill="#152b12"/><circle cx="28" cy="25" r="2" fill="#152b12"/>',
  },
  mark: {
    color: '#ff4f67',
    bg: '#38101a',
    svg: '<circle cx="24" cy="24" r="12" stroke="currentColor" stroke-width="3" fill="none"/><path d="M24 7 V15 M24 33 V41 M7 24 H15 M33 24 H41" stroke="currentColor" stroke-width="3"/><circle cx="24" cy="24" r="3.5" fill="currentColor"/>',
  },
  barrage: {
    color: '#c27dff',
    bg: '#231333',
    svg: '<path d="M8 20 L38 12 M8 26 L40 24 M8 32 L38 36" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M33 10 L40 12 L35 16 M35 21 L42 24 L35 27 M33 33 L40 36 L34 39" fill="#63eb9e"/>',
  },

  // Generic / Item Slots
  weapon: {
    color: '#e8d7be',
    bg: '#241f1c',
    svg: '<path d="M12 36 L34 10 L38 14 L16 40 Z" fill="currentColor"/><path d="M10 29 L19 38" stroke="#c89a4d" stroke-width="4" stroke-linecap="round"/>',
  },
  offhand: {
    color: '#c9d4e3',
    bg: '#1c2229',
    svg: '<path d="M24 8 L37 14 V25 C37 33 31 38 24 41 C17 38 11 33 11 25 V14 Z" fill="currentColor" stroke="#806944" stroke-width="2"/>',
  },
  helm: {
    color: '#d9ccb8',
    bg: '#24201c',
    svg: '<path d="M12 28 C12 15 17 10 24 10 C31 10 36 15 36 28 L33 36 H15 Z" fill="currentColor"/><rect x="17" y="23" width="14" height="4" fill="#181512"/>',
  },
  armor: {
    color: '#c7b8a3',
    bg: '#241e1a',
    svg: '<path d="M15 11 L24 14 L33 11 L38 18 L33 23 V38 H15 V23 L10 18 Z" fill="currentColor"/>',
  },
  ring: {
    color: '#ffd25c',
    bg: '#292014',
    svg: '<circle cx="24" cy="26" r="10" stroke="currentColor" stroke-width="4.5" fill="none"/><polygon points="24,10 29,16 24,20 19,16" fill="#ff5468"/>',
  },
  amulet: {
    color: '#ffbe4f',
    bg: '#2b1e14',
    svg: '<path d="M14 11 Q24 22 34 11" stroke="currentColor" stroke-width="3" fill="none"/><polygon points="24,19 32,29 24,39 16,29" fill="#c76eff" stroke="currentColor" stroke-width="2"/>',
  },
  shield: {
    color: '#ffd25c',
    bg: '#292114',
    svg: '<path d="M24 8 L37 14 V25 C37 33 31 38 24 41 C17 38 11 33 11 25 V14 Z" fill="currentColor"/>',
  },
  crown: {
    color: '#ffcb47',
    bg: '#33220d',
    svg: '<path d="M9 34 L12 16 L19 24 L24 12 L29 24 L36 16 L39 34 Z" fill="currentColor"/>',
  },
};

export function renderIconSvg(key: string, size = 36, tintOverride?: string): string {
  const def = ICON_PATHS[key] || ICON_PATHS.weapon;
  const col = tintOverride || def.color;
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" style="display:block;color:${col}">
    <rect x="1" y="1" width="46" height="46" rx="6" fill="${def.bg}" stroke="rgba(218,184,122,0.35)" stroke-width="1.5"/>
    ${def.svg}
  </svg>`;
}
