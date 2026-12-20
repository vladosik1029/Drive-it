const clamp=(value,min,max)=>Math.max(min,Math.min(max,value))
const approach=(value,target,distance)=>value+clamp(target-value,-distance,distance)

// Mean axle speed is the carrier speed. The same centre split that
// distributes shaft torque determines the shaft's kinematic speed.
export class Drivetrain{
  constructor(spec,wheels){
    const frontShare=spec.drive==='FWD'?1:spec.drive==='AWD'?clamp(spec.setup.frontDriveShare??0.48,0.05,0.95):0
    this.axles=[frontShare,1-frontShare].map((share,i)=>({
      share,inertia:3.1,start:i*2,left:wheels[i*2],right:wheels[i*2+1],free:0
    })).filter(axle=>axle.share>0)
    this.driven=[frontShare>0,frontShare>0,frontShare<1,frontShare<1]
    this.flywheel=0.162*spec.mass/1220
    this.reflectedInertia=this.axles.reduce((sum,axle)=>sum+axle.share**2/axle.inertia,0)
    this.releaseRear=spec.drive==='AWD'&&spec.discipline==='rally'
  }
  step(car,dt,drive,drag,braking,hand){
    const {torque,redline,setup}=car.spec
    const ratio=setup.ratios[car.gear+1]*setup.finalDrive
    // The handbrake opens the rear drive coupling on rally AWD cars.
    const frontOnly=this.releaseRear&&hand
    let carrier=0,free=0
    for(const axle of this.axles){
      const {left,right,share,inertia}=axle
      const speed=(left.omega+right.omega)*0.5
      axle.free=speed-dt*(left.reaction+right.reaction)/inertia
      const linkedShare=frontOnly?+(axle.start===0):share
      carrier+=linkedShare*speed
      free+=linkedShare*axle.free
    }
    // The flywheel can exchange angular momentum with the driven wheels
    // through the clutch, within its capacity and the engine's idle limit.
    const manual=car.spec.manualStall,stalled=car.engine.stalled
    const idle=manual?clamp((950-car.rpm)*.25,0,42):0
    const engine=stalled?0:car.rpm/9.5493+dt*(drive+idle-drag)/this.flywheel
    const linked=ratio!==0?car.clutch:0
    const capacity=linked*(car.shiftTime?0:torque*(stalled?.2:1.72))*(1-car.engine.wear*0.58)
    const reflectedInertia=frontOnly?1/this.axles[0].inertia:this.reflectedInertia
    const lock=(engine-free*ratio)/(stalled&&ratio!==0?ratio*ratio*reflectedInertia:1/this.flywheel+ratio*ratio*reflectedInertia)
    const floor=manual?0:950
    const available=stalled?capacity*dt:Math.max(0,engine-floor/9.5493)*this.flywheel
    const impulse=clamp(lock,-capacity*dt,Math.min(capacity*dt,available))
    car.engine.slip(dt,impulse/dt,car.rpm/9.5493-carrier*ratio)
    const rpm=clamp((engine-impulse/this.flywheel)*9.5493,floor,redline*1.5)
    if(manual&&rpm<480)car.engine.stalled=true
    car.rpm=car.engine.stalled?0:rpm
    if(impulse<0)car.engine.backdrive(dt,car.rpm)
    const shaft=impulse*ratio*0.94
    car.activeLock=impulse>0?setup.lock:setup.coast
    for(const axle of this.axles){
      const {share,start}=axle
      const linkedShare=frontOnly?+(start===0):share
      this.differential(axle,dt,shaft*linkedShare,car.activeLock,braking[start],braking[start+1])
    }
  }
  differential(axle,dt,shaft,lock,brakeLeft,brakeRight){
    const {left,right,inertia,free}=axle
    const mean=free+shaft/inertia
    // Clutch plates oppose relative wheel speed. The maximum transfer
    // consists of mechanical preload and the load on the pressure rings.
    if(lock===1){
      left.omega=right.omega=clamp(approach(mean,0,(brakeLeft+brakeRight)*dt/inertia),-340,340)
      return
    }
    const split=(left.omega-right.omega)/2+(right.reaction-left.reaction)*dt/inertia
    const limit=lock*(85*dt+Math.abs(shaft)*0.47)
    const delta=approach(split,0,2*limit/inertia)
    left.omega=clamp(approach(mean+delta,0,2*brakeLeft*dt/inertia),-340,340)
    right.omega=clamp(approach(mean-delta,0,2*brakeRight*dt/inertia),-340,340)
  }
}
