import * as T from 'three'
import { light,lightGLSL } from '../../core/light.js'
import { createTrail } from '../../particles/trail.js'

const options=[16,24,32,40]
const layerOptions=[1,2,3,4]
const radius=.52, base=.092
const open=.30, rest=.16
const smooth=T.MathUtils.smoothstep

// Match the two diagonal lengths in the open and folded configurations.
// Between them, conserve their mean square and allow the paper to flex.
function reach(angle,step){
  return radius*radius*(2-Math.cos(angle)-Math.cos(angle+step))
}
export function profile(fold,sides=8){
  const step=2*Math.PI/sides,closed=Math.PI-step-open
  const span=rest*rest+reach(closed,step)
  const angle=T.MathUtils.lerp(open,closed,Math.max(0,fold))
  const height=Math.sqrt(span-reach(angle,step))-.32*Math.min(0,fold)
  return {angle,height}
}

function paper(uniforms){
  return new T.ShaderMaterial({
    uniforms:{...light,...uniforms},side:T.DoubleSide,
    vertexShader:`
      attribute vec3 bary;
      attribute float panel;
      varying vec3 edge,p;
      varying float id;
      void main(){
        edge=bary;
        id=panel;
        p=(modelViewMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*vec4(p,1.);
      }`,
    fragmentShader:lightGLSL+`
      uniform float charge,front,force,spacing;
      varying vec3 edge,p;
      varying float id;
      float grain(vec2 q){
        vec3 r=fract(vec3(q.xyx)*.1031);
        r+=dot(r,r.yzx+33.33);
        return fract((r.x+r.y)*r.z);
      }
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        float incidence=abs(dot(n,normalize(-p)));
        float key=max(0.,dot(n,normalize(vec3(-.6,.85,.45))));
        vec3 widths=max(fwidth(edge),vec3(.00001));
        vec3 pixels=edge/widths;
        float line=1.-smoothstep(.1,1.3,min(pixels.x,min(pixels.y,pixels.z)));
        float seam=exp(-38.*min(edge.x,min(edge.y,edge.z)));
        float shade=mod(id,2.);
        float v=shade<.5?edge.z:1.-edge.x;
        float section=floor(id*.5)*spacing;
        float d=front-mod(section+.001,8.);
        float pulse=force*exp(-1.1*d*d);
        float fiber=grain(floor(edge.xy*vec2(510.,870.)))-.5;
        float fleck=grain(floor(edge.xy*vec2(160.,690.)))-.5;
        float transmission=(.19+.48*incidence+.16*shade)*(.60+.40*sin(3.14159*v));
        vec3 ivory=vec3(.92,.82,.69)*(.105+.37*key);
        vec3 lamp=lightTint*lightPower;
        vec3 col=(ivory+lamp*transmission*(1.+charge))*(1.-.29*seam-.25*line);
        col*=1.+.094*fiber+.056*fleck;
        col+=lamp*pulse*(.47+seam*2.8+line*2.);
        gl_FragColor=vec4(col,1.);
      }`
  })
}

export function create(){
  let sides=8,step=2*Math.PI/sides,layers=4
  const spacing={value:8/sides}
  const polygons=[]
  const root=new T.Group(),target=new T.Group(),cap=new T.Group()
  root.add(target)
  target.add(cap)
  const brass=new T.MeshStandardMaterial({color:0xe8b284,roughness:.24,metalness:.91})
  const bronze=new T.MeshStandardMaterial({color:0x706253,roughness:.43,metalness:.52})
  function disk(parent,r,y,h,mat,n){
    const mesh=new T.Mesh(new T.CylinderGeometry(r,r,h,n??sides),mat)
    if(!n)polygons.push({mesh,r,h})
    mesh.position.y=y
    parent.add(mesh)
  }
  disk(root,.605,-.023,.047,bronze,128)
  disk(root,.606,-.04,.003,brass,128)
  disk(root,.485,.026,.052,bronze,128)
  disk(root,radius+.006,.07,.044,brass)
  disk(cap,radius+.005,.017,.034,brass)
  disk(cap,radius-.008,.039,.012,bronze)
  const rim=new T.MeshBasicMaterial()
  disk(cap,.405,.046,.004,rim)
  disk(cap,.396,.05,.005,bronze)
  disk(cap,.062,.055,.007,brass)

  // Unshared vertices give every triangular facet its own normal and paper grain.
  const maxSides=Math.max(...options)/2,maxLayers=Math.max(...layerOptions)
  const geo=new T.BufferGeometry(),count=maxSides*6*maxLayers
  const pos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const bary=new T.BufferAttribute(new Float32Array(count*3),3)
  const panel=new T.BufferAttribute(new Float32Array(count),1)
  for(let i=0;i<count;i++){
    bary.setComponent(i,i%3,1)
    panel.setX(i,Math.floor(i/3))
  }
  geo.setAttribute('position',pos)
  geo.setAttribute('bary',bary)
  geo.setAttribute('panel',panel)
  const charge={value:0},front={value:-5},force={value:0}
  const shell=new T.Mesh(geo,paper({charge,front,force,spacing}))
  target.add(shell)
  const rings=Array.from({length:maxLayers+1},()=>Array.from({length:maxSides},()=>new T.Vector3()))
  const corners=Array.from({length:maxSides},()=>{
    const top=new T.Vector3(),dir=new T.Vector3()
    return {top,dir,emit:createTrail(root,top,dir,.014,900)}
  })
  let last=0,start=-10,lastQ=0,lastDrive=0
  const folds=Array.from({length:maxLayers},()=>({latched:false,collapse:0}))
  function threshold(j){
    return layers===1?.58:.58+.46*(.5-j/(layers-1))
  }
  function setLayers(value){
    if(!layerOptions.includes(value))throw new RangeError('Unsupported layer count')
    layers=value
    folds.forEach((state,j)=>{
      state.latched=lastQ>threshold(j)
      state.collapse=Number(state.latched)
    })
    setTriangles(sides*2)
  }
  function setTriangles(amount){
    if(!options.includes(amount))throw new RangeError('Unsupported triangle count')
    if(amount!==sides*2){
      sides=amount/2
      step=2*Math.PI/sides
      spacing.value=8/sides
      for(const {mesh,r,h} of polygons){
        mesh.geometry.dispose()
        mesh.geometry=new T.CylinderGeometry(r,r,h,sides)
      }
    }
    geo.setDrawRange(0,amount*3*layers)
    for(let i=0;i<sides;i++){
      rings[0][i].set(radius*Math.sin(i*step),base,radius*Math.cos(i*step))
    }
    update(lastQ,last,lastDrive)
  }
  function release(q,time){
    force.value=Math.max(0,q)
    start=time
  }
  function update(q,time,drive=0,rebound=1,click){
    const dt=Math.max(0,time-last)
    last=time
    lastQ=q
    lastDrive=drive
    // Alternate the mountain/valley diagonals. Each pair of adjacent rows
    // shares one polygon, including while the rows snap at different times.
    let height=0,angle=0
    for(let j=0;j<layers;j++){
      const state=folds[j],limit=threshold(j)
      if(q>limit && !state.latched){
        state.latched=true
        click?.(layers-1-j)
      }
      if(q<limit-.15)state.latched=false
      state.collapse=T.MathUtils.damp(state.collapse,Number(state.latched),36,dt)
      const fold=q<0?q:.5*q+.5*state.collapse
      const row=profile(fold,sides)
      height+=row.height/layers
      const turn=open+(row.angle-open)/layers
      angle+=j%2 ? -turn : turn
      const r=j===layers-1?radius:radius-.038-.046*state.collapse
      for(let i=0;i<sides;i++){
        const a=i*step+angle
        rings[j+1][i].set(r*Math.sin(a),base+height,r*Math.cos(a))
      }
    }
    cap.position.y=base+height
    cap.rotation.y=angle
    const age=time-start
    front.value=(age-.095)/.032
    charge.value=.38*Math.max(q,0)+drive*.94+.85*force.value*Math.exp(-(((age-.19)/.10)**2))
    rim.color.copy(light.lightTint.value).multiplyScalar(light.lightPower.value*(1.35+charge.value))
    for(const [i,c] of corners.entries()){
      // Detached motes from the previous configuration finish fading.
      if(i>=sides){c.emit(time,0,0);continue}
      const a=i*step+angle
      c.top.copy(rings[layers][i])
      c.dir.set(.62*Math.sin(a)-.46*Math.cos(a),.98,.62*Math.cos(a)+.46*Math.sin(a))
      const t=age-.095-.032*i*spacing.value
      const pulse=smooth(t,-.03,.06)-smooth(t-dt,-.03,.06)
      c.emit(time,spacing.value*(.48*force.value*pulse+.6*drive*dt),Math.min(1,drive+(pulse>0?force.value:0)))
    }
    for(let j=0;j<layers;j++){
      const low=rings[j],high=rings[j+1]
      for(let i=0;i<sides;i++){
        const next=(i+1)%sides,k=(j*sides+i)*18
        low[i].toArray(pos.array,k)
        low[next].toArray(pos.array,k+3)
        high[j%2?i:next].toArray(pos.array,k+6)
        low[j%2?next:i].toArray(pos.array,k+9)
        high[next].toArray(pos.array,k+12)
        high[i].toArray(pos.array,k+15)
      }
    }
    pos.needsUpdate=true
    geo.computeBoundingSphere()
  }
  setTriangles(sides*2)
  return {root,pressTarget:target,release,update,spring:{stiffness:165,damping:13},
    triangleOptions:options,get triangles(){return sides*2},setTriangles,
    layerOptions,get layers(){return layers},setLayers,
    gesture:'カチッと折れるまで押して離す'}
}
