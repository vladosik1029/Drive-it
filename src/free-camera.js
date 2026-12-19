import {Euler,MathUtils,Vector3} from 'three'

const defaultSpeed=16
const groundClearance=.75
const lookSensitivity=.004
const pitchLimit=Math.PI*.48
const {clamp,euclideanModulo}=MathUtils

export class FreeCamera{
  constructor(keys,surfaceHeight){
    this.keys=keys
    this.surfaceHeight=surfaceHeight
    this.position=new Vector3()
    this.rotation=new Euler(0,0,0,'YXZ')
    this.anchor=new Vector3()
    this.nextAnchor=new Vector3()
    this.movement=new Vector3()
    this.active=false
  }
  start(){
    this.active=true
    this.ready=false
    this.following=true
    this.speed=defaultSpeed
  }
  stop(){
    this.active=false
  }
  toggleFollow(){
    this.following=!this.following
    if(this.ready)this.position.y=this.renderedHeight
  }
  turn(dx,dy){
    if(!this.ready)return
    const yaw=this.rotation.y-dx*lookSensitivity
    this.rotation.y=euclideanModulo(yaw+Math.PI,2*Math.PI)-Math.PI
    this.rotation.x=clamp(this.rotation.x-dy*lookSensitivity,-pitchLimit,pitchLimit)
  }
  scroll(deltaY,mode){
    const pixels=deltaY*(mode===1?16:mode===2?120:1)
    this.speed=clamp(this.speed*Math.exp(clamp(-pixels*.003,-.5,.5)),2,120)
  }
  update(camera,dt,car){
    if(!this.active)return
    this.nextAnchor.set(car.x,car.elevation+car.heave,car.z)
    if(!this.ready){
      this.position.copy(camera.position)
      this.rotation.setFromQuaternion(camera.quaternion,'YXZ')
      this.rotation.z=0
      this.ready=true
    }else if(this.following){
      this.position.add(this.nextAnchor).sub(this.anchor)
    }
    this.anchor.copy(this.nextAnchor)

    const {keys}=this
    const forward=Number(keys.has('KeyI'))-Number(keys.has('KeyK'))
    const right=Number(keys.has('KeyL'))-Number(keys.has('KeyJ'))
    const vertical=Number(keys.has('KeyU'))-Number(keys.has('KeyO'))
    const yaw=this.rotation.y,sin=Math.sin(yaw),cos=Math.cos(yaw)
    this.movement.set(right*cos-forward*sin,vertical,-right*sin-forward*cos)
    this.position.addScaledVector(this.movement.normalize(),this.speed*dt)

    const floor=this.surfaceHeight(this.position.x,this.position.z)+groundClearance
    this.renderedHeight=Math.max(this.position.y,floor)
    if(!this.following||vertical)this.position.y=this.renderedHeight
    camera.position.copy(this.position)
    camera.position.y=this.renderedHeight
    camera.quaternion.setFromEuler(this.rotation)
    camera.fov=59
  }
}
