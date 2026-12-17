// Turns the bytes of a customer file into text, whatever wrote it.

export interface Decoded {
  text: string
  encoding: string
  /** number of text fragments that were double-encoded and have been put right */
  repaired: number
}

const CP437 =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ '
const CP850 =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00ad±‗¾¶§÷¸°¨·¹³²■ '

function decodeTable(bytes: Uint8Array, high: string): string {
  const out: string[] = []
  for (let i = 0; i < bytes.length; i += 8192) {
    let chunk = ''
    for (const b of bytes.subarray(i, i + 8192)) chunk += b < 128 ? String.fromCharCode(b) : high[b - 128]
    out.push(chunk)
  }
  return out.join('')
}

const LEGACY: { name: string; decode: (b: Uint8Array) => string; bias: number }[] = [
  { name: 'windows-1252', decode: (b) => new TextDecoder('windows-1252').decode(b), bias: 0.6 },
  { name: 'windows-1250', decode: (b) => new TextDecoder('windows-1250').decode(b), bias: 0 },
  { name: 'macintosh', decode: (b) => new TextDecoder('macintosh').decode(b), bias: 0.1 },
  { name: 'cp850', decode: (b) => decodeTable(b, CP850), bias: 0.15 },
  { name: 'cp437', decode: (b) => decodeTable(b, CP437), bias: 0.1 },
  { name: 'windows-1251', decode: (b) => new TextDecoder('windows-1251').decode(b), bias: -0.2 },
]

// Letters that turn up in customers' names and streets, weighted by how often.
const COMMON = 'éèäöüßñóáíçàâêëïîôûùúì'
const LESS_COMMON = 'åøæÄÖÜÉÅØÆÑÇÓÁÍÀÈłśżźćńąęčřžšůěýőűğışŁŚŻŽŠČ'

/** How believable is this reading of a legacy file? Looks only at the non-ASCII characters in context. */
function plausibility(text: string): number {
  let score = 0
  let seen = 0
  const re = /[^\x00-\x7f]/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) && seen < 4000) {
    seen++
    const c = m[0]
    const prev = text[m.index - 1] ?? ' '
    const next = text[m.index + 1] ?? ' '
    const inWord = /\p{L}/u.test(prev) || /\p{Ll}/u.test(next)
    if (COMMON.includes(c)) score += inWord ? 3 : 0.5
    else if (LESS_COMMON.includes(c)) score += inWord ? 1.6 : 0.2
    else if (/\p{Script=Cyrillic}/u.test(c)) score += /\p{Script=Cyrillic}/u.test(prev + next) ? 2.4 : -2
    else if (/\p{L}/u.test(c)) score += inWord ? 0.2 : -0.5
    else if (/[€£§°²³½–—‘’“”„…•·«»¿¡\u00a0]/.test(c)) score += /\p{L}/u.test(prev) && /\p{L}/u.test(next) && !/[’‘·]/.test(c) ? -3 : 0.5
    else score -= inWord ? 3 : 1.5
    // a capital in the middle of a lower-case word is almost always a wrong table
    if (/\p{Lu}/u.test(c) && /\p{Ll}/u.test(prev)) score -= 2.5
    if (/\p{Ll}/u.test(c) && /\p{Lu}/u.test(prev) && /\p{Lu}/u.test(next)) score -= 0.5
  }
  return seen ? score / seen : 0
}

// --- double encoding ("RenÃ©e") -------------------------------------------------

const CP1252_REVERSE: Map<string, number> = (() => {
  const map = new Map<string, number>()
  const dec = new TextDecoder('windows-1252')
  for (let b = 0x80; b <= 0xff; b++) {
    const ch = dec.decode(new Uint8Array([b]))
    map.set(ch, b)
    map.set(String.fromCharCode(b), b)
  }
  return map
})()

function repairMojibake(text: string): { text: string; repaired: number } {
  if (!/[ÃÂ][\u0080-\u00bf\u0152-\u2122]|â€|Ã[\u00a0-\u00bf]/.test(text)) return { text, repaired: 0 }
  const strict = new TextDecoder('utf-8', { fatal: true })
  let repaired = 0
  const fix = (input: string) =>
    input.replace(/[\u00c2-\u00f4][^\x00-\x7f]{1,3}/g, (run) => {
      const first = run.charCodeAt(0)
      const need = first >= 0xf0 ? 4 : first >= 0xe0 ? 3 : 2
      if (run.length < need) return run
      const bytes: number[] = []
      for (let i = 0; i < need; i++) {
        const b = CP1252_REVERSE.get(run[i])
        if (b === undefined) return run
        bytes.push(b)
      }
      try {
        const out = strict.decode(new Uint8Array(bytes))
        repaired++
        return out + run.slice(need)
      } catch {
        return run
      }
    })
  let out = fix(text)
  if (/Ã[\u0080-\u00bf]/.test(out)) out = fix(out)
  return { text: out, repaired }
}

function utf16Guess(bytes: Uint8Array): 'utf-16le' | 'utf-16be' | null {
  const n = Math.min(bytes.length, 4000)
  let even = 0
  let odd = 0
  for (let i = 0; i < n; i++) if (bytes[i] === 0) i % 2 ? odd++ : even++
  if (odd > n * 0.2 && odd > even * 4) return 'utf-16le'
  if (even > n * 0.2 && even > odd * 4) return 'utf-16be'
  return null
}

export function decodeBytes(bytes: Uint8Array): Decoded {
  let encoding = ''
  let text: string | null = null
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) encoding = 'utf-8'
  else if (bytes[0] === 0xff && bytes[1] === 0xfe) encoding = 'utf-16le'
  else if (bytes[0] === 0xfe && bytes[1] === 0xff) encoding = 'utf-16be'
  else encoding = utf16Guess(bytes) ?? ''

  if (encoding) {
    text = new TextDecoder(encoding).decode(bytes)
  } else {
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      encoding = 'utf-8'
    } catch {
      // A UTF-8 file with a few broken bytes is still a UTF-8 file.
      const loose = new TextDecoder('utf-8').decode(bytes)
      const bad = (loose.match(/\ufffd/g) ?? []).length
      const good = (loose.match(/[^\x00-\x7f\ufffd]/g) ?? []).length
      if (good > 8 && good > bad * 6) {
        text = loose
        encoding = 'utf-8'
      } else {
        let best = -Infinity
        for (const cand of LEGACY) {
          const t = cand.decode(bytes)
          const s = plausibility(t) + cand.bias
          if (s > best) {
            best = s
            text = t
            encoding = cand.name
          }
        }
      }
    }
  }
  const fixed = repairMojibake(text!.replace(/^\ufeff/, ''))
  return { text: fixed.text.normalize('NFC'), encoding, repaired: fixed.repaired }
}
