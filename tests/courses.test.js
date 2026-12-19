import test from 'node:test'
import assert from 'node:assert/strict'
import {tracks,cars} from '../src/data.js'
import {Car} from '../src/physics.js'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)
function segmentsCross(a,b,c,d){
  const abC=cross(a,b,c),abD=cross(a,b,d),cdA=cross(c,d,a),cdB=cross(c,d,b)
  return abC*abD < -1e-8 && cdA*cdB < -1e-8
}
function cumulativeDistance(points){
  const result=[0]
  for(let i=1;i<points.length;i++)result.push(result[i-1]+distance(points[i-1],points[i]))
  return result
}
function minRadius(samples){
  let minimum=Infinity
  for(let i=0;i<samples.length;i++){
    const a=samples[(i+samples.length-1)%samples.length],b=samples[i],c=samples[(i+1)%samples.length]
    const ab=distance(a,b),bc=distance(b,c),ca=distance(c,a),area=Math.abs(cross(a,b,c))
    if(area>1e-5)minimum=Math.min(minimum,ab*bc*ca/(2*area))
  }
  return minimum
}
function validateTrackPath(track){
  const points=track.samples,n=points.length,arc=cumulativeDistance(points)
  const length=track.length
  // Compare non-local road sections. Adjacent samples around a normal bend are
  // intentionally close, so only reject overlap after a meaningful road span.
  for(let i=0;i<n;i++){
    const a=points[i],b=points[(i+1)%n]
    for(let j=i+1;j<n;j++){
      const gap=Math.min(arc[j]-arc[i],length-(arc[j]-arc[i]))
      if(gap<track.width*2)continue
      const c=points[j],d=points[(j+1)%n]
      assert.equal(segmentsCross(a,b,c,d),false,`${track.name}: centerline crosses near samples ${i} and ${j}`)
      const centerGap=distance(a,c)
      assert.ok(centerGap>track.width,`${track.name}: separated road sections overlap near samples ${i} and ${j} (${centerGap.toFixed(1)} m)`)
    }
  }
}

test('existing tracks keep their original ids and names',()=>{
  assert.deepEqual(tracks.slice(0,3).map(({id,name})=>[id,name]),[
    [0,'Южное кольцо'],[1,'Порт 09'],[2,'Перевал Аки']
  ])
})

test('new closed tracks keep their intended character and stable ids',()=>{
  assert.deepEqual(tracks.slice(3).map(({id,name,type})=>[id,name,type]),[
    [3,'Аэродром Вектор','Аэродром'],
    [4,'Неон Сити','Городская трасса'],
    [5,'Маяк','Прибрежная дорога'],
    [6,'Северный автодром','Автодром'],
    [7,'Тайга','Лесное ралли'],
    [8,'Кедровый хребет','Горное ралли'],
    [9,'Медный каньон','Пустынное ралли'],
    [10,'Кобальтовый залив','Прибрежный автодром'],
    [11,'Солнечная долина','Скоростной автодром']
  ])
  for(const track of tracks.slice(3)){
    assert.ok(track.length>500,`${track.name}: route is too short`)
    assert.ok(track.width>=(track.surface==='gravel'?10:12),`${track.name}: road is too narrow`)
    assert.ok(track.samples.length>track.length/2-2)
    assert.ok(track.svg.startsWith('M0.0,0.0 '),`${track.name}: start must be (0, 0)`)
    assert.ok(track.samples.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)))
  }
})

test('rally stages have a separate finish, drivable service road and two pronounced crests',()=>{
  for(const track of tracks.filter(t=>t.stage)){
    const {samples,stage,heightAt}=track, spacing=track.length/samples.length
    assert.ok(stage.finishDistance>750&&track.length-stage.finishDistance>90)
    assert.ok(distance(samples[stage.finishIndex],samples[0])>120)
    assert.equal(stage.svg.endsWith('Z'),false)
    const heights=samples.map((_,i)=>heightAt(i))
    assert.ok(Math.max(...heights)-Math.min(...heights)>25)
    assert.ok(heights.every((y,i)=>Math.abs(heightAt(i,1)-y)/spacing<.35),track.name)
    for(const i of stage.crests){
      assert.ok(i<stage.finishIndex)
      assert.ok(2*heightAt(i)>heightAt(i-3)+heightAt(i+3)+.8,track.name)
    }
  }
})

test('new tracks start north on a straight of at least 65 m and stay in the play area',()=>{
  for(const track of tracks.slice(3)){
    let traveled=0,previous=track.samples[0]
    for(let i=1;i<track.samples.length&&traveled<65;i++){
      const current=track.samples[i]
      traveled+=distance(previous,current)
      assert.ok(Math.abs(current.x)<1.5,`${track.name}: start straight bends before 65 m`)
      assert.ok(current.z<previous.z+0.15,`${track.name}: start direction is not north`)
      previous=current
    }
    assert.ok(traveled>=65,`${track.name}: start straight is shorter than 65 m`)
    const xs=track.samples.map(p=>p.x),zs=track.samples.map(p=>p.z)
    assert.ok(Math.min(...xs)>=-320&&Math.max(...xs)<=320,`${track.name}: x bounds exceed play area`)
    assert.ok(Math.min(...zs)>=-260&&Math.max(...zs)<=245,`${track.name}: z bounds exceed play area`)
  }
})

test('track widths, curvature, and non-adjacent road sections remain drivable',()=>{
  for(const track of tracks.slice(3)){
    assert.ok(minRadius(track.samples)>track.width*0.55,
      `${track.name}: centerline has an excessively sharp bend (${minRadius(track.samples).toFixed(1)} m radius)`)
    validateTrackPath(track)
  }
})

test('new tracks can start a short manual test drive without invalid physics',()=>{
  for(const track of tracks.slice(3)){
    const car=new Car(cars[0],track)
    for(let i=0;i<240;i++)car.step({gas:true,left:false,right:false,brake:false,hand:false,clutch:false})
    assert.ok(Number.isFinite(car.x)&&Number.isFinite(car.z)&&Number.isFinite(car.speed),`${track.name}: physics became non-finite`)
    assert.ok(car.speed>0,`${track.name}: car did not launch`)
    assert.ok(car.damage<25,`${track.name}: car hit a boundary while following the opening straight`)
  }
})

test('Маяк keeps its coastline to the east of the whole road',()=>{
  const track=tracks[5]
  const maxX=Math.max(...track.samples.map(p=>p.x))
  assert.ok(maxX<=0.2,'Маяк: route must remain west of x=0')
  assert.equal(track.coastX,maxX+track.width/2+12)
  assert.ok(track.coastX>maxX+track.width/2,'Маяк: coast line intrudes onto the road')
})
