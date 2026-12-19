import * as T from 'three'

export const presets={
  low:{name:'Быстро',resolution:0.80,maxWidth:1440,shadows:0,smoke:28},
  standard:{name:'Баланс',resolution:1,maxWidth:2100,shadows:1024,smoke:64},
  high:{name:'Детально',resolution:1,maxWidth:3200,shadows:2048,smoke:96}
}
export const qualityName=key=>Object.hasOwn(presets,key)?key:'standard'

export function setShadows(world){
  const {sun,renderer,graphics}=world
  const size=graphics.shadows
  sun.castShadow=renderer.shadowMap.enabled=!!size
  renderer.shadowMap.type=T.PCFShadowMap
  const sh=sun.shadow
  if(sh.map&&sh.map.width!==size){
    sh.map.dispose()
    sh.map=null
  }
  sh.mapSize.set(size||512,size||512)
  sh.normalBias=0.024
  sh.bias=-0.00024
  sh.radius=size===2048?2.5:1.55
  sh.intensity=0.86
  const r=world.course?size===2048?19:13:6
  Object.assign(sh.camera,{left:-r,right:r,bottom:-r,top:r,near:0.5,far:110})
  sh.camera.updateProjectionMatrix()
  // Keep the projection grid stable as the light follows the car.
  world.shadowStep=2*r/(size||512)
}

const direction=new T.Vector3(),across=new T.Vector3(),up=new T.Vector3()
export function aimSun(world,x,z,y=0){
  const {sun,shadowStep}=world
  const d=world.sunVector
  direction.copy(d).normalize()
  across.crossVectors(sun.up,direction).normalize()
  up.crossVectors(direction,across)
  const target=sun.target.position.set(x,y,z)
  for(const axis of [across,up]){
    const distance=target.dot(axis)
    target.addScaledVector(axis,Math.round(distance/shadowStep)*shadowStep-distance)
  }
  sun.position.copy(target).add(d)
}

export function prepareVehicle(model){
  const wheels=new Set(model.wheels.map(w=>w.wheel))
  model.root.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material
    // Keep fine trim, upholstery and brake hardware out of the depth pass.
    o.castShadow=m.vertexColors||m===model.glass||o.parent.name==='wing'||
      (wheels.has(o.parent)&&m.roughness===0.85)
    o.receiveShadow=m.isMeshStandardMaterial
  })
}
export function prepareScene(group){
  for(const o of group.children){
    if(!o.isMesh)continue
    o.receiveShadow=!!o.material.isMeshStandardMaterial
    o.geometry.computeBoundingBox()
    const {min,max}=o.geometry.boundingBox
    o.castShadow=!!o.material.userData.castCourseShadow||
      max.y>0.42&&max.y<28&&min.y<9&&!o.material.transparent&&!o.material.alphaTest
  }
}

// A single camera-facing draw for the whole smoke plume, including the peer.
export class Smoke{
  constructor(scene,map){
    this.pool=Array.from({length:96},()=>({position:new T.Vector3(),visible:false}))
    const quad=new T.PlaneGeometry(1,1)
    const geometry=new T.InstancedBufferGeometry()
    geometry.setIndex(quad.index)
    geometry.setAttribute('position',quad.attributes.position)
    geometry.setAttribute('uv',quad.attributes.uv)
    this.centres=new T.InstancedBufferAttribute(new Float32Array(this.pool.length*4),4).setUsage(T.DynamicDrawUsage)
    this.factors=new T.InstancedBufferAttribute(new Float32Array(this.pool.length*3),3).setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('centreSize',this.centres)
    geometry.setAttribute('angleAlpha',this.factors)
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{cloud:{value:map},tint:{value:new T.Color()}},
      vertexShader:`
        attribute vec4 centreSize;
        attribute vec3 angleAlpha;
        varying vec2 vUv;
        varying float opacity;
        varying float height;
        void main(){
          float c=cos(angleAlpha.x),s=sin(angleAlpha.x);
          vec4 p=modelViewMatrix*vec4(centreSize.xyz,1.);
          vec2 offset=mat2(c,s,-s,c)*position.xy*centreSize.w;
          p.xy+=offset;
          height=centreSize.y-angleAlpha.z+dot(offset,viewMatrix[1].xy);
          gl_Position=projectionMatrix*p;
          vUv=uv;
          opacity=angleAlpha.y;
        }`,
      fragmentShader:`
        uniform sampler2D cloud;
        uniform vec3 tint;
        varying vec2 vUv;
        varying float opacity;
        varying float height;
        void main(){
          float alpha=texture2D(cloud,vUv).a*opacity*smoothstep(.02,.26,height);
          gl_FragColor=vec4(tint,alpha);
          #include <colorspace_fragment>
        }`
    })
    this.mesh=new T.Mesh(geometry,material)
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=2
    this.clear()
    scene.add(this.mesh)
  }
  lighting(id){
    this.mesh.material.uniforms.tint.value.set([0xede8e4,0xffd5c9,0xcad3dd,0xe6ecf2,0x948ac3,0xe1e7e4,0xd4d0c3,0xc2b59b,0xc2b59b,0xd4a180][id]??0xede8e4)
    this.density=id===4?0.57:0.87
  }
  clear(){
    this.pool.forEach(p=>p.visible=false)
    this.mesh.visible=false
  }
  emit(x,z,alpha,max,y=0){
    const p=this.pool.find((o,i)=>i<max&&!o.visible)
    if(!p)return
    p.visible=true
    p.position.set(x,y+0.22,z)
    p.ground=y
    p.alpha=alpha
    p.life=1
    p.vx=(Math.random()-0.35)*0.84
    p.vz=(Math.random()-0.5)*0.55
    p.angle=Math.random()*6.28
    p.size=0.8+Math.random()*0.5
  }
  update(dt){
    let n=0
    for(const p of this.pool)if(p.visible){
      p.life-=dt*0.84
      if(p.life<=0){p.visible=false;continue}
      const v=p.position
      v.x+=dt*p.vx
      v.z+=dt*p.vz
      v.y+=dt*(0.39+p.size*0.35)
      p.angle+=dt*p.vx
      this.centres.setXYZW(n,v.x,v.y,v.z,0.7+4.3*p.size*(1-p.life))
      this.factors.setXYZ(n++,p.angle,p.life*p.life*p.alpha*this.density,p.ground)
    }
    this.mesh.visible=n>0
    this.mesh.geometry.instanceCount=n
    if(n)this.centres.needsUpdate=this.factors.needsUpdate=true
  }
}
