import * as T from 'three'
import {kit,batch,texture,flat,mat} from './mesh.js'

import {cars} from './data.js'
const NAMES=['KAITO · SPORT','NORD · TOURING','VANDAL · GT','RIKA · R2','SORA · LUXE','BOREAL · W6','KESTREL · CUP','TAIGA · RS','VOLNA · 1600','FJORD · T4','MERIDIAN · GT4','LYNX · P6']
const ACCENTS=[0xff563e,0x68b8ff,0xd3a66e,0xffd12d,0xb885ff,0x40e1d0,0xffd12d,0xff6746,0xc5e463,0xffca4e,0xf6a469,0x72e4f2]
const FACES=['#12151b','#121720','#151719','#171813','#17151d','#10191b','#171813','#191510','#171e15','#151d29','#252019','#121f26']
const TRIM=[0x34363b,0x31404c,0x594a35,0x4c4527,0x473b50,0x2d4a47,0x494a36,0x584235,0x54664a,0x42546a,0x423e38,0x273b4b]
const prototypeDisplay=[.15,.92,-.313,.41]
const rpmAngle=value=>2.35-4.7*Math.max(0,Math.min(1,value))

function gaugeFace(id,redline,speedLimit){
  const max=Math.ceil(redline/1000)*1000
  const divisions=max/200
  const m=flat(0xffffff)
  m.map=texture(1024,512,(c)=>{
    c.fillStyle=FACES[id]
    c.fillRect(0,0,1024,512)
    const accent='#'+ACCENTS[id].toString(16).padStart(6,'0')
    for(let dial=0;dial<2;dial++){
      c.save();c.translate(256+512*dial,256);c.textAlign='center';c.textBaseline='middle'
      const count=dial?24:divisions
      for(let j=0;j<=count;j++){
        const ratio=j/count,a=rpmAngle(ratio),x=Math.sin(a),y=Math.cos(a)
        const large=j%(dial?4:5)===0,r=large?188:205
        c.strokeStyle=!dial&&ratio*max>=redline-500?'#ff3e38':'#e5e9f2'
        c.lineWidth=large?7:3
        c.beginPath();c.moveTo(-x*r,-y*r);c.lineTo(-x*224,-y*224);c.stroke()
        if(large){
          c.fillStyle=c.strokeStyle;c.font='bold 31px Arial'
          c.fillText(dial?String(Math.round(ratio*speedLimit)):String(Math.round(ratio*max/1000)),-x*155,-y*155)
        }
      }
      c.fillStyle='#c9d4db';c.font='bold 25px Arial'
      c.fillText(dial?'KM/H':'RPM ×1000',0,124)
      c.fillStyle=accent;c.font='bold 21px Arial';c.fillText(NAMES[id],0,165)
      c.restore()
    }
    // Scale-dependent redline window is printed on the dial so it matches this engine.
    c.fillStyle='#ff4240';c.font='bold 18px Arial';c.textAlign='center'
    c.fillText('SHIFT  '+(redline-500),256,478)
  })
  return m
}

function trackKilometres({track,index,x,z}){
  if(!track)return '0.00'
  const {samples,length}=track
  const p=samples[index]
  const fraction=T.MathUtils.clamp(((x-p.x)*p.dx+(z-p.z)*p.dz)/p.len2,0,1)
  const progress=(index+fraction)%samples.length/samples.length
  return (progress*length/1000).toFixed(2)
}

function auxiliaryDisplay(d,id){
  const sports=!!cars[id].discipline,rally=cars[id].discipline==='rally',prototype=id===11
  const [x,y,z,w]=id===3?[.215,.875,-.314,.39]:id===4?[.205,.87,-.314,.445]:prototype?prototypeDisplay:sports?[.222,.895,-.309,.436]:[.21,.87,-.314,.42]
  const material=flat(0xffffff)
  material.map=texture(384,128,()=>{})
  material.map.generateMipmaps=false
  material.map.minFilter=T.LinearFilter
  const c=material.map.image.getContext('2d')
  const accent='#'+ACCENTS[id].toString(16).padStart(6,'0')
  d.put(new T.PlaneGeometry(w,.161),material,x,y,z)
  let last=''
  return (car,engineRpm,speed)=>{
    const gear=car.gear<0?'R':car.gear||'N'
    const angle=Math.round(Math.abs(car.angle))
    const temp=Math.round(car.engine.temp)
    const rpm=Math.min(20,Math.round(engineRpm*20/cars[id].redline))
    const kph=Math.round(speed*3.6)
    const middle=rally?trackKilometres(car):Math.round(engineRpm/10)*10
    const key=(sports?[gear,kph,middle,temp,rpm]:[gear,angle,temp,rpm]).join('/')
    if(last===key)return
    last=key
    c.fillStyle='#0b1019';c.fillRect(0,0,384,128)
    c.fillStyle=accent;c.fillRect(0,0,prototype?75:85,prototype?8:128)
    c.fillStyle=prototype?accent:'#0b1019';c.textAlign='center';c.font='900 88px Arial'
    c.fillText(gear,42,96)
    for(let i=0;i<20;i++){
      c.fillStyle=i>=rpm?'#293141':i>=18?'#ff3e22':accent
      c.fillRect(102+i*14,12,10,19)
    }
    c.font='bold 17px Arial';c.fillStyle='#a5afc7'
    if(sports){
      c.fillText('КМ/Ч',144,62)
      c.fillText(rally?'ТРАССА КМ':'ОБ/МИН',241,62)
      c.fillText('ОЖ °C',335,62)
      c.fillStyle='#fff';c.font='bold 35px Arial'
      c.fillText(kph,144,106)
      c.fillText(middle,241,106)
      if(temp>112)c.fillStyle='#ff5941'
      c.fillText(temp,335,106)
    }else{
      c.fillText('УГОЛ ЗАНОСА',172,60);c.fillText('ОХЛАЖДЕНИЕ',309,60)
      c.fillStyle='#fff';c.font='bold 46px Arial'
      c.fillText(angle+'°',172,108)
      if(temp>112)c.fillStyle='#ff5941'
      c.fillText(temp+'°C',309,108)
    }
    material.map.needsUpdate=true
  }
}

export function cockpit(body,id=0){
  id=Math.max(0,Math.min(cars.length-1,id|0))
  const redline=cars[id].redline
  const gaugeMax=Math.ceil(redline/1000)*1000
  const speedLimit=id===8?200:id===10?300:240
  const prototype=id===11,sport=cars[id].discipline==='race'
  const interior=new T.Group()
  if(prototype){interior.position.set(0,.18,-.14);interior.scale.set(.9,.79,1)}
  body.add(interior)
  const dashboard=new T.Group(),wheel=new T.Group(),needles=[]
  const accentColor=ACCENTS[id]
  const black=mat(FACES[id],0.2,0.68)
  const trim=mat(TRIM[id],0.52,0.34)
  const accent=mat(accentColor,0.5,0.26),metal=mat(0xb9c0c6,0.7,0.33)
  const red=flat(0xff431d),amber=flat(0xffb120),green=flat(0x43f0ba)
  const d=kit(dashboard),w=kit(wheel)
  interior.add(dashboard,wheel)
  wheel.position.set(-0.36,0.822,-0.058)
  wheel.rotation.order='XYZ';wheel.rotation.x=-0.26
  if(id>=10){
    const r=prototype?.126:.145,h=prototype?.098:.114
    w.box(black,0,h,0,r*1.61,.031,.033,.014)
    w.box(black,0,-h,0,r*1.6,.035,.038,.016)
    for(const s of [-1,1]){
      w.box(black,s*r,0,0,.056,h*2,.054,.023)
      w.rod(trim,[s*r,-h*.64,-.016],[s*r,-h*.54,.097],.014)
      w.box(metal,s*r*.55,h*.29,-.027,.049,.10,.01,.004)
      w.cyl(s>0?green:amber,s*r*.57,h*.32,.019,.012,.014,14,'z')
    }
    w.box(accent,0,h+.016,0,.023,.004,.014)
  }else{
    const radius=id===3||id===8?.148:id===9?.169:.158
    w.put(new T.TorusGeometry(radius,.016,10,60),black)
    w.put(new T.TorusGeometry(radius,.017,10,6,.104),accent).rotation.z=Math.PI/2-.052
  }
  w.cyl(trim,0,0,0,0.047,0.029,30,'z')
  w.cyl(accent,0,0,0.018,0.028,0.012,30,'z')
  for(let i=0;i<8;i++)w.cyl(metal,0.038*Math.sin(i*Math.PI/4),0.038*Math.cos(i*Math.PI/4),0.016,0.0038,0.005,6,'z')
  if(id===1||id===4){
    for(let i=-1;i<=1;i++)w.box(trim,i*0.087,i?-0.012:-0.085,0,i?0.147:0.036,i?0.036:0.15,0.009,0.003).rotation.z=-i*0.14
  }else if(!prototype){
    for(let i=-1;i<=1;i++)w.rod(accent,[0,0,0],[i*0.105,i?0.055:-0.12,0],0.009,8)
    for(const s of [-1,1])w.box(black,s*0.118,-0.02,0,0.055,0.043,0.018,0.009)
  }
  batch(wheel)

  d.rod(black,[-0.36,0.755,-0.32],wheel.position.toArray(),0.046)
  d.box(black,0,0.739,-0.47,1.55,0.154,0.38,0.037)
  d.box(trim,0,0.716,-0.278,1.48,0.008,0.012)
  // Distinct dashboard architecture for the coupe, touring sedan, muscle car,
  // compact, luxury sedan and wagon, all kept inside the existing cabin shell.
  if(id===3){
    d.box(black,-0.36,0.818,-0.345,0.48,0.204,0.16,0.045)
    d.box(accent,-0.36,0.923,-0.344,0.28,0.012,0.018,0.005)
    d.box(black,0.215,0.875,-0.395,0.43,0.20,0.15,0.018)
  }else if(id===4){
    d.box(black,-0.36,0.818,-0.345,0.43,0.204,0.16,0.035)
    d.box(trim,0.205,0.87,-0.38,0.50,0.211,0.108,0.021)
    d.box(black,0.205,0.87,-0.323,0.47,0.183,0.012,0.006)
    d.box(accent,0.205,0.773,-0.311,0.25,0.012,0.006,0.003)
  }else if(id===5){
    d.box(black,-0.35,0.818,-0.345,0.48,0.204,0.16,0.035)
    d.box(black,0.21,0.87,-0.395,0.47,0.207,0.15,0.022)
    d.box(accent,0.21,0.778,-0.314,0.37,0.012,0.008,0.004)
  }else if(id>=8){
    if(prototype){
      const [x,y,z,width]=prototypeDisplay
      d.box(trim,x,y,z-.058,width+.052,.191,.104,.022)
      d.box(black,x,.815,z-.087,.23,.06,.065,.008)
      d.box(black,-.36,.802,-.35,.31,.123,.14,.026)
    }else{
      d.box(black,-.36,.827,-.348,.442,.205,.168,.026)
      d.box(trim,.222,.895,-.36,.48,.201,.094,.021)
    }
    if(sport&&!prototype)d.box(accent,-.36,.939,-.321,.27,.012,.028,.004)
    if(!sport){
      d.box(trim,.515,.747,-.227,.146,.11,.08,.019)
      for(const x of [.48,.54])d.cyl(x>.5?amber:green,x,.758,-.182,.014,.011,14,'z')
    }
  }else{
    d.box(black,-0.36,0.818,-0.345,0.412,0.212,0.158,0.035)
    if(id>=6)d.box(black,.222,.895,-.359,.47,.194,.092,.014)
    else d.box(accent,0.14,0.891,-0.335,0.36,0.018,0.035,0.008)
  }
  if(!prototype)d.put(new T.PlaneGeometry(0.365,0.1825),gaugeFace(id,redline,speedLimit),-0.36,0.818,-0.262)
  if(!prototype)for(const s of [-1,1]){
    const x=-0.36+s*0.09125
    d.put(new T.TorusGeometry(0.087,0.004,6,40),trim,x,0.818,-0.26)
    d.cyl(metal,x,0.818,-0.252,0.012,0.008,16,'z')
    const pivot=new T.Group();pivot.position.set(x,0.818,-0.256)
    kit(pivot).box(red,0,0.031,0,0.005,0.082,0.003);needles.push(pivot);interior.add(pivot)
  }
  for(const x of [-0.67,-0.056,0.056,0.665]){
    d.cyl(black,x,0.745,-0.25,0.049,0.075,24,'z')
    d.cyl(id===1||id===4?accent:trim,x,0.745,-0.213,0.049,0.02,24,'z')
    d.cyl(black,x,0.745,-0.201,0.043,0.012,24,'z')
    for(let i=-2;i<=2;i++)d.box(trim,x,0.745+i*0.012,-0.193,0.08,0.004,0.004)
  }
  // Sequential shift lights, with an explicit red cut-off lamp.
  const lamps=[]
  const shiftLights=new T.Group(),shiftKit=kit(shiftLights)
  for(let i=0;i<6;i++){
    const m=i===5?red:i>=3?amber:green
    const light=shiftKit.box(m,-0.36+(i-2.5)*0.051,0.972,-0.335,0.033,0.018,0.012,0.004)
    light.visible=false;lamps.push(light)
  }
  for(const side of [-1,1]){
    d.box(black,side*0.795,0.642,0.215,0.082,0.35,1.49)
    d.box(trim,side*0.752,0.783,0.216,0.016,0.038,1.21)
  }
  d.box(trim,0,0.593,-0.186,0.205,0.192,0.097,0.02)
  for(let row=0;row<2;row++)for(let col=0;col<5;col++){
    d.box(black,.17+col*.043,.66-row*.032,-.24,.033,.024,.016,.004)
    d.box(col===2&&row===0?red:metal,.17+col*.043,.66-row*.032,-.23,.012,.003,.002)
  }
  for(let i=-1;i<=1;i++)d.cyl(metal,0.054*i,0.646,-0.13,0.019,0.02,18,'z')
  if(id===1||id===4){
    d.box(trim,0.36,0.653,-0.25,0.32,0.018,0.23,0.014)
    for(let i=0;i<5;i++)d.box(accent,0.24+i*0.06,0.665,-0.25,0.022,0.006,0.07,0.003)
  }
  const display=id>=3?auxiliaryDisplay(d,id):null
  batch(dashboard)
  interior.add(shiftLights)
  display?.({gear:0,angle:0,engine:{temp:88}},950,0)
  return (steer,rpm,speed,car)=>{
    if(display&&car)display(car,rpm,speed)
    wheel.rotation.z=-steer*2.7
    if(!prototype){
      needles[0].rotation.z=rpmAngle(rpm/gaugeMax)
      needles[1].rotation.z=rpmAngle(speed*3.6/speedLimit)
    }
    const ratio=rpm/redline
    const count=rpm>=redline-500?6:Math.max(0,Math.min(5,Math.floor((ratio-0.55)*15)))
    for(let i=0;i<lamps.length;i++)lamps[i].visible=i<count
  }
}
