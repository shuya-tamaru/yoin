import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { plinth,glow,lit,sparks,invisible } from '../material/base.js'
import { light } from '../../core/light.js'

const count=19,base=.126,pitch=.059
const clamp=T.MathUtils.clamp

export function create(){
  const root=new T.Group()
  const {gold,bronze,drum}=plinth(root)
  drum(.328,.032,0,bronze)
  drum(.31,.009,.032,gold)
  drum(.18,.045,.041,bronze)
  const shaft=glow()
  drum(.095,1.1,.081,shaft,48)
  const pressTarget=new T.Mesh(new T.BoxGeometry(1.14,1.34,.85),invisible())
  pressTarget.position.y=.67
  root.add(pressTarget)

  function batch(geometry,material,n=count){
    const mesh=new T.InstancedMesh(geometry,material,n)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    root.add(mesh)
    return mesh
  }
  const porcelain=new T.MeshPhysicalMaterial({
    roughness:.24,clearcoat:1,clearcoatRoughness:.14,envMapIntensity:1.7
  })
  const plates=batch(new RoundedBoxGeometry(.88,.051,.88,2,.019),porcelain)
  const seams=batch(new RoundedBoxGeometry(.871,.006,.871,1,.003),gold)
  const cores=batch(new RoundedBoxGeometry(.795,.013,.795,1,.006),new T.MeshBasicMaterial())
  const studs=batch(new T.SphereGeometry(.012,10,6),new T.MeshBasicMaterial(),4*count)
  const umber=new T.Color(0x926046),honey=new T.Color(0xeaca9f),ivory=new T.Color(0xfff6e3)
  const pose=new T.Object3D(),color=new T.Color()
  const trail=sparks(root,.01,700)
  const layers=Array.from({length:count},(_,i)=>{
    const u=i/(count-1)
    const glaze=u<.5?umber.clone().lerp(honey,2*u):honey.clone().lerp(ivory,2*u-1)
    plates.setColorAt(i,glaze)
    return {angle:0,speed:0,heat:0,width:1-.27*Math.sin(Math.PI*u),rest:(u-.5)*1.65+.28}
  })
  let selected=9,side=1
  function draw(time){
    const power=light.lightPower.value
    let lift=0
    for(const [i,l] of layers.entries()){
      const angle=l.rest+l.angle
      const shine=Math.min(1,l.heat)
      lift+=.009*shine
      pose.position.set(0,base+i*pitch+lift,0)
      pose.rotation.set(0,angle,0)
      pose.scale.set(l.width,1,l.width)
      pose.updateMatrix()
      plates.setMatrixAt(i,pose.matrix)
      pose.position.y-=.025
      pose.updateMatrix()
      seams.setMatrixAt(i,pose.matrix)
      pose.position.y-=.006
      pose.updateMatrix()
      cores.setMatrixAt(i,pose.matrix)
      color.copy(light.lightTint.value).multiplyScalar((.35+5*shine)*power)
      cores.setColorAt(i,color)
      for(let j=0;j<4;j++){
        const a=angle+Math.PI*(.25+j*.5)
        const r=.607*l.width
        pose.position.set(r*Math.sin(a),base+i*pitch+lift,r*Math.cos(a))
        pose.updateMatrix()
        studs.setMatrixAt(4*i+j,pose.matrix)
        studs.setColorAt(4*i+j,color)
      }
    }
    lit(shaft,1+lift*16)
    for(const mesh of [plates,seams,cores,studs]){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
    trail.emit(time,0,0)
  }
  draw(0)
  return {root,pressTarget,axis:'x',tap:true,reach:.58,label:'捻り',gesture:'好きな段を左右にねじって離す',
    contact(point){
      const y=root.worldToLocal(point.clone()).y
      selected=clamp(Math.round((y-base)/pitch),0,count-1)
      side=1
    },
    sweep(sign){side=sign},
    createMotion(auto,delay,voice){
      let time=0,next=delay+.25,rebound=1,q=0,held=false,cycle=0,peak=0
      const struck=new Set()
      function drive(value){
        held=true
        q=clamp(value,0,1)
        const layer=layers[selected]
        layer.angle=side*q*2.55
        layer.speed=0
        layer.heat=q
      }
      function release(){
        if(!held)return
        held=false
        peak=q
        q=0
        struck.clear()
      }
      function chime(i,l){
        struck.add(i)
        // The corner nearest the viewer throws sparks along its velocity.
        const quarter=Math.PI/2
        const a=l.rest+quarter*.5-Math.round(l.rest/quarter+.5)*quarter
        const x=Math.sin(a),z=Math.cos(a)
        let y=base+i*pitch
        for(let j=0;j<=i;j++)y+=.009*layers[j].heat
        trail.origin.set(x*.607*l.width,y,z*.607*l.width)
        trail.direction.set(-side*z,.46,side*x)
        trail.emit(time,.078*peak,peak)
        voice?.hit(i/3,peak,auto)
      }
      // Each slab hangs on a torsion spring and pulls both neighbours.
      // Integrate speeds together so an impulse travels equally in both directions.
      function step(dt){
        for(const [i,l] of layers.entries()){
          if(held&&i===selected)continue
          const bend=(layers[i-1]??l).angle+(layers[i+1]??l).angle-2*l.angle
          l.speed+=(1350*bend-51*l.angle-(10/(1+.53*rebound))*l.speed)*dt
        }
        for(const [i,l] of layers.entries()){
          const prev=l.angle
          l.angle+=dt*l.speed
          l.heat=Math.max(l.heat*Math.exp(-dt*4),Math.min(1,Math.abs(l.speed)*.092+Math.abs(l.angle)*.34))
          if(!held&&peak>.05&&i%3===0&&!struck.has(i)&&prev*side>0&&l.angle*side<=0)chime(i,l)
        }
      }
      return {
        get q(){return q},get auto(){return auto},
        set rebound(v){rebound=v},
        toggle(wait=0){release();auto=!auto;next=time+wait+.15},
        press(value){auto=false;drive(value)},release,
        tick(dt){
          time+=dt
          if(auto&&time>=next){
            if(!held){
              selected=[15,2,9][cycle%3]
              side=cycle++%2?-1:1
            }
            drive(T.MathUtils.smoothstep(time-next,0,.88))
            if(time-next>1){release();next=time+4.3}
          }
          const steps=Math.ceil(dt*180)
          for(let i=0;i<steps;i++)step(dt/steps)
          draw(time)
        }
      }
    }}
}
