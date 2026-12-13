import * as T from 'three'
import { plinth,sparks,invisible } from '../material/base.js'
import { light } from '../../core/light.js'

const {sin,cos,PI}=Math
const count=15,pitch=.08,steps=24
const middle=(count-1)/2

// Both halves of the carved rim meet at the horns. The front and back
// sweep in opposite directions to put a twist through the plane of strings.
function rim(a,out=new T.Vector3()){
  const u=(1-cos(a))*.5
  return out.set(-.67*cos(a),.85+.36*u+(.51+.3*cos(a))*sin(a)-.23*sin(a)**2,
    .182*sin(2*a))
}

export function create(){
  const root=new T.Group()
  const {gold,bronze,drum}=plinth(root)
  drum(.32,.035,0,bronze)
  drum(.308,.008,.035,gold)
  drum(.084,.12,.043,gold,64,.043).position.set(-.19,.103,-.1)
  const lacquer=new T.MeshPhysicalMaterial({color:0xce915e,roughness:.29,metalness:.23,clearcoat:1,
    clearcoatRoughness:.14,envMapIntensity:1.5})
  const brass=new T.MeshStandardMaterial({color:0xffcc83,metalness:.78,roughness:.24,envMapIntensity:2.15})
  const curve=new T.Curve()
  curve.getPoint=(t,out)=>rim(t*2*PI,out)
  const shell=new T.TubeGeometry(curve,192,.048,20,true)
  const p=shell.attributes.position
  const v=new T.Vector3(),centre=new T.Vector3()
  for(let i=0;i<=192;i++){
    const a=shell.parameters.path.getUtoTmapping(i/192)*2*PI
    rim(a,centre)
    for(let j=0;j<=20;j++){
      const k=i*21+j
      v.fromBufferAttribute(p,k).sub(centre)
      v.multiplyScalar(.93-.36*sin(a)-.18*cos(2*a))
      p.setXYZ(k,centre.x+v.x,centre.y+v.y,centre.z+1.24*v.z)
    }
  }
  shell.computeVertexNormals()
  root.add(new T.Mesh(shell,lacquer))
  // Fine gilt inlays follow the actual contour of the lacquer.
  for(const j of [1,4,9,13,17]){
    const line=Array.from({length:192},(_,i)=>new T.Vector3().fromBufferAttribute(p,21*i+j))
    root.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(line,true),192,.004,6,true),brass))
  }
  const pressTarget=new T.Mesh(new T.PlaneGeometry(1.42,1.32),invisible())
  pressTarget.position.y=.71
  root.add(pressTarget)

  const pearls=new T.InstancedMesh(new T.SphereGeometry(.022,16,10),new T.MeshBasicMaterial(),count)
  const pins=new T.InstancedMesh(new T.SphereGeometry(.017,12,8),brass,2*count)
  root.add(pearls,pins)
  const pose=new T.Object3D()
  const wires=new T.BufferGeometry()
  const vertices=new T.BufferAttribute(new Float32Array(count*(steps+1)*2*3),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(vertices.array.length),3).setUsage(T.DynamicDrawUsage)
  const indices=[]
  const strings=Array.from({length:count},(_,i)=>{
    const x=(i-middle)*pitch
    const a=Math.acos(-x/.67)
    const bottom=rim(-a),top=rim(a)
    for(const [end,pos] of [bottom,top].entries()){
      pose.position.copy(pos)
      pose.position.z+=end ? .039 : .084
      pose.scale.set(1,1,2)
      pose.updateMatrix()
      pins.setMatrixAt(i*2+end,pose.matrix)
    }
    for(let j=0;j<steps;j++){
      const k=(i*(steps+1)+j)*2
      indices.push(k,k+1,k+2,k+1,k+3,k+2)
    }
    return {bottom,top,at:-10,strength:0,back:false,from:0}
  })
  wires.setAttribute('position',vertices)
  wires.setAttribute('color',colors)
  wires.setIndex(indices)
  const mesh=new T.Mesh(wires,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}))
  mesh.frustumCulled=false
  root.add(mesh)
  const trail=sparks(root,.01,640)
  const base=new T.Color(0xffd994),color=new T.Color(),goldLight=new T.Color()
  function draw(time,rebound){
    let level=0
    const tint=light.lightTint.value,power=light.lightPower.value
    for(const [i,s] of strings.entries()){
      const age=time-s.at
      const energy=s.strength*Math.exp(-age*4.6/(1+rebound*.46))
      const phase=age*(32+i*.91)
      const amplitude=.044*energy*sin(phase)
      const rest=.5+.29*sin(PI*(i/middle-.46))
      const travel=Math.min(1,age/.32)
      const pulse=T.MathUtils.lerp(s.from,s.back?0:1,travel)
      const u=T.MathUtils.lerp(rest,pulse,Math.min(1,energy*4))
      level=Math.max(level,energy)
      for(let j=0;j<=steps;j++){
        const t=j/steps,k=(i*(steps+1)+j)*2
        v.lerpVectors(s.bottom,s.top,t)
        v.x+=amplitude*sin(PI*t)
        const w=.0055+.004*energy
        const glint=Math.exp(-95*(t-u)**2)
        color.copy(tint).multiplyScalar(power*energy*(2+7*glint)).add(goldLight.copy(base).multiplyScalar(.67+glint))
        for(let b=0;b<2;b++){
          vertices.setXYZ(k+b,v.x+(b?1:-1)*w,v.y,v.z)
          colors.setXYZ(k+b,color.r,color.g,color.b)
        }
      }
      pose.position.lerpVectors(s.bottom,s.top,u)
      pose.position.x+=amplitude*sin(PI*u)
      pose.scale.setScalar(.88+energy*.8)
      pose.updateMatrix()
      pearls.setMatrixAt(i,pose.matrix)
      color.copy(tint).multiplyScalar(power*(.36+8*energy)).add(goldLight.copy(base).multiplyScalar(.86))
      pearls.setColorAt(i,color)
    }
    vertices.needsUpdate=colors.needsUpdate=true
    pearls.instanceMatrix.needsUpdate=pearls.instanceColor.needsUpdate=true
    trail.emit(time,0,0)
    return level
  }
  draw(0,1)

  return {root,pressTarget,label:'響き',action:'奏でる',gesture:'弦をなぞり、離して逆順に聴く',
    createMotion(auto,delay,voice){
      let time=0,next=delay+.32,level=0,rebound=1,cycle=0,last=null
      const stroke=[],queue=[]
      function pluck(i,back,y){
        const s=strings[i]
        s.at=time
        s.back=back
        s.from=y===undefined?(back ? .91 : .09):T.MathUtils.clamp((y-s.bottom.y)/(s.top.y-s.bottom.y),.09,.91)
        s.strength=back ? .53 : 1
        voice?.hit(i,s.strength,auto)
        trail.origin.lerpVectors(s.bottom,s.top,s.from)
        trail.direction.set(.2*cos(i),back?-.68:.82,.28)
        trail.emit(Math.max(.001,time),.035*s.strength,.6)
      }
      function echo(start){
        let at=start+.28
        for(let i=stroke.length-1;i>=0;i--){
          const note=stroke[i]
          queue.push({at,index:note.index,back:true})
          if(i)at+=T.MathUtils.clamp(note.at-stroke[i-1].at,.055,.42)
        }
        stroke.length=0
      }
      function trace(point){
        const {x,y}=root.worldToLocal(point.clone())
        const index=T.MathUtils.clamp(Math.round(x/pitch)+middle,0,count-1)
        if(last===null){
          auto=false
          queue.length=stroke.length=0
          last=index
          pluck(index,false,y)
          stroke.push({index,at:time})
        }
        // Fill skipped strings even when pointer events arrive a frame apart.
        while(last!==index){
          last+=Math.sign(index-last)
          pluck(last,false,y)
          stroke.push({index:last,at:time})
          if(stroke.length>count*2)stroke.shift()
        }
      }
      function phrase(){
        queue.length=stroke.length=0
        last=null
        const notes=[[1,3,5,7,8,12],[13,10,9,6,4],[2,7,9,5,8,12,14]][cycle++%3]
        for(const [j,index] of notes.entries()){
          const note={index,at:time+.135*j}
          queue.push(note)
          stroke.push(note)
        }
        echo(stroke.at(-1).at)
      }
      return {trace,end(){echo(time);last=null},
        advance(){auto=false;phrase()},
        get q(){return level},get auto(){return auto},
        set rebound(v){rebound=v},
        toggle(wait=0){auto=!auto;next=time+wait+.14;queue.length=stroke.length=0;last=null},
        tick(dt){
          time+=dt
          if(auto&&time>=next){phrase();next=time+6.4}
          while(queue.length&&queue[0].at<=time){
            const {index,back}=queue.shift()
            pluck(index,back)
          }
          level=draw(time,rebound)
        }}
    }}
}
