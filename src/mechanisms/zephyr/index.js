import * as T from 'three'
import { canvasCloth } from '../../materials/canvasCloth.js'
import { createTrail } from '../../particles/trail.js'

const folds=8, cols=folds*16, rows=48
const crossing=.72
const tau=2*Math.PI

export function create(){
  const root=new T.Group()
  const bronze=new T.MeshStandardMaterial({color:0x706253,roughness:.43,metalness:.52})
  const gold=new T.MeshStandardMaterial({color:0xe8b284,roughness:.22,metalness:.91})
  function disk(r,h,y,material){
    const mesh=new T.Mesh(new T.CylinderGeometry(r,r,h,128),material)
    mesh.position.y=y
    root.add(mesh)
  }
  disk(.64,.047,-.023,bronze)
  disk(.641,.003,-.04,gold)
  const geometry=new T.PlaneGeometry(1,1,cols,rows)
  const pos=geometry.attributes.position
  pos.setUsage(T.DynamicDrawUsage)
  const energy={value:0},front={value:-2},wind={value:1},strength={value:0}
  const cloth=canvasCloth(energy,null,folds,{front,wind,strength})
  const veil=new T.Mesh(geometry,cloth)
  root.add(veil)

  // The top row of the interactive mesh is the actual emitter line.
  const outlets=Array.from({length:folds+1},(_,i)=>{
    const origin=new T.Vector3(),direction=new T.Vector3()
    const emit=createTrail(root,origin,direction,.014,920)
    return {origin,direction,emit,index:i*cols/folds,u:i/folds}
  })
  let start=-10,force=0,previousTime=0,travel=1
  function sweep(sign){travel=sign}
  function release(q,time){
    start=time
    force=Math.max(0,q)
    wind.value=travel
  }
  function update(q,time,drive=0,rebound=1){
    const age=time-start
    const dt=Math.max(0,time-previousTime)
    previousTime=time
    front.value=age/crossing
    strength.value=force
    energy.value=.6*q+drive*2.5
    // Keep the foot fixed. Adjacent pleats share one continuous bowed sheet.
    for(let i=0;i<=cols;i++){
      const u=i/cols
      const pleat=Math.cos(tau*folds*u)
      const path=wind.value>0?u:1-u
      const height=1.03+.19*T.MathUtils.smootherstep(u,0,1)+.01*pleat
      const flutter=.016*Math.sin(time*1.8+u*5)
      for(let j=0;j<=rows;j++){
        const v=j/rows, h=1-v
        const d=front.value-path+.19*v
        const wave=force*Math.exp(-17*d*d)*Math.cos(12*d)*Math.sqrt(rebound)
        const bend=.075*Math.sin(tau*h)+.025*Math.sin(3*h+u*4)*h
        const offset=travel*.132*q+wind.value*.096*wave
        const x=(u-.5)*1.14+bend+h*(flutter+offset)
        const y=.003+h*(height-.045*q*q+.021*wave)
        const z=.092*Math.sin(tau*(u-.1))+.043*pleat
          +h*(.025*Math.sin(5*h+u*3+time)+.085*q+.092*wave)
        pos.setXYZ(j*(cols+1)+i,x,y,z)
      }
    }
    pos.needsUpdate=true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    for(const o of outlets){
      o.origin.fromBufferAttribute(pos,o.index)
      const path=wind.value>0?o.u:1-o.u
      const delay=age-crossing*path
      // Integrate each short puff over the frame to keep the count independent of FPS.
      const puff=T.MathUtils.smoothstep(delay,-.035,.12)-T.MathUtils.smoothstep(delay-dt,-.035,.12)
      const manualPath=travel>0?o.u:1-o.u
      const manual=drive*dt*1.55*Math.exp(-32*(manualPath-q)**2)
      o.direction.set(.44*(manual>0.001?travel:wind.value),1,.15*Math.sin(o.u*tau))
      o.emit(time,.46*force*puff+manual,Math.min(1,drive+force*Math.exp(-65*delay*delay)))
    }
  }
  update(0,0)
  return {root,pressTarget:veil,axis:'x',sweep,release,update,
    label:'風',gesture:'横になぞって離す'}
}
