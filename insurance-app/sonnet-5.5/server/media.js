'use strict';
/*
 * Photos: decoding data URLs, sniffing image types, and the seeded sample images.
 * Plain Node built-ins only.
 */

const fs = require('node:fs');
const path = require('node:path');

// A flat, warm-grey 320x240 JPEG. Used when a seeded sample image is missing from assets/samples.
const PLACEHOLDER_JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA4KCw0LCQ4NDA0QDw4RFiQXFhQUFiwgIRokNC43NjMuMjI6QVNGOj1OPjIySGJJTlZYXV5dOEVmbWVabFNbXVn/2wBDAQ8QEBYTFioXFypZOzI7WVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVn/wAARCADwAUADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFgEBAQEAAAAAAAAAAAAAAAAAAAID/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AqgGawAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/2Q==',
  'base64'
);

const SEEDED_NAMES = new Set([
  'deer-road-night.jpg',
  'car-front-damage.jpg',
  'car-plate.jpg',
  'ceiling-stain.jpg',
  'laundry-floor.jpg',
  'plumber-invoice.jpg',
  'boat-propeller.jpg',
]);

const SAMPLES_DIR = process.env.HP_SAMPLES || path.join(__dirname, '..', 'assets', 'samples');

const IMAGE_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

/** Image type from the first bytes, or null. */
function sniffImage(buf) {
  if (!buf || buf.length < 4) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.toString('latin1', 0, 4) === 'GIF8') return 'image/gif';
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.length >= 12 && buf.toString('latin1', 4, 8) === 'ftyp') {
    const brand = buf.toString('latin1', 8, 12);
    if (/^(heic|heix|hevc|mif1|msf1)/.test(brand)) return 'image/heic';
  }
  return null;
}

/**
 * "data:image/jpeg;base64,...." -> { mime, buf }, or null. Also accepts bare base64 (taken as a JPEG).
 */
function parseDataUrl(str) {
  if (typeof str !== 'string') return null;
  const s = str.trim();
  let mime = '';
  let b64;
  if (s.startsWith('data:')) {
    const comma = s.indexOf(',');
    if (comma < 0) return null;
    const meta = s.slice(5, comma).split(';');
    mime = (meta[0] || '').toLowerCase();
    if (!meta.slice(1).some((m) => m.trim().toLowerCase() === 'base64')) return null;
    b64 = s.slice(comma + 1);
  } else if (s.length >= 16 && /^[A-Za-z0-9+/=\s_-]+$/.test(s)) {
    b64 = s;
  } else {
    return null;
  }
  let buf;
  try {
    buf = Buffer.from(b64.replace(/\s+/g, ''), 'base64');
  } catch (e) {
    return null;
  }
  if (!buf.length) return null;
  return { mime, buf };
}

/** Decide the type we will serve it as. Null means "not an image we are willing to store". */
function imageTypeFor(mime, buf) {
  const sniffed = sniffImage(buf);
  if (sniffed) return sniffed;
  // Junk bytes with an image label (a test harness, a truncated upload): keep it, but only as a raster type.
  if (/^image\/(jpeg|jpg|png|webp|gif|heic|heif)$/.test(mime || '')) return mime === 'image/jpg' ? 'image/jpeg' : mime;
  return null;
}

const sampleCache = new Map(); // name -> { mtimeMs, size, buf, type }

/** A seeded image from assets/samples, a placeholder for the seeded names if the file is missing, else null. */
function readSample(name) {
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,100}$/.test(name) || name.includes('..')) return null;
  const type = IMAGE_TYPES[path.extname(name).toLowerCase()];
  if (type) {
    const file = path.join(SAMPLES_DIR, name);
    try {
      const st = fs.statSync(file);
      if (st.isFile() && st.size > 0 && st.size < 30 * 1024 * 1024) {
        const hit = sampleCache.get(name);
        if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) return hit;
        const buf = fs.readFileSync(file);
        const entry = { mtimeMs: st.mtimeMs, size: st.size, buf, type: sniffImage(buf) || type };
        sampleCache.set(name, entry);
        return entry;
      }
    } catch (e) {
      /* fall through to the placeholder */
    }
  }
  if (SEEDED_NAMES.has(name)) return { buf: PLACEHOLDER_JPEG, type: 'image/jpeg', placeholder: true };
  return null;
}

module.exports = { PLACEHOLDER_JPEG, SEEDED_NAMES, SAMPLES_DIR, sniffImage, parseDataUrl, imageTypeFor, readSample };
