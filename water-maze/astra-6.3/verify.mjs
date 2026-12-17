// Run with Node after ./build. Checks use the same mask and low-count
// solver that the application uses with a software WebGPU adapter.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeMaze, sizes, trace} from './src/maze.js';
import {Camera} from './src/camera.js';

for(const size of sizes.keys()){
  for(let seed=1;seed<=80;seed++){
    const maze=makeMaze(size,seed,seed%2===0);
    const {mask,cols,rows,dirs,w,h}=maze;
    assert.equal(w%2,1); // Red and black indices must alternate vertically.
    assert.ok(w*(h+1)<50000);
    const edges=[1,cols,-1,-cols],seen=new Set([0]);
    let links=0;
    for(const k of seen){
      for(const [d,step] of edges.entries()){
        if(dirs[k]&(1<<d)){
          links++;
          assert.ok(dirs[k+step]&(1<<(d^2)));
          seen.add(k+step);
        }
      }
    }
    assert.equal(seen.size,cols*rows);
    assert.equal(links,2*(cols*rows-1));
    assert.equal(mask[w*2+(w>>1)],1);
    assert.equal(mask[w*(h-1)+(w>>1)],1);
    assert.ok(!trace(maze).includes('NaN'));
  }
}
const c=new Camera();
c.zoom(2,.6,.4);c.tick(2000);
assert.equal(c.x+.6/c.z,.6);
assert.equal(c.y+.4/c.z,.4);
c.move(2,-1,3,true);
assert.deepEqual(c.view(),{x:0,y:.5,z:2});

const {instance:{exports:r}}=await WebAssembly.instantiate(await readFile(new URL('./dist/ref.wasm',import.meta.url)));
function reset(maze){
  const {mask,w,h}=maze;
  new Uint32Array(r.memory.buffer,r.cells(),w*(h+1)).fill(0).set(mask);
  r.init(w,h,250000);
}
const first=makeMaze(1,530);
reset(first);
for(let t=0;t<120;t++)r.advance(8,0,first.w/2,first.h-2,t<8?20:0);
assert.equal(r.outflow(),0,'A hand pour by the outlet must not trigger a solve');
reset(first);
for(let t=1;t<=180;t++){
  const n=r.advance(8,4.5,0,0,0);
  assert.equal(n+r.outflow(),36*t,'Conservation of particle count');
  const p=new Float32Array(r.memory.buffer,r.particles(),n*4);
  for(let i=0;i<n;i++){
    const k=Math.floor(p[i*4])+first.w*Math.floor(p[i*4+1]);
    assert.equal(first.mask[k],1,'A particle entered a wall');
  }
}
console.log('Maze, camera and reference particle checks passed.');
if(process.argv.includes('--film')){
  for(const [maze,flow] of [[first,4.5],[makeMaze(2,40,true),5.52]]){
    reset(maze);
    const ppc=6;
    let t=0;
    while(r.outflow()<=3*ppc&&t<5400){
      const n=r.advance(ppc,flow,0,0,0);
      ++t;
      assert.equal(n+r.outflow(),Math.round(flow*ppc)*t);
    }
    assert.ok(r.outflow()>3*ppc);
    console.log(maze.cols+' × '+maze.rows+' solved at '+(t/120).toFixed(2)+' simulated seconds.');
  }
}
