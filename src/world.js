import * as T from 'three'
import {mat,flat,kit,batch,texture,dispose,geometry} from './mesh.js'
import {buildModel} from './model.js'
import {missingParts} from './frames.js'
import {clamp} from './physics.js'
import {configure} from './tuning.js'
import {cars} from './data.js'
import {pine,plant} from './forest.js'
import {Smoke,aimSun,prepareScene,prepareVehicle,presets,qualityName,setShadows} from './graphics.js'
import {airfield} from './airfield.js'
import {neonCity,cityReflections} from './neon.js'
import {coast} from './coast.js'
import {Rain} from './rain.js'
import {addPuddles} from './puddle-mesh.js'
import {DayCycle} from './day-cycle.js'
import {Windscreen} from './windscreen.js'
import {headlightColors} from './decals.js'
import {rallyTerrain,rallyScenery,harbourScenery,solarScenery} from './course-scenery.js'
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
function sky(menu,id=0,wet=false,cycle=false){
  const rand=random(344)
  const map=texture(menu?2560:4096,menu?1440:1536,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h*0.57)
    const night=!menu&&id===4
    const colors=wet&&!night?['#172938','#455868','#677e96','#a1b3c9','#839ba5']:menu?['#373745','#904c49','#ed6441','#ffa26a','#ffd292']:[
      ['#597caa','#89aecf','#b7d4e4','#f8e6c6','#ffe8cb'],
      ['#332f57','#864567','#e16f55','#fda463','#ffc385'],
      ['#415266','#7796a7','#aac3c9','#efe2ce','#edd7b8'],
      ['#364f83','#6c9dcb','#a1cce3','#dbedf2','#fff7db'],
      ['#080e28','#141c43','#332856','#6c4273','#372643'],
      ['#174e85','#397fac','#76b9ce','#aedce0','#fff0c1'],
      ['#64788a','#9baeb7','#c9d4cf','#e9dfc8','#f4e3c4'],
      ['#697d75','#9fb3a1','#c4cdb6','#e1dfc4','#f0e2c6'],
      ['#446d88','#7399ab','#9fbdbf','#ece3c8','#f0dbc1'],
      ['#5b819e','#86a6b1','#bfc1b2','#f6d2a7','#fee5c3'],
      ['#3b79a5','#73a3c6','#a8c9dd','#dce9e9','#fff1d2'],
      ['#4c81a1','#7ca8be','#b2cad1','#e9dbc6','#ffe5c0'],
    ][id]||['#64788a','#9baeb7','#c9d4cf','#e9dfc8','#f4e3c4']
    colors.forEach((v,i)=>g.addColorStop(i/4,v))
    c.fillStyle=g;c.fillRect(0,0,w,h)
    const x0=menu?w*0.693:w*0.32,y0=menu?h*0.354:h*(night?0.36:id>2?0.343:0.412),r=menu?h*0.158:h*(night?0.014:id>2?0.024:0.043)
    const light=c.createRadialGradient(x0,y0,r*0.8,x0,y0,r*2.7)
    light.addColorStop(0,night?'#beaaffb0':'#ffb05fb0');light.addColorStop(1,night?'#aaaaff00':'#ff854200')
    if(!wet&&!cycle){c.fillStyle=light;c.fillRect(0,0,w,h)}
    c.fillStyle=menu?'#ffebc1':night?'#d1e0ff':'#fff9e6'
    if(!wet&&!cycle){c.beginPath();c.ellipse(x0,y0,r*(menu?1:w/(2*h)),r,0,0,Math.PI*2);c.fill()}
    if(night)for(let i=0;i<900;i++){
      c.fillStyle=rand()<0.5?'#ffffff52':'#fbdaff8b'
      c.fillRect(rand()*w,rand()*h*0.44,rand()*2+0.5,1.5)
    }
    for(let i=0;i<(night?0:120);i++){
      const x=rand()*w,y=rand()*h*0.45
      c.fillStyle=rand()<0.5?'#ffdbb017':'#4a254919'
      c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*380+5,y-2);c.lineTo(x+rand()*50,y+rand()**3*12);c.fill()
    }
    for(let j=0;j<4;j++){
      const base=menu?h*(0.412+j*0.053):h*(0.478+j*0.019)
      c.fillStyle=menu?['#b96052','#88434a','#55343e','#302733'][j]:night?'#221f3d':['#9494a4','#7d8290','#626c7c','#424758'][j]
      c.beginPath();c.moveTo(0,h)
      let offset=0,firstY
      for(let x=0;x<=w+8;x+=4){
        offset=offset*0.96+(rand()-0.5)*7
        const wave=Math.sin(x*0.009+j*8)*14+Math.cos(x*0.024)*5+Math.sin(x*0.004-j*3)*31
        const y=base+offset+wave*(id===2?1.5:menu?1:0.54)-(menu?Math.max(0,x/w-0.77)*620:0)
        if(!x)firstY=y
        const blend=menu?0:clamp((x-w+210)/210,0,1)
        c.lineTo(x,y+(firstY-y)*blend*blend*(3-2*blend))
      }
      c.lineTo(w,h);c.fill()
    }
    if(!menu)return
    for(let j=0;j<2;j++){
      for(let x=0;x<w;){
        const bw=rand()*46+12,y=h*(0.553+j*0.025)-rand()**2*142
        c.fillStyle=j?'#342936':'#623742'
        c.fillRect(x,y,bw,350)
        c.fillRect(x+4,y-8,bw/2,10)
        if(rand()<0.3)c.fillRect(x+9,y-38,2,47)
        for(let k=0;k<8;k++)for(let l=0;l<4;l++){
          if(rand()<0.34){c.fillStyle='#ffbc7866';c.fillRect(x+l*bw/5+4,y+k*12+6,3,3)}
        }
        x+=bw+3
      }
    }
    c.fillStyle='#211e28';c.strokeStyle='#211e28'
    const poles=[[0.235,0.252,0.8],[0.337,0.369,0.5],[0.4,0.429,0.32],[0.45,0.461,0.25],[0.943,0.214,0.96],[0.856,0.339,0.59],[0.803,0.396,0.38]]
    for(const [i,[fx,fy,scale]] of poles.entries()){
      const x=w*fx,y=fy*h
      c.fillRect(x,y,13*scale,500)
      for(let k=1;k<=3;k++){
        c.fillRect(x-64*scale,y+40*scale*k,136*scale,7*scale)
        for(const d of [-53,48]){
          c.fillRect(x+d*scale,y+(40*k-15)*scale,9*scale,17*scale)
          if(i===3||i===6)continue
          const [px,py,ps]=poles[i+1]
          c.lineWidth=scale*2
          c.beginPath();c.moveTo(x+d*scale,y+(40*k-11)*scale)
          c.quadraticCurveTo((x+w*px)/2,(y+h*py)/2+scale*(145+k*24),w*px+d*ps,h*py+(40*k-11)*ps);c.stroke()
          if(i===4){
            c.beginPath();c.moveTo(x+d*scale,y+(40*k-11)*scale)
            c.quadraticCurveTo(x+123,y+100+k*45,w+120,y-128+k*28);c.stroke()
          }
        }
      }
    }
    for(let i=0;i<15;i++){
      const x=w*(0.4+rand()*0.32),y=h*(0.12+rand()*0.19)
      c.beginPath();c.moveTo(x-7,y-3);c.lineTo(x,y);c.lineTo(x+5,y-4);c.stroke()
    }
    c.fillRect(0,h*0.564,w,h*0.5)
    for(let i=0;i<25;i++){
      c.fillRect(i*w/24,h*0.504,4,125)
    }
    for(let j=0;j<3;j++)c.fillRect(0,h*0.508+j*20,w,2)
  })
  if(!menu){map.wrapS=T.RepeatWrapping;map.mapping=T.EquirectangularReflectionMapping}
  return map
}
function environment(){
  const env=texture(1024,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    for(const [n,col] of [[0,'#241f26'],[0.43,'#4e4248'],[0.48,'#292632'],[0.5,'#ffb484'],[0.56,'#fff0d6'],[0.62,'#ffc399'],[0.78,'#8390a7'],[1,'#f8faff']])g.addColorStop(n,col)
    c.fillStyle=g;c.fillRect(0,0,w,h)
    c.fillStyle='#fff'
    c.fillRect(18,307,275,26);c.fillRect(496,328,427,56)
    c.fillStyle='#342e3c';c.fillRect(250,220,155,64);c.fillRect(647,180,92,107)
  })
  env.mapping=T.EquirectangularReflectionMapping
  return env
}
let asphaltSource
function asphalt(){
  if(asphaltSource)return asphaltSource.clone()
  const t=texture(1024,1024,(c,w,h)=>{
    const rand=random(807)
    const p=c.createImageData(w,h)
    for(let j=0;j<p.data.length;j+=4){
      // Fine aggregate over a gently mottled binder makes the road read as
      // bituminous stone instead of a flat grey bitmap.
      const grain=(rand()-0.5)*25, binder=rand()*22+94+rand()**18*51
      const k=Math.max(42,Math.min(190,binder+grain))
      p.data.set([k,k,k+4,255],j)
    }
    c.putImageData(p,0,0)
    // Faded aggregate exposed by traffic, in small clustered chips.
    for(let j=0;j<11000;j++){
      const x=rand()*w,y=rand()*h,r=0.25+rand()*1.05
      c.fillStyle=rand()<0.54?'#39394155':'#d0c9bd42'
      c.fillRect(x,y,r,r*0.8)
    }
    // Sealed utility cuts and patched repairs sit nearly flush with the road.
    for(let i=0;i<33;i++){
      const x=rand()*w,y=rand()*h,l=28+rand()*150,hh=5+rand()*25
      c.save();c.translate(x,y);c.rotate((rand()-0.5)*0.38)
      c.fillStyle=i%3?'#5e5c6348':'#d4c8b32e'
      c.beginPath();c.roundRect(-l/2,-hh/2,l,hh,2+rand()*4);c.fill()
      c.strokeStyle='#28283148';c.lineWidth=1+rand()*2
      c.beginPath();c.moveTo(-l/2+rand()*10,0);c.lineTo(l/2-rand()*10,(rand()-0.5)*3);c.stroke()
      c.restore()
    }
    // Hairline cracks, with branching edges and a softer sealed edge.
    for(let i=0;i<36;i++){
      let x=rand()*w,y=rand()*h
      c.strokeStyle='#25242c38';c.lineWidth=1+rand()*1.2;c.beginPath();c.moveTo(x,y)
      for(let j=0;j<9+rand()*12;j++){
        c.lineTo(x+=(rand()-0.56)*18,y+=(rand()-0.38)*8)
        if(j>2&&rand()<0.12){c.moveTo(x,y);c.lineTo(x+(rand()-0.5)*13,y+rand()*11);c.moveTo(x,y)}
      }
      c.stroke()
    }
  })
  t.wrapS=t.wrapT=T.RepeatWrapping
  asphaltSource=t
  return t
}
function vapour(){
  const rand=random(228)
  return texture(256,256,c=>{
    for(let i=0;i<96;i++){
      const a=i*2.4,r=Math.sqrt(rand())*79,x=128+Math.cos(a)*r,y=128+Math.sin(a)*r
      const size=19+rand()*(97-r*0.83)
      const g=c.createRadialGradient(x,y,0,x,y,size)
      g.addColorStop(0,'rgba(255,255,255,'+(0.26-r*0.0016)+')')
      g.addColorStop(1,'#ffffff00')
      c.fillStyle=g
      c.fillRect(x-size,y-size,size*2,size*2)
    }
  })
}
function radial(){
  return texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#ffffffff');g.addColorStop(0.55,'#ffffff99');g.addColorStop(1,'#ffffff00')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
}
function showroom(group){
  const {put,box}=kit(group)
  const road=mat(0x716e78,0.25,0.62)
  road.map=asphalt()
  road.map.repeat.set(10,10)
  put(new T.PlaneGeometry(34,34),road).rotation.x=-Math.PI/2
  const stripe=mat(0xdac6a7,0.1,0.8)
  for(const z of [-3.6,3.8])box(stripe,-0.3,0.001,z,12,0.002,0.096)
  const mark=mat(0x24212a,0,1)
  for(const d of [4.1,4.35,5.75,6]){
    const f=put(new T.RingGeometry(d,d+0.12,112),mark,-6,0.003,2.2)
    f.rotation.x=-Math.PI/2
  }
  const rail=mat(0x262632,0.45,0.66)
  for(let i=0;i<38;i++){
    const x=-14+i*0.6
    box(rail,4,0.32,x,0.074,0.66,0.056)
    box(rail,x,0.32,5,0.056,0.66,0.074)
  }
  for(let y of [0.26,0.52]){
    box(rail,4,y,0,0.08,0.155,30)
    box(rail,0,y,5,30,0.155,0.08)
  }
  batch(group)
}
export function landscape(group,track){
  const {put,box,cyl}=kit(group),rand=random(8444)
  const gravel=track.surface==='gravel'
  const stage=track.stage, harbour=track.decor==='harbour', solar=track.decor==='solar'
  const pits=track.decor==='pits'
  const road=gravel?mat(0xffffff,0,0.98):track.id===4?mat(0x767c99,0.24,0.42):mat(0x98969e,0.07,0.82)
  group.userData.asphalt=road
  road.map=gravel?texture(512,512,(c,w,h)=>{
    const stone=random(807)
    const canyon=track.decor==='canyon'
    c.fillStyle=canyon?'#bc906b':'#9e8263';c.fillRect(0,0,w,h)
    const palette=canyon?['#dbb789','#c69b76','#a9775e','#94765a','#c8a07e','#d2aa84']:
      ['#c8af8d','#bda17e','#8d755c','#77624e','#b6a48b','#d0b592']
    for(let i=0;i<14000;i++){
      c.fillStyle=palette[Math.floor(stone()*palette.length)]
      const size=0.5+stone()**3*3
      c.fillRect(stone()*w,stone()*h,size,size*0.68)
    }
  }):asphalt()
  road.map.wrapS=road.map.wrapT=T.RepeatWrapping
  const base=mat(gravel?0x536047:([0xa9ad79,0x807b87,0x8b9a6f,0xb7b393,0x484755,0xcbb288,0x777d67,0x566044][track.id]??
    (harbour?0xaaa79a:solar?0xc2ac84:0x777d67)))
  base.map=asphalt()
  base.map.repeat.set(78,78)
  const terrain=stage?rallyTerrain(group,track,base.map):null
  if(terrain)group.userData.terrain=terrain
  else put(new T.PlaneGeometry(1600,1600),base,track.coastX===undefined?0:track.coastX-800,-0.08,0).rotation.x=-Math.PI/2
  const line=track.samples,n=line.length,half=track.width/2
  const white=mat(0xf4eee2),red=mat(harbour?0x1c8bba:solar?0xda8b39:0xef3d24),metal=mat(0x88868b),dark=mat(0x272838),rubber=mat(0x2d2c34)
  const rows=(material,sections,filter=()=>true)=>{
    const pos=[],uv=[],idx=[],w=sections.length
    for(let j=0;j<=n;j++){
      const p=line[j%n]
      for(const [i,[d,h]] of sections.entries()){
        const x=p.x+p.rx*d,z=p.z+p.rz*d
        pos.push(x,typeof h==='function'?h(x,z):(p.y??0)+h,z)
        uv.push(d/6,j/3)
        const k=j*w+i
        if(j&&i&&filter(j))idx.push(k-w-1,k-w,k,k-w-1,k,k-1)
      }
    }
    put(geometry(pos,uv,idx),material)
  }
  rows(road,[[-half,0],[half,0]])
  if(gravel){
    const berm=mat(terrain?.edge??0x97805f,0,1)
    berm.map=road.map
    const rut=mat(0x8e7c68,0,1)
    rut.map=road.map
    rut.transparent=true;rut.opacity=0.46;rut.depthWrite=false
    const edge=mat(terrain?.edge??0x82795c,0,1)
    edge.map=road.map
    for(const s of [-1,1]){
      rows(berm,[[s*(half+1.6),-0.065],[s*(half+0.35),0.025],[s*(half-0.45),0.006]])
      const shoulder=[[s*(half+2.35),-0.075],[s*(half+1.6),-0.065],[s*(half+0.35),0.013]]
      if(terrain)shoulder.unshift([s*(half+5.25),(x,z)=>terrain.heightAt(x,z)+.018])
      rows(edge,shoulder)
    }
    for(const axle of [-0.88,0.88]){
      const strips=[...line,line[0]].map((p,j)=>{
        const cycle=j/n*2*Math.PI
        const wander=0.82*Math.sin(cycle*12)+0.4*Math.cos(cycle*5)
        const width=0.27+0.11*Math.sin(cycle*15)
        return [-width,width].map(d=>{
          const offset=axle+wander+d
          return [p.x+p.rx*offset,(p.y??0)+0.005,p.z+p.rz*offset]
        })
      })
      kit(group).strip(rut,strips)
    }
  }else for(const s of [-1,1]){
    const d=s*half
    rows(white,[[d-s*1.03,0.009],[d-s*1.16,0.009]])
    rows(white,[[d,0.038],[d-s*0.50,0.038],[d-s*0.78,0.002]])
    rows(red,[[d,0.04],[d-s*0.50,0.04],[d-s*0.78,0.004]],j=>j%2)
    rows(metal,[[d,-0.1],[d,0.75],[d+s*0.37,0.79],[d+s*0.37,-0.1]])
    rows(dark,[[d-s*0.015,0.1],[d-s*0.015,0.31]])
    rows(red,[[d-s*0.02,0.36],[d-s*0.02,0.68]],j=>j%6<3)
    for(const r of [0.07,0.14,0.22]){
      const marks=[...line,line[0]].map((p,j)=>{
        const cycle=j/n*2*Math.PI
        const offset=s*0.81+Math.sin(cycle*Math.round(n/72)+r*4)*half*0.34+Math.sin(cycle*Math.round(n/194))*half*0.21
        return [0,0.145].map(w=>[p.x+p.rx*(offset+w),0.007+r*0.005,p.z+p.rz*(offset+w)])
      })
      kit(group).strip(rubber,marks)
    }
  }
  const sign=flat(0xffffff)
  sign.side=T.FrontSide
  sign.map=texture(1024,128,(c,w,h)=>{
    c.fillStyle='#171822';c.fillRect(0,0,w,h)
    c.fillStyle='#ff4627';c.font='italic 1000 100px Arial';c.fillText('///',56,99);c.fillText('///',868,99)
    c.fillStyle='white';c.textAlign='center';c.fillText('BROWSE DRIFT',512,99)
  })
  const chevron=flat(0xffffff)
  chevron.map=texture(512,96,(c,w,h)=>{
    c.fillStyle='#24232b';c.fillRect(0,0,w,h)
    c.strokeStyle='#ffae3c';c.lineWidth=20
    for(let i=0;i<7;i++){
      c.beginPath();c.moveTo(i*72+14,6);c.lineTo(i*72+53,48);c.lineTo(i*72+14,90);c.stroke()
    }
  })
  const treetops=(gravel&&track.decor!=='canyon')||[0,2,5].includes(track.id)?[pine(723),pine(3697),pine(501)]:[]
  const containers=track.id!==1?[]:[0xc7402a,0x416578,0xd18c3b].map(col=>{
    const m=mat(col)
    m.map=texture(512,128,(c,w,h)=>{
      c.fillStyle='#eee';c.fillRect(0,0,w,h)
      for(let x=0;x<w;x+=16){
        c.fillStyle='#999';c.fillRect(x,3,7,122)
        c.fillStyle='#555';c.fillRect(x,3,2,122)
      }
      c.strokeStyle='#777';c.lineWidth=7;c.strokeRect(0,0,w,h)
      c.fillStyle='#fff';c.font='900 22px Arial';c.fillText('09  //  CARGO',24,44)
    })
    return m
  })
  const windows=mat(0x787e89)
  if(track.id<2)windows.map=texture(256,512,(c,w,h)=>{
    c.fillStyle='#adaeb7';c.fillRect(0,0,w,h)
    for(let i=0;i<10;i++)for(let j=0;j<20;j++){
      c.fillStyle=rand()<0.1?'#ffe9be':'#525368'
      c.fillRect(i*25+5,j*25+4,18,14)
    }
  })
  const shade=flat(0x101223)
  shade.transparent=true
  shade.depthWrite=false
  shade.opacity=0.31
  const start=line[harbour||solar?0:15]
  if(!gravel)for(let i=0;i<32;i++)for(let j=0;j<2;j++){
    const d=(i-15.5)*track.width/32,u=(j-0.5)*track.width/32
    box((j+i)%2?white:dark,start.x+start.rx*d-start.rz*u,0.017,start.z+start.rz*d+start.rx*u,track.width/32,0.012,track.width/32).rotation.y=-start.yaw
  }
  const outside=(x,z,r)=>!line.some(p=>(x-p.x)**2+(z-p.z)**2<(half+r)**2)
  for(let i=0;i<n;i+=5){
    const p=line[i],s=i%2?1:-1
    if(i%30===0&&track.id<3){
      const x=p.x+p.rx*(half+0.64)*s,z=p.z+p.rz*(half+0.64)*s
      cyl(dark,x,3.45,z,0.079,6.9,8,'y')
      box(metal,x,6.83,z,0.65,0.19,1.3).rotation.y=-p.yaw
      box(white,x,6.71,z,0.58,0.09,1.2).rotation.y=-p.yaw
    }
    if(!gravel&&(i===(harbour||solar?0:15)||track.id<3&&i%125===15)&&i<n-20){
      const board=put(new T.PlaneGeometry(track.width+1,2),sign,p.x,6.7,p.z)
      board.rotation.y=-p.yaw
      const reverse=put(new T.PlaneGeometry(track.width+1,2),sign,p.x,6.7,p.z)
      reverse.rotation.y=Math.PI-p.yaw
      for(const k of [-1,1])box(dark,p.x+p.rx*(half+0.5)*k,3.8,p.z+p.rz*(half+0.5)*k,0.32,7.6,0.32)
    }
    for(const k of [-1,1]){
      const d=(half+2)*k,x=p.x+p.rx*d,z=p.z+p.rz*d
      if(i%(track.id<3?20:10)===0){
        const turn=line[(i+7)%n]
        const sharp=k*(p.rx*turn.rz-p.rz*turn.rx)<-0.21
        if(track.id>=3&&(!sharp||!outside(x,z,1.2)))continue
        const y=p.y??0
        const banner=put(new T.PlaneGeometry(gravel?5:8,gravel?0.76:1.15),sharp?chevron:sign,x,y+(gravel?0.88:1.36),z)
        banner.rotation.y=-p.yaw-k*(track.id>=3?1.21:Math.PI/2)
        if(sharp&&k>0)banner.scale.x=-1
        for(const a of gravel?[-1.85,1.85]:[-3,3]){
          const bx=x+Math.cos(banner.rotation.y)*a,bz=z-Math.sin(banner.rotation.y)*a
          const floor=terrain?.heightAt(bx,bz)??0
          box(dark,bx,(floor+y+.82)/2,bz,0.098,Math.max(.15,y+.82-floor),0.098)
        }
      }
    }
  }
  if(track.id===3)airfield(group,track,shade,outside)
  if(track.id===4)neonCity(group,track,rand,outside)
  if(track.id===5)coast(group,track,rand,outside,treetops,shade)
  if(terrain)rallyScenery(group,track,terrain,rand,treetops,shade,outside)
  if(harbour)harbourScenery(group,track,rand)
  if(solar)solarScenery(group,track,rand,outside)
  if(gravel){
    const post=mat(0xdfd5bd),reflector=mat(0xe4a44d)
    for(let i=0;i<n;i+=9)for(const side of [-1,1]){
      const p=line[i],d=side*(half+0.82),x=p.x+p.rx*d,z=p.z+p.rz*d
      if(!outside(x,z,0.3))continue
      const y=p.y??0
      box(post,x,y+0.34,z,0.11,0.68,0.14)
      box(reflector,x,y+0.61,z,0.12,0.1,0.15)
    }
    if(!stage){
      for(let i=0;i<1050;i++){
        const p=line[Math.floor(rand()*n)],side=i%2?1:-1
        const radius=1.2+rand()*2.2,h=5+rand()*12
        const d=(half+5+rand()**1.25*77)*side
        const x=p.x+p.rx*d,z=p.z+p.rz*d
        if(outside(x,z,radius+2.1))plant(put,treetops[i%treetops.length],shade,x,z,radius,h,i*2.39)
      }
      for(const side of [-1,1]){
        const x=side*6.4
        box(dark,x,0.98,-27,0.13,1.96,0.14)
        box(white,x,1.51,-27,1.18,0.56,0.08)
        box(reflector,x,1.51,-26.95,0.83,0.34,0.04)
      }
    }
  }
  if(pits){
    const concrete=mat(0x989ca1),facade=mat(0xd1d4d4),glass=mat(0x324657,0.35,0.28)
    const lane=mat(0x595b60,0.04,0.92),blue=mat(0x376f9d),seat=mat(0xaf3732),roof=mat(0x414a55,0.25,0.48)
    const laneBlock=box(lane,21,-0.047,-72,23,0.04,153)
    laneBlock.receiveShadow=true
    for(const x of [11.2,19.5])box(white,x,-0.018,-72,0.13,0.009,150)
    for(let i=0;i<25;i++)box(white,15.2,-0.018,-3-i*5.7,0.13,0.009,2.4)
    box(concrete,9.95,0.31,-72,0.55,0.73,145)
    for(let i=0;i<25;i++)box(metal,9.95,0.98,-3-i*5.7,0.13,0.77,0.13)
    box(metal,9.95,1.24,-72,0.09,0.07,145)
    box(facade,30,1.95,-72,14,4,91)
    box(roof,30,4.05,-72,15.5,0.45,93)
    box(red,22.17,3.61,-72,0.12,0.55,91)
    box(glass,30,4.86,-72,13.7,1.43,88)
    box(roof,30,5.67,-72,15.9,0.23,91)
    for(let i=0;i<10;i++){
      const z=-31.5-i*9
      box(roof,22.93,1.42,z,0.15,2.75,7.35)
      for(let j=1;j<=6;j++)box(metal,22.847,j*0.37,z,0.015,0.03,7.35)
      box(white,20,-0.016,z-4.1,4,0.009,0.09)
    }
    const pitSign=flat(0xffffff)
    pitSign.map=texture(768,96,(c,w,h)=>{
      c.fillStyle='#252d36';c.fillRect(0,0,w,h)
      c.fillStyle='#fff';c.font='900 57px Arial';c.fillText('СЕВЕРНЫЙ   /   ПИТ-ЛЕЙН',33,69)
    })
    put(new T.PlaneGeometry(27,3.375),pitSign,22.01,6.8,-73).rotation.y=-Math.PI/2
    for(let i=0;i<3;i++){
      const z=-25-i*44
      for(let j=0;j<7;j++){
        const x=-15.3-j*1.17,y=0.51+j*0.46
        box(concrete,x,y/2,z,1.18,y,35)
        for(let k=0;k<31;k++){
          if(k%10===0)continue
          box(j%4<=1?blue:seat,x,y+0.27,z-16.3+k*1.08,0.48,0.38,0.63)
        }
      }
      for(const d of [-16,0,16]){
        box(metal,-23.9,3.62,z+d,0.18,7.24,0.18)
        box(metal,-14.5,3.62,z+d,0.18,7.24,0.18)
      }
      box(roof,-19.2,7.12,z,12.4,0.23,37)
      box(blue,-12.99,7.05,z,0.11,0.38,37)
    }
  }
  if(track.id<3)for(let i=0;i<(track.id===1?260:1050);i++){
    const x=rand()*570-179,z=rand()*560-274
    if(!outside(x,z,track.id===1?10:4))continue
    if(track.id===1){
      for(let k=0;k<1+rand()*3;k++)box(containers[Math.floor(rand()*3)],x,k*2.8+1.4,z,11,2.79,3)
      box(shade,x-1,-0.062,z-1,12,0.001,4)
    }else{
      const h=4+rand()*(track.id===2?13:7)
      const radius=1.5+rand()*1.7
      plant(put,treetops[i%3],shade,x,z,radius,h,i*2.4)
    }
  }
  if(track.id===2){
    // Two closed, irregular ridgelines beyond the playable area.
    for(let k=0;k<2;k++){
      const ridge=mat(k?0x46525b:0x394340)
      const pos=[],uv=[],idx=[],segments=384
      const heights=Array.from({length:segments},(_,i)=>{
        const a=i/segments*2*Math.PI+2*k
        return (1.3+0.29*Math.sin(5*a)+0.23*Math.sin(11*a)+0.12*Math.cos(23*a)+0.09*Math.sin(43*a)+rand()*0.13)*(k?61:27)
      })
      for(let j=0;j<=6;j++)for(let i=0;i<=segments;i++){
        const a=i/segments*2*Math.PI,k0=pos.length/3
        const r=249+k*42+j*8+9*Math.sin(a*19+0.21*j)+rand()*5
        const h=heights[i%segments]
        pos.push(100+Math.cos(a)*r,j===0?-3:h*(j/6)**0.86,15+Math.sin(a)*r)
        uv.push(i/segments,j/6)
        if(i&&j)idx.push(k0-segments-2,k0-segments-1,k0,k0-segments-2,k0,k0-1)
      }
      put(geometry(pos,uv,idx),ridge)
    }
  }else if(track.id<2)for(let i=0;i<94;i++){
    const a=rand()*Math.PI*2,x=100+Math.cos(a)*360,z=Math.sin(a)*360,h=30+rand()*100
    box(windows,x,0,z,24,h,21)
  }
  batch(group)
}
// Rotate the complete car about its centre of gravity. Loose parts have
// their own world transforms and the contact shadow stays on the road.
function overturn(root,body,grade,roll,height,cg,offset){
  root.position.y+=height+cg
  root.rotation.x=grade
  root.rotation.z=roll
  root.translateY(-cg)
  body.rotation.z=0
  body.rotation.x-=grade
  body.position.set(0,offset,0)
}
export class World{
  constructor(canvas,quality='standard'){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
    this.scene=new T.Scene()
    this.camera=new T.PerspectiveCamera(54,1,0.055,700)
    this.scene.environment=this.dayEnvironment=environment()
    this.scene.environmentIntensity=1.05
    this.ambient=new T.HemisphereLight(0xfff6f2,0x997e89,1.24)
    this.scene.add(this.ambient)
    this.sun=new T.DirectionalLight(0xffdfbe,3.3)
    this.sunVector=new T.Vector3(24,28,20)
    this.scene.add(this.sun,this.sun.target)
    this.homeSky=sky(true)
    this.home=new T.Group()
    showroom(this.home)
    prepareScene(this.home)
    this.scene.add(this.home)
    this.contact=new T.Group()
    this.scene.add(this.contact)
    const map=radial()
    for(const [w,d,y,opacity] of [[3.5,6.3,0.016,0.9],[2.5,5.6,0.021,1],[2.3,5.3,0.026,1]]){
      const shadow=kit(this.contact).put(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({color:0x05040a,map,opacity,transparent:true,depthWrite:false}),0,y,0)
      shadow.rotation.x=-Math.PI/2
    }
    this.smoke=new Smoke(this.scene,vapour())
    this.beam=new T.SpotLight(0xfff4cd,74,34,0.46,0.64,1.25)
    this.beam.visible=false
    this.scene.add(this.beam,this.beam.target)
    this.marks=new T.Group()
    this.scene.add(this.marks)
    this.skids=new T.InstancedMesh(new T.PlaneGeometry(0.218,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x211e23}),1600)
    this.skids.frustumCulled=false
    this.marks.add(this.skids)
    this.tmp=new T.Object3D()
    this.angle=0.93
    this.track=null
    this.quality(quality)
  }
  quality(mode){
    this.qualityKey=qualityName(mode)
    this.graphics=presets[qualityName(mode)]
    setShadows(this)
    this.smoke.clear()
    this.resize()
  }
  resize(){
    const a=innerWidth/innerHeight
    this.camera.aspect=a
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio*this.graphics.resolution,1.65,this.graphics.maxWidth/innerWidth))
    this.renderer.setSize(innerWidth,innerHeight,false)
    this.homeSky.repeat.set(Math.min(1,a/1.7778),1)
    this.homeSky.offset.x=0.65*(1-this.homeSky.repeat.x)
  }
  select(id,style){
    if(this.model){
      this.model.restore()
      this.model.loose.removeFromParent()
      dispose(this.model.root)
    }
    this.model=buildModel(id,style)
    prepareVehicle(this.model)
    this.scene.add(this.model.root,this.model.loose)
    this.dented=false
  }
  clearPeer(){
    if(!this.partner)return
    dispose(this.partner.root)
    this.partner.shadow.removeFromParent()
    this.partner=null
  }
  showPeer(id,p,style,onRails=false){
    if(this.partner?.id!==id){
      this.clearPeer()
      const model=buildModel(id,style)
      prepareVehicle(model)
      model.engineBay.visible=false
      const shadow=this.contact.clone()
      this.partner={...model,id,shadow}
      this.scene.add(model.root,shadow)
    }
    const {root,body,shadow,wheels,spec}=this.partner
    this.partner.smoke=p[8]&&!p[9]
    let elevation=0,grade=0,frontHeight=0,rearHeight=0
    if(this.track?.hasTerrain){
      const {track}=this,s=Math.sin(p[2]),c=Math.cos(p[2])
      const jump=Math.hypot(p[0]-root.position.x,p[1]-root.position.z)>18
      const near=track.nearest(p[0],p[1],jump?null:this.partner.index??null)
      this.partner.index=near.i
      const sample=long=>{
        const n=track.nearest(p[0]+s*long,p[1]-c*long,near.i)
        return track.heightAt(n.i,n.t)
      }
      frontHeight=sample(spec.base*(1-spec.front))
      rearHeight=sample(-spec.base*spec.front)
      elevation=frontHeight*spec.front+rearHeight*(1-spec.front)
      grade=Math.atan2(frontHeight-rearHeight,spec.base)
    }
    root.position.set(p[0],elevation,p[1])
    root.rotation.set(0,-p[2],0,'YXZ')
    shadow.position.copy(root.position)
    shadow.rotation.copy(root.rotation)
    shadow.rotation.x=grade
    body.rotation.z=p[3]
    body.rotation.x=grade+p[4]
    body.position.set(p[3]*0.27,p[5],-p[4]*0.22)
    if(p.length===31)overturn(root,body,grade,p[26],p[5]-p[28],p[27],p[28])
    this.partner.setWingAngle(p.length>=28?p.at(-2):0)
    const mask=p.length>=28?p.at(-1):0
    if(this.partner.mask!==mask){
      this.partner.showDamage(missingParts(mask))
      this.partner.mask=mask
    }
    this.partner.rearLights(p[6],this.track?.id===4||!!this.rain)
    for(let i=0;i<4;i++){
      const {steer,strut,wheel}=wheels[i],j=i*4+10
      steer.rotation.y=-p[j]
      steer.rotation.z=p[j+1]
      const lift=p[j+2]+(onRails?(i<2?frontHeight:rearHeight)-elevation:0)
      steer.position.y=0.342+lift
      strut.position.y=0.31+lift
      wheel.rotation.x=-p[j+3]
    }
    this.partner.syncSuspension?.()
  }
  menu(id,style){
    this.dayCycle?.stop()
    this.dayCycle=null
    this.windscreen?.dispose();this.windscreen=null
    this.rain?.dispose()
    this.rain=null
    if(this.course){
      dispose(this.course)
      this.course=null
      this.raceSky.dispose()
    }
    this.home.visible=true
    this.scene.background=this.homeSky
    this.scene.environment=this.dayEnvironment
    this.scene.fog=new T.Fog(0x362733,6.85,13.2)
    this.scene.environmentIntensity=1.05
    this.sun.intensity=3.3
    this.sun.color.set(0xffdfbe)
    this.sunVector.set(24,28,20)
    this.beam.visible=false
    this.ambient.color.set(0xfff6f2)
    this.ambient.intensity=1.24
    this.track=null
    setShadows(this)
    aimSun(this,0,0)
    this.marks.visible=false
    this.smoke.clear()
    this.select(id,style)
    this.preview()
  }
  pose(id,data,garage=false){
    const {setup}=configure(cars[id],data)
    this.model.setWingAngle(setup.wingAngle)
    const {body,wheels}=this.model
    body.position.y=setup.offset
    body.rotation.x=setup.rake
    for(const [i,w] of wheels.entries()){
      const a=i>>1
      w.steer.rotation.z=(i%2?1:-1)*setup.camber[a]*Math.PI/180
      w.steer.rotation.y=(i%2?1:-1)*setup.toe[a]
      w.strut.scale.y=1+setup.ride[a]/0.38
    }
    this.model.syncSuspension?.()
    this.inGarage=garage
    this.preview()
  }
  preview(){
    const cam=this.camera,aspect=cam.aspect,compact=aspect<1.1
    this.contact.position.set(0,0,0)
    this.contact.rotation.set(0,0,0,'YXZ')
    const dist=8.4,garage=this.inGarage
    cam.position.set(-Math.sin(this.angle)*dist,garage?1.06:1.44,-Math.cos(this.angle)*dist)
    const size=(this.model.spec.length+(this.model.style.kit?.55:.25))
    const span=garage?Math.min(2.35/size,1.05/aspect):compact?.86:Math.min(.625,3.04/size)
    cam.fov=T.MathUtils.radToDeg(2*Math.atan(4.99/(dist*2*aspect*span)))
    cam.lookAt(0,0.65,0)
    if(garage&&this.wheelView){
      const s=this.model.spec,z=s.base*(s.front-(this.wheelView===2?0:1))
      cam.position.set(-2.28,.49,z-.36)
      cam.lookAt(-.91,.30,z)
      cam.fov=Math.max(51,2*T.MathUtils.radToDeg(Math.atan(.49/aspect)))
    }
    const detail=garage?(this.detailView||0):0
    this.model.detail?.(detail)
    if(detail){
      const s=this.model.spec,L=s.length/2
      if(detail===1){
        const rear=s.body.rearEngine,z=rear?(L+s.body.backGlass)/2-.22:(-L+s.body.frontGlass)/2
        cam.position.set(-2.2,2.4,z+(rear?2.1:-2.1));cam.lookAt(0,.62,z);cam.fov=38
      }
      if(detail===2){
        const {matrix}=this.model.body
        if(s.body.cockpitEye){
          const [x,y,z]=s.body.cockpitEye
          // Frame the wheel and display from between the seats, below the canopy.
          cam.position.set(x+.32,y+.026,z+.185).applyMatrix4(matrix)
          cam.lookAt(this.tmp.position.set(-.105,.785,-.4).applyMatrix4(matrix))
        }else{
          cam.position.set(.24,1.23,.46).applyMatrix4(matrix)
          cam.lookAt(this.tmp.position.set(.055,.81,-.22).applyMatrix4(matrix))
        }
        cam.fov=Math.max(59,2*T.MathUtils.radToDeg(Math.atan((s.body.cockpitEye?1.39:1.05)/aspect)))
        this.model.instruments(0,950,0,{gear:0,angle:0,engine:{temp:88}})
      }
      if(detail===3){
        const z=s.base*(s.front-1)
        cam.position.set(-1.66,.90,z+.97)
        cam.lookAt(-.65,.43,z)
        cam.fov=Math.max(41,2*T.MathUtils.radToDeg(Math.atan(.50/aspect)))
      }
    }
    cam.setViewOffset(innerWidth,innerHeight,-innerWidth*(garage?0.208:compact?0:0.175),-innerHeight*(garage?0.025:compact?-0.04:0.069),innerWidth,innerHeight)
    const contactVisible=this.contact.visible
    if(detail===3)this.contact.visible=false
    this.renderer.render(this.scene,cam)
    this.contact.visible=contactVisible
    if(detail)this.model.detail?.(0)
  }
  race(car,cycle){
    if(!this.course){
      this.home.visible=false
      this.raceSky=sky(false,car.track.id,car.spec.wet,cycle)
      this.scene.background=this.raceSky
      this.track=car.track
      const id=car.track.id,night=id===4
      this.smoke.lighting(id)
      const haze=[0xe5d6c6,0xcb8d79,0xb4c3c4,0xc5deed,0x251a44,0xbddee3,0xc4c6b6,0x9ba487,0xa5bcaf,0xe0b28f,0xb2d3dc,0xc9d1c9]
      const density=[0.0058,0.0058,0.0058,0.0038,0.007,0.0048,0.005,0.008,0.0056,0.0048,0.0044,0.005]
      this.scene.fog=new T.FogExp2(haze[id]??0xc4c6b6,density[id]??0.005)
      if(night)this.nightEnvironment??=cityReflections()
      this.scene.environment=night?this.nightEnvironment:this.dayEnvironment
      this.scene.environmentIntensity=night?1.38:0.62
      this.sun.intensity=night?1.55:2.55
      this.sunVector.set(18,id===1?16:id>2?28:23,-38)
      this.sun.color.set(night?0x9ca8ff:id===1?0xffbe83:0xffe6c9)
      this.ambient.color.set(night?0xb7caff:0xf0f6ff)
      this.ambient.intensity=night?0.86:1.04
      this.course=new T.Group()
      landscape(this.course,car.track)
      if(car.spec.wet){
        addPuddles(this.course,car.track)
        this.rain=new Rain(this.scene)
        this.windscreen=new Windscreen(this.scene)
        const road=this.course.userData.asphalt
        road.color.multiplyScalar(.62)
        road.metalness=car.track.surface==='gravel'?0:.36
        road.roughness=car.track.surface==='gravel'?.86:.205
        road.roughnessMap=road.map
        this.sun.intensity*=.42
        this.sun.color.set(night?0x969fff:0xd9eaff)
        this.ambient.color.set(night?0xa4b5e9:0xb5cfea)
        this.scene.fog=new T.FogExp2(night?0x282645:0x91a6b9,night?.011:.009)
      }
      prepareScene(this.course)
      setShadows(this)
      this.scene.add(this.course)
      this.camera.clearViewOffset()
      this.marks.visible=true
      this.markIndex=this.skids.count=0
    }
    if(cycle===true&&car.track.id!==4){
      this.dayCycle??=new DayCycle(this,car.spec.wet)
      this.dayCycle.elapsed=0
    }else if(cycle===false&&this.dayCycle){
      this.dayCycle.stop()
      this.dayCycle=null
    }
    this.model.restore()
    this.model.setWingAngle(car.spec.setup.wingAngle)
    if(this.dented)this.model.deform(car.shell)
    this.dented=false
    this.smoke.clear()
    this.camYaw=car.yaw
    this.prev=null
    this.fxTimer=0
    this.draw(car,0,0)
  }
  surfaceHeight(x,z,index){
    if(!this.track?.hasTerrain)return 0
    const {track}=this, near=track.nearest(x,z,index)
    if(Math.abs(near.offset)<=track.width/2+2.35)return track.heightAt(near.i,near.t)
    return this.course.userData.terrain.heightAt(x,z)
  }
  puff(x,z,strength,y){
    this.smoke.emit(x,z,strength,this.graphics.smoke,y)
  }
  effects(car,dt){
    const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
    const gravel=car.track.surface==='gravel',wet=car.spec.wet
    const dust=gravel&&!wet&&car.speed>3
    this.fxTimer-=dt
    const pos=[]
    const emit=this.fxTimer<=0
    let marked=false
    for(let i=0;i<car.wheels.length;i++){
      const rear=i>=2
      if(!rear&&!car.drivetrain.driven[i])continue
      const w=car.wheels[i],x=car.x+s*w.x+c*w.y,z=car.z-c*w.x+s*w.y
      pos[i]={x,z}
      const loaded=w.load>50&&!w.detached,slipping=loaded&&w.slip>0.22
      if(emit&&(slipping||loaded&&rear&&dust)){
        const strength=gravel&&!wet?clamp(car.speed*.014+w.slip*.33,.11,.62):
          wet?.13:clamp((w.slip-0.18)*1.7,0.13,0.82)*(0.4+clamp(w.temp/110,0.22,1))
        this.puff(x,z,strength,w.terrain)
      }
      if(rear&&this.partner?.smoke&&emit){
        const {root,id}=this.partner,spec=cars[id],yaw=-root.rotation.y
        const aft=spec.front*spec.base
        this.puff(root.position.x+Math.cos(yaw)*w.y-Math.sin(yaw)*aft,
          root.position.z+Math.sin(yaw)*w.y+Math.cos(yaw)*aft,0.42,root.position.y)
      }
      const last=this.prev?.[i]
      if(!gravel&&loaded&&w.slip>0.21&&last){
        const dx=x-last.x,dz=z-last.z,travel=Math.hypot(dx,dz)
        if(travel<.012)continue
        this.tmp.position.set(x-dx/2,0.026,z-dz/2)
        this.tmp.scale.z=travel+0.018
        this.tmp.rotation.y=Math.atan2(dx,dz)
        this.tmp.updateMatrix()
        const k=this.markIndex++%1600
        this.skids.setMatrixAt(k,this.tmp.matrix)
        this.skids.instanceMatrix.addUpdateRange(k*16,16)
        marked=true
      }
    }
    if(marked){
      this.skids.count=Math.min(this.markIndex,1600)
      this.skids.instanceMatrix.needsUpdate=true
    }
    this.prev=pos
    if(this.fxTimer<=0)this.fxTimer=this.graphics.smoke<40?0.095:0.05
  }
  inspect(car,angle,elevation,distance){
    if(this.windscreen)this.windscreen.mesh.visible=false
    this.model.engineBay.visible=true
    this.model.glass.visible=this.model.banner.visible=true
    const cam=this.camera,azimuth=car.yaw+angle
    const d=distance*Math.cos(elevation)
    const y=car.elevation+car.heave+.55
    cam.position.set(car.x-Math.sin(azimuth)*d,y+distance*Math.sin(elevation),car.z+Math.cos(azimuth)*d)
    if(car.hasTerrain)cam.position.y=Math.max(cam.position.y,this.surfaceHeight(cam.position.x,cam.position.z,car.index)+.22)
    cam.lookAt(car.x,y,car.z)
    cam.fov=43
    cam.updateProjectionMatrix()
    this.renderer.render(this.scene,cam)
  }
  draw(car,dt,view){
    if(car.tumble)view=0
    this.dayCycle?.update(dt)
    const darkness=this.dayCycle?.dark??0
    const elevation=car.elevation??0,grade=car.gradePitch??0
    const surface=car.hasTerrain?(x,z)=>this.surfaceHeight(x,z,car.index):undefined
    aimSun(this,car.x,car.z,elevation)
    this.rain?.update(car,dt,this.qualityKey,this.track.id===4,view,surface)
    const water=this.course.userData.water
    if(water){water.offset.x+=dt*0.012;water.offset.y+=dt*0.035}
    for(const rotor of this.course.userData.rotors??[])rotor.rotation.z+=dt*.63
    const beam=this.track.id===4||car.spec.wet?1:T.MathUtils.smoothstep(darkness,.28,.7)
    this.beam.visible=false
    if(beam>0&&!car.tumble){
      this.beam.color.set(headlightColors[this.model.style.lamps])
      const count=2-car.debris.filter(p=>p.part.key.startsWith('light-')).length
      this.beam.visible=count>0
      this.beam.intensity=count*37*beam
      const f=Math.sin(car.yaw),g=-Math.cos(car.yaw)
      const slope=Math.sin(grade+car.pitch),y=elevation+(car.hasTerrain?car.heave:0)
      this.beam.position.set(car.x+f*2.7,y+0.58+slope*2.7,car.z+g*2.7)
      this.beam.target.position.set(car.x+f*13,y+slope*13,car.z+g*13)
    }
    this.model.engineBay.visible=car.damage>0
    const {root,body,wheels}=this.model
    root.position.set(car.x,elevation,car.z)
    root.rotation.set(0,-car.yaw,0,'YXZ')
    body.rotation.z=car.roll
    const {offset,rake,ride}=car.spec.setup
    const pitch=grade+car.pitch+rake
    body.rotation.x=pitch
    body.position.set(car.roll*0.27,car.heave+offset,-car.pitch*0.22)
    this.contact.position.copy(root.position)
    this.contact.rotation.copy(root.rotation)
    this.contact.rotation.x=grade
    if(car.tumble)overturn(root,body,grade,car.roll,car.heave,car.spec.setup.cg,offset)
    for(const [i,w] of car.wheels.entries()){
      wheels[i].steer.rotation.y=-w.steer
      wheels[i].steer.rotation.z=w.camber
      wheels[i].steer.position.y=0.342+w.lift
      wheels[i].steer.position.x=w.y-w.side*w.bend*0.05
      wheels[i].strut.position.y=0.31+w.lift
      wheels[i].strut.scale.y=1+(ride[w.axle]-w.travel)/0.38
      wheels[i].wheel.rotation.x=-w.spin
    }
    this.model.syncSuspension?.()
    this.model.syncParts(car)
    this.model.rearLights(car.brake,beam>.45)
    this.model.instruments(car.steer,car.rpm,car.speed,view===3?car:null)
    this.model.glass.visible=this.model.banner.visible=view!==3
    if(car.shell.awake>0){
      this.model.deform(car.shell)
      this.dented=true
    }
    if(dt)this.effects(car,dt)
    this.smoke.update(dt)
    const target=car.yaw+clamp(car.angle,-70,70)*0.009
    this.camYaw+=(target-this.camYaw)*(1-Math.exp(-dt*7))
    const y=view>=2?car.yaw:this.camYaw
    const s=Math.sin(y),c=Math.cos(y),dist=[6.35,9.3,-0.78,0.39][view],cam=this.camera
    const bounce=view===2?offset+car.heave+pitch*.78:car.hasTerrain?car.heave*.48:0
    cam.position.set(car.x-s*dist,elevation+([2.45,4.7,1.21][view]??1.07)+bounce,car.z+c*dist)
    if(surface&&view<2)cam.position.y=Math.max(cam.position.y,surface(cam.position.x,cam.position.z)+.68)
    const aimX=car.x+s*5,aimZ=car.z-c*5
    const lookY=view===2?elevation+offset+car.heave+pitch*5:(surface?.(aimX,aimZ)??0)+(car.hasTerrain?car.heave*.65:0)
    cam.lookAt(aimX,([0.62,0.25,0.97][view]??.97)+lookY,aimZ)
    if(view===2)cam.rotateZ(car.roll)
    cam.fov=(view===2?75:59)+Math.min(10,car.speed*0.24)
    if(view===3){
      body.updateWorldMatrix(true,false)
      const eye=this.model.spec.body.cockpitEye??[-.36,1.074,dist]
      cam.position.fromArray(eye).applyMatrix4(body.matrixWorld)
      body.getWorldQuaternion(cam.quaternion)
      cam.rotateX(-0.114)
      cam.fov=73
    }
    this.freeCamera?.update(cam,dt,car)
    cam.updateProjectionMatrix()
    this.windscreen?.update(cam,dt,view===3)
    this.renderer.render(this.scene,cam)
  }
}



