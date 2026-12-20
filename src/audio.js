import credits from './credits.html?raw'
import {cars} from './data.js'
import {roadSound} from './road-sound.js'

const urls=import.meta.glob('./sounds/*.{ogg,wav}',{eager:true,query:'?url',import:'default'})
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v))
const vary=(amount=0.07)=>1+(2*Math.random()-1)*amount
const engineBands=[
  ['race0',43],['race1',60],['race2',64],['race3',70],['race4',73],['race5',76]
]
const intakeBands=[
  ['motor1',33],['motor4',46],['motor7',65],['motor9',82],['motor11',104],['motor13',131]
]
// Match the recording's firing frequency to the engine, then mix intake and exhaust.
const voices=[
  {name:'engineA',base:87,low:1.55,mid:2,detail:2,body:0.65,induction:0.54,cutoff:5100,pack:0,pitch:0.5,bed:0,turbo:true,rise:1.15,starter:1,startRate:1.06},
  {name:'engineB',base:82,low:1.5,mid:2.9,detail:1.5,body:0.45,induction:0.79,cutoff:6400,pack:1,pitch:1,bed:1,rise:1.26,starter:2,startRate:1},
  {name:'engineC',base:85,low:1,mid:2,detail:2,body:0.95,induction:0.52,cutoff:3850,pack:0,pitch:1,bed:2,rise:1.03,starter:3,startRate:0.86},
  {name:'engineB',base:82,low:2,mid:4,detail:2,body:0.37,induction:1.1,cutoff:7700,pack:1,pitch:2/3,bed:3,rise:1.43,starter:1,startRate:1.2},
  {name:'engineC',base:85,low:1.5,mid:3,detail:1.5,body:0.82,induction:0.66,cutoff:4800,pack:0,pitch:0.75,bed:0,turbo:true,rise:1.08,starter:2,startRate:0.91},
  {name:'engineA',base:87,low:1.5,mid:3,detail:3,body:0.74,induction:0.43,cutoff:4150,pack:1,pitch:1,bed:1,rise:1.13,starter:3,startRate:1.04},
  {name:'engineB',base:82,low:2,mid:4,detail:2,body:0.41,induction:1.18,cutoff:7500,pack:1,pitch:2/3,bed:3,rise:1.52,starter:2,startRate:1.17},
  {name:'engineA',base:87,low:1.9,mid:3.3,detail:2,body:0.68,induction:0.88,cutoff:5900,pack:0,pitch:0.53,bed:0,turbo:true,rise:1.32,starter:1,startRate:1.13},
  {name:'engineA',base:87,low:2.05,mid:3.8,detail:2.2,body:0.33,induction:1.28,cutoff:7350,pack:1,pitch:0.63,bed:3,rise:1.66,starter:1,startRate:1.21},
  {name:'engineB',base:82,low:1.48,mid:2.8,detail:1.65,body:0.88,induction:0.96,cutoff:4350,pack:0,pitch:0.61,bed:0,turbo:true,rise:1.17,starter:2,startRate:0.91},
  {name:'engineC',base:85,low:1.09,mid:2.45,detail:2.1,body:1.14,induction:0.61,cutoff:5450,pack:0,pitch:0.94,bed:2,rise:1.24,starter:3,startRate:0.92},
  {name:'engineB',base:82,low:1.83,mid:4.15,detail:2.74,body:0.36,induction:1.13,cutoff:8400,pack:1,pitch:0.91,bed:1,rise:1.81,starter:2,startRate:1.28}
]
const recordings=['765lt','gt3rs'].map((pack,id)=>['on','off'].map(layer=>{
  const first=id?2:layer==='on'?1:3
  const last=id?8:7
  return Array.from({length:last-first+1},(_,i)=>[pack+'_'+layer+'_'+(first+i)*1000,(first+i)*1000])
}))
const toneBeds=[
  [['engine_idle_loop',950],['engine_cruise_loop',3000],['turbo_engine_loop',4700],['engine_rev_loop',6500]],
  [['v6_sport_loop',4750]],
  [['v8_idle_loop',950],['v8_rev_loop',5200]],
  [['engine_idle_loop',950],['engine_cruise_loop',3250],['engine_rev_loop',6700]]
]
function analyse(buffer){
  const x=buffer.getChannelData(0)
  let energy=0,peak=0,index=0
  for(let i=0;i<x.length;i++){
    energy+=x[i]*x[i]
    if(Math.abs(x[i])>peak){peak=Math.abs(x[i]);index=i}
  }
  return {buffer,scale:clamp(0.137/Math.sqrt(energy/x.length),0.18,3),peak:index/buffer.sampleRate}
}

export class Sound{
  constructor(mix){
    this.mix=mix
    this.credits=credits
    this.bank={}
    this.loops={}
    this.previous={}
    this.revAmount=0
    this.active=new Set()
    this.session=0
  }
  start(){
    if(this.ctx){
      if(this.ctx.state==='suspended')this.ctx.resume()
      return
    }
    const ctx=this.ctx=new AudioContext()
    const limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-10
    limiter.knee.value=9
    limiter.ratio.value=8
    limiter.attack.value=0.002
    limiter.release.value=0.16
    limiter.connect(ctx.destination)
    this.master=ctx.createGain()
    this.master.gain.value=0.94
    this.master.connect(limiter)
    this.bus={}
    for(const name of ['engine','road','effects','ui']){
      const bus=this.bus[name]=ctx.createGain()
      bus.connect(this.master)
    }
    this.volume()
    this.filter=ctx.createBiquadFilter()
    this.filter.Q.value=0.25
    this.filter.connect(this.bus.engine)
    const noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
    this.noise=noise
    // Impulses with short decaying tails give gravel a granular rattle.
    const gravel=ctx.createBuffer(1,noise.length,ctx.sampleRate)
    const grains=gravel.getChannelData(0)
    const decay=Math.exp(-1/(ctx.sampleRate*.0024))
    for(let i=0,amp=0;i<grains.length;i++){
      amp=Math.random()<310/ctx.sampleRate?Math.random():amp*decay
      grains[i]=samples[i]*amp
    }
    for(const [name,type,freq,q,pan] of [
      ['road','lowpass',420,.3],['wind','lowpass',1050,.25],['air','bandpass',3800,1.3],
      ['grit','bandpass',1300,.52],['rain','bandpass',5600,.78],
      ['sprayL','bandpass',2800,.45,-.66],['sprayR','bandpass',2800,.45,.66]
    ]){
      const f=ctx.createBiquadFilter()
      f.type=type;f.frequency.value=freq;f.Q.value=q
      if(pan){
        const stereo=ctx.createStereoPanner()
        stereo.pan.value=pan
        f.connect(stereo).connect(this.bus.road)
      }else f.connect(name==='air'?this.bus.engine:this.bus.road)
      this.loop(name,name==='grit'?gravel:noise,1,f)
    }
    this.ready=Promise.all(Object.entries(urls).map(async ([path,url])=>{
      const name=path.split('/').pop().split('.')[0]
      try{
        const data=await fetch(url).then(r=>r.arrayBuffer())
        const sample=analyse(await ctx.decodeAudioData(data))
        this.bank[name]=sample
        if(/^(race|motor|engine|skid|765lt|gt3rs|v[68]_|turbo)/.test(name)){
          this.loop(name,sample.buffer,sample.scale,name.startsWith('skid')?this.bus.road:this.filter)
        }
      }catch(error){console.warn('Не загрузился звук',name,error)}
    }))
  }
  volume(){
    if(!this.ctx)return
    for(const [k,b] of Object.entries(this.bus)){
      b.gain.setTargetAtTime(clamp(this.mix[k]/100),this.ctx.currentTime,0.016)
    }
  }
  loop(name,buffer,scale,output){
    const source=this.ctx.createBufferSource(),gain=this.ctx.createGain()
    gain.gain.value=0
    source.buffer=buffer
    source.loop=true
    source.connect(gain).connect(output)
    source.start(0,Math.random()*buffer.duration)
    this.loops[name]={source,gain,scale}
  }
  level(name,amp,rate=1,tau=0.037){
    const layer=this.loops[name]
    if(!layer)return
    if(!amp&&!layer.last)return
    layer.last=amp
    const t=this.ctx.currentTime
    layer.gain.gain.setTargetAtTime(amp*layer.scale,t,tau)
    if(amp>0.0001)layer.source.playbackRate.setTargetAtTime(clamp(rate,0.32,3.8),t,0.022)
  }
  pick(group,count){
    const old=this.previous[group]
    let n=1+Math.floor(Math.random()*count)
    if(n===old)n=n%count+1
    this.previous[group]=n
    return group+n
  }
  shot(name,bus,level,rate=1,delay=0,pan=0){
    const ctx=this.ctx,sample=this.bank[name]
    if(!sample||this.active.size>20)return
    const source=ctx.createBufferSource(),gain=ctx.createGain(),stereo=ctx.createStereoPanner()
    source.buffer=sample.buffer
    source.playbackRate.value=rate
    stereo.pan.value=clamp(pan,-0.88,0.88)
    const gear=name.startsWith('gear')
    const offset=gear?Math.max(0,sample.peak-0.085):0
    const duration=Math.min(gear?0.34:Infinity,sample.buffer.duration-offset)/rate
    const t=ctx.currentTime+delay
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(level*sample.scale,t+0.003)
    gain.gain.setTargetAtTime(0,t+duration*0.78,Math.max(0.002,duration*0.045))
    source.connect(gain).connect(stereo).connect(this.bus[bus])
    this.active.add(source)
    source.onended=()=>this.active.delete(source)
    source.start(t,offset)
    source.stop(t+duration)
  }
  ui(cmd){
    this.start()
    const useSwitch=/^(level|apply|preset|testdrive|start|parts|host|join)/.test(cmd)
    const id=this.session
    const key=this.pick(useSwitch?'switch':'click',3)
    const click=()=>{if(id===this.session)this.shot(key,'ui',0.39,vary())}
    if(this.bank[key])click()
    else this.ready.then(click)
  }
  silence(){
    if(!this.ctx)return
    this.session++
    for(const source of this.active)source.stop()
    this.active.clear()
    for(const key of Object.keys(this.loops))this.level(key,0,1,0.011)
    this.revAmount=0
    this.boost=0
    this.previousThrottle=0
    this.motorId=null
  }
  bands(list,position,frequency,level){
    const x=clamp(position)*(list.length-1)
    for(const [i,[name,base]] of list.entries()){
      const dist=Math.abs(i-x)
      const amp=dist<1?Math.cos(dist*Math.PI/2)*level:0
      this.level(name,amp,frequency/base)
    }
  }
  recording(cfg,rpm,load,amp){
    const ref=rpm*cfg.pitch
    const [on,off]=recordings[cfg.pack]
    const coast=(1-load)*clamp((ref-off[0][1]*0.55)/950)
    for(const list of [on,off]){
      const f=clamp((ref-list[0][1])/(list.at(-1)[1]-list[0][1]))
      const gain=list===on?Math.cos(coast*1.57):0.77*Math.sin(coast*1.57)
      this.bands(list,f,ref,amp*gain)
    }
    const bed=toneBeds[cfg.bed]
    if(bed.length===1)this.level(bed[0][0],amp*0.19*clamp(rpm/2900),rpm/bed[0][1])
    else this.bands(bed,(rpm-950)/(bed.at(-1)[1]-950),rpm,amp*(cfg.bed===2?0.34:0.21))
  }
  motor(id,rpm,load,hood=false){
    const cfg=voices[id],t=this.ctx.currentTime
    const position=clamp((rpm-950)/(cars[id].redline-950))
    if(id!==this.motorId){
      this.boost=this.blowUntil=this.previousThrottle=0
      for(const layers of recordings)for(const list of layers)for(const [name] of list)this.level(name,0)
      for(const list of toneBeds)for(const [name] of list)this.level(name,0)
    }
    const f=rpm/60
    const boost=cfg.turbo?load*position:0
    const cut=rpm>=cars[id].redline-40&&load>0.85?0.76+0.24*Math.sin(t*84):1
    const amp=rpm>0?(0.51+0.32*load+0.21*position)*(hood?1.08:1)*cut:0
    this.filter.frequency.setTargetAtTime((1100+(0.36*position+0.64*load)*cfg.cutoff)*(hood?0.84:1),t,0.05)
    this.recording(cfg,rpm,load,amp*1.11)
    this.bands(engineBands,position,f*cfg.low,amp*cfg.body*0.54)
    this.bands(intakeBands,Math.sqrt(position),f*cfg.mid,amp*cfg.induction*(0.09+load*0.13))
    if(this.motorId!==id){
      for(const voice of voices)if(voice.name!==cfg.name)this.level(voice.name,0)
      this.motorId=id
    }
    this.level(cfg.name,amp*(0.38-0.16*load),f*cfg.detail/cfg.base)
    const drop=Math.max(0,(this.previousThrottle||0)-load)
    this.boost=Math.max(boost,(this.boost||0)*Math.exp(-Math.max(0,t-(this.prevTime??t))*5))
    if(drop>0.03&&this.boost>0.44&&(this.blowUntil||0)<t)this.blowUntil=t+0.26
    const relief=cfg.turbo?clamp(((this.blowUntil||0)-t)/0.26):0
    this.level('air',rpm>0?boost*0.072+relief*0.22:0,0.62+position*0.71,0.025)
    this.previousThrottle=load
    this.prevTime=t
  }
  rev(id,held,time){
    if(!this.ctx)return
    const dt=clamp((time-(this.lastRev??time))/1000,0,0.12)
    this.lastRev=time
    if(!held&&!this.revAmount)return
    this.revAmount=clamp(this.revAmount+dt*(held?voices[id].rise*(1-0.34*this.revAmount):-0.39-1.6*this.revAmount))
    if(!this.revAmount&&!held){this.silence();return}
    const rpm=950+this.revAmount*(cars[id].redline-950)
    this.motor(id,rpm,held?1:0)
  }
  play(car,on,id,impact=0,hand=false,view=0){
    if(!this.ctx)return
    if(!on){if(this.live||this.motorId!=null)this.silence();this.live=false;return}
    const t=this.ctx.currentTime
    hand=Number(hand)>.05
    if(this.current!==car){
      const restart=this.current&&this.live
      this.current=car
      this.gear=car.gear
      this.hand=false
      this.stalled=false
      this.pieces=0
      this.previousBounce=new Map()
      this.nextHit=this.nextKerb=0
      if(!restart){
        const generation=this.session
        const starter='starter'+voices[id].starter
        const ignite=()=>{
          if(this.session===generation&&this.current===car)this.shot(starter,'engine',0.65,voices[id].startRate)
        }
        if(this.bank[starter])ignite()
        else this.ready.then(ignite)
      }
    }
    this.live=true
    const speed=clamp(car.speed/48)
    if(this.stalled&&!car.engine.stalled)this.shot('starter'+voices[id].starter,'engine',.55,voices[id].startRate)
    this.stalled=car.engine.stalled
    this.motor(id,this.stalled?0:car.rpm,this.stalled||car.shiftTime?0:car.throttle,view===2||view===3)
    const front=Math.max(car.wheels[0].slip,car.wheels[1].slip)
    const mix=roadSound(car),slip=mix.skid
    const slide=clamp(Math.abs(car.angle)/50)
    this.level('skid1',slip*(0.27+0.37*slide),0.79+0.34*speed+0.08*slide)
    this.level('skid2',slip*(0.13+0.25*clamp(front)+0.23*Number(hand)),1.02+0.15*speed+0.05*Math.sin(t*5))
    this.level('road',mix.rolling,0.54+speed*0.87)
    this.level('grit',mix.grit,.48+1.5*speed)
    this.level('rain',mix.rain,1)
    this.level('sprayL',mix.left,.7+speed,.02)
    this.level('sprayR',mix.right,.7+speed,.02)
    this.level('wind',0.39*speed**1.7,0.7+speed*0.33)
    if(car.gear!==this.gear){
      this.shot(this.pick('gear',12),'effects',0.66,(car.gear>this.gear?1.18:0.99)*vary(),0,-0.17)
      this.gear=car.gear
    }
    if(hand!==this.hand){
      this.shot(hand?'hand1':'hand2','effects',hand?0.52:0.34,vary(0.09),0,-0.21)
      this.hand=hand
    }
    if(impact>1.3&&t>=this.nextHit){
      const strength=clamp(impact/13)
      this.shot(this.pick('body',3),'effects',0.45+strength*0.78,vary()*0.72)
      this.shot(this.pick(impact>5?'metal':'tap',3),'effects',0.22+strength*0.67,vary(0.15),0.012)
      this.nextHit=t+0.085
    }
    if(car.debris.length>this.pieces){
      const detached=car.debris.slice(this.pieces)
      this.shot(this.pick('plate',3),'effects',0.68,vary(),0.046)
      if(detached.some(p=>/light|mirror|tail/.test(p.part.key)))this.shot(this.pick('glass',3),'effects',0.69,vary(),0.083)
      this.pieces=car.debris.length
    }
    for(const p of car.debris){
      const prev=this.previousBounce.get(p)||0
      if(prev< -1.5&&p.vel.y>prev+1.4){
        const x=p.pos.x-car.x,z=p.pos.z-car.z
        this.shot(this.pick('tap',3),'effects',0.33/(1+Math.hypot(x,z)*0.16),vary(0.19),0,(x*Math.cos(car.yaw)+z*Math.sin(car.yaw))*0.18)
      }
      this.previousBounce.set(p,p.vel.y)
    }
    if(t>this.nextKerb){
      const w=car.wheels.find(w=>w.road>0.01&&Math.abs(w.travelRate)>0.09)
      if(w){
        this.shot(this.pick('body',3),'effects',0.16+speed*0.24,vary(0.12),0,w.side*0.54)
        this.nextKerb=t+0.115
      }
    }
  }
}
