import type { DecodedFile } from './types.ts';

/**
 * Automatically detects file encoding (UTF-32, UTF-16 LE/BE with or without BOM,
 * UTF-8 with or without BOM, double-encoded UTF-8 mojibake, or Windows-1252 / Latin-1)
 * without ever asking the user.
 */
export function decodeBytes(bytes: Uint8Array): DecodedFile {
  if (bytes.length === 0) {
    return { text: '', encoding: 'UTF-8', hadBom: false, fixedMojibake: false };
  }

  // 1. Check BOMs
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xfe && bytes[2] === 0x00 && bytes[3] === 0x00) {
    // UTF-32 LE
    const chars: string[] = [];
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let i = 4; i + 3 < bytes.length; i += 4) {
      chars.push(String.fromCodePoint(view.getUint32(i, true)));
    }
    return { text: chars.join(''), encoding: 'UTF-32 LE', hadBom: true, fixedMojibake: false };
  }

  if (bytes.length >= 4 && bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0xfe && bytes[3] === 0xff) {
    // UTF-32 BE
    const chars: string[] = [];
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let i = 4; i + 3 < bytes.length; i += 4) {
      chars.push(String.fromCodePoint(view.getUint32(i, false)));
    }
    return { text: chars.join(''), encoding: 'UTF-32 BE', hadBom: true, fixedMojibake: false };
  }

  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    const text = new TextDecoder('utf-16le').decode(bytes.subarray(2));
    return { text, encoding: 'UTF-16 LE', hadBom: true, fixedMojibake: false };
  }

  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    const text = new TextDecoder('utf-16be').decode(bytes.subarray(2));
    return { text, encoding: 'UTF-16 BE', hadBom: true, fixedMojibake: false };
  }

  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(3));
      return { text, encoding: 'UTF-8 (BOM)', hadBom: true, fixedMojibake: false };
    } catch {
      // Fall through if corrupted after BOM
    }
  }

  // 2. Heuristic UTF-16 without BOM (check null-byte alternation in first 1024 bytes)
  const sampleLen = Math.min(bytes.length, 1024);
  if (sampleLen >= 8) {
    let evenZeros = 0;
    let oddZeros = 0;
    const pairs = Math.floor(sampleLen / 2);
    for (let i = 0; i < pairs * 2; i += 2) {
      if (bytes[i] === 0) evenZeros++;
      if (bytes[i + 1] === 0) oddZeros++;
    }
    if (oddZeros / pairs > 0.6 && evenZeros / pairs < 0.05) {
      const text = new TextDecoder('utf-16le').decode(bytes);
      return { text, encoding: 'UTF-16 LE', hadBom: false, fixedMojibake: false };
    }
    if (evenZeros / pairs > 0.6 && oddZeros / pairs < 0.05) {
      const text = new TextDecoder('utf-16be').decode(bytes);
      return { text, encoding: 'UTF-16 BE', hadBom: false, fixedMojibake: false };
    }
  }

  // 3. Strict UTF-8
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    // Check for systematic double-encoded UTF-8 mojibake (e.g. Ã©, Ã¶, Ã¼, ÃŸ, â€™)
    const mojibakeFixed = tryFixMojibake(text);
    if (mojibakeFixed !== null) {
      return { text: mojibakeFixed, encoding: 'UTF-8 (repaired mojibake)', hadBom: false, fixedMojibake: true };
    }
    return { text, encoding: 'UTF-8', hadBom: false, fixedMojibake: false };
  } catch {
    // 4. Windows-1252 / ISO-8859-1 fallback (covers Western European accents: äöüßéèêñçø€ etc.)
    const text = new TextDecoder('windows-1252').decode(bytes);
    return { text, encoding: 'Windows-1252 / Latin-1', hadBom: false, fixedMojibake: false };
  }
}

/**
 * Detects if valid UTF-8 text is actually double-encoded UTF-8 (Latin-1 bytes re-encoded as UTF-8)
 * such as "MÃ¼hlenstraÃŸe" -> "Mühlenstraße" or "RenÃ©e" -> "Renée".
 * Only triggers if mojibake sequences appear and the ENTIRE text re-decodes cleanly as UTF-8.
 */
function tryFixMojibake(text: string): string | null {
  const mojibakePattern = /Ã[\x80-\xbf]|Â[\xa0-\xbf]|â€[™œ""–—]/g;
  const matches = text.match(mojibakePattern);
  if (!matches || matches.length < 2) return null;

  // Map every char back through Windows-1252 byte table; if any char > 0xff isn't in cp1252, abort
  const cp1252Reverse: Record<number, number> = {
    0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85,
    0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a,
    0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92,
    0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
    0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c,
    0x017e: 0x9e, 0x0178: 0x9f,
  };

  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 0xff) {
      out[i] = code;
    } else if (cp1252Reverse[code] !== undefined) {
      out[i] = cp1252Reverse[code];
    } else {
      return null;
    }
  }

  try {
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(out);
    // Verify the decoded text no longer has mojibake markers
    const remaining = decoded.match(mojibakePattern);
    if (!remaining || remaining.length < matches.length / 2) {
      return decoded;
    }
    return null;
  } catch {
    return null;
  }
}
