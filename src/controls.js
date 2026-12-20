export const commands={
  gas:['Газ','KeyW'],brake:['Тормоз','KeyS'],left:['Руль влево','KeyA'],right:['Руль вправо','KeyD'],
  hand:['Ручник','Space'],clutch:['Сцепление','ShiftLeft'],down:['Передача −','KeyQ'],up:['Передача +','KeyE'],
  ignition:['Запуск мотора','KeyB'],reset:['Вернуть машину','KeyR'],camera:['Камера','KeyC'],free:['Свободная камера','KeyF'],
  follow:['Следование','KeyG'],loads:['Телеметрия','KeyT'],inspect:['Осмотр','KeyV'],mute:['Звук','KeyM']
}
const defaults=Object.fromEntries(Object.entries(commands).map(([name,[,key]])=>[name,key]))
const aliases={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'gas',ArrowDown:'brake'}
const cameraKeys=['KeyI','KeyJ','KeyK','KeyL','KeyU','KeyO']
const allowed=key=>typeof key==='string'&&/^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft|ShiftRight|Comma|Period|Slash|Minus|Equal|BracketLeft|BracketRight|Numpad[0-9])$/.test(key)&&!cameraKeys.includes(key)
export function keyLabel(key){
  return ({Space:'Пробел',ShiftLeft:'Л. Shift',ShiftRight:'Пр. Shift',Comma:',',Period:'.',Slash:'/',Minus:'−',Equal:'=',BracketLeft:'[',BracketRight:']'})[key]??key.replace(/^(Key|Digit)/,'')
}
export function controls(raw){
  const bindings=Object.fromEntries(Object.keys(commands).map(name=>[name,raw?.bindings?.[name]]))
  const codes=Object.values(bindings)
  const valid=codes.every(allowed)&&new Set(codes).size===codes.length
  const setting=(key,min,max,value)=>Number.isInteger(raw?.[key])?Math.max(min,Math.min(max,raw[key])):value
  return {bindings:valid?bindings:{...defaults},speed:setting('speed',50,150,100),deadzone:setting('deadzone',0,35,10),
    curve:setting('curve',100,250,150),gamepad:raw?.gamepad!==false,manualStall:raw?.manualStall===true}
}
export function rebind(bindings,name,code){
  if(!Object.hasOwn(commands,name)||!allowed(code))return false
  const conflict=Object.keys(bindings).find(id=>bindings[id]===code)
  if(conflict)bindings[conflict]=bindings[name]
  bindings[name]=code
  return true
}
export function commandFor(bindings,code){
  return aliases[code]??Object.keys(bindings).find(id=>bindings[id]===code)??
    (code==='ShiftRight'&&bindings.clutch==='ShiftLeft'?'clutch':null)
}
const padActions={1:'reset',2:'camera',4:'down',5:'up',8:'loads',9:'pause',12:'ignition'}
const value=(pad,i)=>Math.min(1,Math.max(0,pad?.buttons[i]?.value||0))
export function padSteer(axis,{deadzone,curve}){
  const dz=deadzone/100
  return Math.sign(axis)*Math.pow(Math.max(0,Math.min(1,(Math.abs(axis)-dz)/(1-dz))),curve/100)
}
export function driveInput(keys,config,pad){
  const held=name=>keys.has(config.bindings[name])
  const left=held('left')||keys.has('ArrowLeft'),right=held('right')||keys.has('ArrowRight')
  return {
    steer:left||right?Number(right)-Number(left):padSteer(pad?.axes[0]||0,config),
    steerSpeed:config.speed/100,
    gas:held('gas')||keys.has('ArrowUp')?1:value(pad,7),
    brake:held('brake')||keys.has('ArrowDown')?1:value(pad,6),
    hand:held('hand')?1:value(pad,0),
    clutch:held('clutch')||(config.bindings.clutch==='ShiftLeft'&&!Object.values(config.bindings).includes('ShiftRight')&&keys.has('ShiftRight'))?1:value(pad,3)
  }
}
export class Controller{
  previous=new Set()
  poll(enabled,onPress){
    let pad
    if(enabled){
      try{pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected&&p.mapping==='standard')}catch{}
    }
    const next=new Set()
    if(pad)for(const [i,name] of Object.entries(padActions)){
      if(value(pad,i)<.5)continue
      next.add(name)
      if(!this.previous.has(name))onPress(name)
    }
    this.previous=next
    const lost=this.connected&&!pad&&enabled
    this.connected=!!pad
    if(lost)onPress('lost')
    return pad
  }
}
export function helpPanel(c,btn){
  const slider=(key,label,min,max)=>'<label>'+label+'<output>'+c[key]+'%</output><input type="range" min="'+min+'" max="'+max+'" value="'+c[key]+'" data-control="'+key+'"></label>'
  return '<div class="driver">'+
    '<div><small>Клавиатура</small><p id="keyGuide" role="status">Нажми на действие, затем на клавишу. Занятые клавиши поменяются местами.</p>'+
    '<div class="key-grid">'+Object.entries(commands).map(([id,[label]])=>btn('bind-'+id,label+'<kbd>'+keyLabel(c.bindings[id])+'</kbd>')).join('')+'</div>'+
    btn('bindings','Вернуть стандартные клавиши','row')+
    '<p>Esc — пауза. Стрелки дублируют руль и педали. Свободная камера использует I J K L для полёта, U и O для высоты, мышь для обзора и колесо для скорости.</p></div>'+
    '<div><small>Чувствительность</small><div class="mixer">'+slider('speed','Скорость руля',50,150)+
    slider('deadzone','Мёртвая зона стика',0,35)+slider('curve','Плавность у центра',100,250)+'</div>'+
    btn('pad','Геймпад <b id="padState"></b>','row','','aria-pressed="'+c.gamepad+'"')+
    '<p>Левый стик — руль. RT / LT — газ и тормоз. A — ручник, Y — сцепление, LB / RB — передачи, X — камера, B — возврат. ↑ на крестовине — стартер, View — телеметрия, Start — пауза.</p>'+
    '<small>Двигатель · со следующего заезда</small>'+
    btn('stall','Мотор может заглохнуть <b>'+(c.manualStall?'Вкл':'Выкл')+'</b>','row','','aria-pressed="'+c.manualStall+'"')+
    '<p>'+(c.manualStall?'Старт в нейтрали. Выжми сцепление, включи первую и отпусти сцепление с газом. Если заглох, выжми сцепление или включи нейтраль и нажми '+keyLabel(c.bindings.ignition)+'.':'Старт на первой. Для заднего хода остановись и дважды понизь передачу через нейтраль.')+'</p></div></div>'
}
