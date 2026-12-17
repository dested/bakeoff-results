import { useEffect, useRef } from 'react';
import { useApp } from '../app/store';
import type { TableDef } from '../engine/types';
import { act, FitName, Key, useKeydown, useTable, useUi } from './bits';
import { colorOf, fontOf, num } from './theme';

export function Menu() {
  const table = useTable(), tables = useApp((s) => s.tables), settings = useUi((s) => s.settings), ready = useApp((s) => s.ready);

  useKeydown((e) => {
    if (useUi.getState().settings || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const { tables, currentId } = useApp.getState();
      if (tables.length < 2) return;
      const i = tables.findIndex((t) => t.id === currentId), n = (i + (e.key === 'ArrowRight' ? 1 : -1) + tables.length) % tables.length;
      e.preventDefault();
      act().blip('move');
      act().selectTable(tables[n].id);
    } else if (e.key === 'Enter' && !e.repeat) {
      // A button reached with Tab keeps its own Enter
      const on = document.activeElement;
      if (on instanceof HTMLButtonElement && on.matches(':focus-visible') && !on.dataset.table) return;
      e.preventDefault();
      act().blip('ok');
      act().play();
    }
  });

  if (!table) return ready ? null : <p className="caps absolute bottom-12 left-14 animate-appear text-lg text-paper/60">Setting up the machine</p>;
  return (
    <div className={`transition-opacity duration-200 ${settings ? 'pointer-events-none opacity-0' : ''}`} inert={settings}>
      {/* just enough shade on the left for cream type to sit on */}
      <div className="absolute inset-y-0 left-0 w-[46%] bg-linear-to-r from-night via-night/75 via-45% to-transparent phone:hidden" />
      <div className="absolute inset-x-0 bottom-0 hidden h-[85%] bg-linear-to-t from-night via-night/80 via-55% to-transparent phone:portrait:block" />
      <div className="absolute inset-y-0 left-0 hidden w-[75%] bg-linear-to-r from-night via-night/80 via-55% to-transparent phone:landscape:block" />

      <div className="absolute inset-y-0 left-0 flex w-[33rem] max-w-[32vw] flex-col gap-8 short:gap-5 py-11 pl-14 max-lg:max-w-[42vw] short:py-7 phone:gap-3 phone:p-5 phone:portrait:w-full phone:portrait:max-w-none phone:portrait:justify-end phone:landscape:w-1/2 phone:landscape:max-w-none">
        <header key={table.id} className="w-[116%] animate-slip phone:w-full">
          <FitName text={table.name} font={fontOf(table)} max={9.5} className="title-shade text-paper" />
          {table.tagline && <p className="mt-4 text-[1.65rem] leading-tight font-medium text-balance text-paper/90 phone:mt-2 phone:text-xl phone:landscape:hidden">{table.tagline}</p>}
        </header>

        <nav className="mt-auto flex flex-col gap-4 phone:order-last phone:mt-0 phone:gap-3.5">
          <button className="enamel group pointer-events-auto flex h-[5.6rem] items-center justify-between px-8 phone:h-16 phone:px-6" onClick={() => { act().blip('ok'); act().play(); }}>
            <span className="text-[3.5rem] leading-none font-bold tracking-[0.08em] phone:text-4xl">PLAY</span>
            <Key className="text-[1.15rem] opacity-90 coarse:hidden">Enter</Key>
          </button>
          <div className="grid grid-cols-[1.35fr_1fr_1fr] gap-2.5">
            {([['Watch it play', () => act().watch()], ['Workshop', () => act().openWorkshop(table.id)], ['Settings', () => useUi.setState({ settings: true })]] as const).map(([label, go]) => (
              <button key={label} onClick={() => { act().blip('ok'); go(); }} className="bakelite caps pointer-events-auto h-11 px-2 text-[1.05rem] whitespace-nowrap phone:text-sm">{label}</button>
            ))}
          </div>
        </nav>

        <ScoreCard table={table} />
        {tables.length > 0 && <Picker tables={tables} current={table.id} />}
      </div>
    </div>
  );
}

function ScoreCard({ table }: { table: TableDef }) {
  const scores = useApp((s) => s.highScores[table.id]);
  const rows = [0, 1, 2, 3, 4].map((i) => scores?.[i]);
  return (
    <section key={table.id} className="stock card ruled shrink-0 animate-appear px-7 pt-5 pb-5 short:px-6 short:pt-4 short:pb-4 phone:hidden">
      <h2 className="caps border-b-[0.13rem] border-ink pb-1 text-center text-[1.15rem] leading-none font-bold tracking-[0.12em]">High scores</h2>
      <ol className="mt-2 text-[1.3rem] leading-[1.5] font-semibold tabular-nums short:leading-[1.35]">
        {rows.map((r, i) => (
          <li key={i} className={`flex items-baseline gap-3 ${i === 0 && r ? 'text-accent-ink' : ''} ${i > 2 ? 'short:hidden' : ''}`}>
            <span className="w-4 text-right opacity-60">{i + 1}</span>
            {r ? <span className="tracking-[0.1em]">{r.name}</span> : i === 0 && <span className="font-medium">Nobody yet</span>}
            <span className="h-[0.1rem] flex-1 bg-[radial-gradient(circle,currentColor_36%,transparent_40%)] bg-[length:0.45rem_0.1rem] opacity-50" />
            {r && <span>{num(r.score)}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Picker({ tables, current }: { tables: TableDef[]; current: string }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    row.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [current]);
  return (
    <div ref={row} role="group" aria-label="Tables" className={`scroll-none pointer-events-auto -mx-3 flex shrink-0 gap-3 overflow-x-auto px-3 pt-3 pb-2 ${tables.length > 4 ? 'mask-r-from-88%' : ''}`}>
      {tables.map((t) => <TableCard key={t.id} table={t} on={t.id === current} />)}
    </div>
  );
}

function TableCard({ table, on }: { table: TableDef; on: boolean }) {
  const thumb = useApp((s) => s.thumbs[table.id]), local = useApp((s) => s.localIds.includes(table.id));
  return (
    <button
      data-table={table.id} aria-pressed={on} title={local ? `${table.name} (made in this browser)` : table.name}
      onClick={() => { if (on) return; act().blip('move'); act().selectTable(table.id); }}
      className={`stock card w-[calc((100%-2.25rem)/4)] shrink-0 p-1.5 pb-0 transition-[transform,filter] duration-200 ease-snap phone:w-[5.2rem] ${on ? '-translate-y-2' : 'brightness-[.62] hover:-translate-y-1 hover:brightness-90'}`}
    >
      <span className="relative block aspect-[514/1067] overflow-hidden bg-ink max-h-[13.2rem] w-full short:max-h-[10rem] phone:max-h-[6.5rem] phone:landscape:max-h-[3.6rem]" style={{ backgroundColor: colorOf(table, table.theme?.cabinet, 'var(--ink)') }}>
        {thumb
          ? <img src={thumb} alt="" draggable={false} className="absolute inset-0 size-full animate-appear object-cover object-[50%_20%]" />
          : <span className="absolute inset-0 grid place-items-center text-5xl text-paper/80" style={{ fontFamily: fontOf(table) }}>{table.name[0]}</span>}
      </span>
      <span className="flex h-9 items-center justify-center overflow-hidden text-center text-[0.95rem] leading-none font-semibold phone:h-7 phone:text-[0.8rem]">{table.name}</span>
      <span className={`absolute inset-x-0 -bottom-2 h-1 bg-lit transition-opacity duration-200 ${on ? '' : 'opacity-0'}`} />
    </button>
  );
}
