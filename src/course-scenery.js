import * as T from 'three'
import {mat,flat,kit,geometry,texture} from './mesh.js'
import {plant} from './forest.js'

const clamp=(t,min,max)=>Math.max(min,Math.min(max,t))
const smooth=t=>t*t*(3-2*t)
const mix=(a,b,t)=>a+(b-a)*t
const zones={
  ridge:{colors:[0x657855,0xa7a880,0x829284],edge:0x81785b},
  canyon:{colors:[0xb78163,0xc79568,0x9b624e],edge:0xb18765},
}

export function rallyTerrain(group,track,map){
  const {samples,width,decor}=track
  const colors=zones[decor].colors.map(c=>new T.Color(c))
  const x0=Math.floor(Math.min(...samples.map(p=>p.x)))-180,z0=Math.floor(Math.min(...samples.map(p=>p.z)))-180
  const step=5, cols=Math.ceil((Math.max(...samples.map(p=>p.x))-x0+180)/step)+1
  const rows=Math.ceil((Math.max(...samples.map(p=>p.z))-z0+180)/step)+1
  const heights=new Float32Array(cols*rows)
  const pos=[],uv=[],idx=[],tints=[],tone=new T.Color()
  const ridge=decor==='ridge'
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=x0+i*step,z=z0+j*step,k=j*cols+i
    const near=track.nearest(x,z,null), p=samples[near.i]
    const distance=Math.hypot(x-p.x-p.dx*near.t,z-p.z-p.dz*near.t)
    const road=track.heightAt(near.i,near.t)
    const wave=Math.sin(x*.027+Math.sin(z*.023))+Math.cos(z*.035-.018*x)
    const grain=Math.sin(x*.081-z*.075)*Math.cos(z*.067)
    const radius=Math.hypot(x+(ridge?-96:108),z+18)
    const perimeter=smooth(clamp((radius-184)/149,0,1))
    const hills=ridge?(33+16*wave+4*grain)*perimeter+11+8*wave:
      (22+20*Math.max(0,Math.cos(x*.023)*Math.sin(z*.031))+6*grain)*perimeter+12+8*wave
    const bank=smooth(clamp((distance-width/2-3)/47,0,1))
    const y=heights[k]=mix(road-1.6,hills,bank)
    pos.push(x,y,z);uv.push(x/134,z/134)
    const band=ridge?wave*.22+.49:Math.sin(y*.75+x*.016+z*.01)*.26+.54
    tone.copy(colors[0]).lerp(colors[1],clamp(band,0,1)).lerp(colors[2],.27*bank+.11*grain)
    tints.push(tone.r,tone.g,tone.b)
    if(i&&j)idx.push(k-cols-1,k-1,k-cols,k-1,k,k-cols)
  }
  const terrain=geometry(pos,uv,idx)
  terrain.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  const ground=mat(0xffffff,0,1)
  ground.vertexColors=true
  ground.map=map
  ground.map.repeat.set(28,28)
  kit(group).put(terrain,ground)
  function heightAt(x,z){
    const u=clamp((x-x0)/step,0,cols-1.001),v=clamp((z-z0)/step,0,rows-1.001)
    const i=Math.floor(u),j=Math.floor(v),fx=u-i,fz=v-j,k=j*cols+i
    const a=heights[k], b=heights[k+1], c=heights[k+cols], d=heights[k+cols+1]
    return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz)
  }
  return {heightAt,edge:zones[decor].edge}
}

function board(title,sub,color){
  const material=flat(0xffffff)
  material.map=texture(1024,160,(c,w,h)=>{
    c.fillStyle='#19262b';c.fillRect(0,0,w,h)
    c.fillStyle=color;c.fillRect(0,h-11,w,11);c.fillRect(0,0,19,h);c.fillRect(w-19,0,19,h)
    c.fillStyle='#fff';c.textAlign='center';c.font='900 72px Arial';c.fillText(title,w/2,80)
    c.fillStyle=color;c.font='700 36px Arial';c.fillText(sub,w/2,133)
  })
  return material
}

export function rallyScenery(group,track,terrain,rand,foliage,shade,outside){
  const {put,box,rod}=kit(group), {samples,stage,width,decor}=track
  const ridge=decor==='ridge', half=width/2
  const dark=mat(ridge?0x303f3c:0x46342e), white=mat(0xf6e6c6), red=mat(0xdf5c38)
  const tape=mat(ridge?0xe5bc59:0xefad52)
  const height=terrain.heightAt
  const rocks=(ridge?[0x667065,0x8c9182,0xa1a192]:[0xbe825c,0xa46751,0xd19a6f]).map(c=>mat(c,0,1))
  for(const material of [dark,white,red,...rocks])material.userData.castCourseShadow=true
  const place=(p,offset,advance=0)=>[p.x+p.rx*offset+p.rz*advance,p.z+p.rz*offset-p.rx*advance]
  for(let i=0;i<(ridge?340:760);i++){
    const p=samples[Math.floor(rand()*samples.length)],side=i%2?1:-1
    const size=.25+rand()**3*(ridge?4.7:5.7)
    const [x,z]=place(p,side*(half+4.4+rand()**1.7*112))
    if(!outside(x,z,size+3))continue
    const y=height(x,z)
    const stone=put(new T.DodecahedronGeometry(size,0),rocks[i%3],x,y+size*.22,z)
    stone.rotation.set(rand()*1.3,rand()*6.28,rand()*.45)
    stone.scale.set(1+rand()*.7,.47+rand()*.5,.9)
  }
  if(ridge)for(let i=0;i<1170;i++){
    const p=samples[Math.floor(rand()*samples.length)],side=i%2?1:-1
    const radius=1.3+rand()*2.2,h=5+rand()*12
    const [x,z]=place(p,side*(half+7+rand()**1.25*119))
    if(outside(x,z,radius+4))plant(put,foliage[i%foliage.length],shade,x,z,radius,h,i*2.39,height(x,z),height(x-.22*h,z-.16*h))
  }
  if(!ridge){
    const scrub=mat(0x858762)
    for(let i=0;i<380;i++){
      const p=samples[Math.floor(rand()*samples.length)], [x,z]=place(p,(i%2?1:-1)*(half+7+rand()*105))
      if(!outside(x,z,3))continue
      const s=.38+rand()*.64
      const bush=put(new T.IcosahedronGeometry(s,0),scrub,x,height(x,z)+s*.23,z)
      bush.scale.set(1.35,.67,1)
    }
    // Weathered sandstone mesas and visible sediment layers above the valley.
    for(const [x,z,r,h] of [[-291,-201,32,31],[-300,-90,26,38],[-273,154,28,30],[-60,-296,40,37],[98,-184,40,44],[121,-67,30,39],[95,53,30,31],[89,198,33,40],[-167,280,41,43]]){
      const base=height(x,z)-6
      const tiers=[[1,.94,.33],[.93,.89,.12],[.88,.75,.33],[.74,.65,.08],[.64,.60,.14]]
      let level=base
      for(const [i,[low,high,mass]] of tiers.entries()){
        const slab=put(new T.CylinderGeometry(r*high,r*low,h*mass,9),rocks[i%3],x,level+h*mass/2,z)
        slab.rotation.y=(x+z)*.03
        slab.scale.z=.66
        level+=h*mass
      }
    }
  }
  for(const [i,label,isFinish] of [[0,'СТАРТ',false],[stage.finishIndex,'ФИНИШ',true]]){
    const p=samples[i], y=p.y, side=half+1.15
    const material=board(label,track.name.toUpperCase(),isFinish?'#ff8b67':'#c3dd84')
    for(const sign of [-1,1]){
      const [x,z]=place(p,sign*side)
      const base=height(x,z)
      box(dark,x,(base+y+5.25)*.5,z,.35,y+5.25-base,.35)
      box(white,x,y+.55,z,.41,1.05,.41)
      const [tx,tz]=place(p,sign*(half+4.5),-5)
      const ty=height(tx,tz)
      const shelter=put(new T.ConeGeometry(2.85,1.04,4),sign===1?red:white,tx,ty+2.7,tz)
      shelter.rotation.y=Math.PI/4-p.yaw
      for(const a of [-1.76,1.76])for(const b of [-1.76,1.76])box(dark,tx+a,ty+1.02,tz+b,.085,2.24,.085)
    }
    put(new T.PlaneGeometry(width+2.4,1.82),material,p.x,y+4.7,p.z).rotation.y=-p.yaw
    for(let j=0;j<20;j++){
      const [x,z]=place(p,(j-9.5)*width/20)
      const marker=box(j%2?(isFinish?red:dark):white,x,y+.034,z,width/20,.013,.38)
      marker.rotation.y=-p.yaw
    }
  }
  for(const i of stage.crests){
    const p=samples[i-13]
    for(const side of [-1,1]){
      const [x,z]=place(p,side*(half+.95)),y=height(x,z)
      box(dark,x,y+1.25,z,.13,2.5,.15)
      put(new T.PlaneGeometry(2.05,.78),board('ТРАМПЛИН','', '#f4bc62'),x,p.y+1.1,z).rotation.y=-p.yaw
    }
  }
  for(const i of [stage.finishIndex+16,stage.finishIndex+21]){
    const p=samples[i]
    for(const side of [-1,1]){
      const a=place(p,side*(half+1)),b=place(samples[i+4],side*(half+1))
      rod(tape,[a[0],p.y+.72,a[1]],[b[0],samples[i+4].y+.72,b[1]],.038)
    }
  }
}

function grandstand(group,x,z,side,palette){
  const {box,rod}=kit(group)
  const concrete=mat(0xa6a7a5), iron=mat(0x3e4e53,.35), shade=mat(0x283642,.4)
  for(let row=0;row<7;row++){
    const dx=x+side*row*1.35,y=.44+row*.48
    box(concrete,dx,y/2,z,1.37,y,46)
    for(let seat=0;seat<40;seat++)if(seat%10!==0){
      box(palette[Math.floor(seat/5+row/2)%palette.length],dx,y+.25,z+(seat-19.5)*1.12,.52,.45,.69)
    }
  }
  for(const a of [-21,0,21]){
    rod(iron,[x+side*9.5,0,z+a],[x+side*9.5,7.3,z+a],.12)
    rod(iron,[x+side*9.5,6.6,z+a],[x-side*.47,7.7,z+a],.12)
  }
  box(shade,x+side*4.5,7.68,z,10.5,.2,49).rotation.z=-side*.106
}

export function harbourScenery(group,track,rand){
  const {put,box,cyl}=kit(group)
  const navy=mat(0x354d65,.22), cyan=mat(0x369bc8), white=mat(0xe4ded3), yellow=mat(0xf6c161)
  const plank=mat(0xa38d78,0,.92), concrete=mat(0xb9c4c6),glass=mat(0x507896,.55,.3)
  const coast=track.coastX
  const water=mat(0x62a0b7,.14,.42)
  water.map=texture(512,512,(c,w,h)=>{
    c.fillStyle='#577f94';c.fillRect(0,0,w,h)
    for(let i=0;i<1750;i++){
      c.fillStyle=i%3?'#afcfce44':'#e0e6dc93'
      c.fillRect(rand()*w,rand()*h,2+rand()**2*53,.5+rand()*1.6)
    }
  })
  water.map.wrapS=water.map.wrapT=T.RepeatWrapping
  water.map.repeat.set(28,48)
  group.userData.water=water.map
  put(new T.PlaneGeometry(650,1600),water,coast+325,-1.34,0).rotation.x=-Math.PI*.5
  box(concrete,coast-.42,-.19,0,.86,1.9,660)
  for(let i=0;i<30;i++){
    const z=-230+i*16
    box(navy,coast-.86,1.45,z,.1,2.8,.1)
    box(white,coast-.86,2.88,z,.47,.13,.47)
    cyl(yellow,coast-.28,.12,z-3,.12,.32,10,'y')
  }
  for(const z of [-115,-1,95]){
    box(plank,coast+19,-.22,z,38,.22,4)
    for(let i=0;i<7;i++)for(const dz of [-1.7,1.7]){
      cyl(navy,coast+3+i*5.45,-.66,z+dz,.17,2.65,8,'y')
    }
    for(let i=0;i<6;i++)for(const side of [-1,1]){
      const x=coast+6+i*5.35,l=4.8+rand()*2.8,bz=z+side*(l/2+2.45)
      const hull=put(new T.CylinderGeometry(1,1,.57,6),i%2?white:cyan,x,-1.02,bz)
      hull.scale.z=l*.5
      box(white,x,-.56,bz,1.46,.36,l*.54)
      box(glass,x,-.32,bz-1.04,1.19,.25,1.62)
      if(i%3===0){
        cyl(navy,x,2.16,bz+.54,.045,5.3,7,'y')
        const sail=put(new T.PlaneGeometry(1.6,4.6),white,x+.16,2.55,bz+.54)
        sail.rotation.y=Math.PI/2
        sail.geometry.attributes.position.setX(1,-.53)
        sail.geometry.computeVertexNormals()
      }
    }
  }
  grandstand(group,-16,-41,-1,[cyan,navy,white])
  grandstand(group,-16,-103,-1,[cyan,navy,white])
  box(navy,16,2.96,-58,7,6,36)
  box(glass,15.95,6.78,-58,7.7,1.68,34.2)
  box(navy,15.95,7.74,-58,8.35,.23,37)
  for(let i=0;i<6;i++)box(white,12.41,3.8,-73+i*6,.08,4.1,.37)
  put(new T.PlaneGeometry(21,3.28),board('КОБАЛЬТОВЫЙ ЗАЛИВ','АВТОДРОМ','#6dcbe1'),12.3,5.9,-58).rotation.y=-Math.PI/2
}

export function solarScenery(group,track,rand,outside){
  const {put,box}=kit(group)
  const blue=mat(0x244160,.38,.28), aluminium=mat(0xacafac,.25)
  const cream=mat(0xf6e5c7), amber=mat(0xdf934b), canvas=mat(0x883e36)
  const gravel=mat(0xbaa780,0,1)
  const cells=mat(0xffffff,.44,.28)
  cells.map=texture(256,128,(c,w,h)=>{
    c.fillStyle='#485e77';c.fillRect(0,0,w,h)
    for(let i=0;i<8;i++)for(let j=0;j<4;j++){
      c.fillStyle=i%3?'#244c70':'#2b567c'
      c.fillRect(i*32+2,j*32+2,29,29)
      c.fillStyle='#82aacf'
      c.fillRect(i*32+12,j*32+2,1,29)
    }
  })
  for(const [x0,z0,n,m] of [[36,-142,7,5],[-42,-142,5,7],[147,-130,8,4],[32,46,6,6],[164,205,10,3],[290,-50,5,9]]){
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const x=x0+i*10.1,z=z0+j*9.6
      if(!outside(x,z,8))continue
      for(const off of [-3.1,3.1])box(aluminium,x+off,1.21,z,.15,2.54,.15)
      box(blue,x,2.36,z,8.8,.11,4.21).rotation.x=-.37
      const panel=put(new T.PlaneGeometry(8.67,4.08),cells,x,2.425,z)
      panel.rotation.x=-Math.PI/2-.37
      box(gravel,x,-.047,z,9.2,.048,4.6)
    }
  }
  grandstand(group,-19,-41,-1,[amber,canvas,cream])
  grandstand(group,-19,-99,-1,[amber,canvas,cream])
  box(cream,21,2.35,-43,12,4.8,31)
  box(canvas,21,4.78,-43,12.8,.25,32)
  box(blue,14.95,3.57,-41,.13,2,25.8)
  put(new T.PlaneGeometry(23,3.59),board('СОЛНЕЧНАЯ ДОЛИНА','АВТОДРОМ','#fbce8b'),14.86,5.48,-43).rotation.y=-Math.PI/2
  group.userData.rotors=[]
  const tower=mat(0xe2ddd1,.08,.56)
  for(const [i,[x,z]] of [[-68,-225],[-100,-95],[-118,41],[33,-267],[153,-270],[256,-259],[319,-173],[306,116],[276,207]].entries()){
    const h=35+rand()*11,guide=put(new T.CylinderGeometry(.42,1.25,h,12),tower,x,h/2,z)
    guide.rotation.y=i
    box(tower,x,h,z,2.08,1.7,4.2)
    const rotor=new T.Group()
    rotor.position.set(x,h,z+2.4)
    rotor.rotation.z=rand()*6.28
    group.add(rotor)
    const pieces=kit(rotor)
    pieces.cyl(tower,0,0,0,.61,1.14,10,'z')
    for(let j=0;j<3;j++){
      const a=j*2*Math.PI/3
      const blade=pieces.put(geometry([-.87,1,0,.61,1,0,.37,4,.17,-.24,15,.47,-.77,14.7,.3,-1.12,4,0],null,[0,1,2,0,2,5,5,2,4,2,3,4]),tower)
      blade.rotation.z=a
    }
    group.userData.rotors.push(rotor)
  }
}
