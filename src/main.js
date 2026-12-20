import '@fontsource/barlow-condensed/latin-900-italic.css'
import '@fontsource/russo-one/latin-400.css'
import '@fontsource/russo-one/cyrillic-400.css'
import '@fontsource-variable/manrope'
import './style.css'
import {createElement,SteeringWheel,Volume2,VolumeX,Settings,ChevronRight,ChevronLeft,ChevronsRight,CarFront,ShoppingBag,Keyboard,MapPin,X,Check,Pause,Gauge,Cog,Disc3,RotateCcw,ArrowLeft,Play,Expand,Shrink} from 'lucide'
import {World} from './world.js'
import {FreeCamera} from './free-camera.js'
import {cars,tracks,upgrades} from './data.js'
import {Car,DT} from './physics.js'
import {Sound} from './audio.js'
import {Garage} from './garage.js'
import {controls,commands,Controller,keyLabel,commandFor,driveInput,rebind,helpPanel} from './controls.js'
import {profile,storageKey,backup,restore,rememberMode,personal,savePersonal,badges,unlocked,equip} from './profile.js'
import {Users} from 'lucide'
import {Tandem,panel} from './tandem.js'
import {presets,qualityName} from './graphics.js'
import {MODES,RACE_PACES,TimedEvent,CircuitOpponent,formatTime,eventRecord,saveEventRecord} from './events.js'
const portraits=import.meta.glob('./catalog/*.webp',{eager:true,query:'?url',import:'default'})

const el=id=>document.getElementById(id)
const icon=(i,size=22)=>createElement(i,{width:size,height:size,'aria-hidden':'true','stroke-width':1.9}).outerHTML
const num=n=>Math.floor(n).toLocaleString('ru-RU')
const coin='<span class="coin">CR</span>'
const money=n=>coin+' '+num(n)
const flag='<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M3 2h2v21H3zM6 3h4v4H6zm8 0h4v4h-4zM10 7h4v4h-4zm8 0h4v4h-4zM6 11h4v4H6zm8 0h4v4h-4z"/></svg>'
const btn=(a,html,cls='',label='',extra='')=>'<button type="button" class="'+cls+'" data-act="'+a+'" '+(label?'aria-label="'+label+'" title="'+label+'"':'')+' '+extra+'>'+html+'</button>'
const rallyStage=t=>user.mode==='rally'?t.stage:null
function map(t,pin=false){
  const stage=rallyStage(t)
  let route='<path d="'+t.svg+'" fill="none" stroke="currentColor" stroke-width="9" stroke-linejoin="round"'+(stage?' opacity=".28"':'')+'/>'
  if(stage){
    const start=t.samples[0],finish=t.samples[stage.finishIndex]
    route+='<path d="'+stage.svg+'" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>'+
      '<circle cx="'+start.x+'" cy="'+start.z+'" r="7" fill="#b9e694"><title>Старт</title></circle>'+
      '<rect class="finish-pin" x="-7" y="-7" width="14" height="14" fill="#fff1d2" stroke="#20252a" stroke-width="2" transform="translate('+finish.x+' '+finish.z+') rotate(45)"><title>Финиш</title></rect>'
  }
  const markers=pin?'<circle id="gatePin" r="12" fill="none" stroke="#ffdc76" stroke-width="6" visibility="hidden"/><circle id="peerPin" r="15" fill="#38e9dc" stroke="#1b3746" stroke-width="4" visibility="hidden"/><circle id="pin" r="10" fill="#ff4925" stroke="white" stroke-width="4"/>':''
  return '<svg class="map" viewBox="'+t.bounds+'">'+route+markers+'</svg>'
}
const menu=el('menu'),overlay=el('overlay'),hud=el('hud')
let stored
try{stored=JSON.parse(localStorage.getItem(storageKey))}catch{}
const user=profile(stored)
const controller=new Controller()
let capturing=null,pendingImport=null
const label=id=>keyLabel(user.controls.bindings[id])
const save=(data=user)=>{
  try{localStorage.setItem(storageKey,JSON.stringify(data));return true}
  catch{notify('Сохранение недоступно');return false}
}
const records=wet=>wet?user.wetScores:user.scores
const world=new World(el('scene'),user.quality),sound=new Sound(user.mix)
const tandem=new Tandem(world,i=>{
  if(user.mode!=='drift')return
  user.track=i
  renderMenu()
  start()
})
const garage=new Garage(el('garage'),world,user,btn,{left:icon(ChevronLeft),right:icon(ChevronRight),x:icon(X),go:icon(ChevronsRight),bag:icon(ShoppingBag)},save)
let car,screen='',playing=false,keys=new Set(),timer=0,last=0,acc=0,elapsed=0,runScore=0,paid=0
let manualMode=false,handActive=false
let event=null,opponent=null,newRecord=false
let inspectAngle=0,inspectElevation=0,inspectDistance=0,reported=0
const freeCamera=new FreeCamera(keys,(x,z)=>world.surfaceHeight(x,z,null))
world.freeCamera=freeCamera
let cameraPointer=null
const driveView=()=>freeCamera.active||car?.tumble?0:user.view
function updateCameraTip(){
  el('freecam-mode').textContent=freeCamera.following?'Следование':'Свободный полёт'
  el('freecam-speed').textContent=Math.round(freeCamera.speed)+' м/с'
}
function stopFreeCamera(){
  if(!freeCamera.active)return false
  freeCamera.stop()
  if(cameraPointer!==null&&hud.hasPointerCapture(cameraPointer))hud.releasePointerCapture(cameraPointer)
  cameraPointer=null
  hud.classList.remove('free-camera-active','camera-dragging')
  return true
}
function orbit(){
  world.inspect(car,inspectAngle,inspectElevation,inspectDistance)
}
function inspectCar(){
  stopFreeCamera()
  playing=false
  keys.clear()
  screen='inspect'
  sound.play(car,false)
  overlay.hidden=true
  el('message').hidden=true
  hud.classList.add('inspecting')
  const first=car.debris[0]?.part.center
  inspectAngle=first?Math.atan2(-first.x,first.z)+0.62:2.31
  inspectElevation=0.37
  inspectDistance=6.25
  const losses=car.debris.map(p=>'<li>'+p.part.label+'</li>').join('')
  const alignment=car.wheels.map((w,i)=>{
    if(w.detached)return ''
    const faults=[w.bend>0.08?'геометрия':'',w.punctured?'прокол':''].filter(Boolean)
    return faults.length?'<li>'+['Переднее левое','Переднее правое','Заднее левое','Заднее правое'][i]+' · '+faults.join(', ')+'</li>':''
  }).join('')
  const health=car.health
  const report=health?'<dl class="health-report">'+[['Двигатель',health.engine],['Радиатор',health.radiator],
    ['Амортизаторы',health.dampers],['Рулевое',health.steering],['Крепления колёс',health.wheelMounts],['Шины',health.tyres]]
    .map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+
      (Array.isArray(value)?value.map((n,i)=>'<span title="'+['Переднее левое','Переднее правое','Заднее левое','Заднее правое'][i]+'">'+Math.round(n*100)+'%</span>').join(' '):Math.round(value*100)+'%')+
      '</dd></div>').join('')+'</dl><p class="health-key">Колёса: ПЛ · ПП · ЗЛ · ЗП</p>':''
  el('inspection').innerHTML='<small>Осмотр · '+spec().name+'</small><h2>Кузов '+Math.round(100-car.damage)+'%</h2>'+report+
    (car.engine.radiatorDamage>0?'<small>Утечка из радиатора</small><p>Осталось жидкости · '+Math.round(car.engine.coolant*100)+'%</p>':'')+
    '<p>Масса '+Math.round(car.mass)+' кг · Прижим на 100 км/ч '+Math.round(car.downforce*(100/3.6)**2)+' Н</p>'+
    (losses?'<small>Сорваны</small><ul>'+losses+'</ul>':'<p>Все детали на месте</p>')+
    (alignment?'<small>Подвеска</small><ul>'+alignment+'</ul>':'')+btn('return','Продолжить · '+label('inspect'),'hot wide')
  orbit()
}
function returnToDrive(){
  hud.classList.remove('inspecting')
  screen=''
  playing=true
  last=performance.now()
  world.draw(car,0,user.view)
}
const spec=()=>cars[user.car],track=()=>tracks[user.track],levels=()=>user.levels[user.car]
const hp=()=>Math.round(spec().hp*(1+0.12*levels()[0]))
const mode=()=>MODES[user.mode]
const timed=()=>user.mode!=='drift'
const bestTime=()=>eventRecord(user.eventRecords,user.mode,user.track,car?.spec.wet??user.wet)
const carBest=(index=user.track,wet=car?.spec.wet??user.wet)=>{
  const best=personal(user,index,wet)
  return best===null?'—':timed()?formatTime(best):num(best)
}
const splitName=i=>user.mode==='race'?'Круг '+(i+1):'Сектор '+(i+1)
function paceChoices(label='Темп соперника'){
  return '<fieldset class="race-paces"><legend>'+label+'</legend><div>'+
    Object.entries(RACE_PACES).map(([id,pace])=>btn('pace-'+id,pace.name,'','','aria-pressed="'+(id===user.racePace)+'"')).join('')+
    '</div></fieldset>'
}
function notify(s){
  const msg=el('message')
  msg.innerText=s;msg.hidden=false
  clearTimeout(timer)
  timer=setTimeout(()=>msg.hidden=true,2100)
}
function renderMenu(){
  menu.innerHTML='<header><button type="button" class="pilot" data-act="profile" style="--badge:'+badges[user.badge].color+'" title="Профиль и достижения">'+icon(SteeringWheel,29)+'<span>'+badges[user.badge].name+'<small>УР. '+(1+Math.floor(user.xp/3000))+'<i><b style="width:'+user.xp%3000/30+'%"></b></i></small></span></button><div class="tools"><strong>'+money(user.credits)+'</strong>'+
    btn('sound',icon(user.sound?Volume2:VolumeX),'square',user.sound?'Выключить звук':'Включить звук')+btn('settings',icon(Settings),'square','Настройки')+'</div></header>'+
    '<div class="primary"><h1>BROWSE<span>DRIFT<i></i><i></i><i></i></span></h1><nav>'+
    btn('start',flag+'Начать заезд'+icon(ChevronsRight,29),'hot')+
    btn('mode','<span><small>Дисциплина</small>'+mode().name+'</span>'+icon(ChevronRight,18),'mode-open','Выбрать дисциплину')+
    (timed()?'':btn('tandem',icon(Users,24)+'Парный дрифт'))+
    btn('garage',icon(CarFront,24)+'Гараж')+btn('shop',icon(ShoppingBag,23)+'Магазин')+btn('help',icon(Keyboard,24)+'Управление')+'</nav></div>'+
    '<footer>'+btn('tracks',map(track())+'<span><small>'+icon(MapPin,13)+' Трасса'+(user.wet?' · Дождь':'')+'</small>'+track().name+'</span>'+icon(ChevronRight),'route','Выбрать трассу')+
    '<div class="carousel">'+btn('fleet',icon(CarFront,18)+' Автопарк　'+(user.car+1)+' / '+cars.length,'fleet-open','Выбрать автомобиль')+btn('prev',icon(ChevronLeft),'square','Предыдущая машина')+
    btn('garage','<span>'+spec().name+'</span><small>'+hp()+' Л.С. <em>/</em> '+spec().mass+' КГ <em>/</em> '+(spec().drive??'RWD')+'</small>','car-label')+
    btn('next',icon(ChevronRight),'square','Следующая машина')+'</div></footer>'
}
function home(){
  stopFreeCamera()
  tandem.leave()
  event=opponent=null
  keys.clear()
  el('message').hidden=true
  playing=false
  car=null
  hud.hidden=true
  menu.hidden=false
  menu.inert=false
  screen=''
  overlay.hidden=true
  world.angle=0.93
  world.menu(user.car,user.styles[user.car])
  world.pose(user.car,user.tunes[user.car])
  renderMenu()
}
function popup(name){
  el('message').hidden=true
  capturing=null
  if(name!=='import')pendingImport=null
  if(stopFreeCamera()&&car)world.draw(car,0,user.view)
  keys.clear()
  const t=track()
  screen=name
  let title='',content=''
  if(name==='mode'){
    title='Дисциплина'
    content=Object.entries(MODES).map(([id,m])=>btn('mode-'+id,flag+'<span><b>'+m.name+'</b><small>'+m.description+'</small></span>'+
      (id===user.mode?icon(Check):''),'row mode-choice','','aria-pressed="'+(id===user.mode)+'"')).join('')+paceChoices()
  }
  if(name==='tandem'&&!timed()){
    title='Парный дрифт'
    content=panel(btn,t,spec(),user.wet)
  }
  if(name==='fleet'){
    title='Автопарк'
    content='<div class="fleet-grid">'+cars.map((s,i)=>{
      const power=Math.round(s.hp*(1+0.12*user.levels[i][0]))
      const card='<img src="'+portraits['./catalog/'+i+'.webp']+'" alt=""><small>'+s.type+'</small>'+
        (i===user.car?icon(Check,19):'')+'<b>'+s.name+'</b><span>'+s.engine+'</span>'+
        '<div>'+power+' л.с. <em>/</em> '+s.mass+' кг <em>/</em> '+(s.drive??'RWD')+' <em>/</em> '+s.redline+' об/мин</div>'
      return btn('vehicle-'+i,card,'fleet-card','','aria-pressed="'+(i===user.car)+'"')
    }).join('')+'</div>'
  }
  if(name==='tracks'){
    title='Выбор трассы'
    content='<div class="weather-choice">Погода'+[ 'Сухо','Дождь' ].map((name,i)=>btn('weather-'+i,name,'','','aria-pressed="'+(!!i===user.wet)+'"')).join('')+'<span>'+(user.wet?'Мокрое покрытие · меньше сцепления':'Сухое покрытие')+'</span></div><div class="track-grid">'+tracks.map((tr,i)=>btn('track-'+i,
      '<span class="plan"><small>'+String(i+1).padStart(2,'0')+' / '+tr.type+'</small>'+map(tr)+
      (i===user.track?icon(Check):'')+'</span><b>'+tr.name+'</b><span>'+num(rallyStage(tr)?.finishDistance??tr.length)+' м　·　'+tr.difficulty+
      '</span><small>Рекорд　'+(timed()?formatTime(eventRecord(user.eventRecords,user.mode,i,user.wet)):num(records(user.wet)[i]))+'</small><small class="car-record">'+spec().name+'　'+carBest(i,user.wet)+'</small>','track-choice','', 'aria-pressed="'+(i===user.track)+'"')).join('')+'</div>'
  }
  if(name==='garage'){
    menu.hidden=true
    garage.open()
    return
  }
  if(name==='shop'){
    title='Магазин'
    content='<div class="summary">'+spec().name+'<small class="free">Все уровни открыты</small></div>'+
    upgrades.map((u,i)=>{
      const level=levels()[i]
      return '<div class="row upgrade">'+icon([Gauge,Disc3,Cog][i],28)+'<span><b>'+u.name+'</b><small>'+u.effect+' за уровень</small></span><b>'+[hp()+' л.с.',(100+level*5)+'%',205-level*40+' мс'][i]+'</b>'+
        '<div>'+['Завод','I','II','III'].map((name,k)=>btn('level-'+i+'-'+k,name,'',u.name+' · '+name,'aria-pressed="'+(k===level)+'"')).join('')+'</div></div>'
    }).join('')+'<p>Выбери уровень для каждой детали. Изменения бесплатны и сохраняются отдельно для каждой машины.</p>'+btn('profile','Оформление профиля <b>'+money(user.credits)+'</b>','row')
  }
  if(name==='help'){
    title='Управление'
    content=helpPanel(user.controls,btn)+
      (timed()?'<p>'+mode().description+' Жёлтая метка на мини-карте показывает следующий створ. При пропуске створа нажми '+label('reset')+' для возврата.</p>':
      '<p>Разгонитесь до 45–55 км/ч, включите вторую. Коротко поверните и дёрните ручник, затем ловите занос встречным рулём и импульсами газа. Помощи в рулении нет.</p><p>Удерживайте угол от 10° на скорости выше 22 км/ч. Выпрямитесь на 1,35 с, чтобы сохранить серию. Сильный удар её обнулит.</p>')
  }
  if(name==='profile'){
    title='Профиль'
    content='<div class="summary">Уровень '+(1+Math.floor(user.xp/3000))+'<strong>'+money(user.credits)+'</strong></div>'+
      '<small>Звания и достижения</small><p>Зарабатывай CR за дрифт. Выбранное звание и цвет появятся в главном меню.</p>'+
      badges.map((badge,i)=>{
        const owned=unlocked(user,i)
        const state=user.badge===i?'Выбрано':owned?'Выбрать':badge.goal??money(badge.cost)
        return btn('badge-'+i,'<span style="color:'+badge.color+'">'+badge.name+'</span><b>'+state+'</b>','row title-option','',
          'aria-pressed="'+(user.badge===i)+'"'+(!owned&&(badge.goal||badge.cost>user.credits)?' disabled':''))
      }).join('')+
      '<div class="quality files">'+btn('export','Скачать JSON')+btn('loadfile','Загрузить JSON')+'</div>'+
      '<input type="file" id="profileFile" accept=".json,application/json" hidden>'
  }
  if(name==='import'){
    title='Заменить профиль?'
    content='<p>Текущие настройки, конфигурации и рекорды будут заменены данными из файла. Перед заменой можно скачать копию.</p>'+
      '<div class="summary">'+cars[pendingImport.car].name+'<strong>'+money(pendingImport.credits)+'</strong></div>'+
      btn('export','Скачать текущий профиль','row')+btn('confirmimport','Заменить профиль','wide hot')+btn('profile','Отмена','row')
  }
  if(name==='settings'){
    title='Настройки'
    content='<small>Качество графики</small><div class="quality">'+Object.entries(presets).map(([key,q])=>
      btn('quality-'+key,q.name,'','', 'aria-pressed="'+(key===user.quality)+'"')).join('')+'</div>'+
      '<p class="quality-summary">'+{low:'Облегчённый рендеринг · Контактные тени · Меньше дыма',standard:'Динамические тени 1024 × 1024 · Обычная плотность дыма',high:'Динамические тени 2048 × 2048 · Плотный дым'}[user.quality]+'</p>'+
      btn('daycycle',icon(CarFront)+'Смена времени суток <b>'+(user.dayCycle?'Вкл':'Выкл')+'</b>','row','','aria-pressed="'+user.dayCycle+'"')+
      '<p class="quality-summary">День, сумерки и ночь за 3 минуты. Со следующего одиночного заезда на всех трассах, кроме Неон Сити.</p>'+
      btn('sound',icon(user.sound?Volume2:VolumeX)+'Звук <b>'+(user.sound?'Вкл':'Выкл')+'</b>','row')+
    '<div class="mixer">'+Object.entries({engine:'Двигатель',road:'Шины и дорога',effects:'Механика и удары',ui:'Меню'}).map(([k,label])=>'<label>'+label+'<output>'+user.mix[k]+'%</output><input type="range" min="0" max="100" step="1" value="'+user.mix[k]+'" data-bus="'+k+'"></label>').join('')+'</div>'+
    btn('camera',icon(CarFront)+'Камера <b>'+['Ближняя','Дальняя','Капот','Из салона'][user.view]+'</b>','row')+
    btn('fullscreen',icon(document.fullscreenElement?Shrink:Expand)+(document.fullscreenElement?'Выйти из полного экрана':'На весь экран'),'row')+
    '<p>Секвентальная КПП · Ручное переключение · Без коррекции руля и траектории</p>'+btn('credits','Авторы звуков','row')+(!car?btn('profile','Профиль и сохранения','row'):'')
  }
  if(name==='credits'){
    title='Авторы звуков'
    content='<div class="credits">'+sound.credits+'</div>'
  }
  if(name==='pause'){
    title='Пауза'
    content='<div class="summary">'+t.name+'<strong>'+(event?formatTime(event.total):num(car.score)+' ОЧК.')+'</strong></div>'+
    btn('resume',icon(Play)+'Продолжить','hot wide')+btn('inspect',icon(CarFront)+'Осмотреть машину · '+label('inspect')+'','row')+btn('help',icon(Keyboard)+'Управление','row')+
    btn('settings',icon(Settings)+'Настройки','row')+(opponent?paceChoices('Темп на новый заезд'):'')+btn('restart',icon(RotateCcw)+'Новый заезд','row')+btn('exit',icon(ArrowLeft)+'В главное меню','row')+
    (event?'':'<p>Заработано '+paid+' CR. Незавершённая серия при выходе или перезапуске сгорает.</p>')
  }
  if(name==='result'){
    title='Финиш'
    const {result}=event
    content='<div class="summary">'+mode().name+'<small>'+t.name+'</small></div>'+
      '<div class="event-result"><strong>'+formatTime(result.total)+'</strong><span>'+
      (opponent?(result.time<=opponent.finish?'1-е место':'2-е место'):newRecord?'Новый рекорд':'Время спецучастка')+'</span></div>'+
      '<dl class="event-splits">'+result.splits.map((split,i)=>'<div><dt>'+splitName(i)+'</dt><dd>'+formatTime(split)+'</dd></div>').join('')+
      (opponent?'<div><dt>Соперник</dt><dd>'+formatTime(opponent.finish)+'</dd></div>':'<div><dt>Штраф за возврат</dt><dd>+'+result.penalty+' с</dd></div>')+
      '<div><dt>'+(newRecord?'Новый рекорд':'Рекорд трассы')+'</dt><dd>'+formatTime(bestTime())+'</dd></div></dl>'+
      '<div class="summary vehicle-result">'+spec().name+' · лучший результат <b>'+carBest()+'</b></div>'+
      (opponent?paceChoices('Темп на повторный заезд'):'')+
      btn('restart',icon(RotateCcw)+'Повторить заезд','hot wide')+btn('exit',icon(ArrowLeft)+'В главное меню','row')
  }
  overlay.innerHTML='<section role="dialog" aria-modal="true" aria-label="'+title+'"><div class="heading"><h2>'+title+'</h2>'+btn('close',icon(X),'square','Закрыть')+'</div>'+content+'</section>'
  overlay.hidden=false
  menu.inert=true
  overlay.querySelector('button').focus({preventScroll:true})
}
function close(){
  capturing=null
  if(screen==='import'){popup('profile');return}
  if(screen==='result'){home();return}
  if(screen==='tandem')tandem.leave()
  if(screen==='garage'){action('cancel');return}
  if(screen==='credits'){popup('settings');return}
  if(car){
    if(screen!=='pause'){popup('pause');return}
    playing=true
    updateTips()
    last=performance.now()
  }
  screen=''
  overlay.hidden=true
  menu.inert=false
}
function switchCar(i){
  user.car=(i+cars.length)%cars.length
  world.select(user.car,user.styles[user.car])
  world.angle=0.93
  world.pose(user.car,user.tunes[user.car])
  save();renderMenu()
}
function createCar(index=0){
  const raceSpec={...spec(),manualStall:manualMode,style:user.styles[user.car],wet:tandem.room?.wet??user.wet}
  return new Car(raceSpec,track(),levels(),index,user.tunes[user.car])
}
const rivalStyle={paint:'#2478e0',accent:'#fff7db',number:'27',vinyl:3}
function pin(id,x,z){
  const marker=el(id)
  marker.setAttribute('visibility','visible')
  marker.setAttribute('cx',x)
  marker.setAttribute('cy',z)
}
function drawOpponent(){
  const pose=opponent.pose
  world.showPeer(MODES.race.car,pose,rivalStyle,true)
  pin('peerPin',pose[0],pose[1])
}
function updateTips(){
  el('tips').textContent=(manualMode?'N · Сцепление + передача вверх + газ　':'')+
    ['gas','brake','left','right','hand','down','up','clutch','camera','reset','loads','inspect'].map(id=>label(id)+' '+commands[id][0]).join('　')+'　Esc Пауза'
  el('loads').querySelector('small').textContent='Телеметрия · '+label('loads')
  el('cameraHints').textContent='· '+label('follow')+' Переключить · '+label('free')+' / '+label('camera')+' Выход'
}
function start(){
  stopFreeCamera()
  if(user.sound)sound.start()
  if(timed())tandem.leave()
  menu.hidden=true;overlay.hidden=true;hud.hidden=false
  hud.classList.remove('inspecting')
  screen=''
  keys.clear()
  manualMode=user.controls.manualStall
  handActive=false
  car=createCar()
  tandem.spawn(car)
  if(user.mode==='race'){
    const p=track().samples[0],lane=-track().width*.21
    car.x+=p.rx*lane
    car.z+=p.rz*lane
  }
  event=timed()?new TimedEvent(user.mode,track(),car):null
  opponent=user.mode==='race'?new CircuitOpponent(track(),car.spec.wet,DT,user.racePace):null
  newRecord=false
  paid=runScore=elapsed=acc=reported=0
  world.race(car,user.dayCycle&&!tandem.room&&car.track.id!==4)
  hud.innerHTML=tandem.markup()+'<div class="total'+(event?' timed-total':'')+'"><small>'+track().name+'</small><b id="score"></b><small id="best"></small>'+
    (event?'<small id="eventStatus"></small><small id="eventSplit"></small>':'')+'</div>'+
    '<div class="chain" id="chain"></div>'+btn('pause',icon(Pause),'square','Пауза')+
    '<div class="minimap">'+map(track(),true)+'</div><div class="instruments"><div class="dial"><i id="gear"></i><b id="speed"></b><small>КМ/Ч</small></div><div class="rpm"><i id="rev"></i></div><div id="telemetry"></div><div id="damage"></div></div>'+
    '<div class="steering"><i id="steer"></i><b id="wheel">'+icon(SteeringWheel,24)+'</b></div>'+
    '<aside id="loads" hidden><small>Телеметрия · '+label('loads')+'</small><div class="corners">'+['ПЛ','ПП','ЗЛ','ЗП'].map((name,i)=>'<div><label>'+name+'</label><b id="load'+i+'"></b><i><em id="bar'+i+'"></em></i><span id="travel'+i+'"></span><span id="heat'+i+'"></span><span id="wear'+i+'"></span></div>').join('')+'</div><div id="attitude"></div><div id="differential"></div><div id="engineState"></div></aside>'+
    '<div id="inspection"></div><div id="orbit-tip">ЛКМ · Вращение　　 Колесо · Масштаб</div>'+
    '<div class="tips" id="tips"></div>'+
    '<div id="freecam-tip"><div><b id="freecam-mode"></b> <span id="cameraHints"></span></div><div>I J K L Полёт · U / O Вверх / вниз</div><div>ЛКМ Обзор · Колесо <span id="freecam-speed"></span></div></div>'
  updateTips()
  if(opponent)drawOpponent()
  world.draw(car,0,user.view)
  update()
  last=performance.now()
  playing=true
}
function pause(){
  playing=false
  sound.play(car,false)
  popup('pause')
}
function action(a){
  const [cmd,n]=a.split('-')
  if(screen==='garage'&&['studio','studioTab','axleView','lookView','look','factoryLook','theme'].includes(cmd)){
    keys.clear()
    garage.handleStudio(cmd,n,a.split('-')[2])
    return
  }
  if(cmd.startsWith('cfg')&&screen==='garage'){
    keys.clear()
    garage.handle(cmd,n)
    return
  }
  if(cmd==='detail'&&screen==='garage'){
    keys.clear()
    garage.setDetail(+n)
    return
  }
  switch(cmd){
    case 'rematch':tandem.rematch();break
    case 'bind':
      if(screen!=='help')return
      capturing=n
      overlay.querySelectorAll('.key-grid button').forEach(b=>b.classList.toggle('capture',b.dataset.act===a))
      el('keyGuide').textContent=commands[n][0]+' · нажми клавишу или Esc для отмены'
      break
    case 'bindings':user.controls.bindings=controls().bindings;save();popup('help');break
    case 'pad':case 'stall':{
      const k=cmd==='pad'?'gamepad':'manualStall'
      user.controls[k]=!user.controls[k]
      save();popup('help');break
    }
    case 'badge':{
      const next={...user,owned:[...user.owned]}
      if(equip(next,+n)&&save(next)){
        Object.assign(user,next)
        renderMenu();popup('profile')
      }
      break
    }
    case 'export':{
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([backup(user)],{type:'application/json'}))
      link.download='Browse-Drift-'+new Date().toISOString().slice(0,10)+'.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
      break
    }
    case 'loadfile':el('profileFile').click();break
    case 'confirmimport':
      if(screen==='import'&&pendingImport&&save(pendingImport))location.reload()
      break
    case 'pace':
      if(!['mode','pause','result'].includes(screen)||!Object.hasOwn(RACE_PACES,n))return
      user.racePace=n
      save()
      overlay.querySelectorAll('.race-paces button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.act===a)))
      break
    case 'mode':{
      if(car)return
      if(!n){popup('mode');break}
      if(!Object.hasOwn(MODES,n))return
      if(user.mode!==n){
        tandem.leave()
        rememberMode(user,n)
        switchCar(user.car)
      }
      close()
      break
    }
    case 'quality':
      user.quality=qualityName(n)
      world.quality(user.quality)
      if(car)world.draw(car,0,user.view)
      else world.preview()
      save()
      popup('settings')
      break
    case 'daycycle':
      user.dayCycle=!user.dayCycle
      save()
      popup('settings')
      overlay.querySelector('[data-act="daycycle"]').focus({preventScroll:true})
      break
    case 'host':case 'join':
      if(timed())return
      if(user.sound)sound.start()
      tandem.open(cmd==='host',user.car,user.track,user.styles[user.car],user.wet)
      break
    case 'preset':case 'tab':case 'gprev':case 'gnext':garage.handle(cmd,n);break
    case 'cancel':case 'apply':case 'testdrive':case 'parts':{
      keys.clear()
      sound.silence()
      garage.finish(cmd!=='cancel')
      screen=''
      menu.hidden=false
      if(cmd!=='cancel'){
        const saved=save()
        renderMenu()
        if(saved&&cmd==='apply')notify('Настройки сохранены')
      }
      if(cmd==='testdrive')start()
      if(cmd==='parts')popup('shop')
      break
    }
    case 'inspect':inspectCar();break
    case 'return':returnToDrive();break
    case 'start':case 'restart':start();break
    case 'pause':pause();break
    case 'exit':home();menu.inert=false;break
    case 'resume':case 'close':close();break
    case 'next':switchCar(user.car+1);break
    case 'prev':switchCar(user.car-1);break
    case 'vehicle':switchCar(+n);close();break
    case 'weather':user.wet=n==='1';save();renderMenu();popup('tracks');break
    case 'track':if(tracks[n]){user.track=+n;save();renderMenu();close()}break
    case 'level':{
      levels()[+n]=Number(a.split('-')[2])
      save();renderMenu();popup('shop')
      overlay.querySelector('[data-act="'+a+'"]').focus({preventScroll:true})
      break
    }
    case 'sound':
      user.sound=!user.sound
      if(user.sound)sound.start()
      else sound.silence()
      save();renderMenu()
      if(screen==='settings')popup(screen)
      if(car)notify(user.sound?'Звук включён':'Звук выключен')
      break
    case 'camera':
      if(stopFreeCamera())break
      user.view=(user.view+1)%4;save();if(screen==='settings')popup(screen);break
    case 'fullscreen':
      (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>notify('Полный экран недоступен'))
      break
    default:popup(cmd)
  }
}
function update(){
  const {rpm,gear,angle,speed,score,chain,combo,damage,index}=car
  if(!event&&score!==runScore){
    user.credits+=Math.floor(score/2)-paid
    paid=Math.floor(score/2)
    user.xp+=score-runScore
    const scores=records(car.spec.wet)
    scores[user.track]=Math.max(score,scores[user.track])
    savePersonal(user,score,car.spec.wet)
    runScore=score;save()
  }
  if(event){
    const {countdown,time,total,missed,wrong,splits,penalty,target}=event
    const step=Math.min(splits.length+1,opponent?2:3)
    const position=opponent?(opponent.distance<=event.progress?'1 / 2':'2 / 2'):''
    const progress=opponent?'Круг '+step+' / 2　·　Позиция '+position:'Сектор '+step+' / 3'
    el('score').textContent=formatTime(total)
    el('best').textContent='РЕКОРД  '+formatTime(bestTime())+(car.spec.wet?' · ДОЖДЬ':'')
    el('eventStatus').textContent=progress+(penalty?'　·　+'+penalty+' с':'')
    el('eventSplit').textContent=splits.length?splitName(splits.length-1)+'　'+formatTime(splits.at(-1)):''
    const status=countdown?'Старт через '+countdown:missed?'Пропущен створ · '+label('reset'):wrong>.55?'Неверное направление':time<1.1?'СТАРТ':''
    el('chain').className='chain event-chain'+(missed||wrong>.55?' warning':'')
    el('chain').textContent=status
    if(target)pin('gatePin',target.x,target.z)
  }else{
    el('score').textContent=num(score)
    el('best').textContent='РЕКОРД  '+num(records(car.spec.wet)[user.track])+(car.spec.wet?' · ДОЖДЬ':'')
    el('chain').textContent=chain?'+'+num(chain)+'   ×'+combo.toFixed(1):''
  }
  el('speed').textContent=Math.round(speed*3.6)
  el('gear').textContent=car.shiftTime?'·':gear===-1?'R':gear||'N'
  el('rev').style.width=Math.min(100,rpm/spec().redline*100)+'%'
  el('rev').style.background=rpm>spec().redline*0.9?'#ff3e1a':'#fafafa'
  el('telemetry').textContent=num(rpm)+' ОБ/МИН　 '+Math.round(Math.abs(angle))+'°'
  el('damage').textContent=(handActive?'РУЧНИК　':'')+(car.clutch<0.7?'СЦЕПЛ.　':'')+'КУЗОВ '+Math.round(100-damage)+'%'
  if(car.tumble)el('damage').textContent+=' · ПЕРЕВОРОТ · '+label('reset')+' ВОЗВРАТ'
  else if(car.engine.stalled)el('damage').textContent+=' · ЗАГЛОХ · '+label('ignition')+' СТАРТЕР'
  if(car.engine.overrev>0)el('damage').textContent+=' · ПЕРЕКРУТ'
  if(car.engine.temp>112)el('damage').textContent+=' · ПЕРЕГРЕВ'
  else if(car.engine.radiatorDamage>0.02)el('damage').textContent+=' · УТЕЧКА'
  if(car.engine.mechanicalDamage>.07)el('damage').textContent+=' · МОТОР'
  if(car.wheels.some(w=>w.damperDamage>.15||w.steeringDamage>.15))el('damage').textContent+=' · ПОДВЕСКА'
  if(car.wheels.some(w=>w.detached))el('damage').textContent+=' · ОТРЫВ КОЛЕСА'
  else if(car.wheels.some(w=>w.punctured))el('damage').textContent+=' · ПРОКОЛ'
  if(car.brakes.fade.some(f=>f<0.92))el('damage').textContent+=' · ПЕРЕГРЕВ ТОРМОЗОВ'
  if(car.debris.length>reported){
    reported=car.debris.length
    notify('Оторвано деталей · '+reported+'　 '+label('inspect')+' Осмотр')
  }
  if(!el('loads').hidden){
    car.wheels.forEach((w,i)=>{
      if(w.detached){
        el('load'+i).textContent='Срыв'
        el('bar'+i).style.width='0%'
        el('travel'+i).textContent='Нет колеса'
        el('heat'+i).textContent=''
        el('wear'+i).textContent=''
        return
      }
      el('load'+i).textContent=w.load>0?(w.load/1000).toFixed(2)+' кН':'Отрыв'
      el('bar'+i).style.width=Math.min(100,50*w.load/w.staticLoad)+'%'
      el('travel'+i).textContent=Math.round(w.travel*1000)+' мм'
      const heat=el('heat'+i)
      heat.textContent=Math.round(w.temp)+'° · '+w.pressure.toFixed(2)+' бар'
      heat.style.color=w.punctured||w.temp>110?'#ff8b67':w.temp>=68?'#99ecaf':'#aedef8'
      el('wear'+i).textContent=(w.punctured?'Прокол':'Износ '+(100*w.wear).toFixed(1)+'%')+'\nДиск '+Math.round(car.brakes.temp[i])+' °C'
      el('wear'+i).style.color=car.brakes.fade[i]<0.99?'#ff8b67':''
    })
    el('attitude').textContent='Крен '+(car.roll*57.296).toFixed(1)+'° · Тангаж '+((car.pitch+car.gradePitch)*57.296).toFixed(1)+'°'+
      (car.hasTerrain?'\nВысота '+(car.elevation+car.heave).toFixed(1)+' м'+(car.airborne?' · Отрыв':''):'')
    const slip=i=>Math.round(Math.abs(car.wheels[i].omega-car.wheels[i+1].omega)*30/Math.PI)+' об/мин'
    const drive=spec().drive??'RWD'
    const split=drive==='AWD'?'П '+slip(0)+' · З '+slip(2):slip(drive==='FWD'?0:2)
    el('differential').textContent=drive+' · Блок. '+Math.round(car.activeLock*100)+'%\nΔ '+split
    const e=car.engine
    el('engineState').textContent='Мотор '+Math.round(e.temp)+' °C'+(e.curve.turbo?'  ·  '+e.boost.toFixed(2)+' бар':'')+'\nОхлаждающая жидкость '+Math.round(e.coolant*100)+'%\nИзнос сцепления '+(e.wear*100).toFixed(1)+'%'
  }
  el('steer').style.transform='scaleX('+car.steer/car.spec.setup.steerLimit+')'
  el('wheel').style.transform='rotate('+car.steer*2.7+'rad)'
  el('tips').hidden=elapsed>12
  pin('pin',car.x,car.z)
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(button){
    const cmd=button.dataset.act
    button.blur()
    if(user.sound&&cmd!=='sound')sound.ui(cmd)
    action(cmd)
  }
  else if(e.target===overlay)close()
})
overlay.addEventListener('input',e=>{
  const control=e.target.dataset.control
  if(control){
    user.controls[control]=+e.target.value
    e.target.parentNode.querySelector('output').textContent=e.target.value+'%'
    save()
    return
  }
  const bus=e.target.dataset.bus
  if(!bus)return
  user.mix[bus]=+e.target.value
  e.target.parentNode.querySelector('output').textContent=user.mix[bus]+'%'
  sound.volume()
  save()
})
overlay.addEventListener('change',async e=>{
  if(e.target.id!=='profileFile')return
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  try{
    if(file.size>2*1024*1024)throw Error()
    const next=restore(await file.text())
    if(!e.target.isConnected)return
    pendingImport=next
    popup('import')
  }catch{notify('Не удалось прочитать профиль Browse Drift · нужен JSON до 2 МБ')}
})
document.addEventListener('fullscreenchange',()=>{if(screen==='settings')popup(screen)})
document.addEventListener('keydown',e=>{
  const k=e.code
  if(e.ctrlKey||e.metaKey||e.altKey)return
  if(capturing){
    e.preventDefault()
    if(e.repeat)return
    if(k!=='Escape'){
      if(!rebind(user.controls.bindings,capturing,k)){
        el('keyGuide').textContent='Клавиша зарезервирована. Выбери другую или нажми Esc.'
        return
      }
      save()
    }
    popup('help')
    return
  }
  if(screen==='garage'){
    if(k==='Escape'&&!e.repeat&&garage.dismissConfigs())return
    if(e.target.id==='raceNumber'||e.target.type==='color')return
    if(e.target.id==='configName'){
      if(k==='Enter'&&!e.repeat&&!e.isComposing)el('garage').querySelector('[data-act="cfgnew"]').click()
      return
    }
  }
  if(k==='Enter'&&e.target.id==='roomInput'&&!e.repeat){action('join');return}
  if(screen==='inspect'){
    if(!e.repeat&&(k===user.controls.bindings.inspect||k==='Escape'))returnToDrive()
    return
  }
  if(k==='Escape'&&!e.repeat){
    if(screen)close()
    else if(playing)pause()
    return
  }
  if(screen==='garage'&&k==='KeyW'){
    if(!e.repeat&&user.sound){sound.start();keys.add(k)}
    if(!user.sound&&!e.repeat)notify('Звук выключен в настройках')
    return
  }
  if(screen)return
  if(!car){
    if(k==='ArrowLeft'||k==='ArrowRight')action(k==='ArrowLeft'?'prev':'next')
    if(k==='Enter'&&e.target===document.body&&!e.repeat)start()
    return
  }
  e.preventDefault()
  if(e.repeat)return
  keys.add(k)
  driveCommand(commandFor(user.controls.bindings,k))
})
function driveCommand(command){
  if(command==='pause'&&screen==='pause'){close();return}
  if(!playing)return
  if(command==='pause'||command==='lost'){
    pause()
    if(command==='lost')notify('Геймпад отключён')
    return
  }
  if(command==='ignition'&&car.engine.stalled){
    notify(car.restartEngine()?'Двигатель запущен':'Выжми сцепление или включи нейтраль')
  }
  if(command==='up'||command==='down')car.shift(command==='up'?1:-1)
  if(command==='camera')action('camera')
  if(command==='free'&&!stopFreeCamera()){
    freeCamera.start()
    hud.classList.add('free-camera-active')
    updateCameraTip()
  }
  if(command==='follow'&&freeCamera.active){
    freeCamera.toggleFollow()
    updateCameraTip()
  }
  if(command==='inspect')inspectCar()
  if(command==='loads')el('loads').hidden=!el('loads').hidden
  if(command==='mute')action('sound')
  if(command==='reset'){
    stopFreeCamera()
    const score=car.score
    const penalty=event?.penalty
    car=createCar(event?event.recover():car.index)
    tandem.spawn(car)
    car.score=score
    reported=0
    event?.setPosition(car)
    world.race(car)
    notify(event?(event.penalty>penalty?'Возврат к створу · +5 секунд':'Возврат к створу'):'Машина восстановлена')
  }
}
document.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>{keys.clear();if(playing)pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()})
window.addEventListener('resize',()=>{
  world.resize()
  if(screen==='inspect')orbit()
  else if(car)world.draw(car,0,driveView())
  else world.preview()
})
let drag=null
hud.addEventListener('pointerdown',e=>{
  if(screen==='inspect'&&!e.target.closest('#inspection'))hud.setPointerCapture(e.pointerId)
  if(freeCamera.active&&e.button===0&&e.target===hud&&cameraPointer===null){
    cameraPointer=e.pointerId
    hud.setPointerCapture(cameraPointer)
    hud.classList.add('camera-dragging')
  }
})
hud.addEventListener('pointermove',e=>{
  if(screen==='inspect'&&hud.hasPointerCapture(e.pointerId)){
    inspectAngle-=e.movementX*0.008
    inspectElevation=Math.min(1.48,Math.max(-0.04,inspectElevation+e.movementY*0.006))
    orbit()
  }
  if(freeCamera.active&&cameraPointer===e.pointerId)freeCamera.turn(e.movementX,e.movementY)
})
hud.addEventListener('lostpointercapture',e=>{
  if(cameraPointer!==e.pointerId)return
  cameraPointer=null
  hud.classList.remove('camera-dragging')
})
hud.addEventListener('wheel',e=>{
  if(screen==='inspect'){
    inspectDistance=Math.max(2.6,Math.min(14,inspectDistance+e.deltaY*0.004))
    orbit()
  }else if(freeCamera.active&&e.target===hud){
    e.preventDefault()
    const mode=e.deltaMode
    freeCamera.scroll(e.deltaY,mode)
    updateCameraTip()
  }
},{passive:false})
menu.addEventListener('pointerdown',e=>{
  if(e.target===menu&&e.clientX>innerWidth*0.32){
    drag=e.clientX
    menu.setPointerCapture(e.pointerId)
  }
})
menu.addEventListener('pointermove',e=>{
  if(drag!==null){
    world.angle-=(e.clientX-drag)*0.008
    drag=e.clientX
    world.preview()
  }
})
menu.addEventListener('lostpointercapture',()=>drag=null)
function loop(time){
  requestAnimationFrame(loop)
  const pad=controller.poll(user.controls.gamepad,driveCommand)
  if(screen==='help'){
    const status=!user.controls.gamepad?'Выкл':pad?'Подключён':'Нажми кнопку'
    if(el('padState').textContent!==status)el('padState').textContent=status
  }
  if(screen==='garage'&&user.sound)sound.rev(garage.index,keys.has('KeyW'),time)
  if(car&&!playing)tandem.tick(car,true,time)
  if(!playing)return
  const dt=Math.max(0,Math.min((time-last)/1000,0.12))
  elapsed+=dt;last=time;acc+=dt
  const input=driveInput(keys,user.controls,pad)
  handActive=!!input.hand
  let impact=0
  while(acc>=DT){
    if(!event||event.clock>=0){
      car.step(input)
      opponent?.step(DT)
    }
    event?.step(DT,car)
    impact=Math.max(impact,car.impact)
    acc-=DT
    if(event?.result)break
  }
  const view=driveView()
  sound.play(car,user.sound,user.car,impact,input.hand,view)
  tandem.tick(car,false,time)
  if(opponent)drawOpponent()
  world.draw(car,dt,view)
  update()
  if(event?.result){
    playing=false
    acc=0
    sound.play(car,false)
    newRecord=saveEventRecord(user.eventRecords,user.mode,user.track,car.spec.wet,event.total)
    const vehicleRecord=savePersonal(user,event.total,car.spec.wet)
    if(vehicleRecord||newRecord)save()
    popup('result')
  }
}
home()
requestAnimationFrame(loop)
