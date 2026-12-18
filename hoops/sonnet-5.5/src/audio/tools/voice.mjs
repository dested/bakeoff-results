// Node tool: render announcer lines (pure-JS synth, no browser) to WAV for analysis.
//   node src/audio/tools/voice.mjs [--lines all|a,b] [--raw] [--out /tmp/audio/voice] [--ph "L EH1 T S"] [--name x]
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const args = process.argv.slice(2);
const get = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const out = get('--out', '/tmp/audio/voice');
fs.mkdirSync(out, { recursive: true });
const bundle = get('--bundle', '/tmp/audio/voice_bundle.mjs');   // --bundle <file>: reuse an existing bundle (parallel experiments)
if (!args.includes('--bundle')) await build({ entryPoints: [path.join(ROOT, 'src/audio/voice/pipeline.js')], bundle: true, format: 'esm', platform: 'node', outfile: bundle, logLevel: 'warning' });
const lines = await import('file://' + bundle + '?' + Date.now());

function wav(f, sr, x) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2);
  fs.writeFileSync(f, b);
}
const raw = args.includes('--raw');
// --variants renders each line 5 times with small pitch/tempo/formant perturbations (for robust ASR scoring: <key>__v0..4.wav)
const VARIANTS = [{}, { base: 104 }, { base: 121 }, { tempo: 0.82, vt: 0.95 }, { tempo: 0.98, vt: 0.91 }];
const grit = get('--grit') ? JSON.parse(get('--grit')) : undefined;
const style = get('--style') ? JSON.parse(get('--style')) : undefined;
if (get('--ph')) {
  const r = lines.renderPhonemeLine(get('--ph'), { raw, grit, style }, 3);
  const f = path.join(out, (get('--name', 'adhoc')) + '.wav');
  wav(f, r.sr, r.samples); console.log(f, (r.samples.length / r.sr).toFixed(2) + 's');
} else {
  const keys = get('--lines', 'all') === 'all' ? lines.LINE_KEYS : get('--lines').split(',');
  const t0 = performance.now();
  for (const k of keys) {
    const t1 = performance.now();
    if (args.includes('--variants')) {
      VARIANTS.slice(0, +get('--nvar', '5')).forEach((v, vi) => {
        const r = lines.renderLine(k, { raw, grit, style: { ...(style || {}), ...Object.fromEntries(Object.entries(v).map(([a, b]) => [a, a === 'tempo' ? (style?.tempo ?? 0.9) * b / 0.9 : b])) } });
        wav(path.join(out, (raw ? 'raw_' : '') + k + '__v' + vi + '.wav'), r.sr, r.samples);
      });
      continue;
    }
    const r = lines.renderLine(k, { raw, grit, style });
    wav(path.join(out, (raw ? 'raw_' : '') + k + '.wav'), r.sr, r.samples);
    if (keys.length < 8) console.log(k, (r.samples.length / r.sr).toFixed(2) + 's', (performance.now() - t1).toFixed(1) + ' ms');
  }
  console.log(keys.length, 'lines in', (performance.now() - t0).toFixed(0), 'ms ->', out);
}
