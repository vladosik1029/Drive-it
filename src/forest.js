import * as T from 'three'
import {texture,mat} from './mesh.js'

// Generate a few cutout firs per circuit. Crossed planes give the canopy depth
// from every driving direction, and the course batches them by material.
export function pine(seed){
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const m=mat(0xffffff,0,1)
  m.alphaTest=0.46
  m.map=texture(384,640,(c,w,h)=>{
    const x0=w/2
    c.fillStyle='#3d3432'
    c.beginPath()
    c.moveTo(x0-6,h);c.lineTo(x0+6,h);c.lineTo(x0,8);c.fill()
    // Paint the branches in layers. Higher and shorter sprays catch the sky.
    for(let i=0;i<136;i++){
      const level=i/136,y=h*(0.78-level*0.758)+rand()*13
      const length=(1-level)**0.78*w*0.475*(0.38+rand()*0.62)
      const dx=(i%2?1:-1)*length,dy=length*(0.18+rand()*0.42)-12
      const light=rand()*20+level*14+12
      const green=light+18+rand()*11,blue=light+4
      c.lineCap='round'
      c.strokeStyle='#332f29'
      c.lineWidth=1+3*(1-level)
      c.beginPath();c.moveTo(x0,y);c.lineTo(x0+dx,y+dy);c.stroke()
      for(let j=0;j<40;j++){
        const f=j/40,x=x0+dx*f,by=y+dy*f+8*Math.sin(f*3)
        const size=(0.46+rand())*(1-f*0.65)*(1-level*0.7)
        const lx=x+Math.sign(dx)*size*(15+rand()*19),ly=by+size*(rand()*60-23)
        const lum=0.83+rand()*0.41
        c.strokeStyle='rgb('+light*lum+' '+green*lum+' '+blue*lum+')'
        c.lineWidth=2+size*5
        c.beginPath();c.moveTo(x,by);c.lineTo(lx,ly);c.stroke()
        c.lineWidth=1+size*2
        c.beginPath()
        for(let k=0;k<8;k++){
          const t=k/8,px=x+(lx-x)*t,py=by+(ly-by)*t
          c.moveTo(px,py)
          c.lineTo(px+size*(rand()-0.45)*23,py+size*(rand()-0.35)*24)
        }
        c.stroke()
      }
    }
  })
  return m
}
export function plant(put,foliage,shade,x,z,radius,h,angle,y=0,shadowY=y){
  for(let i=0;i<2;i++){
    const plane=put(new T.PlaneGeometry(radius*2.7,h),foliage,x,y+h/2-0.09,z)
    plane.rotation.y=angle+i*Math.PI/2
  }
  const shadow=put(new T.CircleGeometry(radius,12),shade,x-0.22*h,shadowY+(y===0?-0.062:.022),z-0.16*h)
  shadow.rotation.order='YXZ'
  shadow.rotation.set(-Math.PI/2,-0.6,0)
  shadow.scale.x=1.65
}
