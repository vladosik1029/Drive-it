import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Sample the actual render at fixed camera poses, independent of lap times.
const vite=await createServer({server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'})
let browser
try{
  await vite.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:800,height:450}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const origin='http://127.0.0.1:'+vite.httpServer.address().port
  await page.route(origin+'/lap',r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
  await page.goto(origin+'/lap')
  const {snapshots,chart}=await page.evaluate(async()=>{
    const {World}=await import('/src/world.js')
    const {cars,tracks}=await import('/src/data.js')
    const {Car}=await import('/src/physics.js')
    const canvas=document.querySelector('canvas'),world=new World(canvas)
    const sheet=document.createElement('canvas')
    const courses=tracks.slice(3)
    sheet.width=1440;sheet.height=courses.length*270
    const ctx=sheet.getContext('2d')
    const snapshots=[]
    world.menu(0)
    for(let pass=0;pass<2;pass++){
      for(const [row,track] of courses.entries()){
        const car=new Car(cars[0],track)
        world.race(car)
        for(let i=0;i<24;i++){
          const p=track.samples[Math.floor(i*track.samples.length/24)]
          car.x=p.x;car.z=p.z;car.yaw=world.camYaw=p.yaw
          world.draw(car,1/60,1)
          if(world.renderer.getContext().getError())throw Error('GL error on '+track.name+' at '+i)
          if(!pass&&i%8===3)ctx.drawImage(canvas,Math.floor(i/8)*480,row*270,480,270)
        }
        const scene={...world.renderer.info.memory}
        world.menu(0)
        snapshots.push({pass,id:track.id,...scene,menuTextures:world.renderer.info.memory.textures,
          menuGeometries:world.renderer.info.memory.geometries})
      }
    }
    return {snapshots,chart:sheet.toDataURL()}
  })
  console.table(snapshots)
  await writeFile('qa/laps.png',Buffer.from(chart.split(',')[1],'base64'))
  assert.deepEqual(errors,[])
  for(const first of snapshots.filter(r=>!r.pass)){
    const last=snapshots.find(r=>r.pass&&r.id===first.id)
    // The first night run populates a reusable city environment and PMREM.
    for(const key of ['geometries','menuGeometries','textures','menuTextures']){
      const cache=first.id===3&&key.toLowerCase().includes('texture')?2:0
      assert.ok(last[key]<=first[key]+cache,'Increasing '+key+' after reloading '+first.id)
    }
  }
}finally{await browser?.close();await vite.close()}
