import test from 'node:test'
import assert from 'node:assert/strict'
import {Brakes} from '../src/brakes.js'

const wheels=omega=>Array.from({length:4},()=>({omega}))
const close=(a,b,tol=0.02)=>assert.ok(Math.abs(a-b)<=tol,`${a} vs ${b}`)

test('stock braking torque preserves per-wheel front and rear values',()=>{
  const b=new Brakes()
  const t=b.step(1/120,20,wheels(60),1,0)
  for(const x of t.slice(0,2))close(x,1770)
  for(const x of t.slice(2))close(x,950)
})

test('bias moves brake torque between axles and is clamped to tuning range',()=>{
  const b=new Brakes(),w=wheels(40)
  const front=b.step(1/120,12,w,1,0,0.8)
  assert.ok(front[0]>1770&&front[2]<950)
  const rear=b.step(1/120,12,w,1,0,0.45)
  assert.ok(rear[0]<1770&&rear[2]>950)
  const bounded=b.step(1/120,12,w,1,0,0.1)
  close(bounded[0]/bounded[2],0.45/0.55)
})

test('hydraulic handbrake applies independently to both rear wheels',()=>{
  const b=new Brakes()
  const t=b.step(1/120,0,wheels(0),0,1)
  close(t[0],0);close(t[1],0)
  close(t[2],6250);close(t[3],6250)
})

test('hard braking heats discs and airflow cools them',()=>{
  const b=new Brakes(),w=wheels(85)
  for(let i=0;i<120*12;i++)b.step(1/120,22,w,1,0)
  const hot=b.temp[0]
  assert.ok(hot>85,hot)
  for(let i=0;i<120*30;i++)b.step(1/120,36,wheels(0),0,0)
  assert.ok(b.temp[0]<hot,b.temp[0])
})

test('fade falls progressively as temperature increases, without negative torque',()=>{
  const b=new Brakes(),w=wheels(105)
  for(let i=0;i<120*45;i++)b.step(1/120,8,w,1,0)
  const hot=b.temp[0],fade=b.fade[0]
  assert.ok(hot>430&&fade<0.99&&fade>0.35,`${hot}°C fade=${fade}`)
  const t=b.step(1/120,8,w,1,1)
  assert.ok(t.every(x=>Number.isFinite(x)&&x>=0))
})

test('invalid inputs do not produce negative, infinite or NaN brake torque',()=>{
  const b=new Brakes()
  const t=b.step(-1,NaN,null,NaN,NaN,NaN)
  assert.deepEqual(t,[0,0,0,0])
})
