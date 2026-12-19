import test from 'node:test'
import assert from 'node:assert/strict'
import {cars,tracks} from '../src/data.js'
import {stock} from '../src/tuning.js'
import {Car} from '../src/physics.js'

test('fleet has twelve individually specified chassis and drive trains',()=>{
  assert.equal(cars.length,12)
  assert.equal(new Set(cars.map(car=>car.name)).size,cars.length)
  assert.equal(new Set(cars.map(car=>car.type)).size,cars.length)
  assert.equal(new Set(cars.map(car=>car.base)).size,cars.length)
  for(const spec of cars){
    assert.ok(spec.mass>1000&&spec.length>4&&spec.base>2.3)
    assert.ok(spec.setup.spring[0]>0&&spec.setup.spring[1]>0)
    const tune=stock(spec)
    assert.equal(tune.ratios.length,6)
    assert.ok(tune.ratios.every((ratio,i)=>ratio>0&&(i===0||ratio<tune.ratios[i-1])))
    assert.ok(tune.finalDrive[0]>2.5)
    assert.ok(spec.hp>0&&spec.torque>0)
  }
  assert.notDeepEqual(stock(cars[3]).ratios,stock(cars[0]).ratios)
  assert.notEqual(stock(cars[3]).finalDrive[0],stock(cars[4]).finalDrive[0])
  assert.deepEqual(cars.slice(8).map(car=>[car.styleId,car.discipline,car.drive,car.free]),[
    [8,'rally','FWD',true],[9,'rally','AWD',true],[10,'race','RWD',true],[11,'race','RWD',true]
  ])
})

test('all fleet cars support manual gear selection and bounded upgrade levels',()=>{
  for(const spec of cars){
    for(const levels of [[0,0,0],[3,3,3]]){
      const car=new Car(spec,tracks[0],levels)
      assert.deepEqual(car.levels,levels)
      car.shift(1)
      for(let i=0;i<30;i++)car.step({gas:true})
      assert.equal(car.gear,2)
      assert.ok(Number.isFinite(car.speed)&&car.speed>=0)
      assert.equal(car.shiftTime,0)
    }
  }
})

test('a detached wheel and broken panels stay isolated to the damaged car and reset on restart',()=>{
  const spec=cars[0],wreck=new Car(spec,tracks[0]),fresh=new Car(spec,tracks[0])
  wreck.yaw=0
  wreck.x=10.07
  wreck.v=36
  wreck.u=0
  for(let i=0;i<4;i++)wreck.step({})
  assert.ok(wreck.debris.length>0)
  assert.ok(wreck.parts.some(part=>part.wear===1))
  const loose=wreck.debris.map(fragment=>fragment.part.key)
  assert.equal(new Set(loose).size,loose.length)
  assert.ok(wreck.wheels.some(wheel=>wheel.detached))
  assert.ok(fresh.debris.length===0&&fresh.parts.every(part=>part.wear===0))
  assert.ok(fresh.wheels.every(wheel=>!wheel.detached))
  assert.equal(fresh.damage,0)
})
