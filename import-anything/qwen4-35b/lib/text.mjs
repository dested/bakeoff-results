const BOM_UTF8 = [0xef, 0xbb, 0xbf];
const BOM_UTF16_LE = [0xff, 0xfe];
const BOM_UTF16_BE = [0xfe, 0xff];

function validUtf8(bytes) {
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

function looksUtf16(bytes) {
  const limit = Math.min(bytes.length, 8192);
  let nulls = 0;
  let even = 0;
  let odd = 0;
  for (let i = 0; i < limit; i++) {
    if (bytes[i] === 0) {
      nulls++;
      if (i % 2 === 0) even++;
      else odd++;
    }
  }
  if (nulls === 0) return null;
  if (nulls / limit > 0.2) {
    if (even >= odd) return 'utf-16le';
    return 'utf-16be';
  }
  return null;
}

export function decodeBuffer(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.length >= 3 && BOM_UTF8.every((b, i) => bytes[i] === b)) {
    return { text: new TextDecoder('utf-8').decode(bytes.subarray(3)), encoding: 'UTF-8' };
  }
  if (bytes.length >= 2 && bytes[0] === BOM_UTF16_LE[0] && bytes[1] === BOM_UTF16_LE[1]) {
    return { text: new TextDecoder('utf-16le').decode(bytes.subarray(2)), encoding: 'UTF-16' };
  }
  if (bytes.length >= 2 && bytes[0] === BOM_UTF16_BE[0] && bytes[1] === BOM_UTF16_BE[1]) {
    return { text: new TextDecoder('utf-16be').decode(bytes.subarray(2)), encoding: 'UTF-16' };
  }
  const guessed = looksUtf16(bytes);
  if (guessed) {
    return { text: new TextDecoder(guessed).decode(bytes), encoding: guessed === 'utf-16le' ? 'UTF-16' : 'UTF-16' };
  }
  if (validUtf8(bytes)) {
    return { text: new TextDecoder('utf-8').decode(bytes), encoding: 'UTF-8' };
  }
  for (const label of ['windows-1252', 'iso-8859-1', 'iso-8859-15']) {
    try {
      const text = new TextDecoder(label).decode(bytes);
      return { text, encoding: label === 'windows-1252' ? 'Windows-1252' : 'Latin-1' };
    } catch {
      continue;
    }
  }
  return { text: new TextDecoder('utf-8').decode(bytes), encoding: 'UTF-8' };
}

export function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}
