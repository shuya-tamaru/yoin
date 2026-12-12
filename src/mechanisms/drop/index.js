import * as T from 'three'
import { plinth,glow,lit,glass,sparks,invisible } from '../material/base.js'

// Glass B: molten glass gathers at a nozzle into a drop. Pull it down and the neck
// thins; pull far enough and it snaps, falls, and rings as a bead in the dish.
const nozzleY=1.06, dishY=.13, rows=56, around=72
// Smooth maximum, so the neck flows into the bulb.
const smax=(a,b,k)=>{const h=Math.max(0,k-Math.abs(a-b))/k;return Math.max(a,b)+h*h*k*.25}

export function profile(stretch,bulb,neckRadius){
  const length=.07+bulb*1.6+stretch*.5
  const centre=-(length-bulb)
  const points=[]
  for(let k=0;k<=rows;k++){
    const y=-length*(1-k/rows)
    const s=-y/length
    const neck=T.MathUtils.lerp(.026,neckRadius,T.MathUtils.smoothstep(s,0,.45))
    const dy=y-centre
    const ball=Math.sqrt(Math.max(0,bulb*bulb-dy*dy))
    points.push([y<centre?ball:smax(neck,ball,.02),y])
  }
  points[0][0]=0
  return points
}

export function create(){
  const root=new T.Group()
  const {gold,bronze,drum}=plinth(root)
  // A gold gantry carries the nozzle over the dish.
  const post=new T.Mesh(new T.CylinderGeometry(.012,.016,nozzleY+.1,24),gold)
  post.position.set(-.38,(nozzleY+.1)/2,0)
  root.add(post)
  const arm=new T.Mesh(new T.CylinderGeometry(.01,.01,.39,24),gold)
  arm.rotation.z=Math.PI/2
  arm.position.set(-.19,nozzleY+.1,0)
  root.add(arm)
  const nozzle=new T.Mesh(new T.CylinderGeometry(.03,.034,.1,48),bronze)
  nozzle.position.y=nozzleY+.05
  root.add(nozzle)
  const lipMaterial=glow()
  const lip=new T.Mesh(new T.TorusGeometry(.03,.004,8,64),lipMaterial)
  lip.rotation.x=Math.PI/2
  lip.position.y=nozzleY
  root.add(lip)
  // The dish collects the beads.
  const dish=new T.Mesh(new T.LatheGeometry([[0,0],[.2,.006],[.3,.03],[.32,.045],[.31,.05],[.2,.016],[0,.01]].map(p=>new T.Vector2(...p)),128),gold)
  dish.position.y=dishY-.012
  root.add(dish)
  drum(.12,.1,0,bronze)

  const molten=glass({thickness:.08,attenuationDistance:.25,attenuationColor:new T.Color(0xffb070),emissive:0xff7a20,emissiveIntensity:.0})
  const geometry=new T.LatheGeometry(profile(0,.03,.02).map(p=>new T.Vector2(...p)),around)
  const drop=new T.Mesh(geometry,molten)
  drop.position.y=nozzleY
  root.add(drop)
  const coreMaterial=glow()
  const core=new T.Mesh(new T.SphereGeometry(1,24,16),coreMaterial)
  drop.add(core)

  const beads=[]
  const beadGlass=glass({thickness:.05})
  const pick=new T.Mesh(new T.CylinderGeometry(.18,.18,.75,24),invisible())
  pick.position.y=nozzleY-.35
  root.add(pick)
  const flash=sparks(root,.015,900)
  const splash=sparks(root,.04,900)

  function shape(stretch,bulb,neck){
    const points=profile(stretch,bulb,neck)
    const position=geometry.attributes.position
    for(let i=0;i<=around;i++){
      const phi=i/around*Math.PI*2, s=Math.sin(phi), c=Math.cos(phi)
      for(let j=0;j<points.length;j++)position.setXYZ(i*points.length+j,points[j][0]*s,points[j][1],points[j][0]*c)
    }
    position.needsUpdate=true
    geometry.computeVertexNormals()
    const length=-points[0][1]
    core.position.y=-(length-bulb)
    core.scale.setScalar(bulb*.45)
    return length
  }

  return {root,pressTarget:pick,focusWidth:1.6,
    label:'伸び',action:'引き下ろす',gesture:'雫を下へ引き伸ばして離す。伸ばしきると切れて落ちる',
    createMotion(auto,delay,voice){
      let time=0,rebound=1,held=false,stretch=0,velocity=0,bulb=.026,heat=1,pulling=null,next=delay+1
      let falling=null,lastLength=0
      const local=new T.Vector3()
      function snap(byAuto){
        const length=-profile(stretch,bulb,.02)[0][1]
        falling={y:nozzleY-(length-bulb),v:-.4-stretch*1.2,r:bulb,heat}
        flash.origin.set(0,nozzleY-(length-bulb*2)*.6,0)
        flash.direction.set(0,.2,0)
        flash.emit(time,.06,.8)
        voice?.hit?.(0,.5+.5*stretch,byAuto)
        bulb=.018
        heat=1
        velocity=stretch*-6
      }
      function land(byAuto){
        const r=falling.r
        const a=Math.random()*Math.PI*2, d=.05+Math.random()*.17
        const material=beadGlass.clone()
        material.emissive=new T.Color(0xff8030)
        const bead=new T.Mesh(new T.SphereGeometry(r*.9,32,24),material)
        bead.scale.y=.7
        bead.position.set(0,dishY+r*.6,0)
        root.add(bead)
        beads.push({mesh:bead,from:bead.position.clone(),to:new T.Vector3(d*Math.cos(a),dishY+r*.6+d*d*.25,d*Math.sin(a)),t:0,heat:falling.heat})
        splash.origin.set(0,dishY+.01,0)
        splash.direction.set(0,.5,0)
        splash.emit(time,.12,1)
        voice?.hit?.(1,Math.min(1,-falling.v/2.5),byAuto)
        falling=null
        // A full dish melts away and starts again.
        if(beads.length>9)for(const b of beads.splice(0,beads.length-9)){b.mesh.removeFromParent();b.mesh.material.dispose()}
      }
      return {
        get q(){return stretch},
        get auto(){return auto},
        set rebound(value){rebound=value},
        toggle(delaySeconds=0){auto=!auto;next=time+.3+delaySeconds},
        press(value){
          auto=false
          pulling=null
          held=true
          const before=stretch
          stretch=T.MathUtils.clamp(value,0,1)
          velocity=0
          if(Math.abs(stretch-before)>1e-3)voice?.drag(stretch,Math.abs(stretch-before))
          // Stretched past its strength, the neck gives way by itself.
          if(stretch>=.98){snap(false);stretch=0;held=false}
        },
        release(){
          held=false
          if(stretch>.62)snap(false)
        },
        tick(dt){
          time+=dt
          if(auto && !pulling && !held && time>=next)pulling={t:0}
          if(pulling){
            pulling.t+=dt
            stretch=.75*T.MathUtils.smootherstep(pulling.t,0,1.8)
            if(pulling.t>2.1){snap(true);pulling=null;next=time+3.2}
          }else if(!held){
            // The drop springs back and wobbles, slowed as it cools.
            velocity+=dt*(-90*stretch-(3+5*(1-rebound))*velocity)
            stretch+=dt*velocity
          }
          // The drop slowly gathers more glass and cools.
          bulb=Math.min(.06,bulb+dt*.006)
          heat=Math.max(.35,heat-dt*.05)
          const neck=.02*(1-.85*T.MathUtils.clamp(stretch,0,1))
          const length=shape(stretch,bulb,neck)
          if(Math.abs(length-lastLength)>.002 && stretch>.4 && held)voice?.drag(stretch,.01)
          lastLength=length
          molten.emissiveIntensity=1.4*heat*heat
          lit(coreMaterial,.6+2.2*heat+1.5*Math.max(0,stretch))
          lit(lipMaterial,.6+1.5*heat)
          if(falling){
            falling.v-=9.8*dt
            falling.y+=falling.v*dt
            if(!falling.mesh){
              falling.mesh=new T.Mesh(new T.SphereGeometry(falling.r,32,24),molten)
              root.add(falling.mesh)
            }
            falling.mesh.position.set(0,falling.y,0)
            falling.mesh.scale.set(.85,1.25,.85)
            if(falling.y<dishY+falling.r*.6){falling.mesh.removeFromParent();land(auto)}
          }
          for(const b of beads){
            b.t=Math.min(1,b.t+dt*2.2)
            b.mesh.position.lerpVectors(b.from,b.to,1-(1-b.t)**3)
            b.heat*=Math.exp(-dt*.5)
            b.mesh.material.emissiveIntensity=1.6*b.heat*b.heat
          }
          flash.emit(time,0,0)
          splash.emit(time,0,0)
        }
      }
    }}
}
