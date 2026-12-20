import {puddleDepth,waterGrip} from './puddles.js'

// Seven vertical degrees of freedom. Heights and forces are offsets from static equilibrium.
const G=9.81
export function makeWheels(spec){
  return [-1,1,-1,1].map((side,i)=>{
    const axle=i>>1
    const staticLoad=spec.mass*G*(axle?1-spec.front:spec.front)*0.5
    return {axle,side,staticLoad,load:staticLoad,unsprung:spec.setup.unsprung,waterDepth:0,
      x:spec.base*(1-axle-spec.front),y:side*0.815,
      omega:0,spin:0,steer:0,slip:0,latSlip:0,travel:0,travelRate:0,lift:0,vz:0,road:0,
      roadRate:0,grip:1,camber:0,toe:0,bend:0,tx:0,ty:0,reaction:0,detached:false,
      mountDamage:0,damperDamage:0,steeringDamage:0}
  })
}

export function sampleRoad(car,dt,initial=false){
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  const {track,wheels}=car
  const half=track.width/2
  for(const w of car.wheels){
    const x=car.x+s*w.x+c*w.y,contactZ=car.z-c*w.x+s*w.y
    const p=car.track.nearest(x,contactZ,car.index)
    const kerb=Math.min(1,Math.max(0,(Math.abs(p.offset)-half+0.78)/0.28))
    let z,grip
    w.waterDepth=0
    if(car.track.surface==='gravel'){
      const distance=(p.i+p.t)/car.track.samples.length*2*Math.PI
      // Periodic ridges and offset-dependent patches stay fixed in world
      // space, including across the seam of a closed circuit.
      const wave=Math.sin(distance*97+p.offset*2.7)*Math.sin(distance*41-p.offset*0.9)
      const washboard=Math.sin(distance*293-p.offset*1.6)
      z=0.010*wave+0.004*washboard+0.019*kerb
      grip=0.97+0.035*wave-0.12*kerb
    }else{
      z=kerb*(0.039-0.005*Math.cos((p.i+p.t)*Math.PI*2))
      grip=1-0.18*kerb
      if(car.spec.wet&&!w.detached){
        const depth=puddleDepth(car.track,x,contactZ)
        w.waterDepth=depth
        if(depth>0){
          const speed=Math.hypot(car.u-w.y*car.r,car.v+w.x*car.r)
          const loss=1-waterGrip(depth,speed,w.pressure)
          grip*=Math.max(.15,1-loss*(car.spec.setup.tyres[w.axle].waterGrip??1))
        }
      }
    }
    w.terrain=car.hasTerrain?(track.heightAt(p.i,p.t)??0):0
    w.roadRate=initial?0:(w.terrain+z-car.elevation-w.road)/dt
    w.road=w.terrain+z-car.elevation
    w.grip=grip
  }
  if(car.hasTerrain){
    const front=(wheels[0].terrain+wheels[1].terrain)*0.5
    const rear=(wheels[2].terrain+wheels[3].terrain)*0.5
    const elevation=front*car.spec.front+rear*(1-car.spec.front)
    const grade=(front-rear)/car.spec.base
    const gradePitch=Math.atan(grade)
    const shift=elevation-car.elevation
    if(!initial){
      // Changing the ground reference leaves world heights and rates intact.
      car.heave-=shift
      car.pitch+=car.gradePitch-gradePitch
    }
    car.elevation=elevation
    car.gradePitch=gradePitch
    car.gradeForward=grade
    car.gradeSide=(wheels[1].terrain+wheels[3].terrain-wheels[0].terrain-wheels[2].terrain)/(4*wheels[1].y)
    for(const w of wheels){
      w.road-=shift
      w.lift-=shift
    }
  }
  if(initial)for(const w of wheels)w.lift=w.road
}

export function vertical(car,dt){
  const {setup,base}=car.spec
  const {cg}=setup
  const {mass,sprungMass:sprung}=car
  const speed2=car.u*car.u+car.v*car.v
  let heave=-car.downforce*speed2
  const ax=car.hasTerrain?car.contactAx:car.ax,ay=car.hasTerrain?car.contactAy:car.ay
  let pitch=car.airborne?0:mass*cg*ax,roll=car.airborne?0:mass*cg*ay
  pitch+=car.aeroPitch*speed2
  const attitude=car.pitch+car.gradePitch
  const nose=car.hasTerrain?Math.sin(attitude):attitude
  const bank=car.hasTerrain?Math.sin(car.roll):car.roll
  const noseArm=car.hasTerrain?Math.cos(attitude):1
  const bankArm=car.hasTerrain?Math.cos(car.roll):1
  let floorLoad=0
  for(const w of car.wheels){
    w.pitchArm=w.x*noseArm-w.y*bank*nose
    w.rollArm=w.y*bankArm*noseArm
    w.travel=w.lift-car.heave-w.x*nose-w.y*bank*noseArm
    w.travelRate=w.vz-car.heaveRate-w.pitchArm*car.pitchRate-w.rollArm*car.rollRate
    // The underbody contacts the ground on a severe bottom-out. A
    // skid-plate strike dissipates energy directly in the sprung mass.
    const depth=car.hasTerrain?w.road-w.lift+w.travel-setup.clearance[w.axle]:0
    if(depth>0){
      const impactSpeed=w.roadRate-w.vz+w.travelRate
      const support=Math.max(0,170000*depth+24000*impactSpeed)
      floorLoad+=support
      heave+=support
      pitch+=support*w.pitchArm
      roll+=support*w.rollArm
    }
  }
  for(const [i,w] of car.wheels.entries()){
    const {axle:a,travel:t,travelRate:v}=w
    const bump=Math.max(t-setup.bumpTravel-setup.ride[a],0),droop=Math.min(t+setup.droopTravel-setup.ride[a],0)
    const stop=2900000*(bump*bump-droop*droop)
    const shaftSpeed=Math.abs(v)
    // At large shaft speeds on landing, the damper and hydraulic bump
    // stop dissipate the impact before the springs unload again.
    const highSpeed=car.hasTerrain?Math.min(1.3,Math.max(0,shaftSpeed-1)*0.25):0
    const damperRate=setup.damper[a]*(v>0?0.79:1.26)*(1/(1+0.32*shaftSpeed)+highSpeed)
    const bumpDamping=car.hasTerrain?9500*Math.min(1,bump/0.045):0
    const rebound=car.hasTerrain&&v< -1?5600*Math.min(1,Math.max(0,t)/setup.bumpTravel):0
    const damper=(damperRate+bumpDamping+rebound)*(1-0.55*w.bend)*(1-0.84*w.damperDamage)*v
    const antiRoll=setup.bar[a]*(t-car.wheels[i^1].travel)
    const force=setup.spring[a]*t+damper+antiRoll+stop
    heave+=force
    pitch+=force*w.pitchArm
    roll+=force*w.rollArm
    // A tyre cannot pull the ground. Damping exists only in contact.
    // Without a wheel the corner settles on the suspension and floor.
    const rate=w.detached?340000:setup.tyres[a].rate+60320*(w.pressure-w.basePressure||0)
    const collapse=w.detached?0.134:0.058*(1-(w.inflation??1))
    const elastic=w.staticLoad+rate*(w.road-w.lift-collapse)
    const impactSpeed=w.roadRate-w.vz
    const tyreDamping=510+(car.hasTerrain?420*Math.max(0,impactSpeed-0.7):0)
    w.load=elastic>0?Math.max(0,elastic+tyreDamping*impactSpeed):0
    w.vz+=dt*(w.load-w.staticLoad-force)/w.unsprung
    w.lift+=dt*w.vz
    // Positive rotation tilts the top of the wheel to the left.
    const caster=a?0:Math.sin(car.steer)*Math.sin(setup.caster)
    w.camber=car.roll+w.side*(setup.camber[a]*Math.PI/180+0.55*t+0.105*w.bend)-caster
    // A shortened front tie rod adds static toe and bump steer.
    const tieRod=a?0:w.steeringDamage*(0.14+0.52*t)
    w.toe=w.side*((a?-0.14:0.09)*t+0.093*w.bend+tieRod-setup.toe[a])
  }
  car.heaveRate+=dt*heave/sprung
  car.pitchRate+=dt*pitch/(sprung*(base*0.455)**2)
  car.rollRate+=dt*roll/(sprung*0.62**2)
  car.heave+=dt*car.heaveRate
  car.pitch+=dt*car.pitchRate
  car.roll+=dt*car.rollRate
  car.floorLoad=floorLoad
  car.airborne=floorLoad===0&&car.wheels.every(w=>w.load===0)
}
