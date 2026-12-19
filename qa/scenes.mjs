import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {tracks} from '../src/data.js'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  page.setDefaultTimeout(13000)
  const errors=[]
  page.on('pageerror',e=>{errors.push(e);console.log(String(e))})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,320))}})
  await page.addInitScript(()=>{
    if(!localStorage.getItem('browse-drift-1'))localStorage.setItem('browse-drift-1',JSON.stringify({scores:[313,111,200],sound:false}))
  })
  await page.goto(pathToFileURL('Browse Drift.html').href)
  const click=name=>page.locator('[data-act="'+name+'"]:visible').first().click()
  const shot=async n=>{await page.waitForTimeout(360);await page.screenshot({path:'qa/'+n+'.png'})}
  await click('settings')
  await click('quality-high')
  await shot('graphics')
  await click('close')
  await click('tracks')
  assert.equal(await page.locator('.track-choice').count(),tracks.length)
  assert.match(await page.locator('[data-act="track-0"]').innerText(),/313/)
  assert.doesNotMatch(await page.locator('.track-grid').innerText(),/NaN|undefined/)
  await shot('circuits')
  await click('close')
  for(const {id} of [...tracks.slice(3),...tracks.slice(0,3)]){
    await click('tracks')
    await click('track-'+id)
    await click('start')
    await page.locator('#speed').waitFor()
    await shot('circuit-'+id)
    assert.equal(await page.locator('.total small').first().textContent(),tracks[id].name)
    await page.keyboard.down('w')
    await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>16)
    await page.keyboard.up('w')
    if(id===4){
      await page.keyboard.press('Escape')
      await click('settings')
      await click('quality-low')
      await click('close')
      await click('resume')
      await shot('night-low')
      await page.keyboard.press('Escape')
      await click('settings')
      await click('quality-standard')
      await click('close')
      await click('resume')
    }
    await page.keyboard.press('Escape')
    await click('exit')
    console.log('Passed '+tracks[id].name)
  }
  await page.reload()
  await click('settings')
  assert.equal(await page.locator('[data-act="quality-standard"]').getAttribute('aria-pressed'),'true')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
