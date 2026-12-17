import { useEffect, useRef, type RefObject } from 'react';
import type { Hud, Session } from '../app/session.ts';
import type { TableDef } from '../engine/types.ts';
import type { CameraMode } from '../render/camera.ts';

interface Props {
  hud: Hud;
  film: boolean;
  session: RefObject<Session | null>;
  camera: CameraMode;
  paused: boolean;
  def: TableDef;
  best: number;
  onMenu: () => void;
  onAgain: () => void;
}

/** the machine's dot-matrix display, mirrored onto the screen */
function DotMatrix({ session }: { session: RefObject<Session | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const src = session.current?.renderer.dmd.canvas;
      const dst = ref.current;
      if (src && dst) dst.getContext('2d')!.drawImage(src, 0, 0);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [session]);
  return <canvas ref={ref} width={768} height={192} className="w-full rounded-md" />;
}

export function GameHud({ hud, film, session, paused, def, best, onMenu, onAgain }: Props) {
  const playing = hud.driver === 'human';
  return (
    <div className="pointer-events-none absolute inset-0">
      <div className="panel absolute left-6 top-6 w-[min(24rem,26vw)] min-w-60 rounded-2xl p-3">
        <DotMatrix session={session} />
      </div>
      <div className="absolute bottom-6 left-6 w-[min(20rem,22vw)] min-w-52 space-y-3">
        {hud.goals.map((g) => (
          <div key={g.label} className="panel rounded-xl px-4 py-2">
            <div className="flex justify-between font-ui text-[11px] uppercase tracking-[0.2em]">
              <span className="text-cyan-100/70">{g.label}</span>
              <span className="text-gold">
                {g.value}/{g.target}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-glow to-coral transition-all duration-500" style={{ width: `${(100 * g.value) / g.target}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="absolute right-6 top-5 text-right">
        <div className="font-ui text-[11px] uppercase tracking-[0.35em] text-cyan-100/60">
          Ball {hud.ball} of {hud.balls}
          {hud.multiplier > 1 && <span className="ml-3 text-gold">bonus {hud.multiplier}x</span>}
        </div>
        <div className="font-display text-[clamp(1.6rem,2.8vw,3.4rem)] tabular-nums leading-tight text-white drop-shadow-[0_0_16px_rgba(46,230,255,0.75)]">
          {hud.score.toLocaleString('en-US')}
        </div>
        {hud.multiball && <div className="animate-pulse font-display text-3xl text-coral drop-shadow-[0_0_14px_rgba(255,63,180,0.9)]">MULTIBALL</div>}
        {hud.mode && (
          <div className="font-display text-2xl uppercase text-gold">
            {hud.mode} {Math.ceil(hud.modeLeft)}
          </div>
        )}
      </div>
      {!film && (
        <div className="pointer-events-auto absolute bottom-6 right-6 flex flex-col items-end gap-2">
          {playing && hud.onPlunger && hud.phase !== 'over' && (
            <div className="panel rounded-xl px-4 py-2 font-ui text-sm">
              Hold <b className="text-glow">SPACE</b>, release to launch
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-gradient-to-r from-glow via-gold to-coral" style={{ width: `${Math.max(0, hud.charge) * 100}%` }} />
              </div>
            </div>
          )}
          {hud.driver === 'auto' && (
            <div className="panel rounded-xl px-4 py-2 font-ui text-sm">
              The machine is playing. <b className="text-glow">ENTER</b> to take over
            </div>
          )}
          <div className="font-ui text-[11px] text-cyan-100/40">
            {def.name} · best {best.toLocaleString('en-US')} · {hud.fps} fps
          </div>
          <button onClick={onMenu} className="panel cursor-pointer rounded-lg px-4 py-1.5 font-ui text-xs hover:border-glow">
            Menu (Esc)
          </button>
        </div>
      )}
      {paused && (
        <div className="absolute inset-0 grid place-items-center bg-black/45">
          <div className="font-display text-5xl text-white">PAUSED</div>
        </div>
      )}
      {hud.phase === 'over' && playing && (
        <div className="absolute inset-0 grid place-items-center">
          <div className="panel pointer-events-auto rounded-3xl px-14 py-10 text-center">
            <div className="font-ui text-sm uppercase tracking-[0.4em] text-gold">Game over</div>
            <div className="my-3 font-display text-6xl text-white drop-shadow-[0_0_20px_rgba(46,230,255,0.8)]">{hud.score.toLocaleString('en-US')}</div>
            {hud.score >= best && hud.score > 0 && <div className="mb-3 font-ui text-coral">NEW HIGH SCORE</div>}
            <button onClick={onAgain} className="cursor-pointer rounded-xl bg-glow px-8 py-3 font-display text-xl text-abyss">
              Play again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
