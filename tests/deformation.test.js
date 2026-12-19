import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Car,DT} from '../src/physics.js'
import {Shell} from '../src/shell.js'
import {cars,tracks} from '../src/data.js'
import {damageAt} from '../src/damage.js'

const settle=shell=>{
  for(let i=0;i<145;i++)shell.step(DT)
}

test('crumple zones transmit and retain directional deformation with a protected roof cage',()=>{
  const crush=speed=>{
    const shell=new Shell(4.5)
    shell.impact(0,-2.16,0,1,speed)
    settle(shell)
    return shell
  }
  const lighter=crush(22)
  const heavy=crush(32)
  const sample=(shell,x,y,z)=>shell.displacement(x,y,z,new Vector3())
  const front=shell=>sample(shell,0,0.44,-2.15).z
  assert.ok(front(lighter)>0.12&&front(heavy)>front(lighter)+0.06)
  assert.ok(heavy.beams.some(beam=>beam.rest<beam.initial))
  assert.ok(sample(heavy,0,0.44,-0.85).length()>0.002)
  assert.ok(Math.abs(sample(heavy,0,1.05,0).z)<front(heavy)*0.1)
  assert.ok(sample(heavy,0,1.06,-2.05).y>0)
  assert.ok(sample(heavy,0,0.22,-2.05).y<0)
  const first=front(lighter)
  lighter.impact(0,-2.16,0,1,22)
  settle(lighter)
  assert.ok(front(lighter)>first+0.035)
  for(let n=0;n<12;n++){
    lighter.impact(n%2?0.86:-0.86,-2.16,n%2?-1:1,0,45)
    settle(lighter)
  }
  assert.ok(lighter.nodes.every(n=>n.p.distanceTo(n.origin)<=0.460000001))
})

test('the rear engine and its cooling pack are loaded by a rear impact on Lynx P6',()=>{
  const spec=cars.find(spec=>spec.body?.rearEngine)
  const front=new Car(spec,tracks[0]),rear=new Car(spec,tracks[0])
  damageAt(front,spec.length/2,0,-1,0,24,0.5*spec.mass*24**2)
  damageAt(rear,-spec.length/2,0,1,0,24,0.5*spec.mass*24**2)
  assert.equal(front.health.engine,1)
  assert.equal(front.health.radiator,1)
  assert.ok(rear.health.engine<1&&rear.health.radiator<0.7)
})

test('panels and wheels inherit their airborne height and settle on raised ground',()=>{
  const track={...tracks[0],hasTerrain:true,heightAt:()=>8}
  const spec=cars.find(spec=>spec.name==='Taiga RS')
  const car=new Car(spec,track)
  car.airborne=true
  car.heave=0.8
  car.heaveRate=1.7
  for(const w of car.wheels){
    w.lift=0.8
    w.vz=0.9
  }
  damageAt(car,0,0.91,0,-1,36,car.spec.mass*36**2/2)
  const wheel=car.debris.find(fragment=>fragment.part.wheel!==undefined)
  const panel=car.debris.find(fragment=>fragment.part.key==='mirror-1')
  assert.ok(wheel&&panel)
  assert.ok(Math.abs(wheel.pos.y-(8+0.8+0.342))<1e-8)
  assert.ok(panel.pos.y>9.6&&panel.vel.y>car.heaveRate)
  assert.ok(wheel.vel.y>car.wheels[wheel.part.wheel].vz)
  car.x=-80
  for(let i=0;i<660;i++)for(const p of [wheel,panel]){
    p.step(car,DT)
    assert.ok(p.pos.y>8)
  }
  assert.ok([wheel,panel].every(p=>p.pos.y<8.4&&p.vel.length()<0.3))
})
