import * as T from 'three'
import {puddlePoint,roadPuddles} from './puddles.js'

export function addPuddles(course,track){
  const patches=roadPuddles(track)
  if(!patches.length)return
  const positions=[],colors=[],normals=[],indices=[]
  const segments=40
  const shade=new T.Color(track.id===4?0x484351:0x424a51)
  const addVertex=(x,z,alpha,light)=>{
    positions.push(x,.006,z)
    normals.push(0,1,0)
    colors.push(shade.r*light,shade.g*light,shade.b*light,alpha)
  }
  for(const patch of patches){
    const start=positions.length/3
    addVertex(patch.x,patch.z,.87,.81)
    for(const [ring,radius] of [.55,.87,1].entries()){
      const base=positions.length/3
      for(let i=0;i<segments;i++){
        const angle=i/segments*2*Math.PI
        const p=puddlePoint(patch,angle,radius)
        const variation=.12*Math.sin(2*angle+patch.phase)+.07*Math.cos(5*angle-patch.phase)
        addVertex(p.x,p.z,[.87,.59,0][ring],.88+.09*ring+variation)
        const next=(i+1)%segments
        if(ring===0)indices.push(start,base+next,base+i)
        else indices.push(base-segments+i,base-segments+next,base+i,base+i,base-segments+next,base+next)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  geometry.setIndex(indices)
  const material=new T.MeshStandardMaterial({
    vertexColors:true,transparent:true,depthWrite:false,roughness:.13,metalness:.48,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  })
  const puddles=new T.Mesh(geometry,material)
  puddles.name='puddles'
  course.add(puddles)
}
