import type { Sample } from './dsp';
import { renderNote } from './instruments';
import { renderDrum } from './drums';
import { renderIr, renderLoop, renderSfx } from './sfx';

/** Keys: "n:inst:midi", "d:drum:variant", "s:sfx:variant", "l:loop", "r:impulseResponse" */
export function renderKey(key: string): Sample {
  const [k, name, v] = key.split(':');
  if (k === 'n') return renderNote(name, +v);
  if (k === 'd') return renderDrum(name, +v);
  if (k === 's') return renderSfx(name, +v);
  return k === 'l' ? renderLoop(name) : renderIr(name);
}
