import * as T from 'three'
import { light,lightGLSL } from '../../core/light.js'
import { createTrail } from '../../particles/trail.js'
import surface from './surface.glsl?raw'
import { dustFragment } from '../../particles/dust.js'

function state(){
  return T.UniformsUtils.clone({
    pull:{value:0}, swing:{value:0}, ridge:{value:0}, drive:{value:0},
    gain:{value:0}, phase:{value:0}, radius:{value:.455}
  })
}

function opal(uniforms){
  const material=new T.MeshPhysicalMaterial({
    color:0xb4a2a1, roughness:.135, clearcoat:1, clearcoatRoughness:.085,
    iridescence:.43, iridescenceThicknessRange:[320,420],envMapIntensity:.86
  })
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms,light)
    shader.vertexShader=surface+'\nvarying float glow;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        vec3 n=normalize(position);
        vec3 t=normalize(cross(n,abs(n.y)>.95?vec3(1,0,0):vec3(0,1,0)));
        vec3 b=cross(n,t);
        vec3 dt=surface(normalize(n+.006*t))-surface(normalize(n-.006*t));
        vec3 db=surface(normalize(n+.006*b))-surface(normalize(n-.006*b));
        vec3 objectNormal=normalize(cross(dt,db));
        glow=ridge*exp(-270.*pow(abs(belt(n)),2.));
      `).replace('#include <begin_vertex>','vec3 transformed=surface(n);')
    shader.fragmentShader=lightGLSL+'varying float glow; uniform float gain,drive;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        float facing=max(0.,dot(normal,normalize(vViewPosition)));
        vec3 pearl=mix(vec3(.09,.09,.22),1.64*lightTint,pow(facing,3.));
        totalEmissiveRadiance=lightPower*(pearl*(.72+.28*gain)+lightTint*(2.2*glow+drive*1.6));
      `)
  }
  return material
}

function spray(){
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(Float32Array.from({length:7200},()=>Math.random()),3))
  geometry.setDrawRange(0,1200)
  const material=new T.ShaderMaterial({
    uniforms:{...light,...state(),age:{value:5}}, transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,premultipliedAlpha:true,fragmentShader:dustFragment,
    vertexShader:surface+`
      uniform float age;
      varying float a,heat;
      void main(){
        float angle=position.x*6.283185;
        vec3 n=vec3(cos(angle),0.,sin(angle));
        n.y=-belt(n)+.095*(position.y-.5);
        n=normalize(n);
        heat=fract(319.83*position.y+51.24*position.x);
        float t=max(0.,age-.045*heat);
        float speed=position.z;
        float distanceOut=(.19+.55*speed)*(1.-exp(-5.*t))*sqrt(ridge);
        vec3 dir=n+vec3(0.,(position.y-.5)*.75,0.);
        vec3 pos=surface(n)+distanceOut*dir;
        vec4 mv=modelViewMatrix*vec4(pos,1.);
        mv.y+=t*t*.22;
        gl_Position=projectionMatrix*mv;
        gl_PointSize=(2.8+4.4*pow(heat,5.))*5.6/-mv.z;
        a=ridge*smoothstep(0.,.024,t)*(1.-smoothstep(.13,.82+.65*speed,t))
          *(.74+.26*sin(24.*t+angle*15.));
      }`
  })
  const points=new T.Points(geometry,material)
  points.userData.start=-10
  points.userData.burstSize=1200
  points.frustumCulled=false
  points.renderOrder=3
  points.visible=false
  return points
}

export function create(){
  const root=new T.Group(), uniforms=state()
  const bronze=new T.MeshStandardMaterial({color:0x706253,roughness:.43,metalness:.52})
  const gold=new T.MeshStandardMaterial({color:0xe8b284,roughness:.22,metalness:.91})
  function base(geometry,material,y){
    const mesh=new T.Mesh(geometry,material)
    mesh.position.y=y
    root.add(mesh)
    return mesh
  }
  base(new T.CylinderGeometry(.555,.555,.047,128),bronze,-.023)
  base(new T.CylinderGeometry(.556,.556,.003,128),gold,-.04)
  const bowl=new T.LatheGeometry([[0,0],[.27,.001],[.36,.008],[.425,.032],
    [.432,.044],[.429,.048],[.421,.048],[.36,.019],[.27,.009],[0,.009]]
    .map(p=>new T.Vector2(...p)),128)
  base(bowl,gold,.001)
  const halo=new T.MeshBasicMaterial({color:0xffac48})
  base(new T.TorusGeometry(.31,.004,12,128),halo,.016).rotation.x=Math.PI/2
  const body=base(new T.SphereGeometry(.46,192,128),opal(uniforms),.73)
  const waves=Array.from({length:6},spray)
  root.add(...waves)
  const up=new T.Vector3(0,1,0), axis=new T.Vector3(.48,.81,.34).normalize()
  const tilt=new T.Quaternion(), forward=new T.Vector3(0,0,1)
  let start=-10, power=0, next=0, cursor=0
  const period=.54
  function aim(direction){
    if(direction.lengthSq()>0)axis.copy(direction).normalize()
  }
  function release(q,time){
    const elapsed=time-start
    const sync=Math.max(0,Math.cos(2*Math.PI*elapsed/period))
    power=Math.min(1.36,q+power*Math.exp(-elapsed*1.3)*sync*.78)
    start=time
    next=0
  }
  const tip=new T.Vector3()
  const trail=createTrail(root,tip,axis,.1)
  function update(q,time,drive=0,rebound=1){
    uniforms.drive.value=drive
    const age=time-start, angle=age*2*Math.PI/period
    const energy=power*Math.exp(-1.48*age/Math.max(.15,Math.sqrt(rebound)))
    const beat=Math.max(0,-Math.cos(angle))
    uniforms.pull.value=Math.max(0,q)
    uniforms.gain.value=energy+.25*Math.max(0,q)
    uniforms.phase.value=time*2+age*1.6
    uniforms.radius.value=.45+.008*Math.sin(time*2.3)
    uniforms.swing.value=energy*Math.sin(angle)*Math.sqrt(rebound)
    uniforms.ridge.value=energy*beat*1.38*Math.min(1,rebound)
    body.position.y=.747+.016*Math.sin(time*2)+.045*energy
      +Math.max(0,-axis.y)*(.075*uniforms.pull.value+.12*energy)
    body.quaternion.setFromUnitVectors(up,axis)
      .multiply(tilt.setFromAxisAngle(forward,energy*.68*Math.sin(angle*.57)))
    tip.copy(body.position).addScaledVector(axis,.46+.245*uniforms.pull.value)
    halo.color.copy(light.lightTint.value).multiplyScalar(1.3*(1+2*energy+drive)*light.lightPower.value)
    for(const wave of waves){
      const clock=wave.material.uniforms.age
      clock.value=time-wave.userData.start
      wave.visible=clock.value<1.55
    }
    // Freeze the ridge in the plinth frame as each oscillation turns inward.
    if(next<4 && age>=(next+.48)*period && power>0){
      next++
      if(uniforms.ridge.value<.075)return
      const wave=waves[cursor++%waves.length]
      wave.position.copy(body.position)
      wave.quaternion.copy(body.quaternion)
      for(const key in uniforms)wave.material.uniforms[key].value=uniforms[key].value
      wave.userData.start=time
      wave.material.uniforms.age.value=0
      wave.visible=true
    }
  }
  update(0,0)
  return {root,pressTarget:body,aim,release,update,trail,
    label:'振幅',gesture:'軽く叩くか、指で弾く'}
}
