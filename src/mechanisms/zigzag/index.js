import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { light } from '../../core/light.js'
import { createTrail } from '../../particles/trail.js'

const length=.394, travel=.43, axle=.607
const smooth=T.MathUtils.smoothstep

// The opposing diagonals meet at their midpoints. Only the angle changes.
export function linkage(q){
  const x=.119+travel/4*q
  const y=Math.sqrt(length*length-x*x)
  const points=[]
  for(let i=-4;i<=4;i++){
    if(i%2)points.push([i*x,axle+y],[i*x,axle-y])
    else points.push([i*x,axle])
  }
  return points
}

export function create(){
  const root=new T.Group()
  const brass=new T.MeshStandardMaterial({color:0xffc68b,metalness:.83,roughness:.22})
  const bronze=new T.MeshStandardMaterial({color:0x706253,metalness:.52,roughness:.43})
  const dark=new T.MeshStandardMaterial({color:0x3e3028,metalness:.72,roughness:.34})
  const enamel=new T.MeshStandardMaterial({color:0xffe2bb,roughness:.32,metalness:.15})
  const bolts=new T.MeshBasicMaterial()
  const glass=new T.MeshBasicMaterial()
  glass.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 lens;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nlens=position.xy/.024;')
    shader.fragmentShader='varying vec2 lens;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        vec2 highlight=lens-vec2(-.31,.39);
        outgoingLight*=1.45-.94*smoothstep(.05,1.,dot(lens,lens));
        outgoingLight+=vec3(.8)*exp(-19.*dot(highlight,highlight));
        #include <opaque_fragment>
      `)
  }
  function part(geo,mat,y,z=0){
    const obj=new T.Mesh(geo,mat)
    obj.position.set(0,y,z)
    root.add(obj)
    return obj
  }
  part(new T.CylinderGeometry(.602,.602,.047,96),bronze,-.023)
  part(new T.CylinderGeometry(.603,.603,.003,96),brass,-.04)
  part(new T.CylinderGeometry(.126,.18,.054,64),brass,.027,-.11)
  part(new T.CylinderGeometry(.043,.084,axle-.05,32),dark,(axle+.05)/2,-.11)
  part(new T.CylinderGeometry(.054,.054,.17,48),brass,axle,-.087).rotation.x=Math.PI/2

  // Keep the gaps draggable as the diamonds open.
  const pick=part(new T.BoxGeometry(1,1,.14),
    new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}),axle)
  function batch(geometry,material,count){
    const mesh=new T.InstancedMesh(geometry,material,count)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    root.add(mesh)
    return mesh
  }
  const rails=batch(new RoundedBoxGeometry(length+.019,.058,.027,3,.009),brass,16)
  const inserts=batch(new RoundedBoxGeometry(length-.081,.031,.006,2,.003),enamel,16)
  const strip=batch(new RoundedBoxGeometry(length-.125,.006,.004,2,.002),bolts,16)
  function rivets(r,d,mat){
    return batch(new T.CylinderGeometry(r,r,d,32).rotateX(Math.PI/2),mat,13)
  }
  const pins=rivets(.045,.096,dark)
  const rings=rivets(.037,.012,brass)
  const lenses=rivets(.024,.009,glass)
  const pose=new T.Object3D(),color=new T.Color()
  const outlets=linkage(0).map(([x,y])=>{
    const origin=new T.Vector3()
    const direction=new T.Vector3(Math.sign(x)*.54,y<axle?.36:1,.28)
    return {origin,emit:createTrail(root,origin,direction,.018,720)}
  })
  let last=0,start=-10,force=0
  function release(q,time){start=time;force=Math.max(0,q)}
  function update(q,time,drive=0){
    const dt=Math.max(0,time-last),age=time-start
    last=time
    const points=linkage(q)
    pick.scale.set(2*points[12][0]+.098,2*(points[1][1]-axle)+.098,1)
    const tint=light.lightTint.value,power=light.lightPower.value
    const glow=points.map(([x,y],i)=>{
      const rank=Math.round(4-Math.abs(x)/(.119+travel*q/4))
      const t=age-.065-rank*.052
      const flash=force*Math.exp(-((t/.052)**2))
      const scale=(i===6?1.36:i===0||i===12?1.18:1)
      pose.rotation.set(0,0,0)
      pose.scale.set(scale,scale,1)
      pose.position.set(x,y,0)
      pose.updateMatrix()
      pins.setMatrixAt(i,pose.matrix)
      pose.position.z=.054
      pose.updateMatrix()
      rings.setMatrixAt(i,pose.matrix)
      pose.position.z=.064
      pose.updateMatrix()
      lenses.setMatrixAt(i,pose.matrix)
      const brightness=.88+.72*Math.max(0,q)+1.58*drive+7*flash
      lenses.setColorAt(i,color.copy(tint).multiplyScalar(brightness*power))
      const jet=outlets[i]
      jet.origin.set(x,y,.075)
      const pulse=smooth(t,-.031,.055)-smooth(t-dt,-.031,.055)
      jet.emit(time,.36*force*pulse+.35*drive*dt,Math.min(1,flash+drive))
      return brightness
    })
    pose.scale.setScalar(1)
    // Separate front and rear rails in depth so their crossings never intersect.
    let index=0
    for(let k=0;k<12;k+=3){
      for(const [a,b] of [[k,k+1],[k,k+2],[k+1,k+3],[k+2,k+3]]){
        const [x,y]=points[a],[u,v]=points[b]
        pose.position.set((x+u)/2,(y+v)/2,v>y?.018:-.018)
        pose.rotation.z=Math.atan2(v-y,u-x)
        pose.updateMatrix()
        rails.setMatrixAt(index,pose.matrix)
        pose.position.z+=.016
        pose.updateMatrix()
        inserts.setMatrixAt(index,pose.matrix)
        pose.position.z+=.005
        pose.updateMatrix()
        strip.setMatrixAt(index,pose.matrix)
        strip.setColorAt(index,color.copy(tint).multiplyScalar(.34*(glow[a]+glow[b])*power))
        index++
      }
    }
    for(const mesh of [rails,inserts,strip,pins,rings,lenses]){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
  update(0,0)
  return {root,pressTarget:pick,axis:'x',outward:travel,label:'伸び',
    gesture:'左右どちらかの端を外に引いて離す',focusWidth:2.42,
    spring:{stiffness:137,damping:12.8},release,update}
}
