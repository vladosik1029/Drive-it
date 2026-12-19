import test from 'node:test'
import assert from 'node:assert/strict'
import {Car,DT} from '../src/physics.js'
import {damageAt} from '../src/damage.js'
import {cars,tracks} from '../src/data.js'
import {stock,normalize} from '../src/tuning.js'
import {vertical} from '../src/suspension.js'

const asphalt=tracks[0]
// Hold the geometry constant so the measurements isolate the road surface.
const gravel={...asphalt,surface:'gravel'}
const radius=0.333
function rolling(spec,track,speed,gear){
  const c=new Car(spec,track)
  c.u=c.speed=speed
  c.gear=gear
  c.rpm=3500
  for(const w of c.wheels)w.omega=speed/radius
  return c
}

test('front and all-wheel drive apply engine force to the appropriate axles',()=>{
  const force=c=>{
    const axle=[0,0]
    for(let i=0;i<120;i++){
      c.step({gas:true})
      for(const w of c.wheels)axle[w.axle]+=w.tx/120
    }
    return axle
  }
  const race=new Car(cars[6],asphalt),rally=new Car(cars[7],gravel)
  for(const c of [race,rally]){
    for(let i=0;i<120;i++)c.step({gas:true,clutch:true})
    assert.ok(c.rpm>4000&&c.speed<0.08)
  }
  const [raceFront,raceRear]=force(race)
  const [rallyFront,rallyRear]=force(rally)
  assert.ok(raceFront>2000&&raceRear<0)
  assert.ok(rallyFront>900&&rallyRear>900)
  assert.ok(rally.engine.boost>race.engine.boost)
})

test('the touring car maintains a small slip angle through a powered keyboard turn',()=>{
  function turn(spec,track){
    const c=rolling(spec,track,50/3.6,2)
    for(let i=0;i<170;i++)c.step({gas:true,left:i%27<18&&i<120})
    assert.equal(c.damage,0)
    assert.equal(c.steer,0)
    return c
  }
  const race=turn(cars[6],asphalt),rally=turn(cars[7],gravel),drift=turn(cars[0],asphalt)
  assert.ok(Math.abs(race.angle)<12, race.angle)
  assert.ok(Math.abs(rally.angle)>Math.abs(race.angle)+4, rally.angle)
  assert.ok(Math.abs(drift.angle)>Math.abs(rally.angle)+12, drift.angle)
  for(const c of [race,rally,drift])assert.ok(c.wheels.every(w=>Number.isFinite(w.ty)&&w.load>=0))
})

test('gravel changes rolling drag, tyre forces, and vertical loads',()=>{
  const paved=rolling(cars[7],asphalt,20,0),loose=rolling(cars[7],gravel,20,0)
  let min=Infinity,max=0
  for(let i=0;i<120;i++){
    paved.step({})
    loose.step({})
    min=Math.min(min,loose.wheels[0].load)
    max=Math.max(max,loose.wheels[0].load)
  }
  assert.ok(paved.speed-loose.speed>0.1)
  assert.ok(max-min>200)
  assert.ok(loose.spec.setup.bumpTravel>new Car(cars[6],asphalt).spec.setup.bumpTravel)
  function brakingDistance(track,wet){
    const c=rolling({...cars[7],wet},track,20,0)
    const initial=c.z
    for(let i=0;i<650&&c.speed>0.5;i++)c.step({brake:true})
    assert.ok(c.speed<=0.5)
    return Math.hypot(c.x,initial-c.z)
  }
  const dry=brakingDistance(gravel,false)
  assert.ok(dry>brakingDistance(asphalt,false))
  assert.ok(brakingDistance(gravel,true)>dry)
})

test('a wheel strike progressively degrades its damper and tie rod, and front crush costs torque',()=>{
  const car=new Car(cars[6],asphalt),fresh=new Car(cars[6],asphalt)
  const [w]=car.wheels
  damageAt(car,w.x,w.y,0,1,7,10000)
  const first=car.health
  assert.ok(first.dampers[0]<1&&first.steering[0]<1)
  assert.equal(first.engine,1)
  damageAt(car,w.x,w.y,0,1,7,10000)
  const repeated=car.health
  assert.ok(repeated.dampers[0]<first.dampers[0]&&repeated.steering[0]<first.steering[0])
  assert.deepEqual(repeated.steering.slice(1),[1,1,1])
  for(const wheel of car.wheels)wheel.vz=0
  w.vz=fresh.wheels[0].vz=0.4
  vertical(car,DT/4)
  vertical(fresh,DT/4)
  assert.ok(w.toe<fresh.wheels[0].toe)
  assert.ok(car.heaveRate<fresh.heaveRate)
  damageAt(car,car.spec.length/2,0,-1,0,26,0.5*car.spec.mass*26**2)
  assert.ok(car.health.engine<0.8&&car.health.radiator<0.2)
  assert.ok(car.engine.step(DT,4700,1,20)<0.8*fresh.engine.step(DT,4700,1,20))
  assert.equal(fresh.health.engine,1)
})

test('factory setup round-trips with distinct power and coast differential settings',()=>{
  for(const spec of cars)assert.deepEqual(normalize(spec,stock(spec)),stock(spec),spec.name)
  for(const spec of cars.slice(6)){
    const c=new Car(spec,asphalt)
    assert.ok(c.spec.setup.lock>c.spec.setup.coast)
  }
})
