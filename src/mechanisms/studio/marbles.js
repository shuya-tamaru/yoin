import * as T from 'three'
import { plinth,glass,glow,lit,sparks,invisible } from '../material/base.js'

const bowl=.766,centre=1.106,limit=1.085
const {sin,cos,PI}=Math
const sizes=[.17,.148,.13,.16,.137]

// Keep the centres on concentric spherical tracks. Project both the contact
// correction and the impulse onto the tangent planes of the two marbles.
export function marbles(){
  return sizes.map((r,i)=>{
    const a=i*PI/2
    const n=new T.Vector3(.51*sin(a),-.86,.51*cos(a)).normalize()
    if(i===4)n.set(0,-1,0)
    return {r,p:n.multiplyScalar(bowl-r),v:new T.Vector3(),mass:r**3,heat:0}
  })
}
function tangent(out,dir,b){
  return out.copy(dir).addScaledVector(b.p,-dir.dot(b.p)/b.p.lengthSq())
}
function constrain(b){
  b.p.setLength(bowl-b.r)
  tangent(b.v,b.v,b)
}

export function create(){
  const root=new T.Group()
  const {gold,bronze,drum}=plinth(root)
  drum(.343,.036,0,bronze)
  drum(.337,.006,.036,gold)
  const frame=new T.Group()
  frame.position.y=centre
  frame.rotation.x=.21
  frame.position.z=bowl*sin(frame.rotation.x)
  root.add(frame)
  function turned(points,mat){
    const mesh=new T.Mesh(new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),112),mat)
    frame.add(mesh)
    return mesh
  }
  const stem=turned([[0,.042],[.277,.042],[.266,.054],[.121,.083],[.072,.11],
    [.047,.15],[.042,.226],[.063,.274],[.136,.312],[.198,.327],[.194,.348],[0,.347]],gold)
  root.add(stem)
  stem.position.y=.012
  function hoop(r,y,w,mat){
    const mesh=new T.Mesh(new T.TorusGeometry(r,w,8,128),mat)
    mesh.rotation.x=PI/2
    mesh.position.y=y
    frame.add(mesh)
  }
  // Transparent fluted crystal in front of the marbles. Separate inner and
  // outer highlights keep the near wall legible without hiding the impacts.
  const wall=new T.SphereGeometry(bowl,192,36,0,2*PI,PI-limit,limit)
  const pos=wall.attributes.position
  const v=new T.Vector3()
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i)
    const a=Math.atan2(v.z,v.x),u=wall.attributes.uv.getY(i)
    v.setLength(bowl+.01+.012*sin(PI*u)*cos(32*a))
    pos.setXYZ(i,v.x,v.y,v.z)
  }
  wall.computeVertexNormals()
  const cup=new T.Mesh(wall,new T.MeshPhysicalMaterial({color:0xffedda,transparent:true,
    opacity:.17,depthWrite:false,side:T.DoubleSide,roughness:.10,metalness:.36,
    clearcoat:1,envMapIntensity:2.7}))
  frame.add(cup)
  const lip=(bowl+.01)*sin(limit),height=-(bowl+.01)*cos(limit)
  hoop(lip,height,.009,gold)
  hoop(lip-.013,height-.026,.003,gold)
  hoop(.22,-.744,.008,gold)
  const rim=glow()
  hoop(lip-.003,height+.004,.004, rim)

  const pick=new T.Mesh(new T.PlaneGeometry(1.45,1.06),invisible())
  pick.position.y=.613
  root.add(pick)
  const balls=marbles()
  const shades=[0xffe3bb,0xfff2e9,0xffccae,0xd5e1f4,0xffedc1]
  const sphere=new T.SphereGeometry(1,48,32)
  // The foil makes a perfectly round marble's rotation readable.
  const foil=new T.PlaneGeometry(1,1,2,28)
  const pins=foil.attributes.position
  for(let i=0;i<pins.count;i++){
    const a=pins.getY(i)*PI
    const width=.57*pins.getX(i)*cos(a)
    pins.setXYZ(i,.17*sin(2*a)+width*cos(2*a),a*.56,width*sin(2*a))
  }
  foil.computeVertexNormals()
  const leaf=new T.MeshStandardMaterial({color:0xffc573,roughness:.29,metalness:.68,
    emissive:0x693512,side:T.DoubleSide})
  for(const [i,b] of balls.entries()){
    const tint=shades[i]
    const mat=glass({color:tint,attenuationColor:new T.Color(tint),attenuationDistance:.32,
      transmission:.99,roughness:.025,clearcoat:.48,envMapIntensity:1.85,thickness:b.r*1.7,ior:1.46})
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
        float arc=exp(-120.*pow(abs(normal.y+.76),2.))*smoothstep(.05,.7,normal.z);
        totalEmissiveRadiance+=vec3(1.,.89,.7)*(.86*rim+.32*arc);
      `)
    }
    b.mesh=new T.Mesh(sphere,mat)
    b.mesh.scale.setScalar(b.r)
    frame.add(b.mesh)
    b.mesh.add(new T.Mesh(foil,leaf))
    b.mesh.rotation.z=i*1.8
    b.fire=glow()
    b.seed=new T.Mesh(sphere,b.fire)
    b.seed.scale.setScalar(.083)
    b.mesh.add(b.seed)
  }
  const trail=sparks(frame,.012,720)
  const normal=new T.Vector3(),ta=new T.Vector3(),tb=new T.Vector3()
  const spot=new T.Vector3(),up=new T.Vector3(0,1,0)
  const start=new T.Vector3(),target=new T.Vector3(),direction=new T.Vector3()
  const local=new T.Vector3(),rotation=new T.Quaternion()
  const axis=new T.Vector3()
  let selected=balls[0],flash=0
  function draw(time){
    for(const b of balls){
      b.mesh.position.copy(b.p)
      lit(b.fire,.68+8*b.heat)
      b.mesh.material.emissive.copy(b.fire.color).multiplyScalar(.065)
    }
    lit(rim,.59+flash*2)
    trail.emit(time,0,0)
  }
  draw(0)
  return {root,pressTarget:pick,label:'勢い',gesture:'玉を転がすか、軽く弾く',
    contact(point){
      root.worldToLocal(local.copy(point))
      let distance=Infinity
      for(const b of balls){
        v.copy(b.p).applyQuaternion(frame.quaternion).add(frame.position)
        const d=Math.hypot(v.x-local.x,v.y-.19*v.z-local.y)-b.r
        if(d<distance){selected=b;distance=d}
      }
      start.copy(selected.p)
      direction.set(start.x>0?-1:1,0,-.24).normalize()
    },
    aim(dir){
      v.copy(dir).applyQuaternion(root.getWorldQuaternion(rotation).invert())
      direction.set(v.x,0,-v.y).normalize()
    },
    createMotion(auto,delay,voice){
      let time=0,next=delay+.36,cycle=0,held=false,q=0,rebound=1,last=0
      function impact(b,other,speed,point){
        if(speed<.38||time-last<.075)return
        last=time
        const e=Math.min(1,(speed-.2)*.48)
        b.heat=e
        if(other)other.heat=e
        else flash=e
        const index=other?balls.indexOf(b):5
        voice?.hit(index,e,auto)
        trail.origin.copy(point)
        trail.direction.set(point.x*.52,.94,.33)
        trail.emit(time,.127*e,e)
      }
      function step(h){
        const bounce=Math.min(.93,.52+.14*rebound)
        for(const b of balls){
          b.heat*=Math.exp(-h*8)
          b.v.y-=h*9.8
          if(held&&b===selected){
            b.v.addScaledVector(v.subVectors(target,b.p),h*380)
            b.v.multiplyScalar(Math.exp(-h*29))
          }
          b.v.clampLength(0,3.35).multiplyScalar(Math.exp(-h*1.68/(.75+rebound*.45)))
          axis.crossVectors(b.v,b.p)
          const travel=b.v.length()*h
          if(travel>1e-6)b.mesh.rotateOnWorldAxis(axis.normalize(),travel/b.r)
          b.p.addScaledVector(b.v,h)
          constrain(b)
        }
        for(let k=0;k<3;k++){
          for(const [i,a] of balls.entries())for(let j=i+1;j<balls.length;j++){
            const b=balls[j]
            normal.subVectors(b.p,a.p)
            const dist=normal.length(),overlap=a.r+b.r-dist
            if(overlap<=0||dist<1e-7)continue
            normal.divideScalar(dist)
            tangent(ta,normal,a).divideScalar(a.mass)
            tangent(tb,normal,b).divideScalar(b.mass)
            const inv=1/(normal.dot(ta)+normal.dot(tb))
            a.p.addScaledVector(ta,-overlap*inv)
            b.p.addScaledVector(tb,overlap*inv)
            const closing=normal.dot(a.v)-normal.dot(b.v)
            if(closing<=0)continue
            const impulse=closing*inv*(closing<.15?1:1+bounce)
            a.v.addScaledVector(ta,-impulse)
            b.v.addScaledVector(tb,impulse)
            impact(a,b,closing,spot.copy(a.p).addScaledVector(normal,a.r))
          }
          for(const b of balls){
            constrain(b)
            if(b.p.y<=-(bowl-b.r)*cos(limit))continue
            normal.copy(b.p).setY(0).normalize()
            b.p.copy(normal).multiplyScalar(sin(limit)).addScaledVector(up,-cos(limit)).multiplyScalar(bowl-b.r)
            normal.multiplyScalar(cos(limit)).addScaledVector(up,sin(limit))
            const outward=b.v.dot(normal)
            if(outward>0){
              b.v.addScaledVector(normal,-outward*(1+bounce))
              impact(b,null,outward,spot.copy(b.p).setLength(bowl))
            }
          }
        }
      }
      // Seat the marbles before the first frame, including reduced-motion mode.
      for(let i=0;i<360;i++)step(1/180)
      for(const b of balls)b.v.setScalar(0)
      last=-1
      draw(0)
      function pull(value){
        held=true
        q=T.MathUtils.clamp(value,0,1)
        target.copy(start).addScaledVector(direction,q*.62)
        const r=bowl-selected.r
        target.setY(0).clampLength(0,r*sin(limit))
        target.y=-Math.sqrt(r*r-target.lengthSq())
      }
      function release(){
        if(!held)return
        held=false
        // A short tap flicks the nearest marble. A long pull lets gravity take over.
        selected.v.addScaledVector(direction,Math.min(2.55,target.distanceTo(selected.p)*6))
        q=0
      }
      return {get q(){return q},get auto(){return auto},
        set rebound(v){rebound=v},
        toggle(wait=0){release();auto=!auto;next=time+wait+.3},
        press(value){
          if(!held&&!direction.lengthSq()){start.copy(selected.p);direction.set(1,0,0)}
          auto=false
          pull(value)
        },release,
        tick(dt){
          time+=dt
          if(auto&&time>=next){
            if(!held){
              selected=balls[cycle++%balls.length]
              start.copy(selected.p)
              direction.copy(start).setY(0).normalize()
              if(direction.lengthSq()===0)direction.set(1,0,0)
            }
            pull(T.MathUtils.smoothstep(time-next,0,.73))
            if(time-next>.78){release();next=time+4.68}
          }
          flash*=Math.exp(-dt*9)
          const steps=Math.ceil(dt*180)
          for(let i=0;i<steps;i++)step(dt/steps)
          draw(time)
        }}
    }}
}
