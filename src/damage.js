import {Vector3,Quaternion,Euler} from 'three'
import {impactTyre} from './tyre-damage.js'
import {wingDimensions} from './appearance.js'
const up=new Vector3(0,1,0)
const limit=(n,a,b)=>Math.max(a,Math.min(b,n))
const offset=new Vector3(),axis=new Vector3(),point=new Vector3(),normal=new Vector3()
const floorNormal=new Vector3()
const cross=new Vector3(),temp=new Vector3(),dq=new Quaternion(),inverse=new Quaternion()
const liftOff=(mass,speed)=>Math.min(6,speed*0.32)/Math.sqrt(mass*0.25)

// Centres and full sizes in the car mesh's right/up/back coordinate system.
// Failure energy is specified for the group of fasteners, in joules.
export function mounts(spec){
  const L=spec.length/2,parts=[]
  function part(key,label,x,h,z,w,height,depth,mass,joules,reach){
    parts.push({key,label,center:new Vector3(x,h,z),size:new Vector3(w,height,depth),mass,joules,reach,wear:0})
  }
  const {frontGlass=-0.68,backGlass=1.63,bumperWidth=1.8,hatch,raisedLights}=spec.body??{}
  const [span,wingHeight]=wingDimensions(spec,spec.style)
  part('front bumper','Передний бампер',0,0.37,-L+0.07,bumperWidth+0.075,0.56,0.39,9,23000,0.6)
  part('rear bumper','Задний бампер',0,0.45,L-0.06,bumperWidth,0.73,0.33,10,25000,0.59)
  part('bonnet','Капот',0,0.76,(-L+frontGlass)/2,1.74,0.14,L+frontGlass,16,91000,0.55)
  if(hatch)part('boot','Дверь багажника',0,1.1,L-0.20,1.74,0.55,0.44,18,95000,0.53)
  else part('boot','Крышка багажника',0,0.87,(L+backGlass)/2,1.74,0.07,L-backGlass,10,95000,0.53)
  part('wing','Антикрыло',0,wingHeight-0.06,L-0.17,span,0.31,0.36,5,42500,0.61)
  for(const s of [-1,1]){
    const side=s<0?'Левый':'Правый'
    part('mirror-'+s,s<0?'Левое зеркало':'Правое зеркало',s*0.98,0.92,-0.41,0.26,0.14,0.17,1.2,4100,0.61)
    part('skirt-'+s,side+' порог',s*0.91,0.17,spec.base*(spec.front-0.5),0.16,0.14,spec.base-0.74,3.8,16400,0.5)
    part('light-'+s,s<0?'Левая фара':'Правая фара',s*0.58,raisedLights?0.69:0.57,-L+(raisedLights?0.10:-0.06),0.47,raisedLights?0.38:0.14,raisedLights?0.47:0.1,2.4,22500,0.51)
    part('tail-'+s,side+' фонарь',s*0.58,0.67,L+0.05,0.47,0.18,0.09,1.6,19800,0.48)
  }
  return parts
}

// Remove mass once, when a mount fails. Resolve body mass by the lever
// arms about the two axles. Wheels belong wholly to their own corner.
function detach(car,fragment){
  const {part}=fragment,{mass,key}=part
  const {setup,base,front}=car.spec
  car.debris.push(fragment)
  car.mass-=mass
  if(part.wheel!==undefined){
    const w=car.wheels[part.wheel]
    w.unsprung-=mass
    w.staticLoad-=mass*9.81
    return
  }
  car.sprungMass-=mass
  const frontShare=front-part.center.z/base
  for(const w of car.wheels)w.staticLoad-=mass*9.81*.5*(w.axle?1-frontShare:frontShare)
  // Losses are modelled at the affected axle. Track cars retain their
  // underfloor load even after losing both the splitter and the wing.
  if(key==='wing'){
    const lost=.4*setup.downforce+(setup.wingForce??0)
    car.downforce-=lost
    car.aeroPitch-=lost*base*front
    car.dragCoefficient-=.09*setup.downforce+(setup.wingDrag??0)
  }else if(key==='front bumper'){
    const lost=.25*setup.downforce
    car.downforce-=lost
    car.aeroPitch+=lost*base*(1-front)
    car.dragCoefficient+=.075
  }else if(key==='rear bumper'||key==='boot'||key==='bonnet')car.dragCoefficient+=.035
}

// Contact coordinates are forward/right. Dissipated energy includes the
// effective mass at the point of impact, not the car's tangential speed.
export function damageAt(car,x,y,nu,nv,speed,energy){
  if(speed<1.6)return
  const dose=energy*(1-1.6/speed)**2
  const engineEnd=car.spec.body?.rearEngine?-1:1
  if(x*engineEnd>car.spec.length/2-0.23&&nu*engineEnd<0){
    car.engine.impact(Math.abs(nu)*Math.sqrt(2*energy/car.mass))
  }
  for(const part of car.parts){
    if(part.wear>=1)continue
    const {center:p,size}=part
    const dx=Math.max(0,Math.abs(y-p.x)-size.x/2)
    const dz=Math.max(0,Math.abs(x+p.z)-size.z/2)
    const local=Math.exp(-(dx*dx+dz*dz)/(part.reach**2))
    part.wear=Math.min(1,part.wear+local*dose/part.joules)
    if(part.wear===1){
      detach(car,new Fragment(car,part,nu,nv,speed))
    }
  }
  for(const [index,w] of car.wheels.entries()){
    if(w.detached)continue
    const proximity=Math.exp(-((x-w.x)**2+(y-w.y)**2)/0.55)
    // Broadside loading also reaches the two suspension mounts on that side.
    const broadside=Math.abs(x)<0.2&&y*w.side>0?0.65*Math.abs(nv):0
    const corner=x*w.x>0&&y*w.side>0?0.76:0
    const strike=speed*Math.max(Math.sqrt(proximity),broadside,corner)
    impactTyre(w,strike)
    w.bend=Math.min(1,w.bend+proximity*dose/61000)
    if(strike>4){
      const local=Math.max(proximity,broadside*broadside*0.68,corner*corner*0.55)*dose
      w.damperDamage=Math.min(1,w.damperDamage+Math.max(0,local-2500)/58000)
      if(!w.axle){
        const steeringLoad=local*(0.78*Math.abs(nv)+0.22*Math.abs(nu))
        w.steeringDamage=Math.min(1,w.steeringDamage+Math.max(0,steeringLoad-1800)/41500)
      }
    }
    w.vz+=proximity*Math.min(2.4,speed*0.13)
    const failure=Math.max(0,strike-9)**2*Math.min(1,dose/65000)/144
    w.mountDamage=Math.min(1,w.mountDamage+failure)
    if(w.mountDamage>=1)releaseWheel(car,index,nu,nv,speed)
  }
  car.damage=Math.min(100,car.damage+100*dose/(car.spec.mass*235))
  const impulse=limit(speed*0.034,0,0.72)
  car.pitchRate+=nu*impulse*0.55
  car.rollRate+=nv*impulse*0.94
}

export function vehicleHealth(car){
  return {
    engine:1-car.engine.mechanicalDamage,
    radiator:1-car.engine.radiatorDamage,
    dampers:car.wheels.map(w=>1-w.damperDamage),
    steering:car.wheels.map(w=>1-w.steeringDamage),
    wheelMounts:car.wheels.map(w=>w.detached?0:1-w.mountDamage),
    tyres:car.wheels.map(w=>w.detached?0:(1-w.wear)*w.inflation)
  }
}

function releaseWheel(car,index,nu,nv,speed){
  const w=car.wheels[index]
  w.detached=true
  const part={key:'wheel-'+index,wheel:index,mass:22,
    label:['Переднее левое','Переднее правое','Заднее левое','Заднее правое'][index]+' колесо',
    center:new Vector3(w.y-w.side*w.bend*0.05,0.342+w.lift,-w.x),size:new Vector3(0.30,0.682,0.682)}
  const fragment=new Fragment(car,part,nu,nv,speed)
  fragment.pos.copy(part.center).applyAxisAngle(up,-car.yaw)
  fragment.pos.x+=car.x
  fragment.pos.y+=car.elevation
  fragment.pos.z+=car.z
  fragment.q.setFromEuler(new Euler(-w.spin,-car.yaw-w.steer,w.camber,'YZX'))
  fragment.spin.set(0,-car.r,0).add(temp.set(-w.omega,0,0).applyQuaternion(fragment.q))
  const s=Math.sin(car.yaw),c=Math.cos(car.yaw)
  const u=car.u-car.r*part.center.x,v=car.v+car.r*w.x
  fragment.vel.set(s*u+c*v,w.vz+liftOff(part.mass,speed),-c*u+s*v)
  fragment.corners.length=0
  for(const side of [-1,1])for(let i=0;i<16;i++){
    const angle=Math.PI*i/8
    fragment.corners.push(new Vector3(side*0.126,0.341*Math.cos(angle),0.341*Math.sin(angle)))
  }
  fragment.invI.set(1/(0.31**2),1/0.055,1/0.055)
  detach(car,fragment)
}

class Fragment{
  constructor(car,part,nu,nv,speed){
    this.part=part
    this.index=car.index
    this.age=0
    this.rest=0
    const pitch=car.gradePitch+car.pitch+car.spec.setup.rake
    this.q=new Quaternion().setFromEuler(new Euler(pitch,-car.yaw,car.roll,'YXZ'))
    const p=part.center
    const [s,c]=[Math.sin(car.yaw),Math.cos(car.yaw)]
    const kick=liftOff(part.mass,speed)
    const mount=p.clone().add(car.shell.displacement(p.x,p.y,p.z,temp)).applyQuaternion(this.q)
    this.spin=new Vector3(c*car.pitchRate-s*car.rollRate,-car.r,s*car.pitchRate+c*car.rollRate)
    this.vel=new Vector3(s*car.u+c*car.v,car.heaveRate+kick,-c*car.u+s*car.v)
      .add(cross.crossVectors(this.spin,mount))
    this.spin.add(temp.set(-nu,(p.x*nu+p.z*nv)*0.46,nv).multiplyScalar(kick).applyAxisAngle(up,-car.yaw))
    this.pos=mount.add(temp.set(car.roll*0.27,0,-car.pitch*0.22).applyAxisAngle(up,-car.yaw))
    this.pos.add(temp.set(car.x,car.elevation+car.heave+car.spec.setup.offset,car.z))
    const {x,y,z}=part.size
    this.invI=new Vector3(12/(y*y+z*z),12/(x*x+z*z),12/(x*x+y*y))
    this.corners=[]
    for(const a of [-1,1])for(const b of [-1,1])for(const d of [-1,1])
      this.corners.push(new Vector3(x*a/2,y*b/2,z*d/2))
  }
  // Inverse inertia per unit mass in world coordinates.
  angular(r,n){
    return cross.crossVectors(r,n).applyQuaternion(inverse).multiply(this.invI).applyQuaternion(this.q)
  }
  contact(r,n,depth){
    this.pos.addScaledVector(n,depth)
    point.crossVectors(this.spin,r).add(this.vel)
    const vn=point.dot(n)
    if(vn>=0)return
    const rot=this.angular(r,n)
    const normalJ=-(vn< -1.3?1.26:1)*vn/(1+temp.crossVectors(rot,r).dot(n))
    this.vel.addScaledVector(n,normalJ)
    this.spin.addScaledVector(rot,normalJ)
    point.crossVectors(this.spin,r).add(this.vel)
    point.addScaledVector(n,-point.dot(n))
    const speed=point.length()
    if(speed<0.00001)return
    point.divideScalar(speed)
    const arm=this.angular(r,point)
    const friction=Math.min(0.52*normalJ,speed/(1+temp.crossVectors(arm,r).dot(point)))
    this.vel.addScaledVector(point,-friction)
    this.spin.addScaledVector(arm,-friction)
  }
  vehicleContact(car){
    const dx=this.pos.x-car.x,dz=this.pos.z-car.z
    if(this.age<0.16||dx*dx+dz*dz>18)return
    const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
    const x=dx*s-dz*c,y=dx*c+dz*s
    const half=car.spec.length/2-0.18
    const bodyY=car.elevation+car.heave+car.spec.setup.offset
    const pitch=Math.sin(car.gradePitch+car.pitch+car.spec.setup.rake),roll=Math.sin(car.roll)
    // Low fragments pass below the floor. Test the corners of the oriented
    // part against the chassis and transfer the impulse back into its yaw.
    let depth=0,nu=0,nv=0,arm=0
    for(const corner of this.corners){
      temp.copy(corner).applyQuaternion(this.q)
      const a=x+temp.x*s-temp.z*c,b=y+temp.x*c+temp.z*s
      const h=this.pos.y+temp.y-bodyY-a*pitch-b*roll
      if(h<0.13||h>0.82)continue
      const end=half-Math.abs(a),side=0.855-Math.abs(b)
      if(Math.min(end,side)<=depth)continue
      depth=Math.min(end,side)
      nu=end<side?Math.sign(a):0
      nv=end<side?0:Math.sign(b)
      arm=a*nv-b*nu
      offset.copy(temp)
    }
    if(!depth)return
    normal.set(s*nu+c*nv,0,-c*nu+s*nv)
    point.crossVectors(this.spin,offset).add(this.vel)
    const closing=nu*car.u+nv*car.v+arm*car.r-point.dot(normal)
    if(closing<0.42)return
    this.rest=0
    inverse.copy(this.q).invert()
    const rot=this.angular(offset,normal)
    const ratio=this.part.mass/car.mass,inertia=(car.spec.base*0.51)**2
    const j=1.18*closing/(1+temp.crossVectors(rot,offset).dot(normal)+ratio*(1+arm*arm/inertia))
    this.vel.addScaledVector(normal,j)
    this.spin.addScaledVector(rot,j)
    car.u-=j*ratio*nu
    car.v-=j*ratio*nv
    car.r-=j*ratio*arm/inertia
  }
  step(car,dt){
    const track=car.track
    if(!car.tumble)this.vehicleContact(car)
    if(this.rest>0.38)return
    this.age+=dt
    this.vel.y-=9.81*dt
    this.vel.multiplyScalar(1-dt*Math.min(1,this.vel.length()*0.022/Math.sqrt(this.part.mass)))
    this.pos.addScaledVector(this.vel,dt)
    const omega=this.spin.length()
    if(omega>1e-6)this.q.premultiply(dq.setFromAxisAngle(axis.copy(this.spin).divideScalar(omega),dt*omega)).normalize()
    inverse.copy(this.q).invert()
    const near=track.nearest(this.pos.x,this.pos.z,this.index)
    this.index=near.i
    const sign=-Math.sign(near.offset)
    normal.set(near.rx*sign,0,near.rz*sign)
    const gap=track.width*0.5-Math.abs(near.offset)
    const kerb=gap<0.78?0.045:0.005
    floorNormal.copy(up)
    if(car.hasTerrain){
      const sample=track.samples[near.i]
      if(sample.len2>0){
        const slope=(track.heightAt(near.i,near.t+0.01)-track.heightAt(near.i,near.t-0.01))/(0.02*sample.len2)
        floorNormal.set(-sample.dx*slope,1,-sample.dz*slope).normalize()
      }
    }
    let grounded=false
    for(const corner of this.corners){
      offset.copy(corner).applyQuaternion(this.q)
      let floor=kerb
      if(car.hasTerrain){
        const patch=track.nearest(this.pos.x+offset.x,this.pos.z+offset.z,near.i)
        floor+=track.heightAt(patch.i,patch.t)
      }
      const depth=floor-this.pos.y-offset.y
      if(depth>0){
        this.contact(offset,floorNormal,depth*floorNormal.y)
        grounded=true
      }
      const wall=-gap-offset.dot(normal)
      if(wall>0)this.contact(offset,normal,wall*0.25)
    }
    this.spin.multiplyScalar(1-dt*(grounded?2.7:0.24))
    const quiet=this.vel.lengthSq()<0.1&&this.spin.lengthSq()*this.part.size.lengthSq()<2.4
    this.rest=quiet&&(grounded||this.rest>0)?this.rest+dt:0
    if(this.rest>0.38){
      this.spin.set(0,0,0)
      this.vel.set(0,0,0)
    }
  }
}
