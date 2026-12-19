import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const vite=await createServer({server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'})
const baseline=process.argv.find(arg=>arg.startsWith('--baseline='))?.split('=')[1]
if(baseline)assert.match(baseline,/^[\w-]+$/)
let browser
try{
  await vite.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const origin='http://127.0.0.1:'+vite.httpServer.address().port
  await page.route(origin+'/perf',route=>route.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas></canvas></body>'}))
  await page.goto(origin+'/perf')
  const rows=await page.evaluate(async baseline=>{
    const prefix=baseline?'/backups/'+baseline+'/src/':'/src/'
    const {World}=await import(prefix+'world.js')
    const {cars,tracks}=await import(prefix+'data.js')
    const {Car}=await import(prefix+'physics.js')
    const world=new World(document.querySelector('canvas'))
    world.menu(0)
    const car=new Car(cars[0],tracks[0])
    world.race(car)
    const r=world.renderer,gl=r.getContext(),pixel=new Uint8Array(4)
    function frame(){
      world.draw(car,0,0)
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    }
    const rows=[]
    for(const mode of baseline?['baseline']:['low','standard','high']){
      if(!baseline)world.quality(mode)
      world.race(car)
      for(let i=0;i<36;i++)world.puff((i%2?1:-1)*0.82,1+i/18,0.42)
      frame();frame()
      const frames=[]
      for(let i=0;i<9;i++){
        const start=performance.now()
        frame()
        frames.push(performance.now()-start)
      }
      const {calls,triangles}=r.info.render
      rows.push({mode,calls,triangles,pixels:gl.drawingBufferWidth*gl.drawingBufferHeight,shadow:world.sun.shadow.map?.width??0,medianMs:+frames.sort((a,b)=>a-b)[4].toFixed(2)})
    }
    if(!baseline){
      const {sun}=world,previous=sun.shadow.matrix.clone()
      car.z=-51
      frame()
      if(Math.abs(sun.target.position.z-car.z)>0.05||previous.equals(sun.shadow.matrix))
        throw Error('Shadow projection did not follow the moving car')
      world.quality('low')
      frame()
      if(sun.shadow.map||r.shadowMap.enabled)throw Error('Shadow map still active after selecting low')
      world.quality('standard')
      frame()
      if(sun.shadow.map?.width!==1024)throw Error('Shadow map did not recover')
    }
    return rows
  },baseline)
  assert.deepEqual(errors,[])
  console.table(rows)
  if(!baseline){
    assert.equal(rows[0].shadow,0)
    assert.equal(rows[1].shadow,1024)
    assert.equal(rows[2].shadow,2048)
    assert.ok(rows[0].pixels<rows[1].pixels)
  }
  await writeFile('qa/'+(baseline?'baseline':'performance')+'.json',JSON.stringify(rows,null,2))
}finally{await browser?.close();await vite.close()}
