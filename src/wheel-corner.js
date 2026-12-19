import * as T from 'three'
import {batch,kit} from './mesh.js'

const up=new T.Vector3(0,1,0)

export function wheelCorner({root,body,steer,s,z,front,driven,shortTravel,black,trim,chrome,rotor,caliper,gold,spring}){
  const suspension=new T.Group(),strut=new T.Group(),hardware=new T.Group()
  suspension.add(strut,hardware)
  root.add(suspension)
  hardware.visible=false
  const damper=kit(strut)
  damper.cyl(chrome,0,.532,0,.023,.82,12,'y')
  damper.cyl(gold,0,.275,0,.046,.45,16,'y')
  damper.cyl(trim,0,.235,0,.055,.044,16,'y')
  damper.cyl(trim,0,.289,0,.069,.026,16,'y')
  damper.cyl(black,0,.86,0,.055,.113,16,'y')
  for(let n=0;n<6;n++)damper.cyl(black,0,.62+n*.027,0,.035,.01,12,'y')
  damper.cyl(black,0,.882,0,.084,.026,20,'y')
  damper.cyl(chrome,0,.954,0,.042,.034,12,'y')
  const coil=Array.from({length:89},(_,i)=>{
    const t=i/88,a=t*Math.PI*(shortTravel?11:13)
    return new T.Vector3(.066*Math.cos(a),.292+.567*t,.066*Math.sin(a))
  })
  damper.put(new T.TubeGeometry(new T.CatmullRomCurve3(coil),88,.009,7,false),spring)
  batch(strut)

  const hub=new T.Group(),disc=new T.Group(),carrier=new T.Group()
  hub.add(disc,carrier)
  steer.add(hub)
  const brake=kit(disc),knuckle=kit(carrier)
  brake.cyl(rotor,s*.131,0,0,.199,.012,44)
  brake.cyl(rotor,s*.121,0,0,.199,.007,44)
  brake.cyl(trim,s*.141,0,0,.097,.022,30)
  for(let i=0;i<30;i++){
    const a=i/30*Math.PI*2
    const r=i%2?.157:.178
    brake.cyl(black,s*.138,r*Math.cos(a),r*Math.sin(a),.006,.002,7)
    brake.box(trim,s*.127,.193*Math.cos(a),.193*Math.sin(a),.005,.014,.008).rotation.x=a
  }
  brake.cyl(chrome,s*.159,0,0,.032,.016,16)
  for(let i=0;i<5;i++){
    const a=(i+.5)*Math.PI*2/5
    brake.cyl(chrome,s*.154,.073*Math.cos(a),.073*Math.sin(a),.01,.021,8)
  }
  knuckle.cyl(trim,s*.015,0,0,.088,.148,18)
  knuckle.cyl(chrome,s*.074,0,0,.07,.07,20)
  knuckle.box(caliper,s*.115,.045,.18,.083,.167,.077,.022).rotation.x=-.19
  knuckle.box(caliper,s*.149,.045,.185,.028,.12,.064,.016).rotation.x=-.19
  for(const yy of [-.006,.091])knuckle.cyl(chrome,s*.164,yy,.18,.012,.014,7)
  knuckle.box(trim,s*.155,.046,.189,.005,.046,.041,.002)
  knuckle.rod(trim,[-s*.044,-.115,.007],[-s*.044,.093,-.012],.041,12)
  knuckle.rod(chrome,[-s*.04,.02,.025],[-s*.04,.032,.164],.02,10)
  batch(carrier)
  batch(disc)

  const links=[]
  const link=(anchor,ball,r,m,bushing=true)=>{
    const mesh=kit(hardware).cyl(m,0,0,0,r,1,11,'y')
    links.push({mesh,anchor:new T.Vector3(...anchor),ball:new T.Vector3(...ball)})
    if(bushing){
      const mount=kit(body)
      mount.cyl(trim,...anchor,r+.017,.048,16,'z')
      mount.cyl(chrome,anchor[0],anchor[1],anchor[2]+.025,r+.003,.013,8,'z')
    }
  }
  const lower=[-s*.043,-.102,.018]
  link([s*.376,.251,z-.183],lower,.026,chrome)
  link([s*.388,.257,z+.186],lower,.029,chrome)
  link([s*.447,.333,z+(front?.17:.19)],[-s*.045,.027,.154],.015,chrome)
  link([s*.524,.397,z-.145],[-s*.102,-.052,-.057],.012,trim)
  if(!front||shortTravel)link([s*.439,.508,z-.121],[-s*.062,.082,-.043],.023,trim)
  if(driven)link([s*.259,.341,z],[-s*.06,0,0],.021,trim,false)
  const upright=kit(carrier)
  upright.cyl(chrome,...lower,.03,.035,12,'y')
  if(driven)for(let i=0;i<6;i++)upright.cyl(black,-s*(.061+i*.016),0,0,.043-i*.003,.012,17)
  upright.put(new T.TubeGeometry(new T.CatmullRomCurve3([
    [-s*.141,.204,.062],[-s*.167,.127,.126],[-s*.092,.093,.226],[s*.078,.083,.213]
  ].map(p=>new T.Vector3(...p))),18,.012,7,false),black)
  batch(carrier)

  const a=new T.Vector3(),b=new T.Vector3(),delta=new T.Vector3()
  const top=new T.Vector3(s*.597,front?.744:.705,z)
  const foot=new T.Vector3(-s*.089,-.079,-.027)
  function align(o,from,to,base){
    delta.copy(to).sub(from)
    o.position.copy(from).addScaledVector(delta,base)
    o.scale.y=delta.length()
    o.quaternion.setFromUnitVectors(up,delta.normalize())
  }
  function sync(){
    steer.updateMatrix()
    a.copy(foot).applyMatrix4(steer.matrix)
    b.copy(top).applyMatrix4(body.matrix)
    align(strut,a,b,0)
    if(hardware.visible)for(const {mesh,anchor,ball} of links){
      a.copy(anchor).applyMatrix4(body.matrix)
      b.copy(ball).applyMatrix4(steer.matrix)
      align(mesh,a,b,.5)
    }
  }
  return {strut,disc,hardware,sync}
}
