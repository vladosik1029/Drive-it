import * as T from 'three'

const duration=180

export class DayCycle{
  constructor(world,wet){
    const {scene,sun,ambient,sunVector}=world
    this.world=world
    this.elapsed=0
    this.base={
      sun:sun.color.clone(),sunPower:sun.intensity,sunDirection:sunVector.clone(),
      sky:ambient.color.clone(),ground:ambient.groundColor.clone(),ambient:ambient.intensity,
      fog:scene.fog.color.clone(),environment:scene.environmentIntensity
    }
    this.dusk=new T.Color(wet?0xc1b2c2:0xff9a5c)
    this.moon=new T.Color(0x9ab8ff)
    this.nightFog=new T.Color(wet?0x344762:0x26374d)
    const material=new T.ShaderMaterial({
      uniforms:{
        panorama:{value:world.raceSky},
        tint:{value:new T.Color(0xffffff)},
        brightness:{value:1}
      },
      side:T.BackSide,depthTest:false,depthWrite:false,
      vertexShader:`
        varying vec3 direction;
        void main(){
          direction=position;
          gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
          gl_Position.z=gl_Position.w;
        }`,
      fragmentShader:`
        uniform sampler2D panorama;
        uniform vec3 tint;
        uniform float brightness;
        varying vec3 direction;
        #include <common>
        void main(){
          vec3 sky=texture2D(panorama,equirectUv(normalize(direction))).rgb;
          gl_FragColor=vec4(sky*tint*brightness,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    })
    this.sky=new T.Mesh(new T.BoxGeometry(2,2,2),material)
    this.sky.name='cycle-sky'
    this.sky.frustumCulled=false
    this.sky.renderOrder=-1000
    world.course.add(this.sky)
    scene.background=null
    this.update(0)
  }
  update(dt){
    this.elapsed=(this.elapsed+dt)%duration
    const arc=(1-Math.cos(this.elapsed/duration*Math.PI*2))*.5
    const night=this.dark=T.MathUtils.smoothstep(arc,.44,.94)
    const sunset=Math.pow(Math.sin(Math.PI*arc),2)*(1-night)
    const {scene,sun,ambient,sunVector}=this.world
    const {base}=this
    const {tint,brightness}=this.sky.material.uniforms
    tint.value.set(0xffffff).lerp(this.dusk,sunset*.45).lerp(this.moon,night*.58)
    brightness.value=1-sunset*.15-night*.71
    sun.color.copy(base.sun).lerp(this.dusk,sunset*.83).lerp(this.moon,night)
    sun.intensity=base.sunPower*(1-sunset*.30-night*.78)
    sunVector.copy(base.sunDirection)
    sunVector.y=T.MathUtils.lerp(base.sunDirection.y,8,sunset)
    ambient.color.copy(base.sky).lerp(this.dusk,sunset*.34).lerp(this.moon,night*.72)
    ambient.groundColor.copy(base.ground).lerp(this.nightFog,night*.71)
    ambient.intensity=base.ambient*(1-sunset*.15-night*.48)
    scene.fog.color.copy(base.fog).lerp(this.dusk,sunset*.41).lerp(this.nightFog,night)
    scene.environmentIntensity=base.environment*(1-sunset*.16-night*.72)
  }
  stop(){
    this.elapsed=0
    this.update(0)
    this.sky.removeFromParent()
    this.sky.geometry.dispose()
    this.sky.material.dispose()
    this.world.scene.background=this.world.raceSky
  }
}
