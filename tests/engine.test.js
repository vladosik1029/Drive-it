import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../src/engine.js'
import {cars} from '../src/data.js'

const engines=cars.map(spec=>new Engine(spec))
test('catalog power matches each full-load curve with stable boost',()=>{
  for(const spec of cars){
    const e=new Engine(spec)
    let peak=0
    for(let rpm=900;rpm<spec.redline;rpm+=25){
      e.boost=e.curve.turbo?Math.min(1.08,Math.max(0,(rpm-1750)/4200)):0
      peak=Math.max(peak,e.step(1/480,rpm,1,25)*rpm/7023.5)
    }
    assert.ok(Math.abs(peak-spec.hp)<1)
  }
})
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} differs from ${b}`)

test('all vehicle torque curves are distinct and in a useful drive range',()=>{
  const values=engines.map((engine,i)=>engine.step(1/480,4000,1,16,0))
  assert.ok(values.every((v,i)=>v>cars[i].torque*0.6&&v<cars[i].torque*1.1),String(values))
  assert.equal(new Set(values.map(v=>Math.round(v))).size,cars.length)
  const upgraded=new Engine(cars[0]).step(1/480,4000,1,16,3)
  assert.ok(upgraded>values[0])
})

test('Kaito boost builds with throttle and decays after lift',()=>{
  const e=new Engine(cars[0])
  for(let i=0;i<480;i++)e.step(1/480,5000,1,25,0)
  const loaded=e.boost
  assert.ok(loaded>0.35&&loaded<=1.08,loaded)
  for(let i=0;i<480;i++)e.step(1/480,5000,0,25,0)
  assert.ok(e.boost<loaded*0.25)
  const na=new Engine(cars[1])
  for(let i=0;i<480;i++)na.step(1/480,5000,1,25,0)
  close(na.boost,0)
})

test('sustained load warms the engine and low load with airflow cools it',()=>{
  const e=new Engine(cars[0])
  for(let i=0;i<480*90;i++)e.step(1/480,5800,1,6,0)
  assert.ok(e.temp>100,e.temp)
  const hot=e.temp
  for(let i=0;i<480*120;i++)e.step(1/480,1700,0,32,0)
  assert.ok(e.temp<hot,e.temp)
})

test('front impact damages radiator and reduces coolant; minor bump does not',()=>{
  const e=new Engine(cars[0])
  close(e.impact(2),0)
  close(e.coolant,1)
  const damage=e.impact(18)
  assert.ok(damage>0&&e.radiatorDamage>0&&e.coolant<1)
  const before=e.coolant
  for(let i=0;i<480*90;i++)e.step(1/480,6200,1,15,0)
  assert.ok(e.temp>112&&e.coolant<before)
  assert.equal(e.step(1/480,4000,0,10,0),0)
  e.impact(40)
  assert.ok(e.coolant<before&&e.radiatorDamage<=1)
})

test('clutch wear accumulates under slip and is bounded',()=>{
  const e=new Engine(cars[0])
  for(let i=0;i<480*60;i++)e.slip(1/480,1100,90)
  assert.ok(e.wear>0&&e.wear<1,e.wear)
  const wear=e.wear
  e.slip(1/480,1100,0)
  assert.equal(e.wear,wear)
})
