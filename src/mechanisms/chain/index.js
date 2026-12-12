import * as T from 'three'
import { plinth,glow,lit,sparks,invisible } from '../material/base.js'

// Iron F: a heavy chain in a bowl. Lift it by its ring and let go: the chain pours
// back into the bowl, link over link, ringing as it piles up.
export const links=40, pitch=.034, ball=.017
const bowlY=.08, bowlRadius=.31, curve=1.1, gravity=-9.8

// The inside of the bowl: a shallow paraboloid.
export const floor=r=>bowlY+.02+curve*r*r

export function createChain(){
  const p=[],old=[]
  // Start coiled in the bowl.
  for(let i=0;i<links;i++){
    const a=i*.55, r=.05+.0042*i
    const v=new T.Vector3(r*Math.cos(a),floor(r)+ball+.004*i,r*Math.sin(a))
    p.push(v)
    old.push(v.clone())
  }
  return {p,old}
}

// One verlet step. Returns the hardest impact against the bowl and between links.
export function simulate(chain,dt,pin){
  const {p,old}=chain
  const v=new T.Vector3(),d=new T.Vector3()
  let bowlHit=0,linkHit=0
  for(let i=0;i<links;i++){
    if(i===0&&pin){old[0].copy(p[0]);p[0].copy(pin);continue}
    v.subVectors(p[i],old[i]).multiplyScalar(.996)
    old[i].copy(p[i])
    p[i].add(v)
    p[i].y+=gravity*dt*dt
  }
  for(let k=0;k<12;k++){
    for(let i=0;i<links-1;i++){
      d.subVectors(p[i+1],p[i])
      const l=d.length()||1e-6
      const e=(l-pitch)/l
      const a=i===0&&pin?0:.5, b=i===0&&pin?1:.5
      p[i].addScaledVector(d,e*a)
      p[i+1].addScaledVector(d,-e*b)
    }
    // Links push apart from each other.
    if(k%3===0)for(let i=0;i<links;i++)for(let j=i+2;j<links;j++){
      d.subVectors(p[j],p[i])
      const l=d.length()
      if(l<2*ball && l>1e-6){
        const push=(2*ball-l)/l*.5
        const speed=old[i].distanceTo(p[i])+old[j].distanceTo(p[j])
        linkHit=Math.max(linkHit,speed/dt)
        if(!(i===0&&pin))p[i].addScaledVector(d,-push)
        p[j].addScaledVector(d,push)
      }
    }
    for(let i=0;i<links;i++){
      const q=p[i]
      const r=Math.hypot(q.x,q.z)
      if(r>bowlRadius){q.x*=bowlRadius/r;q.z*=bowlRadius/r}
      const f=floor(Math.min(r,bowlRadius))+ball
      if(q.y<f){
        const fall=(old[i].y-q.y)/dt
        if(k===0)bowlHit=Math.max(bowlHit,fall)
        q.y=f
        // Friction against the bowl.
        old[i].x+=(q.x-old[i].x)*.35
        old[i].z+=(q.z-old[i].z)*.35
        old[i].y=Math.min(old[i].y,q.y+(q.y-old[i].y)*.2)
      }
    }
  }
  return {bowlHit,linkHit}
}

export function create(){
  const root=new T.Group()
  const {gold,bronze,drum}=plinth(root)
  drum(.2,.05,0,bronze)
  const bowl=new T.Mesh(new T.LatheGeometry(Array.from({length:24},(_,k)=>{
    const r=k/23*(bowlRadius+.04)
    return new T.Vector2(r,floor(Math.min(r,bowlRadius+.03))-bowlY)
  }).concat([new T.Vector2(bowlRadius+.05,floor(bowlRadius+.03)-bowlY+.008),new T.Vector2(bowlRadius+.03,.02),new T.Vector2(0,-.01)]),128),gold)
  bowl.material=gold.clone()
  bowl.material.side=T.DoubleSide
  bowl.position.y=bowlY
  root.add(bowl)
  const rimMaterial=glow()
  const rim=new T.Mesh(new T.TorusGeometry(bowlRadius+.045,.003,8,160),rimMaterial)
  rim.rotation.x=Math.PI/2
  rim.position.y=floor(bowlRadius+.03)+.008
  root.add(rim)

  const steel=new T.MeshStandardMaterial({color:0x9aa0a8,roughness:.32,metalness:1,envMapIntensity:1.8})
  const link=new T.TorusGeometry(.019,.0055,10,28)
  link.scale(1.35,1,1)
  const mesh=new T.InstancedMesh(link,steel,links-1)
  mesh.frustumCulled=false
  root.add(mesh)
  const ringMaterial=glow()
  const handle=new T.Mesh(new T.TorusGeometry(.05,.007,12,64),ringMaterial)
  root.add(handle)
  const pick=new T.Mesh(new T.CylinderGeometry(.36,.36,1.2,24),invisible())
  pick.position.y=.6
  root.add(pick)
  const fire=sparks(root,.03,1200)

  const chain=createChain()
  for(let i=0;i<300;i++)simulate(chain,1/240,null)
  const matrix=new T.Matrix4(),q=new T.Quaternion(),twist=new T.Quaternion(),dir=new T.Vector3(),mid=new T.Vector3()
  const X=new T.Vector3(1,0,0),one=new T.Vector3(1,1,1)
  function draw(){
    const p=chain.p
    for(let i=0;i<links-1;i++){
      dir.subVectors(p[i+1],p[i]).normalize()
      mid.addVectors(p[i],p[i+1]).multiplyScalar(.5)
      q.setFromUnitVectors(X,dir)
      // Alternate links stand at right angles.
      twist.setFromAxisAngle(X,i%2?Math.PI/2:0)
      q.multiply(twist)
      matrix.compose(mid,q,one)
      mesh.setMatrixAt(i,matrix)
    }
    mesh.instanceMatrix.needsUpdate=true
    handle.position.copy(p[0])
    handle.position.y+=.05
  }
  draw()

  return {root,pressTarget:pick,axis:'up',focusWidth:1.5,
    label:'高さ',action:'持ち上げる',gesture:'鎖を上へ持ち上げて離すと、器へ流れ落ちる',
    createMotion(auto,delay,voice){
      let time=0,rebound=1,held=false,level=0,next=delay+.8,lifting=null,lastBowl=0,lastLink=0,calm=0
      const pin=new T.Vector3()
      const restAt=chain.p[0].clone()
      function hold(value){
        level=T.MathUtils.clamp(value,0,1)
        // The ring rises straight up from where the chain lies.
        pin.set(restAt.x*(1-level),floor(0)+ball+.08+level*1.05,restAt.z*(1-level))
      }
      return {
        get q(){return level},
        get auto(){return auto},
        set rebound(value){rebound=value},
        toggle(delaySeconds=0){auto=!auto;next=time+.3+delaySeconds},
        press(value){
          if(!held){held=true;restAt.copy(chain.p[0])}
          auto=false
          lifting=null
          const before=level
          hold(value)
          if(Math.abs(level-before)>1e-3)voice?.drag(level,Math.abs(level-before))
        },
        release(){held=false;level=0},
        tick(dt){
          time+=dt
          if(auto && !lifting && !held && calm>2.5 && time>=next){lifting={t:0};restAt.copy(chain.p[0])}
          if(lifting){
            lifting.t+=dt
            hold(.85*T.MathUtils.smootherstep(lifting.t,0,2.4))
            if(lifting.t>3.2){lifting=null;level=0;next=time+3}
          }
          const pinned=held||lifting
          let hardest=0,clink=0
          for(let s=0;s<4;s++){
            const r=simulate(chain,dt/4,pinned?pin:null)
            hardest=Math.max(hardest,r.bowlHit)
            clink=Math.max(clink,r.linkHit)
          }
          calm=hardest<.05&&clink<.3?calm+dt:0
          const byAuto=auto&&!held
          if(hardest>.35 && time-lastBowl>.035){
            lastBowl=time
            voice?.hit?.(0,Math.min(1,hardest/2.2),byAuto)
            const low=chain.p.reduce((a,b)=>a.y<b.y?a:b)
            fire.origin.copy(low)
            fire.direction.set(0,.5,0)
            fire.emit(time,Math.min(.06,hardest*.02),Math.min(1,hardest/2))
          }
          if(clink>.6 && time-lastLink>.028+.03*Math.random()){
            lastLink=time
            voice?.hit?.(1,Math.min(1,clink/3),byAuto)
          }
          fire.emit(time,0,0)
          lit(rimMaterial,.45+.6*Math.min(1,hardest))
          lit(ringMaterial,.6+1.2*level)
          draw()
        }
      }
    }}
}
