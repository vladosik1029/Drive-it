const courses=new WeakMap()
const cellSize=10
const cellKey=(x,z)=>x+','+z
const clamp01=n=>Math.max(0,Math.min(1,n))
const smooth=n=>n*n*(3-2*n)

// Keep the edge function shared by the rendered shoreline and wheel contacts.
function shoreline(puddle,angle){
  return 1+0.12*Math.sin(3*angle+puddle.phase)+0.085*Math.cos(5*angle-puddle.phase)
    +0.045*Math.sin(8*angle+2*puddle.phase)
}

export function puddlePoint(puddle,angle,radius){
  const edge=radius*shoreline(puddle,angle)
  const forward=puddle.length*Math.cos(angle)*edge
  const sideways=puddle.width*Math.sin(angle)*edge
  return {
    x:puddle.x+puddle.rz*forward+puddle.rx*sideways,
    z:puddle.z-puddle.rx*forward+puddle.rz*sideways
  }
}

function layout(track){
  const patches=[],cells=new Map()
  const {samples,length,width}=track
  if(track.surface==='gravel'||!samples?.length||!(length>115))return {patches,cells}
  let seed=(track.id??0)+913
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  // Keep the grid and the timing line clear, including the end of the lap.
  for(let distance=64+rand()*12;distance<length-48;distance+=41+rand()*36){
    const sample=samples[Math.floor(distance/length*samples.length)]
    const offset=(rand()-.5)*Math.min(5,width*.47)
    const patch={
      x:sample.x+sample.rx*offset,z:sample.z+sample.rz*offset,rx:sample.rx,rz:sample.rz,
      length:2.1+rand()*2.2,width:0.68+rand()*1.08,
      depth:0.003+rand()*0.0045,phase:rand()*Math.PI*2
    }
    patches.push(patch)
    const radius=patch.length*1.25
    for(let i=Math.floor((patch.x-radius)/cellSize);i<=Math.floor((patch.x+radius)/cellSize);i++){
      for(let j=Math.floor((patch.z-radius)/cellSize);j<=Math.floor((patch.z+radius)/cellSize);j++){
        const key=cellKey(i,j)
        if(!cells.has(key))cells.set(key,[])
        cells.get(key).push(patch)
      }
    }
  }
  return {patches,cells}
}

function getCourse(track){
  if(!courses.has(track))courses.set(track,layout(track))
  return courses.get(track)
}

export function roadPuddles(track){
  return getCourse(track).patches
}

export function puddleDepth(track,x,z){
  const {cells}=getCourse(track)
  const patches=cells.get(cellKey(Math.floor(x/cellSize),Math.floor(z/cellSize)))
  let depth=0
  if(!patches)return depth
  for(const patch of patches){
    const dx=x-patch.x,dz=z-patch.z
    const u=(dx*patch.rz-dz*patch.rx)/patch.length
    const v=(dx*patch.rx+dz*patch.rz)/patch.width
    const r=Math.hypot(u,v)
    if(r>=1.25)continue
    const normalized=r/shoreline(patch,Math.atan2(v,u))
    depth=Math.max(depth,patch.depth*smooth(clamp01((1-normalized)/.62)))
  }
  return depth
}

export function waterGrip(depth,speed,pressure=2.2){
  if(depth<=0)return 1
  // Increasing pressure raises the onset speed. Shallow water progressively
  // restores contact as the tyre reaches the taper at the edge of a puddle.
  const threshold=22*Math.sqrt(Math.max(.45,pressure)/2.2)
  const lift=smooth(clamp01((speed/threshold-.68)/.97))
  return 1-.64*lift*smooth(clamp01(depth/.005))
}
