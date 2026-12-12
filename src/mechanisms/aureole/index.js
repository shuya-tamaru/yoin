import * as T from 'three'
import { light } from '../../core/light.js'
import { createTrail } from '../../particles/trail.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { canvasCloth } from '../../materials/canvasCloth.js'
import { createDust } from '../../particles/dust.js'

export async function create({progress}={}){
  // Without a length (e.g. a compressed response), approach completion smoothly.
  const {scene:root}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL+'models/aureole.glb',
    e=>progress?.(e.lengthComputable&&e.total?e.loaded/e.total:1-Math.exp(-e.loaded/3e6)))
  const metal=(color,roughness)=>new T.MeshStandardMaterial({color,roughness,metalness:.91})
  const gold=metal(0xe8b284,.22)
  const ivory=new T.MeshStandardMaterial({color:0x706253,roughness:.43,metalness:.52})
  const energy={value:0}
  const crown=root.getObjectByName('C01_Crown')
  const shell=root.getObjectByName('C01_Spiral_membrane')
  const rest=crown.position.y
  root.traverse(o=>{
    if(!o.isMesh)return
    o.material=o.name.includes('dais')?ivory:gold
  })
  shell.material=canvasCloth(energy)
  shell.material.unit.value=shell.scale.y
  shell.frustumCulled=false
  // Soft contact shadows on the plinth and the floor.
  function shadow(radius,y,alpha,color){
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
      uniforms:{tint:{value:new T.Color(color)},alpha:{value:alpha}},
      vertexShader:'varying vec2 v; void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 v;uniform vec3 tint;uniform float alpha;
      void main(){gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.26,1.,length(v))));
      #include <colorspace_fragment>
      }`})
    const o=new T.Mesh(new T.PlaneGeometry(2*radius,2*radius),mat)
    o.rotation.x=-Math.PI/2
    o.position.y=y
    o.renderOrder=-1
    root.add(o)
    return o
  }
  shadow(.94,-.05,.8,0x050403)
  const shade=shadow(.45,.001,.42,0x7a482c)
  const bulb=new T.PointLight(0xffa441,.12,1.2)
  bulb.position.y=.16
  root.add(bulb)
  const dust=createDust()
  root.add(dust)
  const u=dust.material.uniforms
  let burst=-10,strength=0
  return {root, pressTarget:shell,
    spring:{stiffness:156,damping:11.6},
    trail:createTrail(root,dust.position,new T.Vector3(0,1,0),.045),
    release(amount,time){burst=time;strength=amount},
    update(q,time,drive=0){
      const weights=shell.morphTargetInfluences
      // Rebound is a linear extension sampled at -1/12 of the stroke.
      weights[0]=Math.max(0,-q*12)
      for(let i=1;i<=12;i++) weights[i]=Math.max(0,1-Math.abs(q*12-i))
      crown.position.y=rest+(.208-rest)*q
      crown.rotation.y=-Math.PI*q/4
      const age=time-burst
      energy.value=q*1.25+strength*2.4*Math.exp(-((age-.2)**2)/.035)+drive*3
      bulb.color.copy(light.lightTint.value)
      bulb.intensity=(.29+.085*energy.value)*light.lightPower.value
      bulb.position.y=.17-.07*q
      shade.scale.setScalar(1+.38*q)
      u.age.value=age
      u.force.value=strength
      dust.position.y=crown.position.y+.009
      dust.visible=age<2.7 && strength>.01
    }
  }
}
