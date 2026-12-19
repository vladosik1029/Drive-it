import test from 'node:test'
import assert from 'node:assert/strict'
import {tracks} from '../src/data.js'
import {COUNTDOWN,TimedEvent,CircuitOpponent,formatTime,eventRecord,saveEventRecord} from '../src/events.js'

const dt=1/120
function at(track,distance,lane=0){
  const n=track.samples.length
  const sample=((distance/track.length*n)%n+n)%n
  const index=Math.floor(sample),mix=sample-index
  const p=track.samples[index]
  return {x:p.x+p.dx*mix+p.rx*lane,z:p.z+p.dz*mix+p.rz*lane,index}
}

function start(mode,track){
  const pose=at(track,0),event=new TimedEvent(mode,track,pose)
  assert.equal(event.countdown,COUNTDOWN)
  event.step(COUNTDOWN,pose)
  return event
}

function advance(event,from,to,speed=24,lane=0){
  const step=speed*dt*Math.sign(to-from)
  for(let distance=from+step;step>0?distance<=to:distance>=to;distance+=step){
    event.step(dt,at(event.track,distance,lane))
  }
}

test('race laps and rally sectors complete in order with interpolated times on every route',()=>{
  for(const track of tracks)for(const mode of ['race','rally']){
    const count=mode==='race'?2:1, event=start(mode,track)
    const speed=24
    const lane=(mode==='race'?-1:1)*track.width*.21
    event.setPosition(at(track,0,lane))
    const finish=mode==='rally'&&track.stage?track.stage.finishDistance:track.length*count
    const beforeFinish=finish-5
    advance(event,0,beforeFinish,speed,lane)
    assert.equal(event.result,null)
    advance(event,beforeFinish,finish+2,speed,lane)
    const {time,total,splits,penalty}=event.result??{}
    assert.ok(Math.abs(time-finish/speed)<.07,mode+' · '+track.name+' · '+time)
    assert.equal(splits.length,mode==='race'?2:3)
    assert.equal(penalty,0)
    assert.equal(total,time)
    assert.ok(Math.abs(splits.reduce((sum,n)=>sum+n,0)-time)<1e-9)
  }
})

test('reverse crossing and an outside cut do not score, R restores last cleared gate and penalizes rally',()=>{
  for(const mode of ['race','rally']){
    const track=tracks[1],event=start(mode,track)
    advance(event,0,40)
    assert.ok(event.gate>0)
    const initial=event.gate
    advance(event,40,13)
    advance(event,13,40)
    assert.equal(event.gate,initial)
    advance(event,40,105,24,track.width)
    assert.equal(event.missed,true)
    advance(event,105,210)
    assert.equal(event.gate,initial)
    const index=event.recover(),distance=index*track.length/track.samples.length
    assert.equal(event.gate,initial)
    assert.equal(event.penalty,mode==='rally'?5:0)
    assert.equal(event.result,null)
    event.setPosition(at(track,distance))
    advance(event,distance,125)
    assert.ok(event.gate>initial)
  }
})

test('late gate approached backwards cannot score and no penalty applies on the starting grid',()=>{
  const track=tracks[0], event=new TimedEvent('rally',track,at(track,0))
  assert.equal(event.recover(),0)
  assert.equal(event.penalty,0)
  event.step(COUNTDOWN,at(track,0))
  const target=event.gates[0].distance
  event.setPosition(at(track,target+1))
  advance(event,target+1,target-1)
  assert.equal(event.gate,0)
})

test('opponent starts on the other side, slows for corners and has a finite two-lap finish',()=>{
  for(const track of tracks)for(const [pace,duration] of [['club',1.30],['sport',1.12],['pro',1]]){
    const opponent=new CircuitOpponent(track,false,dt,pace)
    assert.ok(Math.max(...opponent.speeds)>Math.min(...opponent.speeds)+6,track.name)
    const start=opponent.pose
    assert.ok(Math.hypot(start[0]-track.samples[0].x,start[1]-track.samples[0].z)>2)
    assert.equal(start.length,26)
    assert.ok(opponent.finish>0&&opponent.finish<2*track.length/12*duration,track.name+' · '+pace)
    for(let i=0;i<Math.ceil(opponent.finish/dt);i++)opponent.step(dt)
    assert.ok(Math.abs(opponent.distance-2*track.length)<1e-6)
    assert.ok(opponent.pose.every(value=>typeof value==='boolean'||Number.isFinite(value)))
  }
})

test('race pace changes the clock scale without changing the route or reacting to the player',()=>{
  const track=tracks[6]
  const club=new CircuitOpponent(track,false,dt)
  const sport=new CircuitOpponent(track,false,dt,'sport')
  const pro=new CircuitOpponent(track,false,dt,'pro')
  assert.deepEqual(club.pose,pro.pose)
  assert.deepEqual(sport.pose,pro.pose)
  assert.ok(Math.abs(club.finish/pro.finish-1.30)<0.001)
  assert.ok(Math.abs(sport.finish/pro.finish-1.12)<0.001)
  assert.equal(new CircuitOpponent(track,false,dt,'unknown').finish,club.finish)
  for(let i=0;i<600;i++){
    club.step(dt)
    sport.step(dt)
    pro.step(dt)
  }
  assert.ok(club.distance<sport.distance&&sport.distance<pro.distance)
})

test('personal records keep quicker times per event, circuit and weather',()=>{
  const records={}
  assert.equal(eventRecord(records,'race',6,false),null)
  assert.equal(saveEventRecord(records,'race',6,false,94.25),true)
  assert.equal(saveEventRecord(records,'race',6,false,114.3),false)
  assert.equal(saveEventRecord(records,'race',6,false,91.42),true)
  assert.equal(saveEventRecord(records,'race',6,true,104.18),true)
  assert.equal(saveEventRecord(records,'rally',6,false,75.8),true)
  assert.equal(eventRecord(records,'race',6,false),91.42)
  assert.equal(eventRecord(records,'race',6,true),104.18)
  assert.equal(eventRecord(records,'rally',6,false),75.8)
  assert.equal(eventRecord(records,'rally',7,false),null)
  assert.equal(formatTime(null),'—')
  assert.equal(formatTime(59.9998),'1:00.000')
})
