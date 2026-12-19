const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const smooth=t=>t*t*(3-2*t)
const AIR=20
const DISC_CAPACITY=5200 // J/°C for the rotor and thermally coupled hub
const TOTAL_PER_SIDE=2720
const HANDBRAKE_PER_REAR=6250

export class Brakes{
  constructor(){
    this.temp=[85,85,85,85]
    this.fade=[1,1,1,1]
  }
  step(dt,speed,wheels,brake,hand,bias=1770/2720){
    const b=clamp(Number.isFinite(brake)?brake:0,0,1)
    const h=clamp(Number.isFinite(hand)?hand:0,0,1.25)
    const frontBias=clamp(Number.isFinite(bias)?bias:1770/2720,0.45,0.8)
    const v=Math.max(0,Number.isFinite(speed)?speed:0)
    const base=TOTAL_PER_SIDE*frontBias
    const rear=TOTAL_PER_SIDE-base
    const torque=[base*b,base*b,rear*b+HANDBRAKE_PER_REAR*h,rear*b+HANDBRAKE_PER_REAR*h]
    const n=Math.max(1,Math.ceil(Math.max(0,dt)/0.01)),sub=Math.max(0,dt)/n
    for(let k=0;k<n;k++)for(let i=0;i<4;i++){
      const omega=Math.abs(Number.isFinite(wheels?.[i]?.omega)?wheels[i].omega:0)
      // Brake work is converted to rotor heat. Airflow cools more quickly as
      // the car gains speed; stationary heat soak still dissipates slowly.
      const work=torque[i]*this.fade[i]*omega
      const airflow=0.11+Math.min(v/34,1.8)
      const cooling=(this.temp[i]-AIR)*(0.0019+0.0013*airflow)
      this.temp[i]=clamp(this.temp[i]+(work/DISC_CAPACITY-cooling)*sub, AIR, 1050)
      const t=clamp((this.temp[i]-430)/(790-430),0,1)
      this.fade[i]=1-0.64*smooth(t)
    }
    return torque.map((t,i)=>Math.max(0,t*this.fade[i]))
  }
}
