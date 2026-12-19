import test from 'node:test'
import assert from 'node:assert/strict'
import {initialiseTyre,stepTyre,tyreGrip} from '../src/tyre-heat.js'

test('slip work heats each tyre and raises its pressure',()=>{
  const wheel={};initialiseTyre(wheel,2.4)
  for(let i=0;i<120*35;i++)stepTyre(wheel,1/120,25,3200)
  assert.ok(wheel.temp>45&&wheel.temp<125,wheel.temp)
  assert.ok(wheel.pressure>2.4,wheel.pressure)
})

test('rolling cools a hot tyre toward ambient',()=>{
  const wheel={};initialiseTyre(wheel)
  wheel.temp=120
  for(let i=0;i<120*30;i++)stepTyre(wheel,1/120,38,0)
  assert.ok(wheel.temp<60,wheel.temp)
  assert.ok(wheel.pressure<2.6,wheel.pressure)
})

test('cold and overheated tyres lose grip, and wear is persistent',()=>{
  const wheel={};initialiseTyre(wheel)
  const warm=tyreGrip(wheel)
  wheel.temp=5
  assert.ok(tyreGrip(wheel)<warm)
  wheel.temp=170
  assert.ok(tyreGrip(wheel)<warm)
  const fresh=tyreGrip(wheel)
  wheel.wear=0.8
  assert.ok(tyreGrip(wheel)<fresh)
})

test('wear accumulates from slip work and is bounded',()=>{
  const wheel={};initialiseTyre(wheel)
  for(let i=0;i<120*90;i++)stepTyre(wheel,1/120,30,12000)
  assert.ok(wheel.wear>0&&wheel.wear<=1,wheel.wear)
})
