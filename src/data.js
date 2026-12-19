import { CatmullRomCurve3, Vector3 } from 'three'

export const cars = [
  {name:'Kaito S13', type:'Купе', mass:1220, length:4.48, base:2.52, front:0.54, torque:372, paint:'#d6dde4', redline:7600, engine:'2.0 TURBO', hp:320,
    body:{frontGlass:-0.68,backGlass:1.63,bumperWidth:1.784,wingHeight:1.23,span:1.926},
    setup:{cg:0.47,unsprung:37,spring:[48500,42400],bar:[9600,6900],damper:[2900,2570],camber:[3.1,1.3]}},
  {name:'Nord M36', type:'Седан', mass:1430, length:4.62, base:2.70, front:0.51, torque:406, paint:'#ff5421', redline:8000, engine:'3.2 I6', hp:368,
    body:{frontGlass:-0.82,backGlass:1.63,bumperWidth:1.8,wingHeight:1.062,span:1.82},
    setup:{cg:0.51,unsprung:41,spring:[51000,48500],bar:[11500,9300],damper:[3220,3140],camber:[2.8,1.6]}},
  {name:'Vandal GT', type:'Фастбэк', mass:1580, length:4.90, base:2.81, front:0.56, torque:552, paint:'#5185fc', redline:6800, engine:'5.0 V8', hp:425,
    body:{frontGlass:-0.68,backGlass:1.89,bumperWidth:1.83,wingHeight:1.154,span:1.926},
    setup:{cg:0.54,unsprung:45,spring:[58800,48100],bar:[14000,8100],damper:[3640,3150],camber:[2.4,1.1]}},
  {name:'Rika R2',type:'Спорткупе',mass:1080,length:4.12,base:2.40,front:0.51,torque:257,paint:'#ffc119',redline:8600,engine:'2.2 I4',hp:278,
    body:{frontGlass:-0.69,backGlass:1.42,bumperWidth:1.68,wingHeight:1.2,span:1.72,raisedLights:true},
    setup:{cg:0.43,unsprung:33,spring:[45200,39600],bar:[8100,6400],damper:[2590,2350],camber:[3.2,1.5],finalDrive:4.44,gears:[3.14,2.18,1.64,1.31,1.09,0.91]}},
  {name:'Sora LX',type:'Спортседан',mass:1665,length:4.86,base:2.82,front:0.55,torque:547,paint:'#9754e5',redline:7400,engine:'3.0 I6 TURBO',hp:465,
    body:{frontGlass:-0.77,backGlass:1.75,bumperWidth:1.87,wingHeight:1.08,span:1.83},
    setup:{cg:0.52,unsprung:44,spring:[57400,46900],bar:[12300,9100],damper:[3550,3170],camber:[2.7,1.2],finalDrive:3.54,gears:[3.32,2.08,1.46,1.13,0.92,0.75]}},
  {name:'Boreal W6',type:'Универсал',mass:1515,length:4.72,base:2.72,front:0.53,torque:438,paint:'#14b9af',redline:7000,engine:'3.6 V6',hp:352,
    body:{frontGlass:-0.7,backGlass:2.24,bumperWidth:1.82,wingHeight:1.42,span:1.56,hatch:true},
    setup:{cg:0.55,unsprung:42,spring:[50600,49400],bar:[11400,10300],damper:[3230,3150],camber:[2.5,1.4],finalDrive:3.91,gears:[3.46,2.16,1.52,1.16,0.94,0.79]}},
  {name:'Kestrel Cup',type:'Трековый хэтчбек',mass:1085,length:4.08,base:2.48,front:0.61,torque:245,paint:'#f0cf38',redline:8200,engine:'2.0 I4',hp:268,
    drive:'FWD',discipline:'race',free:true,body:{frontGlass:-0.63,backGlass:1.3,bumperWidth:1.78,wingHeight:1.24,span:1.86,hatch:true,raisedLights:false},
    setup:{cg:0.45,unsprung:34,spring:[48000,43000],bar:[9000,7200],damper:[2750,2510],camber:[3.3,1.6],finalDrive:4.35,gears:[3.36,2.18,1.62,1.28,1.05,0.88]}},
  {name:'Taiga RS',type:'Раллийный хэтчбек',mass:1260,length:4.18,base:2.55,front:0.57,torque:310,paint:'#cf4b32',redline:7200,engine:'1.6 TURBO I4',hp:235,
    drive:'AWD',discipline:'rally',free:true,body:{frontGlass:-0.58,backGlass:1.31,bumperWidth:1.76,wingHeight:1.3,span:1.78,hatch:true,raisedLights:true},
    setup:{cg:0.49,unsprung:39,spring:[43000,40500],bar:[7300,6600],damper:[2480,2390],camber:[1.8,1.0],finalDrive:4.62,gears:[3.55,2.31,1.67,1.29,1.04,0.86]}},
  {name:'Volna 1600',type:'Раллийное купе',mass:1035,length:4.04,base:2.39,front:0.61,torque:191,paint:'#c5e463',redline:7900,engine:'1.6 I4',hp:189,
    drive:'FWD',discipline:'rally',free:true,body:{frontGlass:-0.66,backGlass:1.57,bumperWidth:1.72,wingHeight:1.205,span:1.46,hatch:true},
    setup:{cg:0.47,unsprung:31,spring:[37500,30200],bar:[6900,5100],damper:[2320,1920],camber:[1.9,0.9],height:[134,141],pressure:[1.85,1.75],lock:38,coast:12,steerLimit:45,steerSpeed:95,bias:65,handPower:95,finalDrive:4.95,gears:[3.36,2.32,1.76,1.39,1.15,0.96],bumpTravel:.095,droopTravel:.116}},
  {name:'Fjord T4',type:'Раллийный седан',mass:1330,length:4.51,base:2.63,front:0.55,torque:404,paint:'#246ed3',redline:7000,engine:'2.0 TURBO I4',hp:296,
    drive:'AWD',discipline:'rally',free:true,body:{frontGlass:-0.81,backGlass:1.55,bumperWidth:1.82,wingHeight:1.14,span:1.78},
    setup:{cg:0.52,unsprung:40,spring:[43200,38900],bar:[7900,6600],damper:[2720,2440],camber:[1.5,0.8],height:[145,149],pressure:[1.9,1.8],lock:52,coast:21,steerLimit:42,steerSpeed:80,bias:61,handPower:95,frontDriveShare:.58,finalDrive:4.36,gears:[3.26,2.14,1.58,1.24,1.02,0.85],bumpTravel:.117,droopTravel:.126}},
  {name:'Meridian GT4',type:'Кольцевое гран-туризмо',mass:1380,length:4.76,base:2.66,front:0.50,torque:508,paint:'#e87723',redline:7700,engine:'4.6 V8',hp:452,
    drive:'RWD',discipline:'race',free:true,body:{frontGlass:-0.37,backGlass:1.72,bumperWidth:1.91,wingHeight:1.194,span:1.95},
    setup:{cg:0.43,unsprung:38,spring:[62800,56600],bar:[13900,10600],damper:[3640,3420],camber:[3.4,2.1],height:[85,91],pressure:[2.15,2.1],lock:41,coast:18,steerLimit:37,steerSpeed:75,bias:65.5,handPower:45,finalDrive:3.72,gears:[2.78,1.79,1.48,1.22,1.02,0.86],downforce:.38,bumpTravel:.055,droopTravel:.057,rearSlickGrip:1.36}},
  {name:'Lynx P6',type:'Спортпрототип',mass:1015,length:4.56,base:2.76,front:0.44,torque:311,paint:'#e1e9ee',redline:9200,engine:'3.0 V6',hp:391,
    drive:'RWD',discipline:'race',free:true,body:{frontGlass:-0.86,backGlass:.88,bumperWidth:1.91,wingHeight:1.064,span:1.98,rearEngine:true,cockpitEye:[-.322,.948,.185]},
    setup:{cg:0.37,unsprung:31,spring:[71300,75500],bar:[14800,11500],damper:[3490,3950],camber:[3.5,2.6],height:[78,85],pressure:[2.1,2.05],lock:35,coast:11,steerLimit:34,steerSpeed:80,bias:59,handPower:35,finalDrive:4.10,gears:[3.03,2.16,1.70,1.39,1.16,0.98],downforce:.66,bumpTravel:.047,droopTravel:.052}}
].map((car,styleId)=>({...car,styleId}))
export const upgrades = [
  {key:'motor', name:'Двигатель', effect:'+12% к крутящему моменту', cost:1200},
  {key:'tires', name:'Шины', effect:'+5% к сцеплению с асфальтом', cost:900},
  {key:'box', name:'Коробка передач', effect:'−40 мс к времени переключения', cost:1000}
]
const courses=[
  ['Южное кольцо','Автодром','Лёгкая',22,[[0,0],[0,-90],[35,-138],[106,-142],[151,-102],[148,-47],[111,-5],[108,45],[142,100],[111,146],[38,142],[0,94]]],
  ['Порт 09','Промзона','Средняя',17,[[0,0],[0,-112],[25,-147],[145,-147],[179,-120],[175,-83],[114,-73],[62,-63],[57,-31],[98,-11],[198,-8],[226,29],[198,62],[92,57],[68,83],[93,119],[72,154],[18,151],[0,110]]],
  ['Перевал Аки','Серпантин','Сложная',13,[[0,0],[0,-74],[38,-146],[90,-150],[118,-120],[178,-134],[221,-112],[217,-78],[165,-66],[99,-87],[56,-56],[65,-26],[146,-27],[220,5],[230,51],[190,82],[144,53],[88,45],[72,69],[113,101],[151,145],[138,184],[103,193],[66,133],[19,99],[-13,61]]],
  ['Аэродром Вектор','Аэродром','Средняя',24,[[0,0],[0,-57],[0,-78],[20,-110],[74,-143],[70,-185],[85,-219],[144,-238],[220,-208],[265,-147],[240,-92],[181,-54],[190,2],[264,31],[264,81],[200,118],[90,115],[25,96],[0,62]]],
  ['Неон Сити','Городская трасса','Сложная',15,[[0,0],[0,-72],[0,-117],[18,-144],[55,-158],[149,-158],[190,-144],[216,-114],[216,-40],[210,1],[190,28],[160,40],[90,40],[61,40],[42,56],[42,114],[42,151],[20,178],[-20,188],[-55,177],[-75,150],[-80,110],[-80,48],[-72,12],[-53,8],[-41,28],[-39,70],[-30,93],[-11,92],[0,71]]],
  ['Маяк','Прибрежная дорога','Сложная',14,[[0,0],[-0.65,-61],[-3,-90],[-30,-121],[-75,-136],[-110,-99],[-92,-44],[-131,-10],[-176,-37],[-205,-121],[-263,-127],[-300,-57],[-284,3],[-210,42],[-231,99],[-192,154],[-136,145],[-100,89],[-48,103],[-18,101],[-3,72],[-0.55,44]],'east-coast'],
  ['Северный автодром','Автодром','Средняя',18,[[0,0],[0,-148],[0,-183],[17,-218],[52,-233],[165,-233],[208,-222],[231,-190],[225,-153],[194,-131],[150,-129],[118,-108],[113,-73],[135,-44],[199,-27],[231,0],[235,40],[213,75],[179,85],[130,80],[97,94],[64,117],[27,117],[7,96],[0,66],[0,35]],null,'asphalt','pits'],
  ['Тайга','Лесное ралли','Сложная',10,[[0,0],[0,-78],[0,-102],[-10,-129],[-40,-143],[-67,-131],[-82,-102],[-106,-89],[-140,-101],[-179,-128],[-215,-127],[-240,-104],[-236,-75],[-207,-56],[-166,-46],[-141,-21],[-141,7],[-163,28],[-203,35],[-233,57],[-242,90],[-225,122],[-190,138],[-156,132],[-126,114],[-99,115],[-79,134],[-67,165],[-41,179],[-14,167],[4,140],[6,108],[0,73],[0,37]],null,'gravel','forest'],
  ['Кедровый хребет','Горное ралли','Сложная',12,[[0,0],[0,-78],[0,-138],[17,-182],[61,-204],[124,-188],[168,-158],[167,-128],[139,-108],[86,-114],[62,-89],[69,-56],[104,-31],[192,-26],[236,0],[244,44],[211,76],[160,73],[114,111],[101,163],[66,196],[19,189],[-7,153],[-9,96],[0,51]],null,'gravel','ridge',{
    finishPoint:21,
    levels:[[0,2],[.12,7],[.31,33],[.46,39],[.57,24],[.73,15],[.86,31],[.96,19],[1,19]],
    jumps:[[95,1.8,27,13],[494,2.25,21,14]],
  }],
  ['Медный каньон','Пустынное ралли','Средняя',13,[[0,0],[0,-76],[0,-154],[-18,-198],[-62,-220],[-133,-209],[-191,-166],[-211,-113],[-193,-72],[-151,-58],[-108,-75],[-83,-58],[-94,-22],[-158,7],[-209,38],[-223,93],[-185,134],[-120,138],[-76,161],[-51,203],[-20,202],[3,167],[5,106],[0,54]],null,'gravel','canyon',{
    finishPoint:20,
    levels:[[0,3],[.17,12],[.34,6],[.51,25],[.64,33],[.76,19],[.9,14],[1,26]],
    jumps:[[106,2.65,23,17],[657,2.2,20,16]],
  }],
  ['Кобальтовый залив','Прибрежный автодром','Средняя',20,[[0,0],[0,-102],[0,-154],[-23,-190],[-70,-212],[-141,-215],[-206,-185],[-221,-140],[-202,-99],[-164,-85],[-119,-92],[-82,-73],[-81,-35],[-121,-13],[-202,-16],[-252,9],[-267,62],[-241,106],[-189,124],[-114,114],[-64,137],[-23,134],[-1,103],[0,56]],'east-coast','asphalt','harbour'],
  ['Солнечная долина','Скоростной автодром','Средняя',22,[[0,0],[0,-96],[0,-145],[20,-184],[74,-206],[177,-206],[230,-190],[268,-152],[268,-101],[242,-65],[212,-51],[168,-52],[124,-30],[105,9],[116,45],[166,57],[218,55],[248,80],[247,119],[215,151],[126,163],[61,160],[17,134],[0,93],[0,47]],null,'asphalt','solar'],
]
const clamp01=t=>Math.max(0,Math.min(1,t))
export const tracks=courses.map(([name,type,difficulty,width,points,coast,surface='asphalt',decor,profile],id)=>{
  const curve = new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)),true)
  curve.arcLengthDivisions=2000
  const length=Math.round(curve.getLength())
  const line=curve.getSpacedPoints(Math.round(length/2))
  line.pop()
  const n=line.length
  const samples=line.map((p,i)=>{
    const d=line[(i+1)%n].clone().sub(p), tangent=line[(i+1)%n].clone().sub(line[(i+n-1)%n]).normalize()
    return {x:p.x,z:p.z,dx:d.x,dz:d.z,len2:d.lengthSq(),rx:-tangent.z,rz:tangent.x,yaw:Math.atan2(tangent.x,-tangent.z)}
  })
  const path=route=>'M'+route.map(p=>p.x.toFixed(1)+','+p.z.toFixed(1)).join(' ')
  const spacing=length/n
  let stage
  if(profile){
    const [fx,fz]=points[profile.finishPoint]
    const finishIndex=samples.reduce((best,p,i)=>
      (p.x-fx)**2+(p.z-fz)**2<(samples[best].x-fx)**2+(samples[best].z-fz)**2?i:best,0)
    const finishDistance=spacing*finishIndex
    stage={finishIndex,finishDistance,svg:path(samples.slice(0,finishIndex+1)),crests:profile.jumps.map(([distance])=>Math.round(distance/spacing))}
    for(let i=0;i<n;i++)samples[i].y=heightAt(i)
  }
  function heightAt(i,t=0){
    if(!stage)return 0
    const sample=(i+t)%n
    const distance=(sample<0?sample+n:sample)*spacing, fraction=distance/stage.finishDistance
    const levels=profile.levels
    // Extend the timed road into a return road, matching both endpoint grades.
    const j=levels.findIndex(([progress])=>progress>=fraction)
    const [a,y0]=j<0?levels.at(-1):levels[Math.max(0,j-1)]
    const [b,y1]=j<0?[length/stage.finishDistance,levels[0][1]]:levels[j]
    const u=b>a?clamp01((fraction-a)/(b-a)):0
    const jumps=profile.jumps.reduce((sum,[center,h,before,after])=>{
      const x=distance-center,phase=clamp01(Math.abs(x)/(x<0?before:after))
      return sum+h*(1+Math.cos(Math.PI*phase))/2
    },0)
    return y0+(y1-y0)*u*u*(3-2*u)+jumps
  }
  function nearest(x,z,hint=0){
    let best=Infinity, hit
    const start=hint===null?0:hint-12, end=hint===null?n-1:hint+12
    for(let j=start;j<=end;j++){
      const i=(j+n)%n, p=samples[i], vx=x-p.x,vz=z-p.z
      const t=Math.max(0,Math.min(1,(vx*p.dx+vz*p.dz)/p.len2))
      const sx=vx-t*p.dx,sz=vz-t*p.dz,dist=sx*sx+sz*sz
      if(dist<best){
        best=dist
        hit={i,t,offset:sx*p.rx+sz*p.rz,rx:p.rx,rz:p.rz}
      }
    }
    return hit
  }
  const svg=path(samples)+'Z'
  const xs=line.map(p=>p.x), zs=line.map(p=>p.z)
  const bounds=[Math.min(...xs)-18,Math.min(...zs)-18,Math.max(...xs)-Math.min(...xs)+36,Math.max(...zs)-Math.min(...zs)+36].join(' ')
  const coastX=coast==='east-coast'?Math.max(...xs)+width/2+12:undefined
  return {id,name,type,difficulty,width,length,samples,nearest,heightAt,hasTerrain:!!stage,svg,bounds,surface,...(stage?{stage}:{}),...(decor?{decor}:{}),...(coastX===undefined?{}:{coastX})}
})

