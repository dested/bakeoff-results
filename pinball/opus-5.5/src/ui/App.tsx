import { useEffect, useRef } from 'react';
import { useApp } from '../app/store';
import { act, useTable, useUi } from './bits';
import { Menu } from './Menu';
import { Play } from './Play';
import { SettingsCard } from './SettingsCard';
import { themeVars } from './theme';
import { Workshop } from './workshop/Workshop';

/** Everything that isn't the machine: an overlay above the WebGL canvas. */
export default function App() {
  const screen = useApp((s) => s.screen), settings = useUi((s) => s.settings), table = useTable();
  const last = useRef(screen);
  useEffect(() => {
    if (screen !== last.current) useUi.setState({ settings: false, fromWorkshop: screen === 'play' && (last.current === 'workshop' || useUi.getState().fromWorkshop) });
    last.current = screen;
  }, [screen]);
  if (screen === 'film') return null;
  return (
    <div className="ui pointer-events-none fixed inset-0 z-10 overflow-hidden font-sans text-paper select-none" style={themeVars(table)}>
      {screen === 'menu' && <Menu />}
      {screen === 'play' && <Play />}
      {screen === 'workshop' && <Workshop />}
      {settings && <SettingsCard />}
      <SoundNote />
    </div>
  );
}

function SoundNote() {
  const blocked = useApp((s) => s.soundBlocked), ready = useApp((s) => s.ready);
  if (!blocked || !ready) return null;
  return (
    <button onClick={(e) => { e.currentTarget.blur(); act().unlockAudio(); }} className="pointer-events-auto absolute top-4 right-5 animate-appear text-[0.95rem] font-medium text-paper/70 underline decoration-paper/30 underline-offset-4 transition-colors hover:text-lit phone:top-3 phone:right-3">
      Click for sound
    </button>
  );
}
