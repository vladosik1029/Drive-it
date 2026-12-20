export const controls=[
  ['height','Клиренс','мм',76,150,1,'Ниже — меньше перенос веса, но раньше срабатывают отбойники на сжатии.'],
  ['spring','Пружины','Н/мм',28,92,0.1,'Жёсткие пружины уменьшают ход кузова и сильнее передают удары с бордюра.'],
  ['damper','Амортизаторы','Н·с/м',1400,5400,10,'Больше сопротивления — медленнее меняется ход подвески при перекладке.'],
  ['bar','Стабилизаторы','Н/мм',0,28,0.1,'Жёсткий задний стабилизатор сильнее разгружает внутреннее колесо в повороте.'],
  ['camber','Развал','°',-7,1,0.1,'Отрицательный развал наклоняет верх колеса внутрь. Избыток снижает продольное сцепление.'],
  ['pressure','Давление','бар',1.4,3.5,0.05,'Больше давления — жёстче шина и быстрее отклик. Слишком высокое или низкое давление снижает сцепление.'],
  ['lock','Блокировка под тягой','%',0,100,1,'0% даёт свободное вращение колёс, 100% жёстко связывает полуоси. Промежуточные значения ограничивают разницу скоростей при разгоне.']
]
export const gearbox=[3.21,2.1,1.52,1.17,0.96,0.81]
// Multipliers relative to each car's factory tyres. Wet grip applies to both
// surfaces. Standing water loss and wear are separate from steady-state grip.
export const compounds=[
  {name:'Завод',hint:'Штатная резина этой машины с заводским балансом осей.',asphalt:1,gravel:1,wet:1,water:1,wear:1,response:1,rolling:1},
  {name:'Дорожные',hint:'Хороший отвод воды в лужах и уверенное сцепление в дождь.',asphalt:.97,gravel:.95,wet:1.1,water:.82,wear:.92,response:.96,rolling:.97},
  {name:'Полуслик',hint:'Быстрее реагирует на руль. Цепкий на сухом асфальте, слабее в дождь.',asphalt:1.06,gravel:.82,wet:.89,water:1.1,wear:1.13,response:1.06,rolling:1.03},
  {name:'Слик',hint:'Максимум сцепления на сухом асфальте. Быстро изнашивается и боится луж.',asphalt:1.12,gravel:.66,wet:.66,water:1.25,wear:1.4,response:1.1,rolling:1.06},
  {name:'Дрифт',hint:'Выносливый состав с меньшим зацепом сзади для лёгкой постановки в занос.',asphalt:1,gravel:.9,wet:.94,water:1.06,wear:.66,response:1.03,rolling:1.04,rear:.89},
  {name:'Гравий',hint:'Лучше держит на рыхлом покрытии. Больше сопротивление качению и длиннее торможение на асфальте.',asphalt:.86,gravel:1.19,wet:1.02,water:.93,wear:1.08,response:.92,rolling:1.17}
]

export function wingAero(angle){
  const load=angle/15
  return {wingForce:.28*load,wingDrag:.085*load*load}
}
const factory={
  race:{height:[88,91],pressure:[2.15,2.1],lock:38,coast:12,steerLimit:38,
    steerSpeed:70,bias:69,handPower:60,toe:[0,0.1],caster:6},
  rally:{height:[139,143],pressure:[1.85,1.8],lock:47,coast:18,steerLimit:44,
    steerSpeed:85,bias:62,handPower:90,toe:[0,0.1],caster:7}
}
export const fields=[...controls,
  ['coast','Блокировка при сбросе','%',0,100,1,'Работает, когда колёса приводят двигатель или тяга снята. Меньшее значение даёт больше свободы при входе в поворот.'],
  ['finalDrive','Главная пара','',2.6,5.2,0.01,'Чем выше число, тем короче все передачи. График показывает расчётную скорость у отсечки без пробуксовки.'],
  ['ratios','Передаточные числа','',0.5,4.8,0.01,'Близкие числа уменьшают падение оборотов после переключения. Границы ползунков зависят от соседних передач.'],
  ['steerLimit','Выворот','°',32,65,1,'Предельный угол на виртуальной рулевой рейке. Внутреннее и внешнее колёса поворачивают на разные углы.'],
  ['steerSpeed','Скорость руля','%',50,190,5,'Изменяет скорость поворота, перекладки и возврата руля при отпускании клавиши.'],
  ['bias','Баланс тормозов','%',45,80,0.1,'Доля усилия рабочего тормоза на передней оси. Смещение назад облегчает блокировку задних колёс.'],
  ['handPower','Усилие ручника','%',20,125,5,'Гидравлический ручник действует на задние диски. Слабое усилие позволяет замедлить задние колёса без мгновенной блокировки.'],
  ['toe','Схождение','°',-0.6,0.6,0.05,'На одно колесо. При положительном значении передние кромки колёс сближаются, при отрицательном расходятся.'],
  ['caster','Кастер','°',0,12,0.5,'Увеличивает изменение развала передних колёс при повороте руля. Особенно заметно на большом вывороте.'],
  ['frontTorque','Распределение тяги','%',20,80,1,'Больше тяги спереди повышает устойчивость. На ручнике задняя ось отключается.'],
  ['compound','Состав шин','',0,compounds.length-1,1,''],
  ['wingAngle','Угол антикрыла','°',0,15,1,'Дополнительный прижим задней оси растёт с квадратом скорости. Большой угол увеличивает сопротивление воздуха.']
]
export const tabs=[
  ['Подвеска',fields.slice(0,4)],
  ['Колёса',[fields[4],fields[5],fields[14],fields[15]]],
  ['Привод',[fields[6],fields[7],fields[16]]],
  ['КПП',fields.slice(8,10)],
  ['Руль и тормоза',fields.slice(10,14)],
  ['Шины и аэро',fields.slice(17,19)]
]
export function gearLimits(ratios,i){
  return [i===5?0.5:+(ratios[i+1]+0.03).toFixed(2),i===0?4.8:+(ratios[i-1]-0.03).toFixed(2)]
}
export function stock(spec){
  const s=spec.setup
  const f={...factory[spec.discipline],...s}
  return {height:[...(f.height??[100,100])],spring:s.spring.map(k=>k/1000),damper:[...s.damper],
    bar:s.bar.map(k=>k/1000),camber:s.camber.map(k=>-k),pressure:[...(f.pressure??[2.2,2.2])],
    lock:[f.lock??100],coast:[f.coast??100],finalDrive:[s.finalDrive??3.78],
    ratios:[...(s.gears??gearbox)],steerLimit:[f.steerLimit??52],steerSpeed:[f.steerSpeed??100],
    bias:[f.bias??65.1],handPower:[f.handPower??100],toe:[...(f.toe??[0,0])],caster:[f.caster??6],
    frontTorque:spec.drive==='AWD'?[Math.round((s.frontDriveShare??.48)*100)]:[],compound:[0],wingAngle:[0]}
}
export function normalize(spec,data){
  const result=stock(spec)
  for(const [key,,,min,max,step] of fields){
    result[key]=result[key].map((original,a)=>{
      const v=data?.[key]?.[a]
      return Number.isFinite(v)?+Math.min(max,Math.max(min,Math.round(v/step)*step)).toFixed(2):original
    })
  }
  // Old saves had just one lock setting for both directions of torque.
  if(Number.isFinite(data?.lock?.[0])&&!Number.isFinite(data?.coast?.[0]))result.coast=[...result.lock]
  for(let i=0;i<6;i++){
    const min=0.5+0.03*(5-i),max=i?result.ratios[i-1]-0.03:4.8
    result.ratios[i]=+Math.max(min,Math.min(max,result.ratios[i])).toFixed(2)
  }
  return result
}
export function preset(spec,name){
  const values=stock(spec)
  if(name==='flow'){
    values.height=[92,99]
    values.camber=[-4,-0.8]
    values.bar[1]*=1.38
    values.spring[1]*=1.13
    values.pressure=[2.15,2.65]
    values.lock=[82]
    values.coast=[46]
    values.finalDrive=[4.1]
    values.steerLimit=[61]
    values.steerSpeed=[115]
    values.toe=[-0.15,0.1]
    values.caster=[8]
    values.bias=[62]
  }
  if(name==='grip'){
    values.height=[104,104]
    values.camber=[-2.6,-1.7]
    values.bar[1]*=0.76
    values.damper[1]*=0.9
    values.spring[1]*=0.9
    values.pressure=[2.15,2.1]
    values.lock=[38]
    values.coast=[18]
    values.toe=[0,0.15]
    values.steerLimit=[46]
    values.bias=[67]
  }
  return normalize(spec,values)
}
export function configure(spec,data){
  const t=normalize(spec,data),s=spec.setup
  const factoryRide=s.height??factory[spec.discipline]?.height??[100,100]
  const tyreReference=s.pressure??factory[spec.discipline]?.pressure??[2.2,2.2]
  const rally=spec.discipline==='rally',race=spec.discipline==='race'
  const rallyAWD=rally&&spec.drive==='AWD',raceRWD=race&&spec.drive==='RWD'
  const rubber=compounds[t.compound[0]]
  const ride=t.height.map(h=>(h-100)*0.001)
  const travel=t.height.map((h,a)=>(h-factoryRide[a])*0.001)
  const offset=ride[0]*spec.front+ride[1]*(1-spec.front)
  const cgOffset=travel[0]*spec.front+travel[1]*(1-spec.front)
  const setup={...s,ride:travel,clearance:t.height.map(h=>h*0.001),offset,rake:(ride[0]-ride[1])/spec.base,
    cg:s.cg+cgOffset*(1-4*s.unsprung/spec.mass),
    bumpTravel:s.bumpTravel??(rally?0.101:race?0.045:0.055),
    droopTravel:s.droopTravel??(rally?0.112:race?0.061:0.068),
    downforce:s.downforce??(race?0.31:0),
    wingAngle:t.wingAngle[0],...wingAero(t.wingAngle[0]),
    frontDriveShare:spec.drive==='AWD'?t.frontTorque[0]/100:undefined,
    camber:t.camber.map(k=>-k),damper:t.damper,spring:t.spring.map(k=>k*1000),bar:t.bar.map(k=>k*1000),
    lock:t.lock[0]/100,coast:t.coast[0]/100,
    finalDrive:t.finalDrive[0],ratios:[-3.18,0,...t.ratios],
    steerLimit:t.steerLimit[0]*Math.PI/180,steerSpeed:t.steerSpeed[0]/100,
    bias:t.bias[0]/100,handPower:t.handPower[0]/100,
    toe:t.toe.map(a=>a*Math.PI/180),caster:t.caster[0]*Math.PI/180,
    tyres:t.pressure.map((p,a)=>{
      const delta=p-tyreReference[a]
      return {pressure:p,rate:(rally?174000:race?231000:208000)*(1+0.29*delta),
        response:(rally?0.94:race?1.12:1)*(1+0.18*delta)*rubber.response,
        friction:1-(delta<0?0.235:0.115)*delta**2,rolling:(1-0.18*delta)*rubber.rolling,
        wetGrip:rubber.wet,waterGrip:rubber.water,wearRate:rubber.wear,
        // The RWD race cars carry wider rear slicks. Rally tread keeps
        // a larger reserve of lateral grip on the lightly loaded rear axle.
        asphaltGrip:(race?(raceRWD&&a?s.rearSlickGrip??1.24:1.13):rally?0.96:1)*rubber.asphalt*(a?rubber.rear??1:1),
        gravelGrip:(rally?0.77:race?0.57:0.64)*rubber.gravel,
        lateralGrip:a?(rallyAWD?1.22:rally?1.2:raceRWD?1.14:1):(rally||raceRWD?0.98:1),
        lateralStiffness:a?(rally?1.22:raceRWD?1.17:1):(rally||raceRWD?0.95:1),
        lateralRelaxation:a&&(rally||raceRWD)?0.82:1}
    })}
  return {...spec,setup}
}
