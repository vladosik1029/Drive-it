import './gear-chart.css'

const colors=['#ff4928','#ff9c36','#ffd15d','#64d6a2','#5ab9ff','#ba94ff']
const circumference=2*Math.PI*0.333
let chartId=0
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const speedAt=(rpm,ratio,finalDrive)=>rpm/(ratio*finalDrive)*circumference*60/1000

/** Return a compact SVG chart of engine speed against road speed for six gears. */
export function gearChart(spec,ratios,finalDrive){
  if(!Number.isFinite(spec?.redline)||spec.redline<=0||!Array.isArray(ratios)||ratios.length!==6||!ratios.every(r=>Number.isFinite(r)&&r>0)||!Number.isFinite(finalDrive)||finalDrive<=0){
    throw new TypeError('gearChart expects a redline, six positive gear ratios and a positive final drive')
  }
  const W=580,H=170,left=48,right=563,top=40,bottom=135
  const markerId=`gear-arrow-${++chartId}`
  const vmax=speedAt(spec.redline,ratios[5],finalDrive)
  const x=s=>left+(right-left)*s/vmax
  const y=r=>bottom-(bottom-top)*r/spec.redline
  const rpmLabel=value=>Math.round(value/100)*100
  const speedLabel=value=>Math.round(value)
  const parts=[]
  parts.push(`<div class="gear-chart" role="img" aria-label="График оборотов ${escape(spec.name||'автомобиля')} по шести передачам"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">`)
  parts.push('<title>Обороты двигателя и теоретическая скорость по передачам</title><desc>Цветные линии показывают рост оборотов с набором скорости. Стрелки показывают падение оборотов при переключении вверх.</desc>')
  // Compact key also reports theoretical top speed at the redline per gear.
  for(let i=0;i<6;i++){
    const cx=48+(i%3)*175,cy=13+Math.floor(i/3)*16
    parts.push(`<g class="gear-key" fill="${colors[i]}"><path d="M${cx} ${cy-3}h12" stroke="${colors[i]}" stroke-width="2.5"/><text x="${cx+16}" y="${cy}">${i+1}-я · ${speedLabel(speedAt(spec.redline,ratios[i],finalDrive))} км/ч</text></g>`)
  }
  for(let tick=0;tick<=4;tick++){
    const rpm=spec.redline*tick/4,yy=y(rpm)
    parts.push(`<path class="gear-grid" d="M${left} ${yy}H${right}"/><text class="gear-tick" x="${left-7}" y="${yy+3}" text-anchor="end">${(rpm/1000).toFixed(1)}к</text>`)
  }
  for(let tick=0;tick<=4;tick++){
    const speed=vmax*tick/4,xx=x(speed)
    parts.push(`<path class="gear-grid gear-grid-v" d="M${xx} ${top}V${bottom}"/><text class="gear-tick" x="${xx}" y="${bottom+13}" text-anchor="middle">${speedLabel(speed)}</text>`)
  }
  parts.push(`<path class="gear-axis" d="M${left} ${top}V${bottom}H${right}"/><text class="gear-axis-label" x="${(left+right)/2}" y="${H-3}" text-anchor="middle">СКОРОСТЬ · км/ч</text><text class="gear-axis-label" transform="translate(10 ${(top+bottom)/2}) rotate(-90)" text-anchor="middle">ОБОРОТЫ</text>`)
  for(let i=0;i<6;i++){
    const vEnd=speedAt(spec.redline,ratios[i],finalDrive)
    const xEnd=x(vEnd),yEnd=y(spec.redline)
    parts.push(`<path class="gear-line" stroke="${colors[i]}" d="M${left} ${bottom}L${xEnd.toFixed(2)} ${yEnd}"/>`)
    parts.push(`<circle class="gear-end" cx="${xEnd.toFixed(2)}" cy="${yEnd}" r="2.7" fill="${colors[i]}"><title>${i+1}-я передача · ${speedLabel(vEnd)} км/ч при ${rpmLabel(spec.redline)} об/мин</title></circle>`)
    if(i<5){
      const after=spec.redline*ratios[i+1]/ratios[i],yAfter=y(after),xx=xEnd
      const drop=spec.redline-after
      parts.push(`<path class="gear-shift" stroke="${colors[i]}" d="M${xx} ${top+5}V${yAfter-2}" marker-end="url(#${markerId})"><title>Переключение ${i+1} → ${i+2}, падение ${rpmLabel(drop)} об/мин</title></path>`)
      parts.push(`<circle class="gear-drop" cx="${xx}" cy="${yAfter}" r="1.8" fill="${colors[i+1]}"><title>После переключения: ${rpmLabel(after)} об/мин</title></circle>`)
    }
  }
  parts.push(`<defs><marker id="${markerId}" markerWidth="5" markerHeight="5" refX="2.5" refY="2.5" orient="auto"><path d="M0 0L5 2.5 0 5z" fill="#c7c3ca"/></marker></defs></svg></div>`)
  return parts.join('')
}
