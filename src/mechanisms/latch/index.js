import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { light } from '../../core/light.js'
import { createTrail } from '../../particles/trail.js'

const steps=4
const smooth=T.MathUtils.smoothstep

function glass(){
  const mat=new T.MeshStandardMaterial({color:0x96806f,roughness:.34})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 pane;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\npane=uv;')
    shader.fragmentShader='varying vec2 pane;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`
      vec2 p=2.*pane-1.;
      float angle=6.283185*28.*pane.x;
      float detail=1.-smoothstep(.8,3.6,fwidth(angle));
      float flute=detail*(.15*sin(angle)+.19*pow(.5+.5*cos(angle),7.));
      float glow=.24+1.72*exp(-2.5*p.x*p.x-1.3*p.y*p.y);
      float shadow=1.-.62*smoothstep(.6,1.,abs(p.y));
      totalEmissiveRadiance*=glow*shadow*(1.+flute);
      `)
  }
  return mat
}

// The ratchet retains its position between taps. The fourth detent trips
// the catch only after the last frame has seated.
function ratchet(update,auto,delay,voice){
  let time=0,next=delay+.68,charge=0,rebound=1,trip=Infinity
  let released=-10,manual=false
  const pressed=Array(steps).fill(-10)
  function advance(byHand=true){
    if(charge===steps || time-released<.39)return
    if(byHand)auto=false
    pressed[charge++]=time
    if(byHand)voice?.click(steps-charge)
    if(charge===steps){
      trip=time+.25
      manual=byHand
    }
    next=time+.67
  }
  return {
    steps,advance,
    get auto(){return auto},
    get charge(){return charge},
    get q(){return charge/steps},
    get locked(){return charge===steps||time-released<.39},
    set rebound(value){rebound=value},
    toggle(){auto=!auto;next=time+.62},
    tick(dt){
      time+=dt
      if(time>=trip){
        released=time
        charge=0
        trip=Infinity
        if(manual)voice?.release(1,rebound)
        next=time+1.88
      }
      if(auto && time>=next)advance(false)
      update(time,dt,charge,pressed,time-released,rebound)
    }
  }
}

export function create(){
  const root=new T.Group(),tower=new T.Group()
  tower.rotation.y=-.36
  root.add(tower)
  const brass=new T.MeshStandardMaterial({color:0xeab37a,metalness:.88,roughness:.25})
  const bronze=new T.MeshStandardMaterial({color:0x706253,metalness:.52,roughness:.43})
  const walnut=new T.MeshStandardMaterial({color:0x432b21,metalness:.26,roughness:.44})
  function mesh(parent,geometry,mat,y){
    const obj=new T.Mesh(geometry,mat)
    obj.position.y=y
    parent.add(obj)
    return obj
  }
  function box(parent,w,h,d,y,mat,r=.009){
    return mesh(parent,new RoundedBoxGeometry(w,h,d,2,r),mat,y)
  }
  mesh(root,new T.CylinderGeometry(.614,.614,.047,96),bronze,-.023)
  mesh(root,new T.CylinderGeometry(.615,.615,.003,96),brass,-.04)
  box(tower,.84,.054,.84,.027,walnut,.021)
  box(tower,.835,.009,.835,.055,brass)
  const stages=Array.from({length:steps},(_,i)=>{
    const w=.81-i*.037
    const frame=new T.Group(),gap=new T.Group()
    tower.add(frame,gap)
    const lamp=glass()
    const line=new T.MeshBasicMaterial()
    box(gap,w-.087,1,w-.087,.5,lamp,.028)
    // Vertical brass guides flank each illuminated window.
    for(const x of [-1,1])for(const z of [-1,1]){
      const guide=box(gap,.039,1,.039,.5,brass)
      guide.position.x=x*(w-.112)/2
      guide.position.z=z*(w-.112)/2
    }
    box(frame,w,.066,w,0,walnut,.016)
    box(frame,w+.003,.008,w+.003,-.022,brass,.004)
    box(frame,w-.006,.012,w-.006,.028,brass,.005)
    box(frame,w*.41,.009,.006,.004,line,.002).position.z=w*.5
    if(i===steps-1){
      box(frame,w-.056,.016,w-.056,.041,bronze)
      box(frame,w*.58,.009,w*.58,.053,line)
      box(frame,w*.53,.012,w*.53,.059,walnut)
      box(frame,w*.23,.013,w*.23,.068,brass)
    }
    const jets=[]
    for(const sign of [-1,1]){
      const origin=new T.Vector3(sign*w*.5,0,w*.48)
      const dir=new T.Vector3(sign*(.94-i*.18),.55+i*.24,.27)
      jets.push({origin,emit:createTrail(tower,origin,dir,.03,1050)})
    }
    return {frame,gap,lamp,line,jets}
  })
  function update(time,dt,charge,pressed,age,rebound){
    let y=.06
    const power=light.lightPower.value,tint=light.lightTint.value
    for(const [i,stage] of stages.entries()){
      const {frame,gap,lamp,line,jets}=stage
      const index=steps-1-i
      const locked=index<charge
      const since=time-pressed[index]
      const t=Math.max(0,age-i*.018)
      const impact=locked?smooth(since,0,.142):0
      const reboundWave=Math.sin(20*(t-.12))*Math.exp(-5.6*(t-.12))
      const lift=t<.12?smooth(t,0,.12):1+.22*rebound*reboundWave
      const extension=locked?1-impact:lift
      const height=.03+.193*extension
      gap.position.y=y
      gap.scale.y=height
      frame.position.y=y+height+.033
      y+=height+.067
      const flash=Math.exp(-(((t-.105)/.085)**2))
      const click=locked?Math.exp(-(((since-.135)/.045)**2)):0
      lamp.emissive.copy(tint).multiplyScalar(power*(.23+.16*charge+1.32*impact+click+2.45*flash))
      line.color.copy(tint).multiplyScalar(power*(.09+3.1*impact+4*flash))
      for(const jet of jets){
        jet.origin.y=frame.position.y
        const burst=smooth(t,.03,.156)-smooth(t-dt,.03,.156)
        const spark=locked?smooth(since,.1,.18)-smooth(since-dt,.1,.18):0
        jet.emit(time,.53*burst+.115*spark,burst>0?.84+.08*rebound:.34)
      }
    }
  }
  update(0,0,0,Array(steps).fill(-10),10,1)
  return {root,pressTarget:tower,label:'蓄光',gesture:'四回叩いて光を放つ',
    createMotion:(auto,delay,voice)=>ratchet(update,auto,delay,voice)}
}
