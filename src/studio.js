import {rimNames} from './rims.js'
import {themes,axleStyle} from './appearance.js'
import './studio.css'

const palette=['#f6f5eb','#a3acb9','#505466','#16171f','#77422d','#c69855','#ffdc2f','#ff6b22','#e6253f','#fc69aa','#a268ff','#4847cc','#2681f1','#42dfed','#13be95','#a6e23a']
const tabs=['Краска','Винил','Кузов','Диски','Свет']
const choices={
  finish:['Глянец','Матовая','Металлик','Хром'],
  vinyl:['Заводской','Без винила','Импульс','Ралли','Волна','Шахматы','Контур','Солнце'],
  hood:['В цвет','Карбон','Акцент'],
  roof:['Заводская','Чёрная','Акцент'],
  banner:['Заводская','Без полосы','Номер'],
  kit:['Заводской','Street','Track','Extreme'],
  wing:['Заводское','Лип','GT','Двойное'],
  exhaust:['Двойной','Четыре трубы','Центральный'],
  rim:rimNames,
  lettering:['Без надписи','Белая','Акцент'],
  tint:['Заводская','Лёгкая','Средняя','Тёмная'],
  lamps:['Тёплый','Ледяной','Янтарный','Лиловый'],
  glow:['Выкл.','Мягкая','Яркая']
}
export function studioMarkup(style,tab,button,axle=0){
  if(tab===3)style=axleStyle(style,axle)
  const btn=(act,text,active,cls='')=>button(act,text,cls,'','aria-pressed="'+active+'"')
  function options(key,title){
    const labels=choices[key],columns=labels.length%3===0?3:labels.length===8?4:2
    return '<fieldset><legend>'+title+'</legend><div class="studio-options" style="--cols:'+columns+'">'+
      labels.map((name,i)=>btn('look-'+key+'-'+i,name,style[key]===i)).join('')+'</div></fieldset>'
  }
  function swatches(key,label){
    return '<fieldset><legend>'+label+' <span>'+style[key].toUpperCase()+'</span></legend><div class="paints">'+
      palette.map((color,i)=>button('look-'+key+'-'+color,'','paint-chip',label+' '+color,'style="--color:'+color+'" aria-pressed="'+(style[key]===color)+'"')).join('')+
      '<label class="picker" title="Выбрать свой оттенок">+<input type="color" value="'+style[key]+'" data-color="'+key+'" aria-label="Свой цвет · '+label+'"></label></div></fieldset>'
  }
  const contents=[
    ()=>swatches('paint','Кузов')+options('finish','Покрытие')+options('hood','Капот')+options('roof','Крыша'),
    ()=>options('vinyl','Рисунок на дверях')+swatches('accent','Акцент и подсветка')+
      '<label class="race-no">Стартовый номер<input type="text" inputmode="numeric" id="raceNumber" maxlength="3" value="'+style.number+'"></label>'+options('banner','Полоса на лобовом стекле'),
    ()=>options('kit','Обвес')+options('wing','Антикрыло')+options('exhaust','Выхлоп')+options('tint','Тонировка'),
    ()=>'<div class="studio-options wheel-select" style="--cols:3">'+['Все колёса','Передние','Задние'].map((name,i)=>btn('axleView-'+i,name,axle===i)).join('')+'</div>'+options('rim','Рисунок дисков')+swatches('wheelColor','Покраска дисков')+swatches('caliper','Суппорты')+options('lettering','Надпись на всех шинах'),
    ()=>options('lamps','Цвет фар')+options('glow','Подсветка днища')+swatches('accent','Акцент и подсветка')+
      '<p>Цвет акцента общий для подсветки, винила и деталей обвеса.</p>'
  ]
  return '<div class="style-tabs">'+tabs.map((name,i)=>btn('studioTab-'+i,name,tab===i)).join('')+'</div>'+
    '<div class="studio-content"><div class="style-presets">'+themes.map((v,i)=>button('theme-'+i,v.name,'','Применить стиль «'+v.name+'»','style="--color:'+v.paint+'"')).join('')+button('factoryLook','Сброс','factory-look','Вернуть заводской вид')+'</div>'+
    contents[tab]()+'</div>'
}
export function studioViews(b){
  return '<div class="studio-views">'+['Спереди','Сбоку','Сзади','Диск'].map((v,i)=>b('lookView-'+i,v)).join('')+'</div>'
}
