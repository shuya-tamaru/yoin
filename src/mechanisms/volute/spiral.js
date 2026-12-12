import * as T from 'three'

const tau=2*Math.PI
const growth=.175, slope=growth/Math.hypot(1,growth)
const inner=.023, outer=.446, wound=(outer-inner)/slope
const length=wound+.295
export const folds=60
const rings=folds*10, sides=48
const endAngle=-Math.PI/2+Math.atan(growth)
const pitch=.14
const ratio=Math.log(1+slope*length/pitch)

// Material coordinate measured along the resting centreline. A logarithmic
// scale gives smaller pleats towards the eye, without sliding them on the cloth.
export function distanceAt(t){
  return pitch*Math.expm1(ratio*t)/slope
}

export function section(t,pull){
  const s=distanceAt(t)
  // On recoil the free bellows absorb most of the compression. Winding the
  // entire overshoot around the axle would push the tube through the plinth.
  const winding=pull<0 ? Math.max(-.06,.2*pull) : pull
  const cut=wound-.58*winding
  const radius=inner+slope*Math.min(s,cut)
  const atCut=inner+slope*cut
  const angle=endAngle+Math.log(radius/atCut)/growth
  const straight=Math.max(0,s-cut)
  const dx=straight*(1+.18*pull+.58*(pull-winding)/(.295+.58*winding))
  const x=radius*Math.cos(angle)+dx
  const y=radius*Math.sin(angle)
  const tangent=angle-endAngle
  const taper=1-.17*winding*T.MathUtils.smoothstep(straight,0,.48)
  const phase=tau*folds*t
  const pleat=Math.pow(.5+.5*Math.cos(phase),2)
  const r=radius*taper*(.438+(.061-.008*winding)*pleat)
  return {x,y,tangent,r,s,dx}
}

export function createSpiral(){
  const geometry=new T.BufferGeometry()
  const count=(rings+1)*(sides+1)
  const position=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Float32Array(count*2),2)
  const index=[]
  const profile=[]
  for(let j=0;j<=sides;j++){
    const phi=j/sides*tau
    profile.push([Math.cos(phi),Math.sin(phi)])
  }
  for(let i=0;i<=rings;i++){
    for(let j=0;j<=sides;j++){
      const a=i*(sides+1)+j,b=a+sides+1
      uv.setXY(a,j/sides,1-i/rings)
      if(i<rings && j<sides)index.push(a,a+1,b,b,a+1,b+1)
    }
  }
  geometry.setIndex(index)
  geometry.setAttribute('position',position)
  geometry.setAttribute('uv',uv)
  let previous
  function deform(pull){
    if(pull===previous)return
    previous=pull
    for(let i=0;i<=rings;i++){
      const {x,y,tangent,r}=section(i/rings,pull)
      const nx=-Math.sin(tangent),ny=Math.cos(tangent)
      for(let j=0;j<=sides;j++){
        const [c,s]=profile[j]
        position.setXYZ(i*(sides+1)+j,x+nx*r*c,y+ny*r*c,1.15*r*s)
      }
    }
    position.needsUpdate=true
    geometry.computeVertexNormals()
    const normal=geometry.attributes.normal
    const avg=new T.Vector3(),v=new T.Vector3()
    for(let i=0;i<=rings;i++){
      const a=i*(sides+1),b=a+sides
      avg.fromBufferAttribute(normal,a).add(v.fromBufferAttribute(normal,b)).normalize()
      for(const k of [a,b])normal.setXYZ(k,avg.x,avg.y,avg.z)
    }
    geometry.computeBoundingSphere()
  }
  deform(0)
  return {geometry,deform}
}


