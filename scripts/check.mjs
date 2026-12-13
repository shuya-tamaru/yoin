import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Color,Vector3 } from 'three'
import { emission } from '../src/core/light.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { createMotion } from '../src/core/motion.js'
import { arrange,stage } from '../src/core/gallery.js'
import { createComposer } from '../src/core/stage.js'
import { layout,mechanisms,studies,studio,sketches } from '../src/mechanisms/index.js'

// Keep Three's real buffer swaps, replacing just the GPU draw calls.
{
  const renderer={getSize:v=>v.set(940,755),getPixelRatio:()=>1,getRenderTarget:()=>null,setRenderTarget(){}}
  const composer=createComposer(renderer)
  const samples=[]
  composer.passes.forEach((pass,i)=>{
    pass.render=(_renderer,_write,read)=>{if(i===0)samples.push(read.samples)}
  })
  for(let i=0;i<60;i++){
    composer.setOverviewPlayback(i>=10&&i<50)
    if(i===21)composer.setSize(1200,800)
    if(i===39)composer.setPixelRatio(1.4)
    composer.render(1/60)
  }
  assert.deepEqual(samples,Array(60).fill(2))
  for(const pass of composer.passes)pass.dispose()
  composer.dispose()
}
console.log('Consistent MSAA across consecutive frames and resizes OK')

{
  const renderer={getSize:v=>v.set(640,480),getPixelRatio:()=>1,autoClear:true,outputColorSpace:'srgb',
    setRenderTarget(){},render(){assert.equal(this.autoClear,false)}}
  const composer=createComposer(renderer)
  const output=composer.passes[2]
  composer.setOverviewPlayback(true)
  const frame=dt=>output.render(renderer,composer.writeBuffer,composer.readBuffer,dt)
  frame(1/60)
  const fresh=output.material.blending
  frame(1/60)
  assert.notEqual(output.material.blending,fresh)
  const weight=output.material.blendAlpha
  assert.ok(weight>0&&weight<.5)
  frame(1/30)
  assert.ok(Math.abs(output.material.blendAlpha-(1-(1-weight)**2))<1e-6)
  composer.setSize(800,600)
  frame(1/60)
  assert.equal(output.material.blending,fresh)
  assert.equal(renderer.autoClear,true)
  for(const pass of composer.passes)pass.dispose()
  composer.dispose()
}
console.log('Overview frame smoothing and resize reset OK')

{
  const ids=layout.map(p=>p.type)
  assert.equal(ids.length,20)
  assert.equal(new Set(ids).size,20)
  assert.ok(ids.every(id=>mechanisms.filter(m=>m.id===id).length===1))
  assert.deepEqual(ids.slice(12),studio.map(s=>s.id))
  assert.deepEqual(ids.slice(-2),['mirror','eclipse'])
  assert.ok(sketches.some(s=>s.id==='cradle'))
  assert.ok(sketches.every(s=>!ids.includes(s.id)))
}
assert.deepEqual(arrange(3,2).positions.map(p=>p[0]),[-1.98,0,1.98])
assert.equal(arrange(3,1).positions[2][0],0)
for(const aspect of [.5,1,2,3]){
  for(let count=1;count<=20;count++){
    const {positions,span}=arrange(count,aspect)
    assert.equal(new Set(positions.map(p=>p.join())).size,count)
    for(const [x,y] of positions){
      assert.ok(Math.abs(x)+.87<=span*aspect/2)
      assert.ok(Math.abs(y)+.9<=span/2)
    }
  }
}
for(const [aspect,expected] of [[.68,[4,4,4,4,4]],[1.61,[5,5,5,5]],[2.1,[7,6,7]],[4,[10,10]]]){
  const {positions}=arrange(20,aspect)
  const rows=[...new Set(positions.map(p=>p[1]))].map(y=>positions.filter(p=>p[1]===y))
  assert.deepEqual(rows.map(row=>row.length),expected)
  for(const row of rows)assert.equal(row[0][0]+row.at(-1)[0],0)
}
// Wide screens step the upper rows back and turn each row's ends inward.
{
  const tiers=stage(arrange(12,2.4).positions)
  const front=tiers.slice(6),back=tiers.slice(0,6)
  assert.ok(back.every(b=>b.position[2]<Math.min(...front.map(f=>f.position[2]))))
  for(const {position:[x,,z],turn} of tiers)assert.ok(x>0?turn<0:x<0?turn>0:turn===0)
  assert.ok(front[0].position[2]<front[2].position[2])
}
console.log('Gallery layout and framing OK')

const file=await readFile(new URL('../public/models/aureole.glb',import.meta.url))
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')
const shell=scene.getObjectByName('C01_Spiral_membrane')
assert.ok(shell.isMesh && shell.geometry.attributes.uv)
assert.ok(scene.getObjectByName('C01_Crown'))
assert.deepEqual(Object.keys(shell.morphTargetDictionary),[
  'Rebound',...Array.from({length:12},(_,i)=>'Fold '+String(i+1).padStart(2,'0'))
])
const {attributes,morphAttributes}=shell.geometry
const left=[],right=[]
for(let i=0;i<attributes.uv.count;i++){
  if(attributes.uv.getX(i)===0)left.push(i)
  if(attributes.uv.getX(i)===1)right.push(i)
}
for(const side of [left,right])side.sort((a,b)=>attributes.uv.getY(a)-attributes.uv.getY(b))
assert.ok(left.length>0 && left.length===right.length)
for(const attr of [attributes.position,...morphAttributes.position]){
  left.forEach((i,k)=>{
    for(let j=0;j<3;j++)assert.equal(attr.getComponent(i,j),attr.getComponent(right[k],j))
  })
}
let bursts=0
const model={update(){},release(){bursts++}}
const a=createMotion(model,false),b=createMotion(model,false)
a.press(.8)
assert.equal(b.q,0)
a.release()
for(let i=0;i<120;i++)a.tick(1/60)
assert.equal(a.q,0)
assert.equal(bursts,1)
const drive=[]
const manual=createMotion({update(q,t,strength){drive.push(strength)},release(){}},false)
manual.press(.05)
manual.tick(.016)
manual.press(.4)
manual.tick(.016)
assert.ok(drive[1]>drive[0])
for(let i=0;i<60;i++)manual.tick(1/60)
assert.ok(drive.at(-1)<.001)
console.log('Aureole GLB, UV seam, morphs and independent motion OK')

import { createSpiral,section,distanceAt } from '../src/mechanisms/volute/spiral.js'
import { create as createVolute } from '../src/mechanisms/volute/index.js'
const coil=createSpiral()
let previous=-Infinity
for(const pull of [-.34,-.26,-.18,-.064,0,.2,.4,.6,.8,1]){
  const end=section(1,pull)
  assert.ok(end.x>previous)
  previous=end.x
  coil.deform(pull)
  coil.geometry.computeBoundingBox()
  assert.ok(coil.geometry.boundingBox.min.y>-.676)
  assert.ok(coil.geometry.attributes.normal.array.every(Number.isFinite))
  let arc=0,p=section(0,pull)
  for(let i=1;i<=2000;i++){
    const next=section(i/2000,pull)
    arc+=Math.hypot(next.x-p.x,next.y-p.y)
    p=next
  }
  const winding=pull<0 ? Math.max(-.06,.2*pull) : pull
  const compression=.58*(pull-winding)
  assert.ok(Math.abs(arc-distanceAt(1)-(.295+.58*winding)*.18*pull-compression)<.0001)
}
const volute=createVolute()
volute.release(1,0)
const sprays=volute.root.children[0].children.filter(o=>o.userData.burstSize)
assert.equal(sprays.length,1)
const [jet]=sprays
const launch=jet.geometry.attributes.launch
assert.equal(jet.geometry.drawRange.count,3000)
assert.equal(launch.count,6000)
volute.update(1,0)
assert.ok(!jet.visible)
volute.update(.6,.1)
assert.ok(jet.visible)
volute.update(.08,.23)
volute.update(0,.25)
const snapshot=launch.array.slice()
for(let i=0;i<launch.count;i++){
  const t=launch.getW(i)
  assert.ok(t>0 && t<.235)
  const q=t<.1?1-4*t:t<.23?.6-4*(t-.1):.08-4*(t-.23)
  const tip=section(1,q)
  assert.ok(Math.abs(launch.getX(i)-tip.x-.006)<1e-5)
  assert.ok(Math.hypot(launch.getY(i)-tip.y,launch.getZ(i)/1.15)<=tip.r)
}
volute.update(0,.72)
assert.deepEqual(launch.array,snapshot)
volute.update(0,2)
assert.ok(!jet.visible)
console.log('Volute extension, clearance and tube-mouth burst OK')

import { create as createZephyr,foot as zephyrFoot,pleatDepth } from '../src/mechanisms/zephyr/index.js'
for(const sign of [-1,1]){
  const curtain=createZephyr()
  const mesh=curtain.pressTarget.geometry
  const outlets=curtain.root.children.filter(o=>o.isPoints)
  const first=new Set()
  curtain.sweep(sign)
  curtain.release(1,0)
  for(let frame=1;frame<=110;frame++){
    curtain.update(0,frame/60)
    outlets.forEach((o,i)=>{
      if(!o.visible||first.has(i))return
      first.add(i)
      const tip=mesh.parameters.widthSegments*i/(outlets.length-1)
      const a=o.geometry.attributes.position.array,b=mesh.attributes.position.array
      assert.ok(Math.hypot(...[0,1,2].map(k=>a[k]-b[tip*3+k]))<.015)
    })
  }
  assert.equal(first.size,9)
  assert.deepEqual([...first],outlets.map((_,i)=>sign===1?i:8-i))
  assert.ok(outlets.every(o=>!o.visible))
  assert.ok(mesh.attributes.normal.array.every(Number.isFinite))
}
{
  // The sail is ruled from an S-curve footing; the wave swells it well clear of rest and settles back.
  const sail=createZephyr()
  const pos=sail.pressTarget.geometry.attributes.position
  sail.update(0,0)
  const rest=pos.array.slice()
  const cols=sail.pressTarget.geometry.parameters.widthSegments
  const rows=sail.pressTarget.geometry.parameters.heightSegments
  for(let i=0;i<=cols;i+=16){
    const [x,,z]=zephyrFoot(i/cols),k=rows*(cols+1)+i
    assert.ok(Math.hypot(pos.getX(k)-x,pos.getZ(k)-z)<pleatDepth(i/cols,0)+1e-6)
  }
  assert.ok(pleatDepth(.32,.72)>2*pleatDepth(.9,.1))
  sail.sweep(1)
  sail.release(1,0)
  let peak=0
  for(let frame=1;frame<=200;frame++){
    sail.update(0,frame/60)
    for(let i=0;i<pos.count;i++)peak=Math.max(peak,Math.hypot(pos.array[3*i]-rest[3*i],pos.array[3*i+1]-rest[3*i+1],pos.array[3*i+2]-rest[3*i+2]))
  }
  assert.ok(peak>.3)
  sail.update(0,6)
  let settled=0
  for(let i=0;i<pos.count;i++)settled=Math.max(settled,Math.abs(pos.array[3*i+2]-rest[3*i+2]))
  assert.ok(settled<.05)
}
console.log('Zephyr bidirectional wave, ruled sail, swell, moving outlets and fade OK')

import { create as createSnap } from '../src/mechanisms/snap/index.js'
for(const sign of [-1,1]){
  const snap=createSnap()
  snap.sweep(sign)
  snap.update(1,1)
  const mesh=snap.pressTarget.geometry
  const pos=mesh.attributes.position
  const mid=mesh.parameters.widthSegments/2
  const base=pos.array.slice(-3*(2*mid+1))
  assert.ok(sign*pos.getX(mid)>.5)
  snap.release(1,1)
  snap.update(0,1.06)
  assert.ok(sign*pos.getX(mid)>.42)
  snap.update(0,1.2)
  const trails=snap.root.children.filter(o=>o.isPoints)
  assert.equal(trails.length,11)
  for(const trail of trails){
    assert.ok(trail.visible)
    assert.ok(sign*trail.geometry.attributes.launch.getX(0)<0)
  }
  snap.update(0,1.25)
  assert.ok(sign*pos.getX(mid)<-.16)
  snap.update(0,3)
  assert.ok(Math.abs(pos.getX(mid))<.025)
  assert.deepEqual(pos.array.slice(-3*(2*mid+1)),base)
  assert.ok(trails.every(t=>!t.visible))
}
console.log('Snap socket, tip lag, overshoot and directional burst OK')

for(const spring of [{stiffness:156,damping:11.6},volute.spring]){
  let previousPeak=-1
  for(const rebound of [0,1,1.5,2,3,4]){
    const motion=createMotion({spring,release(){},update(){}},false)
    motion.rebound=rebound
    motion.press(1)
    motion.release()
    let peak=0
    const framesToSettle=rebound<=2?240:360
    for(let i=0;i<framesToSettle;i++){
      motion.tick(1/60)
      peak=Math.max(peak,-motion.q)
    }
    assert.ok(peak>previousPeak)
    if(!rebound)assert.equal(peak,0)
    assert.equal(motion.q,0)
    previousPeak=peak
  }
}
console.log('Rebound range, overshoot and settling OK')

const events=[]
const musical=createMotion({update(){},release(){}},true,0,{
  drag:(q,d)=>events.push(['drag',q,d]),
  release:(q,r,auto)=>events.push(['release',q,r,!!auto])
})
for(let i=0;i<300;i++)musical.tick(1/60)
// Autoplay releases are flagged so the sound can play them a little softer.
assert.ok(events.length && events.every(([,,,auto])=>auto))
events.length=0
musical.rebound=1.5
musical.press(.75,.2)
musical.release()
musical.release()
assert.deepEqual(events,[['drag',.75,.2],['release',.75,1.5,false]])
console.log('Manual sound triggers, rebound and flagged autoplay OK')

import { create as createKresling,profile } from '../src/mechanisms/kresling/index.js'
const paper=createKresling()
assert.equal(paper.triangles,16)
assert.equal(paper.layers,4)
paper.setLayers(1)
let clock=0
for(const triangles of [...paper.triangleOptions,16]){
  paper.setTriangles(triangles)
  const [cap,facets]=paper.pressTarget.children
  assert.equal(facets.geometry.drawRange.count,triangles*3)
  assert.equal(cap.children[0].geometry.parameters.radialSegments,triangles/2)
  const corners=facets.geometry.attributes.position
  const top=cap.position.y
  const diagonal=(i,j)=>Math.hypot(...[0,1,2].map(k=>corners.getComponent(i,k)-corners.getComponent(j,k)))
  const unfolded=[diagonal(0,5),diagonal(0,2)]
  paper.update(.57,clock+.2)
  const beforeClick=cap.position.y
  paper.update(.59,clock+.4)
  assert.ok(cap.position.y<beforeClick-.25)
  paper.update(.5,clock+.6)
  const latchedHeight=cap.position.y
  paper.update(.42,clock+.8)
  assert.ok(cap.position.y>latchedHeight+.24)
  paper.update(1,clock+1.8)
  assert.ok(Math.abs(cap.position.y-.092-profile(1,triangles/2).height)<1e-5)
  assert.ok(cap.position.y<top*.3)
  for(const [i,len] of [diagonal(0,5),diagonal(0,2)].entries()){
    assert.ok(Math.abs(len-unfolded[i])<1e-6)
  }
  paper.release(1,clock+1.8)
  const sparks=paper.root.children.filter(o=>o.isPoints)
  paper.update(.6,clock+1.91)
  assert.ok(sparks[0].visible && !sparks.at(-1).visible)
  paper.update(0,clock+2.22)
  assert.equal(sparks.filter(o=>o.visible).length,triangles/2)
  paper.update(0,clock+3.2)
  assert.ok(sparks.every(o=>!o.visible))
  assert.ok(Math.abs(cap.position.y-top)<1e-5)
  assert.ok(corners.array.every(Number.isFinite))
  clock+=3.2
}
console.log('Kresling fold thresholds, end geometry and sequential light OK')
for(const layers of paper.layerOptions){
  paper.setLayers(layers)
  for(const amount of paper.triangleOptions){
    paper.setTriangles(amount)
    const [cap,facets]=paper.pressTarget.children
    const geometry=facets.geometry, vertices=geometry.attributes.position
    assert.equal(geometry.drawRange.count,layers*amount*3)
    let clicks=0
    for(const q of [.2,.4,.59,.82,1,0]){
      paper.update(q,clock+=.3,0,1,()=>clicks++)
      const stride=amount*3
      for(let j=1;j<layers;j++){
        for(let i=0;i<stride;i+=6){
          const k=j*stride+i
          for(let axis=0;axis<3;axis++){
            assert.equal(vertices.getComponent(k,axis),vertices.getComponent(k-stride+5,axis))
          }
        }
      }
      assert.ok(Math.abs(vertices.getY(stride*layers-1)-cap.position.y)<1e-6)
    }
    assert.equal(clicks,layers)
  }
}
console.log('Kresling layer counts, clicks and shared seams OK')

import { create as createLatch } from '../src/mechanisms/latch/index.js'
const latch=createLatch()
const tones=[]
const ratchet=createMotion(latch,false,0,{
  click:(n,auto)=>{if(!auto)tones.push(n)},release:(q,r,auto)=>tones.push(auto?'auto':[q,r])
})
ratchet.rebound=1.5
const towerHeight=()=>latch.pressTarget.children.filter(o=>o.isGroup).at(-2).position.y
const original=towerHeight()
const ticks=n=>{for(let i=0;i<n;i++)ratchet.tick(1/60)}
for(let stage=1;stage<=4;stage++){
  ratchet.advance()
  ticks(stage===4?12:90)
  assert.equal(ratchet.charge,stage)
  assert.ok(Math.abs(towerHeight()-(original-stage*.193))<1e-5)
}
ratchet.advance()
ticks(14)
assert.equal(ratchet.charge,0)
assert.ok(towerHeight()>original)
assert.ok(latch.pressTarget.children.some(o=>o.isPoints&&o.visible))
ticks(120)
assert.ok(Math.abs(towerHeight()-original)<1e-4)
assert.deepEqual(tones,[3,2,1,0,[1,1.5]])
ratchet.toggle()
ticks(360)
assert.deepEqual(tones,[3,2,1,0,[1,1.5],'auto'])
console.log('Latch detents, automatic release, rebound and manual audio OK')

import { create as createCascade,surfaceGrid } from '../src/mechanisms/cascade/index.js'
const grid=surfaceGrid()
assert.equal(grid.length,150)
for(const tile of grid){
  assert.equal(tile.neighbours.length,4)
  assert.ok(tile.neighbours.every(other=>other.neighbours.includes(tile)))
}
const visited=new Set([grid[0]])
for(const tile of visited)for(const neighbour of tile.neighbours)visited.add(neighbour)
assert.equal(visited.size,150)
const cascade=createCascade(),hits=[]
const ripple=createMotion(cascade,true,0,{tile:(...args)=>hits.push(args)})
for(let i=0;i<150;i++)ripple.tick(1/60)
assert.ok(hits.length && hits.every(args=>args[2]===true))
hits.length=0
assert.equal(ripple.q,0)
const cube=cascade.pressTarget.parent
ripple.trace(cube.localToWorld(grid[12].point.clone()))
assert.ok(!ripple.auto)
ripple.tick(.04)
assert.equal(ripple.q,1/150)
ripple.tick(.07)
assert.equal(ripple.q,5/150)
for(let i=0;i<180;i++)ripple.tick(1/60)
assert.ok(hits.length>3)
assert.equal(ripple.q,0)
assert.ok(cube.children.filter(o=>o.isPoints).every(o=>!o.visible))
console.log('Cascade adjacency, wave timing, sound and fade OK')

import { create as createIris,radius as irisRadius,band,dome } from '../src/mechanisms/iris/index.js'
for(const aspect of [1,1.8,2.6]){
  const {positions}=arrange(9,aspect)
  assert.equal(new Set(positions.map(p=>p[0])).size,3)
  assert.equal(new Set(positions.map(p=>p[1])).size,3)
}
// Every scissor rod keeps its length while the ring opens and closes.
{
  const theta=2*Math.PI/14
  for(const x of [-1,-.5,0,.5,1]){
    const R=irisRadius(x),w=band(R),inner=R-w/2,outer=R+w/2
    const length=Math.hypot(outer*Math.cos(theta)-inner,outer*Math.sin(theta))
    assert.ok(Math.abs(length-.26)<1e-6)
  }
  assert.ok(irisRadius(1)>irisRadius(0) && irisRadius(0)>irisRadius(-1))
  // Closing domes it toward the viewer; fully open it lies flat.
  assert.ok(dome(-1)>dome(0) && dome(0)>dome(1) && dome(1)===0)
}
{
  const iris=createIris(),calls=[]
  const ring=iris.createMotion(false,0,{drag(){},release:(q,r,auto)=>calls.push(['release',+q.toFixed(2),!!auto])})
  const tick=n=>{for(let i=0;i<n;i++)ring.tick(1/60)}
  // Pull opens, push closes past rest, and the slider still opens it.
  ring.radial(.8);assert.equal(ring.q,.8)
  ring.radial(-.6);assert.equal(ring.q,.6)
  ring.release()
  assert.deepEqual(calls,[['release',.6,false]])
  const frame=iris.root.children.find(o=>o.isGroup)
  const jets=frame.children.filter(o=>o.isPoints)
  assert.equal(jets.length,14)
  // It bursts once, as it first snaps through rest, then pulses down and settles.
  let bursts=0,lit=false
  for(let i=0;i<240;i++){
    ring.tick(1/60)
    const now=jets.some(o=>o.visible)
    if(now&&!lit)bursts++
    lit=now
  }
  assert.equal(bursts,1)
  tick(300)
  assert.equal(ring.q,0)
  ring.press(.5);assert.equal(ring.q,.5);ring.release()
  // Autoplay alternates opening and closing, flagged as automatic.
  calls.length=0
  ring.toggle()
  tick(60*9)
  assert.ok(calls.length>=2 && calls.every(c=>c[2]))
}
console.log('Iris rod lengths, push and pull, single burst and autoplay OK')

import { create as createFacet } from '../src/mechanisms/facet/index.js'
const facet=createFacet()
const orb=facet.pressTarget.parent
const plates=orb.children.filter(o=>o.geometry?.type==='ExtrudeGeometry')
const trails=orb.children.filter(o=>o.isPoints)
assert.equal(plates.length,20)
const restDistance=plates[0].position.length()
facet.contact(orb.localToWorld(plates[0].position.clone()))
facet.update(.4,.1)
assert.ok(plates[0].position.length()<Math.max(...plates.map(p=>p.position.length())))
facet.update(1,.2)
assert.ok(plates.every(p=>p.position.length()<restDistance*.7))
facet.release(1,.2)
for(let i=1;i<=25;i++)facet.update(0,.2+i*.01,0,1.5)
assert.ok(plates.every(p=>p.position.length()>restDistance))
assert.ok(trails.length===20 && trails.every(t=>t.visible))
for(let i=26;i<=280;i++)facet.update(0,.2+i*.01)
assert.ok(plates.every(p=>Math.abs(p.position.length()-restDistance)<1e-5))
assert.ok(trails.every(t=>!t.visible))
console.log('Facet contact, contraction, separation and return OK')

import { create as createGyre,friction } from '../src/mechanisms/gyre/index.js'
assert.ok(friction(0)>friction(1) && friction(1)>friction(4))
const gyre=createGyre(),spins=[]
const spinner=gyre.createMotion(false,0,{
  drag(){},release:(q,r,auto)=>spins.push(['release',+q.toFixed(2),!!auto]),hum:(level)=>spins.push(level)
})
const gyreTick=n=>{for(let i=0;i<n;i++)spinner.tick(1/60)}
// A tap flicks the top; a stroke around it drives the speed.
spinner.spin(0)
spinner.release()
assert.ok(spinner.q>.3 && spinner.q<.33)
assert.deepEqual(spins.find(e=>Array.isArray(e)),['release',.32,false])
for(let i=0;i<40;i++)spinner.spin(.2)
spinner.release()
assert.ok(spinner.q>.9)
const fast=spinner.q
gyreTick(120)
assert.ok(spinner.q<fast && spinner.q>.3)
gyreTick(60*30)
assert.equal(spinner.q,0)
assert.equal(spins.at(-1),0)
// Autoplay spins it again once it has slowed, flagged as automatic.
spinner.toggle()
// The automatic kick is .75–.95; check it shortly after it lands at .3 s.
gyreTick(30)
assert.ok(spinner.q>.6)
assert.ok(spins.some(e=>Array.isArray(e)&&e[2]))
console.log('Gyre tap flick, stroke drive, friction and autoplay OK')

import { create as createBellows,height,depth } from '../src/mechanisms/bellows/index.js'
assert.ok(height(1)>height(0) && height(-.5)>=.3)
// Panels keep their width: folds deepen as the bellows close, and never go flat.
assert.ok(depth(height(-.5))>depth(height(0)) && depth(height(0))>depth(height(1)) && depth(height(1))>0)
const bellows=createBellows()
assert.equal(bellows.axis,'up')
const pleatsGeo=bellows.pressTarget.geometry.attributes.position
const tops=()=>{let y=0;for(let i=0;i<pleatsGeo.count;i++)y=Math.max(y,pleatsGeo.getY(i));return y}
bellows.update(0,0)
const closed=tops()
bellows.update(1,.1)
assert.ok(tops()>closed+.3)
const exhale=bellows.root.children.find(o=>o.isPoints&&o.userData.burstSize===2400)
bellows.release(1,.1)
bellows.update(0,.3)
assert.ok(exhale.visible)
bellows.update(0,3)
assert.ok(!exhale.visible)
console.log('Bellows pleat geometry, upward travel and exhale OK')

const {createStudy}=await import('../src/mechanisms/studies.js')
{
  const hits=[]
  const dial=createStudy('moire')
  const motion=createMotion(dial,false,0,{hit:index=>hits.push(index)})
  for(const [pull,count] of [[.1,1],[.5,3],[1,5]]){
    hits.length=0
    motion.press(pull)
    motion.tick(.016)
    assert.equal(hits.length,0)
    motion.release()
    for(let i=0;i<180;i++)motion.tick(1/60)
    assert.deepEqual(hits,Array.from({length:count},(_,i)=>i))
  }
}
console.log('Moiré phase crossings and rearming OK')

// Exercise pointer gestures with the same transformed roots as the gallery.
async function trial(id){
  const hits=[]
  const {create}=await studies.find(s=>s.id===id).load()
  const work=create()
  work.root.position.set(1.98,1.52,-1.7)
  work.root.rotation.y=-.19
  const motion=createMotion(work,true,0,{hit:(i,strength,auto)=>hits.push({i,strength,auto})})
  const point=(x,y)=>work.root.localToWorld(new Vector3(x,y,0))
  function run(seconds){
    for(let i=0;i<seconds*60;i++)motion.tick(1/60)
  }
  return {work,motion,hits,point,run}
}
{
  const {motion,hits,point,run}=await trial('lyre')
  motion.trace(point(-.32,.7))
  motion.trace(point(0,.7))
  motion.trace(point(-.08,.7))
  motion.end()
  const stroke=[3,4,5,6,7,6]
  assert.deepEqual(hits.map(h=>h.i),stroke)
  run(2)
  assert.deepEqual(hits.map(h=>h.i),[...stroke,...stroke.reverse()])
  assert.ok(!motion.auto&&hits.every(h=>!h.auto))
  assert.ok(hits.at(-1).strength<hits[0].strength)
  motion.toggle()
  run(1)
  assert.ok(hits.at(-1).auto)
}
{
  const {work,motion,hits,point,run}=await trial('helix')
  const plates=work.root.children.find(o=>o.isInstancedMesh)
  const rest=plates.instanceMatrix.array.slice()
  work.contact(point(0,1.2))
  work.sweep(-1)
  motion.press(.85)
  run(1)
  assert.notDeepEqual(plates.instanceMatrix.array,rest)
  assert.equal(hits.length,0)
  motion.release()
  run(5)
  assert.deepEqual(hits.map(h=>h.i).sort(),[0,1,2,3,4,5,6])
  assert.ok(plates.instanceMatrix.array.every((v,i)=>Math.abs(v-rest[i])<.001))
}
{
  const {work,motion,hits,point,run}=await trial('chladni')
  let grains
  work.root.traverse(o=>{if(o.isPoints&&o.geometry.attributes.color)grains=o.geometry.attributes.position.array})
  motion.trace(point(.43,1))
  motion.end()
  run(3)
  assert.equal(hits[0].i,5)
  assert.equal(motion.q,0)
  const settled=grains.slice()
  run(.5)
  assert.deepEqual(grains,settled)
  motion.advance()
  run(3)
  assert.equal(hits[1].i,0)
  assert.notDeepEqual(grains,settled)
  assert.ok(grains.every(v=>Math.abs(v)<=.561))
}
console.log('Lyre reverse echo, Helix torsion and Chladni grain settling OK')

{
  const {work,motion,hits,run}=await trial('furin')
  motion.rebound=2
  work.sweep(-1)
  motion.press(1)
  run(.5)
  assert.equal(hits.length,0)
  motion.release()
  run(3)
  assert.ok(hits.length>=2)
  assert.deepEqual(hits.slice(0,2).map(h=>h.i),[1,0])
  assert.ok(hits[0].strength>hits[1].strength)
}
{
  const {work,motion,hits,point,run}=await trial('marbles')
  motion.toggle()
  run(2)
  assert.equal(hits.length,0)
  work.contact(point(0,.55))
  motion.press(.84)
  motion.release()
  run(3)
  assert.ok(hits.some(h=>h.i<5&&h.strength>.1))
  const count=hits.length
  run(2)
  assert.equal(hits.length,count)
}
{
  const {motion,hits,run}=await trial('flywheel')
  motion.spin(0)
  motion.spin(.31)
  run(1/60)
  motion.release()
  assert.ok(!motion.auto&&motion.q>0)
  run(8)
  assert.ok(hits.length>1)
  assert.equal(motion.q,0)
}
console.log('Wind bell impacts, marble collisions and flywheel spin-down OK')

for(const side of [-1,1])for(const count of [1,2]){
  const {work,motion,hits,point,run}=await trial('cradle')
  const joints=work.root.children.filter(o=>o.isGroup)
  const x=side*(3-count)*.23
  work.contact(point(x,.42))
  work.sweep(side)
  motion.rebound=2
  motion.press(1)
  run(.5)
  assert.equal(hits.length,0)
  assert.equal(joints.filter(j=>side*j.rotation.z>.7).length,count)
  motion.release()
  run(.55)
  assert.equal(joints.filter(j=>side*j.rotation.z<-.4).length,count)
  const order=[count-1,4-count]
  if(side>0)order.reverse()
  run(5)
  assert.ok(hits.length>=3)
  assert.ok(hits.every((h,i)=>h.i===order[i%2]&&(!i||h.strength<hits[i-1].strength)))
  assert.ok(joints.every(j=>Math.abs(j.rotation.z)<.03))
  hits.length=0
  motion.press(.84)
  motion.release()
  assert.equal(hits.length,1)
  run(.2)
  assert.equal(joints.filter(j=>side*j.rotation.z<-.3).length,count)
}
console.log('Cradle tap, one- and two-ball transfers, contact order and decay OK')

{
  const {work,motion,hits,point,run}=await trial('mirror')
  for(const [x,height] of [[-.28,.25],[.28,1]]){
    work.contact(point(x,.432))
    motion.press(height)
    run(.5)
    assert.equal(hits.length,0)
    motion.release()
    run(.3)
    assert.equal(hits.length,height<.5?1:0)
    run(2)
    assert.deepEqual(hits.map(h=>h.i),[x<0?0:2])
    assert.equal(hits[0].strength,height)
    hits.length=0
  }
  motion.press(.84)
  motion.release()
  run(1)
  assert.equal(hits.length,1)
}
{
  const {work,motion,hits,run}=await trial('eclipse')
  const [mask,sun]=work.pressTarget.parent.children
  const trail=work.pressTarget.parent.children.find(o=>o.isPoints)
  for(const side of [1,-1]){
    work.aim(new Vector3(side,.2,0))
    const force=side===1?1:.3
    motion.press(force)
    run(.2)
    assert.ok(mask.position.x*side>0&&sun.position.x*side<0)
    motion.release()
    run(.2)
    assert.equal(hits.length,0)
    assert.ok(!trail.visible)
    run(.55)
    assert.equal(mask.position.distanceTo(sun.position),0)
    assert.ok(trail.visible)
    assert.deepEqual(hits,[{i:0,strength:force,auto:false}])
    run(2)
    assert.deepEqual(hits[1],{i:1,strength:force*.44,auto:false})
    assert.equal(hits.length,2)
    assert.ok(!trail.visible)
    hits.length=0
  }
  motion.press(.01)
  motion.release()
  run(1.5)
  assert.equal(hits.length,0)
  motion.toggle()
  run(4)
  assert.deepEqual(hits.map(h=>[h.i,h.auto]),[[0,true],[1,true]])
}
console.log('Stillwater landing time and position, eclipse alignment and corona OK')

{
  const amber=new Color('#ff9d38'),white=new Color('#ffffff')
  for(const color of [amber,white]){
    assert.equal(emission(0,color),0)
    for(let i=1;i<=250;i++)assert.ok(emission(i,color)>emission(i-1,color))
    assert.ok(emission(250,color)<1.5)
    assert.ok(emission(250,color)-emission(200,color)<emission(100,color)-emission(50,color))
  }
  assert.ok(emission(100,white)<emission(100,amber))
}
console.log('Scene brightness compensation and intensity curve OK')
