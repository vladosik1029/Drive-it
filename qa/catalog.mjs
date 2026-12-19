import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Produce the car selector images from the same meshes as the live showroom.
const vite=await createServer({server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'})
let browser
try{
  await vite.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:960,height:432}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const origin='http://127.0.0.1:'+vite.httpServer.address().port
  await page.route(origin+'/studio',r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
  await page.goto(origin+'/studio')
  const {images,chart}=await page.evaluate(async()=>{
    const {World}=await import('/src/world.js')
    const {cars}=await import('/src/data.js')
    const {texture}=await import('/src/mesh.js')
    const canvas=document.querySelector('canvas'),world=new World(canvas,'high')
    const {scene,camera,renderer}=world
    const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d')
    sheet.width=960;sheet.height=144*cars.length
    const images=[]
    for(const [i,spec] of cars.entries()){
      world.menu(i)
      world.pose(i)
      world.home.visible=false
      scene.fog=null
      scene.background=texture(960,432,(c,w,h)=>{
        const grad=c.createLinearGradient(0,0,0,h)
        for(const [pos,color] of [[0,'#1c1d27'],[.56,'#424451'],[.61,'#60616a'],[1,'#23232e']])grad.addColorStop(pos,color)
        c.fillStyle=grad;c.fillRect(0,0,w,h)
        const tint=c.createRadialGradient(620,256,2,620,256,600)
        tint.addColorStop(0,spec.paint+'61');tint.addColorStop(1,spec.paint+'00')
        c.fillStyle=tint;c.fillRect(0,0,w,h)
        c.fillStyle=spec.paint+'36'
        for(let j=0;j<3;j++){c.beginPath();c.moveTo(690+j*85,0);c.lineTo(758+j*85,0);c.lineTo(610+j*85,250);c.lineTo(542+j*85,250);c.fill()}
      })
      camera.clearViewOffset()
      const draw=(angle,eyeY)=>{
        camera.position.set(-Math.sin(angle)*9,eyeY,-Math.cos(angle)*9)
        camera.fov=17.1
        camera.lookAt(0,0.73,0)
        camera.updateProjectionMatrix()
        renderer.render(scene,camera)
      }
      draw(1.02,2.1)
      ctx.drawImage(canvas,0,144*i,320,144)
      const photo=document.createElement('canvas');photo.width=640;photo.height=288
      photo.getContext('2d').drawImage(canvas,0,0,640,288)
      images.push(photo.toDataURL('image/webp',0.93))
      for(const [j,angle] of [1.57,2.28].entries()){
        draw(angle,1.34)
        ctx.drawImage(canvas,(j+1)*320,144*i,320,144)
      }
      scene.background.dispose()
    }
    return {images,chart:sheet.toDataURL()}
  })
  assert.deepEqual(errors,[])
  await mkdir('src/catalog',{recursive:true})
  for(const [i,data] of images.entries()){
    assert.match(data,/^data:image\/webp/)
    await writeFile('src/catalog/'+i+'.webp',Buffer.from(data.split(',')[1],'base64'))
  }
  await writeFile('qa/catalog.png',Buffer.from(chart.split(',')[1],'base64'))
  console.log('Rendered '+images.length+' showroom models')
}finally{await browser?.close();await vite.close()}

