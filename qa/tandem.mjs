import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {server} from '../tandem.mjs'

const host=await server()
const duel=process.argv.includes('--duel')
const errors=[]
let browser
try{
  await new Promise(resolve=>host.http.listen(0,'127.0.0.1',resolve))
  const url='http://127.0.0.1:'+host.http.address().port+'/'
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
  async function pilot(){
    const p=await browser.newPage({viewport:{width:1280,height:720}})
    p.setDefaultTimeout(15000)
    p.on('pageerror',e=>{errors.push(e);console.log(String(e))})
    await p.goto(url)
    const click=name=>p.locator('[data-act="'+name+'"]:visible').first().click()
    await p.locator('h1').waitFor()
    await click('sound')
    return {p,click}
  }
  const a=await pilot(),b=await pilot()
  await a.click('fleet');await a.click('vehicle-4')
  for(const act of ['garage','studio','theme-0','apply','tracks','weather-1','track-4'])await a.click(act)
  await a.click('tandem')
  if(duel)await a.p.check('#duelChoice')
  await a.p.screenshot({path:'qa/lobby.png'})
  await a.click('host')
  const code=await a.p.locator('#roomCode').innerText()
  assert.match(code,/^[A-Z2-9]{6}$/)
  for(const act of ['fleet','vehicle-5','garage','studio','theme-1','apply'])await b.click(act)
  await b.click('tandem')
  await b.p.locator('#roomInput').fill('bad')
  await b.click('join')
  assert.match(await b.p.locator('#roomError').innerText(),/шесть/)
  const join=async()=>{
    await b.p.locator('#roomInput').fill(code.toLowerCase())
    await b.p.keyboard.press('Enter')
    await b.p.locator('#roomCode').waitFor()
    for(const pilot of [a,b])await pilot.p.waitForFunction(()=>document.querySelector('#peerPin')?.getAttribute('visibility')==='visible')
  }
  await join()
  const room=host.rooms.get(code)
  if(duel){
    await a.p.getByText(/Лидер 1\/2/).waitFor()
    await b.p.getByText(/Погоня 1\/2/).waitFor()
    assert.equal(await b.p.locator('#duelScore').innerText(),await a.p.locator('#duelScore').innerText())
  }else assert.equal(await a.p.locator('#duel').count(),0)
  assert.equal(await b.p.locator('#roomCode').innerText(),code)
  for(const pilot of [a,b])assert.match(await pilot.p.locator('#best').innerText(),/ДОЖДЬ/)
  assert.equal(await b.p.locator('.total small').first().textContent(),'Неон Сити')
  assert.equal(await b.p.locator('.total small').first().innerText(),await a.p.locator('.total small').first().innerText())
  assert.match(await b.p.locator('#peerStatus').innerText(),/Sora/)
  assert.match(await a.p.locator('#peerStatus').innerText(),/Boreal/)
  await b.p.screenshot({path:'qa/tandem.png'})
  await a.p.keyboard.down('w')
  await b.p.keyboard.down('w')
  for(const pilot of [a,b])await pilot.p.waitForFunction(()=>+document.querySelector('#peerPin').getAttribute('cy')< -6)
  await a.p.keyboard.up('w')
  await b.p.keyboard.up('w')
  await a.p.screenshot({path:'qa/tandem-drive.png'})
  assert.equal(room.wet,true)
  assert.equal(room.seats[0].style.paint,'#793cbd')
  assert.equal(room.seats[1].style.kit,1)
  const old=room.seats[1].token
  room.seats[1].ws.terminate()
  await a.p.waitForFunction(()=>document.querySelector('#peerStatus').textContent.includes('переподключается'))
  await a.p.waitForFunction(()=>document.querySelector('#peerStatus').textContent.includes('Boreal'))
  assert.notEqual(room.seats[1].token,old)
  assert.equal(room.seats[1].style.kit,1)
  if(duel){
    // Shorten the remaining heat on this local test server.
    Object.assign(room.duel,{phase:'run',left:.2,points:[27,11],pair:8})
    await a.p.getByText(/Погоня 2\/2/).waitFor()
    await b.p.getByText(/Лидер 2\/2/).waitFor()
    Object.assign(room.duel,{phase:'run',left:.2})
    await a.p.getByText('Победа').waitFor()
    await b.p.getByText('Поражение').waitFor()
    await a.click('rematch')
    await b.p.getByText('Принять реванш').waitFor()
    await b.click('rematch')
    await a.p.getByText(/Лидер 1\/2/).waitFor()
    assert.match(await a.p.locator('#duelScore').innerText(),/Пара 0/)
  }
  await b.p.keyboard.press('Escape')
  await a.p.waitForFunction(()=>document.querySelector('#peerStatus').textContent.includes('пауза'))
  await b.click('exit')
  await a.p.waitForFunction(()=>document.querySelector('#peerStatus').textContent.includes('вышел'))
  await b.click('tandem')
  await join()
  await b.p.keyboard.press('Escape');await b.click('exit')
  await a.p.keyboard.press('Escape');await a.click('exit')
  await a.p.waitForTimeout(150)
  assert.equal(host.rooms.size,0)
  assert.deepEqual(errors,[])
  console.log('Two Chrome clients passed. Room, track, movement, pause, reconnect, leave, rejoin and cleanup.')
}finally{
  await browser?.close()
  host.close()
}
