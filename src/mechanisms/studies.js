import * as T from 'three'
import { wings } from './wings.js'
import { plinth, glass, sparks, glow, lit, invisible } from './material/base.js'

function part(parent,geometry,material,x,y,z=0){
  const mesh=new T.Mesh(geometry,material)
  mesh.position.set(x,y,z)
  parent.add(mesh)
  return mesh
}
function pivot(parent,x,y,z=0){
  const group=new T.Group()
  group.position.set(x,y,z)
  parent.add(group)
  return group
}
const ball=r=>new T.SphereGeometry(r,12,8)
const hoop=(r,w)=>new T.TorusGeometry(r,w,12,96)
const {sin,cos,PI}=Math
const tau=2*PI
// One draw call per family of repeated parts, even while the array deforms.
function array(root,count,geometry,material){
  const mesh=new T.InstancedMesh(geometry,material,count)
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(mesh)
  const frame=new T.Object3D()
  return (i,x,y,z,w,h,d,rotation)=>{
    frame.position.set(x,y,z)
    frame.scale.set(w,h,d)
    frame.quaternion.copy(rotation)
    frame.updateMatrix()
    mesh.setMatrixAt(i,frame.matrix)
    if(i===count-1)mesh.instanceMatrix.needsUpdate=true
  }
}

function twins(root,{gold}){
  const mount=pivot(root,0,.69)
  mount.rotation.x=-.25
  const n=28
  const cut=new T.OctahedronGeometry(1)
  const crystal=glass({color:0x92eaff,transmission:.48,roughness:.09,flatShading:true,envMapIntensity:3.4})
  const gems=array(mount,2*n,cut,crystal)
  const edges=array(mount,2*n,cut,gold)
  const fire=glow()
  const beads=array(mount,n,ball(.012),fire)
  const rot=new T.Quaternion(),angle=new T.Euler()
  for(const r of [.138,.148,.522])part(mount,hoop(r,.003),gold,0,0)
  return {axis:'x',label:'間隔',gesture:'右に引いて離すと、内外のプリズムが先端で触れる',
    draw(q,t,hit){
      const phase=t*5.8,energy=q*Math.exp(-1.25*t)
      const gap=energy*Math.abs(cos(phase))*.083
      const bounce=Math.floor(phase/PI+.5)
      if(bounce)hit(bounce,energy,0,1.05)
      lit(fire,1.2+energy*8*sin(phase)**12)
      for(let i=0;i<n;i++){
        const a=tau*i/n,s=sin(a),c=cos(a)
        const z=.105*sin(7*a+.65)+.07*gap*cos(7*a)
        const r=.355+.038*cos(7*a)
        rot.setFromEuler(angle.set(.46*cos(7*a)+4*gap,0,a,'ZXY'))
        beads(i,r*c,r*s,z,1,1,1,rot)
        for(let j=0;j<2;j++){
          const sign=2*j-1
          const len=j?.104+.032*cos(7*a):.109
          const mid=r+sign*(len+gap)
          gems(2*i+j,mid*c,mid*s,z,len,j?.053:.027,.077,rot)
          edges(2*i+j,mid*c,mid*s,z,len*.91,.005,.079,rot)
        }
      }
    }}
}

function reeds(root,{gold}){
  const n=162
  const iron=new T.MeshStandardMaterial({color:0xaac4dd,metalness:.82,roughness:.27,envMapIntensity:2.6})
  const form=pivot(root,0,.68)
  form.rotation.x=-.32
  const box=new T.BoxGeometry()
  const ribs=array(form,n,box,iron)
  const caps=array(form,n,box,gold)
  const fire=glow(),dots=array(form,n,box,fire)
  // Parallel sections of a (2,3) torus knot, with an extra half turn.
  const curve=new T.Curve()
  curve.getPoint=(u,out=new T.Vector3())=>{
    const a=tau*u,r=.354*(1+.5*cos(3*a))
    return out.set(r*cos(2*a),r*sin(2*a),.177*sin(3*a))
  }
  const path=curve.computeFrenetFrames(n,true)
  const frames=Array.from({length:n},(_,i)=>{
    const a=tau*i/n,{x,y,z}=curve.getPointAt(i/n)
    const basis=new T.Matrix4().makeBasis(path.normals[i],path.binormals[i],path.tangents[i])
    return {a,x,y,z,base:new T.Quaternion().setFromRotationMatrix(basis)}
  })

  const rot=new T.Quaternion(),axis=new T.Vector3(0,0,1),v=new T.Vector3()
  return {axis:'x',label:'捻り',gesture:'右に引いて離すと、鉄片の波が結び目を一周する',
    draw(q,t,hit){
      lit(fire,1.25+q*2*Math.exp(-t))
      frames.forEach(({x,y,z,a,base},i)=>{
        const age=Math.max(0,t-i/n*.82)
        const wave=q*cos(16*age)*Math.exp(-3.8*age)
        rot.setFromAxisAngle(axis,1.5*a+.44*sin(6*a)+wave*1.55).premultiply(base)
        const w=.115+.032*sin(9*a)+.022*wave
        ribs(i,x,y,z,w*2,.09,.012,rot)
        v.set(w,0,0).applyQuaternion(rot)
        caps(i,x+v.x,y+v.y,z+v.z,.009,.091,.013,rot)
        dots(i,x-v.x,y-v.y,z-v.z,.006,.038,.013,rot)
        if(i%18===0&&age>0)hit(i/18,q,x+v.x,.68+y+v.y,z+v.z)
      })
    }}
}

function bamboo(root,{gold}){
  const n=48
  const cane=new T.MeshStandardMaterial({color:0xdba765,roughness:.42})
  const dark=new T.MeshStandardMaterial({color:0x986037,roughness:.38})
  const lines=[cane,dark].map(mat=>array(root,n,new T.CylinderGeometry(.6,1,1,8),mat))
  const tips=array(root,2*n,new T.CylinderGeometry(1,1,1,8),gold)
  const fire=glow()
  const waist=part(root,hoop(1,.017),fire,0,.6)
  waist.rotation.x=Math.PI/2
  const up=new T.Vector3(0,1,0),v=new T.Vector3(),rot=new T.Quaternion()
  return {label:'絞り',gesture:'下に押して離すと、竹の格子がひらいて鳴る',
    draw(q,t,hit){
      const pulse=q*cos(7*t)*Math.exp(-2.8*t)
      const twist=2.28+.69*pulse
      if(t>PI/14)hit(0,q,0,.62,.17)
      const height=1.13-.26*pulse
      waist.position.y=height/2
      waist.scale.setScalar(.465*cos(twist*.5))
      lit(fire,1.7+4*q*Math.exp(-3*t))
      for(let j=0;j<2;j++)for(let i=0;i<n;i++){
        const a=tau*(i+j*.5)/n,b=a+(2*j-1)*twist
        const r=.46+.043*sin(6*a),R=.48+.078*cos(5*b)
        const x=r*cos(a),z=r*sin(a),X=R*cos(b),Z=R*sin(b)
        const y=height+.105*sin(5*b)
        v.set(X-x,y,Z-z)
        const length=v.length()
        rot.setFromUnitVectors(up,v.normalize())
        lines[j](i,(x+X)/2,y/2,(z+Z)/2,.013,length,.013,rot)
        tips(j*n+i,X,y,Z,.01,.043,.01,rot)
      }
    }}
}

function china(root,{gold}){
  const n=144
  const flower=pivot(root,0,.64)
  flower.rotation.x=1.04
  const glaze=new T.MeshPhysicalMaterial({color:0xe2f5f1,roughness:.22,clearcoat:1,side:T.DoubleSide})
  // A folded, tapering porcelain tile. Local Z points away from the centre.
  const tile=new T.PlaneGeometry(1,1,8,12)
  const p=tile.attributes.position
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)*2,v=p.getY(i)+.5
    p.setXYZ(i,u*(.06+.94*sin(PI*v)**.7),v*v*.7-.21*Math.abs(u)*sin(PI*v),v)
  }
  tile.computeVertexNormals()
  const petals=array(flower,n,tile,glaze)
  const tips=array(flower,n,new T.OctahedronGeometry(),gold)
  const rot=new T.Quaternion(),angle=new T.Euler(),v=new T.Vector3(),offset=new T.Vector3()
  return {axis:'up',label:'開花',gesture:'上に引いて離すと、黄金角に並ぶ白磁が外側から閉じる',
    draw(q,t,hit){
      for(let i=0;i<n;i++){
        const u=Math.sqrt((i+.5)/n),a=i*PI*(3-Math.sqrt(5))
        const age=Math.max(0,t-(1-u)*.86)
        const open=q*Math.exp(-4*age)*cos(9*age)
        const r=.45*u+.038*open
        const x=r*sin(a),y=.16-.34*u*u,z=r*cos(a)
        rot.setFromEuler(angle.set(-.82+.97*u+.58*open,a,.33,'YXZ'))
        const length=.084+.124*u
        petals(i,x,y,z,.033+.043*u,length,length,rot)
        v.set(0,.7*length,length).applyQuaternion(rot)
        tips(i,x+v.x,y+v.y,z+v.z,.009,.009,.018,rot)
        if(i%24===23&&age>0){
          v.add(offset.set(x,y,z)).applyQuaternion(flower.quaternion)
          hit(5-Math.floor(i/24),q,v.x,v.y+.64,v.z)
        }
      }
    }}
}
// The difference in rib counts sets the number of lobes. Vary the phase
// across the radius so each lobe folds back on itself like a petal.
function moire(root,{gold,bronze,drum}){
  drum(.26,.036,0,bronze)
  drum(.23,.008,.036,gold)
  const dial=pivot(root,0,.708)
  dial.rotation.x=-.24
  const silver=new T.MeshStandardMaterial({color:0xffe9cf,metalness:.48,roughness:.29,
    emissive:0x352518,envMapIntensity:2,side:T.DoubleSide})
  const brass=new T.MeshStandardMaterial({color:0xffcd88,metalness:.74,roughness:.24,
    emissive:0x422107,envMapIntensity:2.3,side:T.DoubleSide})
  const fire=glow()
  for(const r of [.647,.666])part(dial,hoop(r,.005),gold,0,0)
  part(dial,hoop(.657,.008),bronze,0,0)
  part(dial,hoop(.116,.01),gold,0,0,.055)
  part(dial,hoop(.096,.003),fire,0,0,.06)
  part(dial,ball(.065),glass({transmission:.56,color:0xffddb2}),0,0,.055)
  part(dial,ball(.024),fire,0,0,.055)
  function screen(count,side,material){
    const layer=pivot(dial,0,0,.03*side)
    const ribbon=new T.PlaneGeometry(1,1,2,96)
    const p=ribbon.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getY(i)+.5,v=p.getX(i)*2
      const r=.112+.537*u
      const phase=47*u+side*4.3*sin(tau*u)
      const a=(phase+v*(1.32+.21*sin(PI*u)))/count
      const z=.074*sin(PI*u)+.006*(1-v*v)
      p.setXYZ(i,r*cos(a),r*sin(a),z)
    }
    ribbon.computeVertexNormals()
    const ribs=array(layer,count,ribbon,material)
    const pins=array(layer,count,new T.OctahedronGeometry(),gold)
    const rotation=new T.Quaternion(),axis=new T.Vector3(0,0,1)
    for(let i=0;i<count;i++){
      const a=tau*i/count
      ribs(i,0,0,0,1,1,1,rotation.setFromAxisAngle(axis,a))
      const b=a+47/count
      pins(i,.647*cos(b),.647*sin(b),0,i%4===0?.019:.009,.005,.008,rotation.setFromAxisAngle(axis,b))
    }
    return layer
  }
  const front=screen(80,1,brass),back=screen(72,-1,silver)
  const rot=new T.Quaternion(),axis=new T.Vector3(0,0,1)
  const lights=array(dial,8,ball(.009),fire)
  let side=1,sector=0
  return {axis:'x',sweep(sign){side=sign},reach:.61,label:'位相',gesture:'左右に引いて離す',
    contact(point){
      const p=dial.worldToLocal(point.clone())
      sector=Math.round(Math.atan2(p.y,p.x)*8/tau)
    },
    draw(q,t,hit){
      const decay=Math.exp(-1.45*t)
      const turn=q*.197*decay*(cos(4*t)+.3625*sin(4*t))
      front.rotation.z=side*turn
      back.rotation.z=-side*turn
      const phase=side*152*turn/8
      lit(fire,1.6+3*q*decay)
      for(let i=0;i<8;i++){
        const a=tau*i/8+phase
        lights(i,.657*cos(a),.657*sin(a),.012,1.6,1,1,rot.setFromAxisAngle(axis,a))
      }
      // Ring at each alignment of the two arrays during the first return.
      const steps=Math.ceil(152*q*.197/tau)-Math.max(0,Math.ceil(152*turn/tau))
      for(let i=0;i<steps;i++){
        // Follow the next illuminated stud around the rim from the touch.
        const a=tau*(sector-side*i)/8+phase-Math.round(phase*8/tau)*tau/8
        hit(i,q*.8**i,.657*cos(a),.708+.638*sin(a),.012-.156*sin(a))
      }
    }}
}

export function createStudy(id){
  const root=new T.Group()
  const {draw,...controls}=({wings,moire,twins,reeds,bamboo,china})[id](root,plinth(root))
  const pressTarget=part(root,new T.BoxGeometry(controls.focusWidth??1.24,1.38,.65),invisible(),0,.68)
  const dust=sparks(root,.017,600)
  dust.direction.set(0,.62,.25)
  draw(0,0,()=>{})
  return {root,pressTarget,tap:true,...controls,createMotion(auto,delay,voice){
    let time=0,next=delay+.45,q=0,elapsed=0,released=false,rebound=1
    const played=new Set()
    function release(){released=true;elapsed=0;played.clear()}
    function hit(index,strength,x,y,z=0,mirror=false){
      if(!released||played.has(index)||strength<.045)return
      played.add(index)
      voice?.hit(index,strength,auto)
      dust.origin.set(x,y,z)
      if(id==='moire')dust.direction.set(x,y-.708,.42)
      dust.emit(time,strength*.115,strength)
      if(mirror){
        dust.origin.x=-x
        dust.emit(time,strength*.115,strength)
      }
    }
    return {
      get auto(){return auto},
      get q(){return released?0:q},
      set rebound(value){rebound=value},
      toggle(wait=0){auto=!auto;next=time+wait+.2},
      press(value){auto=false;released=false;elapsed=0;q=T.MathUtils.clamp(value,0,1)},
      release,
      tick(dt){
        time+=dt
        if(auto&&time>=next){
          released=false
          elapsed=0
          q=T.MathUtils.smoothstep(time-next,0,1)
          if(time-next>=1.13){release();next=time+4.07}
        }
        if(released)elapsed+=dt*2/(1+rebound)
        draw(q,elapsed,hit)
        dust.emit(time,0,0)
      }
    }
  }}
}
