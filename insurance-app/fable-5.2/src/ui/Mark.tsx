/**
 * The Harbor & Pine mark: a pine standing at the waterline with the harbor
 * lantern (or the low sun, if you like) beside it, set in a round badge.
 *
 * MARK_SHAPES is the single source of truth for the drawing. The React
 * component and MARK_SVG (a plain SVG string, used to render the app icon
 * PNGs) are both generated from it.
 */
import * as React from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

export type MarkTone = 'pine' | 'paper' | 'amber';

const PINE = '#16382B';
const PAPER = '#F4EEE1';
const AMBER = '#F2B84B';

export const MARK_TONES: Record<MarkTone, { badge: string; tree: string; dot: string }> = {
  pine: { badge: PINE, tree: PAPER, dot: AMBER },
  paper: { badge: PAPER, tree: PINE, dot: AMBER },
  amber: { badge: AMBER, tree: PINE, dot: PAPER },
};

export const MARK_VIEWBOX = 64;

type MarkShape =
  /** a solid shape, with its corners softened by `soft` units */
  | { kind: 'solid'; d: string; soft: number }
  /** a round-capped line `w` units thick */
  | { kind: 'line'; d: string; w: number; cap?: 'round' | 'butt' }
  /** the lantern */
  | { kind: 'dot'; cx: number; cy: number; r: number };

export const MARK_BADGE = { cx: 32, cy: 32, r: 32 } as const;

export const MARK_SHAPES: readonly MarkShape[] = [
  // pine: three tiers, widest at the bottom
  { kind: 'solid', d: 'M27 9 34.5 21h-15z', soft: 2 },
  { kind: 'solid', d: 'M27 15.5 37.5 29.5h-21z', soft: 2 },
  { kind: 'solid', d: 'M27 23 40.5 39h-27z', soft: 2 },
  // trunk
  { kind: 'line', d: 'M27 39v6', w: 4.4, cap: 'butt' },
  // waterline, then two ripples
  { kind: 'line', d: 'M11 45h39', w: 3.6 },
  { kind: 'line', d: 'M19 51h21', w: 3.6 },
  { kind: 'line', d: 'M27 56.5h16', w: 3.6 },
  // lantern
  { kind: 'dot', cx: 46.5, cy: 32, r: 5 },
];

/** Bounding box of the drawing without its badge, in viewBox units. */
export const MARK_ART_BOX = { x: 9.2, y: 8, w: 42.6, h: 50.3 } as const;

/**
 * The same drawing as an SVG string.
 * `badge: false` leaves out the round background (for the app icon, where the
 * icon itself is the badge, and for the splash image).
 */
export function MARK_SVG(
  tone: MarkTone = 'pine',
  opts: { size?: number; badge?: boolean } = {},
): string {
  const { size = MARK_VIEWBOX, badge = true } = opts;
  const t = MARK_TONES[tone];
  const parts: string[] = [];
  if (badge) {
    parts.push(
      `<circle cx="${MARK_BADGE.cx}" cy="${MARK_BADGE.cy}" r="${MARK_BADGE.r}" fill="${t.badge}"/>`,
    );
  }
  for (const s of MARK_SHAPES) {
    if (s.kind === 'solid') {
      parts.push(
        `<path d="${s.d}" fill="${t.tree}" stroke="${t.tree}" stroke-width="${s.soft}" stroke-linejoin="round"/>`,
      );
    } else if (s.kind === 'line') {
      parts.push(
        `<path d="${s.d}" fill="none" stroke="${t.tree}" stroke-width="${s.w}" stroke-linecap="${s.cap ?? 'round'}"/>`,
      );
    } else {
      parts.push(`<circle cx="${s.cx}" cy="${s.cy}" r="${s.r}" fill="${t.dot}"/>`);
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" ` +
    `viewBox="0 0 ${MARK_VIEWBOX} ${MARK_VIEWBOX}">${parts.join('')}</svg>`
  );
}

// Decorative: whoever places the mark gives it a label (or doesn't need one).
const HIDDEN_FROM_ASSISTIVE_TECH =
  Platform.OS === 'web'
    ? ({ 'aria-hidden': true } as const)
    : ({
        accessible: false,
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
      } as const);

export function Mark({
  size = 40,
  tone = 'pine',
}: {
  size?: number;
  tone?: MarkTone;
}): React.JSX.Element {
  const t = MARK_TONES[tone] ?? MARK_TONES.pine;
  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${MARK_VIEWBOX} ${MARK_VIEWBOX}`}
      fill="none"
      {...HIDDEN_FROM_ASSISTIVE_TECH}>
      <Circle cx={MARK_BADGE.cx} cy={MARK_BADGE.cy} r={MARK_BADGE.r} fill={t.badge} />
      {MARK_SHAPES.map((s, i) => {
        if (s.kind === 'solid') {
          return (
            <Path
              key={i}
              d={s.d}
              fill={t.tree}
              stroke={t.tree}
              strokeWidth={s.soft}
              strokeLinejoin="round"
            />
          );
        }
        if (s.kind === 'line') {
          return (
            <Path
              key={i}
              d={s.d}
              fill="none"
              stroke={t.tree}
              strokeWidth={s.w}
              strokeLinecap={s.cap ?? 'round'}
            />
          );
        }
        return <Circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill={t.dot} />;
      })}
    </Svg>
  );
}
