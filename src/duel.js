// One server clock and one scoreboard for both seats. Pose flags come from
// the same client-side simulation as casual tandem. This is for friends.
const clamp=n=>Math.min(1,Math.max(0,n))

function quality(p){
  const angle=Math.abs(p[7])
  if(!p[8]||angle<=10||angle>=76)return 0
  return 0.4+0.6*clamp((angle-10)/25)*clamp((76-angle)/21)
}

export function ratings(lead,chase){
  const a=quality(lead),b=quality(chase)
  const dx=lead[0]-chase[0],dz=lead[1]-chase[1]
  // Measure the gap along the leader's velocity, not its sliding body.
  const direction=lead[2]+lead[7]*Math.PI/180
  const behind=dx*Math.sin(direction)-dz*Math.cos(direction)
  const lane=Math.abs(dx*Math.cos(direction)+dz*Math.sin(direction))
  const gap=clamp((behind-2)/2)*clamp((16-behind)/10)*clamp((6-lane)/4)
  const alignment=clamp(1-Math.abs(lead[7]-chase[7])/40)*clamp((Math.cos(lead[2]-chase[2])-.6)/.35)
  const pair=Math.min(a,b)*gap*alignment
  return {lead:10*a,chase:4*b+8*pair,pair:10*pair}
}

export class Duel{
  constructor(){
    this.phase='ready'
    this.left=5
    this.leader=0
    this.points=[0,0]
    this.pair=0
    this.votes=[false,false]
    this.wait=true
  }
  vote(slot){
    if(this.phase!=='finish')return
    this.votes[slot]=true
    if(this.votes.every(Boolean))Object.assign(this,new Duel())
  }
  tick(seats,now){
    if(this.phase==='finish')return
    const active=seats.every(s=>s?.ws&&s.pose&&!s.pose[9]&&now-s.at<=500)
    if(!active){
      this.wait=true
      return
    }
    let dt=this.wait?0:Math.min(.25,Math.max(0,(now-this.last)/1000))
    this.wait=false
    this.last=now
    while(dt>0){
      const step=Math.min(this.left,dt)
      if(this.phase==='run'){
        const chase=1-this.leader
        const r=ratings(seats[this.leader].pose,seats[chase].pose)
        this.points[this.leader]+=step*r.lead
        this.points[chase]+=step*r.chase
        this.pair+=step*r.pair
      }
      dt-=step
      this.left-=step
      if(this.left>1e-8)break
      if(this.phase==='ready'){
        this.phase='run'
        this.left=45
      }else if(!this.leader){
        this.phase='ready'
        this.left=10
        this.leader=1
      }else{
        this.phase='finish'
        this.left=0
        break
      }
    }
  }
  snapshot(){
    return {type:'duel',phase:this.phase,left:Math.ceil(this.left),leader:this.leader,
      wait:this.wait,points:this.points.map(Math.round),pair:Math.round(this.pair),votes:[...this.votes]}
  }
}
