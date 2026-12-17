import type { KiteProduct } from '../../shared/catalog'

export function PinwheelLogo({ brisk = false, size = 30 }: { brisk?: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={brisk ? 'pinwheel-spin pinwheel-spin-fast' : 'pinwheel-spin'}
      aria-hidden="true"
    >
      {/* 4 ripstop sail blades */}
      <path d="M20 20 L20 4 L31 12 Z" fill="#E05A3A" />
      <path d="M20 20 L36 20 L28 31 Z" fill="#F2B441" />
      <path d="M20 20 L20 36 L9 28 Z" fill="#157A6E" />
      <path d="M20 20 L4 20 L12 9 Z" fill="#2A5078" />
      {/* Subtle fold creases */}
      <path d="M20 20 L20 4 L15 13 Z" fill="#B83E24" opacity="0.35" />
      <path d="M20 20 L36 20 L27 15 Z" fill="#C98A1B" opacity="0.35" />
      <path d="M20 20 L20 36 L25 27 Z" fill="#0E5950" opacity="0.35" />
      <path d="M20 20 L4 20 L13 25 Z" fill="#183452" opacity="0.35" />
      <circle cx="20" cy="20" r="3.4" fill="#FAF8F4" stroke="#13202A" strokeWidth="1.8" />
    </svg>
  )
}

export function KiteArt({
  shape,
  palette,
  className = '',
}: {
  shape: KiteProduct['shape']
  palette: [string, string, string]
  className?: string
}) {
  const [c1, c2, c3] = palette

  return (
    <svg
      viewBox="0 0 180 124"
      fill="none"
      className={`kite-svg ${className}`}
      aria-hidden="true"
    >
      {/* Subtle coastal sky horizon arcs */}
      <path
        d="M12 104 Q56 88 94 98 T172 90"
        stroke="#D8D0C0"
        strokeWidth="1.2"
        strokeDasharray="3 4"
        fill="none"
      />
      <circle cx="146" cy="24" r="11" fill="#F4E3BC" opacity="0.55" />

      {shape === 'delta' && (
        <g className="kite-float">
          <path d="M90 16 L148 86 L90 74 Z" fill={c1} />
          <path d="M90 16 L32 86 L90 74 Z" fill={c2} />
          <path d="M90 16 L112 79 L90 74 L68 79 Z" fill={c3} />
          <path d="M90 16 L90 74" stroke="#FAF8F4" strokeWidth="1.5" opacity="0.7" />
          <path d="M90 74 C92 92 78 100 66 116" stroke="#465866" strokeWidth="1.3" fill="none" />
          <polygon points="75,98 83,95 79,104" fill={c1} />
          <polygon points="68,109 76,107 72,115" fill={c2} />
        </g>
      )}

      {shape === 'diamond' && (
        <g className="kite-float">
          <polygon points="90,14 130,52 90,94 50,52" fill={c1} />
          <polygon points="90,14 130,52 90,52" fill={c2} opacity="0.9" />
          <polygon points="90,52 90,94 50,52" fill={c3} opacity="0.88" />
          <line x1="90" y1="14" x2="90" y2="94" stroke="#13202A" strokeWidth="1.4" opacity="0.5" />
          <line x1="50" y1="52" x2="130" y2="52" stroke="#13202A" strokeWidth="1.4" opacity="0.5" />
          <path d="M90 94 C104 104 118 99 138 112" stroke="#465866" strokeWidth="1.4" fill="none" />
          <polygon points="106,102 112,96 113,106" fill={c3} />
          <polygon points="122,106 128,100 129,110" fill={c1} />
        </g>
      )}

      {shape === 'stunt' && (
        <g className="kite-float">
          <path d="M90 18 L154 78 L112 72 L90 86 L68 72 L26 78 Z" fill={c1} />
          <path d="M90 18 L128 74 L112 72 L90 54 L68 72 L52 74 Z" fill={c2} />
          <path d="M90 18 L104 64 L90 54 L76 64 Z" fill={c3} />
          <path d="M68 72 Q56 96 42 116" stroke="#465866" strokeWidth="1.1" fill="none" />
          <path d="M112 72 Q124 96 138 116" stroke="#465866" strokeWidth="1.1" fill="none" />
        </g>
      )}

      {shape === 'parafoil' && (
        <g className="kite-float">
          <path d="M40 34 Q90 14 140 34 L132 76 Q90 60 48 76 Z" fill={c1} />
          <path d="M62 28 Q90 19 118 28 L114 70 Q90 61 66 70 Z" fill={c2} />
          <path d="M80 24 Q90 21 100 24 L98 67 Q90 64 82 67 Z" fill={c3} />
          <path d="M56 74 C52 94 46 106 42 116" stroke={c1} strokeWidth="3.2" strokeLinecap="round" opacity="0.7" />
          <path d="M124 74 C128 94 134 106 138 116" stroke={c2} strokeWidth="3.2" strokeLinecap="round" opacity="0.7" />
          <path d="M74 70 L90 112 L106 70" stroke="#465866" strokeWidth="1.1" fill="none" />
        </g>
      )}

      {shape === 'rokkaku' && (
        <g className="kite-float">
          <polygon points="90,14 134,34 134,74 90,94 46,74 46,34" fill={c1} />
          <polygon points="46,44 134,44 134,64 46,64" fill={c2} />
          <circle cx="90" cy="54" r="12" fill={c3} />
          <line x1="90" y1="14" x2="90" y2="94" stroke="#FAF8F4" strokeWidth="1.2" opacity="0.45" />
          <path d="M90 94 C84 106 72 108 62 118" stroke="#465866" strokeWidth="1.3" fill="none" />
        </g>
      )}

      {shape === 'box' && (
        <g className="kite-float">
          {/* Upper cell */}
          <polygon points="90,14 124,28 90,42 56,28" fill={c3} stroke="#13202A" strokeWidth="1.2" />
          <polygon points="56,28 90,42 90,62 56,48" fill={c1} />
          <polygon points="124,28 90,42 90,62 124,48" fill={c2} />
          {/* Spars */}
          <line x1="56" y1="48" x2="56" y2="70" stroke="#13202A" strokeWidth="1.5" />
          <line x1="124" y1="48" x2="124" y2="70" stroke="#13202A" strokeWidth="1.5" />
          <line x1="90" y1="62" x2="90" y2="84" stroke="#13202A" strokeWidth="1.5" />
          {/* Lower cell */}
          <polygon points="56,70 90,84 90,104 56,90" fill={c2} />
          <polygon points="124,70 90,84 90,104 124,90" fill={c1} />
          <path d="M90 104 Q76 112 64 118" stroke="#465866" strokeWidth="1.2" fill="none" />
        </g>
      )}
    </svg>
  )
}
