import {cars} from './data.js'
import {fields,tabs,normalize,preset,stock,gearLimits,compounds,wingAero} from './tuning.js'
import {gearChart} from './gear-chart.js'
import {MAX_CONFIGS,configName,createConfig,sanitizeAllConfigs} from './configs.js'
import './garage.css'
import {appearance,themes,changeStyle} from './appearance.js'
import {studioMarkup,studioViews} from './studio.js'

const escapeHTML=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))

const profiles=[['stock','Завод'],['flow','Дрифт'],['grip','Сцепление']]
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const format=n=>String(n).replace('.',',')
const axleNames=['Передняя ось','Задняя ось']
const singleNames={finalDrive:'Передаточное число',steerLimit:'В каждую сторону',steerSpeed:'От заводской',caster:'Передняя ось',bias:'На переднюю ось',handPower:'На заднюю ось',frontTorque:'Передняя / задняя ось',wingAngle:'От заводского угла'}
const details=['Кузов','Мотор','Салон','Подвеска']
export class Garage{
  constructor(el,world,user,button,icons,persist=()=>true){
    Object.assign(this,{el,world,user,button,icons,persist})
    el.addEventListener('input',e=>{
      if(e.target.id==='raceNumber'){
        e.target.value=e.target.value.replace(/\D/g,'').slice(0,3)
        if(e.target.value)this.setLook('number',e.target.value,false)
        return
      }
      const {key,axle}=e.target.dataset
      if(e.target.dataset.configName!==undefined){
        this.configMessage=''
        this.configNameValue=e.target.value
        this.updateConfigForm()
        return
      }
      if(!key)return
      this.draft[key][+axle]=+e.target.value
      this.refresh(key)
    })
    el.addEventListener('change',e=>{
      if(e.target.dataset.color)this.setLook(e.target.dataset.color,e.target.value)
      if(e.target.id==='raceNumber')e.target.value=this.look.number
    })
    el.addEventListener('focusin',e=>{
      if(e.target.dataset.key)this.hint(e.target.dataset.key)
    })
    el.addEventListener('pointerover',e=>{
      const field=e.target.closest('fieldset')
      if(field?.dataset.group)this.hint(field.dataset.group)
    })
    const move=e=>{
      if(!el.hasPointerCapture(e.pointerId))return
      if(this.world.wheelView)this.setView(1)
      if(this.world.detailView)this.setDetail(0)
      this.el.querySelector('.studio-views [aria-pressed=true]')?.setAttribute('aria-pressed','false')
      this.world.angle-=e.movementX*0.008
      this.world.preview()
    }
    el.addEventListener('pointerdown',e=>{
      if(e.target===el)el.setPointerCapture(e.pointerId)
    })
    el.addEventListener('pointermove',move)
  }
  open(){
    this.el.hidden=false
    this.drafts=cars.map((s,i)=>normalize(s,this.user.tunes[i]))
    this.looks=cars.map((s,i)=>appearance(s,this.user.styles[i]))
    this.studio=false
    this.styleTab=0
    this.draftLevels=cars.map((_,i)=>[...(this.user.levels?.[i]||[0,0,0])])
    this.user.configs=sanitizeAllConfigs(cars,this.user.configs)
    this.tab=0
    this.configOpen=false
    this.pending=null
    this.configNameValue=''
    this.configMessage=''
    this.choose(this.user.car)
  }
  resetAxle(){
    const l=this.look
    this.axle=l.rim!==l.rearRim||l.wheelColor!==l.rearColor||l.caliper!==l.rearCaliper?1:0
  }
  get draft(){return this.drafts[this.index]}
  get look(){return this.looks[this.index]}
  setView(index){
    this.world.wheelView=index===3?(this.axle===2?2:1):0
    this.world.angle=[.70,Math.PI/2,2.52,1.30][index]
    this.world.preview()
    this.el.querySelectorAll('.studio-views button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
  }
  setDetail(index){
    if(!details[index]||this.studio||this.configOpen)return
    this.world.detailView=index
    this.el.querySelectorAll('.detail-views button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
    this.world.preview()
  }
  setLook(key,value,render=true){
    const data=key?changeStyle(this.look,key,value,this.axle):value
    this.looks[this.index]=appearance(cars[this.index],data)
    if(['wing','exhaust'].includes(key))this.setView(2)
    if(key==='kit')this.setView(0)
    this.world.select(this.index,this.look)
    if(render)this.render()
    else this.refresh('height')
  }
  handleStudio(cmd,n,value){
    if(cmd==='axleView'){
      this.axle=+n
      this.setView(3)
      this.render()
      return
    }
    if(cmd==='lookView'){this.setView(+n);return}
    if(cmd==='look'){this.setLook(n,value.startsWith('#')?value:+value);return}
    if(cmd==='theme'){
      this.world.wheelView=false
      this.world.angle=1.04
      this.setLook(null,{...themes[n],number:this.look.number})
      return
    }
    if(cmd==='factoryLook'){this.setLook(null,{});return}
    if(cmd==='studio'){
      this.world.detailView=0
      this.configOpen=false
      this.studio=!this.studio
    }
    if(cmd==='studioTab'){
      this.styleTab=+n
      this.el.querySelector('.studio-content').scrollTop=0
    }
    this.world.wheelView=false
    this.render()
    if(this.studio)this.setView([0,1,0,3,0][this.styleTab])
  }
  choose(index){
    this.pending=null
    this.configNameValue=this.configMessage=''
    this.index=(index+cars.length)%cars.length
    this.resetAxle()
    this.world.wheelView=false
    this.world.detailView=0
    this.world.select(this.index,this.look)
    this.world.angle=1.04
    this.render()
  }
  finish(save){
    if(save){
      this.user.car=this.index
      this.user.tunes=this.drafts
      this.user.styles=this.looks
      this.user.levels=this.draftLevels.map(levels=>[...levels])
    }
    this.el.hidden=true
    this.world.wheelView=false
    this.world.detailView=0
    this.world.select(this.user.car,this.user.styles[this.user.car])
    this.world.angle=0.93
    this.world.pose(this.user.car,this.user.tunes[this.user.car])
  }
  dismissConfigs(){
    if(this.studio){this.handleStudio('studio');return true}
    if(!this.configOpen)return false
    this.configOpen=false
    this.pending=null
    this.configMessage=''
    this.render()
    return true
  }
  field([key,label,unit,min,max,step]){
    const value=this.draft[key]
    if(!value.length)return ''
    if(key==='compound')return '<fieldset data-group="compound"><legend>'+label+'</legend><div class="rubber-grid">'+
      compounds.map((c,i)=>'<label><input type="radio" name="compound" data-key="compound" data-axle="0" value="'+i+'"'+
        (i===value[0]?' checked':'')+'><span>'+c.name+'</span></label>').join('')+
      '</div><div class="rubber-info" aria-live="polite"></div></fieldset>'
    const drive=cars[this.index].drive??'RWD'
    const driven=drive==='AWD'?'Ведущие оси':drive==='FWD'?'Передняя ось':'Задняя ось'
    return '<fieldset data-group="'+key+'"><legend>'+label+' <span>'+unit+'</span></legend><div class="pairs">'+value.map((n,a)=>{
      const name=key==='ratios'?(a+1)+'-я передача':key==='lock'||key==='coast'?driven:singleNames[key]||axleNames[a]
      const title=label+' · '+name
      return '<label><span>'+name+'</span><output id="'+key+a+'"></output><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+n+'" aria-label="'+title+'" data-key="'+key+'" data-axle="'+a+'"></label>'
    }).join('')+'</div></fieldset>'
  }
  render(){
    const b=this.button,i=this.icons,s=cars[this.index],tab=tabs[this.tab]
    const scroll=this.el.querySelector('.studio-content')?.scrollTop||0
    this.el.innerHTML='<section class="bench"><div class="heading"><h2><i>///</i> Гараж</h2>'+b('cancel',i.x,'square','Выйти без сохранения')+'</div>'+
      '<div class="profiles">'+profiles.map(([key,label])=>b('preset-'+key,label,'','Применить профиль «'+label+'»')).join('')+'</div>'+
      '<div class="bench-modes">'+b('studio',this.studio?'← К настройкам':'Внешний вид','','','aria-pressed="'+this.studio+'"')+
      '<div class="garage-config-head">'+b('cfgpanel',this.configOpen?'← К настройкам':'Мои конфигурации','config-toggle')+'<span>'+this.configsForCar().length+' / '+MAX_CONFIGS+'</span></div></div>'+
      (this.studio?studioMarkup(this.look,this.styleTab,b,this.axle):'')+
      (this.configOpen?this.configPanel():'')+
      (!this.studio&&!this.configOpen?'<div class="detail-views" aria-label="Осмотр автомобиля">'+details.map((label,j)=>
        b('detail-'+j,label,'','','aria-pressed="'+(j===(this.world.detailView??0))+'"')).join('')+'</div>':'')+
      '<div class="group-tabs">'+tabs.map(([name],n)=>b('tab-'+n,name,this.tab===n?'selected':'')).join('')+'</div>'+
      '<div class="fields">'+tab[1].map(c=>this.field(c)).join('')+
      (this.tab===5?'<div class="aero-report"><span>При 150 км/ч</span><output id="aeroEstimate"></output></div>':'')+
      (this.tab===3?'<div id="gearPlot"></div>':'')+
      (this.tab===2?'<div class="diff-sketch"><span></span><i></i><strong id="diffstate"></strong></div>':'')+
      '<div id="advice"></div></div><div class="bench-bottom"><div id="unsaved"></div><div>'+
      b('apply','Сохранить','save-set')+b('testdrive','На трассу '+i.go,'hot')+'</div></div></section>'+
      '<div class="bay-head"><div><small>Автомобиль '+String(this.index+1).padStart(2,'0')+' / '+String(cars.length).padStart(2,'0')+'</small><h3>'+s.name+'</h3><span>'+s.engine+'　/　'+Math.round(s.hp*(1+0.12*this.draftLevels[this.index][0]))+' Л.С.　/　'+s.mass+' КГ　/　'+(s.drive??'RWD')+'</span></div>'+
      b('gprev',i.left,'square','Предыдущая машина')+b('gnext',i.right,'square','Следующая машина')+'</div>'+
      '<div class="bay-foot"><div><small>Мышь · Вращение</small><span><kbd>W</kbd> Послушать двигатель</span></div>'+b('parts',i.bag+' Магазин','save-set','Сохранить и открыть магазин')+'</div>'
    if(this.studio){
      this.el.insertAdjacentHTML('beforeend',studioViews(b))
      this.el.querySelector('.studio-content').scrollTop=scroll
      const current=this.world.wheelView?3:[.70,Math.PI/2,2.52].indexOf(this.world.angle)
      this.el.querySelector('[data-act="lookView-'+current+'"]')?.setAttribute('aria-pressed','true')
    }
    this.refresh(tab[1][0][0])
  }
  configsForCar(){return this.user.configs?.[this.index]||[]}
  configPanel(){
    const b=this.button,items=this.configsForCar()
    const list=items.length?items.map((item,index)=>{
      const active=equal(this.draft,item.tune)&&equal(this.draftLevels[this.index],item.levels)&&equal(this.look,item.style)
      const pending=this.pending?.index===index?this.pending.cmd:''
      const summary='<div class="config-entry-info"><b><i class="config-paint" style="background:'+item.style.paint+'"></i>'+escapeHTML(item.name)+'</b><small>'+Math.round(cars[this.index].hp*(1+0.12*item.levels[0]))+' л.с.　·　'+item.tune.lock[0]+'% LSD　·　ГП '+format(item.tune.finalDrive[0])+'</small></div>'
      const buttons=pending?
        b('cfgcancel','Отмена','config-action')+
        (pending==='delete'?b('cfgconfirm-'+index,'Да, удалить','config-action danger'):b('cfgsave-'+index,'Да, заменить','config-action danger')):
        b('cfgload-'+index,active?'Выбрано':'Загрузить','config-action '+(active?'active':''))+
        b('cfgsave-'+index,'Заменить','config-action')+
        b('cfgdelete-'+index,'Удалить','config-action danger')
      return '<div class="config-entry" data-config-entry="'+index+'">'+summary+'<div class="config-actions">'+buttons+'</div></div>'
    }).join(''):'<p class="config-empty">Нет сохранённых наборов для '+cars[this.index].name+'</p>'
    const valid=configName(this.configNameValue,items)
    return '<section class="configs-panel" aria-label="Конфигурации автомобиля"><div class="configs-list">'+list+'</div>'+
      '<div class="config-create"><label for="configName">Название</label><input id="configName" type="text" maxlength="48" autocomplete="off" placeholder="Например, Перевал на второй" value="'+escapeHTML(this.configNameValue)+'" data-config-name="true" aria-describedby="configStatus">'+
      b('cfgnew','Сохранить набор','config-action config-create-button', 'Сохранить текущие настройки',!valid.ok||items.length>=MAX_CONFIGS?'disabled':'')+'</div>'+
      '<div id="configStatus" class="config-status" aria-live="polite">'+escapeHTML(this.configMessage||(!valid.ok&&this.configNameValue.trim()?valid.error:items.length>=MAX_CONFIGS?'Достигнут лимит конфигураций':'В набор входят настройки, улучшения и внешний вид'))+'</div></section>'
  }
  updateConfigForm(){
    const input=this.el.querySelector('[data-config-name]'),button=this.el.querySelector('[data-act="cfgnew"]'),status=this.el.querySelector('#configStatus')
    if(!input||!button||!status)return
    const check=configName(this.configNameValue,this.configsForCar())
    button.disabled=!check.ok||this.configsForCar().length>=MAX_CONFIGS
    status.textContent=this.configMessage||(!check.ok&&this.configNameValue.trim()?check.error:this.configsForCar().length>=MAX_CONFIGS?'Достигнут лимит конфигураций':'В набор входят настройки, улучшения и внешний вид')
  }
  hint(key){
    if(key==='compound')key='wingAngle'
    const text=fields.find(c=>c[0]===key)[6]
    this.el.querySelector('#advice').textContent=text
  }
  refresh(key){
    const s=cars[this.index],base=stock(s)
    this.el.querySelectorAll('input[type="range"][data-key]').forEach(slider=>{
      const {key:k,axle:a}=slider.dataset,n=this.draft[k][a]
      if(k==='ratios'){
        const [min,max]=gearLimits(this.draft.ratios,+a)
        slider.min=min
        slider.max=max
        slider.value=n
        slider.disabled=min===max
      }
      const out=this.el.querySelector('#'+k+a)
      out.textContent=k==='frontTorque'?n+' / '+(100-n):format(n)
      if(k==='frontTorque')slider.setAttribute('aria-valuetext',n+'% спереди, '+(100-n)+'% сзади')
      out.classList.toggle('changed',n!==base[k][a])
      const pct=value=>(value-slider.min)/Math.max(0.01,slider.max-slider.min)*100+'%'
      slider.style.setProperty('--pos',pct(n))
      slider.style.setProperty('--base',base[k][a]>=+slider.min&&base[k][a]<=+slider.max?pct(base[k][a]):'110%')
    })
    for(const [name] of profiles)this.el.querySelector('[data-act="preset-'+name+'"]').classList.toggle('active',equal(this.draft,preset(s,name)))
    const changed=this.drafts.filter((v,j)=>!equal(v,normalize(cars[j],this.user.tunes[j]))||!equal(this.draftLevels[j],this.user.levels[j])||!equal(this.looks[j],this.user.styles[j])).length
    this.el.querySelector('#unsaved').textContent=changed?'Несохранённые настройки · '+changed+' из '+cars.length:this.studio?'Внешний вид сохраняется вместе с настройками':'Белая метка на шкале — заводское значение'
    this.hint(key)
    if(this.tab===2){
      const lock=this.draft.lock[0]
      const coast=this.draft.coast[0]
      this.el.querySelector('#diffstate').textContent=!lock&&!coast?'Открытый':lock===100&&coast===100?'Полная блокировка':'Тяга '+lock+'% · Сброс '+coast+'%'
      this.el.querySelector('.diff-sketch').style.setProperty('--lock',lock+'%')
    }
    if(this.tab===3)this.el.querySelector('#gearPlot').innerHTML=gearChart(s,this.draft.ratios,this.draft.finalDrive[0])
    if(this.tab===5){
      this.el.querySelector('.rubber-info').textContent=compounds[this.draft.compound[0]].hint
      const {wingForce,wingDrag}=wingAero(this.draft.wingAngle[0])
      const force=k=>Math.round(k*(150/3.6)**2)
      this.el.querySelector('#aeroEstimate').textContent='Прижим +'+force(wingForce)+' Н · Сопротивление +'+force(wingDrag)+' Н'
    }
    this.world.pose(this.index,this.draft,true)
  }
  saveConfigs(next,message){
    const previous=this.user.configs[this.index]
    this.user.configs[this.index]=next
    let ok=false
    try{ok=this.persist()}finally{
      if(!ok)this.user.configs[this.index]=previous
    }
    this.configMessage=ok?message:'Не удалось сохранить. Проверьте доступ к хранилищу браузера.'
    if(ok)this.configNameValue=''
  }
  handleConfigs(cmd,n){
    const items=this.configsForCar(),index=Number(n),item=items[index]
    const pending=this.pending
    this.pending=null
    this.configMessage=''
    const snapshot=(name,id)=>createConfig(cars[this.index],name,this.draft,this.draftLevels[this.index],id,this.look)
    if(cmd==='cfgpanel'){
      this.studio=false
      this.world.wheelView=false
      this.world.detailView=0
      this.configOpen=!this.configOpen
    }else if(cmd==='cfgnew'){
      const check=configName(this.configNameValue,items)
      if(!check.ok||items.length>=MAX_CONFIGS)this.configMessage=check.error||'Достигнут лимит конфигураций'
      else this.saveConfigs([...items,snapshot(check.name)],'Конфигурация сохранена')
    }else if(item&&cmd==='cfgload'){
      this.drafts[this.index]=normalize(cars[this.index],item.tune)
      this.draftLevels[this.index]=[...item.levels]
      this.looks[this.index]={...item.style}
      this.resetAxle()
      this.world.select(this.index,this.look)
      this.configMessage='Набор загружен. Нажмите «Сохранить» или «На трассу».'
    }else if(item&&cmd==='cfgdelete'){
      this.pending={index,cmd:'delete'}
    }else if(item&&cmd==='cfgconfirm'&&pending?.cmd==='delete'&&pending.index===index){
      this.saveConfigs(items.filter((_,i)=>i!==index),'Конфигурация удалена')
    }else if(item&&cmd==='cfgsave'){
      if(pending?.cmd==='replace'&&pending.index===index){
        this.saveConfigs(items.with(index,snapshot(item.name,item.id)),'Конфигурация обновлена')
      }else this.pending={index,cmd:'replace'}
    }
    this.render()
    if(this.configOpen&&cmd==='cfgpanel')this.el.querySelector('#configName').focus()
    if(this.pending)this.el.querySelector('[data-config-entry="'+index+'"]').scrollIntoView({block:'nearest'})
  }
  handle(cmd,n){
    if(cmd.startsWith('cfg')){this.handleConfigs(cmd,n);return}
    if(cmd==='gprev'||cmd==='gnext')this.choose(this.index+(cmd==='gprev'?-1:1))
    if(cmd==='tab'){this.tab=+n;this.render()}
    if(cmd==='preset'){this.drafts[this.index]=preset(cars[this.index],n);this.render()}
  }
}
