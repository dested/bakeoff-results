// Synthesizes a quiet, physical brass latching push-switch click using Web Audio.
// Strictly silent until user interaction, and respects the sound toggle.

let ctx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctx) {
    try {
      ctx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function playSwitchClick(turningOn: boolean, enabled: boolean): void {
  if (!enabled) return;
  const audio = getAudioContext();
  if (!audio) return;

  const now = audio.currentTime;

  // Short filtered noise transient simulating mechanical detent contact
  const dur = 0.022;
  const bufSize = Math.floor(audio.sampleRate * dur);
  const buffer = audio.createBuffer(1, bufSize, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    const env = Math.exp(-i / (bufSize * 0.16));
    data[i] = (Math.random() * 2 - 1) * env;
  }

  const noise = audio.createBufferSource();
  noise.buffer = buffer;

  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(turningOn ? 2150 : 1680, now);
  filter.Q.setValueAtTime(2.6, now);

  const noiseGain = audio.createGain();
  noiseGain.gain.setValueAtTime(0.11, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(audio.destination);
  noise.start(now);

  // Subtle solid-brass body resonance thump
  const osc = audio.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(turningOn ? 310 : 255, now);
  osc.frequency.exponentialRampToValueAtTime(110, now + 0.036);

  const oscGain = audio.createGain();
  oscGain.gain.setValueAtTime(0.065, now);
  oscGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.038);

  osc.connect(oscGain);
  oscGain.connect(audio.destination);
  osc.start(now);
  osc.stop(now + 0.042);
}
