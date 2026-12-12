import * as T from 'three'
import { light } from '../../core/light.js'
import { canvasCloth } from '../../materials/canvasCloth.js'
import { createTrail } from '../../particles/trail.js'
import { createDust } from '../../particles/dust.js'

const pleats=8, segments=96
const radius=.33, foot=.07
const restHeight=.5, openHeight=.9
// Every panel keeps its width, so the folds deepen as the bellows close.
const panel=Math.hypot(restHeight/(2*pleats),.052)

export function height(q){
  return Math.max(.3,restHeight+(openHeight-restHeight)*q)
}
export function depth(h){
  const rise=h/(2*pleats)
  return Math.sqrt(Math.max(0,panel*panel-rise*rise))
}

export function create(){
  const root=new T.Group()
  const gold=new T.MeshStandardMaterial({color:0xe8b284,roughness:.22,metalness:.91})
  const bronze=new T.MeshStandardMaterial({color:0x706253,roughness:.43,metalness:.52})
  function drum(top,bottom,h,y,material){
    const mesh=new T.Mesh(new T.CylinderGeometry(top,bottom,h,128),material)
    mesh.position.y=y+h/2
    root.add(mesh)
    return mesh
  }
  drum(.555,.555,.047,-.047,bronze)
  drum(.556,.556,.003,-.042,gold)
  drum(.36,.385,.04,0,bronze)
  drum(.352,.352,.03,.04,gold)

  // Each panel is its own strip of two rings, so the creases stay sharp.
  const rings=2*pleats*2
  const position=new Float32Array(rings*(segments+1)*3)
  const uv=new Float32Array(rings*(segments+1)*2)
  const index=[]
  for(let p=0;p<2*pleats;p++){
    for(let i=0;i<segments;i++){
      const a=(2*p)*(segments+1)+i,b=a+segments+1
      index.push(a,b,a+1,b,b+1,a+1)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(position,3).setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
  geometry.setIndex(index)
  const energy={value:0}
  const lantern=new T.Mesh(geometry,canvasCloth(energy))
  lantern.frustumCulled=false
  root.add(lantern)

  const cap=new T.Group()
  root.add(cap)
  function capPart(geo,material,y){
    const mesh=new T.Mesh(geo,material)
    mesh.position.y=y
    cap.add(mesh)
    return mesh
  }
  capPart(new T.CylinderGeometry(.352,.352,.026,128),gold,.013)
  capPart(new T.CylinderGeometry(.3,.35,.026,128),bronze,.039)
  capPart(new T.CylinderGeometry(.05,.07,.06,48),gold,.082)
  const mouth=new T.MeshBasicMaterial({color:0xffac48})
  capPart(new T.CylinderGeometry(.034,.034,.004,48),mouth,.113)
  const handle=capPart(new T.TorusGeometry(.11,.007,12,96),gold,.082)
  handle.rotation.x=Math.PI/2
  const seam=new T.MeshBasicMaterial({color:0xffac48})
  const rim=new T.Mesh(new T.TorusGeometry(.353,.0028,8,160),seam)
  rim.rotation.x=Math.PI/2
  rim.position.y=.07
  root.add(rim)

  const bulb=new T.PointLight(0xffa441,.1,1.2)
  root.add(bulb)
  const breath=createDust(2400)
  root.add(breath)
  const u=breath.material.uniforms
  const nozzle=new T.Vector3()
  const trail=createTrail(root,nozzle,new T.Vector3(0,1,0),.03)

  function shape(h,time){
    const d=depth(h), rise=h/(2*pleats)
    let k=0
    for(let p=0;p<2*pleats;p++){
      for(const end of [0,1]){
        const j=p+end
        const y=foot+j*rise
        // Outer creases on even rings; a slow breath keeps the paper alive.
        const r=(j%2?radius-d:radius)+.0025*Math.sin(1.7*time+j)
        for(let i=0;i<=segments;i++){
          const angle=2*Math.PI*i/segments
          position[3*k]=r*Math.cos(angle)
          position[3*k+1]=y
          position[3*k+2]=r*Math.sin(angle)
          uv[2*k]=i/segments
          uv[2*k+1]=j/(2*pleats)
          k++
        }
      }
    }
    geometry.attributes.position.needsUpdate=true
    geometry.computeVertexNormals()
  }
  shape(restHeight,0)
  geometry.attributes.uv.needsUpdate=true

  let start=-10,force=0
  function release(q,time){
    start=time
    force=Math.min(1,Math.max(0,q))
  }
  return {root,pressTarget:lantern,axis:'up',tap:true,release,trail,
    spring:{stiffness:92,damping:8.4},
    label:'吸気',gesture:'上に引き上げて離す',
    update(q,time,drive=0){
      const h=height(q)
      shape(h,time)
      const top=foot+h
      cap.position.y=top
      nozzle.set(0,top+.115,0)
      const age=time-start
      // The exhale peaks as the bellows return through their resting height.
      const exhale=force*Math.exp(-((age-.18)**2)/.03)
      energy.value=1.4*Math.max(0,q)+2.6*exhale+2.2*drive
      bulb.color.copy(light.lightTint.value)
      bulb.intensity=(.22+.5*Math.max(0,q)+.9*exhale)*light.lightPower.value
      bulb.position.y=foot+h*.45
      mouth.color.copy(light.lightTint.value).multiplyScalar((1+2.5*Math.max(0,q)+6*exhale)*light.lightPower.value)
      seam.color.copy(light.lightTint.value).multiplyScalar((.6+1.4*Math.max(0,q)+2*exhale)*light.lightPower.value)
      breath.position.y=top+.11
      u.age.value=age
      u.force.value=force
      breath.visible=age<2.7 && force>.01
    }
  }
}
