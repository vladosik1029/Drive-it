import test from 'node:test'
import assert from 'node:assert/strict'
import {Car,DT} from '../src/physics.js'
import {tracks,cars} from '../src/data.js'
import {Shell} from '../src/shell.js'

function run(car,steps,keys={}){
  for(let i=0;i<steps;i++)car.step(keys)
}
const spawn=levels=>new Car(cars[0],tracks[0],levels)
test('clutch disconnects the motor, launch transfers load rearwards',()=>{
  const a=spawn()
  run(a,120,{gas:true,clutch:true})
  assert.ok(a.rpm>5000&&a.speed<0.08)
  run(a,170,{gas:true})
  assert.ok(a.speed>5)
  assert.ok(a.wheels[2].load>a.wheels[0].load)
  assert.equal(a.steer,0)
  assert.ok(Math.abs(a.v)<1e-6)
})
test('brake, neutral and reverse',()=>{
  const a=spawn()
  run(a,250,{gas:true})
  assert.ok(a.u>8)
  run(a,200,{brake:true})
  assert.ok(a.speed<0.05)
  a.shift(-1)
  run(a,50,{gas:true})
  assert.ok(a.gear===0&&a.speed<0.05)
  a.shift(-1)
  run(a,160,{gas:true})
  assert.ok(a.u< -3&&a.gear===-1)
})
test('handbrake locks only rear wheels, countersteer reduces angle',()=>{
  const a=spawn()
  run(a,320,{gas:true})
  a.shift(1)
  run(a,81,{gas:true})
  run(a,15,{gas:true,right:true})
  run(a,19,{gas:true,hand:true,right:true})
  run(a,13,{gas:true,hand:true})
  assert.equal(a.wheels[2].omega,0)
  assert.ok(a.wheels[0].omega>20)
  run(a,3,{gas:true})
  run(a,30,{gas:true,left:true})
  const angle=Math.abs(a.angle)
  assert.ok(angle>10&&a.chain>0)
  run(a,9,{gas:true,left:true})
  run(a,51,{gas:true})
  assert.ok(Math.abs(a.angle)<angle)
  assert.equal(a.steer,0)
})
test('with no countersteer the same launch continues to rotate',()=>{
  const a=spawn()
  for(let i=0;i<=540;i++){
    if(i===320)a.shift(1)
    a.step({gas:true,right:i>400&&i<435,hand:i>415&&i<448})
  }
  assert.ok(Math.abs(a.angle)>35&&a.damage===0)
  assert.equal(a.steer,0)
})
test('a clean exit banks the chain, a crash loses the next one',()=>{
  const a=spawn()
  a.angle=26;a.u=15;a.speed=17
  for(let i=0;i<300;i++)a.scoring()
  assert.ok(a.combo>1)
  const score=Math.floor(a.chain)
  a.angle=3
  for(let i=0;i<180;i++)a.scoring()
  assert.ok(a.score===score&&score>0)
  a.angle=26
  for(let i=0;i<20;i++)a.scoring()
  a.impact=6;a.scoring()
  assert.equal(a.chain,0)
  assert.equal(a.score,score)
})
test('motor, tyre and gearbox upgrades change independent physical quantities',()=>{
  const stock=spawn(),motor=spawn([1,0,0]),grip=spawn([0,2,0]),box=spawn([0,0,3])
  for(const a of [stock,motor,grip,box])run(a,60,{gas:true})
  assert.ok(motor.wheels[2].omega>stock.wheels[2].omega)
  assert.ok(grip.speed>stock.speed)
  box.shift(1);stock.shift(1)
  run(box,14);run(stock,14)
  assert.ok(box.shiftTime===0&&stock.shiftTime>0)
})
test('soft shell springs back below yield and takes a permanent set above it',()=>{
  for(const speed of [2,12]){
    const a=new Shell(4.5)
    a.impact(0.91,-2.13,0,1,speed)
    a.step(DT)
    const n=a.nodes[1]
    assert.ok(n.p.distanceTo(n.origin)>0.005)
    for(let i=0;i<140;i++)a.step(DT)
    const dent=n.p.distanceTo(n.origin)
    assert.ok(speed===2?dent<0.001:dent>0.1)
    assert.ok(a.nodes.every(b=>b.p.distanceTo(b.origin)<0.461))
  }
})
test('barrier impulse deforms impacted corner and reduces normal velocity',()=>{
  const a=spawn()
  a.x=10;a.v=14
  run(a,3)
  assert.ok(a.damage>0&&a.v<10)
  run(a,160)
  assert.ok(a.shell.nodes.some(n=>n.p.distanceTo(n.origin)>0.02))
})
for(const t of tracks)test(t.name+' is closed and cars stay within the barriers',()=>{
  for(const [j,p] of t.samples.entries()){
    const n=t.samples[(j+1)%t.samples.length]
    assert.ok(Math.hypot(n.x-p.x,n.z-p.z)<2.1)
    assert.ok(Math.abs(t.nearest(p.x,p.z,j).offset)<1e-6)
  }
  for(const spec of cars){
    const a=new Car(spec,t,[3,3,3],t.samples.length-8)
    for(let j=0;j<2400;j++){
      a.step({gas:true,right:j%420>320,left:j%670<70,hand:j%560<15})
      const {offset}=t.nearest(a.x,a.z,a.index)
      assert.ok(Math.abs(offset)<t.width/2+0.12)
      assert.ok(Number.isFinite(a.speed)&&a.speed<85)
    }
  }
})
