// One entry point for everything that is rendered ahead of time. Runs in the workers.
import { renderNote } from './instruments';
import { renderMech, renderRoll, renderSpace, type MechName, type RollName } from './mechanics';
import type { Sample } from './dsp';
import type { SoundKit } from './spec';

/** Keys: "note:<inst>:<midi>:<variant>", "mech:<kit>:<name>:<variant>:<layer>", "roll:<surface>", "space:<name>". */
export function render(key: string, sr: number): Sample {
  const [kind, a, b, c, d] = key.split(':');
  if (kind === 'note') return renderNote(sr, a, +b, +c);
  if (kind === 'mech') return renderMech(sr, a as SoundKit, b as MechName, +c, +d);
  if (kind === 'roll') return renderRoll(sr, a as RollName);
  return renderSpace(sr, a);
}
