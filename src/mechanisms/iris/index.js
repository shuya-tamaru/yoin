import * as T from 'three'
import { light } from '../../core/light.js'
import { createTrail } from '../../particles/trail.js'
import { decayScale } from '../../core/motion.js'

// A ring of scissor pairs, a pantograph closed on itself. Pull outward to open it flat,
// push inward to close it into a dome that bulges toward you. Every rod keeps its
// length in plan; as the mean radius changes the band thins or thickens.
const units=14, rod=.26, centre=.8, scale=1.25
const theta=2*Math.PI/units
const outerMost=rod/(2*Math.sin(theta/2))*.985
// Opening x runs from -1 (pushed shut) through 0 (rest) to 1 (pulled open).
export const radius=x=>T.MathUtils.clamp(.25+(x>0?.25:.11)*x,.13,outerMost)
export function band(R){
  return Math.sqrt(Math.max(0,(rod*rod-2*R*R*(1-Math.cos(theta)))*2/(1+Math.cos(theta))))
}
// Closing lifts the joints toward the viewer, innermost the most.
export const dome=x=>.3*(1-x)/2

export function create(){
  const root=new T.Group()
  const bronze=new T.MeshStandardMaterial({color:0x706253,roughness:.43,metalness:.52})
  const brass=new T.MeshStandardMaterial({color:0xffc68b,roughness:.22,metalness:.85})
  const dark=new T.MeshStandardMaterial({color:0x3e3028,roughness:.34,metalness:.72})
  const add=(geo,mat,y,z=0,parent=root)=>{const m=new T.Mesh(geo,mat);m.position.set(0,y,z);parent.add(m);return m}
  add(new T.CylinderGeometry(.6,.6,.047,96),bronze,-.023)
  add(new T.CylinderGeometry(.601,.601,.003,96),brass,-.04)
  add(new T.CylinderGeometry(.12,.17,.05,64),brass,.025,-.12)
  add(new T.CylinderGeometry(.026,.055,centre,32),dark,centre/2,-.12)

  // The ring hangs in a gimbal that leans and sways slowly, so its depth reads.
  const frame=new T.Group()
  frame.position.set(0,centre,-.04)
  frame.scale.setScalar(scale)
  root.add(frame)
  add(new T.CylinderGeometry(.018,.018,.1,16).rotateX(Math.PI/2),dark,0,-.05,frame)
  const hub=add(new T.SphereGeometry(.03,32,24),new T.MeshBasicMaterial(),0,0,frame)

  const rods=new T.InstancedMesh(new T.BoxGeometry(1,.024,.014),brass,2*units)
  const pins=new T.InstancedMesh(new T.CylinderGeometry(.014,.014,.05,20).rotateX(Math.PI/2),dark,3*units)
  const lenses=new T.InstancedMesh(new T.CylinderGeometry(.009,.009,.004,20).rotateX(Math.PI/2),new T.MeshBasicMaterial(),3*units)
  // Fine spokes from the hub to the inner joints make the dome legible.
  const spokes=new T.InstancedMesh(new T.BoxGeometry(1,.004,.004),dark,units)
  for(const m of [rods,pins,lenses,spokes]){m.frustumCulled=false;frame.add(m)}
  const pick=add(new T.SphereGeometry(.75,24,16),new T.MeshBasicMaterial({visible:false}),centre)

  const outlets=Array.from({length:units},()=>{
    const origin=new T.Vector3(),direction=new T.Vector3()
    return {origin,direction,emit:createTrail(frame,origin,direction,.012,700)}
  })
  const o=new T.Object3D(),color=new T.Color(),xAxis=new T.Vector3(1,0,0)
  const u3=new T.Vector3(),v3=new T.Vector3(),d3=new T.Vector3()
  let burst=-10,burstForce=0,armed=false
  function joint(r,a,inner,outer,lift){
    // Height above the plane falls off from the inner circle to the outer one.
    const t=(r-inner)/Math.max(1e-6,outer-inner)
    return new T.Vector3(r*Math.cos(a),r*Math.sin(a),lift*(1-.75*t))
  }
  function draw(x,time,drive){
    const R=radius(x),w=band(R)
    const inner=R-w/2,outer=R+w/2,lift=dome(x)
    const twist=.32*x+.02*Math.sin(time*.8)
    frame.rotation.set(-.12+.05*Math.sin(time*.31),.38*Math.sin(time*.23),0)
    const age=time-burst
    const flash=burstForce*Math.exp(-(((age-.04)/.09)**2))
    let p=0
    for(let i=0;i<units;i++){
      const a0=i*theta+twist,a1=a0+theta
      const pairs=[[joint(inner,a0,inner,outer,lift),joint(outer,a1,inner,outer,lift)],
        [joint(outer,a0,inner,outer,lift),joint(inner,a1,inner,outer,lift)]]
      pairs.forEach(([u,v],side)=>{
        // Front and rear rods sit on separate layers so the crossings never collide.
        u3.copy(u).z+=side?.016:-.016
        v3.copy(v).z+=side?.016:-.016
        d3.subVectors(v3,u3)
        o.position.addVectors(u3,v3).multiplyScalar(.5)
        o.quaternion.setFromUnitVectors(xAxis,d3.clone().normalize())
        o.scale.set(d3.length()+.03,1,1)
        o.updateMatrix()
        rods.setMatrixAt(2*i+side,o.matrix)
      })
      const points=[joint(inner,a0,inner,outer,lift),joint(R,a0+theta/2,inner,outer,lift),joint(outer,a0,inner,outer,lift)]
      points.forEach((v,ring)=>{
        o.position.copy(v)
        o.quaternion.identity()
        o.scale.setScalar(1)
        o.updateMatrix()
        pins.setMatrixAt(p,o.matrix)
        o.position.z+=.027
        o.updateMatrix()
        lenses.setMatrixAt(p,o.matrix)
        // Light ripples outward ring by ring after each burst.
        const glow=.32+.55*Math.abs(x)+1.2*drive+3.2*flash*Math.exp(-(((age-.06*ring)/.06)**2))
        lenses.setColorAt(p,color.copy(light.lightTint.value).multiplyScalar(glow*light.lightPower.value))
        p++
      })
      const hubEnd=new T.Vector3(0,0,lift*1.1)
      d3.subVectors(points[0],hubEnd)
      o.position.addVectors(points[0],hubEnd).multiplyScalar(.5)
      o.quaternion.setFromUnitVectors(xAxis,d3.clone().normalize())
      o.scale.set(d3.length(),1,1)
      o.updateMatrix()
      spokes.setMatrixAt(i,o.matrix)
      const jet=outlets[i]
      jet.origin.copy(points[2])
      jet.direction.set(points[2].x,points[2].y,.06).normalize().multiplyScalar(.8)
      jet.emit(time,(age>=0&&age<.03?.09*burstForce:0)+.3*drive*.016,Math.min(1,flash+drive))
    }
    hub.position.z=lift*1.1
    hub.material.color.copy(light.lightTint.value).multiplyScalar((.35+.7*Math.abs(x)+.8*flash)*light.lightPower.value)
    for(const m of [rods,pins,lenses,spokes]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
  }

  return {root,pressTarget:pick,pivot:new T.Vector3(0,centre,0),label:'開閉',
    gesture:'外へ引くと開き、内へ押すと閉じる。離すと脈打つ',focusWidth:1.5,
    createMotion(auto,delay,voice){
      const stiffness=118,base=4.2,critical=2*Math.sqrt(stiffness)
      let time=0,x=0,velocity=0,held=false,start=0,damping=base,rebound=1
      let phase=-delay,cycle=0,movement=0,drive=0
      function letGo(){
        if(!held)return
        held=false
        velocity=0
        armed=true
        voice?.release(Math.min(1,Math.abs(x)),rebound)
      }
      return {
        get q(){return Math.abs(x)},
        get auto(){return auto},
        set rebound(value){
          rebound=Math.max(0,Math.min(4,value))
          damping=rebound<=1?critical+(base-critical)*rebound:base*decayScale(rebound)
        },
        toggle(delaySeconds=0){auto=!auto;phase=-delaySeconds;held=false},
        // Signed opening from a radial drag: outward is positive, inward negative.
        radial(offset){
          if(!held){held=true;auto=false;start=x}
          const next=T.MathUtils.clamp(start+offset,-1,1)
          movement+=Math.abs(next-x)
          voice?.drag(Math.abs(next),Math.abs(next-x))
          x=next
          velocity=0
        },
        press(value){
          if(!held){held=true;auto=false}
          movement+=Math.abs(value-x)
          x=T.MathUtils.clamp(value,0,1)
          velocity=0
        },
        release:letGo,
        tick(dt){
          time+=dt
          if(auto){
            // Alternate: draw it open, let go; push it shut, let go.
            phase+=dt
            if(phase>=1.4 && phase<2.6){
              held=true
              const sign=cycle%2?-1:1
              x=sign*(.5-.5*Math.cos(Math.PI*Math.min(1,(phase-1.4)/1.2)))
              velocity=0
            }else if(phase>=2.6 && held){
              held=false
              armed=true
              voice?.release(1,rebound,true)
              cycle++
            }
            if(phase>4.4)phase=0
          }
          if(!held){
            const before=x
            for(let i=0;i<8;i++){
              velocity+=(-stiffness*x-damping*velocity)*dt/8
              x+=velocity*dt/8
            }
            // The first pass through rest after letting go is the snap: burst once there.
            if(armed && Math.sign(before)!==Math.sign(x) && Math.abs(velocity)>1.2){
              armed=false
              burst=time
              burstForce=Math.min(1,Math.abs(velocity)/9)
            }
            if(Math.abs(x)+Math.abs(velocity)<.001){x=0;velocity=0}
          }
          drive=Math.min(1,drive*Math.exp(-dt*12)+movement*5)
          movement=0
          draw(x,time,drive)
        }
      }
    }}
}
