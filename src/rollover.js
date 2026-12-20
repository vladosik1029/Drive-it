import {sampleRoad} from './suspension.js'

// Lateral roll in a vertical cross-section. The road tangent supplies
// the pitch, while the cage, sills and wheels support the car in roll.
const roofs=[1.294,1.402,1.329,1.34,1.36,1.38,1.288,1.467,1.298,1.425,1.209,1.072]
const invI=1/.62**2 // inverse roll inertia per unit mass
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const brake=(v,delta)=>v-Math.sign(v)*Math.min(Math.abs(v),delta)

export function startRoll(c,side,speed){
  const {setup,styleId}=c.spec
  const points=[]
  const roof=(roofs[styleId]??1.34)+setup.offset+.03
  for(const s of [-1,1]){
    const bare=c.wheels.every(w=>w.side!==s||w.detached)
    points.push([s*.815,(bare?.134:0)-setup.cg],[s*.94,.18-setup.cg],
      [s*.94,.76-setup.cg],[s*.57,roof-setup.cg])
  }
  c.tumble={points,quiet:0,settled:false}
  // Only a fraction of the normal impact energy survives as roll and
  // vertical motion. High centres of gravity are easier to tip.
  const kick=Math.min(9,speed*.19*Math.sqrt(setup.cg/.47))
  c.rollRate=side*kick/.72
  c.heaveRate=kick*.72
  c.pitch=c.pitchRate=c.r=c.steer=c.throttle=c.brake=c.shiftTime=0
  c.ax=c.ay=c.contactAx=c.contactAy=c.floorLoad=0
  c.chain=c.smoke=0
  c.bank()
  c.drifting=false
  c.gear=0
  c.clutch=0
  c.rpm=c.engine.stalled?0:950
  for(const w of c.wheels){
    w.load=w.omega=w.camber=w.steer=w.travel=w.lift=w.vz=w.waterDepth=0
    w.slip=w.latSlip=w.tx=w.ty=w.reaction=0
  }
}

function road(c){
  const {track}=c
  const near=track.nearest(c.x,c.z,c.index)
  c.index=near.i
  if(c.hasTerrain){
    const height=track.heightAt(near.i,near.t)
    c.heave+=c.elevation-height
    c.elevation=height
    const step=track.length/track.samples.length||1
    const slope=(track.heightAt(near.i,near.t+.5)-track.heightAt(near.i,near.t-.5))/step
    c.gradePitch=Math.atan(slope*Math.cos(c.yaw-track.samples[near.i].yaw))
  }
  const cs=Math.cos(c.yaw),sn=Math.sin(c.yaw)
  const u=sn*near.rx-cs*near.rz,v=cs*near.rx+sn*near.rz
  const span=Math.abs(u)*c.spec.length*.5+Math.abs(v)*1.12
  const depth=Math.abs(near.offset)+span-track.width*.5
  if(depth>0){
    const side=Math.sign(near.offset)
    c.x-=near.rx*side*depth
    c.z-=near.rz*side*depth
    const impulse=side*1.12*Math.max(0,side*(c.u*u+c.v*v))
    c.u-=impulse*u
    c.v-=impulse*v
  }
}

function contact(c,arm,height,floorSpeed){
  const closing=floorSpeed-c.heaveRate-c.rollRate*arm
  if(closing<=0)return
  // Normal impulse and a friction impulse limited by the contact load.
  const j=closing*(closing>1?1.19:1)/(1+arm*arm*invI)
  c.heaveRate+=j
  c.rollRate+=arm*j*invI
  const slide=c.v-height*c.rollRate
  const jt=-slide/(1+height*height*invI)
  const scale=Math.min(1,.57*j/Math.max(.00001,Math.hypot(jt,c.u)))
  c.u*=1-scale
  c.v+=jt*scale
  c.rollRate-=height*jt*scale*invI
  if(closing>2){
    c.impact=Math.max(c.impact,closing)
    c.damage=Math.min(100,c.damage+.22*j*closing)
  }
}

export function stepRoll(c,dt){
  const state=c.tumble
  c.impact=0
  c.engine.step(dt,c.rpm,0,c.speed)
  if(state.settled)return
  const h=dt/4,cg=c.spec.setup.cg
  for(let i=0;i<4;i++){
    const before=c.elevation
    c.advance(h)
    road(c)
    const floorSpeed=(c.elevation-before)/h
    c.heaveRate-=9.81*h
    c.heave+=c.heaveRate*h
    c.roll=wrap(c.roll+c.rollRate*h)
    const sin=Math.sin(c.roll),cos=Math.cos(c.roll)
    let depth=-Infinity
    let left=false,right=false
    for(const [x,y] of state.points){
      const vertical=x*sin+y*cos
      const d=-vertical-cg-c.heave
      depth=Math.max(depth,d)
      const arm=x*cos-y*sin
      if(d>=-.0005)contact(c,arm,vertical,floorSpeed)
      if(d>=-.006){
        if(arm<0)left=true
        if(arm>0)right=true
      }
    }
    state.supported=left&&right
    c.airborne=depth<-.0005
    if(!c.airborne){
      c.heave+=Math.max(0,depth)
      c.rollRate=brake(c.rollRate,.12*h)
    }
  }
  c.speed=Math.hypot(c.u,c.v)
  c.angle=0
  const quiet=state.supported&&!c.airborne&&Math.abs(c.rollRate)<.12&&Math.abs(c.heaveRate)<.12
  state.quiet=quiet?state.quiet+dt:0
  if(state.quiet>.24){
    if(Math.abs(c.roll)<.16){
      c.tumble=null
      c.heave=c.heaveRate=c.roll=c.rollRate=0
      sampleRoad(c,dt,true)
      c.gear=c.spec.manualStall?0:1
      c.clutch=1
    }else if(c.speed<.12){
      c.u=c.v=c.speed=c.heaveRate=c.rollRate=0
      state.settled=true
    }
  }
}
