import * as T from 'three'
import { plinth,glow,lit,sparks,invisible } from '../material/base.js'

const {sin,cos,PI}=Math
const teeth=32,step=2*PI/teeth
const clamp=T.MathUtils.clamp

export function create(){
  const root=new T.Group()
  const {gold,bronze,drum}=plinth(root)
  const iron=new T.MeshStandardMaterial({color:0x77767b,metalness:.84,roughness:.32,envMapIntensity:2.45})
  const steel=new T.MeshStandardMaterial({color:0xb5b2a8,metalness:.86,roughness:.21,envMapIntensity:2})
  const copper=new T.MeshStandardMaterial({color:0xe29853,metalness:.71,roughness:.29,envMapIntensity:2})
  const pivot=new T.Vector3(0,.736,0)
  const axle=new T.Group(),wheel=new T.Group()
  root.add(axle)
  axle.position.copy(pivot)
  axle.rotation.y=-.15
  axle.add(wheel)
  function add(parent,geo,mat,x,y,z){
    const mesh=new T.Mesh(geo,mat)
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  drum(.29,.033,0,bronze)
  drum(.28,.004,.033,gold)
  drum(.126,.69,.032,iron,48,.045).position.z=-.19
  add(axle,new T.CylinderGeometry(.054,.054,.24,48).rotateX(PI/2),gold,0,0,-.113)
  function lathe(profile,mat){
    const geo=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),112)
    add(wheel,geo.rotateX(PI/2),mat,0,0,0)
  }
  lathe([[.48,-.041],[.5,-.063],[.578,-.063],[.597,-.044],[.597,.044],
    [.578,.063],[.5,.063],[.48,.041],[.48,-.041]],iron)
  lathe([[0,-.078],[.137,-.078],[.153,-.054],[.153,.054],[.125,.082],[0,.082]],iron)
  for(const [r,w,mat,z] of [[.496,.009,copper,.061],[.567,.004,gold,.064],
    [.579,.005,steel,.062],[.128,.009,copper,.082],[.099,.004,gold,.084]]){
    add(wheel,new T.TorusGeometry(r,w,8,112),mat,0,0,z)
  }
  // Three swept vanes carved from the same casting. The polished leading
  // edges and a single copper stud keep the direction visible at low speed.
  const vane=new T.Shape()
  vane.moveTo(.09,-.065)
  vane.bezierCurveTo(.55,-.16,.39,.328,.245,.452)
  vane.lineTo(.151,.485)
  vane.bezierCurveTo(.318,.203,.232,.099,.086,.077)
  vane.closePath()
  const cast=new T.ExtrudeGeometry(vane,{depth:.052,bevelThickness:.014,bevelSize:.012,bevelSegments:3,
    curveSegments:30,material:0,extrudeMaterial:1})
  for(let i=0;i<3;i++)add(wheel,cast,[iron,steel],0,0,-.026).rotation.z=i*2*PI/3
  add(wheel,new T.SphereGeometry(.079,32,16),copper,0,0,.077).scale.z=.55
  const studs=new T.InstancedMesh(new T.SphereGeometry(.014,12,8),gold,teeth)
  const ridges=new T.InstancedMesh(new T.BoxGeometry(.021,.037,.08),steel,teeth)
  wheel.add(studs,ridges)
  const pose=new T.Object3D()
  for(let i=0;i<teeth;i++){
    const a=i*step
    pose.rotation.z=a
    pose.position.set(.6*sin(a),-.6*cos(a),0)
    pose.updateMatrix()
    ridges.setMatrixAt(i,pose.matrix)
    pose.position.set(.532*sin(a),-.532*cos(a),.063)
    pose.scale.setScalar(i===0?1.8:1)
    pose.updateMatrix()
    studs.setMatrixAt(i,pose.matrix)
    pose.scale.setScalar(1)
  }
  const heat=glow()
  drum(.119,.062,.036,iron,8,.088)
  drum(.082,.011,.098,gold,8)
  drum(.063,.01,.109,heat,8,.043)
  const flint=add(root,new T.SphereGeometry(.033,16,8),heat,0,.118,0)
  const spray=sparks(root,.009,980)
  spray.origin.copy(flint.position)
  const pick=add(axle,new T.CylinderGeometry(.683,.683,.23,72).rotateX(PI/2),invisible(),0,0,0)
  lit(heat,.5)
  return {root,pressTarget:pick,pivot,label:'回転',action:'回す',gesture:'輪を回して離すと、火花が散る',
    createMotion(auto,delay,voice){
      let time=0,next=delay+.23,held=false,spin=0,turn=0,travel=0,drag=0
      let last=-1,heatLevel=0,rebound=1,cycle=0
      function rotate(delta){
        const before=Math.floor(turn/step)
        turn+=delta
        wheel.rotation.z=turn
        const clicks=Math.abs(Math.floor(turn/step)-before)
        if(!clicks)return
        const energy=Math.min(1,Math.abs(spin)/8+.15)
        heatLevel=energy
        spray.direction.set(Math.sign(delta)*1.28,.29,.4)
        spray.emit(Math.max(.001,time),Math.min(clicks,4)*.038*energy,energy)
        if(time-last>.079){
          voice?.hit(Math.abs(before)%4,energy,auto)
          last=time
        }
      }
      function kick(){spin=cycle++%2?9.8:-9.8}
      return {get auto(){return auto},get q(){return Math.min(1,Math.abs(spin)/11)},
        set rebound(v){rebound=v},
        toggle(wait=0){held=false;auto=!auto;next=time+wait+.3},
        advance(){auto=false;kick()},
        spin(delta){
          if(!held){held=true;auto=false;spin=travel=drag=0}
          travel+=Math.abs(delta)
          drag-=delta
          rotate(-delta)
        },
        release(){
          if(!held)return
          held=false
          if(travel<.09)kick()
          else if(drag)spin=clamp(spin*.5+drag*37,-14,14)
        },
        tick(dt){
          time+=dt
          if(auto&&time>=next){kick();next=time+6.5}
          if(held){
            if(dt>0)spin=clamp(.45*spin+.55*drag/dt,-14,14)
            drag=0
          }else{
            const dragForce=(1.65+.49*Math.abs(spin))/(.64+.34*rebound)
            spin=Math.sign(spin)*Math.max(0,Math.abs(spin)-dt*dragForce)
            rotate(spin*dt)
          }
          heatLevel*=Math.exp(-dt*9)
          lit(heat,.54+heatLevel*7)
          spray.emit(time,0,0)
        }}
    }}
}
