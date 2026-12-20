import {appearance} from '../src/appearance.js'
import {cars} from '../src/data.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import WebSocket from 'ws'
import {server} from '../tandem.mjs'

const originFor=url=>new URL(url).origin
function open(url,origin=originFor(url)){
  return new Promise((resolve,reject)=>{
    const ws=new WebSocket(url,{origin})
    let opened=false
    ws.once('open',()=>{opened=true;resolve(ws)})
    ws.on('error',error=>{if(!opened)reject(error)})
  })
}
function receive(ws,predicate=()=>true,timeout=1200){
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>finish(new Error('Timed out waiting for WebSocket message')),timeout)
    const onMessage=bytes=>{
      let value
      try{value=JSON.parse(bytes.toString())}catch{return}
      if(predicate(value))finish(null,value)
    }
    const onClose=(code,reason)=>finish(new Error(`Socket closed ${code}: ${reason}`))
    const finish=(error,value)=>{
      clearTimeout(timer);ws.off('message',onMessage);ws.off('close',onClose)
      error?reject(error):resolve(value)
    }
    ws.on('message',onMessage);ws.once('close',onClose)
  })
}
function closed(ws,expectedReason){
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>finish(new Error('Timed out waiting for close')),1200)
    const finish=(error,value)=>{clearTimeout(timer);ws.off('close',onClose);error?reject(error):resolve(value)}
    const onClose=(code,reason)=>{
      if(code!==4000||reason.toString()!==expectedReason)return finish(new Error(`Unexpected close ${code}: ${reason}`))
      finish(null,{code,reason:reason.toString()})
    }
    ws.once('close',onClose)
  })
}
async function listen(host){
  await new Promise((resolve,reject)=>{
    host.http.once('error',reject)
    host.http.listen(0,'127.0.0.1',resolve)
  })
  const {port,address}=host.http.address()
  assert.equal(address,'127.0.0.1')
  return `ws://127.0.0.1:${port}/tandem`
}
async function stop(host,clients){
  for(const ws of clients)if(ws.readyState!==WebSocket.CLOSED)ws.terminate()
  await new Promise(resolve=>{
    if(!host.http.listening)return resolve()
    host.http.close(resolve)
  })
}
const pose=()=>Array(26).fill(0)

test('local tandem server room lifecycle and validation',async t=>{
  const host=await server({grace:120}),clients=[]
  try{
    const url=await listen(host),origin=originFor(url.replace(/^ws:/,'http:').replace('/tandem','/'))
    const connect=async()=>{
      const ws=await open(url,origin);clients.push(ws);return ws
    }
    const identify=async(ws,type,data)=>{
      ws.send(JSON.stringify({type,car:0,...data}))
      return receive(ws,m=>m.type==='welcome')
    }
    await t.test('rejects a foreign Origin at upgrade',async()=>{
      await assert.rejects(open(url,'https://attacker.invalid'))
    })
    const style={paint:'#ffee00',kit:2,number:'077'},guest={rim:2,paint:'bad',wing:28}
    let a=await connect(),aw=await identify(a,'create',{track:1,wet:true,style})
    assert.equal(aw.slot,0);assert.equal(aw.track,1);assert.match(aw.code,/^[A-HJ-NP-Z2-9]{6}$/)
    assert.equal(host.rooms.size,1)

    let b=await connect()
    const peerA=receive(a,m=>m.type==='peer'),peerB=receive(b,m=>m.type==='peer')
    const bw=await identify(b,'join',{code:aw.code,style:guest,wet:false})
    assert.equal(bw.wet,true);assert.equal(aw.wet,true)
    assert.equal(bw.slot,1);assert.equal(bw.track,aw.track)
    assert.deepEqual(await peerA,{type:'peer',car:0,style:appearance(cars[0],guest)})
    assert.deepEqual(await peerB,{type:'peer',car:0,style:appearance(cars[0],style)})

    const packet=pose();packet[0]=42.125;packet[8]=1
    const frameAtA=receive(a,m=>Array.isArray(m)),frameAtB=receive(b,m=>Array.isArray(m))
    a.send(JSON.stringify(packet))
    assert.deepEqual(await frameAtB,packet)
    b.send(JSON.stringify(pose()))
    assert.deepEqual(await frameAtA,pose())
    const flipped=[...pose(),-3.1,.48,.02,12,(1<<4)|(1<<14)]
    const atPeer=receive(b,Array.isArray)
    a.send(JSON.stringify(flipped))
    assert.deepEqual(await atPeer,flipped)
    const repaired=receive(b,Array.isArray)
    a.send(JSON.stringify([...pose(),12,0]))
    assert.deepEqual(await repaired,[...pose(),12,0])

    const third=await connect(),full=closed(third,'full')
    third.send(JSON.stringify({type:'join',car:0,code:aw.code}))
    assert.equal((await full).reason,'full')

    const bLeft=receive(a,m=>m.type==='left')
    const bClosed=new Promise(resolve=>b.once('close',resolve))
    b.send(JSON.stringify({type:'leave'}))
    await bClosed;assert.deepEqual(await bLeft,{type:'left'})
    assert.equal(host.rooms.size,1)
    const aClosed=new Promise(resolve=>a.once('close',resolve))
    a.send(JSON.stringify({type:'leave'}));await aClosed
    assert.equal(host.rooms.size,0)

    a=await connect();aw=await identify(a,'create',{track:0})
    b=await connect();const bReconnect=await identify(b,'join',{code:aw.code,style})
    const lost=receive(a,m=>m.type==='lost')
    const disconnected=new Promise(resolve=>b.once('close',resolve))
    b.close();await disconnected;assert.deepEqual(await lost,{type:'lost'})
    assert.equal(host.rooms.size,1)

    b=await connect()
    const peerOnResume=receive(a,m=>m.type==='peer')
    const resumed=await identify(b,'resume',{code:aw.code,token:bReconnect.token})
    assert.equal(resumed.slot,1);assert.equal(resumed.code,aw.code)
    assert.notEqual(resumed.token,bReconnect.token)
    assert.deepEqual(await peerOnResume,{type:'peer',car:0,style:appearance(cars[0],style)})

    const peerLeftAfterExpiry=receive(a,m=>m.type==='left')
    const disconnectedAgain=new Promise(resolve=>b.once('close',resolve))
    b.close();await disconnectedAgain
    assert.deepEqual(await peerLeftAfterExpiry,{type:'left'})
    await new Promise(resolve=>setTimeout(resolve,30))
    assert.equal(host.rooms.size,1)
    const resumedHostClosed=new Promise(resolve=>a.once('close',resolve))
    a.send(JSON.stringify({type:'leave'}));await resumedHostClosed
    assert.equal(host.rooms.size,0)

    for(const [message,reason] of [
      [{type:'join',car:0,code:'ZZZZZZ'},'missing'],
      [{type:'create',car:99,track:0},'invalid'],
      [{type:'create',car:0,track:99},'unavailable']
    ]){
      const ws=await connect(),expect=closed(ws,reason)
      ws.send(JSON.stringify(message));assert.equal((await expect).reason,reason)
    }
    const malformed=await connect(),malformedClose=closed(malformed,'invalid')
    malformed.send('{not json')
    assert.equal((await malformedClose).reason,'invalid')
    const hostCar=await connect(),hostWelcome=await identify(hostCar,'create',{track:0})
    const client=await connect();await identify(client,'join',{code:hostWelcome.code})
    const invalidFrame=closed(client,'invalid')
    client.send(JSON.stringify([1,2,3]))
    assert.equal((await invalidFrame).reason,'invalid')
    // Let the disconnect grace callback empty this final room before cleanup.
    await new Promise(resolve=>setTimeout(resolve,160))
    assert.equal(host.rooms.size,1)
    const finalHostClosed=new Promise(resolve=>hostCar.once('close',resolve))
    hostCar.send(JSON.stringify({type:'leave'}));await finalHostClosed
    assert.equal(host.rooms.size,0)
  }finally{
    await stop(host,clients)
  }
})
