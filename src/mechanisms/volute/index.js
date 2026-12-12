import * as T from 'three'
import { light,lightGLSL } from '../../core/light.js'
import { createTrail } from '../../particles/trail.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { canvasCloth } from '../../materials/canvasCloth.js'
import { createDust } from '../../particles/dust.js'
import { createSpiral,section,folds } from './spiral.js'

const duration=.215
export function create(){
  const root=new T.Group(), wheel=new T.Group()
  wheel.position.set(.045,.676,0)
  wheel.rotation.y=-.27
  root.add(wheel)
  const gold=new T.MeshStandardMaterial({color:0xe8b284,roughness:.22,metalness:.91})
  const bronze=new T.MeshStandardMaterial({color:0x706253,roughness:.43,metalness:.52})
  function mesh(parent,geometry,material,x=0,y=0,z=0){
    const obj=new T.Mesh(geometry,material)
    obj.position.set(x,y,z)
    parent.add(obj)
    return obj
  }
  mesh(root,new T.CylinderGeometry(.605,.605,.047,128),bronze,0,-.023)
  mesh(root,new T.CylinderGeometry(.606,.606,.003,128),gold,0,-.04)
  mesh(root,new T.CylinderGeometry(.127,.154,.035,64),gold,.10,.018,-.21)
  mesh(root,new RoundedBoxGeometry(.066,.654,.065,3,.012),bronze,.10,.35,-.21)
  const hub=mesh(wheel,new T.CylinderGeometry(.031,.031,.245,48),gold,0,0,-.086)
  hub.rotation.x=Math.PI/2
  const glow=new T.MeshBasicMaterial({color:new T.Color(3.8,1.42,.2)})
  mesh(wheel,new T.CircleGeometry(.027,48),glow,0,0,.041)
  mesh(wheel,new T.TorusGeometry(.029,.003,10,48),gold,0,0,.04)
  const core=new T.PointLight(0xffab49,.075,.42)
  core.position.set(0,0,.10)
  wheel.add(core)
  const energy={value:0},pulse={value:-1}
  const spiral=createSpiral()
  const tube=mesh(wheel,spiral.geometry,canvasCloth(energy,pulse,folds))
  const mouth=new T.Group()
  wheel.add(mouth)
  mouth.rotation.y=Math.PI/2
  // A turned cloth hem encircles the open end.
  const hem=new T.MeshStandardMaterial({color:0xffdbad,roughness:.84,emissive:0x904210})
  mesh(mouth,new T.TorusGeometry(1,.041,12,64),hem)
  mesh(mouth,new T.TorusGeometry(.982,.018,8,64),hem,0,0,-.068)
  const shade=mesh(root,new T.PlaneGeometry(1.85,1.85),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.001,.001,.001,.76*(1.-smoothstep(.26,1.,length(v))));}'
  }),0,-.05)
  shade.rotation.x=-Math.PI/2
  // The flash tracks the opening. Dust shares the fixed axle frame, not the moving hem.
  const flashMaterial=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{...light,intensity:{value:0}},
    vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:lightGLSL+`varying vec2 v;uniform float intensity;
      void main(){gl_FragColor=vec4(lightTint*5.*lightPower,intensity*(1.-smoothstep(.38,1.,dot(v,v))));}`
  })
  const flash=mesh(mouth,new T.CircleGeometry(.99,64),flashMaterial,0,0,.016)
  flash.renderOrder=2
  const jet=createDust(3000,'mouth')
  wheel.add(jet)
  const seed=jet.geometry.attributes.position
  const launch=new T.BufferAttribute(new Float32Array(seed.count*4),4).setUsage(T.DynamicDrawUsage)
  jet.geometry.setAttribute('launch',launch)
  let start=-10,force=0,previousAge=0,previousQ=0
  function release(amount,time){
    start=time
    force=T.MathUtils.clamp(amount,0,1)
    previousAge=0
    previousQ=force
    jet.material.uniforms.force.value=force
    // Concentrate the burst around the fastest part of the return stroke.
    for(let i=0;i<seed.count;i++){
      const delay=.018+duration*(seed.getX(i)+.14*Math.sin(2*Math.PI*seed.getX(i)))
      launch.setW(i,delay)
    }
    launch.needsUpdate=true
  }
  function update(q,time,drive=0){
    // Ease into the end of the available stroke before the pleats intersect.
    if(q<-.26)q=-.26-.08*Math.tanh((-q-.26)/.08)
    const age=time-start
    spiral.deform(q)
    const tip=section(1,q)
    mouth.position.set(tip.x,tip.y,0)
    mouth.scale.set(1.15*tip.r,tip.r,tip.r)
    const power=force*Math.exp(-(((age-.115)/.085)**2))+.75*drive
    glow.color.copy(light.lightTint.value).multiplyScalar(3.8*light.lightPower.value)
    core.color.copy(light.lightTint.value)
    core.intensity=(.015+.012*Math.max(q,0)+.04*drive)*light.lightPower.value
    hem.emissive.copy(light.lightTint.value).multiplyScalar(.28*light.lightPower.value)
    pulse.value=1.
    energy.value=.20*Math.max(0,q)+.95*power
    flashMaterial.uniforms.intensity.value=power
    flash.visible=power>.001
    hem.emissiveIntensity=1+power*3
    jet.visible=age>=.018 && age<1.9 && force>0
    jet.material.uniforms.age.value=age
    if(jet.visible && previousAge<duration+.018){
      for(let i=0;i<seed.count;i++){
        const delay=launch.getW(i)
        if(delay<=previousAge || delay>age)continue
        const weight=(delay-previousAge)/(age-previousAge)
        const at=section(1,T.MathUtils.lerp(previousQ,q,weight))
        const radius=.94*at.r*Math.sqrt(seed.getY(i))
        const angle=2*Math.PI*seed.getZ(i)
        launch.setXYZ(i,at.x+.006,at.y+radius*Math.cos(angle),1.15*radius*Math.sin(angle))
      }
      launch.needsUpdate=true
    }
    previousAge=age
    previousQ=q
  }
  update(0,0)
  const trail=createTrail(wheel,mouth.position,new T.Vector3(1,0,0),.12)
  return {root,pressTarget:tube,axis:'x',label:'伸び',release,update,trail,
    spring:{stiffness:210,damping:12}}
}


