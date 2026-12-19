import * as T from 'three'
import {mat,flat,kit} from './mesh.js'

// Vector airfield set dressing. The caller adds these meshes before its single
// scene batch, keeping the draw call count independent of the number of props.
export function airfield(group,track,shade,outside){
  const {box:solid,cyl,rod,put}=kit(group)
  // Only large nearby structures need rounded edges at driving distance.
  const box=(m,x,y,z,w,h,d,r)=>solid(m,x,y,z,w,h,d,r>=0.15?r:0)
  const concrete=mat(0x85858a,0.12,0.82),wall=mat(0xb8b8b2,0.04,0.77)
  const lightWall=mat(0xd0cec5,0.02,0.79),roof=mat(0x41464c,0.28,0.68)
  const glass=mat(0x233640,0.55,0.22),metal=mat(0x454b50,0.62,0.37)
  const white=mat(0xe9e6d9,0.06,0.7),yellow=mat(0xffbf32,0.18,0.36)
  const red=mat(0xc94335,0.18,0.43),blue=mat(0x385b6c,0.3,0.48)
  const dark=mat(0x252b30,0.42,0.55),black=mat(0x171b1f,0.2,0.62)
  const glow=flat(0xffd789)
  function footprint(x,z,w,d,angle=0){
    const pad=put(new T.PlaneGeometry(w,d),shade,x,-0.064,z)
    pad.rotation.set(-Math.PI/2,angle,0,'YXZ')
  }
  const place=(x,z,r)=>outside(x,z,r)
  const center=track.samples[0]??{x:0,z:0}

  // Runway center dashes and threshold bars sit directly on the asphalt.
  for(let z=-7;z>=-63;z-=12){
    box(white,0,0.011,z,0.19,0.018,5.6)
    box(white,-track.width*0.34,0.011,z,0.14,0.016,2.4)
    box(white, track.width*0.34,0.011,z,0.14,0.016,2.4)
  }
  for(let i=0;i<8;i++){
    const x=(i-3.5)*1.12
    box(white,center.x+x,0.012,center.z-4.1,0.72,0.018,3.8)
  }
  // Paired runway edge lights along the initial straight.
  for(let z=-7;z>=-95;z-=8)for(const s of [-1,1]){
    const x=s*(track.width/2+1.5)
    if(!place(x,z,0.28))continue
    cyl(metal,x,0.115,z,0.055,0.18,8,'y')
    box(glow,x,0.22,z,0.16,0.09,0.16,0.025)
  }
  // Numbered runway signs and low edge reflectors.
  for(const z of [-18,-42,-66,-90])for(const s of [-1,1]){
    const x=s*(track.width/2+3.4)
    if(!place(x,z,1.3))continue
    box(metal,x,0.75,z,0.09,1.5,0.09)
    box(dark,x,1.52,z,0.72,0.48,0.11,0.035)
    box(yellow,x,1.52,z-0.063,0.52,0.035,0.018)
  }

  // Sculpted air traffic control tower, standing above the hangar line.
  function tower(x,z){
    if(!place(x,z,10))return
    footprint(x-2,z+4,15,20)
    box(concrete,x,2.2,z,12,4.4,11,0.35)
    box(lightWall,x,4.55,z,8.8,1.0,8.5,0.16)
    box(glass,x,6.1,z,12.7,2.8,12.3,0.18)
    box(metal,x,6.1,z,12.95,0.18,12.55)
    for(let i=-2;i<=2;i++)box(metal,x+i*2.35,6.1,z,0.105,2.78,12.45)
    for(const y of [5.08,7.14])box(metal,x,y,z,12.8,0.12,12.48)
    box(roof,x,7.62,z,13.3,0.35,13.1,0.12)
    box(white,x,7.86,z,8.4,0.15,8.2,0.06)
    cyl(metal,x,8.25,z,0.12,0.72,8,'y')
    box(red,x,8.67,z,0.24,0.13,0.24,0.04)
    box(concrete,x,1.0,z+5.68,2.2,2.0,0.28,0.12)
    for(let y=0.55;y<1.6;y+=0.48)box(glass,x,y,z+5.51,0.74,0.23,0.03,0.02)
    box(dark,x,0.07,z+5.75,2.8,0.14,0.5)
    for(const s of [-1,1]){
      box(metal,x+s*7.1,0.48,z,0.19,0.96,0.19)
      box(glow,x+s*7.1,0.99,z,0.27,0.13,0.27,0.03)
    }
    // Narrow service mast behind the cab.
    for(let y=8.3;y<15;y+=1.2)rod(metal,[x,y,z-4],[x,y+1.2,z-4],0.033,5)
    rod(metal,[x,8.3,z-4],[x,15,z-4],0.026,5)
    box(glow,x,15.12,z-4,0.19,0.22,0.19,0.04)
    for(const s of [-1,1])rod(metal,[x,10,z-4],[x+s*1.1,10.6,z-4],0.025,5)
  }
  tower(-32,-71)
  tower(205,-101)

  function hangar(x,z,index){
    if(!place(x,z,23))return
    const w=30,d=25
    footprint(x-3,z+6,w+6,d+12)
    box(lightWall,x,4.55,z,w,9,d,0.22)
    box(roof,x,9.12,z,w+1.4,0.55,d+1.0,0.18)
    // Shallow pitched roof ridge.
    rod(white,[x-w/2,9.15,z-d/2],[x,11.0,z-d/2],0.14,5)
    rod(white,[x,11.0,z-d/2],[x+w/2,9.15,z-d/2],0.14,5)
    box(metal,x,4.15,z+d/2+0.16,w*0.67,7.7,0.38,0.08)
    for(let i=-4;i<=4;i++)box(white,x+i*1.08,4.14,z+d/2+0.39,0.075,7.55,0.08)
    box(red,x,8.25,z+d/2+0.41,w*0.64,0.16,0.1)
    box(blue,x,2.55,z+d/2+0.43,w*0.64,0.09,0.11)
    for(const s of [-1,1]){
      for(let y=1;y<8;y+=1.4)box(metal,x+s*(w/2-0.24),y,z+d/2+0.12,0.12,0.14,0.36)
      box(dark,x+s*(w/2-1),0.16,z+d/2+0.5,1.5,0.28,0.8,0.06)
    }
    // Large painted identity block and orange squadron chevrons.
    box(blue,x,10.0,z-d/2-0.57,14.4,2.6,0.12,0.11)
    box(white,x,10.0,z-d/2-0.66,12.9,1.85,0.08,0.07)
    for(let i=-2;i<=2;i++){
      box(red,x+i*2.08,10.0,z-d/2-0.72,0.19,1.16,0.07,0.03).rotation.z=i%2?0.34:-0.34
    }
    box(dark,x,0.1,z, w+1,0.22,d+1)
    // Dock lamps above the door.
    for(const s of [-1,0,1]){
      box(metal,x+s*7.2,8.35,z+d/2+0.67,0.22,0.3,0.24,0.03)
      box(glow,x+s*7.2,8.16,z+d/2+0.67,0.34,0.09,0.29,0.025)
    }
    if(index===0){
      box(white,x,12.2,z-d/2-0.59,18.3,0.16,0.1)
      box(white,x,7.8,z-d/2-0.59,18.3,0.16,0.1)
    }
  }
  hangar(-57,-115,0)
  hangar(-96,-115,1)
  hangar(134,-126,1)
  hangar(246,11,0)
  hangar(109,28,1)

  // Windsocks, each with a braced mast and a segmented tapered cloth sock.
  function windsock(x,z,angle){
    if(!place(x,z,4.5))return
    cyl(metal,x,3.05,z,0.074,6.1,8,'y')
    for(const s of [-1,1])rod(metal,[x,0.2,z],[x+s*0.55,3.25,z],0.023,5)
    const dx=Math.sin(angle),dz=Math.cos(angle),len=3.4
    rod(white,[x,5.72,z],[x+dx*len,5.16,z+dz*len],0.115,7)
    rod(red,[x+dx*0.76,5.59,z+dz*0.76],[x+dx*len,5.16,z+dz*len],0.10,7)
    rod(white,[x+dx*1.48,5.49,z+dz*1.48],[x+dx*len,5.16,z+dz*len],0.078,7)
    cyl(metal,x,6.16,z,0.19,0.11,12,'y')
    box(glow,x,6.28,z,0.2,0.15,0.2,0.03)
  }
  windsock(-27,-34,0.45)
  windsock(29,-55,-0.5)
  windsock(157,-126,0.9)

  // Parked lightweight trainer aircraft. Their low-poly silhouettes read
  // from trackside, while shared finishes are merged in the caller's batch.
  function plane(x,z,angle,paint){
    if(!place(x,z,9.5))return
    footprint(x-0.8,z+1.6,1.3,17,angle)
    footprint(x-0.8,z+1.6,15.8,2.4,angle)
    const bodyRoot=new T.Group()
    group.add(bodyRoot)
    bodyRoot.position.set(x,0,z)
    bodyRoot.scale.setScalar(1.7)
    bodyRoot.rotation.y=angle
    const p=kit(bodyRoot)
    p.rod(paint,[0,0.81,-5.3],[0,0.78,4.4],0.35,12)
    p.cyl(paint,0,0.83,-5.05,0.37,0.52,12,'z')
    p.cyl(metal,0,0.79,4.36,0.12,0.22,10,'z')
    // tapered wings and tailplane
    p.strip(paint,[[[-4.8,1.12,-0.05],[-0.5,0.9,-0.6],[0.5,0.9,-0.6],[4.8,1.12,-0.05]],
      [[-4.3,1.08,1.15],[-0.47,0.88,0.8],[0.47,0.88,0.8],[4.3,1.08,1.15]]])
    p.box(white,0,0.92,3.85,3.75,0.1,0.88)
    p.box(red,0,1.62,3.97,0.13,1.68,1.05,0.055).rotation.x=0.36
    p.box(white,0,1.92,4.07,0.15,0.23,1.05).rotation.x=0.36
    p.box(glass,0,1.21,-1.6,0.69,0.58,2.1,0.19)
    for(const s of [-1,1]){
      p.rod(metal,[s*0.14,0.62,-2.5],[s*1.25,0.11,-0.3],0.055,6)
      p.rod(metal,[s*0.14,0.62,2.35],[s*1.18,0.11,0.95],0.055,6)
      p.cyl(black,s*1.25,0.12,-0.3,0.17,0.11,10)
      p.cyl(black,s*1.18,0.12,0.95,0.17,0.11,10)
      p.box(red,s*4.44,0.99,0.28,0.22,0.08,0.15,0.03)
    }
    p.rod(metal,[-0.56,0.22,4.42],[0.56,0.22,4.42],0.035,6)
    p.box(black,0,0.89,-5.43,0.12,2.28,0.08).rotation.z=1.03
    p.cyl(glow,0,0.9,-5.48,0.15,0.06,12,'z')
    // Bake the parked-plane pose and flatten its meshes into the supplied
    // group. The caller can then batch by material with the rest of the set.
    bodyRoot.updateMatrix()
    const world=new T.Matrix4()
    for(const mesh of bodyRoot.children.slice()){
      mesh.updateMatrix()
      world.multiplyMatrices(bodyRoot.matrix,mesh.matrix)
      mesh.geometry.applyMatrix4(world)
      mesh.position.set(0,0,0)
      mesh.rotation.set(0,0,0)
      mesh.scale.set(1,1,1)
      group.add(mesh)
    }
    group.remove(bodyRoot)
  }
  plane(-24,-51,-1.24,blue)
  plane(26,-42,1.85,red)
  plane(140,-97,-0.8,blue)

  // Fuel farm and fire-response equipment as small, legible silhouettes.
  for(const [x,z,r] of [[-139,-36,5],[140,-58,5]])if(place(x,z,8)){
    cyl(white,x,3.1,z,r,6.2,20,'y')
    cyl(roof,x,6.25,z,r*1.02,0.26,20,'y')
    box(red,x,4.2,z+r+0.03,r*1.75,0.26,0.12,0.05)
    box(dark,x,0.16,z,r*2+1,0.3,r*2+1)
    for(const s of [-1,1]){
      cyl(metal,x+s*(r+0.9),0.85,z,0.07,1.7,8,'y')
      box(yellow,x+s*(r+0.9),1.68,z,0.23,0.18,0.23,0.03)
    }
  }
  for(const [x,z] of [[-42,-78],[43,-83],[-124,-119],[129,-128]])if(place(x,z,2)){
    box(red,x,0.8,z,1.1,1.6,0.8,0.12)
    box(white,x,0.77,z-0.43,0.92,0.62,0.08,0.03)
    box(dark,x,0.12,z,1.4,0.24,1.08)
  }

  // Tall apron floodlight masts, kept well beyond the runway shoulders.
  for(const [x,z] of [[-48,-86],[39,-62],[-92,-93],[91,-123]])if(place(x,z,4)){
    cyl(metal,x,8.6,z,0.09,17.2,8,'y')
    for(let i=-2;i<=2;i++){
      box(glow,x+i*0.53,17.38,z,0.48,0.24,0.18,0.035)
      box(metal,x+i*0.53,17.62,z,0.5,0.06,0.19)
    }
    box(dark,x,0.12,z,0.68,0.24,0.68,0.08)
  }
}
