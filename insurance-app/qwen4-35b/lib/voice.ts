// Narration for film mode via the browser's built-in speech (no remote assets).
let voice: SpeechSynthesisVoice | null = null;
let picked = false;

function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  if (picked) return voice;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;
  picked = true;
  const prefer = [
    /samantha/i,
    /google us english/i,
    /victoria/i,
    /zira/i,
    /jenny/i,
    /aria/i,
    /en[-_]US/i,
    /en/i,
  ];
  for (const re of prefer) {
    const v = voices.find((x) => re.test(x.name) || re.test(x.lang));
    if (v) {
      voice = v;
      break;
    }
  }
  if (!voice) voice = voices[0];
  return voice;
}

export function voiceAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speak(text: string, opts: { rate?: number; pitch?: number; onEnd?: () => void } = {}) {
  if (!voiceAvailable()) {
    opts.onEnd?.();
    return;
  }
  try {
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice();
    if (v) u.voice = v;
    u.rate = opts.rate ?? 1.04;
    u.pitch = opts.pitch ?? 1.0;
    u.volume = 1;
    u.onend = () => opts.onEnd?.();
    u.onerror = () => opts.onEnd?.();
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    opts.onEnd?.();
  }
}

export function stopSpeaking() {
  if (!voiceAvailable()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {}
}

// Some browsers load voices asynchronously.
export function warmVoices() {
  if (!voiceAvailable()) return;
  try {
    window.speechSynthesis.getVoices();
    let n = 0;
    const iv = setInterval(() => {
      n += 1;
      pickVoice();
      if (voice || n > 10) clearInterval(iv);
    }, 250);
  } catch {}
}