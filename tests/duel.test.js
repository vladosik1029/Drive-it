import test from 'node:test'
import assert from 'node:assert/strict'
import {Duel,ratings} from '../src/duel.js'

const frame=(distance,angle=40)=>[0,distance,-angle*Math.PI/180,0,0,0,0,angle,1,0]

test('pair awards follow actual travel direction, separation, matched angle and drift',()=>{
  const lead=frame(0)
  assert.deepEqual(ratings(lead,frame(5)),{lead:10,chase:12,pair:10})
  for(const other of [frame(0),frame(-4),frame(18),frame(5,-40),frame(5,2)]){
    assert.equal(ratings(lead,other).pair,0)
  }
  lead[8]=0
  assert.deepEqual(ratings(lead,frame(5)),{lead:0,chase:4,pair:0})
})

test('duel waits for fresh poses, pauses, swaps roles and requires both votes for rematch',()=>{
  const duel=new Duel()
  const seats=[0,5].map(distance=>({pose:frame(distance),ws:{},at:0}))
  let now=0
  const run=seconds=>{
    for(let i=0;i<seconds*10;i++){
      now+=100
      seats.forEach(s=>s.at=now)
      duel.tick(seats,now)
    }
  }
  duel.tick(seats,0)
  run(5)
  assert.equal(duel.phase,'run')
  run(1)
  assert.equal(duel.snapshot().pair,10)
  seats[1].pose[9]=1
  run(3)
  assert.equal(duel.snapshot().left,44)
  seats[1].pose[9]=0
  duel.tick(seats,now+=1200)
  assert.equal(duel.wait,true)
  run(44.1)
  assert.equal(duel.phase,'ready')
  assert.equal(duel.leader,1)
  assert.deepEqual(duel.snapshot().points,[450,540])
  seats.reverse()
  run(55)
  assert.equal(duel.phase,'finish')
  assert.deepEqual(duel.snapshot().points,[990,990])
  assert.equal(duel.snapshot().pair,900)
  duel.vote(0)
  assert.equal(duel.phase,'finish')
  duel.vote(1)
  assert.deepEqual(duel.snapshot(),new Duel().snapshot())
})
