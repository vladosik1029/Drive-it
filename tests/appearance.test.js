import test from 'node:test'
import assert from 'node:assert/strict'
import {cars,tracks} from '../src/data.js'
import {Car,DT} from '../src/physics.js'
import {appearance,changeStyle,axleStyle,themes,styleLimits,wingDimensions} from '../src/appearance.js'
import {createConfig,sanitizeConfigs} from '../src/configs.js'
import {stock} from '../src/tuning.js'
import {mounts} from '../src/damage.js'

test('style inputs from storage and peers are normalized against the vehicle defaults',()=>{
  for(const spec of cars){
    const base=appearance(spec)
    assert.equal(base.paint,spec.paint)
    const bad={paint:'not a color',number:'9x',wheelColor:'#fcf',accent:'url(a)',caliper:null,extra:true}
    for(const [key,limit] of Object.entries(styleLimits))bad[key]=limit+1
    assert.deepEqual(appearance(spec,bad),base)
    assert.deepEqual(appearance(spec,{rim:-1,wing:1.5,kit:'1',number:'9999'}),base)
    assert.deepEqual(appearance(spec,{paint:'#ABCDEF',number:'007'}),{...base,paint:'#abcdef',number:'007'})
  }
})

test('all themes round-trip with tuning, upgrades and a leading zero, old configs keep factory paint',()=>{
  for(const spec of cars)for(const theme of themes){
    const input={...theme,number:'017'}
    const tune=stock(spec),levels=[3,1,2]
    const slot=createConfig(spec,'Ливрея 17',tune,levels,'cfg-test-17',input)
    input.number='31'
    assert.equal(slot.style.number,'017')
    const restored=sanitizeConfigs(spec,JSON.parse(JSON.stringify([slot])))
    assert.deepEqual(restored,[slot])
    assert.deepEqual(restored[0].levels,levels)
    assert.deepEqual(restored[0].tune,tune)
    delete slot.style
    assert.deepEqual(sanitizeConfigs(spec,[slot])[0].style,appearance(spec))
  }
})

test('physical wing mounts track the selected spoilers across the fleet',()=>{
  for(const spec of cars)for(let wing=0;wing<=3;wing++){
    const style=appearance(spec,{wing})
    const part=mounts({...spec,style}).find(p=>p.key==='wing')
    const [span,height]=wingDimensions(spec,style)
    assert.equal(part.size.x,span)
    assert.equal(part.center.y,height-.06)
    if(wing===3)assert.ok(span>2&&height>1.4)
  }
})

function brakeDistance(spec){
  const c=new Car(spec,tracks[0])
  c.gear=0
  c.u=20
  for(const w of c.wheels)w.omega=c.u/.333
  let distance=0
  for(let i=0;i<600&&c.u>.3;i++){
    c.step({brake:true})
    distance+=c.u*DT
  }
  assert.ok(c.u<=.3)
  return distance
}
test('wet asphalt lengthens the braking run at 72 km/h without changes from cosmetic upgrades',()=>{
  for(const spec of cars){
    const dry=brakeDistance(spec)
    const custom={...spec,style:appearance(spec,themes[2])}
    assert.equal(brakeDistance(custom),dry)
    const wet=brakeDistance({...custom,wet:true})
    assert.ok(wet>dry*1.1&&wet<dry*1.5,spec.name)
  }
})
test('wheel edits target the selected axle and survive save normalization',()=>{
  const spec=cars[0]
  const all=changeStyle(appearance(spec),'rim',3,0)
  assert.equal(all.rearRim,3)
  const rear=changeStyle(all,'rim',1,2)
  const front=changeStyle(rear,'wheelColor','#111111',1)
  const restored=appearance(spec,front)
  assert.equal(axleStyle(restored,1).rim,3)
  assert.equal(axleStyle(restored,2).rim,1)
  assert.equal(axleStyle(restored,2).wheelColor,all.wheelColor)
  assert.equal(axleStyle(restored,1).wheelColor,'#111111')
  assert.equal(appearance(spec,{...front,rearRim:10}).rearRim,3)
})
