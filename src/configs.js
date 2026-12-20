import {fields,normalize,stock,gearLimits} from './tuning.js'
import {appearance} from './appearance.js'

export const MAX_CONFIGS=8
export const CONFIG_NAME_MIN=2
export const CONFIG_NAME_MAX=24
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k)
const plainObject=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)

export function configName(value,existing=[]){
  if(typeof value!=='string')return {ok:false,error:'Имя должно быть текстом'}
  const name=value.normalize('NFC').trim().replace(/\s+/gu,' ')
  if([...name].length<CONFIG_NAME_MIN||[...name].length>CONFIG_NAME_MAX)return {ok:false,error:`Имя должно содержать ${CONFIG_NAME_MIN}–${CONFIG_NAME_MAX} символов`}
  if(!/^[\p{L}\p{N} _()\-]+$/u.test(name))return {ok:false,error:'Используй буквы, цифры, пробел, скобки и дефис'}
  if(existing.some(item=>String(item.name).normalize('NFC').trim().toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru'))){
    return {ok:false,error:'Конфигурация с таким именем уже есть'}
  }
  return {ok:true,name}
}

export function validTune(spec,tune){
  if(!plainObject(tune))return false
  const defaults=stock(spec)
  for(const [key,, ,min,max] of fields){
    // The first garage release saved 28 controls without tyres, aero or AWD split.
    if(!own(tune,key)){
      if(['frontTorque','compound','wingAngle'].includes(key))continue
      return false
    }
    const values=tune[key]
    if(!Array.isArray(values)||values.length!==defaults[key].length)return false
    if(values.some(value=>!Number.isFinite(value)||value<min||value>max))return false
    if(key==='compound'&&!Number.isInteger(values[0]))return false
  }
  for(let i=0;i<6;i++){
    const [min,max]=gearLimits(tune.ratios,i)
    if(tune.ratios[i]<min||tune.ratios[i]>max)return false
  }
  return true
}

export function validLevels(levels){
  return Array.isArray(levels)&&levels.length===3&&levels.every(value=>Number.isInteger(value)&&value>=0&&value<=3)
}

export function validConfig(spec,value){
  return plainObject(value)&&typeof value.id==='string'&&/^cfg-[a-z0-9-]{4,72}$/i.test(value.id)&&
    configName(value.name).ok&&validTune(spec,value.tune)&&validLevels(value.levels)
}

export function sanitizeConfigs(spec,values){
  if(!Array.isArray(values))return []
  const result=[],ids=new Set(),names=new Set()
  for(const value of values){
    if(result.length>=MAX_CONFIGS)break
    if(!validConfig(spec,value)||ids.has(value.id))continue
    const name=value.name.normalize('NFC').trim().replace(/\s+/gu,' '),folded=name.toLocaleLowerCase('ru')
    if(names.has(folded))continue
    ids.add(value.id);names.add(folded)
    result.push({id:value.id,name,tune:normalize(spec,value.tune),levels:[...value.levels],style:appearance(spec,value.style)})
  }
  return result
}

export function sanitizeAllConfigs(cars,values){
  return cars.map((spec,index)=>sanitizeConfigs(spec,Array.isArray(values?.[index])?values[index]:[]))
}

export function createConfig(spec,name,tune,levels,id=`cfg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`,style){
  const clean=configName(name)
  if(!clean.ok)throw new TypeError(clean.error)
  if(!validTune(spec,tune))throw new TypeError('Настройки машины повреждены')
  if(!validLevels(levels))throw new TypeError('Уровни улучшений повреждены')
  const item={id,name:clean.name,tune:normalize(spec,tune),levels:[...levels],style:appearance(spec,style)}
  if(!validConfig(spec,item))throw new TypeError('Конфигурация повреждена')
  return item
}
