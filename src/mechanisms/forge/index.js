import * as T from 'three'
import { light } from '../../core/light.js'
import { plinth,glow,lit,sparks,invisible } from '../material/base.js'

// Iron E: a red-hot bar on an anvil. Tap the bar and a hammer falls there:
// the iron flattens and spreads, sparks fly, and the struck spot flares and cools.
const slices=96, span=.58, anvilTop=.36, side=.06

// One blow: flatten and widen the bar around x, and heat it.
export function strike(height,width,heat,x,force=1){
  for(let i=0;i<slices;i++){
    const at=(i/(slices-1)-.5)*span
    const g=Math.exp(-(((at-x)/.05)**2))*force
    if(g<.002)continue
    const squash=Math.max(.35*side,height[i]*(1-.16*g))
    // Volume is kept: what the hammer takes in height goes into width.
    width[i]=Math.min(2.6*side,width[i]*height[i]/squash)
    height[i]=squash
    heat[i]=Math.min(1.25,heat[i]+.45*g)
  }
}

export function create(){
  const root=new T.Group()
  const {gold,bronze,drum}=plinth(root)
  const iron=new T.MeshStandardMaterial({color:0x2a2b2e,roughness:.5,metalness:.85,envMapIntensity:1.3})
  // The anvil: a waisted block with a horn.
  drum(.3,.04,0,bronze)
  const waist=new T.Mesh(new T.CylinderGeometry(.11,.16,.22,4,1),iron)
  waist.rotation.y=Math.PI/4
  waist.scale.set(1.9,1,1)
  waist.position.y=.04+.11
  root.add(waist)
  const face=new T.Mesh(new T.BoxGeometry(.66,.1,.2),iron)
  face.position.y=anvilTop-.05
  root.add(face)
  const horn=new T.Mesh(new T.ConeGeometry(.07,.28,48),iron)
  horn.rotation.z=Math.PI/2
  horn.scale.z=.85
  horn.position.set(-.47,anvilTop-.04,0)
  root.add(horn)
  const edgeMaterial=glow()
  const edge=new T.Mesh(new T.BoxGeometry(.66,.004,.004),edgeMaterial)
  edge.position.set(0,anvilTop,.1)
  root.add(edge)

  // The bar: a strip of slices, rebuilt as it is struck, glowing with its heat.
  const height=new Float32Array(slices).fill(side)
  const width=new Float32Array(slices).fill(side)
  const heat=new Float32Array(slices).fill(.62)
  const corners=[[1,1],[-1,1],[-1,0],[1,0]]
  const ring=corners.length*2
  const position=new Float32Array(slices*ring*3)
  const color=new Float32Array(slices*ring*3)
  const index=[]
  for(let i=0;i<slices-1;i++)for(let f=0;f<4;f++){
    const a=i*ring+f*2,b=a+1,c=a+ring,d=b+ring
    index.push(a,c,b,b,c,d)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(position,3))
  geometry.setAttribute('heat',new T.BufferAttribute(color,3))
  geometry.setIndex(index)
  const hot=new T.MeshStandardMaterial({color:0x1c1a19,roughness:.62,metalness:.35,side:T.DoubleSide})
  hot.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 heat; varying vec3 glowing;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nglowing=heat;')
    shader.fragmentShader='varying vec3 glowing;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=glowing;')
  }
  const bar=new T.Mesh(geometry,hot)
  bar.position.y=anvilTop
  root.add(bar)
  const tint=new T.Color()
  function blackbody(t,target){
    // Dull red, through orange, to yellow-white at the hottest.
    const h=Math.max(0,t)
    target.setRGB(1,Math.max(.03,Math.min(.8,(h-.42)*.95)),Math.max(0,(h-.95)*1.2))
    return target.multiplyScalar(1.1*h*h*h)
  }
  function rebuild(){
    for(let i=0;i<slices;i++){
      const x=(i/(slices-1)-.5)*span
      // The ends taper so the bar reads as forged, not cut.
      const end=Math.min(1,(.5-Math.abs(i/(slices-1)-.5))*30)
      const w=width[i]/2*(.6+.4*end), h=height[i]*(.7+.3*end)
      blackbody(heat[i],tint)
      for(let f=0;f<4;f++){
        const [ax,ay]=corners[f],[bx,by]=corners[(f+1)%4]
        for(const [k,[cx,cy]] of [[0,[ax,ay]],[1,[bx,by]]]){
          const v=(i*ring+f*2+k)*3
          position[v]=x
          position[v+1]=cy*h
          position[v+2]=cx*w
          color[v]=tint.r;color[v+1]=tint.g;color[v+2]=tint.b
        }
      }
    }
    geometry.attributes.position.needsUpdate=true
    geometry.attributes.heat.needsUpdate=true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
  }
  rebuild()

  // A gold hammer rises over the struck spot and drops.
  const hammer=new T.Group()
  root.add(hammer)
  const headMesh=new T.Mesh(new T.BoxGeometry(.08,.07,.12),gold)
  headMesh.position.y=.035
  hammer.add(headMesh)
  const handle=new T.Mesh(new T.CylinderGeometry(.008,.008,.42,16),bronze)
  handle.rotation.x=Math.PI/2
  handle.position.set(0,.035,.25)
  hammer.add(handle)
  const pick=new T.Mesh(new T.BoxGeometry(span+.1,.3,.3),invisible())
  pick.position.y=anvilTop+.05
  root.add(pick)
  const fire=sparks(root,.02,2000)
  const local=new T.Vector3()
  let aim=0

  return {root,pressTarget:pick,focusWidth:1.7,
    label:'鍛え',action:'叩く',gesture:'赤熱した鉄を叩くと、そこへ槌が落ちる',
    contact(point){
      root.worldToLocal(local.copy(point))
      aim=T.MathUtils.clamp(local.x,-span/2+.04,span/2-.04)
    },
    createMotion(auto,delay,voice){
      let time=0,rebound=1,swing=null,next=delay+.6,blows=0,walk=-.28,reheat=0,lastPress=-1
      function blow(x,byAuto){
        if(swing && swing.t<.1)return
        swing={x,t:0,hit:false,byAuto}
      }
      return {
        get q(){return Math.min(1,blows/12)},
        get auto(){return auto},
        get locked(){return reheat>0},
        set rebound(value){rebound=value},
        toggle(delaySeconds=0){auto=!auto;next=time+.3+delaySeconds},
        advance(){auto=false;blow(aim,false)},
        press(value){
          if(time-lastPress<.2)return
          lastPress=time
          auto=false
          blow((value-.5)*(span-.08),false)
        },
        release(){},
        tick(dt){
          time+=dt
          if(auto && !swing && reheat<=0 && time>=next){
            walk+=.08+.04*Math.random()
            if(walk>.3)walk=-.3
            blow(walk,true)
            next=time+.55+.25*Math.random()
          }
          if(swing){
            swing.t+=dt
            // Wind up, fall fast, bounce off the iron.
            const t=swing.t
            const lift=t<.12?.22*T.MathUtils.smoothstep(t,0,.12):t<.18?.22*(1-((t-.12)/.06)**2):.12*Math.sin(Math.min(1,(t-.18)/.35)*Math.PI/2)
            const i=Math.round((swing.x/span+.5)*(slices-1))
            hammer.position.set(swing.x,anvilTop+height[Math.max(0,Math.min(slices-1,i))]+Math.max(0,lift),0)
            hammer.rotation.x=-.6*Math.max(0,lift)
            if(!swing.hit && t>=.18){
              swing.hit=true
              const glowAt=heat[Math.max(0,Math.min(slices-1,i))]
              strike(height,width,heat,swing.x,1)
              blows++
              voice?.hit?.(0,Math.min(1,.5+.5*glowAt),swing.byAuto)
              fire.origin.set(swing.x,anvilTop+height[i]+.01,0)
              fire.direction.set(0,.75,.35)
              fire.emit(time,.18+.25*glowAt,1)
              if(blows>=14)reheat=1.6
            }
            if(t>.6)swing=null
          }else hammer.position.y+=(anvilTop+.3-hammer.position.y)*(1-Math.exp(-dt*3))
          // After enough blows the bar is drawn back into shape and reheated.
          if(reheat>0){
            reheat-=dt
            const k=1-Math.exp(-dt*3)
            for(let i=0;i<slices;i++){height[i]+=(side-height[i])*k;width[i]+=(side-width[i])*k;heat[i]+=(.75-heat[i])*k}
            if(reheat<=0)blows=0
          }else{
            // Iron cools, but the bar never goes fully dark while on the anvil.
            const cool=.06+.05*(1-Math.min(1,rebound))
            for(let i=0;i<slices;i++)heat[i]=Math.max(.18,heat[i]-dt*cool*heat[i])
          }
          rebuild()
          fire.emit(time,0,0)
          lit(edgeMaterial,.4+.8*heat[slices>>1])
        }
      }
    }}
}
