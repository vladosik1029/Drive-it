export const MODES={
  drift:{name:'Дрифт',car:0,track:0,description:'Банк серий за управляемый занос. Одиночный заезд или тандем.'},
  race:{name:'Кольцевая гонка',car:6,track:6,description:'Два круга против соперника. Столкновения с ним отключены.'},
  rally:{name:'Ралли',car:7,track:8,description:'Один спецучасток, три сектора. Возврат на трассу (R) добавляет 5 секунд.'},
}
export const RACE_PACES={
  club:{name:'Клуб',duration:1.30},
  sport:{name:'Спорт',duration:1.12},
  pro:{name:'Профи',duration:1},
}
export const racePace=key=>Object.hasOwn(RACE_PACES,key)?key:'club'
export const COUNTDOWN=3
const RETURN_PENALTY=5
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value))
const wrap=(value,length)=>(value%length+length)%length
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))

export function formatTime(seconds){
  if(!Number.isFinite(seconds)||seconds<0)return '—'
  const ms=Math.round(seconds*1000)
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}

export function eventRecord(records,mode,track,wet){
  const time=records?.[mode]?.[track]?.[wet?'wet':'dry']
  return Number.isFinite(time)&&time>0?time:null
}

export function saveEventRecord(records,mode,track,wet,time){
  const previous=eventRecord(records,mode,track,wet)
  if(!Number.isFinite(time)||time<=0||previous!==null&&time>=previous)return false
  const modeRecords=records[mode]&&typeof records[mode]==='object'?records[mode]:{}
  const trackRecords=modeRecords[track]&&typeof modeRecords[track]==='object'?modeRecords[track]:{}
  records[mode]={...modeRecords,[track]:{...trackRecords,[wet?'wet':'dry']:time}}
  return true
}

function gatesFor(track,mode){
  const count=track.samples.length, laps=mode==='race'?2:1
  const sectorCount=mode==='rally'?3:1
  const finish=mode==='rally'&&track.stage?track.stage.finishIndex:count
  const gates=[]
  for(let lap=0;lap<laps;lap++){
    for(let sector=0;sector<sectorCount;sector++){
      const start=Math.round(finish*sector/sectorCount),end=Math.round(finish*(sector+1)/sectorCount)
      const intervals=Math.ceil((end-start)*track.length/count/32)
      for(let gate=1;gate<=intervals;gate++){
        const index=Math.round(start+(end-start)*gate/intervals)
        gates.push({sample:track.samples[index%count],distance:(lap*count+index)*track.length/count,
          index:index%count,split:gate===intervals})
      }
    }
  }
  return gates
}

// Intersect the actual path and the gate plane so a reverse crossing or an outside pass cannot score.
function crossing(a,b,p,halfWidth){
  const d0=(a.x-p.x)*p.rz-(a.z-p.z)*p.rx
  const d1=(b.x-p.x)*p.rz-(b.z-p.z)*p.rx
  if(d0>=0||d1<0)return null
  const f=-d0/(d1-d0)
  const x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f
  return Math.abs((x-p.x)*p.rx+(z-p.z)*p.rz)<=halfWidth?f:null
}

export class TimedEvent{
  constructor(mode,track,start){
    Object.assign(this,{mode,track,previous:{x:start.x,z:start.z},gates:gatesFor(track,mode),
      clock:-COUNTDOWN,gate:0,penalty:0,splits:[],progress:0,wrong:0,missed:false,result:null})
  }
  get time(){return Math.max(0,this.clock)}
  get total(){return this.time+this.penalty}
  get countdown(){return Math.max(0,Math.ceil(-this.clock))}
  get target(){return this.gates[this.gate]?.sample}
  get completed(){return this.gates[this.gate-1]}
  setPosition({x,z}){this.previous={x,z}}
  recover(){
    if(this.mode==='rally'&&this.clock>=0)this.penalty+=RETURN_PENALTY
    this.missed=false
    this.wrong=0
    const index=this.completed?(this.completed.index+1)%this.track.samples.length:0
    this.progress=this.completed?.distance??0
    return index
  }
  step(dt,pose){
    if(this.result)return
    const before=this.clock
    this.clock+=dt
    if(before<0){
      this.setPosition(pose)
      return
    }
    const {x,z,index}=pose, p=this.previous, track=this.track, next=this.gates[this.gate]
    this.setPosition(pose)
    const near=track.nearest(x,z,index)
    const center=track.samples[near.i]
    const distance=Math.hypot(x-center.x-center.dx*near.t,z-center.z-center.dz*near.t)
    const within=distance<=track.width/2+0.12
    const forward=(x-p.x)*center.rz-(z-p.z)*center.rx
    this.wrong=forward < -dt*.65?this.wrong+dt:Math.max(0,this.wrong-dt*2)
    const guess=(near.i+near.t)*track.length/track.samples.length
    const middle=((this.completed?.distance??0)+next.distance)/2
    const around=middle+wrap(guess-middle+track.length/2,track.length)-track.length/2
    if(!within||around>next.distance+4)this.missed=true
    if(this.missed)return
    this.progress=clamp(around,this.completed?.distance??0,next.distance)
    const fraction=crossing(p,pose,next.sample,track.width/2)
    if(fraction===null)return
    this.gate++
    this.progress=next.distance
    const crossingTime=before+dt*fraction
    if(next.split)this.splits.push(crossingTime-this.splits.reduce((sum,split)=>sum+split,0))
    if(this.gate===this.gates.length){
      this.clock=crossingTime
      this.result={time:this.time,total:this.total,penalty:this.penalty,splits:[...this.splits]}
    }
  }
}

export class CircuitOpponent{
  constructor(track,wet,dt,pace){
    this.track=track
    this.durationScale=RACE_PACES[racePace(pace)].duration
    const samples=track.samples,n=samples.length,spacing=track.length/n
    const grip=track.surface==='gravel'?5.0:7.7
    const caps=samples.map((p,i)=>{
      const curvature=Math.abs(turn(samples[wrap(i-2,n)].yaw,samples[(i+2)%n].yaw))/(4*spacing)
      return Math.min(37,Math.sqrt(grip*(wet?.78:1)/Math.max(curvature,.001)))
    })
    this.speeds=caps.map((_,i)=>{
      let limit=Infinity
      for(let ahead=0;ahead<Math.min(n,Math.ceil(82/spacing));ahead++){
        limit=Math.min(limit,Math.sqrt(caps[(i+ahead)%n]**2+2*5.2*spacing*ahead))
      }
      return limit
    })
    this.state={distance:0,speed:0}
    const trial={...this.state}
    let time=0
    while(trial.distance<2*track.length){
      const fraction=this.advance(trial,dt)
      time+=dt*fraction
    }
    this.finish=time
  }
  advance(state,dt){
    dt/=this.durationScale
    const lap=this.track.length, finish=lap*2
    if(state.distance>=finish)return 0
    const i=Math.floor(wrap(state.distance,lap)/lap*this.speeds.length)
    state.speed=clamp(this.speeds[i],state.speed-6.1*dt,state.speed+3.85*dt)
    const delta=state.speed*dt
    const fraction=Math.min(1,(finish-state.distance)/delta)
    state.distance=Math.min(finish,state.distance+delta)
    return fraction
  }
  step(dt){this.advance(this.state,dt)}
  get distance(){return this.state.distance}
  get pose(){
    const {track,distance}=this
    const n=track.samples.length, index=wrap(distance,track.length)/track.length*n
    const a=track.samples[Math.floor(index)],b=track.samples[(Math.floor(index)+1)%n],t=index%1
    const yaw=a.yaw+turn(a.yaw,b.yaw)*t
    const lane=track.width*.21*Math.exp(-distance/49)+Math.sin(distance/37)*track.width*.07
    const x=a.x+a.dx*t+Math.cos(yaw)*lane,z=a.z+a.dz*t+Math.sin(yaw)*lane
    const steer=clamp(turn(yaw,track.samples[(Math.floor(index)+4)%n].yaw)*.43,-.44,.44)
    const spin=distance/.333
    return [x,z,yaw,steer*.11,0,0,false,0,false,false,steer,0,0,spin,steer,0,0,spin,0,0,0,spin,0,0,0,spin]
  }
}
