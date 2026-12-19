// Pose packets have a fixed layout. Keep the network out of the local physics loop.
const ranges=[500,500,Math.PI,0.6,0.6,5,1,90,1,1, ...Array(4).fill([2,0.8,4,Math.PI]).flat()]
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
export function pose(c,paused){
  const values=[c.x,c.z,wrap(c.yaw),c.roll,c.pitch+c.spec.setup.rake,c.heave+c.spec.setup.offset,
    c.brake,c.angle,+c.drifting,+paused,...c.wheels.flatMap(w=>[w.steer,w.camber,w.lift,wrap(w.spin)])]
  return values.map((n,i)=>Math.max(-ranges[i],Math.min(ranges[i],Math.round(n*1000)/1000)))
}
export function validPose(p){
  return Array.isArray(p)&&p.length===ranges.length&&ranges.every((limit,i)=>Number.isFinite(p[i])&&Math.abs(p[i])<=limit)
}
export class Samples {
  frames=[]
  add(p,t){
    const prev=this.frames.at(-1)
    if(prev&&(t-prev.t>500||Math.hypot(p[0]-prev.p[0],p[1]-prev.p[1])>12))this.frames=[]
    this.frames.push({p,t})
    if(this.frames.length>10)this.frames.shift()
  }
  at(now){
    const time=now-90,f=this.frames
    while(f.length>1&&f[1].t<=time)f.shift()
    if(f.length<2||time<=f[0].t)return f[0]?.p
    const [a,b]=f,blend=(time-a.t)/(b.t-a.t)
    return a.p.map((n,i)=>{
      if(i===8||i===9)return n
      const d=b.p[i]-n
      return n+blend*(i===2||i>=13&&(i-13)%4===0?wrap(d):d)
    })
  }
}
