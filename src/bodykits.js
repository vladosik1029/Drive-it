import * as T from 'three'
import {wingDimensions} from './appearance.js'

// Optional, independently detachable visual upgrades. Coordinates match model.js:
// nose is at -L, tail at +L, floor at y=.1, roof at about 1.4.
export function bodyKits({panel,nose,rear,wing,L,spec,id,paint,black,trim,chrome,red,style={},zf,zr,roof,end,accent}){
  const kit=Math.max(0,Math.min(3,style.kit|0)),cup=id===6,rally=id===7
  if(cup){
    if(!kit){
      nose.strip(black,[[[-.98,.116,-L-.246],[-.65,.116,-L-.279],[0,.116,-L-.305],[.65,.116,-L-.279],[.98,.116,-L-.246]],[[-.94,.116,-L+.218],[-.63,.116,-L+.218],[0,.116,-L+.218],[.63,.116,-L+.218],[.94,.116,-L+.218]]])
      for(const s of [-1,1]){
        nose.box(black,s*.941,.147,-L-.066,.029,.104,.395,.01).rotation.y=s*.10
        nose.rod(chrome,[s*.53,.124,-L-.269],[s*.57,.36,-L-.067],.012,8)
      }
    }
    rear.box(black,0,.151,L+.042,.69,.127,.247,.028)
    for(const x of [-.297,-.21,.21,.297])rear.box(trim,x,.127,L+.085,.017,.106,.205).rotation.x=.20
  }
  if(rally){
    const flap=new T.MeshStandardMaterial({color:0x28282a,roughness:.84,side:T.DoubleSide})
    nose.box(trim,0,.159,-L-.101,1.08,.087,.301,.02).rotation.x=-.18
    for(const x of [-.44,-.21,.21,.44])nose.cyl(chrome,x,.162,-L-.244,.017,.012,8,'z')
    for(const s of [-1,1]){
      for(const z of [zf,zr]){
        const mount=z===zf?panel('cutaway-flap-'+s):rear
        mount.box(flap,s*.838,.222,z+.379,.27,.325,.043,.012).rotation.x=-.13
        mount.box(trim,s*.837,.341,z+.398,.268,.044,.024)
        for(const x of [.735,.933])mount.cyl(chrome,s*x,.343,z+.413,.011,.01,8,'z')
      }
      const lamp=panel('light-'+s)
      for(const [x,y,r] of [[.155,.548,.088],[.344,.524,.105]]){
        lamp.cyl(black,s*x,y,-L-.144,r+.018,.125,24,'z')
        lamp.cyl(chrome,s*x,y,-L-.212,r,.015,24,'z')
        lamp.cyl(new T.MeshBasicMaterial({color:0xffe6ae}),s*x,y,-L-.223,r-.016,.014,24,'z')
        for(let i=-1;i<=1;i++)lamp.box(trim,s*x+i*.024,y,-L-.231,.004,r*1.52,.005)
      }
    }
  }
  if((cup||rally)&&!style.wing){
    const z=end+(cup?.29:.085),y=roof+.019
    for(const s of [-1,1]){
      wing.rod(black,[s*.51,roof-.045,end-.113],[s*.55,y,z],rally?.032:.024)
      wing.box(cup?black:paint,s*(cup?.741:.653),y-.012,z,.028,cup?.125:.075,.297,.008)
    }
    wing.blade(black,0,y,z,cup?1.50:1.32,cup?.039:.06,.26,.017).rotation.x=cup?-.105:-.18
    wing.blade(accent,0,y+.016,z+.12,cup?1.45:1.29,.018,.024,.005)
  }
  if(kit){
    // Front splitter, corner canards and duct framing.
    nose.box(black,0,.105,-L-.117,spec.body.bumperWidth+.14,.035,.32,.014)
    nose.box(accent,0,.119,-L-.265,spec.body.bumperWidth+.12,.012,.027,.005)
    for(const s of [-1,1]){
      nose.rod(kit===3?accent:black,[s*.68,.17,-L-.14],[s*.91,.31,-L-.13],kit===3?.025:.017)
      nose.box(black,s*.79,.28,-L-.085,.19,.046,.16,.025).rotation.z=s*.16
    }
    if(kit>=2)for(const s of [-1,1])nose.box(accent,s*.72,.37,-L-.065,.026,.17,.035,.008)
    if(kit===3){
      nose.box(black,0,.081,-L-.233,spec.body.bumperWidth+.21,.025,.19,.009)
      for(const s of [-1,1])nose.rod(accent,[s*.72,.09,-L-.25],[s*.79,.27,-L-.16],.012)
    }
    // Rear diffuser with visible vertical fences and side exits.
    rear.box(black,0,.115,L+.096,1.66,.038,.31,.012)
    for(let i=-2;i<=2;i++)rear.box(kit===3?accent:trim,i*.255,.139,L+.12,.018,.105,.36,.006)
    for(const s of [-1,1]){
      rear.box(black,s*.86,.192,L+.059,.12,.115,.22,.018).rotation.x=.1
      rear.rod(accent,[s*.77,.13,L+.13],[s*.88,.28,L+.12],.013)
      const skirt=panel('skirt-'+s)
      skirt.box(black,s*.904,.096,spec.base*(spec.front-.5),.17,.034,spec.base-.78,.012)
      if(kit>=2)for(const z of [-.42,.42])skirt.box(accent,s*.908,.116,z,.175,.012,.065,.004)
    }
    if(kit===3){rear.box(accent,0,.175,L+.153,1.03,.018,.025,.006)}
  }
  if(style.wing>0){
    const level=style.wing, [span,y]=wingDimensions(spec,style)
    const roofMount=cup||rally||id===8
    const z=roofMount?end+.22:L-(id===5?.29:.10)
    const deckY=Math.min(y-.023,roofMount?roof-.075:id===5?1.33:id===11?.72:.863)
    const chord=level===1?.13:level===2?.29:.34
    const blade=(x0,x1,yy,zz,depth,thick,material)=>wing.blade(material,(x0+x1)/2,yy,zz,x1-x0,thick,depth,.018)
    if(level===1){
      for(const s of [-1,1])wing.box(black,s*.51,(deckY+y)/2,z-.04,.135,y-deckY+.03,.17,.01)
      blade(-span/2,span/2,y,z,.11,.025,black);blade(-span/2,span/2,y+.012,z-.008,.105,.009,accent)}
    else {
      for(const s of [-1,1]){
        wing.rod(black,[s*.56,deckY,z-.22],[s*.56,y,z],.028)
        wing.rod(accent,[s*.56,deckY+.04,z-.22],[s*.56,y-.015,z],.009)
        if(level===3)wing.rod(black,[s*.56,deckY,z-.08],[s*.56,y-.19,z],.018)
      }
      blade(-span/2,span/2,y,z,chord,.055,black)
      blade(-span/2,span/2,y+.03,z-.025,chord*.86,.014,accent)
      for(const s of [-1,1]){
        wing.box(black,s*span*.493,y+(level===3?.08:0),z-.02,.022,level===3?.37:.18,chord+.07,.009)
        wing.box(accent,s*(span*.493+.012),y+.008,z-.02,.005,.038,chord+.03)
      }
      if(level===3){blade(-span*.493,span*.493,y+.19,z-.055,chord*.62,.038,black);blade(-span*.493,span*.493,y+.214,z-.065,chord*.57,.012,accent)}
    }
  }
  if(style.exhaust>0){
    const exhaust=panel('exhaust'),kind=style.exhaust|0
    if(kind===1){for(const s of [-1,1])for(const x of [-.075,.075]){
      exhaust.cyl(chrome,s*.66+x,.195,L+.115,.048,.22,20,'z')
      exhaust.cyl(black,s*.66+x,.195,L+.229,.038,.012,20,'z')
    }}else{
      exhaust.cyl(chrome,0,.208,L+.12,.112,.29,32,'z')
      exhaust.cyl(black,0,.208,L+.27,.088,.014,32,'z')
      exhaust.cyl(accent,0,.208,L+.281,.058,.005,24,'z')
    }
  }
}

export function compactBody({s,light,back,L,cup,paint,black,chrome,trim,tail,led,orange,red}){
  if(cup){
    const lightPoint=(x,y)=>[s*x,y,-L-.109+(x-.4)*.18]
    light.strip(black,[[lightPoint(.384,.575),lightPoint(.64,.596),lightPoint(.828,.667)],[lightPoint(.414,.655),lightPoint(.64,.671),lightPoint(.83,.684)]])
    light.rod(led,lightPoint(.409,.635),lightPoint(.64,.651),.012,7)
    light.rod(led,lightPoint(.64,.651),lightPoint(.814,.674),.01,7)
    for(const x of [.475,.578]){
      const [px,y,z]=lightPoint(x,.613)
      light.cyl(chrome,px,y,z-.007,.028,.015,20,'z')
      light.cyl(led,px,y,z-.016,.018,.009,20,'z')
    }
    back.box(black,s*.576,.682,L+.059,.527,.105,.041,.018).rotation.z=s*.054
    back.box(tail,s*.576,.699,L+.085,.503,.023,.013,.008).rotation.z=s*.054
    back.box(red,s*.704,.667,L+.082,.216,.026,.015,.006).rotation.z=s*.054
    back.rod(tail,[s*.814,.711,L+.089],[s*.825,.615,L+.071],.013)
    return
  }
  light.box(black,s*.605,.624,-L-.072,.431,.191,.071,.036).rotation.z=s*.108
  light.cyl(trim,s*.604,.631,-L-.109,.089,.03,28,'z')
  light.cyl(chrome,s*.604,.631,-L-.123,.07,.012,28,'z')
  light.cyl(led,s*.604,.631,-L-.132,.051,.011,24,'z')
  light.rod(orange,[s*.727,.586,-L-.103],[s*.793,.625,-L-.10],.015)
  back.box(black,s*.747,.745,L+.046,.181,.235,.047,.03).rotation.z=s*.12
  back.rod(tail,[s*.748,.661,L+.08],[s*.771,.833,L+.068],.022,9)
  back.box(tail,s*.709,.665,L+.078,.104,.023,.018,.007)
  back.box(orange,s*.738,.727,L+.075,.069,.018,.017,.005)
}
