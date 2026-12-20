import test from 'node:test'
import assert from 'node:assert/strict'
import {profile,backup,restore,personal,savePersonal,rememberMode,equip,unlocked} from '../src/profile.js'
import {controls,driveInput,commandFor,padSteer,rebind} from '../src/controls.js'
import {saveEventRecord} from '../src/events.js'
import {createConfig} from '../src/configs.js'
import {cars} from '../src/data.js'
import {Samples,pose,validPose} from '../src/frames.js'
import {Car} from '../src/physics.js'
import {tracks} from '../src/data.js'

test('older records stay global, selections return separately for each discipline',()=>{
  let u=profile({car:4,track:9,scores:[400],eventRecords:{race:{6:{dry:145}}}})
  assert.equal(u.scores[0],400)
  assert.equal(personal(u,0),null)
  rememberMode(u,'race')
  assert.deepEqual([u.car,u.track],[6,6])
  assert.equal(u.eventRecords.race[6].dry,145)
  assert.equal(personal(u),null)
  u.car=10
  u.track=11
  rememberMode(u,'rally')
  assert.deepEqual([u.car,u.track],[7,8])
  u=restore(backup(u))
  rememberMode(u,'drift')
  assert.deepEqual([u.car,u.track],[4,9])
  rememberMode(u,'race')
  assert.deepEqual([u.car,u.track],[10,11])
})

test('personal records keep fastest times, highest drift and separate cars, weather and mode',()=>{
  const u=profile()
  savePersonal(u,125,false)
  savePersonal(u,22,false)
  savePersonal(u,19,true)
  assert.equal(personal(u),125)
  assert.equal(personal(u,0,true),19)
  u.mode='race'
  assert.equal(personal(u),null)
  for(const time of [130,120,125])savePersonal(u,time,false)
  assert.equal(personal(u),120)
  u.car=1
  assert.equal(personal(u),null)
  u.car=0
  assert.equal(personal(restore(backup(u))),120)
})

test('badge purchase cannot overspend or charge twice, achievements require earning',()=>{
  const u=profile()
  assert.ok(!equip(u,3)&&!equip(u,4))
  assert.ok(equip(u,1)&&equip(u,1))
  assert.equal(u.credits,2000)
  assert.ok(!equip(u,2))
  u.wetScores[5]=1150
  assert.ok(equip(u,4))
  saveEventRecord(u.eventRecords,'race',6,false,133)
  const copy=restore(backup(u))
  assert.equal(copy.badge,4)
  assert.ok(unlocked(copy,5)&&!unlocked(copy,6))
  assert.ok(equip(copy,1))
  assert.equal(copy.credits,2000)
})

test('validated backup keeps slots and drops arbitrary or unsafe fields',()=>{
  const u=profile()
  u.configs[0].push(createConfig(cars[0],'Дрифт',u.tunes[0],[1,1,1]))
  assert.deepEqual(restore(backup(u)),u)
  for(const bad of ['{','{}','null',backup({})])assert.throws(()=>restore(bad))
  assert.throws(()=>restore(backup({...u,tunes:[]})))
  u.mix.ui='<html>'
  u.controls.bindings.gas='bad'
  u.styles[0].paint='red'
  u.extra='unknown'
  const copy=restore(backup(u))
  assert.equal(copy.extra,undefined)
  assert.equal(copy.mix.ui,55)
  assert.equal(copy.styles[0].paint,cars[0].paint.toLowerCase())
  assert.equal(copy.controls.bindings.gas,'KeyW')
})

test('binding swaps, keyboard fallbacks and analogue pedals work together',()=>{
  const c=controls()
  assert.ok(!rebind(c.bindings,'gas','KeyI'))
  assert.ok(rebind(c.bindings,'gas','KeyS'))
  assert.equal(commandFor(c.bindings,'KeyW'),'brake')
  assert.equal(commandFor(c.bindings,'ArrowUp'),'gas')
  assert.equal(commandFor(c.bindings,'ShiftRight'),'clutch')
  const pad={axes:[-.55],buttons:{7:{value:.41},6:{value:.17}}}
  const keys=new Set()
  assert.equal(padSteer(.09,c),0)
  const input=driveInput(keys,c,pad)
  assert.equal(input.gas,.41)
  assert.equal(input.brake,.17)
  assert.ok(input.steer<-.35&&input.steer>-.36)
  keys.add('KeyS');keys.add('ArrowRight')
  assert.equal(driveInput(keys,c,pad).gas,1)
  assert.equal(driveInput(keys,c,pad).steer,1)
  assert.deepEqual(controls(c),c)
})

test('network handles full bank angles and clears interpolation on recovery',()=>{
  const car=new Car(cars[0],tracks[0]),normal=pose(car,false),samples=new Samples()
  car.tumble={}
  car.roll=3.1
  const p=pose(car,false)
  assert.ok(validPose(p))
  samples.add(p,100)
  car.roll=-3.1
  samples.add(pose(car,false),160)
  assert.ok(Math.abs(samples.at(220)[26]-Math.PI)<.001)
  samples.add(normal,180)
  assert.deepEqual(samples.at(230),normal)
  p[27]=null
  assert.ok(!validPose(p))
})
