import test from 'node:test'
import assert from 'node:assert/strict'
import {roadSound} from '../src/road-sound.js'
import {Car} from '../src/physics.js'
import {cars,tracks} from '../src/data.js'
import {sampleRoad} from '../src/suspension.js'
import {roadPuddles} from '../src/puddles.js'

test('gravel trades tyre squeal for grit, water follows the loaded wheel and rain persists at rest',()=>{
  const car=new Car({...cars[0],wet:false},tracks[0])
  car.speed=22
  car.wheels[0].slip=.8
  const dry=roadSound(car)
  assert.equal(dry.grit+dry.left+dry.right+dry.rain,0)
  car.track=tracks[7]
  const gravel=roadSound(car)
  assert.ok(gravel.grit>0&&gravel.skid<dry.skid)
  car.spec.wet=true
  car.track=tracks[0]
  const wet=roadSound(car)
  assert.ok(wet.left>0&&wet.left===wet.right&&wet.skid<dry.skid)
  const patch=roadPuddles(car.track)[0],w=car.wheels[0]
  car.yaw=0
  car.x=patch.x-w.y
  car.z=patch.z+w.x
  sampleRoad(car,1/120)
  const splash=roadSound(car)
  assert.ok(splash.left>wet.left&&splash.left>splash.right)
  for(const wheel of car.wheels)wheel.load=0
  const airborne=roadSound(car)
  assert.equal(airborne.skid+airborne.rolling+airborne.left+airborne.right,0)
  car.speed=0
  assert.ok(roadSound(car).rain>0)
})
