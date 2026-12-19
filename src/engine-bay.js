import * as T from 'three'
import {mat,texture} from './mesh.js'

const layouts=[
  {label:'KAITO / SR 20',count:4,color:0xb83028,turbo:true},
  {label:'NORD / 3.2 SIX',count:6,color:0x44464b,throttles:true},
  {label:'VANDAL / 5.0 V8',count:4,banks:2,color:0x3e5e86},
  {label:'RIKA / R 220',count:4,color:0xd9a834,throttles:true},
  {label:'SORA / 3.0 TURBO',count:6,color:0x895d9e,turbo:true},
  {label:'BOREAL / V6',count:3,banks:2,color:0x4d7878},
  {label:'KESTREL / 2.0 CUP',count:4,color:0xa6a7a4,transverse:true,throttles:true},
  {label:'TAIGA / 1.6 RS',count:4,color:0xa03b28,transverse:true,turbo:true},
  {label:'VOLNA / 1.6 TWIN CAM',count:4,color:0x7d8c47,transverse:true,throttles:true},
  {label:'FJORD / 2.0 T4',count:4,color:0x294978,turbo:true},
  {label:'MERIDIAN / 4.6 V8',count:4,banks:2,color:0xcb682e,throttles:true},
  {label:'LYNX / 3.0 V6',count:3,banks:2,color:0x564f48,throttles:true}
]

export function engineBay(bay,{id,L,zf,zr,frontGlass,paint,black,trim,chrome,red}){
  const {put,box,cyl,rod}=bay
  const {label,count,banks=1,color,transverse,turbo,throttles}=layouts[id]??layouts[0]
  const casting=mat(0x9ca5ab,.63,.49),dark=mat(0x30363c,.57,.59)
  const cover=mat(color,.44,.32),hose=mat(0x161b22,.02,.72),wire=mat(0x85584a,.2,.52)
  const heat=mat(0x9c7658,.68,.43),silicone=mat(turbo?0x304d71:0x484b4f,.12,.55)
  const reservoir=mat(0xc8c1a8,.06,.52),warning=mat(0xe4a632,.25,.45)
  const face=mat(0xffffff,.34,.5)
  face.map=texture(512,80,(c,w,h)=>{
    c.fillStyle='#24282e';c.fillRect(0,0,w,h)
    c.fillStyle='#e2e4df';c.font='bold 44px Arial';c.textAlign='center'
    c.fillText(label,w/2,57)
  })
  const front=-L+.26,cowl=frontGlass-.024
  const center=transverse?zf+.033:(front+cowl)*.5+.058
  const engineX=transverse?.145:0
  const long=(count===6?.87:count===3?.57:.65)
  const step=(long-.13)/(count-1)
  const at=(u,y,v)=>transverse?[engineX+v,y,center-u]:[u,y,center+v]
  const block=(m,u,y,v,w,h,d,r)=>box(m,...at(u,y,v),transverse?d:w,h,transverse?w:d,r)
  const engineCylinder=(m,u,y,v,r,h,n=12,axis='y')=>cyl(m,...at(u,y,v),r,h,n,transverse&&axis!=='y'?(axis==='x'?'z':'x'):axis)
  const pipe=(m,points,r,n=10)=>{
    const pts=points.map(p=>new T.Vector3(...p))
    put(new T.TubeGeometry(new T.CatmullRomCurve3(pts),Math.max(8,pts.length*5),r,n,false),m)
  }
  const joint=(a,b,r)=>{
    rod(silicone,a,b,r)
    const dir=new T.Vector3(...b).sub(new T.Vector3(...a))
    for(const t of [.12,.87]){
      const p=new T.Vector3(...a).addScaledVector(dir,t)
      const mesh=cyl(chrome,p.x,p.y,p.z,r+.002,.008,12,'y')
      mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize())
    }
  }
  const bolt=(x,y,z,r=.012)=>cyl(chrome,x,y,z,r,.011,6,'y')

  // Inner wings, firewall, scuttle and boxed chassis rails.
  box(black,0,.473,(front+cowl)*.5,1.32,.052,cowl-front,.022)
  box(dark,0,.608,cowl,1.56,.228,.062,.025)
  box(trim,0,.741,cowl-.048,1.58,.04,.108,.022)
  for(let i=-11;i<=11;i++)box(black,i*.057,.764,cowl-.046,.037,.006,.052,.002)
  for(const s of [-1,1]){
    box(paint,s*.753,.605,(front+cowl)*.5,.145,.16,cowl-front,.04)
    box(trim,s*.667,.296,0,.09,.121,L*1.72,.023)
    box(black,s*.622,.484,(front+cowl)*.5,.13,.115,cowl-front,.04)
    cyl(paint,s*.597,.630,zf,.146,.204,20,'y')
    cyl(casting,s*.597,.739,zf,.111,.023,24,'y')
    cyl(hose,s*.597,.755,zf,.053,.014,18,'y')
    bolt(s*.597,.766,zf,.022)
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3
      bolt(s*.597+.079*Math.cos(a),.757,zf+.079*Math.sin(a),.010)
    }
    rod(casting,[s*.681,.543,L-.22],[-s*.68,.73,L-.57],.016)
    put(new T.TorusGeometry(.051,.012,7,18),red,s*.49,.271,s*(L-.07))
    box(black,s*.624,.45,zr,.141,.35,.64,.06)
  }
  if([0,2,3,6,7,8,9,10,11].includes(id)){
    const bend=zf+.218
    pipe(chrome,[[-.55,.755,zf],[-.38,.758,bend],[0,.751,bend+.043],[.38,.758,bend],[.55,.755,zf]],.017)
  }

  // Block, gearbox, cylinder head castings and gasket seams.
  block(casting,0,.517,0,banks===2?.621:.326,.145,long,.041)
  block(dark,0,.456,.027,banks===2?.475:.271,.105,long*.85,.034)
  engineCylinder(casting,0,.52,long*.58,.141,.153,16,'z')
  engineCylinder(dark,0,.514,long*.72,.104,.158,14,'z')
  for(let i=0;i<5;i++)block(casting,0,.596,long*.51+i*.041,.224-i*.02,.018,.014,.005)
  const bankOffsets=banks===2?[-.194,.194]:[0]
  for(const u of bankOffsets){
    const headWidth=banks===2?.218:.344
    const bankSide=u<0?-1:1
    block(casting,u,.615,0,headWidth,.092,long+.025,.027)
    block(hose,u,.668,0,headWidth+.006,.019,long+.021,.009)
    block(cover,u,.697,0,headWidth,.062,long+.009,.025)
    for(const edge of [-1,1]){
      block(casting,u+edge*(headWidth*.405),.732,0,.013,.008,long-.032,.003)
      for(let j=0;j<count;j++){
        const v=-long/2+.065+j*step
        engineCylinder(chrome,u+edge*headWidth*.379,.736,v,.008,.014,6)
      }
    }
    for(let j=0;j<count;j++){
      const v=-long/2+.065+j*step
      block(hose,u+.012,.732,v,.078,.026,.057,.009)
      block(trim,u+.059,.728,v,.033,.026,.027,.005)
      pipe(wire,[at(u+.069,.729,v),at(u+.09,.732,v+.016),at(u+.106,.716,v+.032)],.004,6)
    }
    rod(hose,at(u+.106,.716,-long/2+.091),at(u+.106,.716,long/2-.022),.013,8)
    if(banks===2){
      for(let j=0;j<count;j++){
        const v=-long/2+.065+j*step
        pipe(heat,[at(u+bankSide*.084,.585,v),at(u+bankSide*.153,.559,v),at(bankSide*.419,.514,v+.051),at(bankSide*.415,.47,v+.125)],.023,8)
      }
    }
  }
  const tag=put(new T.PlaneGeometry(transverse?long*.87:.256,transverse?.056:long*.13),face,...at(banks===2?0:-.065,.735,banks===2?-.037:-.075))
  tag.rotation.x=-Math.PI*.5
  if(!transverse&&banks===1)tag.rotateZ(Math.PI*.5)
  engineCylinder(hose,banks===2?-.191:-.079,.744,long*.33,.039,.025,20)
  for(let i=0;i<3;i++)block(trim,banks===2?-.191:-.079,.759,long*.33+.013*(i-1),.065,.006,.005)

  // Intake runner count matches cylinder count on each bank.
  for(const u of bankOffsets)for(let j=0;j<count;j++){
    const v=-long*.5+.065+j*step
    const runner=banks===2?0:-.291
    pipe(casting,[at(u-.071,.647,v),at((u+runner)*.5,.69,v),at(runner,.659,v-.013),at(runner,.624,v-.025)],.028,10)
    if(throttles){
      engineCylinder(dark,runner,.648,v-.025,.046,.039,18)
      engineCylinder(chrome,runner,.677,v-.025,.049,.015,18)
      engineCylinder(hose,runner,.686,v-.025,.034,.005,16)
      engineCylinder(heat,runner,.689,v-.025,.024,.004,16)
    }
    if(banks===1){
      const collector=turbo?.357:.405
      pipe(heat,[at(.172,.626,v),at(.256,.622,v),at(collector,.583,v-.042),at(collector,.559,v-.115)],.023,8)
    }
  }
  if(!throttles){
    block(dark,banks===2?0:-.32,.658,-.01,banks===2?.253:.128,.083,long*.91,.035)
    for(let n=0;n<6;n++)block(trim,banks===2?0:-.32,.704,-long*.34+n*long*.133,banks===2?.224:.106,.012,.014,.005)
  }
  for(const u of banks===2?[-.33,.33]:[-.331]){
    rod(chrome,at(u,.633,-long*.45),at(u,.633,long*.45),.013,10)
    for(let j=0;j<count;j++)engineCylinder(red,u,.623,-long*.5+.065+j*step,.012,.04,10)
  }

  // Timing face, accessory pulleys, tensioner and serpentine belt.
  block(dark,0,.569,-long*.54,banks===2?.606:.345,.20,.074,.025)
  const pulleys=[[-.115,.622,.058],[.128,.628,.055],[.145,.505,.038],[-.024,.499,.071]]
  for(const [u,y,r] of pulleys){
    engineCylinder(hose,u,y,-long*.61,r,.043,28,'z')
    engineCylinder(casting,u,y,-long*.65,r*.8,.012,24,'z')
    engineCylinder(chrome,u,y,-long*.667,r*.26,.013,8,'z')
  }
  put(new T.TubeGeometry(new T.CatmullRomCurve3([
    [-.173,.627],[-.138,.675],[.115,.68],[.178,.648],[.184,.509],[.022,.457],[-.09,.444],[-.151,.516]
  ].map(([u,y])=>new T.Vector3(...at(u,y,-long*.615))),true),48,.011,7,true),hose)

  const radiatorZ=front-.019
  box(dark,0,.471,radiatorZ,1.222,.337,.104,.02)
  for(const x of [-.566,.566])box(casting,x,.479,radiatorZ,.115,.346,.113,.015)
  for(let j=0;j<21;j++)box(casting,0,.321+j*.014,radiatorZ-.052,1.01,.004,.014)
  for(let j=-13;j<=13;j++)box(trim,j*.037,.459,radiatorZ-.059,.005,.292,.009)
  box(casting,0,.652,radiatorZ,1.292,.028,.137,.018)
  bolt(-.537,.673,radiatorZ,.035)
  for(const x of [-.273,.273]){
    cyl(hose,x,.474,radiatorZ+.057,.154,.018,24,'z')
    put(new T.TorusGeometry(.143,.012,8,24),dark,x,.474,radiatorZ+.083)
    cyl(trim,x,.474,radiatorZ+.081,.049,.039,16,'z')
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7
      box(casting,x+.094*Math.cos(a),.474+.094*Math.sin(a),radiatorZ+.074,.098,.035,.01).rotation.z=a+.30
    }
  }
  for(const s of [-1,1]){
    pipe(hose,[[s*.466,.615,radiatorZ], [s*.416,.637,radiatorZ+.145], [s*.353,.631,center-.31],at(s*.14,.595,-long*.32)],s<0?.028:.037)
  }
  if(turbo){
    const [x,y,z]=at(.374,.603,-long*.275)
    put(new T.TorusGeometry(.069,.034,12,24),casting,x,y,z)
    cyl(chrome,x,y,z-.015,.055,.06,24,'z')
    cyl(hose,x,y,z-.049,.039,.012,20,'z')
    cyl(heat,x,y,z+.064,.076,.059,22,'z')
    pipe(heat,[[x,y,z+.09],[x+.059,y-.065,z+.173],[x+.07,y-.145,z+.23]],.039)
    pipe(chrome,[[x,y+.068,z],[x+.144,y+.054,z-.077],[.538,.463,radiatorZ-.126]],.037)
    joint([x+.068,y+.062,z-.035],[x+.132,y+.054,z-.066],.042)
    box(casting,0,.341,radiatorZ-.138,1.08,.208,.108,.016)
    for(let j=0;j<12;j++)box(dark,0,.253+j*.015,radiatorZ-.194,1.02,.005,.009)
    pipe(chrome,[[-.52,.371,radiatorZ-.121],[-.529,.581,radiatorZ],at(-.371,.668,-long*.4)],.04)
    joint([-.526,.49,radiatorZ-.063],[-.526,.57,radiatorZ-.035],.044)
    pipe(wire,[[x+.08,y,z],[x+.151,y+.029,z+.071],[x+.12,y-.036,z+.141]],.007,7)
  }
  if(!throttles||turbo){
    box(black,-.485,.607,front+.277,.237,.146,.257,.027)
    for(let i=0;i<5;i++)box(trim,-.485,.686,front+.181+i*.039,.194,.013,.011,.003)
    const a=turbo?at(.374,.603,-long*.275):at(banks===2?0:-.3,.663,-long*.38)
    joint([-.353,.633,front+.286],[-.288,.644,front+.316],.047)
    pipe(hose,[[-.35,.633,front+.286],[-.182,.644,front+.315],[a[0],a[1],a[2]-.113],a],.045)
  }

  // Battery, fuse carrier, expansion tank and brake reservoir.
  const serviceZ=cowl-.155
  box(black,.481,.597,serviceZ,.241,.166,.228,.024)
  box(dark,.481,.689,serviceZ,.254,.028,.235,.013)
  for(const s of [-1,1]){
    cyl(s>0?red:casting,.481+s*.086,.712,serviceZ-.064,.026,.028,12,'y')
    pipe(s>0?red:hose,[[.481+s*.086,.722,serviceZ-.064],[.477+s*.12,.72,serviceZ-.09],[.579,.644,cowl]],.011)
  }
  box(hose,.465,.713,serviceZ,.027,.015,.243,.005)
  box(black,.639,.643,serviceZ-.264,.135,.138,.193,.018)
  for(let i=0;i<3;i++)box(trim,.638,.718,serviceZ-.32+i*.046,.107,.008,.026,.003)
  box(reservoir,-.443,.650,serviceZ,.163,.092,.146,.027)
  cyl(black,-.445,.711,serviceZ,.038,.024,18,'y')
  cyl(dark,-.452,.609,cowl-.043,.104,.048,24,'z')
  for(const x of [-.467,-.42])pipe(chrome,[[x,.61,serviceZ-.033],[x,.59,serviceZ-.08],[-.612,.548,serviceZ-.134],[-.676,.507,zf-.225]],.005,6)
  box(reservoir,.627,.605,front+.046,.188,.18,.151,.034)
  cyl(warning,.628,.708,front+.046,.043,.021,20,'y')
  pipe(hose,[[.61,.594,front+.096],[.53,.614,front+.15],[.468,.619,radiatorZ]],.013)
  for(const s of [-1,1]){
    pipe(hose,[[s*.677,.702,cowl],[s*.694,.699,cowl-.19],[s*.71,.661,zf],[s*.658,.634,front]],.012,8)
    for(let i=0;i<4;i++)bolt(s*.756,.683,front+.19+i*(cowl-front-.24)/4,.009)
  }
  box(dark,0,.622,L-.224,1.61,.248,.111,.025)
  box(trim,0,.553,L-.36,1.56,.05,.68,.03)
}
