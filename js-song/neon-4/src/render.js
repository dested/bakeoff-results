'use strict';

const fs = require('fs');
const path = require('path');
const { PRNG } = require('./prng');
const {
  SR,
  clamp,
  dbToGain,
  gainToDb,
  Biquad,
  applyStereoBiquad,
  StereoChorus,
  PingPongDelay,
  LushReverb,
  GatedReverb,
  StereoBusCompressor,
  applyTruePeakLimiter,
  applyStereoWidth,
  monoBelow,
} = require('./dsp');
const {
  renderDrums,
  renderBass,
  renderPad,
  renderFMEP,
  renderArp,
  renderLead,
  renderBrass,
} = require('./instruments');
const { buildSong } = require('./song');

// Build smooth sample-accurate sidechain ducking gain curve triggered by kick hits
function buildSidechainCurve(kickTimes, totalSamples, depth = 0.56, releaseMs = 110) {
  const curve = new Float32Array(totalSamples);
  curve.fill(1.0);
  const attSamples = Math.round(0.0025 * SR);
  const relSamples = Math.round((releaseMs * 0.001) * SR);
  const tailSamples = relSamples * 4;

  for (let k = 0; k < kickTimes.length; k++) {
    const start = Math.round(kickTimes[k].time * SR);
    const d = clamp(depth * kickTimes[k].strength, 0.0, 0.85);
    if (start < 0 || start >= totalSamples) continue;

    // Attack down
    const attEnd = Math.min(totalSamples, start + attSamples);
    for (let i = start; i < attEnd; i++) {
      const u = (i - start) / attSamples;
      const g = 1.0 - d * u;
      if (g < curve[i]) curve[i] = g;
    }
    // Smooth exponential recovery
    const recEnd = Math.min(totalSamples, attEnd + tailSamples);
    for (let i = attEnd; i < recEnd; i++) {
      const dt = i - attEnd;
      const g = 1.0 - d * Math.exp(-dt / relSamples);
      if (g < curve[i]) curve[i] = g;
    }
  }
  return curve;
}

function applyGainCurve(L, R, curve) {
  const n = L.length;
  for (let i = 0; i < n; i++) {
    const g = curve[i];
    L[i] *= g;
    R[i] *= g;
  }
}

function addInto(dstL, dstR, srcL, srcR, gain = 1.0) {
  const n = dstL.length;
  for (let i = 0; i < n; i++) {
    dstL[i] += srcL[i] * gain;
    dstR[i] += srcR[i] * gain;
  }
}

// ITU-R BS.1770-4 K-weighted Integrated Loudness (LUFS) measurement at 44,100 Hz
function measureIntegratedLUFS(L, R) {
  const n = L.length;
  // Exact K-weighting Stage 1 (pre-filter high-shelf +4dB @ ~1681Hz) and Stage 2 (RLB high-pass @ ~38Hz)
  const shelfL = new Biquad(); shelfL.setType('highshelf', 1681.97, 0.7071, 4.0);
  const shelfR = new Biquad(); shelfR.setType('highshelf', 1681.97, 0.7071, 4.0);
  const hpL = new Biquad(); hpL.setType('highpass', 38.135, 0.5003);
  const hpR = new Biquad(); hpR.setType('highpass', 38.135, 0.5003);

  const kwL = new Float32Array(n);
  const kwR = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    kwL[i] = hpL.process(shelfL.process(L[i]));
    kwR[i] = hpR.process(shelfR.process(R[i]));
  }

  // 400ms gating blocks with 75% overlap (100ms hop)
  const blockLen = Math.round(0.4 * SR);
  const hop = Math.round(0.1 * SR);
  const powers = [];

  for (let start = 0; start + blockLen <= n; start += hop) {
    let sumSq = 0.0;
    for (let i = start; i < start + blockLen; i++) {
      sumSq += kwL[i] * kwL[i] + kwR[i] * kwR[i];
    }
    const meanPow = sumSq / blockLen;
    const blockLufs = -0.691 + 10.0 * Math.log10(Math.max(meanPow, 1e-12));
    if (blockLufs > -70.0) {
      powers.push(meanPow);
    }
  }
  if (!powers.length) return -70.0;

  let avgAbs = 0.0;
  for (let i = 0; i < powers.length; i++) avgAbs += powers[i];
  avgAbs /= powers.length;
  const relThreshLufs = -0.691 + 10.0 * Math.log10(avgAbs) - 10.0;
  const relThreshPow = Math.pow(10.0, (relThreshLufs + 0.691) / 10.0);

  let sumRel = 0.0;
  let cntRel = 0;
  for (let i = 0; i < powers.length; i++) {
    if (powers[i] >= relThreshPow) {
      sumRel += powers[i];
      cntRel++;
    }
  }
  const finalPow = cntRel > 0 ? sumRel / cntRel : avgAbs;
  return -0.691 + 10.0 * Math.log10(Math.max(finalPow, 1e-12));
}

// Write standard 44.1 kHz, 16-bit PCM Stereo WAV with deterministic TPDF dither
function writeWav16(filePath, L, R, prng) {
  const n = L.length;
  const numChannels = 2;
  const bitsPerSample = 16;
  const byteRate = SR * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataBytes = n * blockAlign;
  const buf = Buffer.allocUnsafe(44 + dataBytes);

  // RIFF Header
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);

  // fmt chunk
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(byteRate, 28);
  buf.writeUInt16LE(blockAlign, 32);
  buf.writeUInt16LE(bitsPerSample, 34);

  // data chunk
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  const ditherRng = prng.fork('dither');
  const scale = 32767.0;
  let offset = 44;
  let peakSample = 0;

  for (let i = 0; i < n; i++) {
    // 1-LSB triangular dither for clean 16-bit tail decay without quantization grit
    const dL = ditherRng.tpdf() / scale;
    const dR = ditherRng.tpdf() / scale;
    const sL = clamp(Math.round((L[i] + dL) * scale), -32768, 32767);
    const sR = clamp(Math.round((R[i] + dR) * scale), -32768, 32767);
    if (Math.abs(sL) > peakSample) peakSample = Math.abs(sL);
    if (Math.abs(sR) > peakSample) peakSample = Math.abs(sR);
    buf.writeInt16LE(sL, offset);
    buf.writeInt16LE(sR, offset + 2);
    offset += 4;
  }

  fs.writeFileSync(filePath, buf);
  return { peakDbfs: gainToDb(peakSample / 32768.0), bytes: buf.length };
}

function main() {
  const t0 = Date.now();
  const masterPrng = new PRNG(0x4E454F4E); // 'NEON' — fixed seed for 100% determinism

  console.log('[1/5] Composing "Neon Horizon" (Melodic Synthwave, D minor, 118 BPM)...');
  const song = buildSong(masterPrng);
  const totalSamples = Math.ceil(song.totalSec * SR);
  const beatSec = 60.0 / song.bpm;

  console.log(`      Length: ${song.totalSec.toFixed(2)} s (${totalSamples} frames @ ${SR} Hz)`);
  console.log(
    `      Events: drums=${song.drums.length}, bass=${song.bass.length}, pad=${song.pad.length}, ` +
    `fmep=${song.fmep.length}, arp=${song.arp.length}, lead=${song.lead.length}+${song.leadHarm.length}, brass=${song.brass.length}`
  );

  console.log('[2/5] Synthesizing 7 instruments from scratch...');
  const drumStems = renderDrums(song.drums, totalSamples, masterPrng);
  const bassStem = renderBass(song.bass, totalSamples, song.curves.bassCutoff, masterPrng);
  const padStem = renderPad(song.pad, totalSamples, song.curves.padCutoff, masterPrng);
  const fmepStem = renderFMEP(song.fmep, totalSamples, masterPrng);
  const arpStem = renderArp(song.arp, totalSamples, song.curves.arpCutoff, masterPrng);
  const leadMain = renderLead(song.lead, totalSamples, masterPrng, {
    seedTag: 'leadMain', pan: 0.0, detuneCents: 7.5, brightScale: 1.0, gainScale: 1.0,
  });
  const leadHarm = renderLead(song.leadHarm, totalSamples, masterPrng, {
    seedTag: 'leadHarm', pan: 0.28, detuneCents: 6.0, brightScale: 0.85, gainScale: 0.56,
  });
  const brassStem = renderBrass(song.brass, totalSamples, masterPrng);

  console.log('[3/5] Sculpting per-stem EQ, stereo imaging, and sidechain compression...');

  // --- Kick Bus EQ ---
  applyStereoBiquad(drumStems.kickL, drumStems.kickR, 'highpass', 30, 0.707);
  applyStereoBiquad(drumStems.kickL, drumStems.kickR, 'peaking', 58, 1.1, 1.8);
  applyStereoBiquad(drumStems.kickL, drumStems.kickR, 'peaking', 260, 1.4, -2.8);
  applyStereoBiquad(drumStems.kickL, drumStems.kickR, 'peaking', 2900, 1.3, 1.4);

  // --- Snare & Tom Bus EQ ---
  applyStereoBiquad(drumStems.snareTomL, drumStems.snareTomR, 'highpass', 90, 0.707);
  applyStereoBiquad(drumStems.snareTomL, drumStems.snareTomR, 'peaking', 190, 1.2, 2.2);
  applyStereoBiquad(drumStems.snareTomL, drumStems.snareTomR, 'peaking', 4100, 1.4, -2.2);
  applyStereoBiquad(drumStems.snareTomL, drumStems.snareTomR, 'lowpass', 10200, 0.707);

  // --- Hats / Shaker / Crash Bus EQ ---
  applyStereoBiquad(drumStems.percL, drumStems.percR, 'highpass', 420, 0.707);
  applyStereoBiquad(drumStems.percL, drumStems.percR, 'highshelf', 9200, 0.707, -3.0);
  applyStereoBiquad(drumStems.percL, drumStems.percR, 'lowpass', 13500, 0.707);

  // --- Sidechain Ducking Envelopes ---
  const scBass = buildSidechainCurve(song.kickTimes, totalSamples, 0.56, 108);
  const scPad = buildSidechainCurve(song.kickTimes, totalSamples, 0.25, 130);
  const scArp = buildSidechainCurve(song.kickTimes, totalSamples, 0.22, 105);
  const scBrass = buildSidechainCurve(song.kickTimes, totalSamples, 0.24, 120);

  // --- Bass Bus EQ + Sidechain ---
  applyStereoBiquad(bassStem.L, bassStem.R, 'highpass', 30, 0.707);
  applyStereoBiquad(bassStem.L, bassStem.R, 'lowshelf', 82, 0.707, 1.6);
  applyStereoBiquad(bassStem.L, bassStem.R, 'peaking', 240, 1.25, -2.2);
  applyStereoBiquad(bassStem.L, bassStem.R, 'peaking', 760, 1.1, 1.0);
  applyStereoBiquad(bassStem.L, bassStem.R, 'lowpass', 2650, 0.707);
  applyGainCurve(bassStem.L, bassStem.R, scBass);

  // --- Juno Pad Bus EQ + Wide Stereo + Sidechain ---
  applyStereoBiquad(padStem.L, padStem.R, 'highpass', 185, 0.707);
  applyStereoBiquad(padStem.L, padStem.R, 'peaking', 340, 1.0, -2.4);
  applyStereoBiquad(padStem.L, padStem.R, 'peaking', 2500, 1.1, -2.2);
  applyStereoWidth(padStem.L, padStem.R, 1.38);
  applyGainCurve(padStem.L, padStem.R, scPad);

  // --- DX7 FM Electric Piano Bus EQ ---
  applyStereoBiquad(fmepStem.L, fmepStem.R, 'highpass', 155, 0.707);
  applyStereoBiquad(fmepStem.L, fmepStem.R, 'peaking', 440, 1.0, 0.8);
  applyStereoBiquad(fmepStem.L, fmepStem.R, 'peaking', 5200, 1.4, -1.2);
  applyStereoWidth(fmepStem.L, fmepStem.R, 1.24);

  // --- Sparkling Arp Bus EQ + Stereo + Sidechain ---
  applyStereoBiquad(arpStem.L, arpStem.R, 'highpass', 270, 0.707);
  applyStereoBiquad(arpStem.L, arpStem.R, 'peaking', 3300, 1.4, -1.4);
  applyStereoWidth(arpStem.L, arpStem.R, 1.18);
  applyGainCurve(arpStem.L, arpStem.R, scArp);

  // --- Lead Synth (Main + Harmony) Bus EQ, Creamy Warmth & Subtle Stereo Unison ---
  const leadL = new Float32Array(totalSamples);
  const leadR = new Float32Array(totalSamples);
  addInto(leadL, leadR, leadMain.L, leadMain.R, 1.0);
  addInto(leadL, leadR, leadHarm.L, leadHarm.R, 1.0);
  applyStereoBiquad(leadL, leadR, 'highpass', 200, 0.707);
  applyStereoBiquad(leadL, leadR, 'peaking', 860, 1.0, 1.4);
  applyStereoBiquad(leadL, leadR, 'peaking', 1700, 1.1, 1.2);
  applyStereoBiquad(leadL, leadR, 'peaking', 3600, 1.3, -2.6);
  applyStereoBiquad(leadL, leadR, 'lowpass', 8500, 0.707);
  for (let i = 0; i < totalSamples; i++) {
    leadL[i] = Math.tanh(leadL[i] * 1.16) * 0.92;
    leadR[i] = Math.tanh(leadR[i] * 1.16) * 0.92;
  }
  const leadChorus = new StereoChorus({ baseMs: 5.8, depthMs: 1.7, rateHz: 0.42, mix: 0.24, toneHz: 6400 });
  leadChorus.processBlock(leadL, leadR);

  // --- 80s Poly-Brass Bus EQ + Wide Stereo + Sidechain ---
  applyStereoBiquad(brassStem.L, brassStem.R, 'highpass', 175, 0.707);
  applyStereoBiquad(brassStem.L, brassStem.R, 'peaking', 680, 1.1, 1.2);
  applyStereoBiquad(brassStem.L, brassStem.R, 'peaking', 3700, 1.4, -1.8);
  applyStereoWidth(brassStem.L, brassStem.R, 1.30);
  applyGainCurve(brassStem.L, brassStem.R, scBrass);

  console.log('[4/5] Routing sends (Gated 80s Snare Plate, Dotted-8th Ping-Pong Delay, Lush FDN Hall)...');

  // --- Send Bus A: 80s Non-Linear Gated Reverb (Snare & Toms!) ---
  const gatedSendL = new Float32Array(totalSamples);
  const gatedSendR = new Float32Array(totalSamples);
  const gatedWetL = new Float32Array(totalSamples);
  const gatedWetR = new Float32Array(totalSamples);
  addInto(gatedSendL, gatedSendR, drumStems.snareTomL, drumStems.snareTomR, 1.0);
  const gatedRev = new GatedReverb({ decaySec: 1.6, preDelayMs: 11, damp: 0.36, hpHz: 250, lpHz: 5200, thresh: 0.14, holdMs: 158, releaseMs: 54 });
  gatedRev.processSend(gatedSendL, gatedSendR, gatedWetL, gatedWetR);
  applyStereoWidth(gatedWetL, gatedWetR, 1.35);

  // --- Send Bus B: Tempo-Synced Dotted-8th Stereo Ping-Pong Delay ---
  const delaySendL = new Float32Array(totalSamples);
  const delaySendR = new Float32Array(totalSamples);
  const delayWetL = new Float32Array(totalSamples);
  const delayWetR = new Float32Array(totalSamples);
  addInto(delaySendL, delaySendR, leadL, leadR, 0.44);
  addInto(delaySendL, delaySendR, arpStem.L, arpStem.R, 0.36);
  addInto(delaySendL, delaySendR, fmepStem.L, fmepStem.R, 0.20);
  const ppDelay = new PingPongDelay(beatSec * 0.75, beatSec * 0.75, 0.38, { hpHz: 340, lpHz: 3400 });
  ppDelay.processSend(delaySendL, delaySendR, delayWetL, delayWetR);

  // --- Send Bus C: Lush 8-Channel Hadamard FDN Hall Reverb ---
  const hallSendL = new Float32Array(totalSamples);
  const hallSendR = new Float32Array(totalSamples);
  const hallWetL = new Float32Array(totalSamples);
  const hallWetR = new Float32Array(totalSamples);
  addInto(hallSendL, hallSendR, drumStems.snareTomL, drumStems.snareTomR, 0.14);
  addInto(hallSendL, hallSendR, drumStems.percL, drumStems.percR, 0.18);
  addInto(hallSendL, hallSendR, padStem.L, padStem.R, 0.40);
  addInto(hallSendL, hallSendR, fmepStem.L, fmepStem.R, 0.38);
  addInto(hallSendL, hallSendR, arpStem.L, arpStem.R, 0.24);
  addInto(hallSendL, hallSendR, leadL, leadR, 0.42);
  addInto(hallSendL, hallSendR, brassStem.L, brassStem.R, 0.36);
  addInto(hallSendL, hallSendR, delayWetL, delayWetR, 0.28); // Delay feeds softly into hall!
  const hallRev = new LushReverb({ decaySec: 2.85, preDelayMs: 24, damp: 0.36, hpHz: 190, lpHz: 7200 });
  hallRev.processSend(hallSendL, hallSendR, hallWetL, hallWetR);
  applyStereoWidth(hallWetL, hallWetR, 1.35);

  // --- Mix Bus Summing (Careful Gain Staging!) ---
  const mixL = new Float32Array(totalSamples);
  const mixR = new Float32Array(totalSamples);

  addInto(mixL, mixR, drumStems.kickL, drumStems.kickR, 0.90);
  addInto(mixL, mixR, drumStems.snareTomL, drumStems.snareTomR, 0.81);
  addInto(mixL, mixR, drumStems.percL, drumStems.percR, 0.62);
  addInto(mixL, mixR, bassStem.L, bassStem.R, 0.84);
  addInto(mixL, mixR, padStem.L, padStem.R, 0.62);
  addInto(mixL, mixR, fmepStem.L, fmepStem.R, 0.82);
  addInto(mixL, mixR, arpStem.L, arpStem.R, 0.56);
  addInto(mixL, mixR, leadL, leadR, 0.92);
  addInto(mixL, mixR, brassStem.L, brassStem.R, 0.60);

  // Effects Returns
  addInto(mixL, mixR, gatedWetL, gatedWetR, 0.45);
  addInto(mixL, mixR, delayWetL, delayWetR, 0.46);
  addInto(mixL, mixR, hallWetL, hallWetR, 0.44);

  console.log('[5/5] Mastering (Mono-sub, tonal polish, bus glue, LUFS calibration, true-peak limiter)...');

  // Keep sub-115 Hz tight & phase-coherent in mono
  monoBelow(mixL, mixR, 115);

  // Subtle Analog Master Bus Tonal Polish (warm chest, silky non-fatiguing top)
  applyStereoBiquad(mixL, mixR, 'highpass', 26, 0.707);
  applyStereoBiquad(mixL, mixR, 'lowshelf', 68, 0.707, 1.2);
  applyStereoBiquad(mixL, mixR, 'peaking', 3300, 1.1, -0.8);
  applyStereoBiquad(mixL, mixR, 'highshelf', 11000, 0.707, -0.8);

  // Gentle Stereo Analog Bus Glue Compression (preserves transient snap & dynamic contrast!)
  const busComp = new StereoBusCompressor({
    threshDb: -14.5,
    ratio: 2.0,
    kneeDb: 6.0,
    attackMs: 24,
    releaseMs: 135,
    makeupDb: 0.6,
  });
  busComp.processBlock(mixL, mixR);

  // Calibrate Integrated Loudness right around -12.0 LUFS (smack in middle of -16 to -9 LUFS!)
  const preLufs = measureIntegratedLUFS(mixL, mixR);
  const targetLufs = -12.0;
  const gainDeltaDb = clamp(targetLufs - preLufs, -12.0, 12.0);
  const masterGain = dbToGain(gainDeltaDb);
  for (let i = 0; i < totalSamples; i++) {
    mixL[i] *= masterGain;
    mixR[i] *= masterGain;
  }

  // Zero-Latency 4x True-Peak Lookahead Mastering Limiter (ceiling -1.35 dBFS -> true peak strictly <= -1.2 dBFS!)
  const limStats = applyTruePeakLimiter(mixL, mixR, -1.35, 5.0, 115.0);

  // Micro 5ms start click-guard & micro 40ms tail-end safety ramp to exact zero (only at very end of silence tail!)
  const startFade = Math.round(0.005 * SR);
  for (let i = 0; i < startFade; i++) {
    const g = i / startFade;
    mixL[i] *= g;
    mixR[i] *= g;
  }
  const endSilenceGuard = Math.round(0.06 * SR);
  for (let i = 0; i < endSilenceGuard; i++) {
    const idx = totalSamples - endSilenceGuard + i;
    const g = 1.0 - i / endSilenceGuard;
    mixL[idx] *= g;
    mixR[idx] *= g;
  }

  const finalLufs = measureIntegratedLUFS(mixL, mixR);
  const outPath = path.resolve(process.cwd(), 'song.wav');
  const wavStats = writeWav16(outPath, mixL, mixR, masterPrng);

  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
  console.log(
    `Done in ${elapsed}s -> ${outPath} (${(wavStats.bytes / (1024 * 1024)).toFixed(2)} MB)\n` +
    `      Integrated LUFS: ${finalLufs.toFixed(2)} LUFS | Max Limiter GR: ${limStats.maxGainReductionDb.toFixed(2)} dB | Sample Peak: ${wavStats.peakDbfs.toFixed(2)} dBFS`
  );
}

main();
