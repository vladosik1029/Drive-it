import * as T from 'three'
import {kit,mat,flat,texture} from './mesh.js'
import {plant} from './forest.js'

export function coast(group,track,rand,outside,trees,shade){
  const {put,box,cyl,rod}=kit(group)
  const shore=track.coastX
  const water=mat(0x87dcef,0.12,0.33)
  water.map=texture(512,512,c=>{
    c.fillStyle='#538a99'
    c.fillRect(0,0,512,512)
    for(let i=0;i<6800;i++){
      const x=rand()*512,y=rand()*512
      c.fillStyle=rand()<0.45?'#0c504f44':rand()<0.9?'#9ecddc66':'#eafaffcc'
      const len=2+rand()**3*38,h=rand()*2.2
      for(const dx of [0,-512])c.fillRect(x+dx,y,len,h)
    }
  })
  water.map.wrapS=water.map.wrapT=T.RepeatWrapping
  water.map.repeat.set(28,78)
  put(new T.PlaneGeometry(900,1600),water,shore+445,-0.43,0).rotation.x=-Math.PI/2
  group.userData.water=water.map
  const rocks=[0x615e5b,0x927c66,0x47474a].map(color=>mat(color))
  const ivory=mat(0xfff0cc),vermilion=mat(0xdd3921),graphite=mat(0x232936,0.31,0.52)
  const blue=mat(0x346085),lamp=flat(0xffe6a3),sail=mat(0xfffbef)
  function boulder(x,z,size){
    const rock=put(new T.DodecahedronGeometry(size),rocks[Math.floor(rand()*3)],x,-0.41,z)
    rock.rotation.set(rand()*2,rand()*3,rand())
    rock.scale.y=0.46+rand()*0.43
  }
  for(let i=0;i<270;i++)boulder(shore-1+rand()*3,-330+rand()*660,0.55+rand()*2)
  function lighthouse(x,z){
    for(let i=0;i<30;i++){
      const a=i/30*2*Math.PI
      boulder(x+Math.cos(a)*7,z+Math.sin(a)*7,2+rand()*2.5)
    }
    cyl(rocks[0],x,0.74,z,8,2.4,22,'y')
    for(let i=0;i<5;i++){
      const r=4-i*0.34
      put(new T.CylinderGeometry(r-0.34,r,5,24),i%2?vermilion:ivory,x,4.4+i*5,z)
      box(graphite,x,4.2+i*5,z+r-0.1,0.63,1.37,0.19)
    }
    cyl(graphite,x,27,z,3.4,0.42,32,'y')
    cyl(lamp,x,28.75,z,1.96,2.95,16,'y')
    cyl(graphite,x,30.23,z,2.36,0.23,24,'y')
    put(new T.ConeGeometry(2.6,2.65,24),vermilion,x,31.61,z)
    rod(graphite,[x,32.5,z],[x,34.36,z],0.07)
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,dx=Math.sin(a),dz=Math.cos(a)
      rod(graphite,[x+dx*2,27,z+dz*2],[x+dx*2,30.25,z+dz*2],0.085)
      rod(graphite,[x+dx*3.2,27,z+dz*3.2],[x+dx*3.2,28.2,z+dz*3.2],0.048)
    }
    put(new T.TorusGeometry(3.2,0.065,6,36),graphite,x,28.2,z).rotation.x=Math.PI/2
    box(ivory,x-5,3.5,z+3,4,3.4,6)
    box(vermilion,x-5,5.25,z+3,4.4,0.45,6.4)
    box(blue,x-5,3.1,z+6.04,1.45,2.3,0.1)
  }
  lighthouse(shore+11,-86)
  for(const [x,z] of [[85,-154],[54,-99],[76,-36],[119,53],[51,125],[82,191]]){
    const a=shore+x
    box(blue,a,0,z,2.6,1.6,8.5,0.6)
    rod(graphite,[a,0,z],[a,13,z],0.1)
    for(const s of [-1,1]){
      const sailGeo=new T.BufferGeometry()
      sailGeo.setAttribute('position',new T.Float32BufferAttribute([a,1.3,z,a,12+s,z,a+1.5,1.3,z+4.9*s],3))
      sailGeo.computeVertexNormals()
      // Keep plane UVs consistent with other geometry when merging.
      sailGeo.setAttribute('uv',new T.Float32BufferAttribute([0,0,0,1,1,0],2))
      put(sailGeo,sail)
    }
  }
  for(let i=0;i<680;i++){
    const x=shore-9-rand()*490,z=rand()*640-320
    if(!outside(x,z,3.4))continue
    if(i%5===0)boulder(x,z,1+rand()*3.5)
    else plant(put,trees[i%3],shade,x,z,1.75+rand(),4.4+rand()*8,i*0.74)
  }
  // Windbreaks follow the inland bends, leaving the ocean side unobstructed.
  for(let i=0;i<track.samples.length;i+=4){
    const p=track.samples[i],side=i%8?1:-1
    const d=side*(track.width/2+7+rand()*19)
    const x=p.x+p.rx*d,z=p.z+p.rz*d
    if(x>shore-18||!outside(x,z,5))continue
    const height=5+rand()*8
    plant(put,trees[(i/4)%3],shade,x,z,2.1+rand(),height,i*2.7)
    if(i%12===0)boulder(x+2,z-2,1.6+rand()*2.9)
  }
  for(let i=0;i<track.samples.length;i+=6){
    const p=track.samples[i],d=track.width/2+0.28
    for(const s of [-1,1]){
      const x=p.x+p.rx*d*s,z=p.z+p.rz*d*s
      box(ivory,x,0.89,z,0.14,0.6,0.14)
      box(vermilion,x,1.09,z,0.16,0.12,0.16)
    }
  }
}
