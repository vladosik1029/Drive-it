import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

// Replay a repeatable keyboard sequence with an externally paced browser clock.
// No vehicle state is injected. Only read the public HUD and inspection report.
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:810}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e);console.log(String(e))})
  await page.addInitScript(()=>{
    let time=0,frame
    performance.now=()=>time
    window.requestAnimationFrame=fn=>{frame=fn}
    window.advance=steps=>{
      for(let i=0;i<steps;i+=12){
        time+=Math.min(steps-i,12)*1000/120
        frame(time+0.001)
      }
    }
  })
  await page.goto(pathToFileURL('Browse Drift.html').href)
  await page.evaluate(()=>document.fonts.ready)
  const advance=steps=>page.evaluate(n=>window.advance(n),steps)
  const shot=name=>page.screenshot({path:'qa/'+(process.argv.includes('--custom')?'custom-':'')+name+'.png'})
  const hit=key=>page.keyboard.press(key)
  if(process.argv.includes('--custom')){
    for(const action of ['garage','studio','theme-0','studioTab-2','look-kit-3','look-wing-3','apply']){
      await page.locator('[data-act="'+action+'"]:visible').first().click()
    }
    await page.locator('[data-act="start"]:visible').first().click()
  }else await hit('Enter')
  await hit('t')
  await page.keyboard.down('w')
  await advance(320)
  await hit('e')
  await advance(305)
  await hit('e')
  await advance(75)
  await page.keyboard.down('a')
  await advance(18)
  await page.keyboard.up('a')
  await advance(101)
  await shot('loads')
  await advance(45)
  await shot('debris')
  await page.keyboard.up('w')
  await advance(117)
  await hit('v')
  const report=await page.locator('#inspection').innerText()
  console.log(report)
  assert.match(report,/Капот/)
  assert.match(report,/Передний бампер/)
  await shot('inspection')
  await page.mouse.move(900,480)
  await page.mouse.down()
  await page.mouse.move(1050,535,{steps:4})
  await page.mouse.up()
  await page.mouse.wheel(0,-190)
  await page.waitForTimeout(300)
  await shot('engine')
  await hit('v')
  await hit('r')
  await advance(2)
  await hit('v')
  assert.match(await page.locator('#inspection').innerText(),/Все детали на месте/)
  await shot('repaired')
  await hit('Escape')
  await advance(10)
  assert.equal(errors.length,0)
  console.log('Impact, inspection and repair passed')
}finally{await browser.close()}
