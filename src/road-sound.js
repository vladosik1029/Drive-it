const unit=x=>Math.min(1,Math.max(0,x))

// Gains for rolling noise, loose gravel, spray and the tyre screech samples.
// Only loaded tyres contribute. Rain on the body continues when stationary.
export function roadSound(car){
  const gravel=car.track.surface==='gravel',wet=car.spec.wet
  let contact=0,left=0,right=0,slip=0
  for(const w of car.wheels){
    if(w.detached||w.load<50)continue
    contact+=.25
    slip=Math.max(slip,w.slip)
    if(!wet||gravel)continue
    const water=unit((w.waterDepth||0)/.005)
    if(w.side<0)left=Math.max(left,water)
    else right=Math.max(right,water)
  }
  const speed=unit(car.speed/48)
  const motion=speed**.72*contact
  const slide=unit((slip-.115)*2.65)
  const spray=wet?(gravel?.05:.13)*motion:0
  return {
    rolling:(gravel?.17:.29)*motion,
    grit:gravel?(.41*motion+.18*slide)*(wet?.68:1):0,
    skid:slide*(gravel?.09:wet?.46:1),
    rain:wet?.035:0,
    left:spray+.32*left*unit(speed*1.8),
    right:spray+.32*right*unit(speed*1.8)
  }
}
