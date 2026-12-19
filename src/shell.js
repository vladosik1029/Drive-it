import {Vector3} from 'three'

// The front / rear rails yield progressively. The central cage has higher
// yield limits, particularly around the roof rails and pillars.
const zones=[
  {yieldSpeed:4,crush:0.43,fold:0.6},
  {yieldSpeed:5,crush:0.39,fold:1},
  {yieldSpeed:7,crush:0.26,fold:-0.68},
  {yieldSpeed:9,crush:0.16,fold:0.35},
  {yieldSpeed:11,crush:0.12,fold:-0.25}
]

export class Shell {
  constructor(length){
    this.length=length
    this.nodes=[]
    this.beams=[]
    this.awake=0
    for(let i=0;i<9;i++){
      const zone=zones[Math.min(i,8-i)]
      for(let j=0;j<4;j++){
        const origin=new Vector3(j%2?0.86:-0.86,j>1?1.06:0.22,(i/8-0.5)*length)
        const cage=i>=3&&i<=5,roof=cage&&j>1,sill=cage&&j<=1
        const n={origin,p:origin.clone(),dent:new Vector3(),flex:new Vector3(),velocity:new Vector3(),acceleration:new Vector3(),
          yieldSpeed:zone.yieldSpeed+(roof?4:sill?-2:0),crush:roof?zone.crush*0.48:zone.crush+(sill?0.05:0),
          fold:zone.fold*(j>1?1:-0.46),roof}
        for(const [k,b] of this.nodes.slice(Math.max(0,i-1)*4).entries()){
          // Longitudinal rails, the perimeter of each section, and staggered braces.
          const previous=b.origin.z!==origin.z
          const across=j^(k%4)
          if(across===3&&(previous||i!==4))continue
          const initial=origin.distanceTo(b.origin)
          const cabinLink=cage&&b.yieldSpeed>=7
          this.beams.push({a:n,b,initial,rest:initial,stiffness:cabinLink?670:previous&&across?265:410,
            yield:initial*(cabinLink?0.12:0.06)})
        }
        this.nodes.push(n)
      }
    }
    this.link=new Vector3()
  }
  impact(x,z,nx,nz,speed){
    if(speed<1.6) return
    this.awake=0.95
    const side=Math.abs(nx),sx=Math.abs(x)<0.2?1.3:0.76,sz=0.73+side*0.25
    for(const n of this.nodes){
      const influence=Math.exp(-(((n.origin.x-x)/sx)**2+((n.origin.z-z)/sz)**2))
      const energy=Math.max(0,speed*speed*influence-n.yieldSpeed**2)
      const remaining=Math.max(0,n.crush-n.dent.length())
      const permanent=remaining*(1-Math.exp(-energy/380))
      n.dent.x+=nx*permanent
      n.dent.z+=nz*permanent
      n.dent.y+=permanent*n.fold*(0.14+0.20*(1-side))
      n.dent.clampLength(0,n.crush)
      const flex=Math.min(0.046,speed*0.016)*influence
      n.flex.x+=nx*flex
      n.flex.z+=nz*flex
      n.flex.clampLength(0,0.046)
    }
  }
  step(dt){
    if(this.awake<=0) return
    this.awake-=dt
    for(const n of this.nodes){
      n.p.copy(n.dent).add(n.flex).add(n.origin)
      n.acceleration.copy(n.flex).multiplyScalar(n.roof?-1050:-710).addScaledVector(n.velocity,-57)
    }
    for(const beam of this.beams){
      const {a,b,initial,stiffness}=beam
      const direction=this.link.subVectors(b.p,a.p)
      const length=direction.length()
      if(length<1e-6)continue
      direction.divideScalar(length)
      const strain=length-beam.rest
      if(strain< -beam.yield)beam.rest=Math.max(initial*0.68,beam.rest+dt*13*(strain+beam.yield))
      const stretchRate=b.velocity.dot(direction)-a.velocity.dot(direction)
      const force=stiffness*(length-beam.rest)+9*stretchRate
      a.acceleration.addScaledVector(direction,force)
      b.acceleration.addScaledVector(direction,-force)
    }
    for(const n of this.nodes){
      n.velocity.addScaledVector(n.acceleration,dt).clampLength(0,5)
      n.flex.addScaledVector(n.velocity,dt).clampLength(0,0.12)
      n.p.copy(n.dent).add(n.flex).clampLength(0,0.46).add(n.origin)
    }
  }
  displacement(x,y,z,out){
    const t=Math.max(0,Math.min(7.999,(z/this.length+0.5)*8)),i=Math.floor(t)
    const u=Math.max(0,Math.min(1,x/1.72+0.5)),v=Math.max(0,Math.min(1,(y-0.22)/0.84))
    out.set(0,0,0)
    for(let j=0;j<8;j++){
      const n=this.nodes[4*i+j],w=(j&1?u:1-u)*(j&2?v:1-v)*(j&4?t-i:1-t+i)
      out.addScaledVector(n.p,w).addScaledVector(n.origin,-w)
    }
    return out
  }
}
