import * as T from 'three'
import { glass, glow, lit } from './material/base.js'

const {sin,cos,PI}=Math

// Sweep a closed lens along a bowed spine. The thickest section moves
// toward the tip, while the cross section twists to catch the room lights.
function plume(endX,endY,width,bow,twist){
  const length=Math.hypot(endX,endY)
  const c=endX/length,s=endY/length
  const geometry=new T.SphereGeometry(1,16,40)
  const p=geometry.attributes.position
  const colors=[]
  for(let i=0;i<p.count;i++){
    const u=(1+p.getY(i))*.5
    const a=twist*(u-.36)
    const r=width*(.19+1.25*u)*Math.sqrt(sin(PI*u))
    const h=-p.getX(i)*r,d=p.getZ(i)*r*.42
    const lateral=h*cos(a)-d*sin(a)-bow*sin(PI*u)
    p.setXYZ(i,endX*u-s*lateral,endY*u+c*lateral,
      .065*sin(PI*u)+h*sin(a)+d*cos(a))
    const glint=.55+.45*Math.abs(p.getZ(i)/width)
    colors.push(glint,glint,glint)
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  return geometry
}

export function wings(root,{gold,drum}){
  const hub=new T.Group()
  hub.position.y=.52
  root.add(hub)
  drum(.13,.038,0,gold)
  drum(.012,.48,.03,gold)
  const jewel=glow()
  hub.add(new T.Mesh(new T.OctahedronGeometry(.056),jewel))
  const orbit=new T.Mesh(new T.TorusGeometry(.087,.006,10,64),gold)
  orbit.position.z=.073
  hub.add(orbit)

  const palette=[0x52e9ea,0x9fbaff,0xffab68,0xff708d,0xbffffa].map(color=>
    glass({color,attenuationColor:new T.Color(color),attenuationDistance:.14,
      thickness:.09,transmission:.56,roughness:.085,envMapIntensity:3,
      emissive:color,emissiveIntensity:.19,vertexColors:true}))
  const layers=[]
  for(let i=0;i<11;i++){
    const u=i/10
    const x=.71+.13*sin(PI*u)-.46*u*u
    const y=.83-1.22*u
    const geometry=plume(x,y,.076-.028*u,.18-.09*u,1.25+.46*sin(i*2))
    const tint=palette[[0,4,1,0,2,3,2,0,1,4,0][i]]
    const pair=[]
    for(const side of [-1,1]){
      const hinge=new T.Group()
      hinge.scale.x=side
      hinge.position.set(side*.027,0,.012*i-.068)
      hub.add(hinge)
      const blade=new T.Mesh(geometry,tint)
      hinge.add(blade)
      pair.push({hinge,blade,side})
    }
    layers.push({pair,u,x,y})
  }
  return {focusWidth:1.88,label:'羽を畳む',gesture:'下に引いて離すと、左右のガラスの羽が順に開く',
    draw(q,t,hit){
      hub.position.y=.52-.115*q*Math.exp(-3*t)
      lit(jewel,1.3+4*q*Math.exp(-2*t))
      orbit.rotation.y=.5*sin(t*6)*q*Math.exp(-2*t)
      layers.forEach(({pair,u,x,y},i)=>{
        const age=Math.max(0,t-(1-u)*.42)
        const energy=q*Math.exp(-3.25*age)
        const fold=energy*(cos(10*age)+.325*sin(10*age))
        for(const {hinge,blade,side} of pair){
          hinge.rotation.y=side*(.08+.11*sin(i*.65)+1.08*fold)
          blade.rotation.z=(.12+.65*u)*fold
          blade.rotation.x=.18*sin(i*.72)+.58*energy*sin(10*age)
          if(side===1&&i%2===0&&age>=.19){
            const index=5-i/2
            hit(index,q,x+.027,hub.position.y+y,hinge.position.z,true)
          }
        }
      })
    }}
}
