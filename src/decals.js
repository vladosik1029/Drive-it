import * as T from 'three'
import {mat,texture,kit} from './mesh.js'

export const headlightColors=[0xfffee5,0xa7ddff,0xffbc47,0xca9aff]

export function bonnetCarbon(){
  const carbon=mat(0x454954,.38,.32)
  carbon.map=texture(32,32,c=>{
    c.fillStyle='#565865';c.fillRect(0,0,32,32)
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      c.fillStyle=(i+j)%4<2?'#dedde1':'#9092a3'
      c.fillRect(i*8,j*8,7,7)
    }
  })
  carbon.map.wrapS=carbon.map.wrapT=T.RepeatWrapping
  carbon.map.repeat.set(28,30)
  return carbon
}

export function addGlow(root,style,L){
  const light=texture(256,512,(c,w,h)=>{
    const g=c.createRadialGradient(128,128,20,128,128,128)
    g.addColorStop(0,'#fff');g.addColorStop(.58,'#ffffffaa');g.addColorStop(1,'#ffffff00')
    c.scale(1,2);c.fillStyle=g;c.fillRect(0,0,w,h/2)
  })
  const m=new T.MeshBasicMaterial({map:light,color:style.accent,transparent:true,opacity:style.glow===1?.49:.97,depthWrite:false,blending:T.AdditiveBlending})
  const o=kit(root).put(new T.PlaneGeometry(4.5,2*L+3),m,0,.033,0)
  o.rotation.x=-Math.PI/2
  o.renderOrder=1
}

export function livery(c,w,h,s,style){
  const dark='#101219',light='#faf8eb',a=style.accent
  const path=(color,points)=>{
    c.fillStyle=color;c.beginPath()
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
    c.closePath();c.fill()
  }
  if(style.vinyl===2){
    path(dark,[[0,h],[355,210],[564,258],[974,0],[860,190],[1024,180],[811,h]])
    path(a,[[90,h],[474,276],[440,328],[956,51],[779,241],[990,207],[620,h]])
    path(light,[[522,289],[1000,0],[800,154]])
  }
  if(style.vinyl===3){
    c.fillStyle=dark;c.fillRect(0,175,w,98)
    c.fillStyle=a;c.fillRect(0,113,w,50);c.fillRect(0,288,w,14)
    for(const x of [515,650,785])path(a,[[x,338],[x+192,5],[x+302,5],[x+110,338]])
  }
  if(style.vinyl===4){
    for(let j=0;j<14;j++){
      c.beginPath()
      for(let x=0;x<=w;x+=5){
        const y=177+8.8*j+Math.sin(x*.007+j*.104)*93+Math.sin(x*.016+j*.21)*24
        c.lineTo(x,y)
      }
      c.lineWidth=j%4===0?10:4;c.strokeStyle=j<3?light:j<10?a:dark;c.stroke()
    }
  }
  if(style.vinyl===5){
    c.save();c.transform(1,0,-.52,1,160,0)
    for(let x=-1;x<14;x++)for(let y=0;y<5;y++){
      c.fillStyle=(x+y)%2?dark:y===4?a:light
      c.fillRect(x*81,y*78,81,78)
    }
    c.restore()
  }
  if(style.vinyl===6){
    for(let j=0;j<4;j++){
      c.strokeStyle=j===1?light:a;c.lineWidth=j===0?20:5
      c.beginPath();c.moveTo(0,h-67+j*14);c.lineTo(652,h-67+j*14);c.lineTo(896+j*11,12);c.stroke()
    }
  }
  if(style.vinyl===7){
    c.beginPath();c.arc(661,189,180,0,Math.PI*2);c.fillStyle=a;c.fill()
    for(let j=0;j<9;j++)c.clearRect(452,104+j*30,416,3+j*1.6)
    path(dark,[[0,h],[424,181],[506,231],[639,96],[774,242],[862,163],[1024,269],[1024,h]])
    path(light,[[538,206],[639,96],[719,182],[645,148],[623,174],[614,150]])
  }
  c.save()
  c.translate(239,169)
  if(s>0)c.scale(-1,1)
  c.fillStyle=dark;c.fillRect(-127,-95,254,182)
  c.fillStyle=a;c.fillRect(-127,71,254,16)
  c.textAlign='center';c.fillStyle=light;c.font='italic 900 128px Arial'
  c.fillText(style.number,0,36,224)
  c.restore()
}

// A single alpha-tested graphic is shared by all four rotating sidewalls.
export function tyrePrint(style){
  const ink=mat(style.lettering===1?'#e4e6df':style.accent,0,.75)
  ink.alphaTest=.42
  ink.map=texture(512,512,c=>{
    c.translate(256,256)
    c.fillStyle='#fff'
    c.textAlign='center'
    c.font='italic 900 20px Arial'
    const arc=(label,angle)=>{
      c.save()
      c.rotate(angle-.037*(label.length-1))
      for(const ch of label){
        c.fillText(ch,0,-227)
        c.rotate(.074)
      }
      c.restore()
    }
    for(const angle of [0,Math.PI]){
      arc('BROWSE DRIFT',angle)
      c.save()
      c.rotate(angle+Math.PI/2)
      for(let i=0;i<3;i++){c.fillRect(-18+12*i,-241,7,14)}
      c.restore()
    }
  })
  return ink
}
