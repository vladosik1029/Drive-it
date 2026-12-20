import {Shell} from './shell.js'
import {Vector3} from 'three'
import {makeWheels,sampleRoad,vertical} from './suspension.js'
import {mounts,damageAt,vehicleHealth} from './damage.js'
import {configure} from './tuning.js'
import {initialiseTyre,stepTyre,tyreGrip} from './tyre-heat.js'
import {Engine} from './engine.js'
import {Brakes} from './brakes.js'
import {Drivetrain} from './drivetrain.js'
import {startRoll,stepRoll} from './rollover.js'
export const DT=1/120
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
const approach=(a,b,d)=>a+clamp(b-a,-d,d)
const pedal=v=>v===true?1:Number.isFinite(v)?clamp(v,0,1):0
const radius=0.333
export class Car {
  constructor(spec,track,levels=[0,0,0],index=0,tuning){
    spec=configure(spec,tuning)
    const p=track.samples[index]
    Object.assign(this,{spec,track,levels,index,x:p.x,z:p.z,yaw:p.yaw,u:0,v:0,r:0,ax:0,ay:0,
      rpm:950,gear:spec.manualStall?0:1,shiftTime:0,throttle:0,brake:0,steer:0,clutch:1,
      speed:0,angle:0,damage:0,impact:0,smoke:0,score:0,chain:0,combo:1,driftTime:0,
      gap:0,drifting:false,shell:new Shell(spec.length)})
    this.wheels=makeWheels(spec)
    this.wheels.forEach(w=>initialiseTyre(w,spec.setup.tyres[w.axle].pressure))
    this.engine=new Engine(spec)
    this.brakes=new Brakes()
    this.drivetrain=new Drivetrain(spec,this.wheels)
    this.activeLock=spec.setup.coast
    this.parts=mounts(spec)
    this.debris=[]
    this.mass=spec.mass
    this.sprungMass=spec.mass-4*spec.setup.unsprung
    this.dragCoefficient=0.43+(spec.setup.wingDrag??0)
    this.downforce=spec.setup.downforce+(spec.setup.wingForce??0)
    // Moment per speed squared. Positive values press the rear axle down.
    this.aeroPitch=(spec.setup.wingForce??0)*spec.base*spec.front
    this.deformation=new Vector3()
    this.roll=this.pitch=this.rollRate=this.pitchRate=this.heave=this.heaveRate=0
    this.elevation=this.gradePitch=this.gradeForward=this.gradeSide=0
    this.airborne=false
    this.tumble=null
    this.contactAx=this.contactAy=0
    this.floorLoad=0
    this.hasTerrain=track.hasTerrain??!!track.heightAt
    if(track.surface==='gravel'||this.hasTerrain)sampleRoad(this,DT,true)
  }
  get health(){
    return vehicleHealth(this)
  }
  restartEngine(){
    if(this.tumble||!this.engine.stalled||this.gear!==0&&this.clutch>0.1)return false
    this.engine.stalled=false
    this.rpm=950
    return true
  }
  shift(dir){
    if(this.tumble)return
    const next=this.gear+dir
    if(this.shiftTime>0||next< -1||next>6||(next===-1&&this.u>1.5)||(next===1&&this.u< -1.5)) return
    this.gear=next
    this.shiftTime=0.205-this.levels[2]*0.04
  }
  step(input){
    const dt=DT
    if(this.tumble){
      stepRoll(this,dt)
      for(const piece of this.debris)piece.step(this,dt)
      this.shell.step(dt)
      return
    }
    this.shiftTime=Math.max(0,this.shiftTime-dt)
    const bite=this.shiftTime>0?0:1-pedal(input.clutch)
    this.clutch=approach(this.clutch,bite,dt*(bite<this.clutch?32:13))
    this.throttle=approach(this.throttle,pedal(input.gas),dt*5)
    this.brake=approach(this.brake,pedal(input.brake),dt*7)
    const dir=Number.isFinite(input.steer)?clamp(input.steer,-1,1):pedal(input.right)-pedal(input.left)
    const {steerLimit,steerSpeed}=this.spec.setup
    const rate=steerSpeed*(Number.isFinite(input.steerSpeed)?clamp(input.steerSpeed,.5,1.5):1)
    this.steer=approach(this.steer,dir*steerLimit,dt*rate*(dir===0?2.45:this.steer*dir<0?3.5:1.75))
    const terrain=this.hasTerrain
    const fall=this.airborne?-this.heaveRate:0
    if(!terrain)sampleRoad(this,dt)
    const substep=dt/4
    for(let i=0;i<4;i++){
      if(terrain)sampleRoad(this,substep)
      vertical(this,substep)
      this.forces(substep,input.hand)
      if(terrain)this.advance(substep)
    }
    if(!terrain)this.advance(dt)
    this.impact=0
    this.collision()
    if(!this.tumble&&fall>4.5&&!this.airborne&&Math.abs(this.roll)>.48){
      startRoll(this,Math.sign(this.roll),Math.min(32,fall*3))
    }
    for(const piece of this.debris)piece.step(this,dt)
    this.shell.step(dt)
    this.speed=Math.hypot(this.u,this.v)
    if(this.tumble)return
    this.angle=Math.atan2(this.v,Math.max(0.1,Math.abs(this.u)))*180/Math.PI
    const {wheels}=this
    const axleSlip=Math.max(wheels[0].slip+wheels[1].slip,wheels[2].slip+wheels[3].slip)
    const slip=this.spec.discipline&&this.spec.discipline!=='drift'?axleSlip:wheels[2].slip+wheels[3].slip
    this.smoke=clamp((slip-0.34)*0.74,0,1)
    this.scoring()
  }
  advance(dt){
    this.yaw+=dt*this.r
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
    this.x+=dt*(s*this.u+c*this.v)
    this.z+=dt*(-c*this.u+s*this.v)
  }
  forces(dt,hand){
    const {base,redline,setup}=this.spec,m=this.mass
    const {surface}=this.track,{tyres}=setup
    const gravel=surface==='gravel'
    const {driven}=this.drivetrain
    const handForce=pedal(hand)
    const braking=this.brakes.step(dt,this.speed,this.wheels,this.brake,handForce*setup.handPower,setup.bias)
    const drive=this.engine.step(dt,this.rpm,this.rpm>=redline?0:this.throttle,this.speed,this.levels[0])
    const drag=(this.rpm-950)*0.008*(this.rpm>=redline?1:1-this.throttle)
    const rolling=72.5*(tyres[0].rolling+tyres[1].rolling)
    // Loose aggregate takes energy to displace under the contact patches.
    const sink=gravel?m*9.81*0.018+2.9*Math.abs(this.u):0
    const load=this.wheels.reduce((sum,w)=>sum+w.load,this.floorLoad)
    let fx=-this.u*Math.abs(this.u)*this.dragCoefficient-load*this.gradeForward,fy=-load*this.gradeSide,moment=0
    if(!this.airborne)fx-=(rolling+sink)*Math.tanh(this.u*2)
    const skid=0.28*this.floorLoad/Math.max(1,Math.hypot(this.u,this.v))
    fx-=skid*this.u
    fy-=skid*this.v
    // On wet asphalt the available combined force falls further at speed.
    const wetGrip=gravel?0.89:0.83-0.13*clamp(this.speed/38,0,1)
    const mu=(1.09+0.0545*this.levels[1])*(this.spec.wet?wetGrip:1)
    for(let i=0;i<4;i++){
      const w=this.wheels[i],front=i<2
      const steer=w.toe+(front?Math.atan2(Math.sin(this.steer),Math.cos(this.steer)-w.y/base*Math.sin(this.steer)*0.68):0)
      w.steer=steer
      const c=Math.cos(steer),s=Math.sin(steer)
      const u=this.u-w.y*this.r,v=this.v+w.x*this.r
      if(w.detached){
        // The bare hub can scrape the pavement but has no tyre or drive force.
        const drag=0.39*w.load/Math.max(1,Math.hypot(u,v))
        fx-=drag*u
        fy-=drag*v
        moment+=drag*(w.y*u-w.x*v)
        w.slip=w.latSlip=w.tx=w.ty=w.reaction=0
        if(!driven[i])w.omega=approach(w.omega,0,braking[i]*dt/1.42)
        continue
      }
      const long=u*c+v*s,lat=v*c-u*s
      const speed=Math.max(3,Math.abs(long))
      const rollingRadius=radius-0.058*(1-w.inflation)
      const k=(w.omega*rollingRadius-long)/speed
      // Lateral carcass relaxation and camber thrust. At large angles the
      // friction vector follows patch velocity, including locked-wheel slides.
      const tyre=tyres[w.axle]
      const friction=(gravel?tyre.gravelGrip:tyre.asphaltGrip)*(this.spec.wet?tyre.wetGrip:1)
      const lateral=lat/speed
      const relaxation=(front?0.215:0.285)*(gravel?1.38:1)*tyre.lateralRelaxation
      w.latSlip+=(lateral-w.latSlip)*(1-Math.exp(-dt*speed*tyre.response/relaxation))
      if(!w.load)w.latSlip=0
      w.slip=w.load?Math.hypot(k,Math.atan(w.latSlip)):0
      // Gravel develops peak shear at greater slip than asphalt. The same
      // friction envelope still couples steering, braking and drive.
      const sx=k*(gravel?6.6:10.8),sy=-w.latSlip*(gravel?5.4:8.15)*tyre.response*tyre.lateralStiffness-w.camber*(gravel?0.27:0.77)*Math.min(1,Math.abs(long)/4)
      const slip=Math.hypot(sx,sy)
      const peak=mu*tyre.friction*friction*w.grip*tyreGrip(w)*clamp(1.11-0.11*w.load/(m*2.4525),0.66,1.1)
      const limit=w.load*peak*(1-(gravel?0.09:0.16)*clamp((slip-1.8)/4,0,1))*(1-w.bend*0.32)*(1-Math.min(0.18,4*w.camber**2))
      const scalar=limit*Math.tanh(slip)/Math.max(0.001,slip)
      const tx=sx*scalar,ty=sy*scalar*tyre.lateralGrip
      w.tx=tx
      w.ty=ty
      stepTyre(w,dt,this.speed,Math.max(0,tx*(w.omega*rollingRadius-long)-ty*lat),tyre.wearRate)
      const force=tx-0.14*w.load*(1-w.inflation)*Math.tanh(long)
      const a=force*c-ty*s,b=force*s+ty*c
      fx+=a
      fy+=b
      moment+=w.x*b-w.y*a
      w.reaction=tx*rollingRadius
      if(!driven[i])w.omega=approach(w.omega-w.reaction*dt/1.42,0,braking[i]*dt/1.42)
      w.spin+=w.omega*dt
    }
    this.drivetrain.step(this,dt,drive,drag,braking,handForce>0)
    this.ax=fx/m
    this.ay=fy/m
    this.contactAx=this.ax+load*this.gradeForward/m
    this.contactAy=this.ay+load*this.gradeSide/m
    // Rotate the velocity basis without adding kinetic energy in a spin.
    const u=this.u+dt*this.ax,v=this.v+dt*this.ay
    const c=Math.cos(this.r*dt),s=Math.sin(this.r*dt)
    this.u=c*u+s*v
    this.v=c*v-s*u
    this.r+=dt*moment/(m*(base*0.51)**2)
  }
  collision(){
    const t=this.track,near=t.nearest(this.x,this.z,this.index)
    this.index=near.i
    if(Math.abs(near.offset)<t.width/2-2.8)return
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
    // Support points follow the deformed cage, including the centres of both bumpers.
    const separated=new Set(this.debris.map(p=>p.part.key))
    for(const a of [0,-1,1,-2,2]) for(const b of [0,-1,1]){
      if(!b&&Math.abs(a)!==2)continue
      const bare=Math.abs(a)===2&&separated.has(a>0?'front bumper':'rear bumper')
      const restX=a*(this.spec.length/2-(b?0.095:0)-(bare?0.16:0))/2,restY=b*0.91
      const d=this.shell.displacement(restY,0.44,-restX,this.deformation)
      const x=restX-d.z,y=restY+d.x
      const p=t.nearest(this.x+s*x+c*y,this.z-c*x+s*y,this.index)
      const depth=Math.abs(p.offset)+0.04-t.width/2
      if(depth<=0)continue
      const sign=-Math.sign(p.offset),nx=p.rx*sign,nz=p.rz*sign
      this.x+=nx*depth
      this.z+=nz*depth
      const nu=s*nx-c*nz,nv=c*nx+s*nz,arm=x*nv-y*nu
      const speed=-(nu*this.u+nv*this.v+arm*this.r)
      if(speed<=0)continue
      const trip=!this.airborne&&speed>28&&Math.abs(nv)>.77&&Math.abs(this.v)>24&&Math.abs(this.u)>8
      const inv=1/(this.spec.base*0.51)**2,eff=1/(1+arm*arm*inv)
      const rebound=clamp(0.26-speed*0.012,0.07,0.24)
      const imp=(1+rebound)*speed*eff
      const lever=x*nu+y*nv
      const tangent=this.v*nu-this.u*nv+lever*(this.r+imp*arm*inv)
      const friction=clamp(-tangent/(1+lever*lever*inv),-imp*0.32,imp*0.32)
      this.u+=imp*nu-friction*nv
      this.v+=imp*nv+friction*nu
      this.r+=(imp*arm+friction*lever)*inv
      this.impact=Math.max(this.impact,speed)
      const energy=0.5*this.mass*eff*speed*speed*(1-rebound**2)
      damageAt(this,restX,restY,nu,nv,speed,energy)
      this.shell.impact(restY,-restX,nv,-nu,speed*Math.sqrt(eff))
      if(trip){
        startRoll(this,-Math.sign(nv),speed)
        return
      }
    }
  }
  bank(){
    this.score+=Math.floor(this.chain)
    this.chain=this.driftTime=this.gap=0
    this.combo=1
  }
  scoring(){
    const a=Math.abs(this.angle)
    this.drifting=!this.airborne&&this.speed>6&&this.u>2&&a>10&&a<76&&this.impact<2
    if(this.impact>=2||this.u<0&&this.chain){
      this.chain=0
      this.bank()
    }else if(this.drifting){
      this.driftTime+=DT
      this.combo=Math.min(5,1+Math.floor(this.driftTime/2)*0.5)
      this.chain+=DT*this.speed*a*0.26*this.combo
      this.gap=0
    }else if(this.chain&&(this.gap+=DT)>1.35)this.bank()
  }
}
