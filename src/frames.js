// The first 26 fields are compatible with the original driving packet.
const panels=['front bumper','rear bumper','bonnet','boot','wing','mirror--1','skirt--1','light--1','tail--1','mirror-1','skirt-1','light-1','tail-1']
const parts=[...panels,'wheel-0','wheel-1','wheel-2','wheel-3']
export const missingParts=mask=>parts.filter((_,i)=>mask&(1<<i))
const ranges=[500,500,Math.PI,0.6,0.6,5,1,90,1,1, ...Array(4).fill([2,0.8,4,Math.PI]).flat()]
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
export function pose(c,paused){
  const values=[c.x,c.z,wrap(c.yaw),c.roll,c.pitch+c.spec.setup.rake,c.heave+c.spec.setup.offset,
    c.brake,c.angle,+c.drifting,+paused,...c.wheels.flatMap(w=>[w.steer,w.camber,w.lift,wrap(w.spin)])]
  const packet=values.map((n,i)=>Math.max(-ranges[i],Math.min(ranges[i],Math.round(n*1000)/1000)))
  // Only overturns need the full rigid chassis angle, pivot height and ride offset.
  if(c.tumble)packet.push(wrap(c.roll),c.spec.setup.cg,c.spec.setup.offset)
  let mask=0
  for(const piece of c.debris){
    const bit=parts.indexOf(piece.part.key)
    if(bit>=0)mask|=1<<bit
  }
  packet.push(c.spec.setup.wingAngle,mask)
  return packet
}
export function validPose(p){
  if(!Array.isArray(p)||!ranges.every((limit,i)=>Number.isFinite(p[i])&&Math.abs(p[i])<=limit))return false
  if(p.length===26)return true
  const angle=p.at(-2),mask=p.at(-1)
  if(!Number.isFinite(angle)||angle<0||angle>15||!Number.isInteger(mask)||mask<0||mask>=2**parts.length)return false
  return p.length===28||p.length===31&&p.slice(26,29).every(Number.isFinite)&&
    Math.abs(p[26])<=Math.PI&&p[27]>=.1&&p[27]<=1&&Math.abs(p[28])<=.2
}
export class Samples {
  frames=[]
  add(p,t){
    const prev=this.frames.at(-1)
    if(prev&&(prev.p.length!==p.length||t-prev.t>500||Math.hypot(p[0]-prev.p[0],p[1]-prev.p[1])>12))this.frames=[]
    this.frames.push({p,t})
    if(this.frames.length>10)this.frames.shift()
  }
  at(now){
    const time=now-90,f=this.frames
    while(f.length>1&&f[1].t<=time)f.shift()
    if(f.length<2||time<=f[0].t)return f[0]?.p
    const [a,b]=f,blend=(time-a.t)/(b.t-a.t)
    return a.p.map((n,i)=>{
      if(i===8||i===9||i>=26&&i>=a.p.length-2)return n
      const d=b.p[i]-n
      return n+blend*(i===2||i===26||i>=13&&(i-13)%4===0?wrap(d):d)
    })
  }
}
