import { useEffect, useRef, useState, useCallback } from 'react'
import { defaultConfig } from './pinball/config'
import type { PinballConfig } from './pinball/config'
import { PinballEngine } from './pinball/engine'
import { sfx } from './pinball/audio'

function drawTable(ctx:CanvasRenderingContext2D, eng:PinballEngine, flash:number){
  const cfg=eng.cfg
  const W=cfg.table.width, H=cfg.table.height
  // background
  const g=ctx.createLinearGradient(0,0,0,H)
  g.addColorStop(0,'#0b0f1e')
  g.addColorStop(1,'#141a33')
  ctx.fillStyle=g
  ctx.fillRect(0,0,W,H)

  // grid
  ctx.strokeStyle='rgba(255,255,255,0.04)'; ctx.lineWidth=1
  for(let x=0;x<W;x+=40){ ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke() }
  for(let y=0;y<H;y+=40){ ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke() }

  // subtle outer glow
  ctx.strokeStyle='#1e2a5a'; ctx.lineWidth=4
  ctx.strokeRect(2,2,W-4,H-4)

  // walls
  ctx.strokeStyle='#6affff'; ctx.lineWidth=3; ctx.lineCap='round'; ctx.shadowColor='#6affff'; ctx.shadowBlur=6
  for(const w of cfg.walls){
    ctx.beginPath(); ctx.moveTo(w.a.x,w.a.y); ctx.lineTo(w.b.x,w.b.y); ctx.stroke()
  }
  ctx.shadowBlur=0

  // lane divider accent
  ctx.strokeStyle='rgba(255,255,255,0.15)'; ctx.lineWidth=1
  ctx.beginPath(); ctx.moveTo(cfg.plungerLaneX,0); ctx.lineTo(cfg.plungerLaneX,H); ctx.stroke()

  // bumpers
  for(let i=0;i<cfg.bumpers.length;i++){
    const b=cfg.bumpers[i]
    const hit=eng.state.bumperHits[i]>0 ? Math.min(1, 0.5+ Math.sin(eng.state.seconds*20+i)*0.1) : 1
    ctx.fillStyle=b.color
    ctx.shadowColor=b.color; ctx.shadowBlur=18*hit
    ctx.beginPath(); ctx.arc(b.pos.x,b.pos.y,b.r,0,Math.PI*2); ctx.fill()
    ctx.shadowBlur=0
    // inner
    ctx.fillStyle='rgba(255,255,255,0.9)'
    ctx.beginPath(); ctx.arc(b.pos.x-6,b.pos.y-6,b.r*0.28,0,Math.PI*2); ctx.fill()
    // ring
    ctx.strokeStyle='white'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(b.pos.x,b.pos.y,b.r,0,Math.PI*2); ctx.stroke()
  }
  // targets
  for(const t of cfg.targets){
    ctx.fillStyle=t.color
    ctx.shadowColor=t.color; ctx.shadowBlur=10
    ctx.fillRect(t.pos.x - t.size.x/2, t.pos.y - t.size.y/2, t.size.x, t.size.y)
    ctx.shadowBlur=0
    ctx.strokeStyle='white'; ctx.strokeRect(t.pos.x - t.size.x/2, t.pos.y - t.size.y/2, t.size.x, t.size.y)
  }

  // lanes indicators
  if(cfg.lanes) for(const l of cfg.lanes){
    ctx.fillStyle='rgba(255,230,0,0.12)'
    ctx.fillRect(l.pos.x - l.size.x/2, l.pos.y - l.size.y/2, l.size.x,l.size.y)
    ctx.strokeStyle='rgba(255,230,0,0.6)'; ctx.strokeRect(l.pos.x - l.size.x/2, l.pos.y - l.size.y/2, l.size.x,l.size.y)
  }

  // flippers
  const drawFlipper=(pivot:{x:number,y:number}, angle:number, _left:boolean)=>{
    const len=cfg.flipper.length
    const tip={x:pivot.x+Math.cos(angle)*len, y:pivot.y+Math.sin(angle)*len}
    // shadow
    ctx.strokeStyle='#00e5ff'
    ctx.lineWidth=18
    ctx.lineCap='round'
    ctx.shadowColor='#00e5ff'; ctx.shadowBlur=12
    ctx.beginPath(); ctx.moveTo(pivot.x,pivot.y); ctx.lineTo(tip.x,tip.y); ctx.stroke()
    ctx.shadowBlur=0
    ctx.strokeStyle='#eaffff'
    ctx.lineWidth=8
    ctx.beginPath(); ctx.moveTo(pivot.x,pivot.y); ctx.lineTo(tip.x,tip.y); ctx.stroke()
    // pivot
    ctx.fillStyle='#222'
    ctx.beginPath(); ctx.arc(pivot.x,pivot.y,10,0,Math.PI*2); ctx.fill()
    ctx.fillStyle='#00e5ff'; ctx.beginPath(); ctx.arc(pivot.x,pivot.y,5,0,Math.PI*2); ctx.fill()
  }
  drawFlipper(cfg.flipper.leftPivot, eng.state.flipperLeft, true)
  drawFlipper(cfg.flipper.rightPivot, eng.state.flipperRight, false)

  // drain flash
  if(flash>0){
    ctx.fillStyle=`rgba(255,50,50,${flash*0.25})`
    ctx.fillRect(0,cfg.drainY-40,W,H-cfg.drainY+40)
  }

  // balls
  for(const b of eng.state.balls){
    const grad=ctx.createRadialGradient(b.x-5,b.y-5,2,b.x,b.y,b.r)
    grad.addColorStop(0,'#ffffff')
    grad.addColorStop(0.5,'#ffd6a0')
    grad.addColorStop(1,'#ff3b30')
    ctx.fillStyle=grad
    ctx.shadowColor='rgba(255,80,80,0.8)'; ctx.shadowBlur=12
    ctx.beginPath(); ctx.arc(b.x,b.y,b.r,0,Math.PI*2); ctx.fill()
    ctx.shadowBlur=0
    ctx.strokeStyle='white'; ctx.lineWidth=1; ctx.beginPath(); ctx.arc(b.x,b.y,b.r,0,Math.PI*2); ctx.stroke()
  }
}

export default function App(){
  const canvasRef=useRef<HTMLCanvasElement>(null)
  const engRef=useRef<PinballEngine|null>(null)
  const [score,setScore]=useState(0)
  const [ballsLeft,setBallsLeft]=useState(3)
  const [cfg,setCfg]=useState<PinballConfig>(defaultConfig)
  const [configText,setConfigText]=useState(()=>JSON.stringify(defaultConfig,null,2))
  const [flash,setFlash]=useState(0)
  const [muted,setMuted]=useState(false)
  const [film,setFilm]=useState(false)
  const isFilm = new URLSearchParams(location.search).get('film')==='1'

  const initEngine=useCallback((seed:string|number, cfgOverride?:PinballConfig)=>{
    const c=cfgOverride||cfg
    const eng=new PinballEngine(c, seed)
    eng.spawnBall()
    engRef.current=eng
    setScore(0); setFlash(0)
  },[cfg])

  // init
  useEffect(()=>{
    const seed = isFilm ? 'film-seed-42' : Date.now().toString()
    setFilm(isFilm)
    initEngine(seed)
  },[])

  // expose window.__pinball
  useEffect(()=>{
    (window as any).__pinball={
      newGame:(seed:any)=>{
        const c=JSON.parse(JSON.stringify(cfg)) as PinballConfig
        const eng=new PinballEngine(c, seed??Date.now())
        eng.spawnBall()
        engRef.current=eng
        setBallsLeft(3)
        // reset visuals
        return { score:0 }
      },
      play:(seed:any,balls:number)=>{
        const c=JSON.parse(JSON.stringify(cfg)) as PinballConfig
        return PinballEngine.playFast(c, seed, balls??3)
      },
      getConfig:()=> cfg,
      setConfig:(json:string)=>{
        try{ const nc=JSON.parse(json); setCfg(nc); setConfigText(JSON.stringify(nc,null,2)); return true }catch{return false}
      }
    }
  },[cfg])

  // input handling
  useEffect(()=>{
    const down=(e:KeyboardEvent)=>{
      if(e.code==='ArrowLeft' || e.code==='KeyA') engRef.current?.setFlippers(true, engRef.current.state.flipRightPressed)
      if(e.code==='ArrowRight' || e.code==='KeyD') engRef.current?.setFlippers(engRef.current.state.flipLeftPressed, true)
      if(e.code==='Space'){ engRef.current?.launch(1450); sfx.launch() }
      if(e.code==='KeyM'){ setMuted(m=>!m); sfx.enabled=!muted }
    }
    const up=(e:KeyboardEvent)=>{
      if(e.code==='ArrowLeft' || e.code==='KeyA') engRef.current?.setFlippers(false, engRef.current?.state.flipRightPressed||false)
      if(e.code==='ArrowRight' || e.code==='KeyD') engRef.current?.setFlippers(engRef.current?.state.flipLeftPressed||false, false)
    }
    window.addEventListener('keydown',down)
    window.addEventListener('keyup',up)
    return ()=>{ window.removeEventListener('keydown',down); window.removeEventListener('keyup',up)}
  },[muted])

  // main loop
  useEffect(()=>{
    let raf=0
    let last=performance.now()
    let acc=0
    const loop=(now:number)=>{
      raf=requestAnimationFrame(loop)
      const dt=Math.min(0.05,(now-last)/1000); last=now
      const eng=engRef.current
      if(!eng) return
      // film autopilot: simple AI tracking ball
      if(isFilm || film){
        // find lowest ball (closest to flippers)
        let target:null|typeof eng.state.balls[0]=null
        for(const b of eng.state.balls) if(!target || b.y>target.y) target=b
        if(target){
          // if ball approaching left flipper zone
          const threshY=700
          let left=false, right=false
          if(target.y>threshY && target.vy>0){
            // predict x at flipper y
            const timeToFlipper=(860-target.y)/Math.max(50,target.vy)
            const predX=target.x + target.vx*timeToFlipper
            if(predX < 300) left=true
            else if(predX>300) right=true
            // also if ball already near flipper
            if(target.x < 280 && target.y>780) left=true
            if(target.x > 320 && target.y>780) right=true
          }
          // launch auto if in lane
          if(target.x>cfg.plungerLaneX && target.y>800 && target.vy> -100){
            eng.launch(1380)
          }
          eng.setFlippers(left,right)
          // tiny nudge to keep game alive: auto-plunge if no ball velocity
          // already handled
        }
        // ensure ball exists: respawn after drain
        if(eng.state.balls.length===0 && eng.state.drained<3){
          eng.spawnBall()
          eng.launch(1350)
        }
      }

      // step physics with fixed dt
      acc+=dt
      const prevScore=eng.state.score
      const prevDrained=eng.state.drained
      while(acc>=eng.dt){
        eng.step()
        acc-=eng.dt
      }
      if(eng.state.score!==prevScore) sfx.bumper()
      if(eng.state.drained!==prevDrained){ sfx.drain(); setFlash(1); setBallsLeft(3-eng.state.drained) }
      if(flash>0) setFlash(f=>Math.max(0,f-0.05))
      setScore(eng.state.score)

      // sound for flipper press visual? already
      // render
      const cvs=canvasRef.current
      if(cvs){
        const ctx=cvs.getContext('2d')!
        ctx.clearRect(0,0,cvs.width,cvs.height)
        drawTable(ctx,eng,flash)
        // film overlay score big
        if(isFilm){
          ctx.fillStyle='rgba(0,0,0,0.55)'
          ctx.fillRect(0,0,600,70)
          ctx.fillStyle='#fff'
          ctx.font='700 34px system-ui'
          ctx.fillText(`SCORE ${eng.state.score}`,18,44)
          ctx.font='14px system-ui'
          ctx.fillText(`NEON VOID • ${eng.state.drained}/3 DRAINED • ${Math.floor(eng.state.seconds)}s`, 300,44)
        }
      }
    }
    raf=requestAnimationFrame(loop)
    return ()=>cancelAnimationFrame(raf)
  },[flash,cfg,isFilm,film])

  const applyConfig=()=>{
    try{
      const nc=JSON.parse(configText) as PinballConfig
      setCfg(nc)
      initEngine(Date.now().toString(), nc)
    }catch(e:any){ alert('Invalid JSON: '+e.message)}
  }

  return (
    <div className="min-h-screen bg-[#070a18] text-white flex flex-col">
      {/* header */}
      <header className="h-16 border-b border-white/10 flex items-center px-6 justify-between bg-black/30 backdrop-blur sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-gradient-to-br from-cyan-400 to-fuchsia-500 grid place-items-center font-black">P</div>
          <h1 className="text-xl font-black tracking-widest">NEON VOID <span className="text-cyan-400 font-normal text-sm tracking-normal">PINBALL</span></h1>
          <span className="ml-4 px-2 py-1 rounded bg-white/10 text-xs">SPACE=LAUNCH • A/← LEFT • D/→ RIGHT • M MUTE</span>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={()=>{engRef.current?.launch(1450); sfx.launch()}} className="px-4 py-2 rounded bg-cyan-500 text-black font-bold hover:bg-cyan-400">LAUNCH</button>
          <button onClick={()=>initEngine(Date.now().toString())} className="px-4 py-2 rounded bg-white/10 hover:bg-white/20">NEW GAME</button>
          <button onClick={()=>setFilm(f=>!f)} className={`px-3 py-2 rounded text-sm ${film?'bg-fuchsia-600':'bg-white/10'}`}>{film?'FILM AI ON':'FILM AI OFF'}</button>
        </div>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        {/* table column */}
        <div className="flex-1 flex flex-col items-center p-6 gap-4">
          <div className="flex gap-4 w-[600px] max-w-full">
            <div className="flex-1 bg-black/50 border border-white/10 rounded-lg p-3 flex justify-between">
              <div><div className="text-xs opacity-60">SCORE</div><div className="text-2xl font-mono font-bold text-cyan-300">{score.toString().padStart(6,'0')}</div></div>
              <div className="text-right"><div className="text-xs opacity-60">BALLS</div><div className="flex gap-1 justify-end mt-1">{Array.from({length:3}).map((_,i)=><div key={i} className={`w-3 h-3 rounded-full ${i < (3-(3-ballsLeft)) ? 'bg-white/20':'bg-cyan-400 shadow shadow-cyan-400/50'}`}/> )}</div><div className="text-xs opacity-60">{ballsLeft} left</div></div>
            </div>
            <div className="bg-black/50 border border-white/10 rounded-lg p-3 text-xs opacity-70 w-32">TIME {engRef.current?Math.floor(engRef.current.state.seconds):0}s<br/>ESCAPED {engRef.current?.state.escaped??0}</div>
          </div>

          <div className="relative border-[6px] border-[#1e2a5a] rounded-xl overflow-hidden shadow-[0_0_40px_rgba(0,229,255,0.25)] bg-[#0b0f1e]">
            <canvas ref={canvasRef} width={600} height={1000} className="block w-[600px] h-[500px] lg:w-[600px] lg:h-[1000px] max-h-[80vh] object-contain"
              onMouseDown={e=>{
                const rect=(e.target as HTMLCanvasElement).getBoundingClientRect()
                const x=(e.clientX-rect.left)/rect.width*600
                if(x<300) engRef.current?.setFlippers(true, engRef.current.state.flipRightPressed)
                else engRef.current?.setFlippers(engRef.current.state.flipLeftPressed, true)
              }}
              onMouseUp={()=>engRef.current?.setFlippers(false,false)}
              onTouchStart={e=>{
                const t=e.touches[0]; const rect=(e.target as HTMLCanvasElement).getBoundingClientRect()
                const x=(t.clientX-rect.left)/rect.width*600
                if(x<300) engRef.current?.setFlippers(true,false); else engRef.current?.setFlippers(false,true)
              }}
              onTouchEnd={()=>engRef.current?.setFlippers(false,false)}
            />
          </div>
          <p className="text-xs opacity-50">Tip: hold flippers to trap, flick to aim for bumpers. Film mode (?film=1) autoplays.</p>
        </div>

        {/* config panel */}
        <aside className="w-full lg:w-[420px] border-t lg:border-t-0 lg:border-l border-white/10 bg-black/40 p-4 flex flex-col gap-3">
          <h2 className="font-bold tracking-wide">TABLE CONFIG (JSON)</h2>
          <p className="text-xs opacity-60">Edit and Apply to create new tables instantly. This is the “prompt to you” hook — paste a new config and play.</p>
          <textarea value={configText} onChange={e=>setConfigText(e.target.value)} className="flex-1 min-h-[380px] bg-[#0f1230] border border-white/10 rounded p-2 font-mono text-[11px] leading-tight text-cyan-100" spellCheck={false}/>
          <div className="flex gap-2">
            <button onClick={applyConfig} className="flex-1 py-2 rounded bg-fuchsia-600 font-bold hover:bg-fuchsia-500">APPLY CONFIG</button>
            <button onClick={()=>{setConfigText(JSON.stringify(defaultConfig,null,2))}} className="px-4 py-2 rounded bg-white/10">RESET</button>
          </div>
          <div className="text-xs opacity-60 leading-relaxed">
            Try: change bumper positions/scores, wall slopes, gravity, flipper length. Example: set gravity to 800 for moon mode, or add a new bumper at (300,600).
          </div>
          <div className="text-xs font-mono bg-white/5 p-2 rounded">window.__pinball.newGame(seed) • play(seed,balls) → {`{score,drained,escaped,seconds}`}</div>
        </aside>
      </div>
    </div>
  )
}
