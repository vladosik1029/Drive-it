import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {cars} from '../src/data.js'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({viewport:{width:1366,height:768}})
  p.setDefaultTimeout(13000)
  const errors=[]
  p.on('pageerror',e=>{errors.push(e);console.log(String(e))})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>{
    if(!localStorage.getItem('browse-drift-1'))localStorage.setItem('browse-drift-1',JSON.stringify({
      car:2,sound:false,tunes:[{lock:[54]},null,{height:[79,110]}],levels:[[1,0,0],[0,2,0],[0,0,3]],scores:[786,152,91]
    }))
    const set=Storage.prototype.setItem
    Storage.prototype.setItem=function(...args){
      if(window.failSave)throw Error('Storage unavailable')
      return set.apply(this,args)
    }
  })
  const click=a=>p.locator('[data-act="'+a+'"]:visible').first().click()
  const shot=async n=>{await p.waitForTimeout(240);await p.screenshot({path:'qa/'+n+'.png'})}
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('browse-drift-1')))
  const key=k=>p.keyboard.press(k)
  const name=p.locator('#configName')
  const insert=async value=>{await name.fill(value);await name.press('Enter')}
  await p.goto(pathToFileURL('Browse Drift.html').href)
  await p.evaluate(()=>document.fonts.ready)
  await click('fleet')
  assert.equal(await p.locator('.fleet-card').count(),cars.length)
  await p.waitForFunction(()=>[...document.querySelectorAll('.fleet-card img')].every(i=>i.naturalWidth>100))
  await shot('fleet')
  await click('vehicle-3')
  let u=await saved()
  assert.equal(u.car,3)
  assert.deepEqual(u.levels.slice(0,3),[[1,0,0],[0,2,0],[0,0,3]])
  assert.deepEqual(u.tunes[0].coast,[54])
  assert.deepEqual(u.tunes[2].height,[79,110])
  assert.deepEqual(u.scores.slice(0,3),[786,152,91])
  await shot('rika')
  await click('shop')
  for(const a of ['level-0-3','level-1-2','level-2-1','close','garage','preset-flow','cfgpanel'])await click(a)
  await insert('Перевал W6')
  await name.fill('  перевал w6')
  assert.ok(await p.locator('[data-act="cfgnew"]').isDisabled())
  await name.fill('<svg onload=alert(1)>')
  assert.ok(await p.locator('[data-act="cfgnew"]').isDisabled())
  await key('Escape')
  await click('preset-grip')
  await click('cfgpanel')
  await insert('Узкие связки')
  await shot('configs')
  await click('cfgdelete-0')
  await click('cfgcancel')
  await click('cfgsave-0')
  await click('cfgcancel')
  await p.evaluate(()=>window.failSave=true)
  await click('cfgdelete-0');await click('cfgconfirm-0')
  assert.equal(await p.locator('.config-entry').count(),2)
  await insert('Не сохранится')
  assert.equal(await p.locator('.config-entry').count(),2)
  await p.evaluate(()=>window.failSave=false)
  await click('gnext')
  assert.equal(await p.locator('.config-entry').count(),0)
  await click('gprev')
  await click('apply')
  await p.reload()
  const read=async()=> (await saved()).configs[3]
  assert.deepEqual((await read()).map(c=>c.tune.lock[0]),[82,38])
  assert.deepEqual((await read())[0].levels,[3,2,1])
  for(const a of ['shop','level-0-0','level-1-0','level-2-0','close','garage','cfgpanel','cfgload-0'])await click(a)
  await key('Escape');await key('Escape')
  assert.deepEqual((await saved()).levels[3],[0,0,0])
  assert.equal((await saved()).tunes[3].lock[0],38)
  for(const a of ['garage','cfgpanel','cfgload-0','cfgsave-1','cfgsave-1'])await click(a)
  assert.equal((await read())[1].tune.lock[0],82)
  await click('cfgdelete-1');await click('cfgconfirm-1')
  assert.equal((await read()).length,1)
  await click('testdrive')
  assert.deepEqual((await saved()).levels[3],[3,2,1])
  assert.equal((await saved()).tunes[3].lock[0],82)
  for(const i of [3,4,5]){
    if(i!==3){await click('fleet');await click('vehicle-'+i);await click('start')}
    await p.keyboard.down('w')
    await p.waitForFunction(()=>+document.querySelector('#speed').innerText>27)
    await p.keyboard.up('w')
    for(let k=0;k<3;k++)await key('c')
    await shot('cockpit-'+i)
    await key('c');await key('v')
    assert.match(await p.locator('#inspection').textContent(),new RegExp(cars[i].name))
    await key('v');await key('Escape');await click('exit')
  }
  assert.deepEqual(errors,[])
  console.log('Six portraits, legacy save, configs, rollback, levels and three new drives passed')
}finally{await browser.close()}
