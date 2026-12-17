// Kites, drawn. No images: every kite is a handful of shapes in the three colours it was given.
import { html } from '/lib/preact-htm.js'

const bow = (x, y, a, b, s = 1) => html`<g transform=${`translate(${x} ${y}) scale(${s})`}><path d="M0 0 L-6 -4 L-6 4 Z" fill=${a}/><path d="M0 0 L6 -4 L6 4 Z" fill=${b}/></g>`
const wave = (x, y, len, amp, stroke, w = 1.4) => {
  let d = `M${x} ${y}`
  for (let i = 0; i < len; i += 10) d += ` q${i % 20 === 0 ? amp : -amp} 5 0 10`
  return html`<path d=${d} fill="none" stroke=${stroke} stroke-width=${w} stroke-linecap="round"/>`
}

export function Kite({ shape = 'diamond', colors = ['#ff6b4a', '#ffd23f', '#1d3557'], size = 120, flying = false, id = 'k' }) {
  const [a, b, c] = colors
  const h = size * 1.5
  let body
  if (shape === 'diamond') {
    body = html`<g>
      <polygon points="60,8 20,62 60,62" fill=${a}/><polygon points="60,8 100,62 60,62" fill=${b}/>
      <polygon points="20,62 60,128 60,62" fill=${b}/><polygon points="100,62 60,128 60,62" fill=${a}/>
      <polygon points="60,8 100,62 60,128 20,62" fill="none" stroke=${c} stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M60 8 L60 128 M20 62 L100 62" stroke=${c} stroke-width="1.4" opacity=".55"/>
      ${wave(60, 128, 40, 4, c)} ${bow(60, 142, a, b)} ${bow(60, 156, b, a)} ${bow(60, 170, a, b, 0.9)}
    </g>`
  } else if (shape === 'delta') {
    body = html`<g>
      <path d="M60 10 L8 112 L54 98 Z" fill=${a}/><path d="M60 10 L112 112 L66 98 Z" fill=${c}/>
      <path d="M60 10 L66 98 L60 108 L54 98 Z" fill=${b}/>
      <path d="M60 10 L112 112 L60 94 L8 112 Z" fill="none" stroke=${c} stroke-width="2" stroke-linejoin="round" opacity=".9"/>
      <path d="M60 94 L60 150" stroke=${c} stroke-width="1.4" opacity=".6"/>
      ${wave(60, 108, 50, 4, b, 2)} ${bow(60, 128, a, b)} ${bow(60, 150, c, a)} ${bow(60, 170, a, b, 0.9)}
    </g>`
  } else if (shape === 'box') {
    body = html`<g>
      <defs><clipPath id=${id + 'cp'}><polygon points="60,6 102,58 60,112 18,58"/></clipPath></defs>
      <polygon points="60,6 102,58 60,112 18,58" fill=${b} opacity=".35"/>
      <g clip-path=${`url(#${id}cp)`}><rect x="10" y="30" width="100" height="22" fill=${a}/><rect x="10" y="66" width="100" height="22" fill=${c}/></g>
      <polygon points="60,6 102,58 60,112 18,58" fill="none" stroke=${c} stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M60 6 L60 112 M18 58 L102 58" stroke=${c} stroke-width="1.3" opacity=".6"/>
      ${wave(60, 112, 50, 4, c)} ${bow(60, 128, a, b)} ${bow(60, 146, b, c)} ${bow(60, 164, a, c, 0.9)}
    </g>`
  } else if (shape === 'sled') {
    body = html`<g>
      <path d="M26 16 Q60 2 94 16 L106 92 Q60 124 14 92 Z" fill=${a}/>
      <path d="M44 12 Q47 70 40 108 L52 112 Q58 66 56 8 Z M76 12 Q73 70 80 108 L68 112 Q62 66 64 8 Z" fill=${b} opacity=".95"/>
      <path d="M26 16 Q60 2 94 16 L106 92 Q60 124 14 92 Z" fill="none" stroke=${c} stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="60" cy="74" r="7" fill=${c}/>
      ${wave(40, 108, 60, 5, b, 2.4)} ${wave(80, 108, 70, -5, a, 2.4)}
    </g>`
  } else if (shape === 'roller') {
    const stripes = [a, b, c, a, b, c, a, b]
    body = html`<g>
      <defs><clipPath id=${id + 'cp'}><path d="M40 8 L80 8 L92 124 L28 124 Z"/></clipPath></defs>
      <g clip-path=${`url(#${id}cp)`}>${stripes.map((s, i) => html`<rect x="20" y=${8 + i * 14.5} width="80" height="14.6" fill=${s}/>`)}</g>
      <path d="M40 8 L80 8 L92 124 L28 124 Z" fill="none" stroke=${c} stroke-width="2" stroke-linejoin="round"/>
      ${wave(40, 124, 50, 5, a, 3)} ${wave(60, 124, 56, -5, b, 3)} ${wave(80, 124, 48, 5, c, 3)}
    </g>`
  } else {
    body = html`<g>
      <path d="M8 74 Q60 -14 112 74 Q60 52 8 74 Z" fill=${a}/>
      <path d="M8 74 Q60 52 112 74 Q60 88 8 74 Z" fill=${b}/>
      <path d="M30 28 L28 70 M46 16 L45 62 M60 12 L60 60 M74 16 L75 62 M90 28 L92 70" stroke=${c} stroke-width="1.6" opacity=".55"/>
      <path d="M8 74 Q60 -14 112 74" fill="none" stroke=${c} stroke-width="2.2" stroke-linecap="round"/>
      <path d="M14 78 L60 150 L106 78 M36 80 L60 150 L84 80 M60 84 L60 150" fill="none" stroke=${c} stroke-width="1" opacity=".5"/>
      ${bow(60, 156, a, b)} ${bow(60, 168, b, c, 0.9)}
    </g>`
  }
  return html`<svg class=${'kite' + (flying ? ' flying' : '')} width=${size} height=${h} viewBox="0 0 120 180" role="img" aria-hidden="true">${body}</svg>`
}

export function Pinwheel({ size = 26, spin = true }) {
  return html`<svg class=${'pinwheel' + (spin ? ' spin' : '')} width=${size} height=${size} viewBox="-32 -32 64 64" aria-hidden="true">
    <path d="M0 0 L0 -28 A28 28 0 0 1 24.2 -14 Z" fill="#ff5a3c"/><path d="M0 0 L28 0 A28 28 0 0 1 14 24.2 Z" fill="#ffc83d"/>
    <path d="M0 0 L0 28 A28 28 0 0 1 -24.2 14 Z" fill="#2ec4b6"/><path d="M0 0 L-28 0 A28 28 0 0 1 -14 -24.2 Z" fill="#3a6df0"/>
    <circle r="4" fill="#1c2530"/>
  </svg>`
}
