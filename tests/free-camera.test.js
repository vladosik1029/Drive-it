import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {FreeCamera} from '../src/free-camera.js'

const setup=(surface=()=>0)=>{
  const keys=new Set(),camera=new PerspectiveCamera()
  const free=new FreeCamera(keys,surface)
  const car={x:0,z:0,elevation:0,heave:0}
  const draw=(dt=0)=>free.update(camera,dt,car)
  camera.position.set(0,4,8)
  free.start()
  draw()
  return {keys,camera,free,car,draw}
}

test('following tracks the moving car and its airborne height, and switching keeps the camera in place',()=>{
  const {camera,free,car,draw}=setup()
  Object.assign(car,{x:11,z:-18,elevation:6,heave:2.5})
  draw()
  assert.deepEqual(camera.position.toArray(),[11,12.5,-10])
  free.toggleFollow()
  Object.assign(car,{x:18,z:-30,elevation:4,heave:0})
  draw()
  assert.deepEqual(camera.position.toArray(),[11,12.5,-10])
  free.toggleFollow()
  draw()
  assert.deepEqual(camera.position.toArray(),[11,12.5,-10])
  car.x+=3
  draw()
  assert.equal(camera.position.x,14)
})

test('the terrain limits descent in both modes and a follow camera settles back after a crest',()=>{
  const {keys,camera,free,car,draw}=setup(x=>x>=10?20:0)
  car.x=10
  draw()
  assert.equal(camera.position.y,20.75)
  car.x=0
  draw()
  assert.equal(camera.position.y,4)
  free.toggleFollow()
  keys.add('KeyO')
  draw(1)
  assert.equal(camera.position.y,.75)
  keys.delete('KeyO')
  keys.add('KeyU')
  draw(.25)
  assert.equal(camera.position.y,4.75)
})

test('camera movement uses the view heading and leaves the driving keys available',()=>{
  const {keys,camera,free,draw}=setup()
  free.turn(-Math.PI/.008,0)
  assert.ok(camera.getWorldDirection(new Vector3()).z<-.99)
  draw()
  assert.ok(camera.getWorldDirection(new Vector3()).x<-.99)
  for(const key of ['KeyW','KeyQ','ShiftLeft'])keys.add(key)
  draw(.25)
  assert.deepEqual(camera.position.toArray(),[0,4,8])
  keys.add('KeyI')
  keys.add('KeyL')
  draw(.25)
  assert.ok(camera.position.x<0&&camera.position.z<8)
  assert.ok(Math.abs(camera.position.distanceTo(new Vector3(0,4,8))-4)<1e-10)
  assert.ok(keys.has('KeyW')&&keys.has('KeyQ')&&keys.has('ShiftLeft'))
})

test('wheel speed is bounded and stopping lets the standard camera take over',()=>{
  const {camera,free,car,draw}=setup()
  for(let i=0;i<20;i++)free.scroll(-120,0)
  assert.equal(free.speed,120)
  for(let i=0;i<20;i++)free.scroll(3,2)
  assert.equal(free.speed,2)
  free.stop()
  car.x=42
  camera.position.set(1,2,3)
  camera.fov=73
  draw()
  assert.deepEqual(camera.position.toArray(),[1,2,3])
  assert.equal(camera.fov,73)
  free.start()
  draw()
  assert.deepEqual(camera.position.toArray(),[1,2,3])
  assert.equal(free.speed,16)
  assert.equal(free.following,true)
})
