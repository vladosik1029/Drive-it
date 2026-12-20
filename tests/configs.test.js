import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/data.js'
import {stock,preset,fields} from '../src/tuning.js'
import {configName,createConfig,validConfig,sanitizeConfigs,sanitizeAllConfigs,MAX_CONFIGS} from '../src/configs.js'

test('all fleet profiles retain every garage control and upgrades without sharing data',()=>{
  for(const spec of cars)for(const mode of ['stock','grip','flow']){
    const tune=preset(spec,mode),levels=[3,2,1]
    const item=createConfig(spec,'  Связки   03  ',tune,levels)
    assert.equal(item.name,'Связки 03')
    assert.deepEqual(item.tune,tune)
    assert.equal(fields.reduce((n,[k])=>n+item.tune[k].length,0),spec.drive==='AWD'?31:30)
    assert.ok(validConfig(spec,item))
    tune.height[0]=142;levels[0]=0
    assert.notEqual(item.tune.height[0],142)
    assert.deepEqual(item.levels,[3,2,1])
    const [copy]=sanitizeConfigs(spec,JSON.parse(JSON.stringify([item])))
    assert.deepEqual(copy,item)
    copy.tune.lock[0]=0
    assert.notEqual(copy.tune.lock[0],item.tune.lock[0])
  }
})
test('legacy saves and malformed or duplicate config slots are isolated per vehicle',()=>{
  const spec=cars[0],tune=stock(spec)
  const list=Array.from({length:MAX_CONFIGS+1},(_,i)=>createConfig(spec,'Парный '+i,tune,[0,0,0],'cfg-item-'+i))
  const invalid=[null,{...list[0],levels:[0,1,7]},{...list[0],name:'<img>'},
    {...list[0],tune:{...tune,ratios:[3,3,2,1.5,1.3,1]}},{...list[0],tune:{...tune,pressure:[NaN,2]}}]
  assert.deepEqual(sanitizeConfigs(spec,invalid),[])
  const next=sanitizeAllConfigs(cars,[[list[0],{...list[1],name:'пАрНый 0'},...invalid,...list]])
  assert.deepEqual(next[0],list.slice(0,MAX_CONFIGS))
  assert.ok(next.slice(1).every(items=>items.length===0))
  assert.equal(sanitizeAllConfigs(cars,undefined).length,cars.length)
  assert.ok(!configName('  ПАРНЫЙ  0 ',list).ok)
  assert.ok(!configName(' ').ok)
  assert.ok(!configName('д'.repeat(25)).ok)
})

test('28-setting garage slots migrate to the factory tyres, aero and torque split',()=>{
  for(const spec of cars){
    const tune=preset(spec,'flow')
    const slot=createConfig(spec,'Клуб',tune,[0,1,2])
    for(const key of ['compound','wingAngle','frontTorque'])delete slot.tune[key]
    assert.deepEqual(sanitizeConfigs(spec,[slot])[0].tune,tune)
    for(const bad of [{compound:[1.5]},{wingAngle:[16]},{frontTorque:[91]}]){
      assert.equal(validConfig(spec,{...slot,tune:{...slot.tune,...bad}}),false)
    }
    delete slot.tune.spring
    assert.equal(validConfig(spec,slot),false)
  }
})
