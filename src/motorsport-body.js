import * as T from 'three'

// Side profiles run from nose (-1) to tail (1), with height and half-width in metres.
export const bodies={
  8:{roof:1.298,start:-.14,end:.79,glass:[.73,.576,.60,.779],pillars:[.54],rims:5,
    sides:[[-1,.66,.824],[-.73,.744,.836],[-.33,.79,.815],[.1,.777,.81],[.62,.8,.854],[1,.725,.833]],lamps:[.62,.553,.633,.642]},
  9:{roof:1.425,start:-.25,end:.92,glass:[.77,.685,.678,.825],pillars:[.31,1.04],rims:8,
    sides:[[-1,.745,.886],[-.49,.812,.878],[-.23,.839,.853],[.43,.852,.873],[.71,.876,.912],[1,.848,.889]],lamps:[.644,.642,.65,.725]},
  10:{roof:1.209,start:.21,end:.85,glass:[.794,.616,.617,.87],pillars:[.66],rims:10,
    sides:[[-1,.594,.86],[-.81,.673,.927],[-.55,.743,.926],[-.16,.737,.897],[.25,.728,.897],[.62,.826,.949],[1,.737,.884]],lamps:[.69,.548,.655,.623]},
  11:{roof:1.072,start:-.36,end:.30,glass:[.648,.499,.486,.615],pillars:[.13],rims:7,
    sides:[[-1,.465,.838],[-.81,.617,.923],[-.64,.736,.943],[-.24,.636,.886],[.02,.593,.829],[.31,.642,.918],[.61,.737,.95],[.81,.703,.941],[1,.621,.904]],lamps:[.676,.478,.646,.492]}
}

export function bodySection(profile,t,axis){
  const {sides}=profile
  const i=sides.findIndex(knot=>t<knot[0])
  if(i<0)return sides.at(-1)[axis]
  if(!i)return sides[0][axis]
  const a=sides[i-1],b=sides[i]
  return T.MathUtils.lerp(a[axis],b[axis],(t-a[0])/(b[0]-a[0]))
}

export function factoryLivery(c,w,h,id,style){
  const polygon=(fill,points)=>{
    c.fillStyle=fill
    c.beginPath()
    for(const [i,[x,y]] of points.entries())i?c.lineTo(x*w,y*h):c.moveTo(x*w,y*h)
    c.closePath()
    c.fill()
  }
  const accent=style.accent
  if(id===8){
    polygon('#183d34',[[0,.83],[.39,.83],[.84,.17],[1,.17],[1,.89],[0,.89]])
    polygon(accent,[[0,.91],[1,.91],[1,.95],[0,.95]])
    c.fillStyle=accent;c.fillRect(152,45,272,216)
  }else if(id===9){
    polygon('#e9eef2',[[0,.55],[.44,.55],[.85,.2],[1,.2],[1,1],[0,1]])
    polygon(accent,[[0,.86],[.53,.84],[1,.45],[1,.61],[.57,.96],[0,1]])
    c.fillStyle='#e9eef2';c.fillRect(160,45,266,259)
  }else if(id===10){
    polygon('#222a31',[[0,.42],[.44,.44],[.77,.65],[1,.65],[1,1],[0,1]])
    polygon(accent,[[0,.40],[.44,.42],[.77,.62],[1,.62],[1,.66],[.77,.66],[.44,.46],[0,.44]])
    c.fillStyle='#e4e6d9';c.fillRect(152,69,268,236)
  }else{
    polygon('#293441',[[0,.53],[.5,.51],[.83,.23],[1,.13],[1,1],[0,1]])
    polygon(accent,[[.42,1],[.64,.62],[.90,.3],[1,.29],[1,.41],[.75,.7],[.55,1]])
    c.fillStyle='#f0ecdd';c.fillRect(154,39,233,257)
  }
  c.fillStyle='#18202a';c.font='italic 900 142px Arial';c.fillText(style.number,181,212,227)
  c.font='900 30px Arial';c.fillText(['VOLNA / 1600','FJORD / T4','MERIDIAN / GT4','LYNX / P6'][id-8],179,247,217)
}

export function motorsportFascias({id,L,panel,nose,rear,wing,zf,zr,spec,style,paint,black,trim,chrome,accent,tail,led,orange,red,top}){
  const {bumperWidth,wingHeight,span}=spec.body
  const rally=spec.discipline==='rally',volna=id===8,fjord=id===9,gt=id===10,prototype=id===11
  const [lightX,lightY,tailX,tailY]=bodies[id].lamps
  const noseTop=bodySection(bodies[id],-1,1),tailTop=bodySection(bodies[id],1,1)
  nose.box(paint,0,(noseTop+.24)/2,-L+.061,bumperWidth,noseTop-.24,.243,prototype?.083:.055)
  rear.box(paint,0,(tailTop+.24)/2,L-.092,bumperWidth-.035,tailTop-.24,.253,gt||prototype?.082:.045)
  const noseZ=-L-.078,tailZ=L+.045
  const grille=(x,y,w,h)=>{
    nose.box(trim,x,y,noseZ,w,h,.067,.028)
    nose.box(black,x,y,noseZ-.031,w-.038,h-.034,.019,.016)
    for(let i=1;i<=5;i++)nose.box(trim,x,y+(h-.036)*(i/6-.5),noseZ-.043,w-.055,.007,.006)
  }
  if(rally){
    grille(0,volna?.36:.394,volna?.816:1.043,.193)
    if(fjord)grille(0,.63,.694,.118)
    nose.box(trim,0,.194,-L-.082,1.14,.085,.24,.022).rotation.x=.15
    for(const x of [-.42,-.19,.19,.42])nose.cyl(chrome,x,.207,noseZ-.13,.014,.017,8,'z')
    const hook=nose.put(new T.TorusGeometry(.045,.009,7,18),red,.62,.273,noseZ-.049)
    hook.rotation.y=.27
  }else{
    grille(0,gt?.371:.289,gt?1.044:.844,gt?.285:.16)
    nose.box(black,0,.147,-L-.057,bumperWidth+.045,.074,.313,.028)
    if(!style.kit)nose.strip(black,[[[-.98,.114,-L-.126],[-.62,.109,-L-.269],[0,.108,-L-.296],[.62,.109,-L-.269],[.98,.114,-L-.126]],[[-.94,.131,-L+.163],[-.62,.13,-L+.15],[0,.129,-L+.16],[.62,.13,-L+.15],[.94,.131,-L+.163]]])
    rear.box(black,0,.218,L-.044,prototype?1.76:1.485,.17,.25,.034)
    for(let i=-3;i<=3;i++)rear.box(black,i*(prototype?.222:.18),.156,L+.031,.021,.134,.31,.009).rotation.x=-.24
  }

  const bonnet=panel('bonnet')
  for(const s of [-1,1]){
    const light=panel('light-'+s),back=panel('tail-'+s)
    if(volna){
      light.cyl(black,s*lightX,lightY,noseZ,.144,.082,28,'z')
      light.cyl(chrome,s*lightX,lightY,noseZ-.052,.112,.021,28,'z')
      light.cyl(led,s*lightX,lightY,noseZ-.065,.086,.009,28,'z')
      for(let i=-2;i<=2;i++)light.box(trim,s*lightX+i*.03,lightY,noseZ-.07,.003,.143,.005)
      light.box(orange,s*.776,.481,noseZ,.103,.057,.036,.014)
      back.cyl(black,s*tailX,tailY,tailZ,.09,.024,24,'z')
      back.cyl(tail,s*tailX,tailY,tailZ+.018,.062,.015,24,'z')
      back.cyl(orange,s*.78,tailY,tailZ+.017,.032,.013,16,'z')
    }else if(fjord){
      light.box(black,s*lightX,lightY,noseZ,.324,.174,.075,.016)
      light.box(chrome,s*lightX,lightY,noseZ-.044,.282,.136,.019,.01)
      light.box(led,s*lightX,lightY,noseZ-.055,.25,.097,.012,.007)
      light.box(orange,s*.82,lightY,noseZ-.041,.049,.097,.022,.008)
      light.box(black,s*.317,.505,noseZ-.077,.222,.132,.108,.023)
      light.box(led,s*.317,.505,noseZ-.135,.164,.079,.011,.014)
      back.box(black,s*tailX,tailY,tailZ-.008,.359,.166,.043,.018)
      for(const row of [-1,1])back.box(tail,s*tailX,tailY+row*.044,tailZ+.024,.293,.036,.013,.008)
      back.box(orange,s*.805,tailY,tailZ+.024,.049,.09,.013,.006)
    }else{
      const z=prototype?noseZ+.18:noseZ+.02
      const lightEdge=(x,y,d)=>[s*x,y,z+d]
      const flare=prototype?.14:.062
      light.strip(black,[[lightEdge(.49,lightY-.032,-.041),lightEdge(lightX,lightY-.014,0),lightEdge(.832,lightY+flare,.113)],[lightEdge(.487,lightY+.067,-.019),lightEdge(lightX,lightY+.09,.07),lightEdge(.848,lightY+flare+.053,.238)]])
      light.rod(led,lightEdge(.495,lightY+.048,-.029),lightEdge(lightX,lightY+.067,.033),.009)
      light.rod(led,lightEdge(lightX,lightY+.067,.033),lightEdge(.833,lightY+flare+.033,.194),.009)
      for(const x of [.575,.669]){
        light.cyl(chrome,s*x,lightY+.026,z-.016,.028,.022,18,'z')
        light.cyl(led,s*x,lightY+.026,z-.031,.021,.009,18,'z')
      }
      if(gt){
        back.box(black,s*tailX,tailY,tailZ-.008,.466,.102,.049,.017)
        back.rod(tail,[s*.424,tailY+.012,tailZ+.029],[s*.848,tailY+.034,tailZ+.029],.018,8)
      }else{
        back.box(black,s*tailX,tailY,tailZ-.014,.36,.078,.031,.011)
        for(const y of [tailY-.019,tailY+.019])back.box(tail,s*tailX,y,tailZ+.009,.311,.014,.012,.005)
      }
      grille(s*.703,prototype?.287:.317,prototype?.309:.257,.136)
    }

    if(rally){
      for(const z of [zf,zr]){
        const flap=z===zf?panel('cutaway-flap-'+s):rear
        flap.box(volna?black:accent,s*.832,.211,z+.377,.265,.297,.036,.012).rotation.x=-.13
        flap.box(black,s*.832,.338,z+.396,.251,.032,.023,.006)
        for(const x of [.751,.918])flap.cyl(chrome,s*x,.343,z+.41,.009,.009,8,'z')
      }
      const pinZ=-L+.35
      bonnet.cyl(chrome,s*.64,top(.77,pinZ)+.018,pinZ,.025,.014,14,'y')
      bonnet.rod(black,[s*.65,top(.77,pinZ)+.027,pinZ],[s*.55,top(.77,pinZ+.12)+.024,pinZ+.12],.005)
      if(fjord){
        const z=zf+.1,y=top(.35,z)
        bonnet.box(black,s*.32,y+.02,z,.281,.036,.397,.018).rotation.x=.02
        for(let i=0;i<5;i++)bonnet.box(trim,s*.32,y+.038,z-.13+i*.058,.219,.009,.022,.004)
      }
    }else if(gt){
      for(let i=0;i<5;i++){
        const z=-L+.74+i*.073
        bonnet.box(black,s*.426,top(.48,z)+.007,z,.266,.012,.037,.006).rotation.y=s*.15
      }
      const side=panel('skirt-'+s)
      side.box(black,s*.99,.212,.53,.029,.153,.438,.013)
      side.box(accent,s*1.004,.166,.51,.008,.021,.369,.004)
    }else{
      const pod=panel('skirt-'+s)
      const fin=(x,y,z)=>[s*x,y,z]
      pod.strip(black,[[fin(.890,.337,-.07),fin(.956,.36,.28),fin(.986,.416,.71)],[fin(.895,.496,.16),fin(.951,.57,.44),fin(.986,.647,.71)]])
      pod.rod(accent,fin(.935,.541,.33),fin(.99,.647,.71),.012)
      for(let i=0;i<5;i++){
        const z=L-.85+i*.092
        panel('boot').box(black,s*.58,top(.64,z)+.014,z,.439,.018,.047,.006)
      }
    }

    if(!style.exhaust&&(s>0||gt||prototype)){
      const x=volna?.664:fjord?.718:gt?s*.705:s*.269,y=rally?.269:gt?.218:.432
      const outlet=panel('exhaust'),radius=gt?.068:prototype?.064:.051
      outlet.cyl(chrome,x,y,L+.071,radius,.177,22,'z')
      outlet.cyl(black,x,y,L+.164,radius-.011,.012,22,'z')
    }
    if(!style.wing&&!volna){
      const x=fjord?.61:gt?.58:.489,base=top(.67,L-.35)+.021
      wing.rod(black,[s*x,base,L-.38],[s*x,wingHeight,L-.15],fjord?.032:.026)
      wing.box(black,s*span*.494,wingHeight,L-.173,.024,prototype?.191:.154,.32,.01)
      wing.box(accent,s*span*.5,wingHeight+.013,L-.129,.007,.03,.165,.004)
    }
  }
  if(!style.wing){
    const z=volna?bodies[id].end+.057:L-.154
    wing.blade(volna?paint:black,0,wingHeight,z,span,volna?.068:.041,gt?.304:.233,.018).rotation.x=-.11
    wing.blade(accent,0,wingHeight+.018,z+.096,span-.076,.012,.024,.004)
  }
  if(prototype){
    const cover=panel('boot')
    cover.strip(paint,[[[-.034,.695,.63],[-.038,.653,L-.185]],[[0,1.067,.63],[0,.868,L-.185]],[[.034,.695,.63],[.038,.653,L-.185]]])
  }
}
