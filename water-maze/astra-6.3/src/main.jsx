import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Tank} from './engine';
import {makeMaze} from './maze';
import {Port,Header,Controls,Route} from './controls';
import {Camera} from './camera';
import {Stream} from './sound';
import './style.css';

const film=new URLSearchParams(location.search).get('film')==='1';
const tank=new Tank();
const audio=new Stream();
const cam=new Camera();
const toggleZoom=()=>cam.toggle();
const first=makeMaze(1,530);
const run={
  ready:false,maze:first,playing:true,sound:film,speed:1,flow:75,
  finish:null,film,point:null,stage:0,normal:false,remember:75,redraw:true,carry:0,
  start(maze){
    this.maze=maze;
    cam.reset();
    this.finish=null;
    this.point=null;
    this.carry=0;
    this.redraw=true;
    this.playing=true;
    if(this.ready)tank.reset(maze);
    this.update();
  },
  update(){
    this.render({view:cam.view(),maze:this.maze,time:(this.finish??tank.clock??0)/120,elapsed:this.finish===null?null:(tank.clock-this.finish)/120,
      playing:this.playing,sound:this.sound,flow:this.flow,speed:this.speed,count:tank.alive||0});
  }
};
const changeSize=i=>run.start(makeMaze(i,Math.floor(Math.random()*1000000)));
const shuffle=()=>changeSize(run.maze.size);
const reset=()=>run.start(run.maze);
const toggle=()=>{run.playing=!run.playing;run.update()};
const changeSpeed=s=>{run.speed=s;run.update()};
const changeFlow=n=>{run.flow=n;if(n)run.remember=n;run.update()};
const toggleSound=()=>{run.sound=!run.sound;audio.enable(run.sound);run.update()};
function keys(e){
  if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
  switch(e.code){
    case 'Digit0':cam.move(1,0,0);break;
    case 'Equal':cam.zoom(1.4);break;
    case 'Minus':cam.zoom(1/1.4);break;
    case 'Space':e.preventDefault();toggle();break;
    case 'KeyN':shuffle();break;
    case 'KeyR':reset();break;
    case 'KeyM':toggleSound();break;
    case 'KeyF':document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();break;
  }
}
let last=0,lastUpdate=0,filmStart=0;
function frame(now){
  const dt=Math.min(100,now-(last||now));
  last=now;
  requestAnimationFrame(frame);
  if(!run.ready||document.hidden)return;
  filmStart ||= now;
  const speed=run.speed;
  if(run.playing)run.carry=Math.min(run.carry+dt*.12*speed,tank.soft?14:10);
  if(tank.pending>=2)return;
  // The dense board opens in the same close-up available from the lens
  // button. Follow the split, then widen to show both advancing fronts.
  if(run.film&&run.stage===1){
    const a=Math.min(1,Math.max(0,(tank.clock/120-2.5)/7.5));
    const z=2.15-1.15*a*a*(3-2*a);
    cam.move(z,.5*(1-1/z),0);
  }
  const moving=cam.tick(dt);
  const steps=run.playing?Math.floor(run.carry):0;
  if(steps>0||run.redraw||moving){
    run.carry-=steps;
    run.redraw=false;
    const pointer=run.point;
    tank.draw(steps,run.flow*.06,pointer,cam);
    if(pointer&&run.releaseAt<=tank.clock)run.point=null;
    if(run.finish===null&&tank.out>tank.ppc*3){
      run.finish=tank.clock;
      audio.solve();
    }
    if(run.film){
      if(!run.stage&&run.finish!==null&&(tank.clock-run.finish)/120>6.2){
        run.stage++;
        run.speed=1;
        run.flow=run.remember=92;
        run.start(makeMaze(2,40,true));
        cam.move(2.15,.5*(1-1/2.15),0,true);
        run.update();
        return;
      }else if(run.stage===1){
        const seconds=tank.clock/120;
        // Let the initial jet land at normal speed, then accelerate through
        // the reservoirs. Return to real time for the breakthrough.
        const behind=(now-filmStart)*.001+(38-seconds)>52;
        if(seconds>27&&!behind)run.normal=true;
        run.speed=seconds>3.5&&!run.normal&&!run.finish?2:1;
        if(run.finish){
          run.stage++;
        }
      }else if(run.stage===2){
        const s=Math.min(1,(tank.clock-run.finish)/270);
        run.flow=Math.round(92-44*s*s*(3-2*s));
        run.remember=run.flow;
      }
    }
    if(moving||now-lastUpdate>=65||run.finish!==null){
      run.update();lastUpdate=now;
    }
  }
  audio.tick(run.playing,run.flow,!!run.point,tank.alive/tank.capacity,!!run.finish);
}

function App(){
  const [s,set]=useState({view:cam.view(),maze:first,playing:true,sound:film,speed:1,flow:75,time:0,elapsed:null,count:0});
  const [error,fail]=useState('');
  const canvas=useRef(null),main=useRef(null);
  run.render=set;
  const {w,h,size}=s.maze;
  const side=3;
  const outer=w+side*2;
  const height=1600*h/outer;
  function normalized(e){
    const r=canvas.current.getBoundingClientRect();
    let u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
    if(window.matchMedia('(max-width:900px) and (orientation:portrait)').matches)[u,v]=[v,1-u];
    return [u,v];
  }
  const pan=useRef(null);
  function locate(e){
    const [u,v]=normalized(e);
    if(pan.current){
      const grab=pan.current;
      cam.move(cam.z,grab.x+(grab.u-u)/cam.z,grab.y+(grab.v-v)/cam.z,true);
      run.update();
      run.redraw=true;
      return;
    }
    const x=(cam.x+u/cam.z)*w,y=(cam.y+v/cam.z)*h;
    if(x>=1&&x<w-1&&y>=2&&y<h-1&&s.maze.mask[Math.floor(y)*w+Math.floor(x)]){
      run.point=[x,y];
      run.releaseAt=Infinity;
      if(!run.playing)toggle();
    }else run.point=null;
  }
  useLayoutEffect(()=>{
    function resize(){
      const portrait=window.matchMedia('(max-width:900px) and (orientation:portrait)').matches;
      const [sw,sh]=portrait?[innerHeight,innerWidth]:[innerWidth,innerHeight];
      const scale=Math.min((sw-44)/1600,sh/(height+240));
      main.current.style.fontSize=scale+'px';
      const resolution=Math.min(scale*devicePixelRatio,1.65);
      canvas.current.width=Math.round(1600*w/outer*resolution);
      canvas.current.height=Math.round(height*resolution);
      run.redraw=true;
    }
    resize();
    window.addEventListener('resize',resize);
    return ()=>window.removeEventListener('resize',resize);
  },[w,h]);
  useEffect(()=>{
    audio.enable(run.sound);
    const touch=()=>{run.film=false;if(run.sound)audio.resume()};
    window.addEventListener('pointerdown',touch);
    window.addEventListener('wheel',touch);
    window.addEventListener('keydown',touch);
    window.addEventListener('keydown',keys);
    document.addEventListener('visibilitychange',()=>{last=0;audio.visible(!document.hidden)});
    tank.init(canvas.current).then(()=>{
      run.ready=true;
      tank.reset(run.maze);
      requestAnimationFrame(frame);
    }).catch(e=>{console.error(e);fail(e.message)});
  },[]);
  const portX=(side+(.5-s.view.x)*s.view.z*w)/outer;
  const portVisible=portX>.039&&portX<.961;
  const gateWidth=1600*7.4/outer*s.view.z;
  return <main ref={main}>
    <Header {...s} solved={s.elapsed!==null} toggleSound={toggleSound} toggleZoom={toggleZoom} zoomed={s.view.z>1.001}/>
    <section className="board" style={{height:height+'em','--side':1600*side/outer+'em','--pos':portX*100+'%','--gate':gateWidth+'em','--rim':1600*5.65/outer+'em'}}>
      <div className="basin" onContextMenu={e=>e.preventDefault()}
        onWheel={e=>{if(!e.ctrlKey&&!e.metaKey)cam.zoom(Math.exp(-e.deltaY*.0018),...normalized(e))}}
        onPointerDown={e=>{
          e.currentTarget.setPointerCapture(e.pointerId);
          if(e.button===0){locate(e);return}
          const [u,v]=normalized(e);
          pan.current={u,v,x:cam.x,y:cam.y};
          e.currentTarget.style.cursor='grabbing';
        }}
        onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))locate(e)}}
        onLostPointerCapture={e=>{
          pan.current=null;e.currentTarget.style.cursor='';
          run.releaseAt=(tank.clock||0)+7;
        }}>
        <canvas ref={canvas} aria-label="Water maze. Press or drag in a channel to add water." />
        {s.elapsed!==null&&<Route view={s.view} maze={s.maze} t={s.elapsed}/>}
        {error&&<div className="error">{error}</div>}
      </div>
      {['nw','sw','ne','se'].map(p=><i className={'screw '+p} key={p}/>)}
      {portVisible&&s.view.y<.0005&&<Port top active={s.flow>0} onClick={()=>{changeFlow(s.flow?0:run.remember);if(!run.playing)toggle()}}/>}
      {portVisible&&s.view.y+1/s.view.z>.9995&&<Port active={s.elapsed!==null}/>}
    </section>
    <Controls {...s} size={size} changeSize={changeSize} toggle={toggle} reset={reset} shuffle={shuffle} changeFlow={changeFlow} changeSpeed={changeSpeed}/>
  </main>
}
createRoot(document.getElementById('root')).render(<App/>);
