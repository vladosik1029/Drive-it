const curves={
  'Kaito S13':{
    points:[[900,.55],[1500,.68],[2300,.86],[3100,1.02],[3900,1.12],[4700,1.10],[5500,1.03],[6300,.94],[7000,.84],[7600,.70]],
    turbo:true,heat:1.04,cooling:1.03
  },
  'Nord M36':{
    points:[[900,.52],[1500,.66],[2300,.79],[3100,.91],[3900,1.00],[4700,1.06],[5500,1.09],[6300,1.07],[7100,1.00],[8000,.87]],
    turbo:false,heat:.91,cooling:1.1
  },
  'Vandal GT':{
    points:[[900,.66],[1500,.83],[2300,.96],[3100,1.03],[3900,1.05],[4700,1.03],[5500,.98],[6100,.91],[6800,.79]],
    turbo:false,heat:1.08,cooling:.97
  },
  'Rika R2':{
    points:[[900,.44],[1700,.61],[3000,.74],[4100,.86],[5200,.90],[6100,.98],[7100,1.04],[7900,1.01],[8600,.88]],
    turbo:false,heat:.94,cooling:1.09
  },
  'Sora LX':{
    points:[[900,.48],[1500,.59],[2400,.81],[3200,.97],[4100,1.08],[5100,1.04],[5900,.99],[6700,.90],[7400,.76]],
    turbo:true,spool:1.22,heat:1.13,cooling:1.02
  },
  'Boreal W6':{
    points:[[900,.60],[1600,.77],[2400,.91],[3300,.99],[4300,1.04],[5000,1.02],[5700,.99],[6400,.91],[7000,.8]],
    turbo:false,heat:1.01,cooling:.99
  },
  'Kestrel Cup':{
    points:[[900,.52],[1700,.66],[2900,.77],[4000,.89],[5150,.99],[6250,1.05],[7100,1.03],[7900,.91],[8500,.81]],
    turbo:false,heat:1.02,cooling:1.21
  },
  'Taiga RS':{
    points:[[900,.49],[1700,.64],[2500,.88],[3300,1.04],[4250,1.09],[5050,1.05],[5900,.97],[6700,.87],[7500,.74]],
    turbo:true,spool:1.48,heat:1.1,cooling:1.13
  },
  'Volna 1600':{
    points:[[900,.48],[1800,.57],[2800,.73],[3800,.86],[4950,.96],[6100,1.06],[7000,1.04],[7600,.97],[7900,.88]],
    turbo:false,heat:.84,cooling:1.18
  },
  'Fjord T4':{
    points:[[900,.43],[1700,.55],[2500,.82],[3550,1.09],[4200,1.16],[4900,1.10],[5600,.98],[6300,.86],[7000,.71]],
    turbo:true,spool:.98,heat:1.18,cooling:1.16
  },
  'Meridian GT4':{
    points:[[900,.67],[1800,.84],[2700,.96],[3600,1.04],[4650,1.08],[5700,1.06],[6650,1.01],[7250,.93],[7700,.86]],
    turbo:false,heat:1.06,cooling:1.29
  },
  'Lynx P6':{
    points:[[900,.42],[2000,.56],[3200,.68],[4400,.79],[5500,.88],[6550,.93],[7550,1.03],[8380,1.06],[9100,1.03],[9200,.96]],
    turbo:false,heat:1.12,cooling:1.32
  }
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
function envelope(points,rpm){
  if(rpm<=points[0][0])return points[0][1]
  for(let i=1;i<points.length;i++){
    const [x1,y1]=points[i-1],[x2,y2]=points[i]
    if(rpm<=x2)return y1+(y2-y1)*(rpm-x1)/(x2-x1)
  }
  return points.at(-1)[1]
}

const boostAt=rpm=>clamp((rpm-1750)/4200,0,1.08)
// Normalise full-load output to the advertised metric hp at equilibrium boost.
function torqueScale(spec,curve){
  let peak=0
  for(let rpm=900;rpm<=spec.redline;rpm+=25){
    const boost=curve.turbo?boostAt(rpm):0
    peak=Math.max(peak,envelope(curve.points,rpm)*(1+boost*0.23)*rpm/7023.5)
  }
  return spec.hp/peak
}

// Torque is returned in Nm. Call at the fixed 1/480 s simulation tick.
export class Engine{
  constructor(spec){
    this.spec=spec
    this.curve=curves[spec.name]??{points:[[900,.55],[2300,.82],[3900,1],[5500,.98],[spec.redline,.78]],turbo:false,heat:1,cooling:1}
    this.scale=torqueScale(spec,this.curve)
    this.boost=0
    this.temp=88
    this.coolant=1
    this.wear=0
    this.radiatorDamage=0
    this.mechanicalDamage=0
    this.clutchHeat=0
    this.stalled=false
    this.overrev=0
  }
  step(dt,rpm,throttle,speed,level=0){
    if(!Number.isFinite(dt)||dt<=0)return 0
    let remaining=Math.min(dt,0.25),torque=0
    while(remaining>1e-9){
      const h=Math.min(remaining,1/480)
      remaining-=h
      const r=clamp(rpm,0,this.spec.redline+500),gas=this.stalled?0:clamp(throttle,0,1),v=Math.max(0,speed)
      this.overrev=Math.max(0,this.overrev-h)
      const targetBoost=this.curve.turbo?boostAt(r)*gas*clamp(0.35+gas*0.68,0,1):0
      const lag=targetBoost>this.boost?(this.curve.spool??0.76):2.25
      this.boost+=(targetBoost-this.boost)*(1-Math.exp(-h*lag))
      const base=this.scale*envelope(this.curve.points,r)
      const boostFactor=this.curve.turbo?1+this.boost*0.23:1
      const upgrade=1+0.12*clamp(level,0,3)
      const thermal=clamp(1-Math.max(0,this.temp-112)*0.0045,0.58,1)
      torque=gas*base*boostFactor*upgrade*thermal*(1-0.84*this.mechanicalDamage)
      const load=gas*(0.24+0.76*r/Math.max(1,this.spec.redline))
      const excess=Math.max(0,this.temp-88)
      this.coolant=Math.max(0,this.coolant-h*this.radiatorDamage*0.014)
      const heat=load*this.curve.heat*(this.coolant>0.15?1:1.45)
      const airflow=clamp(0.24+v/42,0.24,1.5)*this.curve.cooling
      const cooling=excess*0.073*airflow*(0.12+0.88*this.coolant*(1-this.radiatorDamage))
      this.temp=clamp(this.temp+(heat-cooling)*h*0.72,88,180)
      // Excess temperature permanently degrades output while the motor
      // continues to run under load.
      this.mechanicalDamage=clamp(this.mechanicalDamage+h*Math.max(0,this.temp-132)*load/36000,0,1)
    }
    return torque
  }
  // The rev limiter can cut fuel, but cannot stop a connected axle
  // spinning the motor beyond its safe speed after a downshift.
  backdrive(dt,rpm){
    const excess=rpm/this.spec.redline-1.05
    if(excess<=0)return
    this.overrev=2
    this.mechanicalDamage=Math.min(1,this.mechanicalDamage+dt*(.12+9*excess**2))
  }
  slip(dt,clutchTorqueNm,deltaRadSec){
    if(!Number.isFinite(dt)||dt<=0)return
    const power=Math.abs(clutchTorqueNm*deltaRadSec)
    const h=Math.min(dt,0.25)
    this.clutchHeat=clamp(this.clutchHeat+h*(power/26000-this.clutchHeat*0.13),0,1)
    this.wear=clamp(this.wear+h*Math.max(0,power-2400)/4e7*(1+this.clutchHeat*2.5),0,1)
  }
  impact(speedMs){
    if(!Number.isFinite(speedMs)||speedMs<0)return 0
    const severity=clamp((speedMs-5)/19,0,1)
    const damage=severity*severity*(1-this.radiatorDamage)
    this.radiatorDamage=clamp(this.radiatorDamage+damage,0,1)
    this.coolant=clamp(this.coolant-damage*0.24,0,1)
    const crush=clamp((speedMs-11)/24,0,1)
    this.mechanicalDamage=clamp(this.mechanicalDamage+crush**2*(1-this.mechanicalDamage),0,1)
    return damage
  }
}
