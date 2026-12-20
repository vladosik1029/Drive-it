import {pose,validPose,Samples} from './frames.js'
import {cars} from './data.js'
import './tandem.css'

const get=id=>document.getElementById(id)
const errors={
  missing:'Комната не найдена. Проверь код и адрес сервера.',
  expired:'Время на переподключение истекло.',
  full:'В этой комнате уже два пилота.',
  unavailable:'Нет свободных комнат.',
  invalid:'Сервер отклонил данные. Обнови страницу.'
}
const offline=location.protocol==='file:'
export function panel(btn,track,model,wet){
  if(offline)return '<p>Для игры вдвоём один из вас запускает сервер в папке проекта.</p>'+
    '<pre>npm run tandem:lan</pre><p>Открой игру по адресу из окна сервера. Друг в той же сети открывает указанный там сетевой адрес и вводит код твоей комнаты.</p>'+
    '<a class="hot wide" href="http://127.0.0.1:8787/">Открыть на этом ПК</a>'
  return '<div class="summary">'+model.name+'<small>2 пилота</small></div>'+
    '<label class="duel-choice"><input type="checkbox" id="duelChoice"><span>Дуэль · 2 × 45 с<small>Веди в заносе. В погоне повторяй угол в 4–6 м позади. Во втором заезде роли меняются.</small></span></label>'+
    btn('host','Создать комнату','hot wide')+'<p class="roomHelp">Трасса · '+track.name+(wet?' · дождь':' · сухо')+'<br>Поделись адресом сервера и кодом с другом.</p>'+
    '<div class="roomJoin"><label for="roomInput">Код друга</label><input id="roomInput" maxlength="6" autocomplete="off" spellcheck="false" placeholder="ABC123">'+
    btn('join','Войти','row')+'</div><p id="roomError" role="status">Трассу и погоду выбирает организатор. Контакт между машинами отключён.</p>'
}

export class Tandem {
  constructor(world,enter){
    this.world=world
    this.enter=enter
    this.samples=new Samples()
  }
  open(create,car,track,style,wet){
    const code=get('roomInput').value.trim().toUpperCase()
    if(!create&&!/^[A-HJ-NP-Z2-9]{6}$/.test(code)){
      get('roomError').textContent='Введи шесть символов кода комнаты.'
      return
    }
    this.leave()
    this.hello=create?{type:'create',car,track,style,wet,duel:get('duelChoice').checked}:{type:'join',car,code,style}
    this.dial()
  }
  dial(){
    const socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/tandem')
    this.socket=socket
    if(!this.room)get('roomError').textContent='Связываемся с сервером…'
    const timeout=setTimeout(()=>socket.close(),6000)
    socket.onopen=()=>socket.send(JSON.stringify(this.hello))
    socket.onmessage=e=>{
      if(this.socket!==socket)return
      const m=JSON.parse(e.data)
      if(validPose(m)){
        this.samples.add(m,performance.now())
        return
      }
      switch(m.type){
        case 'duel':
          this.scoreboard(m)
          break
        case 'welcome':{
          clearTimeout(timeout)
          const resuming=!!this.room
          this.room=m
          this.hello={type:'resume',code:m.code,token:m.token,car:this.hello.car,style:this.hello.style}
          this.ready=true
          this.tries=0
          if(!resuming)this.enter(m.track)
          this.status('Ждём второго пилота')
          this.last=-Infinity
          break
        }
        case 'peer':
          this.peer=m.car
          this.peerStyle=m.style
          this.samples=new Samples()
          this.status('На связи · '+cars[m.car].name)
          this.last=-Infinity
          break
        case 'lost':case 'left':
          this.hide(m.type==='lost'?'Друг переподключается…':'Друг вышел · ждём пилота')
          break
      }
    }
    socket.onclose=e=>{
      clearTimeout(timeout)
      if(this.socket!==socket)return
      this.ready=false
      if(!this.room){
        if(get('roomError'))get('roomError').textContent=errors[e.reason]||'Нет связи. Запусти игру через сервер парного дрифта.'
        return
      }
      this.hide('Восстанавливаем связь…')
      if(e.code!==4000&&this.tries++<10){
        this.retry=setTimeout(()=>this.dial(),1600)
      }else{
        this.failed=true
        this.status('Связь потеряна · выйди в меню')
      }
    }
  }
  status(text){
    if(get('peerStatus'))get('peerStatus').textContent=text
  }
  rematch(){
    if(this.ready&&this.room?.duel&&this.socket.readyState===WebSocket.OPEN)
      this.socket.send(JSON.stringify({type:'rematch'}))
  }
  scoreboard({phase,left,leader,wait,points,pair,votes}){
    if(!this.room?.duel||!get('duel'))return
    const me=this.room.slot,peer=1-me,finish=phase==='finish'
    const role=me===leader?'Лидер':'Погоня'
    const result=points[me]===points[peer]?'Ничья':points[me]>points[peer]?'Победа':'Поражение'
    const time=wait?'Ожидание':phase==='run'?left+' с':(leader?'Смена · ':'Старт · ')+left+' с'
    get('duelPhase').textContent=finish?result:role+' '+(leader+1)+'/2 · '+time
    get('duelScore').textContent='Ты '+points[me]+'  /  Друг '+points[peer]+'  ·  Пара '+pair
    const button=get('rematch')
    button.hidden=!finish
    button.disabled=votes[me]
    button.textContent=votes[me]?'Ждём друга':votes[peer]?'Принять реванш':'Реванш'
  }
  hide(message){
    this.peer=null
    this.samples=new Samples()
    this.world.clearPeer()
    get('peerPin')?.setAttribute('visibility','hidden')
    this.status(message)
  }
  leave(){
    clearTimeout(this.retry)
    const s=this.socket
    this.socket=this.room=null
    this.ready=this.failed=false
    this.hide('')
    if(s?.readyState===WebSocket.OPEN)s.send(JSON.stringify({type:'leave'}))
    s?.close()
  }
  spawn(car){
    if(!this.room)return
    const t=car.track.samples[car.index],lane=this.room.slot?1.7:-1.7
    car.x+=lane*t.rx
    car.z+=lane*t.rz
  }
  markup(){
    if(!this.room)return ''
    const duel=this.room.duel?'<div id="duel"><b id="duelPhase"></b><span id="duelScore"></span>'+
      '<button id="rematch" type="button" data-act="rematch" hidden>Реванш</button></div>':''
    return '<div id="pair"><small>Комната <b id="roomCode">'+this.room.code+'</b></small><span id="peerStatus">'+
      (this.failed?'Связь потеряна · выйди в меню':'Ждём второго пилота')+'</span>'+duel+'</div>'
  }
  tick(c,paused,now){
    if(!this.ready)return
    if(now-this.last>=(paused?450:50)||paused!==this.paused){
      if(this.socket.readyState===WebSocket.OPEN&&this.socket.bufferedAmount<16384)this.socket.send(JSON.stringify(pose(c,paused)))
      this.last=now
      this.paused=paused
    }
    if(this.peer==null||paused)return
    const p=this.samples.at(now)
    if(!p)return
    this.world.showPeer(this.peer,p,this.peerStyle)
    const pin=get('peerPin')
    pin.setAttribute('visibility','visible')
    pin.setAttribute('cx',p[0])
    pin.setAttribute('cy',p[1])
    const distance=Math.hypot(p[0]-c.x,p[1]-c.z)
    const sync=c.drifting&&p[8]&&distance<20&&Math.cos(p[2]-c.yaw)>0.65
    this.status(cars[this.peer].name+' · '+distance.toFixed(1)+' м · '+(p[9]?'пауза':sync?'парный занос':Math.abs(Math.round(p[7]))+'°'))
  }
}
