import * as T from 'three'
import { canvasCloth } from '../../materials/canvasCloth.js'
import { createTrail } from '../../particles/trail.js'

const folds=8, cols=folds*16, rows=48
const crossing=.72
const tau=2*Math.PI
const smooth=T.MathUtils.smoothstep

// A ruled sail: straight rulings join an S-curve on the plinth to a top edge
// that bows the other way, so the sheet twists through its height.
export function foot(u){
  return [(u-.5)*1.12,.003,.25*Math.sin(tau*(u-.5))]
}
export function crest(u){
  return [(u-.5)*1.26,1.02+.2*T.MathUtils.smootherstep(u,0,1)+.05*Math.sin(Math.PI*u),-.23*Math.sin(tau*(u-.5))+.04]
}
// Pleats deepen around a fixed attractor high on the sail.
const attractor={u:.32,h:.72}
export function pleatDepth(u,h){
  return .022+.05*Math.exp(-((u-attractor.u)**2+.45*(h-attractor.h)**2)/.07)
}
// A travelling crest followed by a decaying wake. d is the distance behind the front.
export function swell(d){
  const lead=Math.exp(-10*d*d)*Math.cos(10*d)
  const wake=d>0?.62*Math.exp(-2.6*d)*Math.sin(15*d)*smooth(d,0,.16):0
  return lead+wake
}
function reach(d){
  return Math.exp(-10*d*d)+(d>0?.7*Math.exp(-2.6*d)*smooth(d,0,.16):0)
}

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
  // The S-curve footing is inlaid in gold, so the sail's plan reads at rest.
  const track=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(
    Array.from({length:33},(_,i)=>new T.Vector3(...foot(i/32)))),96,.007,8),gold)
  root.add(track)

  const geometry=new T.PlaneGeometry(1,1,cols,rows)
  const pos=geometry.attributes.position
  pos.setUsage(T.DynamicDrawUsage)
  const energy={value:0},front={value:-2},wind={value:1},strength={value:0}
  const cloth=canvasCloth(energy,null,folds,{front,wind,strength})
  const veil=new T.Mesh(geometry,cloth)
  veil.frustumCulled=false
  root.add(veil)

  // Fixed per-column frame: the two edge curves, and a plan normal for each height.
  const columns=Array.from({length:cols+1},(_,i)=>{
    const u=i/cols, e=1e-3
    const a=foot(u),b=crest(u)
    const ta=foot(Math.min(1,u+e)).map((v,k)=>v-foot(Math.max(0,u-e))[k])
    const tb=crest(Math.min(1,u+e)).map((v,k)=>v-crest(Math.max(0,u-e))[k])
    // Sharp folds, rounded only at the very crease.
    const pleat=Math.asin(.97*Math.cos(tau*folds*u))/Math.asin(.97)
    return {i,u,a,b,ta,tb,pleat}
  })
  const depth=Float32Array.from({length:(cols+1)*(rows+1)},(_,k)=>{
    const i=k%(cols+1),j=Math.floor(k/(cols+1))
    return pleatDepth(i/cols,1-j/rows)
  })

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
    const gain=force*Math.sqrt(rebound)
    // While dragging, the finger's place along the sail acts as a second attractor.
    const held=Math.max(0,q)
    for(const c of columns){
      const {i,u,a,b,ta,tb,pleat}=c
      const path=wind.value>0?u:1-u
      const manualPath=travel>0?u:1-u
      const near=held*Math.exp(-((manualPath-held)**2)/.03)
      for(let j=0;j<=rows;j++){
        const v=j/rows, h=1-v
        const d=front.value-path+.19*v
        const w=gain*swell(d)
        const open=gain*reach(d)
        // Plan normal of the ruling at this height.
        let tx=ta[0]+(tb[0]-ta[0])*h, tz=ta[2]+(tb[2]-ta[2])*h
        const tl=Math.hypot(tx,tz)
        tx/=tl
        tz/=tl
        const nx=-tz, nz=tx
        const breathe=.012*Math.sin(time*1.6+u*4+h*2)
        const fold=(depth[j*(cols+1)+i]+.15*open*h**.8+.09*near*h)*pleat
        const bulge=h**1.2*(.3*w+.1*held+breathe)
        const lean=h*h*(.11*wind.value*w+travel*.12*held)
        const x=a[0]+(b[0]-a[0])*h+nx*(fold+bulge)+tx*lean
        const y=a[1]+(b[1]-a[1])*h*(1-.06*held*held)+.045*w*h
        const z=a[2]+(b[2]-a[2])*h+nz*(fold+bulge)+tz*lean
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
      const puff=smooth(delay,-.035,.12)-smooth(delay-dt,-.035,.12)
      const manualPath=travel>0?o.u:1-o.u
      const manual=drive*dt*1.55*Math.exp(-32*(manualPath-q)**2)
      o.direction.set(.44*(manual>0.001?travel:wind.value),1,.15*Math.sin(o.u*tau))
      o.emit(time,.62*force*puff+manual,Math.min(1,drive+force*Math.exp(-65*delay*delay)))
    }
  }
  update(0,0)
  return {root,pressTarget:veil,axis:'x',sweep,release,update,focusWidth:2.1,
    label:'風',gesture:'横になぞって離す'}
}
