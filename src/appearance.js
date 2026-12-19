// The same compact, validated choices are used for saves and WebSocket handshakes.
export const styleLimits={finish:3,vinyl:7,roof:2,hood:2,kit:3,wing:3,exhaust:2,rim:5,lettering:2,tint:3,lamps:3,glow:2,banner:2}
const rims=['#424453','#424453','#a48960','#c1a326','#8062a6','#43888a','#44474e','#ddd4c2','#f1e7d3','#c1b58d','#363e42','#a2adb8']
const numbers=['13','36','08','02','06','16','27','41','63','18','54','11']
const accents={6:'#ededdb',7:'#f3b84d',8:'#f6f0dc',9:'#ffcb48',10:'#efeee1',11:'#ec573b'}
export function appearance(spec,raw){
  const id=spec.styleId??0
  const colors={paint:spec.paint,accent:accents[id]??'#ff4121',wheelColor:rims[id]??rims[0],caliper:'#e62613'}
  const result={}
  for(const [key,fallback] of Object.entries(colors)){
    const value=raw?.[key]
    result[key]=typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value)?value.toLowerCase():fallback
  }
  for(const [key,max] of Object.entries(styleLimits)){
    const v=raw?.[key]
    result[key]=Number.isInteger(v)&&v>=0&&v<=max?v:key==='banner'&&spec.discipline?1:0
  }
  for(const [front,back] of Object.entries(rearKeys)){
    const value=raw?.[back]
    const valid=front==='rim'?Number.isInteger(value)&&value>=0&&value<=styleLimits.rim:typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value)
    result[back]=valid?(front==='rim'?value:value.toLowerCase()):result[front]
  }
  result.number=typeof raw?.number==='string'&&/^[0-9]{1,3}$/.test(raw.number)?raw.number:numbers[id]??'01'
  return result
}
const rearKeys={rim:'rearRim',wheelColor:'rearColor',caliper:'rearCaliper'}
export function axleStyle(style,axle){
  return axle===2?{...style,rim:style.rearRim,wheelColor:style.rearColor,caliper:style.rearCaliper}:style
}
export function changeStyle(style,key,value,axle){
  const back=rearKeys[key]
  if(back&&axle===2)return {...style,[back]:value}
  if(back&&axle===0)return {...style,[key]:value,[back]:value}
  return {...style,[key]:value}
}
export const themes=[
  {name:'Токио',paint:'#793cbd',accent:'#38f2e4',wheelColor:'#f6f7fa',caliper:'#e83575',vinyl:4,kit:2,rim:3,wing:2,exhaust:1,tint:2,glow:2,lamps:1,hood:1,banner:2},
  {name:'Ралли',paint:'#fcf2da',accent:'#ef3926',wheelColor:'#cf9c48',caliper:'#e62613',vinyl:3,kit:1,wing:1,exhaust:2,rim:2,lettering:1,lamps:2,roof:2},
  {name:'Стелс',paint:'#383c44',accent:'#edfa40',wheelColor:'#252933',caliper:'#d3fb4d',vinyl:6,finish:1,kit:3,rim:5,wing:3,exhaust:1,tint:3,roof:1,hood:1,glow:1,lamps:1,banner:1}
]
export function wingDimensions(spec,style){
  const b=spec.body||{},high=b.hatch
  if(style?.wing===1)return [1.73,high?1.39:0.94]
  if(style?.wing===2)return [1.98,high?1.58:1.32]
  if(style?.wing===3)return [2.05,high?1.68:1.44]
  return [b.span??1.93,b.wingHeight??1.18]
}
