import test from 'node:test'
import assert from 'node:assert/strict'
import {cars,tracks} from '../src/data.js'
import {stock,normalize,configure,controls,preset} from '../src/tuning.js'
import {Car} from '../src/physics.js'

function maneuver(data,spec=cars[0]){
  const c=new Car(spec,tracks[0],[0,0,0],0,data)
  let split=0
  for(let i=0;i<540;i++){
    if(i===320)c.shift(1)
    c.step({gas:true,right:i>400&&i<435,hand:i>415&&i<448,left:i>450&&i<490})
    split=Math.max(split,Math.abs(c.wheels[2].omega-c.wheels[3].omega))
  }
  return {angle:c.angle,speed:c.speed,roll:c.roll,damage:c.damage,split}
}
test('factory setup is unchanged, normalization clamps and copies per axle',()=>{
  for(const s of cars){
    const original=structuredClone(s)
    const tune=stock(s)
    const configured=configure(s,tune)
    assert.equal(configured.setup.cg,s.setup.cg)
    assert.deepEqual(configured.setup.spring,s.setup.spring)
    assert.deepEqual(configured.setup.bar,s.setup.bar)
    const rearHeight=s.setup.height?.[1]??{race:91,rally:143}[s.discipline]??100
    tune.height[0]=10
    tune.camber[0]=Infinity
    tune.damper[0]=9999
    const safe=normalize(s,tune)
    assert.deepEqual(safe.height,[76,rearHeight])
    assert.equal(safe.camber[0],-s.setup.camber[0])
    assert.equal(safe.damper[0],5400)
    assert.deepEqual(s,original)
  }
})
for(const [key,,,min,max] of controls){
  const base=stock(cars[0])
  for(const a of base[key].keys()){
    test(key+' / axle '+a+' changes the same drift without hitting barriers',()=>{
      const values=[min,max].map(n=>{
        const data=structuredClone(base)
        data[key][a]=n
        return maneuver(data)
      })
      const [x,y]=values
      assert.equal(x.damage+y.damage,0)
      assert.ok(Math.abs(x.angle-y.angle)>0.01||Math.abs(x.speed-y.speed)>0.01)
    })
  }
}
test('a friction differential progressively limits relative speed',()=>{
  const results=[0,38,82,100].map(k=>maneuver({lock:[k]}).split)
  assert.ok(results[0]>results[1]&&results[1]>results[2]&&results[2]>0)
  assert.equal(results[3],0)
})
test('pressure, camber and ride height couple into wheel and body dynamics',()=>{
  const s=cars[0]
  const c=new Car(s,tracks[0],undefined,0,{pressure:[1.6,3.2],height:[90,130],camber:[-5,0]})
  c.step({})
  assert.ok(c.spec.setup.tyres[0].rate<c.spec.setup.tyres[1].rate)
  assert.ok(c.spec.setup.rake<0&&c.spec.setup.cg>s.setup.cg)
  assert.ok(c.wheels[0].camber<0&&c.wheels[1].camber>0)
  assert.equal(c.wheels[3].camber,0)
})
test('all vehicle presets stay finite in repeated transitions',()=>{
  for(const s of cars)for(const mode of ['stock','grip','flow']){
    const c=new Car(s,tracks[1],[1,1,1],0,preset(s,mode))
    for(let i=0;i<1700;i++){
      c.step({gas:true,left:i%310<70,right:i%310>190,hand:i%480<15})
      assert.ok(Number.isFinite(c.speed)&&c.speed<95)
      assert.ok(c.wheels.every(w=>w.load>=0&&Number.isFinite(w.omega)))
    }
  }
})
