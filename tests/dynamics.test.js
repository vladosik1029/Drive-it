import test from 'node:test'
import assert from 'node:assert/strict'
import {cars,tracks} from '../src/data.js'
import {vertical} from '../src/suspension.js'
import {Car,DT} from '../src/physics.js'

const near=(a,b,tolerance)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b)
function settle(c,seconds){
  for(let i=0;i<seconds*480;i++)vertical(c,DT/4)
}
for(const spec of cars){
  test(spec.name+' static axle weights and steady longitudinal/lateral load transfer',()=>{
    const c=new Car(spec,tracks[0])
    settle(c,1)
    const total=spec.mass*9.81
    near(c.wheels[0].load,total*spec.front/2,0.01)
    near(c.wheels[2].load,total*(1-spec.front)/2,0.01)
    c.ax=-4
    c.ay=6
    settle(c,3)
    const [fl,fr,rl,rr]=c.wheels.map(w=>w.load)
    near(fl+fr+rl+rr,total,0.5)
    near(fl+fr,total*spec.front-spec.mass*c.ax*spec.setup.cg/spec.base,1)
    near(fl+rl,total/2+spec.mass*c.ay*spec.setup.cg/1.63,1)
    assert.ok(c.roll>0&&c.pitch<0&&fl>fr&&rl>rr)
    c.ax=c.ay=0
    settle(c,3)
    near(c.pitch,0,1e-5)
    near(c.roll,0,1e-5)
  })
}
test('one wheel on a kerb, loss of contact and damped recovery',()=>{
  const c=new Car(cars[0],tracks[0])
  const w=c.wheels[0]
  w.road=0.045
  settle(c,0.05)
  assert.ok(w.lift>0.02&&w.travel>c.wheels[1].travel)
  w.road=0
  vertical(c,DT/4)
  assert.equal(w.load,0)
  c.u=12
  c.forces(DT/4,false)
  assert.ok(!w.tx&&!w.ty)
  // Remove braking force from the other three wheels before checking static ride height.
  c.ax=c.ay=0
  settle(c,3)
  near(w.lift,0,0.0001)
  near(w.load,w.staticLoad,1)
})
test('friction stays bounded during clutch kick, brake lock and turn-in',()=>{
  const c=new Car(cars[2],tracks[1])
  for(let i=0;i<600;i++){
    c.step({gas:true,right:i>300&&i<360,clutch:i>180&&i<228,hand:i>324&&i<360})
    for(const w of c.wheels)assert.ok(Math.hypot(w.tx,w.ty)<=1.2*w.load+0.001)
  }
})
function hit(yaw,speed,spec=cars[0]){
  const c=new Car(spec,tracks[0])
  c.yaw=yaw
  c.x=yaw===0?10.07:11-spec.length/2
  c.v=speed*Math.cos(yaw)
  c.u=speed*Math.sin(yaw)
  for(let i=0;i<4;i++)c.step({})
  return c
}
const keys=c=>c.debris.map(p=>p.part.key)
test('a scrape has different consequences from a hard frontal impact',()=>{
  const tap=hit(Math.PI/2,2.4)
  assert.equal(tap.debris.length,0)
  const impact=hit(Math.PI/2,20)
  assert.equal(tap.engine.coolant,1)
  assert.ok(impact.engine.coolant<1)
  assert.deepEqual(keys(impact).sort(),['bonnet','front bumper','light--1','light-1'])
  assert.ok(impact.damage>tap.damage)
  assert.ok(impact.wheels[0].bend>impact.wheels[2].bend)
})
test('side contact only tears off adjacent trim and affects steering alignment',()=>{
  const c=hit(0,20)
  assert.equal(c.engine.coolant,1)
  assert.deepEqual(keys(c).sort(),['mirror-1','skirt-1'])
  assert.ok(c.wheels[1].bend>c.wheels[0].bend)
  assert.ok(c.wheels[1].toe>0.01)
})
test('rear impact breaks the wing and rear fascia on all cars',()=>{
  for(const spec of cars){
    const c=hit(-Math.PI/2,20,spec)
    if(spec.body.rearEngine)assert.ok(c.engine.coolant<1)
    else assert.equal(c.engine.coolant,1)
    assert.ok(keys(c).includes('rear bumper')&&keys(c).includes('wing'))
    assert.ok(!keys(c).includes('bonnet')&&!keys(c).includes('front bumper'))
  }
})
test('a severe broadside breaks only the struck wheel mounts, the car settles on its hubs',()=>{
  for(const spec of cars){
    const c=hit(0,36,spec)
    assert.deepEqual(c.wheels.map(w=>w.detached),[false,true,false,true])
    const loose=c.debris.filter(p=>p.part.wheel!==undefined)
    assert.equal(loose.length,2)
    const start=loose[0].pos.clone()
    for(let i=0;i<720;i++)c.step({brake:i>180})
    assert.ok(start.distanceTo(loose[0].pos)>0.1)
    assert.ok(c.roll< -0.02&&c.speed<0.1)
    assert.equal(c.wheels[1].tx,0)
    assert.equal(c.wheels[3].ty,0)
    assert.ok(loose.every(p=>p.pos.y>0&&p.pos.y<0.4&&Number.isFinite(p.spin.lengthSq())))
  }
})
test('detached panels fly, rotate, bounce and settle without duplicate spawns',()=>{
  const c=hit(Math.PI/2,20)
  const hood=c.debris.find(p=>p.part.key==='bonnet')
  const start=hood.pos.clone(),attitude=hood.q.clone()
  c.x=0
  c.u=c.v=c.r=0
  let bounced=false
  for(let i=0;i<840;i++){
    const vy=hood.vel.y
    c.step({brake:true})
    if(i===14){
      assert.ok(hood.pos.distanceTo(start)>0.1)
      assert.ok(hood.q.angleTo(attitude)>0.05)
    }
    if(vy< -0.5&&hood.vel.y>0)bounced=true
    for(const p of c.debris)assert.ok(p.pos.y>0&&Number.isFinite(p.spin.lengthSq()))
  }
  assert.ok(bounced)
  assert.ok(hood.pos.y<0.24&&hood.vel.length()<0.25)
  assert.equal(new Set(keys(c)).size,c.debris.length)
})
