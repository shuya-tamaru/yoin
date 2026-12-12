import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createTrail } from '../../particles/trail.js'
import { light } from '../../core/light.js'

const size=5, pitch=.178, width=size*pitch
const zAxis=new T.Vector3(0,0,1),yAxis=new T.Vector3(0,1,0)
const smooth=T.MathUtils.smoothstep

// Integer coordinates in half-tile units make adjacency continuous across
// corners. A wave visits the four neighbours of each square, never diagonals.
export function surfaceGrid(){
  const tiles=[]
  for(const axis of [zAxis,new T.Vector3(1,0,0),yAxis]){
    for(const sign of [1,-1]){
      const normal=axis.clone().multiplyScalar(sign)
      const rotation=new T.Quaternion().setFromUnitVectors(zAxis,normal)
      for(let row=0;row<size;row++)for(let col=0;col<size;col++){
        const point=new T.Vector3(2*col-size+1,2*row-size+1,size).applyQuaternion(rotation)
        tiles.push({point,normal,rotation,row,col,at:Infinity,last:-10})
      }
    }
  }
  for(const t of tiles)t.neighbours=tiles.filter(o=>o!==t&&o.point.distanceToSquared(t.point)<4.01)
  for(const t of tiles)t.point.multiplyScalar(pitch/2)
  return tiles
}

export function create(){
  const root=new T.Group(),cube=new T.Group()
  const bronze=new T.MeshStandardMaterial({color:0x706253,metalness:.52,roughness:.43})
  const brass=new T.MeshStandardMaterial({color:0xeab37a,metalness:.83,roughness:.26})
  function disk(radius,height,y,mat){
    const m=new T.Mesh(new T.CylinderGeometry(radius,radius,height,96),mat)
    m.position.y=y
    root.add(m)
  }
  disk(.62,.047,-.023,bronze)
  disk(.621,.003,-.04,brass)
  disk(.255,.048,.024,brass)
  disk(.172,.1,.097,bronze)
  disk(.24,.022,.152,brass)
  cube.position.y=.645
  cube.rotation.y=-.51
  root.add(cube)
  const tiles=surfaceGrid()
  const core=new T.MeshBasicMaterial()
  cube.add(new T.Mesh(new RoundedBoxGeometry(.864,.864,.864,3,.03),core))
  // A static pick surface avoids holes under the cursor as tiles turn on edge.
  const pick=new T.Mesh(new T.BoxGeometry(.918,.918,.918),
    new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}))
  cube.add(pick)
  function batch(w,d,mat){
    const mesh=new T.InstancedMesh(new RoundedBoxGeometry(w,w,d,2,.006),mat,tiles.length)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    cube.add(mesh)
    return mesh
  }
  const frames=batch(.169,.023,new T.MeshStandardMaterial({
    color:0xdde2eb,metalness:.63,roughness:.28
  }))
  const panels=batch(.158,.009,new T.MeshStandardMaterial({
    color:0xffffff,metalness:.04,roughness:.41
  }))
  const backs=batch(.159,.007,new T.MeshBasicMaterial())
  const origin=new T.Vector3(),direction=new T.Vector3()
  const emit=createTrail(cube,origin,direction,.042,5000)
  const pose=new T.Object3D(),turn=new T.Quaternion(),color=new T.Color()
  const porcelain=new T.Color(0xf7faff)
  let time=0,auto=false,next=0,rebound=1,level=0,cycle=0,lastTone=-1,voice
  function wave(seed,manual){
    if(time-seed.last<.56)return
    const visited=new Set([seed]),queue=[seed]
    seed.distance=0
    for(const t of queue){
      const at=time+t.distance*.074
      if(at<t.at && at-t.last>.56){
        t.at=at
        t.manual=manual
        t.depth=t.distance
      }
      for(const n of t.neighbours){
        if(visited.has(n))continue
        visited.add(n)
        n.distance=t.distance+1
        queue.push(n)
      }
    }
  }
  function manual(seed){
    if(auto){
      auto=false
      for(const t of tiles)t.at=Infinity
    }
    wave(seed,true)
  }
  function trace(point){
    const local=cube.worldToLocal(point.clone())
    let nearest=tiles[0]
    for(const t of tiles)if(t.point.distanceToSquared(local)<nearest.point.distanceToSquared(local))nearest=t
    manual(nearest)
  }
  const starts=[0,24,12,54,110,20]
  function advance(){manual(tiles[starts[cycle++%starts.length]])}
  function tick(dt){
    time+=dt
    if(auto && time>=next){
      wave(tiles[starts[cycle++%starts.length]],false)
      next=time+3.55
    }
    const tint=light.lightTint.value
    const spill=1-Math.exp(-light.lightPower.value)
    frames.material.emissive.copy(tint).multiplyScalar(.16*spill)
    panels.material.emissive.copy(porcelain).multiplyScalar(.085).add(color.copy(tint).multiplyScalar(.12*spill))
    let active=0
    for(const [i,t] of tiles.entries()){
      if(time>=t.at){
        t.last=t.at
        t.at=Infinity
        if(t.manual && time-lastTone>.047 && t.normal.y>=0 && t.normal.x>=0 && t.normal.z>=0){
          voice?.tile((t.depth+t.row)%10,t.point.x*1.25)
          lastTone=time
        }
      }
      const age=time-t.last
      const open=smooth(age,0,.16)-smooth(age,.26,.51)
      const echo=Math.max(0,age-.51)
      const tilt=open*1.57+.18*rebound*Math.sin(29*echo)*Math.exp(-10*echo)
      if(open>.05)active++
      const lift=.016+.086*Math.abs(Math.sin(tilt))
      pose.position.copy(t.point).addScaledVector(t.normal,lift)
      pose.quaternion.copy(t.rotation).multiply(turn.setFromAxisAngle(yAxis,tilt))
      pose.updateMatrix()
      frames.setMatrixAt(i,pose.matrix)
      pose.translateZ(.014)
      pose.updateMatrix()
      panels.setMatrixAt(i,pose.matrix)
      const afterglow=Math.exp(-6*echo)
      color.copy(porcelain).lerp(tint,spill*(.28+.52*open+.16*afterglow))
      panels.setColorAt(i,color.multiplyScalar(.9+.05*((t.row+t.col)%3)))
      pose.translateZ(-.028)
      pose.updateMatrix()
      backs.setMatrixAt(i,pose.matrix)
      backs.setColorAt(i,color.copy(light.lightTint.value).multiplyScalar((.6+2.7*open)*light.lightPower.value))
      if(age>=.10 && age-dt<.10 && (t.normal.x+t.normal.y+t.normal.z)>0){
        origin.copy(t.point).addScaledVector(t.normal,.125)
        direction.copy(t.normal).multiplyScalar(.58)
        direction.y+=.55
        emit(time,.057,.54)
      }
    }
    emit(time,0,0)
    level=active/tiles.length
    core.color.copy(light.lightTint.value).multiplyScalar((.76+3.65*level)*light.lightPower.value)
    for(const mesh of [frames,panels,backs]){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
  tick(0)
  return {root,pressTarget:pick,label:'連動',action:'波を送る',gesture:'板を軽く叩くか、横になぞる',
    createMotion(play,delay,sound){
      auto=play
      next=delay+.35
      voice=sound
      return {tick,trace,advance,get q(){return level},get auto(){return auto},
        set rebound(value){rebound=value},
        toggle(){auto=!auto;next=time+.12}}
    }}
}
