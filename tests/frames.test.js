import test from 'node:test'
import assert from 'node:assert/strict'
import {pose,validPose,Samples} from '../src/frames.js'
import {Car} from '../src/physics.js'
import {tracks,cars} from '../src/data.js'

test('pose packets stay within bounds while driving, pausing and spinning wheels',()=>{
  for(const spec of cars){
    const c=new Car(spec,tracks[0],[3,3,3])
    for(let i=0;i<600;i++){
      c.step({gas:true,right:i>400,hand:i>=436&&i<465})
      if(i%6===0)assert.ok(validPose(pose(c,false)))
    }
    const p=pose(c,true)
    assert.equal(p[9],1)
    assert.ok(validPose(p))
    p[14]=NaN
    assert.ok(!validPose(p))
  }
})

test('interpolate through wrapped yaw and wheel spin, never across a reset',()=>{
  const f=new Samples(),a=Array(26).fill(0)
  a[2]=a[13]=3.1
  const b=a.slice()
  b[2]=b[13]=-3.1
  b[0]=4
  b[8]=1
  f.add(a,200)
  f.add(b,260)
  const p=f.at(320)
  assert.ok(Math.abs(p[2]-Math.PI)<1e-8)
  assert.ok(Math.abs(p[13]-Math.PI)<1e-8)
  assert.equal(p[0],2)
  assert.equal(p[8],0)
  assert.equal(f.at(350)[8],1)
  f.add([50,...b.slice(1)],380)
  assert.equal(f.at(390)[0],50)
})
