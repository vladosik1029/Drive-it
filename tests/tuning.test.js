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

function coastCar(spec,track,tune,speed){
  const c=new Car(spec,track,undefined,0,tune)
  c.gear=0
  c.u=c.speed=speed
  for(const wheel of c.wheels)wheel.omega=speed/.333
  return c
}
test('tyre compounds have different stopping distances on dry asphalt, in rain and on gravel',()=>{
  function distance(compound,wet=false,surface='asphalt'){
    const car=coastCar({...cars[0],wet},{...tracks[0],surface},{compound:[compound]},20)
    const start=car.z
    for(let i=0;i<800&&car.speed>.3;i++)car.step({brake:true})
    assert.ok(car.speed<=.3&&car.damage===0)
    return start-car.z
  }
  assert.ok(distance(3)<distance(2)&&distance(2)<distance(1))
  assert.ok(distance(1,true)<distance(0,true)&&distance(0,true)<distance(3,true))
  assert.ok(distance(5,false,'gravel')<distance(0,false,'gravel'))
  const drift=configure(cars[0],{compound:[4]}).setup.tyres
  assert.ok(drift[1].asphaltGrip<drift[0].asphaltGrip&&drift[1].wearRate<1)
})
test('more wing angle trades straight-line speed for increased rear axle load',()=>{
  const [stock,high]=[0,15].map(angle=>{
    const car=coastCar(cars[10],tracks[0],{wingAngle:[angle]},40)
    for(let i=0;i<100;i++)car.step({})
    return car
  })
  assert.ok(high.speed<stock.speed)
  assert.ok(high.wheels[2].load>stock.wheels[2].load+150)
})
test('adjustable centre split reaches the driveline on AWD only',()=>{
  const drive=(spec,data)=>new Car(spec,tracks[0],undefined,0,data).drivetrain.axles
  assert.equal(drive(cars[7])[0].share,.48)
  assert.equal(drive(cars[9])[0].share,.58)
  for(const spec of cars){
    const axles=drive(spec,{frontTorque:[15]})
    if(spec.drive==='AWD')assert.deepEqual(axles.map(a=>a.share),[.2,.8])
    else assert.deepEqual(axles.map(a=>a.share),[1])
  }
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
