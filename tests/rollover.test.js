import test from 'node:test'
import assert from 'node:assert/strict'
import {Car} from '../src/physics.js'
import {cars,tracks} from '../src/data.js'

function trip(id=0,side=1,lateral=34,forward=15){
  const c=new Car(cars[id],tracks[0])
  Object.assign(c,{x:10.07*side,yaw:0,v:lateral*side,u:forward,chain:234,score:123})
  c.step({})
  return c
}

test('a fast side trip tips the chassis, disables drive and clears only unbanked points',()=>{
  assert.equal(trip(0,1,20).tumble,null)
  assert.equal(trip(0,1,34,0).tumble,null)
  for(const side of [-1,1]){
    const c=trip(0,side)
    assert.ok(c.tumble&&side*c.rollRate>0)
    c.shift(1)
    for(let i=0;i<60;i++)c.step({gas:true,right:true})
    assert.equal(c.gear,0)
    assert.equal(c.throttle,0)
    assert.equal(c.chain,0)
    assert.equal(c.score,123)
    assert.ok(!c.drifting&&c.airborne&&c.heave>.9&&Math.abs(c.roll)>2.7)
  }
})

test('roof and sill contacts settle or return the car to suspension on all twelve models',()=>{
  let roof=0,upright=0
  for(const [id,spec] of cars.entries()){
    const c=trip(id)
    assert.ok(c.tumble,spec.name)
    for(let i=0;i<1200&&c.tumble&&!c.tumble.settled;i++){
      c.step({})
      assert.ok(Math.abs(c.heave)<3&&Math.abs(c.rollRate)<15)
      const {cg}=c.spec.setup
      for(const [x,y] of c.tumble?.points??[]){
        assert.ok(cg+c.heave+x*Math.sin(c.roll)+y*Math.cos(c.roll)>-1e-5)
      }
    }
    if(c.tumble){
      assert.ok(c.tumble.settled&&Math.abs(c.roll)>1.4,spec.name)
      if(Math.abs(c.roll)>3)roof++
      const state=[c.x,c.z,c.roll,c.heave]
      for(let i=0;i<60;i++)c.step({gas:true})
      assert.deepEqual([c.x,c.z,c.roll,c.heave],state)
    }else{
      upright++
      for(let i=0;i<60;i++)c.step({})
      assert.ok(c.wheels.some(w=>w.load>0)&&Math.abs(c.roll)<.2)
    }
    const reset=new Car(spec,c.track,c.levels,c.index)
    assert.ok(!reset.tumble&&reset.roll===0&&reset.damage===0)
  }
  assert.ok(roof&&upright)
})

test('a hard banked touchdown can trip the car on a sloping rally stage',()=>{
  const c=new Car(cars[7],tracks[8])
  Object.assign(c,{roll:.6,heave:1.6,heaveRate:-6,airborne:true,u:11})
  for(const w of c.wheels){
    w.lift=c.heave+w.y*Math.sin(c.roll)
    w.vz=c.heaveRate
  }
  for(let i=0;i<60;i++)c.step({})
  assert.ok(c.tumble&&Number.isFinite(c.elevation)&&Math.abs(c.roll)>2)
})
