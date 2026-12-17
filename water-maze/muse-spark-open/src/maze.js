 // DFS perfect maze generator
export function generateMaze(cols, rows) {
  // grid cells, walls between
  // we produce wall grid of size (cols*2+1) x (rows*2+1) where 1=wall,0=path
  const W = cols * 2 + 1
  const H = rows * 2 + 1
  const grid = Array.from({length:H},()=>Array(W).fill(1))
  const visited = Array.from({length:rows},()=>Array(cols).fill(false))
  function carve(cx,cy){
    visited[cy][cx]=true
    grid[cy*2+1][cx*2+1]=0
    const dirs=[[1,0],[-1,0],[0,1],[0,-1]].sort(()=>Math.random()-0.5)
    for(const [dx,dy] of dirs){
      const nx=cx+dx, ny=cy+dy
      if(nx<0||nx>=cols||ny<0||ny>=rows||visited[ny][nx]) continue
      grid[cy*2+1+dy][cx*2+1+dx]=0
      carve(nx,ny)
    }
  }
  carve(0,0)
  // open entrance top, exit bottom
  grid[0][1]=0
  grid[H-1][W-2]=0
  return {W,H,grid, cols,rows}
}
