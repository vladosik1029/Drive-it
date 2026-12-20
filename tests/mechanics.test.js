import test from 'node:test'
import assert from 'node:assert/strict'
import {Car,DT} from '../src/physics.js'
import {cars,tracks} from '../src/data.js'
import {damageAt} from '../src/damage.js'
import {sampleRoad,vertical} from '../src/suspension.js'
import {roadPuddles} from '../src/puddles.js'

const spawn=(id=0,flags={},tune)=>new Car({...cars[id],...flags},tracks[0],[0,0,0],0,tune)
function drive(c,ticks,input={}){
  for(let i=0;i<ticks;i++)c.step(input)
}
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)

test('analogue inputs retain their magnitude and steering rate scales independently of lock',()=>{
  const c=spawn(),slow=spawn(),fast=spawn()
  drive(slow,5,{right:true,steerSpeed:.5})
  drive(fast,5,{steer:1,steerSpeed:1.5})
  near(fast.steer,3*slow.steer)
  drive(c,60,{gas:.25,brake:.4,clutch:.67,steer:-.5})
  near(c.throttle,.25)
  near(c.clutch,.33)
  near(c.brake,.4)
  near(c.steer,-.5*c.spec.setup.steerLimit)
  drive(c,120,{gas:Infinity,brake:NaN,clutch:2,steer:-2})
  assert.equal(c.throttle+c.brake+c.clutch,0)
  near(c.steer,-c.spec.setup.steerLimit)
  const omega=hand=>{
    const c=spawn()
    c.gear=0
    c.u=20
    for(const w of c.wheels)w.omega=c.u/.333
    c.step({hand})
    return c.wheels[2].omega
  }
  assert.ok(omega(0)>omega(.5)&&omega(.5)>omega(true))
})

test('manual stall is optional. Every car can stall under load and restart with the clutch open',()=>{
  for(const [id,spec] of cars.entries()){
    const c=spawn(id,{manualStall:true})
    assert.equal(c.gear,0)
    drive(c,30)
    near(c.rpm,950)
    c.shift(1)
    drive(c,90)
    assert.ok(c.engine.stalled,spec.name)
    assert.equal(c.rpm,0)
    assert.equal(c.restartEngine(),false)
    drive(c,60,{gas:true})
    assert.ok(c.speed<.1&&c.rpm===0)
    drive(c,8,{clutch:true})
    assert.equal(c.restartEngine(),true)
    drive(c,36,{clutch:true,gas:true})
    drive(c,120,{gas:true})
    assert.ok(!c.engine.stalled&&c.speed>2,spec.name)
  }
  const standard=spawn()
  drive(standard,240)
  assert.ok(!standard.engine.stalled&&standard.gear===1)
  const manual=spawn(0,{manualStall:true})
  manual.shift(1)
  drive(manual,90)
  manual.shift(-1)
  drive(manual,40)
  assert.ok(manual.restartEngine()&&manual.rpm===950)
})

test('a forced downshift damages the motor, disengaged clutch, safe shift and limiter do not',()=>{
  const downshift=(speed,clutch=false)=>{
    const c=spawn()
    c.gear=2
    c.u=c.speed=speed
    c.rpm=speed/.333*c.spec.setup.ratios[3]*c.spec.setup.finalDrive*9.5493
    for(const w of c.wheels)w.omega=speed/.333
    c.shift(-1)
    drive(c,120,{clutch})
    return c
  }
  const bad=downshift(30)
  assert.ok(bad.engine.overrev>0&&bad.engine.mechanicalDamage>.07)
  bad.shift(1)
  drive(bad,300,{clutch:true})
  assert.equal(bad.engine.overrev,0)
  assert.ok(bad.health.engine<.93)
  assert.equal(downshift(30,true).health.engine,1)
  assert.equal(downshift(15).health.engine,1)
  const limiter=spawn()
  drive(limiter,300,{clutch:true,gas:true})
  assert.ok(limiter.rpm>7400&&limiter.health.engine===1)
})

test('detached panels and wheels reduce mass and static loads exactly once',()=>{
  const c=spawn(10)
  const hit=()=>damageAt(c,0,.91,0,-1,36,c.mass*36**2/2)
  hit()
  assert.equal(c.wheels.filter(w=>w.detached).length,2)
  hit()
  const parts=new Map(c.debris.map(p=>[p.part.key,p.part.mass]))
  const gone=[...parts.values()].reduce((a,b)=>a+b,0)
  near(c.mass,c.spec.mass-gone)
  near(c.wheels.reduce((sum,w)=>sum+w.staticLoad,0),c.mass*9.81)
  near(c.wheels.reduce((sum,w)=>sum+w.unsprung,c.sprungMass),c.mass)
  assert.equal(c.spec.mass,cars[10].mass)
  const fresh=spawn(10)
  assert.equal(fresh.mass,cars[10].mass)
})

test('wing setting loads the rear axle, loss of wing removes its load and drag',()=>{
  const flat=spawn(10),high=spawn(10,{},{wingAngle:[15]})
  for(const c of [flat,high]){
    c.u=40
    for(let i=0;i<1200;i++)vertical(c,DT/4)
  }
  const rear=c=>c.wheels[2].load+c.wheels[3].load
  near(rear(high)-rear(flat),.28*40**2,1)
  assert.ok(high.dragCoefficient>flat.dragCoefficient)
  for(const c of [flat,high]){
    damageAt(c,-c.spec.length/2,0,1,0,22,.5*c.mass*22**2)
    assert.ok(c.debris.some(p=>p.part.key==='wing'))
    assert.ok(c.downforce<c.spec.setup.downforce)
    assert.ok(c.aeroPitch<0)
  }
  near(high.dragCoefficient,flat.dragCoefficient)
  near(high.downforce,flat.downforce)
  const front=spawn(10)
  damageAt(front,front.spec.length/2,0,-1,0,22,.5*front.mass*22**2)
  assert.ok(front.dragCoefficient>.43&&front.aeroPitch>0)
})

test('tyre compounds change grip in standing water and expose water depth at the contact',()=>{
  const p=roadPuddles(tracks[0])[0]
  const grip=compound=>{
    const c=spawn(0,{wet:true},{compound:[compound]})
    const w=c.wheels[0]
    c.yaw=Math.atan2(p.rz,p.rx)
    c.u=35
    c.x=p.x-p.rz*w.x-p.rx*w.y
    c.z=p.z+p.rx*w.x-p.rz*w.y
    c.index=c.track.nearest(c.x,c.z,null).i
    sampleRoad(c,DT)
    near(w.waterDepth,p.depth)
    const grip=w.grip
    c.spec.wet=false
    sampleRoad(c,DT)
    assert.equal(w.waterDepth,0)
    return grip
  }
  assert.ok(grip(1)>grip(0)&&grip(0)>grip(3))
})
