export interface Vec2 { x:number, y:number }
export interface WallDef { a:Vec2, b:Vec2, elastic?:number }
export interface BumperDef { pos:Vec2, r:number, score:number, color:string }
export interface TargetDef { pos:Vec2, size:Vec2, score:number, color:string }
export interface LaneDef { pos:Vec2, size:Vec2, score:number }
export interface PinballConfig {
  name:string
  table:{ width:number, height:number }
  ballRadius:number
  gravity:number
  // walls excluding outer boundary (inner guides)
  walls: WallDef[]
  bumpers: BumperDef[]
  targets: TargetDef[]
  lanes?: LaneDef[]
  flipper: { leftPivot:Vec2, rightPivot:Vec2, length:number }
  plungerLaneX:number // x boundary for lane wall
  drainY:number
}

// Default NEON VOID table
export const defaultConfig: PinballConfig = {
  name:"NEON VOID",
  table:{ width:600, height:1000 },
  ballRadius:12,
  gravity:1650,
  plungerLaneX: 540,
  drainY: 980,
  flipper:{ leftPivot:{x:170,y:860}, rightPivot:{x:430,y:860}, length:145 },
  walls:[
    // top
    {a:{x:20,y:20}, b:{x:580,y:20}},
    // left wall sloped top-left
    {a:{x:20,y:20}, b:{x:20,y:780}},
    {a:{x:20,y:780}, b:{x:120,y:880}},
    // right edge is outer boundary (handled separately)
    // lane divider
    {a:{x:540,y:20}, b:{x:540,y:840}},
    // lane top gate removed (teleport handles exit)
    // upper guides - softened to allow ball drop
    {a:{x:80,y:160}, b:{x:150,y:130}},
    {a:{x:520,y:160}, b:{x:450,y:130}},
    // inner V guides above flippers
    {a:{x:170,y:700}, b:{x:240,y:750}},
    {a:{x:430,y:700}, b:{x:360,y:750}},
    // small side deflectors
    {a:{x:40,y:300}, b:{x:80,y:340}},
    // right deflector removed to allow lane exit
  ],
  bumpers:[
    {pos:{x:300,y:250}, r:38, score:500, color:"#ff2e93"},
    {pos:{x:190,y:340}, r:32, score:300, color:"#00e5ff"},
    {pos:{x:410,y:340}, r:32, score:300, color:"#00e5ff"},
    {pos:{x:300,y:450}, r:26, score:1000, color:"#ffe600"},
  ],
  targets:[
    {pos:{x:100,y:500}, size:{x:16,y:50}, score:200, color:"#ff6b00"},
    {pos:{x:500,y:500}, size:{x:16,y:50}, score:200, color:"#ff6b00"},
    {pos:{x:300,y:140}, size:{x:70,y:14}, score:400, color:"#a855f7"},
  ],
  lanes:[
    {pos:{x:250,y:120}, size:{x:24,y:40}, score:250},
    {pos:{x:350,y:120}, size:{x:24,y:40}, score:250},
  ]
}

export function parseConfig(json:string):PinballConfig{
  const o = JSON.parse(json);
  return o as PinballConfig;
}
