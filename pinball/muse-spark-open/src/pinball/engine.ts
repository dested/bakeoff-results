import type { PinballConfig } from './config'
import { RNG } from './rng'

export interface Ball { x:number, y:number, vx:number, vy:number, r:number }
export interface EngineState {
  config: PinballConfig
  balls: Ball[]
  score: number
  drained: number // balls lost down drain (count)
  escaped: number // balls outside table bounds (should 0)
  seconds: number
  flipperLeft:number // angle rad
  flipperRight:number
  flipLeftPressed:boolean
  flipRightPressed:boolean
  // for headless play
  launched:boolean
  bumperHits:number[]
  targetHits:boolean[]
}

function clamp(v:number,a:number,b:number){ return Math.max(a,Math.min(b,v)) }

export class PinballEngine{
  cfg: PinballConfig
  state: EngineState
  rng:RNG
  dt=1/240
  // flipper angular state
  private fl:number=0 // current angle
  private fr:number=0
  private flv=0
  private frv=0

  // constants
  gravity:number
  ballRadius:number
  walls:{a:{x:number,y:number},b:{x:number,y:number}, elastic:number}[]
  bumpers:{x:number,y:number,r:number,score:number}[]
  targets:{x:number,y:number,w:number,h:number,score:number}[]
  // drain detection
  // flipper geometry
  flipperLen:number

  constructor(cfg:PinballConfig, seed:string|number){
    this.cfg=cfg
    this.rng=new RNG(seed)
    this.gravity=cfg.gravity
    this.ballRadius=cfg.ballRadius
    this.flipperLen=cfg.flipper.length
    this.walls=cfg.walls.map(w=>({a:w.a,b:w.b, elastic:w.elastic??0.85}))
    // add outer boundaries if missing already? cfg already has.
    this.bumpers=cfg.bumpers.map(b=>({x:b.pos.x,y:b.pos.y,r:b.r,score:b.score}))
    this.targets=cfg.targets.map(t=>({x:t.pos.x,y:t.pos.y,w:t.size.x,h:t.size.y,score:t.score}))
    // initial flipper angles: resting -30deg and +30deg (mirrored)
    // left flipper: rest -0.5 rad (~ -28deg), active 0.5 rad
    // right flipper: rest 0.5 rad, active -0.5 rad
    this.fl = -0.5
    this.fr =  0.5
    this.state={
      config:cfg,
      balls:[],
      score:0,
      drained:0,
      escaped:0,
      seconds:0,
      flipperLeft:this.fl,
      flipperRight:this.fr,
      flipLeftPressed:false,
      flipRightPressed:false,
      launched:false,
      bumperHits:this.bumpers.map(()=>0),
      targetHits:this.targets.map(()=>false),
    }
  }

  spawnBall(x?:number,y?:number,vx?:number,vy?:number){
    const cx = this.cfg.plungerLaneX+22 // lane center
    const ball:Ball={
      x: x?? cx,
      y: y?? this.cfg.table.height - 80,
      vx: vx?? (this.rng.range(-40,40)),
      vy: vy?? 0,
      r:this.ballRadius
    }
    this.state.balls.push(ball)
  }

  launch(strength=1200){
    // launch the most recent ball in lane
    for(const b of this.state.balls){
      if(b.x > this.cfg.plungerLaneX){
        b.vy = -strength - this.rng.range(0,120)
        this.state.launched=true
      }
    }
  }

  setFlippers(left:boolean,right:boolean){
    this.state.flipLeftPressed=left
    this.state.flipRightPressed=right
  }

  // one physics step
  step(){
    const dt=this.dt
    // update flippers
    this.updateFlipper(dt)
    this.state.flipperLeft=this.fl
    this.state.flipperRight=this.fr
    this.state.seconds+=dt
    // update balls
    for(let i=this.state.balls.length-1;i>=0;i--){
      const b=this.state.balls[i]
      // gravity
      b.vy += this.gravity*dt
      // friction air
      b.vx *= 0.9995
      // integrate
      b.x += b.vx*dt
      b.y += b.vy*dt

      // collisions with walls
      for(const w of this.walls){
        this.collideWall(b,w.a,w.b,w.elastic)
      }
      // collisions with bumpers
      for(let bi=0; bi<this.bumpers.length; bi++){
        const bu=this.bumpers[bi]
        const dx=b.x-bu.x, dy=b.y-bu.y
        const dist=Math.hypot(dx,dy)
        const minDist=bu.r+b.r
        if(dist < minDist && dist>1e-6){
          const nx=dx/dist, ny=dy/dist
          const overlap=minDist-dist
          b.x += nx*overlap
          b.y += ny*overlap
          // reflect
          const dot=b.vx*nx + b.vy*ny
          const restitution=1.35 // bouncy
          b.vx = b.vx - (1+restitution)*dot*nx
          b.vy = b.vy - (1+restitution)*dot*ny
          // add random jitter deterministic via rng
          b.vx += (this.rng.next()-0.5)*30
          this.state.score+=bu.score
          this.state.bumperHits[bi]++
        }
      }
      // targets (AABB)
      for(let ti=0; ti<this.targets.length; ti++){
        const t=this.targets[ti]
        const closestX=clamp(b.x, t.x - t.w/2, t.x + t.w/2)
        const closestY=clamp(b.y, t.y - t.h/2, t.y + t.h/2)
        const dx=b.x-closestX, dy=b.y-closestY
        const d2=dx*dx+dy*dy
        if(d2 < b.r*b.r + 1e-6){
          const dist=Math.sqrt(d2)||1
          const nx=dist?dx/dist:0, ny=dist?dy/dist:-1
          const overlap=b.r - dist + 1
          b.x+=nx*overlap
          b.y+=ny*overlap
          const dot=b.vx*nx + b.vy*ny
          b.vx -= 1.6*dot*nx
          b.vy -= 1.6*dot*ny
          if(!this.state.targetHits[ti]){
            this.state.score+=t.score
            // bonus for hitting
          }
        }
      }
      // lane exit teleport: if ball reaches top of plunger lane, inject into playfield
      if(b.x > this.cfg.plungerLaneX && b.y < 60){
        b.x = this.cfg.plungerLaneX - 30; b.y = 90; b.vx = -320 - this.rng.range(0,120); b.vy = 650
      }
      // flipper collisions
      this.collideFlipper(b, this.cfg.flipper.leftPivot, this.fl, true)
      this.collideFlipper(b, this.cfg.flipper.rightPivot, this.fr, false)
      // lanes (top rollovers) - simple sensor
      if(this.cfg.lanes){
        for(const lane of this.cfg.lanes){
          const cx=lane.pos.x, cy=lane.pos.y, w=lane.size.x, h=lane.size.y
          if(Math.abs(b.x-cx)<w/2+b.r && Math.abs(b.y-cy)<h/2+b.r){
            // score once per passage if moving up
            if(b.vy<0){
              // avoid spamming: only if not already counted recently? just score small
              // throttle via position not perfect but deterministic
              if(Math.floor(this.state.seconds*10)%5===0) this.state.score+=5
            }
          }
        }
      }
      // drain check: below drainY and between flipper gap
      if(b.y > this.cfg.drainY){
        // if not in plunger lane (x > laneX), then drained
        // plunger lane balls are allowed to be low but they bounce at bottom
        if(b.x < this.cfg.plungerLaneX){
          this.state.balls.splice(i,1)
          this.state.drained++
          continue
        } else {
          // bounce at bottom of lane
          if(b.y > this.cfg.table.height - b.r){
            b.y = this.cfg.table.height - b.r
            b.vy = -Math.abs(b.vy)*0.6
          }
        }
      }
      // outer escape detection (should never happen)
      if(b.x < -50 || b.x > this.cfg.table.width+50 || b.y < -100 || b.y> this.cfg.table.height+100){
        this.state.escaped++
        this.state.balls.splice(i,1)
      } else {
        // hard boundaries also elastic
        if(b.x < b.r){ b.x=b.r; b.vx=Math.abs(b.vx)*0.8 }
        if(b.x > this.cfg.table.width - b.r){ b.x=this.cfg.table.width - b.r; b.vx=-Math.abs(b.vx)*0.8 }
        if(b.y < b.r){ b.y=b.r; b.vy=Math.abs(b.vy)*0.8 }
      }
    }
  }

  private collideWall(b:Ball, a:{x:number,y:number}, c:{x:number,y:number}, elastic:number){
    const apx=b.x-a.x, apy=b.y-a.y
    const abx=c.x-a.x, aby=c.y-a.y
    const ab2=abx*abx+aby*aby || 1
    let t=(apx*abx+apy*aby)/ab2
    t=clamp(t,0,1)
    const closest={x:a.x+abx*t,y:a.y+aby*t}
    const dx=b.x-closest.x, dy=b.y-closest.y
    const dist=Math.hypot(dx,dy)
    if(dist < b.r+2){
      const nx=dist?dx/dist:0, ny=dist?dy/dist:-1
      const overlap=b.r+2-dist
      b.x+=nx*overlap; b.y+=ny*overlap
      const dot=b.vx*nx+b.vy*ny
      if(dot<0){
        b.vx-= (1+elastic)*dot*nx
        b.vy-= (1+elastic)*dot*ny
      }
    }
  }
  private updateFlipper(dt:number){
    // simple PD to target angle
    const targetL = this.state.flipLeftPressed ? 0.55 : -0.55
    const targetR = this.state.flipRightPressed ? -0.55 : 0.55
    const kP= 85, kD= 8, maxV= 12
    // left
    let err = targetL - this.fl
    let desiredV = err * kP
    desiredV = clamp(desiredV, -maxV, maxV)
    this.flv += (desiredV - this.flv)* clamp(kD*dt*4,0,1)
    // clamp angular velocity
    this.fl += this.flv*dt
    // right
    err = targetR - this.fr
    desiredV = err * kP
    desiredV = clamp(desiredV, -maxV, maxV)
    this.frv += (desiredV - this.frv)* clamp(kD*dt*4,0,1)
    this.fr += this.frv*dt
  }

  private collideFlipper(b:Ball, pivot:{x:number,y:number}, angle:number, isLeft:boolean){
    const len=this.flipperLen
    const tip={ x: pivot.x + Math.cos(angle)*len, y: pivot.y + Math.sin(angle)*len }
    // flipper as capsule segment pivot->tip with radius 10
    const segR=10
    // closest point on segment
    const apx=b.x-pivot.x, apy=b.y-pivot.y
    const abx=tip.x-pivot.x, aby=tip.y-pivot.y
    const ab2=abx*abx+aby*aby
    let t = (apx*abx + apy*aby)/ab2
    t=clamp(t,0,1)
    const closest={ x: pivot.x + abx*t, y: pivot.y + aby*t }
    const dx=b.x-closest.x, dy=b.y-closest.y
    let dist=Math.hypot(dx,dy)
    const minDist=b.r+segR
    if(dist < minDist){
      if(dist<1e-6){ dist=1e-6 }
      const nx=dx/dist, ny=dy/dist
      const overlap=minDist-dist
      b.x+=nx*overlap*1.01
      b.y+=ny*overlap*1.01
      // flipper surface velocity at contact point
      // angular velocity * perpendicular
      const angV = isLeft ? this.flv : this.frv
      // point vector from pivot
      const rx=closest.x-pivot.x, ry=closest.y-pivot.y
      // perpendicular (-ry, rx) * angV
      const surfVx = -ry * angV
      const surfVy =  rx * angV
      // relative velocity
      const rvx=b.vx - surfVx
      const rvy=b.vy - surfVy
      const dot=rvx*nx + rvy*ny
      if(dot < 0){
        const restitution=0.85
        const impulse = -(1+restitution)*dot
        b.vx += impulse*nx*0.9
        b.vy += impulse*ny*0.9
        // friction
        const tx=-ny, ty=nx
        const tdot=rvx*tx + rvy*ty
        b.vx -= tdot*tx*0.15
        b.vy -= tdot*ty*0.15
        // add flipper kick boost
        const kick = Math.abs(angV)*18
        b.vx += nx*kick*0.08
        b.vy += ny*kick*0.08
      }
    }
  }

  // headless fast play as spec: flippers just flapping
  static playFast(cfg:PinballConfig, seed:string|number, balls:number, maxSeconds=90){
    const eng=new PinballEngine(cfg, seed)
    // spawn balls sequentially? spec says play(seed,balls) plays whole game as fast as it can with flippers just flapping
    // interpret: game with `balls` total balls (lives). auto launch, flippers flap periodically.
    let ballsToLaunch=balls
    const flapPeriod=0.38 // seconds
    eng.spawnBall()
    ballsToLaunch--
    eng.launch(1250)
    let t=0
    const dt=eng.dt
    while(t<maxSeconds){
      // flap logic: square wave
      const phase=(t%flapPeriod)/flapPeriod
      const pressed = phase < 0.5
      eng.setFlippers(pressed, pressed)
      // auto launch next ball if no balls and still have balls left
      if(eng.state.balls.length===0 && ballsToLaunch>0){
        eng.spawnBall()
        eng.launch(1250 + (t%1)*200)
        ballsToLaunch--
        // small delay? continue
      }
      if(eng.state.balls.length===0 && ballsToLaunch===0){
        break
      }
      // auto plunger if ball stuck in lane without vy (rare)
      for(const b of eng.state.balls){
        if(b.x>cfg.plungerLaneX && b.vy>-30 && b.y>cfg.table.height-120){
          b.vy=-1300
        }
      }
      eng.step()
      t+=dt
      if(eng.state.drained>=balls) break
    }
    return {
      score: eng.state.score,
      drained: eng.state.drained,
      escaped: eng.state.escaped,
      seconds: Math.round(eng.state.seconds*100)/100
    }
  }
}
