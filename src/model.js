import * as T from 'three'
import {mat,flat,kit,batch,texture} from './mesh.js'
import {cars} from './data.js'
import {cockpit} from './cockpit.js'

import {appearance,axleStyle} from './appearance.js'
import {customRim} from './rims.js'
import {bodyKits,compactBody} from './bodykits.js'
import {bodies,bodySection,factoryLivery,motorsportFascias} from './motorsport-body.js'
import {engineBay} from './engine-bay.js'
import {wheelCorner} from './wheel-corner.js'
import {livery,headlightColors,bonnetCarbon,addGlow,tyrePrint} from './decals.js'

export function buildModel(id,look){
  id=cars[id]?.styleId??0
  const spec=cars[id], L=spec.length/2, zf=-spec.base*(1-spec.front),zr=spec.base*spec.front
  const cup=id===6,rally=id===7,compact=cup||rally
  const profile=bodies[id],gravel=spec.discipline==='rally',prototype=spec.body.rearEngine
  const style=appearance(spec,look)
  const root=new T.Group(),body=new T.Group()
  root.add(body)
  if(style.glow)addGlow(root,style,L)
  const paint=mat(style.paint,[.46,.06,.76,.96][style.finish],[.215,.86,.27,.09][style.finish]),black=mat(0x12141a,0.25,0.34),rubber=mat(0x101115,0,0.85)
  const trim=mat(0x282930,0.55,0.3),glass=mat(0x18202d,0.64,0.145)
  glass.transparent=true
  glass.opacity=[.68,.37,.78,.92][style.tint]
  glass.depthWrite=false
  glass.side=T.DoubleSide
  glass.forceSinglePass=true
  const chrome=mat(0xbabdc7,0.86,0.23)
  const red=mat(0xe62613,0.28,0.29),tail=flat(0xff2914),led=flat(headlightColors[style.lamps]),orange=flat(0xff781f)
  const accent=mat(style.accent,.39,.27)
  const bonnetPaint=[paint,null,accent][style.hood]??bonnetCarbon()
  const roofPaint=[id===3||id===5||prototype?black:paint,black,accent][style.roof]
  paint.vertexColors=true
  led.fog=orange.fog=false
  const panels=[]
  const panel=name=>{
    const existing=panels.find(g=>g.name===name)
    if(existing)return kit(existing)
    const g=new T.Group()
    g.name=name
    panels.push(g)
    body.add(g)
    return kit(g)
  }
  const chassis=panel('chassis')
  const {box,strip,rod}=chassis
  box(black,0,0.33,0,1.56,0.4,L*2-0.42,0.08)
  // Mounted to the deformable floor, exposed during a rollover.
  const skidPlate=mat(gravel?0x858890:0x44464b,.65,.56)
  const pipe=mat(0x937961,.72,.37)
  for(const s of [-1,1]){
    box(trim,s*.61,.135,0,.085,.075,L*2-.68)
    for(let i=0;i<5;i++)chassis.cyl(chrome,s*.61,.095,(L-.55)*(i/2-1),.015,.009,6,'y')
  }
  for(const z of [zf,zr])box(skidPlate,0,.137,z,1.18,.065,.09)
  if(spec.discipline==='race'){
    box(trim,0,.13,0,1.1,.04,L*2-.6)
    for(const x of [-.5,-.27,0,.27,.5])box(skidPlate,x,.115,zr,.023,.052,.82)
    for(const z of [-.82,.1,.76])box(black,0,.106,z,1.07,.014,.026)
  }else{
    box(skidPlate,0,.125,zf,.96,.073,.64,.018)
    for(let i=-2;i<=2;i++)box(black,i*.145,.085,zf,.044,.01,.27)
    for(const side of [-1,1]){
      box(trim,side*.35,.133,.03,.35,.035,1.64)
      for(let j=0;j<4;j++)box(black,side*.35,.114,j*.33-.48,.26,.02,.026)
    }
    if(spec.drive!=='FWD'){
      rod(trim,[0,.134,zf],[0,.134,zr],.057,10)
      box(skidPlate,0,.135,zr,.31,.117,.29,.02)
      rod(black,[-.62,.132,zr],[.62,.132,zr],.034)
    }
    const line=[[.23,.12,zf],[.23,.12,-.49],[.43,.12,-.19],[.43,.12,zr],[.28,.12,L-.22]]
    for(let i=1;i<line.length;i++)rod(pipe,line[i-1],line[i],.036,10)
    chassis.cyl(skidPlate,.43,.128,.52,.064,.47,12,'z')
    for(const z of [.32,.72])chassis.cyl(trim,.43,.128,z,.068,.035,12,'z')
  }
  // Fixed cabin details are batched with the chassis.
  const cabinHeight=y=>prototype?.31+.64*y:id===10?y-.06:y
  const cabinZ=z=>prototype?z-.32:z
  box(black,0,cabinHeight(.607),cabinZ(.61),1.24,0.105,1.27,0.035)
  for(const s of [-1,1]){
    box(black,s*0.36,cabinHeight(.838),cabinZ(.639),0.425,prototype?.346:.54,0.12,0.052).rotation.x=0.19
    box(trim,s*0.36,cabinHeight(1.103),cabinZ(.70),0.244,prototype?.114:.178,0.11,0.043)
    for(const d of [-1,1])box(red,s*0.36+d*0.08,cabinHeight(.88),cabinZ(.56),0.042,prototype?.218:.34,0.022).rotation.x=0.19
    box(trim,s*0.335,cabinHeight(.635),cabinZ(.566),0.34,0.155,0.37,0.055)
    box(black,s*0.335,cabinHeight(.731),cabinZ(.667),0.30,0.038,0.31,0.018)
    rod(chrome,[s*0.335,cabinHeight(.746),cabinZ(.59)],[s*0.335,cabinHeight(.801),cabinZ(.63)],0.014)
    box(black,s*0.388,cabinHeight(.602),cabinZ(-.01),0.027,0.12,0.62,0.009)
    box(red,s*0.42,cabinHeight(.646),cabinZ(.31),0.04,0.018,0.09,0.008)
  }
  const instruments=cockpit(body,id)
  instruments(0,950,0)
  const height=profile?z=>bodySection(profile,z/L,1):z=>0.815-0.16*Math.max(0,(-z-0.74)/(L-0.74))**1.55+0.023*Math.max(z,0)+(id===2?0.035:0)+(id===4?0.018:0)+(cup?-.039:rally?.032:0)
  const width=profile?z=>bodySection(profile,z/L,2):z=>0.886-0.094*Math.max(0,Math.abs(z)-L+0.52)**1.35
  const top=(x,z)=>height(z)+0.029*(1-x*x)
  const {frontGlass,bumperWidth,wingHeight:wh,span,hatch}=spec.body
  const backGlass=compact?L-(cup?.235:.105):spec.body.backGlass
  for(const [name,a,b] of [['bonnet',-L+0.025,frontGlass],['belt',frontGlass,backGlass],['boot',backGlass,L-0.04]]){
    const p=panel(name)
    p.strip(name==='belt'?black:name==='bonnet'?bonnetPaint:paint,Array.from({length:13},(_,i)=>{
      const z=a+(b-a)*i/12
      return [-1,-0.87,-0.75,-0.62,0,0.62,0.75,0.87,1].map(u=>[u*width(z),name==='belt'&&i>0&&i<11&&Math.abs(u)<0.87?0.545:top(u,z)+(Math.abs(u)===0.75?0.012:0),z])
    }))
  }
  const roof=profile?.roof??[1.294,1.402,1.329,1.34,1.36,1.38,1.288,1.467][id]
  const start=profile?.start??[0.056,-0.17,0.056,0.02,-0.13,-0.12,-.054,-.215][id]
  const end=profile?.end??[0.85,1.02,0.75,0.74,1.11,1.96,1.06,1.57][id]
  const [windBase,windTop,rearTop,rearBase]=profile?.glass??[.815,.669,cup?.609:rally?.691:.681,.81]
  const cabin=[
    [frontGlass,windBase,height(frontGlass)+0.008],
    [start,windTop,roof-0.041],
    [start+0.125,windTop-.012,roof-0.012],
    [end-0.18,profile?rearTop-.014:.666,roof],
    [end,rearTop,roof-0.035],
    [backGlass,rearBase,height(backGlass)+0.002]
  ]
  const roofRow=([z,w,y])=>[-1,-0.91,-0.56,0,0.56,0.91,1].map(x=>[x*w,y+0.036*(1-x*x),z+0.032*x*x*(z<0.2?1:-1)])
  strip(roofPaint,cabin.slice(1,5).map(roofRow))
  strip(glass,cabin.slice(0,2).map(roofRow))
  const rearWindow=hatch?panel('boot'):chassis
  rearWindow.strip(glass,cabin.slice(4,6).map(roofRow))
  if(hatch){
    const wiper=(x,t)=>[x,roof-.035+(height(backGlass)-roof+.037)*t+.038, end+(backGlass-end)*t+.011]
    rearWindow.rod(black,wiper(-.39,.69),wiper(.16,.76),.011)
    rearWindow.rod(black,wiper(.16,.76),wiper(.24,.94),.013)
    rearWindow.box(tail,0,roof-.021,end+.059,.49,.024,.024)
    if(compact){
      // Narrow painted rails support the rear glass and join the hatch to the rear valance.
      for(const s of [-1,1]){
        const outer=cabin.slice(4,6).map(([z,w,y])=>[s*w,y,z-.03])
        rearWindow.strip(paint,[outer,outer.map(([x,y,z])=>[x-s*.048,y+.008,z+.015])])
      }
      rearWindow.box(paint,0,.794,L-.055,1.58,.152,.113,.035).rotation.x=.12
    }
  }
  const banner=flat(0xffffff)
  banner.map=texture(1024,84,(c,w,h)=>{
    c.fillStyle='#11141a'
    c.fillRect(0,0,w,h)
    c.font='italic 900 60px Arial'
    c.textAlign='center'
    c.fillStyle='#fc4225'
    c.fillText('///',312,64)
    c.fillStyle='#e3e1dd'
    c.fillText(style.banner===2?'DRIFT   /   '+style.number:'BROWSE DRIFT',570,64)
  })
  const wind=(t,x)=>[x*T.MathUtils.lerp(windBase,windTop,t),height(frontGlass)+0.008+(roof-0.041-height(frontGlass)-0.008)*t+0.036*(1-x*x)+0.004,frontGlass+(start-frontGlass)*t+0.032*x*x-0.005]
  if(style.banner!==1)strip(banner,[0.805,0.98].map(t=>[1,0.6,0,-0.6,-1].map(x=>wind(t,x))))
  for(const s of [-1,1]){
    const side=cabin.map(([z,w,y])=>[s*w,y,z+0.032*(z<0.2?1:-1)])
    const floor=side.map(([x,y,z])=>[s*(profile?T.MathUtils.lerp(windBase,rearBase,(z-frontGlass)/(backGlass-frontGlass)):.815),height(z)+0.003,z])
    strip(glass,s>0?[floor,side]:[side,floor])
    for(let i=1;i<side.length;i++)rod(paint,side[i-1],side[i],i===5?0.047:0.027)
    rod(black,floor[0],floor[5],0.017)
    const pillars=profile?.pillars??[[0.71],[0.35],[0.64],[0.59],[0.29],[0.27,1.11],[.49,1.04],[.30,1.10,1.56]][id]
    const doorEnds=[profile?frontGlass+.08:-.62,pillars[0]]
    if([1,4,5].includes(id))doorEnds.push(id===1?0.92:1.04)
    if(rally)doorEnds.push(.93)
    if(id===9)doorEnds.push(.96)
    for(const seam of pillars){
      const progress=T.MathUtils.inverseLerp(frontGlass,backGlass,seam)
      const topWidth=profile?T.MathUtils.lerp(windTop,rearTop,T.MathUtils.clamp((seam-start)/(end-start),0,1)):cup&&seam>1?.62:.665
      rod(black,[s*(profile?T.MathUtils.lerp(windBase,rearBase,progress):.811),height(seam)+.004,seam],[s*topWidth,roof-.021,seam+(rally?.012:.05)],cup?.028:.037)
    }
    if(profile)rod(chrome,[s*.49,cabinHeight(.622),end+.22],[s*(rearTop-.072),roof-.098,end-.08],.018)
    if(id===5){
      for(const z of [0.2,1.68])box(trim,s*0.525,roof+0.04,z,0.048,0.082,0.16,0.012)
      box(chrome,s*0.525,roof+0.089,0.95,0.041,0.038,1.73,0.013)
    }
    const arch=z=>Math.min(Math.abs(z-zf),Math.abs(z-zr))
    const lower=z=>0.135+Math.sqrt(Math.max(0,0.386**2-arch(z)**2))+(arch(z)<0.386?0.197:0)
    const bulge=z=>Math.max(0,1-(arch(z)/0.55)**2)
    const bodyWidth=z=>width(z)+0.021+bulge(z)*0.064
    const line=z=>{
      const w=width(z),h=height(z),b=lower(z),f=bodyWidth(z)
      const crease=h-0.099+0.041*bulge(z)
      return [[w,h],[w+0.018,h-0.03],[f,h-0.087+0.041*bulge(z)],[f+0.005,crease],
        ...[0.18,0.39,0.47,0.52,0.65,0.82].map(r=>[f+0.005-0.014*r,crease*(1-r)+(b+0.015)*r]),
        [f-0.009,b+0.015],[f-0.022,b]].map(([x,y])=>[s*x,y,z])
    }
    const gaps=[-L+0.025,zf-0.387,zf+0.387,...doorEnds,zr-0.387,zr+0.387,L-0.04].sort((a,b)=>a-b)
    for(let i=1;i<gaps.length;i++){
      const a=gaps[i-1],b=gaps[i],p=panel((s<0&&a<zf+.387?'cutaway-':'')+'side-'+s+'-'+i)
      const n=arch((a+b)/2)<0.38?56:Math.max(8,Math.ceil((b-a)*23))
      p.strip(paint,Array.from({length:n+1},(_,j)=>line(a+j*(b-a)/n)))
    }
    for(const z of [zf,zr]){
      const p=panel((s<0&&z===zf?'cutaway-':'')+'overfender-'+s+'-'+z)
      const arc=(r,off)=>Array.from({length:37},(_,j)=>{
        const t=Math.PI*j/36,d=z+r*Math.cos(t)
        return [s*(bodyWidth(d)+off),0.327+r*Math.sin(t),d]
      })
      p.strip(gravel?black:paint,[arc(0.375,0.01),arc(0.39,0.02),arc(0.433,-0.002)])
      p.strip(black,[arc(0.373,0.012),arc(0.373,-0.15)])
      for(let j=2;j<36;j+=5){
        const [x,y,d]=arc(0.404,0.018)[j]
        p.cyl(trim,x,y,d,0.009,0.008,8)
      }
    }
    const skirt=panel('skirt-'+s)
    const sillX=profile?width((zf+zr)/2):.887
    skirt.box(paint,s*sillX,0.175,(zf+zr)/2,0.135,0.122,spec.base-0.783,0.025)
    skirt.box(black,s*(sillX+.014),0.116,(zf+zr)/2,0.157,0.047,spec.base-0.72,0.012)
    skirt.box(accent,s*(sillX+.091),0.122,(zf+zr)/2,0.009,0.016,spec.base-0.75)
    for(const z of doorEnds){
      const x=s*bodyWidth(z)
      rod(trim,[x,0.21,z],[x+s*0.005,height(z)-0.09,z],0.005)
      rod(trim,[x+s*0.005,height(z)-0.09,z],[s*width(z),height(z),z],0.005)
      if(z>0)box(black,x,0.716,z-0.125,0.036,0.032,0.157,0.015)
    }
    const mirror=panel('mirror-'+s)
    const mz=profile?frontGlass+.16:-.432,my=profile?height(mz)+.11:.838,mx=profile?width(mz)-.02:.828
    mirror.rod(black,[s*mx,my,mz],[s*(mx+.155),my+.064,mz+.024],0.024)
    mirror.box(black,s*(mx+.185),my+.094,mz+.013,0.218,0.104,0.142,0.046)
    mirror.box(chrome,s*(mx+.185),my+.092,mz+.087,0.163,0.069,0.008)
    if(style.vinyl===1)continue
    // Slashed two-colour vinyl on the door.
    const wrap=mat(0xffffff,0.28,0.38)
    wrap.transparent=true
    wrap.depthWrite=false
    wrap.map=texture(1024,384,(c,w,h)=>{
      if(s>0){c.translate(w,0);c.scale(-1,1)}
      if(style.vinyl>1){livery(c,w,h,s,style);return}
      if(profile){factoryLivery(c,w,h,id,style);return}
      if(compact){
        c.fillStyle=rally?'#202628':'#243645'
        c.fillRect(0,h-59,w,59)
        c.beginPath();c.moveTo(w*.65,h);c.lineTo(w*.91,0);c.lineTo(w,0);c.lineTo(w,h);c.fill()
        c.fillStyle=rally?'#efd7b9':'#f1f0db'
        c.fillRect(168,59,270,218)
        c.fillStyle='#212731';c.font='italic 900 147px Arial';c.fillText(style.number,205,206)
        c.font='900 27px Arial';c.fillText(rally?'TAIGA / RS':'KESTREL / CUP',209,245)
        return
      }
      if(id===4){
        c.fillStyle='#181326'
        c.fillRect(0,h-51,w,51)
        c.fillStyle='#efd4ff';c.fillRect(0,h-67,w,8)
        c.font='italic 900 48px Arial';c.fillText('S O R A     /     L X',168,h-88)
        return
      }
      if(id===3||id===5){
        c.fillStyle=id===3?'#16171c':'#06373f'
        for(let i=0;i<3;i++){
          c.beginPath();c.moveTo(415+115*i,h);c.lineTo(632+115*i,0);c.lineTo(715+115*i,0);c.lineTo(498+115*i,h);c.fill()
        }
        c.fillStyle=id===3?'#fff5cd':'#acf8ee'
        c.beginPath();c.arc(277,174,124,0,Math.PI*2);c.fill()
        c.fillStyle='#11151c';c.font='italic 900 126px Arial';c.fillText(style.number,201,218,170)
        return
      }
      c.fillStyle='#101219'
      c.beginPath()
      c.moveTo(0,h);c.lineTo(w*0.61,h*0.57);c.lineTo(w*0.91,0);c.lineTo(w,0);c.lineTo(w,h);c.fill()
      c.fillStyle=style.accent
      c.beginPath()
      c.moveTo(195,h);c.lineTo(667,276);c.lineTo(w,43);c.lineTo(w,148);c.lineTo(692,h);c.fill()
      c.font='italic 900 144px Arial'
      c.fillStyle='#15161a'
      c.fillText(style.number,132,200,243)
      c.font='italic 900 27px Arial'
      c.fillText('B R O W S E   / / /   D R I F T',140,243)
    })
    strip(wrap,[0.247,0.689].map((y,row)=>Array.from({length:19},(_,j)=>{
      const z=zf+0.41+j/18*(zr-zf-0.82)
      return [s*(bodyWidth(z)+0.006),profile&&row?Math.min(y,height(z)-.074):y,z]
    })))
  }
  const nose=panel('front bumper'),rear=panel('rear bumper')
  const wing=panel('wing')
  // Tag the moving surfaces before batching so that only the blades and
  // their coloured strips rotate, leaving the uprights and endplates fixed.
  wing.blade=(material,x,y,z,...dimensions)=>{
    const blade=wing.box(material,x,y,z,...dimensions)
    blade.userData.blade=true
    return blade
  }
  if(profile){
    motorsportFascias({id,L,panel,nose,rear,wing,zf,zr,spec,style,paint,black,trim,chrome,accent,tail,led,orange,red,top})
  }else{
  nose.box(paint,0,0.39,-L+0.078,bumperWidth,0.531,0.217,0.078)
  nose.box(black,0,0.131,-L+0.03,bumperWidth+0.075,0.066,0.32,0.027)
  nose.box(accent,0,0.116,-L-0.123,bumperWidth-0.004,0.014,0.018)
  nose.box(black,0,0.319,-L-0.037,bumperWidth*0.586,0.22,0.065,0.031)
  for(let i=0;i<8;i++)nose.box(trim,0,0.235+i*0.023,-L-0.071,0.919,0.009,0.008)
  nose.box(black,0,0.564,-L-0.033,1.648,0.145,0.047,0.021)
  if(id===4){
    nose.box(chrome,0,0.454,-L-0.082,0.73,0.39,0.054,0.042)
    nose.box(black,0,0.454,-L-0.106,0.69,0.357,0.022,0.027)
    for(let i=-6;i<=6;i++)nose.box(chrome,i*0.05,0.454,-L-0.121,0.012,0.334,0.016)
  }
  rear.box(paint,0,0.484,L-0.088,bumperWidth-0.009,0.733,0.229,0.085)
  rear.box(compact?paint:black,0,0.671,L+0.016,1.684,0.193,0.05,0.024)
  rear.box(black,0,0.209,L-0.003,1.805,0.159,0.171,0.044)
  for(let i=-3;i<=3;i++)rear.box(trim,i*0.179,0.17,L+0.038,0.015,0.112,0.136)
  for(const s of [-1,1]){
    const light=panel('light-'+s),back=panel('tail-'+s)
    const side=nose
    side.box(black,s*0.909,0.299,-L+0.316,0.034,0.116,0.278,0.012)
    side.box(orange,s*0.929,0.529,-L+0.32,0.015,0.038,0.158,0.007)
    for(let i=0;i<2;i++){
      side.box(trim,s*0.929,0.279+i*0.048,-L+0.316,0.011,0.014,0.259)
      side.box(black,s*0.905,0.152+i*0.045,-L+0.253,0.112,0.018,0.531).rotation.x=-0.102
    }
    rear.box(black,s*0.899,0.196,L-0.246,0.066,0.069,0.42,0.012)
    rear.box(red,s*0.912,0.565,L-0.194,0.018,0.035,0.186,0.007)
    nose.box(black,s*0.702,0.317,-L-0.033,0.22,0.194,0.054,0.026)
    for(let i=-1;i<=1;i++)nose.box(trim,s*0.702,0.319+i*0.042,-L-0.062,0.194,0.013,0.012)
    if(!compact)light.box(trim,s*0.59,0.573,-L-0.062,0.437,0.116,0.023,0.012)
    // Layered projector lamps with model-specific daytime signatures.
    if(!compact)light.box(black,s*0.594,0.572,-L-0.083,0.405,0.087,0.043,0.018)
    if(compact){
      compactBody({s,light,back,L,cup,paint,black,chrome,trim,tail,led,orange,red})
    }else if(id===1||id===4){
      for(const x of [0.486,0.664]){
        light.cyl(chrome,s*x,0.572,-L-0.11,0.066,0.012,24,'z')
        light.cyl(led,s*x,0.572,-L-0.119,0.045,0.009,24,'z')
      }
      light.box(orange,s*0.78,0.574,-L-0.115,0.032,0.056,0.012,0.004)
    }else if(id===3){
      // Raised lamp housings travel with the breakable light mounts.
      light.box(black,s*0.573,0.761,-L+0.206,0.349,0.178,0.264,0.024)
      light.box(paint,s*0.573,0.856,-L+0.211,0.367,0.028,0.306,0.012).rotation.x=0.11
      light.box(chrome,s*0.573,0.763,-L+0.069,0.306,0.143,0.021,0.014)
      light.box(led,s*0.573,0.763,-L+0.054,0.259,0.104,0.014,0.01)
      light.box(chrome,s*0.587,0.574,-L-0.108,0.365,0.07,0.012,0.019)
      light.box(led,s*0.59,0.584,-L-0.117,0.3,0.022,0.01,0.009)
      light.cyl(orange,s*0.775,0.554,-L-0.116,0.023,0.008,16,'z')
    }else if(id===5){
      light.box(chrome,s*0.59,0.573,-L-0.109,0.41,0.078,0.014,0.014)
      light.box(led,s*0.59,0.59,-L-0.118,0.362,0.018,0.01,0.006)
      light.box(orange,s*0.783,0.552,-L-0.117,0.029,0.045,0.012,0.004)
    }else{
      for(const x of [0.485,0.632]){
        light.box(chrome,s*x,0.574,-L-0.108,0.119,0.058,0.012,0.015)
        light.box(led,s*x,0.574,-L-0.117,0.096,0.038,0.01,0.012)
      }
      light.box(led,s*0.584,0.624,-L-0.115,0.365,0.008,0.012,0.004)
    }
    if(!compact)light.box(orange,s*0.767,0.565,-L-0.075,0.058,0.07,0.018)
    if(compact){
      // Factory exhausts follow the two distinct lower fascias.
      if(!style.exhaust&&(cup||s>0)){
        const exhaust=panel('exhaust'),x=cup?s*.124:.674,y=cup?.182:.23
        exhaust.cyl(chrome,x,y,L+.02,cup?.052:.066,.223,24,'z')
        exhaust.cyl(black,x,y,L+.133,cup?.041:.053,.01,24,'z')
      }
    }else if(id===0){
      for(const x of [0.46,0.683]){
        back.cyl(trim,s*x,0.672,L+0.052,0.091,0.026,32,'z')
        back.cyl(red,s*x,0.672,L+0.05,0.084,0.025,32,'z')
        back.put(new T.TorusGeometry(0.061,0.014,8,32),tail,s*x,0.672,L+0.067)
        back.cyl(black,s*x,0.672,L+0.068,0.032,0.01,24,'z')
      }
    }else if(id===5){
      back.box(trim,s*0.57,0.667,L+0.052,0.69,0.118,0.035,0.014)
      back.box(tail,s*0.57,0.667,L+0.074,0.64,0.074,0.018,0.01)
      back.box(led,s*0.57,0.68,L+0.086,0.47,0.012,0.008,0.003)
    }else for(let j=0;j<3;j++){
      const x=s*(0.399+j*0.154),y=0.669
      back.box(trim,x,y,L+0.052,0.133,(id===2||id===4)?0.145:0.073,0.035,0.012)
      back.box(tail,x,y,L+0.073,0.116,(id===2||id===4)?0.127:0.058,0.018,0.009)
      if(id===2||id===4)back.box(led,x,y,L+0.085,0.076,0.016,0.008,0.004)
    }
    if(!style.exhaust&&!compact){
      const exhaust=panel('exhaust')
      exhaust.cyl(chrome,s*0.645,0.196,L-0.025,0.079,0.366,32,'z')
      exhaust.cyl(black,s*0.645,0.196,L+0.162,0.065,0.012,32,'z')
    }
    for(let j=0;j<5;j++){
      const z=-1.05-j*0.067
      panel('bonnet').box(black,s*0.455,top(0.5,z)+0.003,z,0.208,0.009,0.039).rotation.x=-0.14
    }
  }
  nose.box(red,0,0.56,-L-(id===4?0.133:0.066),0.062,0.062,0.012).rotation.z=Math.PI/4
  if(!style.wing&&!compact){
  for(const s of [-1,1]){
    wing.rod(trim,[s*0.556,id===5?1.34:0.873,L-(id===5?0.44:0.289)],[s*0.556,wh,L-0.14],0.031)
    wing.box(black,s*span/2,wh,L-0.122,0.024,0.164,0.329,0.012)
    wing.box(red,s*(span/2+0.014),wh+0.018,L-0.115,0.005,0.021,0.231)
  }
  wing.blade(black,0,wh,L-0.103,span,0.052,0.263,0.021).rotation.x=-0.135
  }
  }
  const plate=flat(0xffffff)
  plate.map=texture(512,128,(c,w,h)=>{
    c.fillStyle=gravel?'#e1d9ca':'#191920';c.fillRect(0,0,w,h)
    c.fillStyle=gravel?'#242629':'#fff';c.font='italic bold 78px Arial';c.textAlign='center'
    const prefix=profile?['VL','FT','MG','LP'][id-8]:cup?'KC':rally?'TR':'BD'
    c.fillText(prefix+' • '+style.number.padStart(3,'0'),w/2,92)
  })
  rear.put(new T.PlaneGeometry(0.44,0.11),plate,0,prototype?.532:.438,L+(profile?.061:.034))
  bodyKits({panel,nose,rear,wing,L,spec,id,paint,black,trim,chrome,red,style,zf,zr,roof,end,accent})
  const bay=panel('engine bay')
  engineBay(bay,{id,L,zf:prototype?-zr:zf,zr:prototype?-zf:zr,frontGlass:prototype?-backGlass:frontGlass,paint,black,trim,chrome,red})
  if(prototype){
    const turn=new T.Vector3(0,1,0)
    for(const mesh of panels.at(-1).children){
      mesh.position.x*=-1
      mesh.position.z*=-1
      mesh.rotateOnWorldAxis(turn,Math.PI)
    }
  }
  const skins=[],blades=[]
  const wingGroup=panels.find(g=>g.name==='wing')
  let axis
  for(const node of wingGroup.children){
    const geom=node.geometry
    const pivots=new Float32Array(2*geom.attributes.position.count)
    if(node.userData.blade){
      // The livery strip follows the same hinge as the blade beneath it.
      if(!axis||Math.abs(axis.y-node.position.y)>.08)axis=node.position
      for(let j=0;j<pivots.length;j+=2){
        pivots[j]=axis.y
        pivots[j+1]=axis.z
      }
    }
    geom.setAttribute('hinge',new T.BufferAttribute(pivots,2))
  }
  // The welded side panels always deform with the cage. Merge by material
  // before making the deformation buffers, keeping all fragile mounts separate.
  const welded=panels.find(g=>g.name==='chassis')
  const fender=new T.Group()
  fender.name='front left fender'
  body.add(fender)
  for(const g of panels)if(/^(side-|overfender-|belt$)/.test(g.name)){
    welded.add(...g.children.slice())
    body.remove(g)
  }else if(/^cutaway-(side-|overfender-)/.test(g.name)){
    fender.add(...g.children.slice())
    body.remove(g)
  }
  panels.push(fender)
  for(const g of panels){
    batch(g)
    for(const o of g.children){
      const geom=o.geometry
      const original=geom.attributes.position.array.slice()
      if(g===wingGroup){
        const hinges=geom.attributes.hinge.array
        if(hinges.some(n=>n!==0))blades.push({geom,original,hinges,base:original.slice()})
        geom.deleteAttribute('hinge')
      }
      if(o.material===paint)geom.setAttribute('color',new T.BufferAttribute(new Float32Array(original.length).fill(1),3))
      if(g.name==='engine bay')continue
      const fold=new Float32Array(original.length/3)
      for(let j=0;j<original.length;j+=3){
        const x=original[j],y=original[j+1],z=original[j+2]
        fold[j/3]=Math.sin(23*z+6*x+0.7*Math.sin(y*18))*0.7+Math.sin(37*y+9*x-z*12)*0.3
      }
      skins.push({geom,original,group:g,fold})
    }
  }
  let currentAngle=0
  function setWingAngle(degrees){
    if(currentAngle===degrees)return
    currentAngle=degrees
    const angle=-T.MathUtils.degToRad(degrees),s=Math.sin(angle),c=Math.cos(angle)
    for(const {geom,original,hinges,base} of blades){
      for(let j=0,k=0;j<hinges.length;j+=2,k+=3){
        if(!hinges[j])continue
        const y=base[k+1]-hinges[j],z=base[k+2]-hinges[j+1]
        original[k+1]=hinges[j]+y*c-z*s
        original[k+2]=hinges[j+1]+y*s+z*c
      }
      geom.attributes.position.array.set(original)
      geom.attributes.position.needsUpdate=true
      geom.computeVertexNormals()
      geom.computeBoundingSphere()
    }
  }
  const flare=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#fffaeaff');g.addColorStop(0.19,'#ffefcc99');g.addColorStop(1,'#ffdf9500')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const lights=[],brakeGlow=[]
  for(const s of [-1,1]){
    const o=new T.Sprite(new T.SpriteMaterial({map:flare,color:headlightColors[style.lamps],blending:T.AdditiveBlending,depthWrite:false,opacity:0.76,fog:false}))
    o.position.set(s*(profile?.lamps[0]??(cup?.627:.577)),profile?.lamps[1]??(id===3?.76:cup?.624:rally?.633:.575),-L-(id===3?.005:prototype?-.06:.115))
    o.scale.set(cup?.547:.672,cup?.175:.309,1)
    body.add(o)
    lights.push([o,o.position.clone(),s])
    const glow=new T.Sprite(new T.SpriteMaterial({map:flare,color:0xff1507,blending:T.AdditiveBlending,depthWrite:false}))
    glow.position.set(s*(profile?.lamps[2]??(rally?.755:.56)),profile?.lamps[3]??(rally?.753:.67),L+0.12)
    glow.scale.set(1.09,0.55,1)
    glow.visible=false
    body.add(glow)
    brakeGlow.push([glow,glow.position.clone(),s])
  }
  const wheels=[]
  const tyreInk=style.lettering?tyrePrint(style):null
  const rotor=mat(0x98989c,0.64,0.39)
  const gold=mat(0xff9f21,0.52,0.29)
  const spring=gravel?gold:spec.discipline==='race'?accent:red
  for(const z of [zf,zr])for(const s of [-1,1]){
    const wheelStyle=axleStyle(style,z===zf?1:2)
    const rim=mat(wheelStyle.wheelColor,.77,.24),caliper=mat(wheelStyle.caliper,.26,.38)
    const steer=new T.Group(),wheel=new T.Group()
    steer.position.set(s*0.815,0.342,z)
    steer.rotation.order='YZX'
    steer.rotation.z=s*spec.setup.camber[z===zf?0:1]*Math.PI/180
    steer.add(wheel)
    root.add(steer)
    const {put,cyl,box}=kit(wheel)
    const tyreProfile=[[.261,-.1],[.29,-.116],[.321,-.112],[.338,-.083],[.341,-.056],[.341,.056],[.338,.083],[.321,.112],[.29,.116],[.261,.1],[.261,-.1]]
    const wideSlick=(id===10||id===11)&&z===zr
    put(new T.LatheGeometry(tyreProfile.map(([r,a])=>new T.Vector2(r,a*(wideSlick?1.26:1))),56),rubber).rotation.z=Math.PI/2
    const ring=(m,x,r,t)=>{put(new T.TorusGeometry(r,t,8,52),m,s*x,0,0).rotation.y=Math.PI/2}
    const sidewall=wideSlick?1.22:1
    ring(rubber,0.112*sidewall,0.311,0.009)
    ring(rubber,-0.112*sidewall,0.311,0.009)
    ring(trim,0.123*sidewall,0.306,0.002)
    ring(trim,0.119*sidewall,0.284,0.003)
    if(tyreInk)put(new T.RingGeometry(.278,.322,56),tyreInk,s*.126*sidewall,0,0).rotation.y=s*Math.PI/2
    if(id!==10&&id!==11)for(let i=0;i<(gravel?36:48);i++){
      const a=i*Math.PI/(gravel?18:24)
      if(gravel)for(const d of [-1,1])box(trim,d*.052,0.341*Math.cos(a),0.341*Math.sin(a),0.085,0.007,0.015,.003).rotation.set(a,d*.41,0)
      else if(cup)box(trim,0,0.341*Math.cos(a),0.341*Math.sin(a),0.093,0.002,0.004).rotation.set(a,.41,0)
      else box(trim,0,0.341*Math.cos(a),0.341*Math.sin(a),0.18,0.002,0.006).rotation.set(a,0.19,0)
    }
    ring(gravel?rim:chrome,0.131*sidewall,0.262,0.012)
    ring(trim,-0.1,0.257,0.013)
    put(new T.CylinderGeometry(.259,.249,.226,40,1,true),rim,s*.017,0,0).rotation.z=Math.PI/2
    const n=profile?.rims??[6,10,5,8,7,9,6,12][id]
    if(wheelStyle.rim)customRim({wheel,s,rim,chrome,black,trim,style:wheelStyle})
    else for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n
      if(cup)for(const d of [-1,1]){
        const branch=a+d*.073
        box(rim,s*.156,Math.cos(branch)*.147,Math.sin(branch)*.147,.030,.214,.029,.008).rotation.x=branch
      }else box(rim,s*.158,Math.cos(a)*.143,Math.sin(a)*.143,.026,.22,rally?.027:id===1?.028:.051,.008).rotation.x=a
      if(!compact)box(chrome,s*.172,Math.cos(a)*.17,Math.sin(a)*.17,.002,.158,.005).rotation.x=a
      if(!compact||i<5){
        const nut=compact?i*Math.PI*2/5:a
        cyl(chrome,s*.174,.048*Math.cos(nut),.048*Math.sin(nut),.009,.012,8)
      }
    }
    cyl(rim,s*0.155,0,0,0.068,0.033)
    cyl(black,s*0.173,0,0,0.03,0.009)
    batch(wheel)
    const front=z===zf,driven=spec.drive==='AWD'||((spec.drive==='FWD')===front)
    const corner=wheelCorner({root,body,steer,s,z,front,driven,shortTravel:spec.discipline==='race'||id===2||id===3,black,trim,chrome,rotor,caliper,gold,spring})
    wheels.push({wheel,steer,...corner})
  }
  function syncSuspension(){
    body.updateMatrix()
    for(const {wheel,steer,disc,sync} of wheels){
      sync()
      if(wheel.parent===steer)disc.rotation.x=wheel.rotation.x
    }
  }
  syncSuspension()
  const v=new T.Vector3()
  function deform(shell){
    for(const [o,p] of lights)o.position.copy(p).add(shell.displacement(p.x,p.y,p.z,v))
    for(const [o,p] of brakeGlow)o.position.copy(p).add(shell.displacement(p.x,p.y,p.z,v))
    for(const {geom:g,original,group,fold} of skins){
      if(group.parent!==body)continue
      const pos=g.attributes.position,colors=g.attributes.color
      for(let j=0;j<original.length;j+=3){
        const x=original[j],y=original[j+1],z=original[j+2]
        shell.displacement(x,y,z,v)
        const crush=Math.min(1,Math.max(0,(v.length()-0.028)*4.7))
        const ripple=crush*fold[j/3]
        pos.setXYZ(j/3,x+v.x+ripple*x*0.041,y+v.y+ripple*0.038,z+v.z+ripple*0.016)
        if(colors){
          const scar=1-crush*(0.37+0.56*Math.abs(fold[j/3]))
          colors.setXYZ(j/3,scar,scar,scar)
        }
      }
      pos.needsUpdate=true
      if(colors)colors.needsUpdate=true
      g.computeVertexNormals()
    }
  }
  const loose=new T.Group(),fragments=new Map()
  const engineCover=panels.find(g=>g.name===(prototype?'boot':'bonnet')),leftLamp=panels.find(g=>g.name==='light--1')
  const leftFlap=panels.find(g=>g.name==='cutaway-flap--1')
  const cutawayHidden=[]
  let detailMode=0
  function detail(mode=0){
    if(mode===detailMode)return
    for(const node of cutawayHidden)node.visible=true
    cutawayHidden.length=0
    detailMode=mode
    const cutaway=mode===3
    engineCover.visible=mode!==1||engineCover.parent!==body
    fender.visible=!cutaway
    leftLamp.visible=!cutaway||leftLamp.parent!==body
    if(leftFlap)leftFlap.visible=!cutaway
    glass.visible=banner.visible=mode!==2
    const {wheel,steer,strut,hardware}=wheels[0]
    if(cutaway)for(const node of root.children){
      if(node===steer||node===strut.parent||!node.visible)continue
      cutawayHidden.push(node)
      node.visible=false
    }
    wheel.visible=!cutaway||wheel.parent!==steer
    hardware.visible=cutaway||wheel.parent!==steer
    for(const [o,,s] of lights)o.visible=!fragments.has('light-'+s)&&(!cutaway||s>0)
    syncSuspension()
  }
  function syncParts(car){
    for(const piece of car.debris){
      const key=piece.part.key
      if(piece.part.wheel!==undefined){
        const corner=wheels[piece.part.wheel]
        if(!corner)continue
        const node=corner.wheel
        if(node.parent!==loose){
          loose.add(node)
          node.visible=true
          corner.hardware.visible=true
          corner.sync()
        }
        node.position.copy(piece.pos)
        node.quaternion.copy(piece.q)
        continue
      }
      if(!fragments.has(key)){
        const node=panels.find(g=>g.name===key)
        if(!node)continue
        const pivot=new T.Group()
        loose.add(pivot)
        pivot.add(node)
        node.visible=true
        node.position.copy(piece.part.center).negate()
        fragments.set(key,pivot)
      }
      const pivot=fragments.get(key)
      pivot.position.copy(piece.pos)
      pivot.quaternion.copy(piece.q)
    }
    for(const [o,,s] of lights)o.visible=!fragments.has('light-'+s)&&(detailMode!==3||s>0)
  }
  const missing=new Set()
  function showDamage(keys){
    missing.clear()
    for(const key of keys)missing.add(key)
    for(const node of panels)if(node.name!=='engine bay')node.visible=!missing.has(node.name)
    for(const [sprite,,s] of lights)sprite.visible=!missing.has('light-'+s)
    for(const [i,w] of wheels.entries()){
      w.hardware.visible=missing.has('wheel-'+i)
      w.wheel.visible=!w.hardware.visible
    }
    const cover=prototype?'boot':'bonnet'
    const engine=panels.find(g=>g.name==='engine bay')
    if(engine)engine.visible=missing.has(cover)
  }
  function rearLights(pressure,night){
    const braking=pressure>0.1
    tail.color.set(braking?0xff8167:0xff1a0a)
    for(const [o,,s] of brakeGlow){
      o.visible=(night||braking)&&!fragments.has('tail-'+s)&&!missing.has('tail-'+s)
      o.material.opacity=night?(braking?0.98:0.49):0.33
    }
  }
  function restore(){
    for(const {wheel,steer,hardware} of wheels)if(wheel.parent===loose){
      steer.add(wheel)
      wheel.position.set(0,0,0)
      wheel.quaternion.identity()
      hardware.visible=false
    }
    for(const pivot of fragments.values()){
      const node=pivot.children[0]
      node.position.set(0,0,0)
      body.add(node)
    }
    loose.clear()
    fragments.clear()
    for(const [o] of lights)o.visible=true
    detail(0)
  }
  return {root,body,wheels,style,spec,rearLights,deform,loose,syncParts,restore,glass,banner,instruments,detail,syncSuspension,setWingAngle,showDamage,
    engineBay:panels.find(g=>g.name==='engine bay')}
}
