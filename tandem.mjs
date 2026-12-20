import {createServer} from 'node:http'
import {networkInterfaces} from 'node:os'
import {randomBytes,randomInt} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {WebSocketServer,WebSocket} from 'ws'
import {cars,tracks} from './src/data.js'
import {validPose} from './src/frames.js'
import {appearance} from './src/appearance.js'
import {Duel} from './src/duel.js'

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code=()=>Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')
const send=(s,data)=>{
  if(s?.readyState===WebSocket.OPEN&&s.bufferedAmount<16384)s.send(JSON.stringify(data))
}
// Host just the portable game. No source directory, arbitrary files or external services.
export async function server({grace=30000}={}){
  const game=await readFile(new URL('./Browse Drift.html',import.meta.url))
  const http=createServer((req,res)=>{
    if(req.url==='/favicon.ico')return res.writeHead(204).end()
    if(req.method!=='GET'||req.url!=='/')return res.writeHead(404).end()
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'})
    res.end(game)
  })
  const sockets=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false})
  const rooms=new Map()
  http.on('upgrade',(req,socket,head)=>{
    const origin=req.headers.origin
    if(req.url!=='/tandem'||sockets.clients.size>=64||!['http://'+req.headers.host,'https://'+req.headers.host].includes(origin)){
      socket.destroy()
      return
    }
    sockets.handleUpgrade(req,socket,head,ws=>sockets.emit('connection',ws))
  })
  sockets.on('connection',ws=>{
    ws.alive=true
    ws.on('pong',()=>ws.alive=true)
    ws.on('error',()=>ws.terminate())
    let room,slot,player,count=0,window=Date.now()
    const auth=setTimeout(()=>ws.terminate(),8000)
    const reject=reason=>ws.close(4000,reason)
    const other=()=>room.seats[1-slot]
    function release(){
      if(room.seats[slot]!==player)return
      room.seats[slot]=null
      if(room.duel)room.duel=new Duel()
      if(!other())rooms.delete(room.code)
      else send(other().ws,{type:'left'})
    }
    ws.on('message',(bytes,binary)=>{
      if(Date.now()-window>=1000){count=0;window=Date.now()}
      if(binary||++count>80)return reject('invalid')
      let m
      try{m=JSON.parse(bytes)}catch{return reject('invalid')}
      if(player){
        if(room.seats[slot]!==player)return
        if(m?.type==='leave'){
          release()
          ws.close()
          return
        }
        if(room.duel&&m?.type==='rematch'){
          room.duel.vote(slot)
          return
        }
        if(!validPose(m))return reject('invalid')
        player.pose=m
        player.at=performance.now()
        send(other()?.ws,m)
        return
      }
      if(!Number.isInteger(m?.car)||!cars[m.car])return reject('invalid')
      if(m.type==='create'){
        if(!Number.isInteger(m.track)||!tracks[m.track]||rooms.size>=32)return reject('unavailable')
        let id=code()
        while(rooms.has(id))id=code()
        room={code:id,track:m.track,wet:m.wet===true,seats:[null,null]}
        if(m.duel===true)room.duel=new Duel()
        rooms.set(id,room)
        slot=0
      }else if(m.type==='join'||m.type==='resume'){
        room=rooms.get(m.code)
        if(!room)return reject('missing')
        if(m.type==='resume'){
          slot=room.seats.findIndex(s=>s&&s.token===m.token&&s.car===m.car)
          if(slot<0)return reject('expired')
          const old=room.seats[slot]
          clearTimeout(old.timeout)
          old.ws?.terminate()
        }else{
          slot=room.seats.indexOf(null)
          if(slot===-1)return reject('full')
        }
      }else return reject('invalid')
      clearTimeout(auth)
      const style=m.type==='resume'?room.seats[slot].style:appearance(cars[m.car],m.style)
      player={ws,car:m.car,style,token:randomBytes(18).toString('hex')}
      room.seats[slot]=player
      send(ws,{type:'welcome',code:room.code,slot,track:room.track,wet:room.wet,token:player.token,duel:!!room.duel})
      const peer=other()
      if(peer?.ws){
        send(ws,{type:'peer',car:peer.car,style:peer.style})
        send(peer.ws,{type:'peer',car:player.car,style:player.style})
        if(peer.pose)send(ws,peer.pose)
      }
    })
    ws.on('close',()=>{
      clearTimeout(auth)
      if(!player||room.seats[slot]!==player)return
      player.ws=null
      send(other()?.ws,{type:'lost'})
      player.timeout=setTimeout(release,grace)
      player.timeout.unref()
    })
  })
  const scoring=setInterval(()=>{
    const now=performance.now()
    for(const {duel,seats} of rooms.values()){
      if(!duel)continue
      duel.tick(seats,now)
      const state=duel.snapshot()
      for(const player of seats)send(player?.ws,state)
    }
  },100)
  scoring.unref()
  const heartbeat=setInterval(()=>{
    for(const ws of sockets.clients){
      if(!ws.alive)ws.terminate()
      else {ws.alive=false;ws.ping()}
    }
  },8000)
  heartbeat.unref()
  http.on('close',()=>{clearInterval(heartbeat);clearInterval(scoring)})
  return {http,sockets,rooms,close(){
    clearInterval(heartbeat)
    clearInterval(scoring)
    for(const ws of sockets.clients)ws.terminate()
    sockets.close()
    http.close()
  }}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const lan=process.argv.includes('--lan')
  const port=Number(process.env.PORT||8787)
  const host=await server()
  host.http.listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
    console.log('Browse Drift · http://127.0.0.1:'+port+'/')
    if(lan)for(const nic of Object.values(networkInterfaces()).flat()){
      if(nic.family==='IPv4'&&!nic.internal)console.log('Адрес в сети · http://'+nic.address+':'+port+'/')
    }
    console.log('Остановить сервер · Ctrl+C')
  })
}
