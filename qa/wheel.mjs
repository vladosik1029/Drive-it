import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {createServer} from 'vite'

// Use real car, track and renderer with a repeatable, broadside impact.
const vite=await createServer({server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'})
let browser
try{
  await vite.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  const origin='http://127.0.0.1:'+vite.httpServer.address().port
  await page.route(origin+'/wheel-test',route=>route.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas></canvas></body>'}))
  await page.goto(origin+'/wheel-test')
  const broken=await page.evaluate(async()=>{
    const {World}=await import('/src/world.js')
    const {cars,tracks}=await import('/src/data.js')
    const {Car}=await import('/src/physics.js')
    const world=new World(document.querySelector('canvas'))
    world.menu(0)
    const car=new Car(cars[0],tracks[0])
    world.race(car)
    car.x=10.07;car.v=36;car.u=8
    for(const w of car.wheels)w.omega=24
    for(let i=0;i<80;i++){
      car.step({})
      if(i%12===0)world.draw(car,0.1,0)
    }
    world.draw(car,0,0)
    world.inspect(car,1.4,0.48,7.8)
    window.repair=()=>{
      const next=new Car(cars[0],tracks[0])
      world.race(next)
      world.inspect(next,-1.23,0.32,6.5)
      return world.model.wheels.every(w=>w.wheel.parent===w.steer&&w.wheel.position.length()===0)&&world.model.loose.children.length===0
    }
    return world.model.wheels.filter(w=>w.wheel.parent===world.model.loose).length
  })
  assert.equal(broken,2)
  await page.screenshot({path:'qa/wheel-break.png'})
  assert.ok(await page.evaluate(()=>window.repair()))
  await page.screenshot({path:'qa/wheel-repair.png'})
  assert.deepEqual(errors,[])
  console.log('Wheel impact and restore passed')
}finally{
  await browser?.close()
  await vite.close()
}
