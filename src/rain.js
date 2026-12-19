import * as T from 'three'

// Rain is rendered as two instanced batches: falling streaks and short lived
// road splashes. Positions are camera-relative so density stays useful at speed.
export class Rain{
  constructor(scene){
    this.scene=scene
    this.clock=0
    this.seeds=Float32Array.from({length:3600},()=>Math.random())
    this.group=new T.Group()
    scene.add(this.group)
    this.streaks=this.batch(1200,0xcedfee,0.49,false)
    this.rings=this.batch(180,0xb4c9d8,0.42,true)
    this.streaks.mesh.renderOrder=5
    this.rings.mesh.renderOrder=6
  }
  batch(cap,color,alpha,ring){
    const g=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1)
    g.setIndex(q.index);g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv)
    q.dispose()
    const data=new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage)
    g.setAttribute('drop',data);g.instanceCount=0
    const m=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      uniforms:{tint:{value:new T.Color(color)},opacity:{value:alpha},velocity:{value:new T.Vector3()}},
      defines:ring?{RING:1}:{},
      vertexShader:`
        attribute vec4 drop;
        uniform vec3 velocity;
        varying vec2 uv0;
        varying float fade;
        void main(){
          uv0=uv;
          #ifdef RING
            vec4 p=modelViewMatrix*vec4(drop.xyz+vec3(position.x,0.,position.y)*(.05+.31*drop.w),1.);
            fade=1.-drop.w;
          #else
            vec4 p=modelViewMatrix*vec4(drop.xyz+velocity*position.y*drop.w,1.);
            p.x+=position.x*.015;
            fade=smoothstep(.55,2.1,-p.z)*(1.-smoothstep(10.,17.,-p.z));
          #endif
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        uniform vec3 tint;
        uniform float opacity;
        varying vec2 uv0;
        varying float fade;
        void main(){
          #ifdef RING
            float a=1.-smoothstep(.015,.115,abs(distance(uv0,vec2(.5))-.35));
          #else
            float a=(1.-smoothstep(.08,.5,abs(uv0.x-.5)))*smoothstep(.0,.35,uv0.y)*(1.-smoothstep(.72,1.,uv0.y));
          #endif
          gl_FragColor=vec4(tint,opacity*a*fade);
          #include <colorspace_fragment>
        }`
    })
    const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;this.group.add(mesh)
    return {mesh,data,cap}
  }
  update(car,dt,quality,night,view,surface){
    const q=quality==='low'?0.45:quality==='high'?1:0.72
    dt=Math.min(dt,0.05);this.clock+=dt
    const inside=view===3,n=Math.floor(this.streaks.cap*q),r=this.seeds
    const vx=car.u*Math.sin(car.yaw)+car.v*Math.cos(car.yaw)
    const vz=-car.u*Math.cos(car.yaw)+car.v*Math.sin(car.yaw)
    const wrapped=(x,center)=>x-Math.floor((x-center+13)/26)*26
    const uniforms=this.streaks.mesh.material.uniforms
    uniforms.velocity.value.set(1.7-vx,-13,.8-vz)
    uniforms.opacity.value=night?.52:.43
    let visible=0
    for(let i=0;i<n;i++){
      const x=wrapped(r[i*3]*26+this.clock*1.7,car.x),z=wrapped(r[i*3+1]*26+this.clock*.8,car.z)
      const y=(car.elevation??0)+6*(1-((r[i*3+2]+this.clock*2.1667)%1))
      if(inside&&(x-car.x)**2+(z-car.z)**2<3.2)continue
      this.streaks.data.setXYZW(visible++,x,y,z,.014+.01*r[i])
    }
    this.streaks.mesh.geometry.instanceCount=visible
    this.streaks.data.needsUpdate=true
    const count=Math.floor(this.rings.cap*q)
    for(let i=0;i<count;i++){
      const phase=this.clock*3.4+r[i]
      const seed=(i*17+Math.floor(phase)*5)%3400
      const x=wrapped(r[seed]*26,car.x),z=wrapped(r[seed+1]*26,car.z)
      this.rings.data.setXYZW(i,x,(surface?.(x,z)??0)+.014,z,phase%1)
    }
    this.rings.mesh.visible=count>0;this.rings.mesh.geometry.instanceCount=count
    if(count)this.rings.data.needsUpdate=true
    this.group.visible=true
  }
  dispose(){
    this.scene.remove(this.group)
    for(const child of this.group.children){child.geometry.dispose();child.material.dispose()}
    this.group.clear()
  }
}
