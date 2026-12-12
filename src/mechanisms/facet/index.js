import * as T from 'three'
import { light,lightGLSL } from '../../core/light.js'
import { createTrail } from '../../particles/trail.js'

const radius=.532
const smooth=T.MathUtils.smoothstep

function crystal(charge){
  const material=new T.MeshPhysicalMaterial({
    color:0xe1dce0,roughness:.26,clearcoat:.85,clearcoatRoughness:.14,
    iridescence:.37,iridescenceThicknessRange:[230,460],envMapIntensity:.68
  })
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,light,{charge})
    shader.vertexShader='varying vec3 localPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nlocalPoint=position;')
    shader.fragmentShader=lightGLSL+'varying vec3 localPoint; uniform float charge;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        vec2 p=localPoint.xy;
        float mist=sin(19.*p.y+sin(17.*p.x)+.25*sin(45.*p.y+22.*p.x));
        float depth=.14+.57*pow(facing,4.)+.065*mist;
        float edge=smoothstep(.12,.32,length(p));
        totalEmissiveRadiance=lightTint*lightPower*depth*(.82+charge+.32*edge);
        totalEmissiveRadiance+=vec3(.025,.038,.074)*(1.-facing);
      `)
  }
  return material
}

export function create(){
  const root=new T.Group(),orb=new T.Group()
  orb.position.y=.72
  root.add(orb)
  const gold=new T.MeshStandardMaterial({color:0xeeb77d,metalness:.85,roughness:.23})
  const bronze=new T.MeshStandardMaterial({color:0x706253,metalness:.52,roughness:.43})
  const halo=new T.MeshBasicMaterial()
  const radiance={value:0}
  const heart=new T.ShaderMaterial({
    uniforms:{...light,radiance},
    vertexShader:`
      varying vec3 axis,face;
      void main(){
        axis=normalMatrix*position;
        face=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:lightGLSL+`
      varying vec3 axis,face;
      uniform float radiance;
      void main(){
        float depth=pow(max(0.,normalize(axis).z),3.);
        float facet=.52+.48*abs(normalize(face).z);
        vec3 fire=mix(lightTint,vec3(1.),.19*depth);
        gl_FragColor=vec4(fire*lightPower*radiance*facet*(.53+1.21*depth),1.);
      }`
  })
  function disk(r,h,y,mat,n=96){
    const mesh=new T.Mesh(new T.CylinderGeometry(r,r,h,n),mat)
    mesh.position.y=y
    root.add(mesh)
  }
  disk(.573,.047,-.023,bronze)
  disk(.574,.003,-.04,gold)
  disk(.337,.024,.012,gold,10)
  disk(.319,.007,.026,halo,10)
  disk(.305,.011,.03,bronze,10)

  const hull=new T.IcosahedronGeometry(radius,0)
  const core=new T.Mesh(hull,heart)
  orb.add(core)
  const charge={value:0},opal=crystal(charge)
  const vertices=hull.attributes.position
  const edge=new T.Vector3().fromBufferAttribute(vertices,0).distanceTo(new T.Vector3().fromBufferAttribute(vertices,1))
  const r=edge/Math.sqrt(3)
  const triangle=new T.Shape()
  triangle.moveTo(r,0)
  triangle.lineTo(-r/2,edge/2)
  triangle.lineTo(-r/2,-edge/2)
  triangle.closePath()
  const prism=new T.ExtrudeGeometry(triangle,{depth:.024,bevelThickness:.009,bevelSize:.008,bevelSegments:2})
  prism.translate(0,0,-.012)
  const faces=[]
  for(let i=0;i<vertices.count;i+=3){
    const [a,b,c]=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(vertices,i+k))
    const center=a.clone().add(b).add(c).divideScalar(3)
    const normal=center.clone().normalize()
    const x=a.clone().sub(center).normalize(),y=new T.Vector3().crossVectors(normal,x)
    const rest=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,normal))
    const mesh=new T.Mesh(prism,opal)
    const origin=new T.Vector3(),direction=normal.clone()
    const emit=createTrail(orb,origin,direction,.042,520)
    orb.add(mesh)
    faces.push({mesh,normal,rest,distance:center.length(),origin,emit})
  }
  // Raycast a closed envelope even when the individual plates have separated.
  const pick=new T.Mesh(hull,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}))
  orb.add(pick)
  const touch=new T.Vector3(.15,.48,1).normalize()
  let start=-10,force=0,last=0
  function contact(point){
    touch.copy(orb.worldToLocal(point.clone())).normalize()
  }
  function release(q,time){
    start=time
    force=Math.max(0,q)
  }
  function update(q,time,drive=0,rebound=1){
    const dt=time-last,age=time-start
    last=time
    const compression=Math.max(0,q)
    const burst=force*Math.exp(-(((age-.22)/.135)**2))
    orb.rotation.y=.22+.12*Math.sin(.52*time)
    orb.rotation.x=.18+.055*Math.cos(.87*time)
    orb.position.y=.72+.014*Math.sin(1.64*time)+.072*burst
    const power=light.lightPower.value
    charge.value=.55*compression+.7*drive+.4*burst
    core.scale.setScalar(.925-.33*smooth(compression,0,.58))
    pick.scale.setScalar(1-.20*compression)
    radiance.value=1.35+1.1*compression+3.4*burst
    halo.color.copy(light.lightTint.value).multiplyScalar(power*(.92+charge.value*2.1))
    for(const f of faces){
      const delay=(1-f.normal.dot(touch))*.5
      const sink=smooth(compression,.43*delay,.58+.42*delay)
      const t=age-.095-delay*.105
      const open=force*smooth(t,0,.10)*(1-smooth(t,.11,.40))
      const echo=Math.max(0,t-.4)
      const overshoot=force*rebound*.036*Math.sin(25*echo)*Math.exp(-7*echo)
      const lift=open*(.125+.051*rebound)+overshoot
      const scale=.92-.31*sink
      f.mesh.position.copy(f.normal).multiplyScalar(f.distance*(1-.32*sink)+lift)
      f.mesh.scale.set(scale,scale,1)
      f.mesh.quaternion.copy(f.rest)
      f.mesh.rotateY(.26*open)
      f.mesh.rotateZ(-.17*open)
      f.origin.set(-r*.5*scale,0,.026).applyQuaternion(f.mesh.quaternion).add(f.mesh.position)
      const flash=smooth(t,.04,.148)-smooth(t-dt,.04,.148)
      f.emit(time,.235*force*flash+.21*drive*dt*(1-delay),Math.min(1,open+drive))
    }
  }
  update(0,0)
  return {root,pressTarget:pick,contact,release,update,tap:true,focusWidth:1.96,
    spring:{stiffness:174,damping:14},gesture:'面を叩くか、下に押して離す'}
}
