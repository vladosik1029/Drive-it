import test from 'node:test'
import assert from 'node:assert/strict'
import {Car} from '../src/physics.js'
import {cars,tracks} from '../src/data.js'
import {normalize,gearLimits,stock} from '../src/tuning.js'
import {damageAt} from '../src/damage.js'

const car=data=>new Car(cars[0],tracks[0],[0,0,0],0,data)

test('legacy saves inherit coast from power and use stock ratios',()=>{
  const legacy=normalize(cars[0],{lock:[31],height:[90,92]})
  assert.deepEqual(legacy.lock,[31])
  assert.deepEqual(legacy.coast,[31])
  assert.deepEqual(legacy.height,[90,92])
  assert.deepEqual(legacy.ratios,stock(cars[0]).ratios)
  for(const values of [[0,0,0,0,0,0],[1,8,7,2,1,1],[9,9,9,9,9,9],[-1,NaN,null,1.5]]){
    const t=normalize(cars[0],{ratios:values})
    assert.deepEqual(normalize(cars[0],t),t)
    t.ratios.forEach((v,i)=>{
      const [min,max]=gearLimits(t.ratios,i)
      assert.ok(v>=min&&v<=max)
    })
  }
})
test('each gear and the final drive change the revs after clutch engagement',()=>{
  function revs(gear,setup){
    const c=car(setup)
    c.gear=gear
    c.u=15
    for(const w of c.wheels)w.omega=15/0.333
    c.rpm=2300
    for(let i=0;i<60;i++)c.step({})
    return c.rpm
  }
  for(let i=1;i<=6;i++){
    const setup=stock(cars[0])
    setup.ratios[i-1]+=0.09
    assert.ok(revs(i,setup)>revs(i,{})+35)
  }
  assert.ok(revs(3,{finalDrive:[4.1]})>revs(3,{finalDrive:[3.5]}))
})
test('coast and power ramps change actual rear wheel speed difference',()=>{
  function run(locked,drive){
    const c=car({lock:[drive?locked:100-locked],coast:[drive?100-locked:locked]})
    c.u=12
    c.gear=2
    c.rpm=drive?5500:1350
    c.wheels[2].omega=64
    c.wheels[3].omega=19
    c.step({gas:drive})
    assert.equal(c.activeLock,locked/100)
    return Math.abs(c.wheels[2].omega-c.wheels[3].omega)
  }
  for(const power of [true,false]){
    assert.equal(run(100,power),0)
    assert.ok(run(0,power)>1)
  }
})
test('keyboard rack speed and lock adjust independently without automatic steering',()=>{
  const a=car({steerLimit:[40],steerSpeed:[170]}),b=car({steerLimit:[62],steerSpeed:[80]})
  const move=n=>{for(let i=0;i<n;i++)for(const c of [a,b])c.step({right:true})}
  move(10)
  assert.ok(a.steer>b.steer)
  move(120)
  assert.ok(Math.abs(a.steer-40*Math.PI/180)<1e-8)
  assert.ok(Math.abs(b.steer-62*Math.PI/180)<1e-8)
  for(let i=0;i<100;i++)b.step({})
  assert.equal(b.steer,0)
})
test('toe changes wheel directions, caster changes dynamic camber',()=>{
  const a=car({toe:[0.3,-0.2],caster:[11]}),b=car({caster:[0]})
  a.step({});b.step({})
  assert.ok(a.wheels[0].steer>0&&a.wheels[1].steer<0)
  assert.ok(a.wheels[2].steer<0&&a.wheels[3].steer>0)
  for(let i=0;i<20;i++){a.step({right:true});b.step({right:true})}
  assert.ok(Math.abs(a.wheels[0].camber-b.wheels[0].camber)>0.03)
})
test('balance, handbrake and hot rotors change wheel deceleration',()=>{
  function brake(bias,handPower,hand,hot=false){
    const c=car({bias:[bias],handPower:[handPower]})
    c.gear=0;c.u=25;c.brake=hand?0:1
    for(const w of c.wheels)w.omega=c.u/0.333
    if(hot)c.brakes.temp.fill(790)
    c.step({brake:!hand,hand})
    return c.wheels.map(w=>w.omega)
  }
  const front=brake(80,100,false),rear=brake(45,100,false)
  assert.ok(front[0]<rear[0]&&front[2]>rear[2])
  assert.ok(brake(80,100,false,true)[0]>front[0])
  assert.ok(brake(60,125,true)[2]<brake(60,20,true)[2])
})
test('strike deflates only the nearby tyre and lowers that corner',()=>{
  const c=car(),hit=c.wheels[0]
  damageAt(c,hit.x,hit.y,0,1,14,5000)
  for(let i=0;i<360;i++)c.step({})
  assert.ok(hit.punctured&&hit.pressure<1.3&&hit.lift< -0.02)
  assert.ok(c.wheels.slice(1).every(w=>!w.punctured&&w.pressure>2))
})
