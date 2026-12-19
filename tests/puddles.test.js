import test from 'node:test'
import assert from 'node:assert/strict'
import {cars,tracks} from '../src/data.js'
import {Car,DT} from '../src/physics.js'
import {sampleRoad} from '../src/suspension.js'
import {puddleDepth,puddlePoint,roadPuddles,waterGrip} from '../src/puddles.js'

test('puddles are reproducible and leave the start and finish clear',()=>{
  for(const track of tracks){
    const patches=roadPuddles(track)
    if(track.surface==='gravel'){
      assert.equal(patches.length,0)
      continue
    }
    assert.ok(patches.length>5)
    assert.deepEqual(patches,roadPuddles({...track}))
    const spacing=track.length/track.samples.length
    for(let i=0;i<track.samples.length;i++){
      const sample=track.samples[i]
      if(i*spacing>51&&(track.samples.length-i)*spacing>38)continue
      for(const side of [-.25,0,.25]){
        assert.equal(puddleDepth(track,sample.x+sample.rx*track.width*side,sample.z+sample.rz*track.width*side),0)
      }
    }
    for(const patch of patches){
      assert.equal(puddleDepth(track,patch.x,patch.z),patch.depth)
      const edge=puddlePoint(patch,Math.PI/2,1.01)
      assert.equal(puddleDepth(track,edge.x,edge.z),0)
      // The visible outline must remain on the drivable asphalt.
      const hint=track.samples.findIndex(sample=>Math.hypot(sample.x-patch.x,sample.z-patch.z)<3)
      assert.ok(hint>=0)
      for(let i=0;i<40;i++){
        const p=puddlePoint(patch,i/40*2*Math.PI,1)
        assert.ok(Math.abs(track.nearest(p.x,p.z,hint).offset)<track.width/2-.6)
      }
    }
  }
})

test('standing water has a progressive effect with speed, depth and tyre pressure',()=>{
  assert.equal(waterGrip(0,40,2.2),1)
  assert.equal(waterGrip(.006,5,2.2),1)
  assert.ok(waterGrip(.006,29,2.2)<waterGrip(.006,24,2.2))
  assert.ok(waterGrip(.006,29,1.8)<waterGrip(.006,29,2.8))
  assert.ok(waterGrip(.006,29,2.2)<waterGrip(.002,29,2.2))
  assert.ok(waterGrip(.006,65,2.2)>.3)
})

test('only wet wheel contacts inside a puddle lose grip',()=>{
  const track=tracks[0]
  const patch=roadPuddles(track)[0]
  for(const wet of [false,true]){
    const car=new Car({...cars[0],wet},track)
    car.yaw=Math.atan2(patch.rz,patch.rx)
    car.u=31
    const wheel=car.wheels[0]
    car.x=patch.x-patch.rz*wheel.x-patch.rx*wheel.y
    car.z=patch.z+patch.rx*wheel.x-patch.rz*wheel.y
    car.index=track.samples.findIndex(p=>Math.hypot(p.x-patch.x,p.z-patch.z)<3)
    sampleRoad(car,DT)
    assert.ok(wet?wheel.grip<.9:wheel.grip===1)
    assert.equal(car.wheels[1].grip,1)
    assert.equal(wheel.road,0)
  }
})
