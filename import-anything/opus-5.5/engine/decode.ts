// Bytes in, text out. Works out how the file was written without asking anybody.

const CP850 =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00ad±‗¾¶§÷¸°¨·¹³²■\u00a0'
const CP437 =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0'

export type Decoded = { text: string; how: string; repaired: number }

function table(name: string): string {
  if (name === 'ibm850') return CP850
  if (name === 'ibm437') return CP437
  const b = new Uint8Array(128)
  for (let i = 0; i < 128; i++) b[i] = 128 + i
  return new TextDecoder(name).decode(b)
}

const TABLES = new Map<string, string>()
function high(name: string): string {
  let t = TABLES.get(name)
  if (!t) TABLES.set(name, (t = table(name)))
  return t
}

function decodeSingle(bytes: Uint8Array, name: string): string {
  const hi = high(name)
  const out: string[] = []
  let start = 0
  const ascii = new TextDecoder('latin1')
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] >= 128) {
      if (i > start) out.push(ascii.decode(bytes.subarray(start, i)))
      out.push(hi[bytes[i] - 128])
      start = i + 1
    }
  }
  if (start < bytes.length) out.push(ascii.decode(bytes.subarray(start)))
  return out.join('')
}

const COMMON = new Set('éèëüöäßñøåæçáíóúÉÜÖÄØÅÆÁ')
const WESTERN = new Set('âêîôûãõùìòàïÿœÂÊÎÔÛÃÕÙÌÒÀÏŒÈËÍÓÚÇÑý')
const CENTRAL = new Set('ąćęłńśźżčďěňřšťůžőűľĺŕôáéíóúýäöüßĄĆĘŁŃŚŹŻČĎĚŇŘŠŤŮŽŐŰĽÁÉÍÓÚÝÄÖÜ')
const PUNCT = new Set('’‘“”–—·•…´`«»\u00a0')
const isLetter = (c: string) => /\p{L}/u.test(c)
const isDigit = (c: string) => c >= '0' && c <= '9'
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ł/g, 'l')

// How much the text looks like something a shop would have written.
function plausibility(text: string, central: boolean): number {
  let score = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c.charCodeAt(0) < 128) continue
    const before = text[i - 1] ?? ' '
    const after = text[i + 1] ?? ' '
    const next = after === ' ' || after === '\u00a0' ? text[i + 2] ?? ' ' : after
    const prev = before === ' ' || before === '\u00a0' ? text[i - 2] ?? ' ' : before
    const inWord = isLetter(before) || isLetter(after)
    if ('€£¥'.includes(c)) score += isDigit(next) || isDigit(prev) || /[-(]/.test(after) ? 3 : inWord ? -2 : 0.2
    else if (isLetter(c)) {
      const upper = c !== c.toLowerCase()
      if (isDigit(after) || isDigit(before)) { score -= 2.5; continue }
      if (!/\p{Script=Latin}/u.test(c)) { score -= 3; continue }
      let s = central ? (CENTRAL.has(c) ? 1.6 : 0.2) : COMMON.has(c) ? 2 : WESTERN.has(c) ? 1.2 : 0.2
      if (upper && isLetter(before) && before !== before.toUpperCase()) s = -2 // "S‰ren", "anNa"
      if (!upper && isLetter(after) && after !== after.toLowerCase() && after.charCodeAt(0) < 128) s = -2 // "OíBrien"
      score += s
    } else if (PUNCT.has(c)) score += c === '’' && isLetter(before) && isLetter(after) ? 2 : isLetter(before) && isLetter(after) && !'´`–'.includes(c) ? -3 : 0.4
    else score -= inWord ? 3 : 1
  }
  // The email next to a name spells it again without its accents: Zoë is zoe_tuttle@.
  for (const line of text.split(/[\r\n]+/)) {
    if (!/[^\x00-\x7f]/.test(line) || !line.includes('@')) continue
    const mail = (line.match(/[\w.+-]+(?=@)/g) ?? []).join(' ').toLowerCase().replace(/[^a-z]/g, '')
    for (const w of line.match(/[\p{L}]+/gu) ?? []) if (w.length > 2 && /[^\x00-\x7f]/.test(w) && mail.includes(fold(w))) score += 4
  }
  return score
}

function utf8Stats(bytes: Uint8Array): { good: number; bad: number } {
  let good = 0, bad = 0
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i]
    if (b < 128) { i++; continue }
    const n = b >= 0xc2 && b <= 0xdf ? 1 : b >= 0xe0 && b <= 0xef ? 2 : b >= 0xf0 && b <= 0xf4 ? 3 : 0
    let ok = n > 0
    for (let k = 1; k <= n && ok; k++) if ((bytes[i + k] & 0xc0) !== 0x80) ok = false
    if (ok) { good++; i += n + 1 } else { bad++; i++ }
  }
  return { good, bad }
}

// A file somebody pasted together out of two: most of it UTF-8, some of it not.
function decodeMixed(bytes: Uint8Array): string {
  const out: string[] = []
  const u = new TextDecoder('utf-8')
  const hi = high('windows-1252')
  let run = 0
  const flush = (to: number) => { if (to > run) out.push(u.decode(bytes.subarray(run, to))) }
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i]
    if (b < 128) { i++; continue }
    const n = b >= 0xc2 && b <= 0xdf ? 1 : b >= 0xe0 && b <= 0xef ? 2 : b >= 0xf0 && b <= 0xf4 ? 3 : 0
    let ok = n > 0
    for (let k = 1; k <= n && ok; k++) if ((bytes[i + k] & 0xc0) !== 0x80) ok = false
    if (ok) { i += n + 1; continue }
    flush(i)
    out.push(hi[b - 128])
    i++
    run = i
  }
  flush(bytes.length)
  return out.join('')
}

// "ZoÃ« RenÃ©e": text that was already saved wrongly once, before it got here.
function unmangle(text: string): { text: string; n: number } {
  let n = 0
  const fix = (src: string, name: string, lead: RegExp) => {
    if (!lead.test(src)) return src
    const hi = high(name)
    const back = new Map<string, number>()
    for (let i = 0; i < 128; i++) back.set(hi[i], 128 + i)
    const strict = new TextDecoder('utf-8', { fatal: true })
    return src.replace(/[^\x00-\x7f]{2,}/g, (run) => {
      const b: number[] = []
      for (const c of run) {
        const x = back.get(c)
        if (x === undefined) return run
        b.push(x)
      }
      try {
        const t = strict.decode(new Uint8Array(b))
        n++
        return t
      } catch {
        // Only part of the run may be mangled: take it two or three letters at a time.
        let out = ''
        for (let i = 0; i < b.length; ) {
          const len = b[i] >= 0xe0 && b[i] < 0xf0 ? 3 : b[i] >= 0xc2 && b[i] < 0xe0 ? 2 : 1
          try {
            if (len === 1) throw 0
            out += strict.decode(new Uint8Array(b.slice(i, i + len)))
            n++
            i += len
          } catch {
            out += run[i]
            i++
          }
        }
        return out
      }
    })
  }
  for (let pass = 0; pass < 2; pass++) {
    const before = text
    text = fix(text, 'windows-1252', /[ÃÂâÅÄ][\u0080-\u00bf€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/)
    text = fix(text, 'macintosh', /√[^\x00-\x7f]/)
    if (text === before) break
  }
  return { text, n }
}

export function decode(bytes: Uint8Array): Decoded {
  let text: string
  let how: string
  const b = bytes
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) {
    const s = utf8Stats(b)
    text = s.bad ? decodeMixed(b.subarray(3)) : new TextDecoder('utf-8').decode(b)
    how = 'UTF-8'
  } else if (b[0] === 0xff && b[1] === 0xfe) {
    text = new TextDecoder('utf-16le').decode(b)
    how = 'UTF-16'
  } else if (b[0] === 0xfe && b[1] === 0xff) {
    text = new TextDecoder('utf-16be').decode(b)
    how = 'UTF-16'
  } else {
    let even = 0, odd = 0
    const n = Math.min(b.length, 4000)
    for (let i = 0; i < n; i++) if (b[i] === 0) i % 2 ? odd++ : even++
    if (odd > n * 0.2 && odd > even * 4) {
      text = new TextDecoder('utf-16le').decode(b)
      how = 'UTF-16'
    } else if (even > n * 0.2 && even > odd * 4) {
      text = new TextDecoder('utf-16be').decode(b)
      how = 'UTF-16'
    } else {
      const s = utf8Stats(b)
      if (!s.bad) {
        text = new TextDecoder('utf-8').decode(b)
        how = s.good ? 'UTF-8' : 'plain'
      } else if (s.good && s.good * 4 >= s.bad) {
        text = decodeMixed(b)
        how = 'UTF-8 and Windows, mixed'
      } else {
        let best = { name: 'windows-1252', score: -Infinity, text: '' }
        for (const name of ['windows-1252', 'macintosh', 'ibm850', 'ibm437', 'windows-1250', 'iso-8859-2']) {
          const t = decodeSingle(b, name)
          const score = plausibility(t, name === 'windows-1250' || name === 'iso-8859-2')
          if (score > best.score + 1e-9) best = { name, score, text: t }
        }
        text = best.text
        how = { 'windows-1252': 'Windows', macintosh: 'old Mac', ibm850: 'DOS', ibm437: 'DOS', 'windows-1250': 'Windows, Central Europe', 'iso-8859-2': 'Central Europe' }[best.name]!
      }
    }
  }
  text = text.replace(/^\ufeff+/, '').replace(/\u0000/g, '')
  const u = unmangle(text)
  return { text: u.text.normalize('NFC'), how, repaired: u.n }
}
