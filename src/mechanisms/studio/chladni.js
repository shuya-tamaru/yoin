import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { plinth,glow,lit,sparks,invisible } from '../material/base.js'
import { light } from '../../core/light.js'

const modes=[[2,4,1],[3,5,-1],[1,5,1],[2,6,-1],[4,6,1],[3,7,1]]
const span=1.12, grains=12500, cells=144
const clamp=T.MathUtils.clamp

// A standing wave on a square plate. Cache the downhill displacement
// -f grad(f)/|grad(f)|² toward the nodal lines on a fine grid.
function field([m,n,sign]){
  const table=new Float32Array((cells+1)**2*2)
  const wave=k=>Array.from({length:cells+1},(_,i)=>{
    const a=k*Math.PI*i/cells
    return {c:Math.cos(a),d:-k*Math.PI*Math.sin(a)}
  })
  const a=wave(m),b=wave(n)
  let k=0
  for(let j=0;j<=cells;j++)for(let i=0;i<=cells;i++){
    const f=a[i].c*b[j].c+sign*b[i].c*a[j].c
    const dx=a[i].d*b[j].c+sign*b[i].d*a[j].c
    const dy=a[i].c*b[j].d+sign*b[i].c*a[j].d
    const step=-f/(dx*dx+dy*dy+14)
    table[k++]=step*dx
    table[k++]=step*dy
  }
  return table
}

export function create(){
  const root=new T.Group()
  const {gold,bronze,drum}=plinth(root)
  drum(.26,.031,0,bronze)
  drum(.24,.007,.031,gold)
  drum(.09,.16,.038,bronze)
  const plate=new T.Group()
  root.add(plate)
  plate.position.y=.693
  plate.rotation.x=-.44
  const lacquer=new T.MeshPhysicalMaterial({color:0x281b16,roughness:.58,clearcoat:.14,
    clearcoatRoughness:.38,metalness:.21,envMapIntensity:.52})
  function panel(size,depth,z,material){
    const mesh=new T.Mesh(new RoundedBoxGeometry(size,size,depth,2,.018),material)
    mesh.position.z=z
    plate.add(mesh)
    return mesh
  }
  panel(1.236,.072,-.054,bronze)
  panel(1.224,.028,-.012,gold)
  panel(1.207,.026,-.006,lacquer)
  panel(1.151,.014,.004,gold)
  panel(1.142,.012,.008,lacquer)
  const fire=glow()
  for(const x of [-.59,.59])for(const y of [-.59,.59]){
    const pin=new T.Mesh(new T.SphereGeometry(.011,12,8),fire)
    pin.position.set(x,y,.01)
    plate.add(pin)
  }
  const pressTarget=new T.Mesh(new T.PlaneGeometry(1.24,1.24),invisible())
  pressTarget.position.z=.02
  plate.add(pressTarget)
  const trail=sparks(plate,.025,400)
  trail.direction.set(0,.34,.85)
  const geo=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(grains*3),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(grains*3),3)
  const pearl=new T.Color(0xfff7de),sand=new T.Color(0xd28c41),color=new T.Color()
  for(let i=0;i<grains;i++){
    pos.setXYZ(i,span*(Math.random()-.5),span*(Math.random()-.5),.021)
    color.copy(sand).lerp(pearl,Math.random()**2)
    colors.setXYZ(i,color.r,color.g,color.b)
  }
  geo.setAttribute('position',pos)
  geo.setAttribute('color',colors)
  const energy={value:0},height={value:1}
  const mat=new T.ShaderMaterial({
    uniforms:{...light,energy,height},vertexColors:true,
    vertexShader:`
      uniform float energy,height;
      uniform vec3 lightTint;
      uniform float lightPower;
      varying vec3 grain;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        float size=fract(float(gl_VertexID)*.618034);
        gl_PointSize=max(1.55,(.004+.006*size)*projectionMatrix[1][1]*height/(-2.*mv.z));
        grain=color*(.96+1.1*size)+lightPower*lightTint*(.26+energy*(.65+4.*pow(size,8.)));
      }`,
    fragmentShader:`
      varying vec3 grain;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        if(dot(p,p)>1.)discard;
        gl_FragColor=vec4(grain*(.82-.29*p.y-.23*p.x),1.);
      }`
  })
  const points=new T.Points(geo,mat)
  points.frustumCulled=false
  const buffer=new T.Vector2()
  points.onBeforeRender=renderer=>{height.value=renderer.getDrawingBufferSize(buffer).y}
  plate.add(points)

  let mode=0,table=field(modes[0])
  const impulse=new Float32Array(grains*2)
  const at=new T.Vector2(.5,.5)
  function scatter(dt,kick){
    const pull=1-Math.exp(-dt*6.6*(1-kick))
    const noise=.061*Math.sqrt(dt)
    const p=pos.array
    for(let i=0;i<p.length;i+=3){
      let x=p[i]/span+.5,y=p[i+1]/span+.5
      const k=2*(Math.round(y*cells)*(cells+1)+Math.round(x*cells))
      const dx=x-at.x,dy=y-at.y
      const push=kick*dt*.16/(.017+dx*dx+dy*dy)
      const j=i/3*2
      x+=pull*table[k]+noise*(Math.random()-.5)+push*(dx-.45*dy)+impulse[j]*kick*dt
      y+=pull*table[k+1]+noise*(Math.random()-.5)+push*(dy+.45*dx)+impulse[j+1]*kick*dt
      // Reflect at the raised rim so grains cannot accumulate at the edges.
      if(x<0||x>1)impulse[j]*=-1
      if(y<0||y>1)impulse[j+1]*=-1
      p[i]=span*(.5-Math.abs(1-Math.abs(x)))
      p[i+1]=span*(.5-Math.abs(1-Math.abs(y)))
      p[i+2]=.02+Math.random()*.005+.074*kick*Math.abs(impulse[j])
    }
    pos.needsUpdate=true
  }
  for(let i=0;i<28;i++)scatter(.05,0)
  lit(fire,1)
  return {root,pressTarget,label:'振動',action:'鳴らす',gesture:'板の違う場所を叩いてみる',
    createMotion(auto,delay,voice){
      let time=0,next=delay+.35,age=10,rebound=1,last=null
      function strike(index,x,y){
        mode=index===mode?(index+1)%modes.length:index
        table=field(modes[mode])
        at.set(x,y)
        for(let j=0;j<impulse.length;j++)impulse[j]=(Math.random()-.5)*4.8
        age=0
        voice?.hit(mode,1,auto)
        trail.origin.set((x-.5)*span,(y-.5)*span,.022)
        trail.emit(time,.094,.8)
      }
      function advance(){
        auto=false
        strike((mode+1)%modes.length,.5,.5)
      }
      function trace(point){
        auto=false
        const p=plate.worldToLocal(point.clone())
        const x=clamp(p.x/span+.5,0,1),y=clamp(p.y/span+.5,0,1)
        const index=Math.min(2,Math.floor(3*x))+(y>.5?3:0)
        if(last===null||last!==index&&age>.16){
          strike(index,x,y)
          last=index
        }
        at.set(x,y)
      }
      return {advance,trace,end(){last=null},
        get auto(){return auto},get q(){return energy.value},
        set rebound(v){rebound=v},
        toggle(wait=0){auto=!auto;next=time+wait+.2},
        tick(dt){
          time+=dt
          if(auto&&time>=next){
            strike((mode+1)%modes.length,.5+.27*Math.cos(mode*2),.5+.25*Math.sin(mode*2))
            next=time+5.8
          }
          const duration=1.55+.34*rebound
          if(age<duration){
            age+=dt
            energy.value=Math.exp(-age*6/duration)
            scatter(dt,energy.value**2)
            plate.rotation.x=-.44+.043*Math.sin(36*age)*energy.value
          }else{
            energy.value=0
            plate.rotation.x=-.44
          }
          lit(fire,1+4*energy.value)
          trail.emit(time,0,0)
        }}
    }}
}
