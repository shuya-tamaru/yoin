import * as T from 'three'
import { light,lightGLSL } from '../../core/light.js'
import { plinth,glow,lit,invisible } from '../material/base.js'

// Iron D: a dish of ferrofluid under a magnet. Lower the magnet and the black liquid
// rises into a crown of spikes beneath it; lift it and they slump back with a slosh.
const pool=.33, surfaceY=.135, top=1.02, low=.5

export function create(){
  const root=new T.Group()
  const {gold,bronze,drum}=plinth(root)
  drum(.38,.05,0,bronze)
  const dish=new T.Mesh(new T.LatheGeometry([[0,0],[.34,0],[.37,.05],[.375,.075],[.36,.08],[.335,.035],[0,.03]].map(p=>new T.Vector2(...p)),128),gold)
  dish.position.y=.05
  root.add(dish)
  // A gantry holds the magnet, which slides down a gold rod.
  const post=new T.Mesh(new T.CylinderGeometry(.012,.016,top+.14,24),gold)
  post.position.set(-.44,(top+.14)/2,0)
  root.add(post)
  const arm=new T.Mesh(new T.CylinderGeometry(.01,.01,.44,24),gold)
  arm.rotation.z=Math.PI/2
  arm.position.set(-.22,top+.14,0)
  root.add(arm)
  const rod=new T.Mesh(new T.CylinderGeometry(.006,.006,top+.14-low+.06,16),gold)
  rod.position.y=(top+.14+low-.06)/2
  root.add(rod)
  const magnet=new T.Group()
  root.add(magnet)
  const steel=new T.MeshStandardMaterial({color:0x2c2f35,roughness:.3,metalness:1,envMapIntensity:1.6})
  const block=new T.Mesh(new T.CylinderGeometry(.06,.06,.1,64),steel)
  magnet.add(block)
  const faceMaterial=glow()
  const face=new T.Mesh(new T.TorusGeometry(.06,.004,8,96),faceMaterial)
  face.rotation.x=Math.PI/2
  face.position.y=-.05
  magnet.add(face)
  const cap=new T.Mesh(new T.CylinderGeometry(.062,.062,.012,64),gold)
  cap.position.y=.056
  magnet.add(cap)

  const uniforms={strength:{value:0},spread:{value:.12},ripple:{value:0},clock:{value:0},centre:{value:new T.Vector2()}}
  const fluid=new T.Mesh(new T.CircleGeometry(pool,256),new T.MeshPhysicalMaterial({color:0x040405,roughness:.1,metalness:.55,
    clearcoat:1,clearcoatRoughness:.04,envMapIntensity:2.4}))
  // A circle has no inner rings, so rebuild it as a dense disc for the spikes.
  fluid.geometry.dispose()
  fluid.geometry=new T.RingGeometry(.0001,pool,256,140)
  fluid.material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms,light)
    const field=`
      uniform float strength,spread,ripple,clock; uniform vec2 centre;
      varying float tipness;
      // Nearest point of a hexagonal lattice: the spikes pack like a honeycomb.
      float hexDistance(vec2 p,float cell){
        vec2 s=vec2(cell,cell*1.7320508);
        vec2 a=mod(p,s)-s*.5, b=mod(p-s*.5,s)-s*.5;
        return min(length(a),length(b));
      }
      float height(vec2 p){
        float r=length(p);
        float edge=smoothstep(${pool.toFixed(3)},${(pool-.04).toFixed(3)},r);
        float near=length(p-centre);
        float field=exp(-near*near/(spread*spread));
        float cell=.034+.012*(1.-strength);
        float d=hexDistance(p-centre,cell)/(cell*.56);
        float spike=pow(max(0.,1.-d),2.3);
        float swell=.035*field*strength;
        float h=swell+.17*strength*field*spike;
        h+=ripple*.006*sin(52.*r-clock*16.)*exp(-r*3.);
        return h*edge;
      }
    `
    shader.vertexShader=field+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        vec2 q=vec2(position.x,-position.y);
        float e=.0015;
        float hx=height(q+vec2(e,0.))-height(q-vec2(e,0.));
        float hy=height(q+vec2(0.,e))-height(q-vec2(0.,e));
        vec3 objectNormal=normalize(vec3(-hx/(2.*e),hy/(2.*e),1.));
      `).replace('#include <begin_vertex>','vec3 transformed=position; float h=height(q); transformed.z+=h; tipness=h/.15;')
    shader.fragmentShader=lightGLSL+'varying float tipness; uniform float strength;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        totalEmissiveRadiance+=lightPower*lightTint*pow(clamp(tipness,0.,1.),3.)*.9*strength;
      `)
  }
  fluid.rotation.x=-Math.PI/2
  fluid.position.y=surfaceY
  root.add(fluid)
  const pick=new T.Mesh(new T.CylinderGeometry(.4,.4,top+.1,24),invisible())
  pick.position.y=(top+.1)/2
  root.add(pick)

  return {root,pressTarget:pick,focusWidth:1.6,
    label:'磁力',action:'下ろす',gesture:'磁石を下へ引き下ろすと黒い液が棘になって立つ。離すと崩れる',
    createMotion(auto,delay,voice){
      let time=0,rebound=1,held=false,target=0,level=0,velocity=0,next=delay+1,lowering=null,wander=Math.random()*6,lastGrain=0
      return {
        get q(){return target},
        get auto(){return auto},
        set rebound(value){rebound=value},
        toggle(delaySeconds=0){auto=!auto;next=time+.3+delaySeconds},
        press(value){
          auto=false
          lowering=null
          held=true
          const before=target
          target=T.MathUtils.clamp(value,0,1)
          if(Math.abs(target-before)>1e-3)voice?.drag(target,Math.abs(target-before))
        },
        release(){
          held=false
          if(target>.15)voice?.hit?.(1,target,false)
          target=0
        },
        tick(dt){
          time+=dt
          if(auto && !lowering && !held && time>=next)lowering={t:0}
          if(lowering){
            lowering.t+=dt
            target=.9*T.MathUtils.smootherstep(lowering.t,0,2.2)
            if(lowering.t>3.6){lowering=null;target=0;next=time+3.5;voice?.hit?.(1,.9,true)}
          }
          // The liquid follows the field like a soft spring: quick to rise, wobbling as it falls.
          const stiffness=target>level?40:70
          velocity+=dt*(stiffness*(target-level)-(4+5*(1-Math.min(1,rebound)))*velocity)
          level=Math.max(0,level+dt*velocity)
          wander+=dt*.35
          const cx=.05*Math.cos(wander), cz=.05*Math.sin(wander*1.3)
          uniforms.centre.value.set(cx,cz)
          uniforms.strength.value=Math.min(1.15,level)
          uniforms.spread.value=.1+.12*Math.min(1,level)
          uniforms.ripple.value=Math.min(1,Math.abs(velocity)*.6)
          uniforms.clock.value=time
          magnet.position.set(cx,top-(top-low)*target,cz)
          // The spikes rustle as they sharpen.
          const busy=Math.abs(velocity)
          if(level>.1 && busy>.08 && time-lastGrain>.03+.08*Math.random()){
            lastGrain=time
            voice?.hit?.(0,Math.min(1,busy*.7)*level,auto&&!held)
          }
          voice?.hum?.(Math.min(1,level)*.7,auto&&!held)
          lit(faceMaterial,.5+2.5*level)
        }
      }
    }}
}
