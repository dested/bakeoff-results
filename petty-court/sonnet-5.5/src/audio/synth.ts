// Public facade of the platform-free DSP layer. Everything returns Float32Array mono buffers at the sample rate you pass.
export { SFX_NAMES, renderSfx, renderRoll, renderBlip, sfxVariants, blipPattern, blipStep, blipKey } from './recipes';
export type { SfxName, BlipVoice } from './recipes';
export { MUSIC_TRACKS, renderMusic, renderMusicSteps } from './score';
export type { MusicTrack } from './score';
export { renderSfxSteps } from './recipes';
export { renderRollSteps } from './recipes';
