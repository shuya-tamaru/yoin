import * as T from 'three'
import { plinth,glow,lit,sparks,invisible } from '../material/base.js'
import { light } from '../../core/light.js'

const {sin,cos,PI}=Math
const radius=.115,top=1.084,length=.665,gravity=32,maxAngle=.77
const clamp=T.MathUtils.clamp
const anchor=i=>(i-2)*radius*2

export function create(){
  const root=new T.Group()
  const {gold,bronze,drum}=plinth(root)
  const iron=new T.MeshPhysicalMaterial({color:0xb9b4ad,roughness:.185,metalness:.94,
    envMapIntensity:2.45,clearcoat:.3,clearcoatRoughness:.15})
  const brass=new T.MeshStandardMaterial({color:0xffcd88,roughness:.23,metalness:.78,envMapIntensity:1.85})
  const silk=new T.MeshStandardMaterial({color:0xffdb9b,metalness:.46,roughness:.32,emissive:0x462507})
  function part(parent,geo,mat,x,y,z=0){
    const mesh=new T.Mesh(geo,mat)
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  drum(.368,.032,0,bronze)
  drum(.363,.005,.032,gold)
  // Cantilever both suspension rails from the back so the balls can swing
  // past the ends of the stand. Each pair of threads fixes one swing plane.
  for(const sign of [-1,1]){
    const line=new T.CatmullRomCurve3([[.24,.022,-.23],[.487,.19,-.29],
      [.574,.58,-.29],[.594,.94,-.29],[.565,top,-.23],[.565,top,.205]]
      .map(([x,y,z])=>new T.Vector3(x*sign,y,z)))
    part(root,new T.TubeGeometry(line,48,.026,12,false),gold,0,0)
    part(root,new T.CylinderGeometry(.022,.022,1.14,24).rotateZ(PI/2),brass,0,top,sign*.205)
    for(const z of [-.205,.205])part(root,new T.SphereGeometry(.038,20,12),brass,.565*sign,top,z)
  }

  const angles=new Float64Array(5),speed=new Float64Array(5)
  const ball=new T.SphereGeometry(radius,48,32)
  const threadLength=Math.hypot(length-radius,.205)
  const thread=new T.CylinderGeometry(.006,.006,threadLength,8)
  const bobs=Array.from({length:5},(_,i)=>{
    const joint=new T.Group()
    joint.position.set(anchor(i),top,0)
    root.add(joint)
    const heat=glow()
    const shell=part(joint,ball,iron.clone(),0,-length)
    const ring=part(joint,new T.TorusGeometry(.092,.003,8,48),brass,0,-length+.069)
    ring.rotation.x=PI/2
    part(joint,new T.CylinderGeometry(.019,.032,.028,20),brass,0,-length+radius)
    part(joint,new T.SphereGeometry(.017,16,10),heat,0,-length+radius+.019)
    for(const sign of [-1,1]){
      const string=part(joint,thread,silk,0,-(length-radius)/2,sign*.1025)
      string.rotation.x=sign*Math.atan2(.205,length-radius)
      part(joint,new T.SphereGeometry(.024,16,10),gold,0,0,sign*.205)
    }
    return {joint,shell,heat}
  })
  const pressTarget=part(root,new T.PlaneGeometry(1.82,1.03),invisible(),0,.652)
  const sparksAt=sparks(root,.012,460)
  let side=-1,count=1
  let strikeTime=-1,origin=0,force=0
  function draw(time){
    for(const [i,b] of bobs.entries()){
      b.joint.rotation.z=angles[i]
      // A short pulse crosses the touching row in the direction of transfer.
      const age=time-strikeTime-Math.abs(i-origin)*.018
      const pulse=age<0?0:force*Math.exp(-age*12)
      const lift=Math.abs(angles[i])/maxAngle
      lit(b.heat,.68+6*pulse+1.4*lift)
      b.shell.material.emissive.copy(light.lightTint.value)
        .multiplyScalar(light.lightPower.value*(.084*lift+1.05*pulse))
    }
    sparksAt.emit(time,0,0)
  }
  draw(0)
  return {root,pressTarget,focusWidth:2.29,axis:'x',tap:true,reach:length*sin(maxAngle),
    label:'振幅',gesture:'端の一球か二球を引いて離す',
    contact(point){
      const {x,y}=root.worldToLocal(point.clone())
      let nearest=Infinity,contactIndex=0
      for(let i=0;i<5;i++){
        const d=Math.hypot(x-anchor(i)-length*sin(angles[i]),y-top+length*cos(angles[i]))
        if(d<nearest){nearest=d;contactIndex=i}
      }
      side=x<0?-1:1
      count=contactIndex===0||contactIndex===4?1:2
    },
    sweep(sign){side=sign},
    createMotion(auto,delay,voice){
      let time=0,next=delay+.24,rebound=1,held=false,q=0,cycle=0,moved=false
      function impact(index,fromLeft,strength){
        if(strength<.075||time-strikeTime<.095)return
        strikeTime=time
        origin=fromLeft?index:index+1
        force=Math.min(1,strength)
        const a=angles[index]
        sparksAt.origin.set(anchor(index)+radius+length*sin(a),top-length*cos(a),.02)
        sparksAt.direction.set(fromLeft ? .41 : -.41,.85,.56)
        sparksAt.emit(Math.max(.001,time),.163*force,force)
        voice?.hit(index,force,auto)
      }
      function pull(value){
        if(!held)moved=false
        held=true
        q=clamp(value,0,1)
      }
      function release(){
        if(!held)return
        held=false
        if(!moved){
          // A tap injects momentum at the contact without teleporting a
          // pendulum to the top of its arc.
          angles.fill(0)
          speed.fill(0)
          for(let i=0;i<count;i++)speed[side<0?4-i:i]=-side*4*q
          impact(side<0?count-1:4-count,side<0,q)
        }
        q=0
      }
      function step(dt){
        const damping=3.5/(1+.84*rebound)
        for(let i=0;i<5;i++){
          if(held){
            moved=true
            const lifted=side<0?i<count:i>=5-count
            const target=lifted?side*Math.asin(q*sin(maxAngle)):0
            angles[i]+=(target-angles[i])*(1-Math.exp(-dt*70))
            speed[i]=0
          }else{
            speed[i]-=dt*(gravity*sin(angles[i])+damping*speed[i])
            angles[i]+=dt*speed[i]
            if(Math.abs(angles[i])+Math.abs(speed[i])<.001)angles[i]=speed[i]=0
          }
        }
        if(held)return
        // Equal radii and tangent spacing mean neighbours touch at equal
        // angles. Exchange trajectories at a crossing, including the fraction
        // of the step after impact. This preserves one- and two-ball transfers.
        for(let i=1;i<5;i++)for(let j=i;j>0&&angles[j]<angles[j-1];j--){
          const left=j-1,a=angles[left],v=speed[left]
          impact(left,v>-speed[j],(v-speed[j])/4.2)
          angles[left]=angles[j]
          angles[j]=a
          speed[left]=speed[j]
          speed[j]=v
        }
      }
      return {get auto(){return auto},get q(){return q},
        set rebound(value){rebound=value},
        toggle(wait=0){release();auto=!auto;next=time+wait+.24},
        press(value){auto=false;pull(value)},release,
        tick(dt){
          time+=dt
          if(auto&&time>=next){
            if(!held){
              side=cycle%2?1:-1
              count=cycle++%2+1
            }
            pull(.83*T.MathUtils.smootherstep(time-next,0,.78))
            if(time-next>.91){release();next=time+5.35}
          }
          const n=Math.ceil(dt*240)
          for(let i=0;i<n;i++)step(dt/n)
          draw(time)
        }}
    }}
}
