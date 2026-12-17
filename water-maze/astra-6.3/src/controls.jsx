import React, {useEffect,useState,useRef} from "react";
import {sizes,trace} from "./maze";

const shapes={
  zoom:<><circle cx="10.4" cy="10.4" r="6.7"/><path d="M15.4 15.4l5.4 5.4M7.5 10.4h5.8M10.4 7.5v5.8"/></>,
  unzoom:<><circle cx="10.4" cy="10.4" r="6.7"/><path d="M15.4 15.4l5.4 5.4M7.5 10.4h5.8"/></>,
  pause:<g fill="currentColor" stroke="none"><rect x="5" y="3.4" width="5" height="17.2" rx="1.4"/><rect x="14" y="3.4" width="5" height="17.2" rx="1.4"/></g>,
  play:<path fill="currentColor" d="M6 4.6Q6 2 8.2 3.3L20 10.6Q22 12 20 13.4L8.2 20.7Q6 22 6 19.4Z" stroke="none"/>,
  sound:<><path d="M3 9V15H7L12 19V5L7 9Z"/><path d="M15.6 8.4A5.3 5.3 0 0 1 15.6 15.6M18.5 5.4A9.5 9.5 0 0 1 18.5 18.6"/></>,
  mute:<path d="M2 9V15H6L11 19V5L6 9ZM16 9.5l5 5m-5 0 5-5"/>,
  fullscreen:<path d="M8.5 4H4V8.5M15.5 4H20V8.5M4 15.5V20H8.5M15.5 20H20V15.5"/>,
  minimize:<path d="M4 9H9V4M15 4V9H20M9 20V15H4M20 15H15V20"/>,
  reset:<path d="M3.5 4.5v5h5M4 9a8.4 8.4 0 1 1 .4 7.3"/>,
  flow:<path d="M12 2C10 6 5.3 10.3 5.3 14.4a6.7 6.7 0 1 0 13.4 0C18.7 10.3 14 6 12 2Z"/>,
  timer:<><circle cx="12" cy="13.5" r="8"/><path d="M10 2.3h4M12 9.4v4.3l2.5 1.5M18 7.6l1.6-1.7"/></>,
  shuffle:<path d="M3 7h2.8C11.2 7 12.7 17 18 17h3M18 14l3 3-3 3M3 17h2.8c1.6 0 3.1-1.2 4-2.4M14 9.5C15.5 7.8 16.5 7 18 7h3M18 4l3 3-3 3"/>,
  grid:<><rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9h5.7V3.5M15 3.5v11.4h5.5M9.2 20v-5.2H15"/></>,
  down:<path d="M6 9l6 6 6-6"/>,
  check:<path d="M4 12l5 5L20 6"/>,
  fast:<path d="M5 17a9 9 0 1 1 14 0M12 14l5-5M4 12h1M12 4v1M6.5 6.5l1 1M18 12h1"/>,
}
export function Icon({name,size=21}){
  return <svg viewBox="0 0 24 24" width={size+'em'} height={size+'em'} fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>
}

const labels=['Simple','Classic','Dense'];
export function Header({sound,toggleSound,count,time,solved,zoomed,toggleZoom}){
  const [full,set]=useState(!!document.fullscreenElement);
  useEffect(()=>{
    const change=()=>set(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange",change);
    return ()=>document.removeEventListener("fullscreenchange",change);
  },[]);
  const fs=()=>full?document.exitFullscreen():document.documentElement.requestFullscreen();
  const field=n=>Math.floor(n).toString().padStart(2,'0');
  return <header>
    <div className="brand">
      <svg className="logo" width="48em" height="40em" viewBox="0 0 48 40" fill="none" strokeWidth="5.9" strokeLinecap="round">
        {[0,1,2].map(i=><path key={i} transform={'translate(0 '+i*10.8+')'} stroke={['#19a8ff','#1281ff','#185ef6'][i]} d="M4 12 C10 12,12 5,18 5 S27 12,33 12 S40.5 8,44 6.5"/>)}
      </svg>
      <h1>Spillway</h1>
      <span className="line" />
      <span className="subtitle">Fluid maze solver</span>
    </div>
    <div className="metrics">
      <div className="count">
        <svg width="23em" height="24em" viewBox="0 0 24 24" fill="#137cfa">
          {[0,1,2,3,4,5,6,7,8].map((n)=><circle key={n} cx={5+n%3*7} cy={5+Math.floor(n/3)*7} r={[1.4,2,1.65,2,2.3,2.05,1.6,2,1.55][n]}/>)}
        </svg>
        <b>{count.toLocaleString('en-US')}</b><span>particles</span>
      </div>
      <div className={'clock'+(solved?' solved':'')}>
        {solved?<><Icon name="check" size={19}/><strong>Solved</strong></>:<Icon name="timer" size={22}/>}
        <b>{field(time/60)}:{field(time%60)}.{Math.floor(time*10)%10}</b>
      </div>
      <span className="line"/>
      <button className="tool" aria-label={sound?'Mute':'Sound on'} title={sound?'Mute (M)':'Sound on (M)'} onClick={toggleSound}><Icon name={sound?'sound':'mute'} size={24}/></button>
      <button className="tool" aria-label={zoomed?'Zoom out':'Zoom in'} title={zoomed?'Reset zoom (0) · Right-drag to pan':'Zoom in (+) · Scroll to inspect'} onClick={toggleZoom}><Icon name={zoomed?'unzoom':'zoom'} size={22}/></button>
      <button className="tool" aria-label={full?'Exit fullscreen':'Fullscreen'} title="Fullscreen (F)" onClick={fs}><Icon name={full?'minimize':'fullscreen'} size={23}/></button>
    </div>
  </header>
}

export function Controls({size,changeSize,playing,toggle,reset,shuffle,flow,changeFlow,speed,changeSpeed}){
  const [show,setShow]=useState(false);
  const menu=useRef(null);
  useEffect(()=>{
    if(!show)return;
    const outside=e=>{if(!menu.current.contains(e.target))setShow(false)};
    const key=e=>{if(e.key==='Escape')setShow(false)};
    window.addEventListener('pointerdown',outside);
    window.addEventListener('keydown',key);
    return ()=>{
      window.removeEventListener('pointerdown',outside);
      window.removeEventListener('keydown',key);
    };
  },[show]);
  return <footer>
    <div className="playback cluster">
      <button className="key primary" aria-label={playing?'Pause':'Play'} title={playing?'Pause (Space)':'Play (Space)'} onClick={toggle}><Icon name={playing?'pause':'play'} size={26}/></button>
      <button className="key" aria-label="Restart" title="Restart (R)" onClick={reset}><Icon name="reset" size={24}/></button>
    </div>
    <span className="line"/>
    <label className="flow">
      <Icon name="flow" size={22}/>
      <span>Flow rate</span>
      <input type="range" aria-label="Flow rate" min="0" max="100" step="1" value={flow} onChange={e=>changeFlow(+e.target.value)}
        style={{'--pct':flow+'%'}}/>
      <output>{flow}%</output>
    </label>
    <div className="speeds" role="group" aria-label="Simulation speed">
      {[.5,1,2].map(s=><button key={s} aria-pressed={s===speed} title={s+'× speed'} onClick={()=>changeSpeed(s)}><span>{s}×</span></button>)}
    </div>
    <div className="mazeControls cluster">
      <div className="select" ref={menu}>
        <button className="key labeled" aria-expanded={show} title="Maze complexity" onClick={()=>setShow(!show)}>
          <Icon name="grid"/><span>{labels[size]}</span><Icon name="down" size={18}/>
        </button>
        {show&&<div className="menu">
          {sizes.map(([w,h],i)=><button key={i} aria-pressed={size===i} onClick={()=>{if(size!==i)changeSize(i);setShow(false)}}>
            <span>{labels[i]}</span><small>{w} × {h}</small>{size===i&&<Icon name="check" size={18}/>}
          </button>)}
        </div>}
      </div>
      <button className="key labeled dark" title="New maze (N)" onClick={shuffle}><Icon name="shuffle" size={22}/><span>New maze</span></button>
    </div>
  </footer>
}

export function Route({maze,t,view}){
  const d=React.useMemo(()=>trace(maze),[maze]);
  const progress=Math.min(1,Math.max(.001,t/3.1));
  return <svg viewBox={view.x*maze.w+' '+view.y*maze.h+' '+maze.w/view.z+' '+maze.h/view.z} className="path" fill="none" strokeLinecap="round">
    <defs><clipPath id="bounds"><rect x={view.x*maze.w+3/view.z} y={view.y*maze.h+5/view.z} width={(maze.w-6)/view.z} height={(maze.h-10)/view.z}/></clipPath></defs>
    <g clipPath="url(#bounds)" strokeDasharray={progress+' 2'}>
      <path d={d} pathLength={1} stroke="#093dc0" opacity=".52" strokeWidth="1.53"/>
      <path d={d} pathLength={1} stroke="#ff811c" strokeWidth="1.02"/>
      <path d={d} pathLength={1} stroke="#fff9d8" strokeWidth=".46"/>
      {progress>=1&&<path d={d} pathLength={1} strokeDasharray=".004 .026" strokeDashoffset={-t*.1} stroke="#fff" strokeWidth=".68"/>}
    </g>
  </svg>
}

export function Port({top,active,onClick}){
  return <button className={'port '+(top?'inlet':'outlet')+(active?' active':'')} onClick={onClick} disabled={!top}
    title={top?(active?'Close inlet':'Open inlet'):'Outlet'} aria-label={top?(active?'Close inlet':'Open inlet'):'Outlet'}>
    <svg viewBox="0 0 28 24" width="28em" height="24em" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.4">
      <path d="M6 5L14 10L22 5M6 13L14 18L22 13"/>
    </svg>
  </button>
}
