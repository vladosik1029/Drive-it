import * as T from 'three'

// Camera-facing rain layer. Drops are removed when a moving wiper passes them.
export class Windscreen {
  constructor(scene){
    this.canvas=document.createElement('canvas');this.canvas.width=1024;this.canvas.height=512
    this.ctx=this.canvas.getContext('2d');this.texture=new T.CanvasTexture(this.canvas)
    this.texture.colorSpace=T.SRGBColorSpace
    this.texture.generateMipmaps=false;this.texture.minFilter=T.LinearFilter
    this.mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:this.texture,transparent:true,depthTest:false,depthWrite:false}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=1000;scene.add(this.mesh)
    this.drops=[];this.time=0;this.spawn=0;this.previousAngle=null
  }
  update(camera,dt,visible){
    this.mesh.visible=visible
    if(!visible)return
    this.time+=Math.min(dt,.1);this.spawn+=Math.min(dt,.1)*45
    while(this.spawn>=1){this.spawn--;if(this.drops.length<350)this.drops.push({x:70+Math.random()*884,y:20+Math.random()*280,r:1+Math.random()*2.5})}
    const c=this.ctx;c.clearRect(0,0,1024,512)
    const angle=-2.9+(1-Math.cos(this.time*2.7))*.68
    const previous=this.previousAngle??angle;this.previousAngle=angle
    const bases=[{x:350,y:440},{x:790,y:440}],inner=105,outer=365
    c.save();c.beginPath();c.moveTo(100,0);c.lineTo(924,0);c.lineTo(990,310);c.lineTo(34,310);c.closePath();c.clip()
    this.drops=this.drops.filter(d=>{
      d.y+=dt*(2+d.r*2)
      if(d.y>310)return false
      for(const a of bases){
        const dx=d.x-a.x,dy=d.y-a.y,r=Math.hypot(dx,dy),theta=Math.atan2(dy,dx)
        const margin=10/Math.max(r,1)
        if(r>=inner-10&&r<=outer+10&&theta>=Math.min(previous,angle)-margin&&theta<=Math.max(previous,angle)+margin)return false
      }
      c.fillStyle='rgba(190,220,235,.24)';c.beginPath();c.ellipse(d.x,d.y,d.r,d.r*1.5,0,0,Math.PI*2);c.fill()
      c.fillStyle='rgba(240,250,255,.55)';c.fillRect(d.x-d.r*.5,d.y-d.r,1,1)
      return true
    })
    c.strokeStyle='rgba(18,23,27,.9)';c.lineCap='round'
    for(const a of bases){
      const x=Math.cos(angle),y=Math.sin(angle)
      c.lineWidth=4;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(a.x+x*inner,a.y+y*inner);c.stroke()
      c.lineWidth=7;c.beginPath();c.moveTo(a.x+x*inner,a.y+y*inner);c.lineTo(a.x+x*outer,a.y+y*outer);c.stroke()
    }
    c.restore()
    this.texture.needsUpdate=true
    this.mesh.position.copy(camera.position);this.mesh.quaternion.copy(camera.quaternion);this.mesh.translateZ(-.5)
    const h=2*.5*Math.tan(T.MathUtils.degToRad(camera.fov/2));this.mesh.scale.set(h*camera.aspect,h,1)
  }
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();this.texture.dispose()}
}
