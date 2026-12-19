import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {cars} from '../src/data.js'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  page.setDefaultTimeout(10000)
  const errors=[]
  page.on('pageerror',e=>{errors.push(e);console.log(String(e))})
  page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,240))})
  // Monitor only the game's final Web Audio bus. No system or microphone recording.
  await page.addInitScript(()=>{
    window.decoded=0
    const decode=AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData=async function(data){
      const b=await decode.call(this,data)
      window.decoded++
      return b
    }
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(destination,...args){
      if(destination===this.context.destination&&!window.monitor){
        window.monitor=this.context.createAnalyser()
        window.monitor.fftSize=4096
        connect.call(this,window.monitor)
        window.level=()=>{
          const a=new Float32Array(4096)
          window.monitor.getFloatTimeDomainData(a)
          return Math.sqrt(a.reduce((sum,v)=>sum+v*v,0)/4096)
        }
        const recorder=this.context.createMediaStreamDestination()
        connect.call(this,recorder)
        const media=new MediaRecorder(recorder.stream)
        const parts=[]
        media.ondataavailable=e=>parts.push(e.data)
        window.listen=()=>media.start()
        window.finish=()=>new Promise(resolve=>{
          media.onstop=async()=>resolve(Array.from(new Uint8Array(await new Blob(parts).arrayBuffer())))
          media.stop()
        })
      }
      return connect.call(this,destination,...args)
    }
  })
  const click=a=>page.locator('[data-act="'+a+'"]:visible').first().click()
  const shot=async n=>{await page.waitForTimeout(180);await page.screenshot({path:'qa/'+n+'.png'})}
  await page.goto(process.argv[2]||pathToFileURL('Browse Drift.html').href)
  await click('garage')
  await shot('garage')
  await page.waitForFunction(()=>window.decoded===88)
  await page.evaluate(()=>window.listen())
  for(let i=0;i<cars.length;i++){
    await page.keyboard.down('w')
    await page.waitForTimeout(1050)
    const rms=await page.evaluate(()=>level())
    console.log('Engine '+i+' RMS '+rms)
    assert.ok(rms>0.008&&rms<0.44)
    await page.keyboard.up('w')
    await page.waitForTimeout(1250)
    await click('gnext')
  }
  await writeFile('qa/rev.webm',Buffer.from(await page.evaluate(()=>finish())))
  await click('preset-flow')
  await click('tab-1')
  await shot('wheels')
  const pressure=page.locator('[data-key="pressure"][data-axle="1"]')
  await pressure.press('End')
  await click('tab-2')
  await shot('diff')
  await page.locator('[data-key="lock"]').press('Home')
  assert.equal(await page.locator('[data-key="coast"]').inputValue(),'46')
  await click('tab-3')
  const first=page.locator('.gear-key text').first()
  const v=await first.textContent()
  await page.locator('[data-key="finalDrive"]').press('End')
  assert.notEqual(await first.textContent(),v)
  await page.locator('[data-key="finalDrive"]').press('Home')
  await click('preset-flow')
  await page.locator('[data-key="ratios"][data-axle="2"]').press('ArrowRight')
  await shot('gearbox')
  await click('tab-4')
  await page.locator('[data-key="bias"]').press('ArrowRight')
  await shot('steering')
  await click('tab-1')
  await pressure.press('End')
  await click('tab-2')
  await page.locator('[data-key="lock"]').press('Home')
  await click('apply')
  await page.reload()
  await click('garage')
  await click('tab-1')
  assert.equal(await pressure.inputValue(),'3.5')
  await click('gnext')
  assert.equal(await pressure.inputValue(),'2.2')
  await click('gprev')
  await click('tab-3')
  assert.equal(await page.locator('[data-key="ratios"][data-axle="2"]').inputValue(),'1.53')
  await click('tab-4')
  assert.equal(await page.locator('[data-key="bias"]').inputValue(),'62.1')
  await click('tab-2')
  assert.equal(await page.locator('[data-key="lock"]').inputValue(),'0')
  await click('preset-stock')
  await click('cancel')
  await click('garage')
  await click('tab-2')
  assert.equal(await page.locator('[data-key="lock"]').inputValue(),'0')
  await click('testdrive')
  await page.waitForTimeout(1100)
  assert.ok(await page.evaluate(()=>level()>0.005))
  await page.evaluate(()=>window.listen())
  await page.keyboard.down('w')
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>41)
  await page.keyboard.press('e')
  await page.keyboard.press('t')
  await page.waitForTimeout(780)
  await page.keyboard.down('d')
  await page.keyboard.down('Space')
  await page.waitForTimeout(250)
  await page.keyboard.up('Space')
  await page.keyboard.up('d')
  await page.waitForTimeout(540)
  await page.keyboard.up('w')
  await shot('tuned')
  await page.waitForTimeout(730)
  await writeFile('qa/race.webm',Buffer.from(await page.evaluate(()=>finish())))
  await page.keyboard.press('m')
  await page.waitForTimeout(580)
  assert.ok(await page.evaluate(()=>level()<0.00005))
  await page.keyboard.press('m')
  await page.waitForTimeout(380)
  assert.ok(await page.evaluate(()=>level()>0.005))
  await page.keyboard.press('Escape')
  await click('exit')
  await click('settings')
  await shot('mixer')
  await click('credits')
  assert.ok(await page.locator('.credits li').count()>=15)
  await click('close')
  await click('close')
  assert.equal(errors.length,0)
  console.log('Garage, storage, 88 decodes, '+cars.length+' engines, mute and credits passed')
}finally{await browser.close()}
