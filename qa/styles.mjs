import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const vite=await createServer({server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'})
let browser
try{
  await vite.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:840,height:536}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const origin='http://127.0.0.1:'+vite.httpServer.address().port
  await page.route(origin+'/looks',r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
  await page.goto(origin+'/looks')
  const result=await page.evaluate(async()=>{
    const {World}=await import('/src/world.js')
    const {cars,tracks}=await import('/src/data.js')
    const {Car}=await import('/src/physics.js')
    const {themes,appearance}=await import('/src/appearance.js')
    const canvas=document.querySelector('canvas'),world=new World(canvas,'high')
    const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d')
    sheet.width=1440;sheet.height=378*Math.ceil(cars.length/3)
    const render=()=>{
      const camera=world.camera
      camera.clearViewOffset()
      camera.position.set(-7.3,1.67,-5.7)
      camera.lookAt(0,.71,0)
      camera.fov=24.75
      camera.updateProjectionMatrix()
      world.renderer.render(world.scene,camera)
    }
    const memory=[]
    for(let i=0;i<cars.length;i++){
      const spec=cars[i]
      for(let j=0;j<3;j++){
        const theme=themes[(i+j)%3]
        const style=appearance(spec,j===0&&i>=3?{...theme,paint:spec.paint,vinyl:i===3?7:i===4?5:2,accent:i===5?'#ffcd45':'#fff9ef',rim:1,rearRim:4,rearColor:'#c69855'}:theme)
        world.menu(i,style)
        world.pose(i)
        render()
        if(!j){
          const x=i%3*480,y=Math.floor(i/3)*378
          ctx.drawImage(canvas,x,y,480,306)
          ctx.fillStyle='#191920';ctx.fillRect(x,y+306,480,72)
          ctx.fillStyle=style.paint;ctx.fillRect(x+25,y+327,7,30)
          ctx.fillStyle='#fff';ctx.font='italic 900 24px Arial';ctx.fillText(spec.name,x+46,y+350)
          ctx.fillStyle='#c9c9d5';ctx.textAlign='right';ctx.font='bold 16px Arial'
          ctx.fillText(i>=3?'СВОЯ СБОРКА':theme.name.toUpperCase(),x+449,y+348);ctx.textAlign='left'
        }
        const model=world.model,car=new Car({...spec,style},tracks[0])
        const bladeVertices=()=>model.body.getObjectByName('wing').children.flatMap(o=>Array.from(o.geometry.attributes.position.array))
        const original=bladeVertices()
        model.setWingAngle(15)
        const raised=bladeVertices()
        if(!raised.every(Number.isFinite)||!raised.some((v,i)=>Math.abs(v-original[i])>.008))throw Error('Wing angle on '+spec.name)
        model.setWingAngle(0)
        if(bladeVertices().some((v,i)=>Math.abs(v-original[i])>1e-6))throw Error('Wing reset on '+spec.name)
        const keys=['front bumper','rear bumper','skirt--1','wing']
        car.debris=keys.map(key=>{const part=car.parts.find(p=>p.key===key);return {part,pos:part.center.clone(),q:model.root.quaternion.clone()}})
        model.syncParts(car)
        if(model.loose.children.length!==keys.length)throw Error('Missing panels for '+spec.name)
        for(const key of keys)if(!model.loose.getObjectByName(key)?.children.length)throw Error('Empty detached '+key)
        model.restore()
        for(const key of keys)if(!model.body.getObjectByName(key))throw Error('Failed restore '+key)
        if(world.renderer.getContext().getError())throw Error('GL error on '+spec.name)
      }
    }
    for(let i=0;i<3;i++){
      world.menu(2,themes[2])
      world.race(new Car({...cars[2],wet:true,style:themes[2]},tracks[4]))
      world.menu(0)
      if(world.rain)throw Error('Precipitation not removed')
      memory.push({...world.renderer.info.memory})
    }
    return {image:sheet.toDataURL(),memory}
  })
  assert.deepEqual(errors,[])
  assert.deepEqual(result.memory[1],result.memory[2])
  await writeFile('qa/showcase.png',Buffer.from(result.image.split(',')[1],'base64'))
  console.log('Style gallery, detachable panels, wet resource cleanup',result.memory)
}finally{await browser?.close();await vite.close()}
