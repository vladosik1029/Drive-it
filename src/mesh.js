import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

export const mat=(color,metalness=0,roughness=0.65)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
export const flat=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide})
export function texture(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w
  c.height=h
  draw(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=4
  return t
}
export function geometry(pos,uv,index){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  if(index)g.setIndex(index)
  g.computeVertexNormals()
  return g
}
export function kit(group){
  function put(g,m,x=0,y=0,z=0){
    const o=new T.Mesh(g,m)
    o.position.set(x,y,z)
    group.add(o)
    return o
  }
  function box(m,x,y,z,w,h,d,r){
    return put(r?new RoundedBoxGeometry(w,h,d,r<0.025?1:2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
  }
  function cyl(m,x,y,z,r,h,n=32,axis='x'){
    const o=put(new T.CylinderGeometry(r,r,h,n),m,x,y,z)
    if(axis==='x')o.rotation.z=Math.PI/2
    if(axis==='z')o.rotation.x=Math.PI/2
    return o
  }
  function rod(m,a,b,r=0.01,n=6){
    const v=new T.Vector3(...a),d=new T.Vector3(...b).sub(v)
    const o=put(new T.CylinderGeometry(r,r,d.length(),n),m)
    o.position.copy(v).addScaledVector(d,0.5)
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
    return o
  }
  function strip(m,rows){
    const pos=[],uv=[],idx=[],w=rows[0].length
    rows.forEach((row,i)=>row.forEach((point,j)=>{
      pos.push(...point)
      uv.push(j/(w-1),i/(rows.length-1))
      const k=i*w+j
      if(i&&j)idx.push(k-w-1,k-w,k,k-w-1,k,k-1)
    }))
    return put(geometry(pos,uv,idx),m)
  }
  return {put,box,cyl,rod,strip}
}
// Batch each rigid part separately and keep the deformable panels independent of the wheels.
export function batch(group){
  const buckets=new Map()
  for(const o of group.children.slice()){
    if(!o.isMesh)continue
    o.updateMatrix()
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry
    g.applyMatrix4(o.matrix)
    g.clearGroups()
    if(!buckets.has(o.material))buckets.set(o.material,[])
    buckets.get(o.material).push(g)
    group.remove(o)
  }
  for(const [m,gs] of buckets)group.add(new T.Mesh(mergeGeometries(gs),m))
}
export function dispose(o){
  const resources=new Set()
  o.traverse(child=>{
    if(child.isMesh)resources.add(child.geometry)
    if(child.material?.map)resources.add(child.material.map)
    if(child.material)resources.add(child.material)
  })
  for(const resource of resources)resource.dispose()
  o.removeFromParent()
}
