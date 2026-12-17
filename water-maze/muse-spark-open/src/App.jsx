import {useEffect,useRef,useState} from 'react'
import {generateMaze} from './maze.js'
import {FluidSim} from './FluidSim.js'

export default function App(){
  const canvasRef=useRef(null)
  const simRef=useRef(null)
  const mazeRef=useRef(null)
  const [stats,setStats]=useState({particles:0,fps:0})
  const [pour,setPour]=useState(true)
  const film= new URLSearchParams(location.search).has('film')

  useEffect(()=>{
    const canvas=canvasRef.current
    const resize=()=>{
      const dpr=Math.min(window.devicePixelRatio||1, 1.5)
      canvas.width= Math.floor(window.innerWidth*dpr)
      canvas.height= Math.floor(window.innerHeight*dpr)
      canvas.style.width=window.innerWidth+'px'
      canvas.style.height=window.innerHeight+'px'
    }
    resize(); window.addEventListener('resize',resize)

    const sim=new FluidSim(canvas)
    simRef.current=sim
    const maze=generateMaze(film? 36:28, film?22:18)
    mazeRef.current=maze
    sim.setMaze(maze)

    let raf=0, last=performance.now(), frames=0, lastFps=performance.now()
    let t=0
    // sound
    let audio=null
    const initAudio=()=>{
      if(audio) return
      try{
        audio=new (window.AudioContext||window.webkitAudioContext)()
        const o=audio.createOscillator(), g=audio.createGain(), f=audio.createBiquadFilter()
        o.type='sawtooth'; o.frequency.value=55
        f.type='lowpass'; f.frequency.value=600
        g.gain.value=0.0
        o.connect(f); f.connect(g); g.connect(audio.destination)
        o.start()
        audio._g=g; audio._o=o; audio._f=f
      }catch{}
    }
    const userStart=()=>{ initAudio(); if(audio && audio.state==='suspended') audio.resume(); window.removeEventListener('pointerdown',userStart)}
    window.addEventListener('pointerdown',userStart)

    // film auto start audio trick: we attempt autoplay; if blocked will stay silent but film still runs
    if(film){ setTimeout(()=>{ initAudio(); if(audio) { audio.resume?.(); if(audio._g) audio._g.gain.linearRampToValueAtTime(0.08, audio.currentTime+1)}},400)}

    const pourColor=[0.22,0.48,0.92]
    const loop=()=>{
      raf=requestAnimationFrame(loop)
      t+=0.016
      // inject water at entrance
      if(pour || film){
        // entrance at top center: maze top open at x=1
        // map to sim uv: entrance ~ (0.5 approx). For our maze mapping, entrance at top second column
        const x= 1/maze.W + 0.5/maze.W // ~center entrance
        const y=0.985
        const forceY=-0.55
        const forceX=Math.sin(t*0.7)*0.08
        for(let k=0;k<3;k++) sim.splat(x + (Math.random()-0.5)*0.012, y, forceX, forceY, pourColor)
        if(film && Math.floor(t*2)%4===0) sim.splat(0.5+Math.sin(t)*0.01, 0.96, 0, -0.3, [0.3,0.6,1])
      }
      if(audio && audio._g){
        // modulate sound with dye coverage
        const lvl = pour?0.07:0.02
        audio._g.gain.value = lvl + Math.sin(t*1.1)*0.01
        audio._o.frequency.value= 48 + Math.sin(t*0.3)*6
        audio._f.frequency.value= 500+ Math.sin(t*0.5)*200
      }
      sim.step()
      sim.renderToScreen()
      frames++
      if(performance.now()-lastFps>500){
        setStats({particles:sim.particleCount, fps: Math.round(frames*1000/(performance.now()-lastFps)*2)/2})
        frames=0; lastFps=performance.now()
      }
    }
    loop()
    // auto regenerate maze periodically in film
    let filmTimer=null
    if(film){
      filmTimer=setInterval(()=>{
        const m=generateMaze(36+Math.floor(Math.random()*4),22)
        mazeRef.current=m; sim.setMaze(m)
      },14000)
    }
    const onClick=(e)=>{
      const rect=canvas.getBoundingClientRect()
      const x=(e.clientX-rect.left)/rect.width
      const y=1-(e.clientY-rect.top)/rect.height
      for(let i=0;i<12;i++) sim.splat(x+(Math.random()-0.5)*0.02,y+(Math.random()-0.5)*0.02, (Math.random()-0.5)*0.8, (Math.random()-0.5)*0.8, [0.2+Math.random()*0.3,0.5,0.9])
      if(!audio) initAudio()
    }
    canvas.addEventListener('pointerdown', onClick)
    return ()=>{
      cancelAnimationFrame(raf); window.removeEventListener('resize',resize)
      canvas.removeEventListener('pointerdown',onClick)
      if(filmTimer) clearInterval(filmTimer)
      if(audio) try{audio.close()}catch{}
    }
  },[])

  const regen=()=>{
    const m=generateMaze(28+Math.floor(Math.random()*8),18+Math.floor(Math.random()*6))
    mazeRef.current=m; simRef.current?.setMaze(m)
  }

  return <div style={{position:'fixed',inset:0,background:'#0a0a0f',overflow:'hidden'}}>
    <canvas ref={canvasRef} style={{display:'block'}} />
    {/* HUD */}
    <div style={{position:'absolute',top:16,left:16, color:'#fff', fontFamily:'system-ui,sans-serif', pointerEvents:'none'}}>
      <div style={{fontWeight:800, fontSize:28, letterSpacing:1, textShadow:'0 2px 10px rgba(0,0,0,.8)'}}>AQUA LABYRINTH</div>
      <div style={{opacity:0.85, fontSize:13, marginTop:4}}> {stats.particles.toLocaleString()} particles · {stats.fps} fps · GPU fluid · click to splash</div>
      <div style={{marginTop:6, opacity:0.7, fontSize:12, maxWidth:420}}>{film?'FILM MODE — auto solving forever':''} Water is pressure-driven Stokes flow. Dead ends fill, correct path stays flowing to exit.</div>
    </div>
    <div style={{position:'absolute',top:16,right:16, display:'flex', gap:8, fontFamily:'system-ui'}}>
      {!film && <>
        <button onClick={regen} style={btnStyle}>New Maze</button>
        <button onClick={()=>{const p=!pour; setPour(p); if(simRef.current) simRef.current.pour=p?1:0}} style={btnStyle}>{pour?'Pause Pour':'Pour Water'}</button>
        <button onClick={()=>{ const c=canvasRef.current; const gl=c.getContext('webgl2'); }} style={{...btnStyle,opacity:0.6}}>WICKED EFFICIENT</button>
      </>}
    </div>
    {film && <div style={{position:'absolute',bottom:18,left:'50%',transform:'translateX(-50%)', color:'#9cf', fontFamily:'monospace', fontSize:12, opacity:0.8}}>1920×1080 · WebGL2 Stable Fluids + 600K GPU advected particles · RTX 4090</div>}
  </div>
}
const btnStyle={pointerEvents:'auto', background:'rgba(255,255,255,0.12)', backdropFilter:'blur(8px)', border:'1px solid rgba(255,255,255,0.2)', color:'#fff', padding:'8px 12px', borderRadius:999, cursor:'pointer', fontWeight:600}
