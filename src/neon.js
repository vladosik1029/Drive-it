import * as T from 'three'
import {mat,texture,kit} from './mesh.js'

// A filtered night panorama for glossy paint and glass, independent of resolution.
export function cityReflections(){
  const map=texture(1024,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    for(const [p,col] of [[0,'#090d24'],[0.35,'#242255'],[0.5,'#61507b'],[0.6,'#251637'],[1,'#0e0e1e']])g.addColorStop(p,col)
    c.fillStyle=g;c.fillRect(0,0,w,h)
    const colors=['#26efff','#da5cff','#536aff','#ff246a']
    for(let i=0;i<32;i++){
      const y=70+Math.sin(i*31.7)*63,x=i*32
      c.fillStyle='#101633';c.fillRect(x,y,31,266-y)
      c.fillStyle=colors[i%4]
      c.fillRect(x,y,4,260-y)
      for(let j=0;j<12;j++)if(Math.sin(j*21+i*9)>-0.18)c.fillRect(x+8,246-j*9,19,6)
    }
    c.fillStyle='#d5faff'
    c.fillRect(51,157,120,8);c.fillRect(633,175,190,10)
  })
  map.mapping=T.EquirectangularReflectionMapping
  return map
}

/** Original neon skyline set dressing for the night city circuit. */
export function neonCity(group,track,rand,outside){
  const {box,put,rod}=kit(group)
  const shell=[0x171b30,0x20243c,0x252641,0x192a3b,0x302a49].map(c=>mat(c,0.42,0.38))
  const trim=mat(0x485474,0.62,0.32)
  const dark=mat(0x0b1020,0.18,0.5)
  const façades=Array.from({length:6},(_,variant)=>{
    const map=texture(192,384,(c,w,h)=>{
      c.fillStyle=['#11182b','#101b2c','#15172d','#10222d'][variant%4];c.fillRect(0,0,w,h)
      const palette=['#63deeb','#aa79ff','#ff6589','#f4bd70','#5199e8']
      const cols=8,rows=21,cw=w/cols,rh=h/rows
      for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
        if(rand()<0.57){
          c.fillStyle=rand()<0.83?palette[variant%5]:palette[Math.floor(rand()*palette.length)]
          c.globalAlpha=0.19+rand()*0.68
          c.fillRect(x*cw+3,y*rh+3,cw-6,rh-5)
          c.fillStyle='#192042'
          c.fillRect(x*cw+2,y*rh+rh*0.68,cw-4,2)
        }
      }
      c.globalAlpha=1
      c.fillStyle='#414764'
      for(let x=0;x<=cols;x++)c.fillRect(x*cw-1,0,2,h)
    })
    return new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false})
  })
  const glow=[0x39e8e4,0x9a6cff,0xff496f,0x4ba7ff,0xffbd62].map(c=>{
    const m=new T.MeshBasicMaterial({color:c,side:T.DoubleSide});return m
  })
  const signMats=['NEON / CITY','NIGHT / SHIFT','DRIFT / DISTRICT','BLUE / HOUR','AFTER / GLOW','MIDNIGHT / RUN'].map((label,i)=>{
    const color=['#49eee3','#b38bff','#ff5876','#59aaff','#ffc275','#79fff1'][i]
    const map=texture(512,128,(c,w,h)=>{
      c.fillStyle='#0a1021';c.fillRect(0,0,w,h)
      c.strokeStyle=color;c.lineWidth=7;c.strokeRect(8,8,w-16,h-16)
      c.fillStyle=color;c.shadowColor=color;c.shadowBlur=22
      c.font='900 47px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(label,w/2,h/2)
      c.shadowBlur=0;c.font='bold 15px sans-serif';c.fillText('CITY CIRCUIT  /  EST. 2088',w/2,h-23)
    })
    const m=new T.MeshBasicMaterial({map,side:T.FrontSide,toneMapped:false})
    m.userData.ownMap=true
    return m
  })
  const lamp=[0x45dffc,0xa77bff,0xff4c83].map(c=>{
    const m=new T.MeshBasicMaterial({color:c});return m
  })

  const placeBuilding=(x,z,w,d,h,kind=0)=>{
    const bottom=0.01
    const body=box(shell[kind%shell.length],x,bottom+h/2,z,w,h,d)
    body.castShadow=false;body.receiveShadow=true
    // Narrow mullions and stacked window strips keep the façade legible at speed.
    for(const face of [-1,1]){
      const pane=put(new T.PlaneGeometry(w*0.77,h*0.89),façades[Math.floor(rand()*façades.length)],x,bottom+h*0.51,z+face*(d/2+0.012))
      pane.rotation.y=face===1?0:Math.PI
      const side=put(new T.PlaneGeometry(d*0.92,h*0.92),façades[(kind+1)%6],x+face*(w/2+0.03),bottom+h*0.51,z)
      side.rotation.y=face*Math.PI/2
      box(glow[kind%5],x+face*(w/2+0.052),h*0.51,z+d*0.46,0.095,h*0.95,0.10)
    }
    // Roofline accents and a slim crown give the silhouettes distinctive profiles.
    const accent=glow[kind%glow.length]
    box(accent,x,bottom+h+0.045,z,w*0.84,0.09,0.045)
    if(kind%3===0){
      box(trim,x,bottom+h+0.35,z,w*0.32,0.55,d*0.4)
      for(let i=0;i<4;i++)box(accent,x-w*0.14+i*w*0.093,bottom+h+0.7,z,0.055,0.28,0.055)
    }
  }

  // Dense paired avenues begin immediately around the long start straight.
  const startOffsets=[-15,15,-32,32]
  for(let sideIndex=0;sideIndex<startOffsets.length;sideIndex++){
    const lateral=startOffsets[sideIndex]
    const lane=sideIndex<2?0:1
    for(let i=0;i<11;i++){
      const z=-9-i*10.4-(lane?4:0)
      const x=lateral+(lane?Math.sin(i*1.7+sideIndex)*2:0)
      const w=lane?7+rand()*4:8+rand()*4
      const d=lane?7+rand()*3:7+rand()*3
      const h=lane?24+rand()*45:18+rand()*30
      if(outside(x,z,Math.hypot(w,d)*0.5))placeBuilding(x,z,w,d,h,Math.floor(rand()*5))
    }
  }

  // Continue the skyline around the full course, with varied towers and plazas.
  const line=track.samples,n=line.length,half=track.width/2
  const step=Math.max(7,Math.floor(n/42))
  for(let i=4;i<n;i+=step){
    const p=line[i]
    for(const side of [-1,1]){
      const depth=12+rand()*21
      const x=p.x+p.rx*side*(half+depth)
      const z=p.z+p.rz*side*(half+depth)
      const w=7+rand()*11,d=7+rand()*12,h=18+rand()*70
      if(!outside(x,z,Math.hypot(w,d)*0.5))continue
      placeBuilding(x,z,w,d,h,Math.floor(rand()*5))
      if(rand()<0.25){
        const signIndex=Math.floor(rand()*signMats.length),facing=side===1?Math.PI:0
        const board=put(new T.PlaneGeometry(Math.min(9,w),2.1),signMats[signIndex],x,Math.min(h-1,8+rand()*9),z-side*(d/2+0.08))
        board.rotation.y=facing
      }
    }
  }

  // Side-lit mast heads, diagonal braces and small emissive lantern bars.
  for(let i=7;i<n;i+=Math.max(9,Math.floor(n/24))){
    const p=line[i]
    for(const side of [-1,1]){
      const x=p.x+p.rx*side*(half+1.4),z=p.z+p.rz*side*(half+1.4)
      if(!outside(x,z,0.8))continue
      const h=7.6
      rod(trim,[x,0.1,z],[x, h,z],0.105,7)
      const ex=x-p.rx*side*1.15,ez=z-p.rz*side*1.15
      rod(trim,[x,h-0.8,z],[ex, h,z],0.065,6)
      const head=box(lamp[(i+side+3)%lamp.length],ex,h+0.02,ez,1.3,0.09,0.22)
      head.material=lamp[(i+side+3)%lamp.length]
    }
  }

  // Cantilevered signs face approaching drivers and stay above the pavements.
  for(let i=8;i<n;i+=16){
    const p=line[i],s=i%32===8?-1:1,dist=half+1.68
    const x=p.x+p.rx*dist*s,z=p.z+p.rz*dist*s
    const m=signMats[(i-8)/16%6]
    const board=put(new T.PlaneGeometry(6.6,1.65),m,x,5.3,z)
    board.rotation.y=-p.yaw-0.64*s
    box(trim,x,2.4,z,0.14,4.78,0.14)
    const strip=box(glow[(i-8)/16%5],x,4.38,z,6.6,0.056,0.04)
    strip.rotation.y=board.rotation.y
  }
  const pool=texture(128,256,(c,w,h)=>{
    c.scale(1,2)
    const grad=c.createRadialGradient(64,64,0,64,64,64)
    grad.addColorStop(0,'#ffffffdd');grad.addColorStop(.5,'#ffffff5a');grad.addColorStop(1,'#ffffff00')
    c.fillStyle=grad;c.fillRect(0,0,w,h/2)
    c.globalCompositeOperation='destination-out'
    for(let i=0;i<320;i++){
      c.fillStyle='rgba(0,0,0,'+rand()*0.55+')'
      c.fillRect(rand()*w,rand()*h/2,rand()*53,rand()*1.1)
    }
  })
  const reflectionMats=glow.slice(0,4).map((m,i)=>{
    const copy=m.clone();copy.map=pool;copy.transparent=true;copy.opacity=i===0?0.34:0.27;copy.depthWrite=false;copy.blending=T.AdditiveBlending;return copy
  })
  for(let i=5;i<n;i+=Math.max(3,Math.floor(n/95))){
    const p=line[i],color=(Math.floor(i/3)+1)%reflectionMats.length
    for(const side of [-1,1]){
      const span=4+rand()*3.5
      const center=side*(half*0.74+rand()*0.22)
      const mesh=put(new T.PlaneGeometry(span,10+rand()*8),reflectionMats[(color+(side===1?2:0))%4],p.x+p.rx*center,0.005,p.z+p.rz*center)
      mesh.rotation.order='YXZ'
      mesh.rotation.x=-Math.PI/2
      mesh.rotation.y=-p.yaw
    }
  }
}
