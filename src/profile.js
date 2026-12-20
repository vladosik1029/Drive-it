import {cars,tracks,upgrades} from './data.js'
import {normalize} from './tuning.js'
import {appearance} from './appearance.js'
import {sanitizeAllConfigs,validTune,validLevels} from './configs.js'
import {controls} from './controls.js'
import {MODES,racePace,eventRecord,saveEventRecord} from './events.js'
import {qualityName} from './graphics.js'

export const storageKey='browse-drift-1'
const integer=(n,fallback=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0&&n<=max?n:fallback
const weather=wet=>wet?'wet':'dry'
const key=(mode,track,wet,car)=>[mode,track,weather(wet),car].join('/')
export const personal=(u,track=u.track,wet=u.wet)=>u.vehicleBests[key(u.mode,track,wet,u.car)]??null
export const badges=[
  {name:'Пилот 01',color:'#ffffff',cost:0},
  {name:'Неоновый ток',color:'#49ecfc',cost:1000},
  {name:'Ультрафиолет',color:'#cf9aff',cost:2500},
  {name:'Чистое золото',color:'#ffca54',cost:5000},
  {name:'Мастер заноса',color:'#ff805e',goal:'1000 очков за заезд',earned:u=>Math.max(...u.scores,...u.wetScores)>=1000},
  {name:'Кольцевик',color:'#8ff2c7',goal:'Финиш в гонке',earned:u=>!!u.eventRecords.race},
  {name:'Штурман',color:'#efab76',goal:'Финиш в ралли',earned:u=>!!u.eventRecords.rally}
]
export function unlocked(u,i){
  return i===0||u.owned.includes(i)||!!badges[i]?.earned?.(u)
}
export function equip(u,i){
  if(!badges[i])return false
  if(!unlocked(u,i)){
    const cost=badges[i].cost
    if(!cost||u.credits<cost)return false
    u.credits-=cost
    u.owned.push(i)
  }
  u.badge=i
  return true
}
export function rememberMode(u,mode){
  u.choices[u.mode]={car:u.car,track:u.track}
  const choice=u.choices[mode]??MODES[mode]
  Object.assign(u,{mode,car:choice.car,track:choice.track})
}
export function savePersonal(u,value,wet){
  const before=personal(u,u.track,wet)
  if(!Number.isFinite(value)||value<=0||before!==null&&(u.mode==='drift'?value<=before:value>=before))return false
  u.vehicleBests[key(u.mode,u.track,wet,u.car)]=value
  return true
}
export function profile(data){
  const raw=data??{}
  const carId=id=>integer(id,0,cars.length-1)
  const trackId=id=>integer(id,0,tracks.length-1)
  const scores=arr=>tracks.map((_,i)=>integer(arr?.[i]))
  const u={
    credits:integer(raw.credits,3000),xp:integer(raw.xp),car:carId(raw.car),track:trackId(raw.track),
    mode:typeof raw.mode==='string'&&Object.hasOwn(MODES,raw.mode)?raw.mode:'drift',
    racePace:typeof raw.racePace==='string'?racePace(raw.racePace):'club',
    quality:typeof raw.quality==='string'?qualityName(raw.quality):'standard',
    wet:raw.wet===true,dayCycle:raw.dayCycle===true,view:integer(raw.view,0,3),
    sound:raw.sound!==false,mix:{engine:80,road:65,effects:75,ui:55},
    levels:cars.map((_,i)=>upgrades.map((_,j)=>integer(raw.levels?.[i]?.[j],0,3))),
    tunes:cars.map((s,i)=>normalize(s,raw.tunes?.[i])),
    styles:cars.map((s,i)=>appearance(s,raw.styles?.[i])),
    configs:sanitizeAllConfigs(cars,raw.configs),
    controls:controls(raw.controls),scores:scores(raw.scores),wetScores:scores(raw.wetScores),
    choices:{},eventRecords:{},vehicleBests:{},badge:0,
    owned:badges.flatMap((b,i)=>b.cost&&Array.isArray(raw.owned)&&raw.owned.includes(i)?[i]:[])
  }
  for(const bus of Object.keys(u.mix))u.mix[bus]=integer(raw.mix?.[bus],u.mix[bus],100)
  for(const mode of Object.keys(MODES)){
    const choice=raw.choices?.[mode]
    if(choice&&carId(choice.car)===choice.car&&trackId(choice.track)===choice.track)
      u.choices[mode]={car:choice.car,track:choice.track}
    for(const {id} of tracks)for(const wet of [false,true]){
      if(mode!=='drift')saveEventRecord(u.eventRecords,mode,id,wet,eventRecord(raw.eventRecords,mode,id,wet))
      for(let i=0;i<cars.length;i++){
        const k=key(mode,id,wet,i),v=raw.vehicleBests?.[k]
        if(Number.isFinite(v)&&v>0&&v<=Number.MAX_SAFE_INTEGER)u.vehicleBests[k]=v
      }
    }
  }
  const i=integer(raw.badge,0,badges.length-1)
  if(unlocked(u,i))u.badge=i
  return u
}
export function backup(u){
  return JSON.stringify({game:'Browse Drift',version:1,profile:u},null,2)
}
export function restore(text){
  const file=JSON.parse(text),u=file?.profile
  if(file?.game!=='Browse Drift'||file.version!==1||!u||
    integer(u.credits)!==u.credits||integer(u.xp)!==u.xp||typeof u.mode!=='string'||!Object.hasOwn(MODES,u.mode)||
    !['styles','levels','tunes','configs','scores','wetScores'].every(name=>Array.isArray(u[name]))||
    !u.controls||!u.vehicleBests||!u.eventRecords)throw Error('Неизвестный формат профиля')
  const clean=profile(u)
  if(clean.car!==u.car||clean.track!==u.track||
    !cars.every((spec,i)=>validTune(spec,u.tunes[i])&&validLevels(u.levels[i])&&u.styles[i]&&
      Array.isArray(u.configs[i])&&u.configs[i].length===clean.configs[i].length)||
    !tracks.every(({id})=>u.scores[id]===clean.scores[id]&&u.wetScores[id]===clean.wetScores[id]))
    throw Error('Неполный профиль')
  return clean
}
