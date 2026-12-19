import test from 'node:test'
import assert from 'node:assert/strict'
import {Car,DT} from '../src/physics.js'
import {cars,tracks} from '../src/data.js'
import {stock} from '../src/tuning.js'

const straight={
  width:400,surface:'asphalt',samples:[{x:0,z:0,yaw:0}],
  nearest:(x,z)=>({i:0,t:-z/500,offset:x,rx:1,rz:0})
}
const taiga=cars.find(spec=>spec.name==='Taiga RS')
const rally=cars.filter(spec=>spec.discipline==='rally')
function moving(spec,track,speed,gear,tuning){
  const c=new Car(spec,track,[0,0,0],0,tuning)
  c.u=c.speed=speed/3.6
  c.gear=gear
  c.throttle=1
  for(const w of c.wheels)w.omega=c.u/0.333
  if(gear)c.rpm=c.wheels[0].omega*c.spec.setup.ratios[gear+1]*c.spec.setup.finalDrive*9.5493
  return c
}

test('rally cars recover after keyboard steering under power or lift-off',()=>{
  const legacy=stock(taiga)
  Object.assign(legacy,{pressure:[1.95,1.9],bar:[7.3,7],lock:[53],steerSpeed:[95]})
  delete legacy.coast
  for(const spec of rally)for(const surface of ['gravel','asphalt']){
    for(const speed of [50,75,95])for(const lift of [false,true]){
      for(const tune of spec===taiga?[undefined,legacy]:[undefined]){
        const c=moving(spec,{...straight,surface},speed,speed===50?2:speed===75?3:4,tune)
        const label=[spec.name,surface,speed,lift,tune?'legacy':'stock'].join(' ')
        let peak=0
        for(let i=0;i<360;i++){
          c.step({right:i<50,gas:!lift||i<24||i>=130})
          peak=Math.max(peak,Math.abs(c.angle))
        }
        assert.ok(peak<22,label+' peak '+peak)
        assert.ok(Math.abs(c.angle)<3&&c.u>0,label+' exit '+c.angle)
        assert.equal(c.steer,0,label)
        if(tune)assert.equal(c.spec.setup.coast,0.53)
      }
    }
  }
})

test('rally AWD rear handbrake lock still provokes rotation, with front drive',()=>{
  for(const spec of rally.filter(spec=>spec.drive==='AWD')){
    const c=moving(spec,straight,75,3)
    let peak=0
    for(let i=0;i<300;i++){
      c.step({right:i<50,gas:true,hand:i>=24&&i<56})
      peak=Math.max(peak,Math.abs(c.angle))
      if(i===46){
        assert.ok(c.wheels.slice(0,2).every(w=>w.omega>30&&w.tx>0))
        assert.ok(c.wheels.slice(2).every(w=>w.omega===0))
      }
    }
    assert.ok(peak>9&&peak<35)
    assert.ok(Math.abs(c.angle)<3)
  }
})

test('RWD race tyres accept a sustained powered corner on asphalt',()=>{
  for(const spec of cars.filter(spec=>spec.discipline==='race'&&spec.drive==='RWD')){
    for(const [speed,gear] of [[50,2],[75,3],[95,4]]){
      const c=moving(spec,straight,speed,gear)
      let peak=0
      for(let i=0;i<360;i++){
        c.step({right:i<50,gas:true})
        peak=Math.max(peak,Math.abs(c.angle))
      }
      assert.ok(peak<16&&Math.abs(c.angle)<3,spec.name+' '+speed+': '+peak+' / '+c.angle)
    }
  }
})

test('a slow car follows a rise and a faster one makes a ballistic jump',()=>{
  const road={...straight,heightAt:(_i,t)=>{
    const x=t*500-36
    const phase=Math.min(1,Math.abs(x)/(x<0?24:12))
    return 3+1.85*(1+Math.cos(Math.PI*phase))*0.5
  }}
  const slow=moving(taiga,road,36,0),fast=moving(taiga,road,97.2,0)
  assert.equal(slow.elevation,3)
  const heaveVelocity=c=>{
    const {mass,setup:{unsprung}}=c.spec
    return ((mass-4*unsprung)*c.heaveRate+unsprung*c.wheels.reduce((v,w)=>v+w.vz,0))/mass
  }
  let firstFlight=-1,flightSteps=0,bump=0,floor=0,slowHeight=0
  for(let i=0;i<800;i++){
    slow.step({})
    assert.equal(slow.airborne,false)
    slowHeight=Math.max(slowHeight,slow.elevation+slow.heave)
    const wasAirborne=fast.airborne,v=heaveVelocity(fast)
    fast.step(fast.airborne?{left:true,brake:true}: {})
    if(fast.airborne){
      if(firstFlight===-1)firstFlight=i
      flightSteps++
      assert.ok(fast.wheels.every(w=>w.load===0&&w.tx===0&&w.ty===0))
      if(wasAirborne)assert.ok(Math.abs((heaveVelocity(fast)-v)/DT+9.81)<1e-7)
    }
    if(firstFlight>=0&&!fast.airborne){
      bump=Math.max(bump,...fast.wheels.map(w=>w.travel))
      floor=Math.max(floor,fast.floorLoad)
    }
    if(fast.z< -75&&slow.z< -50)break
  }
  assert.ok(slowHeight>4.6)
  assert.ok(flightSteps>35&&flightSteps<120)
  assert.ok(bump>0.08&&floor>0)
  assert.equal(fast.airborne,false)
})

test('both rally stages admit a powered crest jump and a controlled landing',()=>{
  for(const track of tracks.filter(course=>course.stage)){
    const c=new Car(taiga,track)
    const flights=[]
    let flight=0,peakPitch=0
    for(let i=0;i<1600&&c.z> -155;i++){
      if(c.clutch>=0.99&&c.rpm>=c.spec.redline-550)c.shift(1)
      c.step({gas:true})
      peakPitch=Math.max(peakPitch,Math.abs(c.pitch+c.gradePitch))
      if(c.airborne)flight++
      else if(flight){
        flights.push(flight*DT)
        flight=0
      }
    }
    assert.ok(flights.some(time=>time>0.25),track.name)
    assert.equal(flights.filter(time=>time>0.15).length,1,track.name)
    assert.ok(peakPitch<0.6&&c.damage===0,track.name)
  }
})
