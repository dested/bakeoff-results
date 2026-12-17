import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { DEFAULT_SETTINGS, useApp, type Settings } from '../app/store';
import { act, Key, useDialogFocus, useKeydown, useUi } from './bits';
import { Shade } from './Play';
import { keyName } from './theme';

const CAMERAS = [['follow', 'Follow ball'], ['full', 'Whole table'], ['low', 'Low'], ['top', 'From above']] as const;
const QUALITY = [['high', 'High'], ['medium', 'Medium'], ['low', 'Low']] as const;
const KEYS = [['left', 'Left flipper'], ['right', 'Right flipper'], ['plunge', 'Launch'], ['nudgeLeft', 'Nudge left'], ['nudgeRight', 'Nudge right'], ['nudgeUp', 'Nudge up']] as const;
type Control = keyof Settings['keys'];

export function SettingsCard() {
  const ref = useRef<HTMLDivElement>(null), s = useApp((a) => a.settings);
  const close = () => { act().blip('back'); useUi.setState({ settings: false }); };
  useDialogFocus(ref);
  useKeydown((e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
  const set = (p: Partial<Settings>) => act().setSettings(p);
  return (
    <>
      <Shade />
      <div className="pointer-events-auto absolute top-1/2 left-14 w-[31rem] -translate-y-1/2 phone:left-1/2 phone:w-[calc(100%-1.5rem)] phone:max-w-[31rem] phone:-translate-x-1/2">
        <div ref={ref} role="dialog" aria-label="Settings" className="stock card ruled scroll-none max-h-[calc(100vh-2rem)] animate-slip overflow-y-auto px-9 pt-7 pb-8 phone:px-6">
          <div className="flex items-baseline justify-between border-b-[0.2rem] border-ink pb-1.5">
            <h2 className="caps text-[1.9rem] leading-none font-bold">Settings</h2>
            <button data-first onClick={close} className="caps px-1 text-[1.15rem] transition-colors hover:text-accent-ink">Done</button>
          </div>

          <div className="mt-3 grid grid-cols-[6.5rem_1fr] items-center gap-x-4 gap-y-1">
            {([['master', 'Volume'], ['sfx', 'Machine'], ['music', 'Music']] as const).map(([k, label]) => (
              <Line key={k} label={label}>
                <div className="flex items-center gap-3">
                  <input type="range" min={0} max={100} value={Math.round(s[k] * 100)} aria-label={label} className="slider" style={{ '--v': `${s[k] * 100}%` } as CSSProperties}
                    onChange={(e) => set({ [k]: +e.target.value / 100 })} onPointerUp={() => act().blip('move')} />
                  <span className="w-7 text-right text-[1.1rem] font-semibold tabular-nums">{Math.round(s[k] * 100)}</span>
                </div>
              </Line>
            ))}
            <Line label="Camera"><Pick options={CAMERAS} value={s.camera} onPick={(camera) => set({ camera })} name="Camera" /></Line>
            <Line label="Picture"><Pick options={QUALITY} value={s.quality} onPick={(quality) => set({ quality })} name="Picture quality" /></Line>
            <Line label="Shake"><Pick options={[['on', 'On'], ['off', 'Off']] as const} value={s.shake ? 'on' : 'off'} onPick={(v) => set({ shake: v === 'on' })} name="Camera shake" /></Line>
          </div>

          <div className="mt-4 border-t-[0.13rem] border-ink pt-3 coarse:hidden"><KeyTable keys={s.keys} onChange={(keys) => set({ keys })} /></div>
        </div>
      </div>
    </>
  );
}

const Line = ({ label, children }: { label: string; children: ReactNode }) => <><span className="caps text-[1.1rem]">{label}</span><div className="py-1">{children}</div></>;

function Pick<T extends string>({ options, value, onPick, name }: { options: readonly (readonly [T, string])[]; value: T; onPick: (v: T) => void; name: string }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex">
      {options.map(([v, label]) => (
        <button key={v} role="radio" aria-checked={v === value} onClick={() => { act().blip('move'); onPick(v); }} className="print -ml-[0.1rem] h-9 flex-1 rounded-none px-1 text-[1.1rem] leading-none font-semibold whitespace-nowrap first:ml-0">{label}</button>
      ))}
    </div>
  );
}

function KeyTable({ keys, onChange }: { keys: Settings['keys']; onChange: (k: Settings['keys']) => void }) {
  const [wait, setWait] = useState<{ control: Control; slot: number } | null>(null);
  const state = useRef({ keys, onChange });
  state.current = { keys, onChange };
  useEffect(() => {
    if (!wait) return;
    const on = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      const { keys, onChange } = state.current;
      if (e.code !== 'Escape') {
        const clear = e.code === 'Backspace' || e.code === 'Delete';
        // one key, one job: take it away from whatever had it
        const next = Object.fromEntries(Object.entries(keys).map(([c, codes]) => [c, codes.filter((k, i) => k !== e.code || (c === wait.control && i === wait.slot))])) as Settings['keys'];
        const mine = [...keys[wait.control]];
        if (clear) { if (mine.length > 1) mine.splice(wait.slot, 1); } else mine[wait.slot] = e.code;
        next[wait.control] = [...new Set(mine)];
        // never leave the other one without a key: give it the old one in return
        const given = keys[wait.control][wait.slot];
        for (const c of Object.keys(next) as Control[]) if (!next[c].length && given) next[c] = [given];
        onChange(next);
        act().blip('ok');
      }
      setWait(null);
    };
    const cancel = () => setWait(null);
    window.addEventListener('keydown', on, true);
    window.addEventListener('pointerdown', cancel);
    return () => { window.removeEventListener('keydown', on, true); window.removeEventListener('pointerdown', cancel); };
  }, [wait]);
  return (
    <>
      <div className="grid grid-cols-[6.5rem_1fr] items-center gap-x-4 gap-y-2">
        {KEYS.map(([control, label]) => {
          const codes = keys[control], slots = codes.length < 3 ? [...codes, ''] : codes;
          return (
            <div key={control} className="contents">
              <span className="text-[1.15rem] leading-none font-semibold whitespace-nowrap">{label}</span>
              <div className="flex gap-2">
                {slots.map((code, slot) => {
                  const on = wait?.control === control && wait.slot === slot;
                  return (
                    <button key={slot} aria-label={code ? `${label}: ${keyName(code)}. Change` : `Add a key for ${label}`} onClick={() => setWait({ control, slot })}
                      className={`transition-colors duration-150 ${on ? 'text-accent-ink' : code ? 'hover:text-accent-ink' : 'text-ink/45 hover:text-accent-ink'}`}>
                      <Key className={`text-[1.05rem] ${on ? 'animate-lamp' : ''} ${code || on ? '' : 'border-dashed shadow-none'}`}>{on ? 'Press a key' : code ? keyName(code) : '+'}</Key>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-baseline justify-between text-[1.05rem] leading-tight font-medium">
        <span className="text-ink/75">{wait ? 'Esc cancels, Backspace removes it.' : 'Click a key to change it.'}</span>
        <button onClick={() => { act().blip('ok'); onChange(DEFAULT_SETTINGS.keys); }} className="underline underline-offset-4 transition-colors hover:text-accent-ink">Put the keys back</button>
      </div>
    </>
  );
}
