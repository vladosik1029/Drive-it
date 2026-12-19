import test from 'node:test'
import assert from 'node:assert/strict'
import {impactTyre,updateLeak} from '../src/tyre-damage.js'

const fresh=()=>({temp:22,wear:0,airTemp:22,basePressure:2.2,pressure:2.2,omega:0})

test('ordinary bumps and road driving retain stock inflation',()=>{
  const wheel=fresh()
  assert.equal(impactTyre(wheel,5.5),false)
  for(let i=0;i<120*10;i++)updateLeak(wheel,1/120)
  assert.equal(wheel.punctured,undefined)
  assert.equal(wheel.inflation,1)
  assert.equal(wheel.pressure,2.2)
})

test('hard impacts create a deterministic fast puncture leak',()=>{
  const a=fresh(),b=fresh()
  assert.equal(impactTyre(a,11),true)
  assert.equal(impactTyre(b,11),true)
  assert.equal(a.punctured,true)
  assert.equal(a.inflation,0.55)
  for(let i=0;i<120*30;i++)updateLeak(a,1/120)
  for(let i=0;i<120*30;i++)updateLeak(b,1/120)
  assert.equal(a.inflation,b.inflation)
  assert.ok(a.inflation<0.25)
  assert.ok(a.pressure<1)
})

test('moderate severe strike leaks slowly and does not restore air',()=>{
  const wheel=fresh()
  assert.equal(impactTyre(wheel,8),true)
  const initial=wheel.inflation
  for(let i=0;i<120*10;i++)updateLeak(wheel,1/120)
  assert.ok(wheel.inflation<initial&&wheel.inflation>0.8)
})

test('critical wear lowers the threshold for a damaging strike',()=>{
  const wheel=fresh();wheel.wear=0.99
  assert.equal(impactTyre(wheel,9),true)
  assert.equal(wheel.inflation,0.55)
})

test('thermal pressure is recalculated from temperature and then reduced by leak',()=>{
  const wheel=fresh();wheel.temp=92
  assert.equal(updateLeak(wheel,0),2.2)
  wheel.airTemp=40
  const intact=updateLeak(wheel,0)
  impactTyre(wheel,11)
  const damaged=updateLeak(wheel,0)
  assert.ok(intact>2.2)
  assert.ok(damaged<intact)
})
