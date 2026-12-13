import * as T from 'three'
import { plinth,glow,lit,sparks,invisible } from '../material/base.js'
import { goldfish,washi } from './summer.js'

const {sin,cos,PI}=Math
const limit=.46,length=.51,radius=.063

export function create(){
  const root=new T.Group()
  const {gold,bronze,drum}=plinth(root)
  const cord=new T.MeshStandardMaterial({color:0x95432a,emissive:0x341507})
  function mesh(parent,geo,mat,y=0){
    const part=new T.Mesh(geo,mat)
    part.position.y=y
    parent.add(part)
    return part
  }
  function hoop(parent,r,w,mat,y){
    mesh(parent,new T.TorusGeometry(r,w,8,96),mat,y).rotation.x=PI/2
  }
  drum(.255,.032,0,bronze)
  drum(.25,.005,.032,gold)
  drum(.073,.058,0,gold).position.set(.413,.029,-.19)
  const hook=new T.CatmullRomCurve3([[.413,.05,-.19],[.478,.46,-.19],[.487,1.075,-.17],
    [.401,1.326,-.12],[.186,1.431,-.05],[0,1.426,0],[0,1.387,0]].map(p=>new T.Vector3(...p)))
  mesh(root,new T.TubeGeometry(hook,76,.013,10,false),gold)
  mesh(root,new T.TorusGeometry(.033,.008,10,48),cord,1.367)
  const bell=new T.Group()
  root.add(bell)
  bell.position.y=1.33
  const dome=new T.SphereGeometry(.386,96,54,0,2*PI,0,2.29)
  const crystal=new T.MeshPhysicalMaterial({
    color:0xe1eff7,roughness:.052,transparent:true,opacity:.155,depthWrite:false,
    clearcoat:1,envMapIntensity:2.2,side:T.DoubleSide
  })
  crystal.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
      diffuseColor.a+=edge*.44;
      outgoingLight+=vec3(.68,.92,1.)*(.11+edge*1.54);
      #include <opaque_fragment>
    `)
  }
  mesh(bell,dome,crystal,-.386)
  const enamel=mesh(bell,dome,new T.MeshBasicMaterial({map:goldfish(),transparent:true,
    opacity:.53,alphaTest:.02,side:T.FrontSide,depthWrite:false}),-.386)
  enamel.renderOrder=2
  hoop(bell,.29,.011,crystal,-.641)
  hoop(bell,.047,.008,gold,-.003)
  const fire=glow()
  hoop(bell,.29,.004,fire,-.641)
  const arm=new T.Group()
  arm.position.y=-.177
  bell.add(arm)
  mesh(bell,new T.CylinderGeometry(.005,.005,.18,10),cord,-.087)
  mesh(arm,new T.CylinderGeometry(.005,.005,length,10),cord,-length/2)
  mesh(arm,new T.SphereGeometry(radius,32,20),gold,-length)
  hoop(arm,radius,.003,fire,-length)
  const tail=new T.Group()
  arm.add(tail)
  tail.position.y=-length
  mesh(tail,new T.CylinderGeometry(.004,.004,.117,8),cord,-.058)
  const paper=new T.PlaneGeometry(.158,.43,8,24)
  const pos=paper.attributes.position,uv=paper.attributes.uv
  const strip=mesh(tail,paper,new T.MeshStandardMaterial({map:washi(),
    emissive:0x271707,roughness:.86,side:T.DoubleSide}))
  strip.frustumCulled=false
  const pick=mesh(root,new T.BoxGeometry(.87,1.34,.65),invisible(),.68)
  const trail=sparks(root,.013,640)
  let angle=0,speed=0,sway=0,drift=0,flutter=0,flash=0,side=1
  function draw(time){
    bell.rotation.z=sway
    bell.rotation.y=.55*flutter+1.45*sway
    arm.rotation.z=angle
    tail.rotation.z=-angle-sway+flutter*.44
    lit(fire,.46+flash*7)
    for(let i=0;i<pos.count;i++){
      const u=uv.getX(i)-.5,v=1-uv.getY(i)
      const a=.32-.52*v+flutter*v
      const bend=.091*flutter*v*v
      pos.setXYZ(i,.158*u*cos(a)+bend,-.111-.43*v+bend*bend*1.45,
        .158*u*sin(a)+.034*sin(5*v+time*9)*v*flutter)
    }
    pos.needsUpdate=true
    paper.computeVertexNormals()
    trail.emit(time,0,0)
  }
  draw(0)
  return {root,pressTarget:pick,axis:'x',reach:.36,tap:true,sweep(dir){side=dir},
    label:'風',gesture:'短冊を左右に引いて離す',
    createMotion(auto,delay,voice){
      let time=0,next=delay+.3,rebound=1,held=false,q=0,cycle=0
      function pull(value){
        held=true
        q=T.MathUtils.clamp(value,0,1)
        speed=0
      }
      function release(){
        if(!held)return
        held=false
        speed=-side*q*4.65
        q=0
      }
      function strike(sign){
        const energy=Math.min(1,Math.abs(speed)/4.15)
        drift+=sign*energy*1.45
        speed*=-Math.min(.91,.52+rebound*.11)
        if(energy<.095)return
        flash=energy
        voice?.hit(sign>0?1:0,energy,auto)
        trail.origin.set(sign*.29,-.641,0).applyQuaternion(bell.quaternion).add(bell.position)
        trail.direction.set(sign*.89,.26,.28)
        trail.emit(time,.132*energy,energy)
      }
      return {
        get q(){return q},get auto(){return auto},
        set rebound(v){rebound=v},
        press(value){auto=false;pull(value)},release,
        toggle(wait=0){release();auto=!auto;next=time+wait+.2},
        tick(dt){
          time+=dt
          if(auto&&time>=next){
            if(!held)side=cycle++%2?1:-1
            pull(T.MathUtils.smoothstep(time-next,0,.76))
            if(time-next>.84){release();next=time+5.7}
          }
          const steps=Math.ceil(dt*180),h=dt/steps
          for(let j=0;j<steps;j++){
            const prev=angle
            if(held)angle+=(side*q*limit-angle)*(1-Math.exp(-36*h))
            else{
              speed-=(24*sin(angle)+(.36+1/(1+rebound))*speed)*h
              angle+=speed*h
              if(Math.abs(angle)>limit){
                angle=Math.sign(angle)*limit
                strike(Math.sign(angle))
              }
            }
            flutter=T.MathUtils.clamp(flutter*Math.exp(-h*4.1)-(angle-prev)*1.34,-1.15,1.15)
            drift+=(37*((held ? .09*angle : 0)-sway)-4.4*drift)*h
            sway+=drift*h
            flash*=Math.exp(-h*9)
          }
          draw(time)
        }}
    }}
}
