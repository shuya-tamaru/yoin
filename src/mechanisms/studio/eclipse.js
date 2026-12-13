import * as T from 'three'
import { plinth,glow,lit,invisible,sparks } from '../material/base.js'
import { light,lightGLSL } from '../../core/light.js'

const {sin,cos,PI}=Math
const smooth=T.MathUtils.smootherstep

// A fine turned edge and a shallow convex face catch the last grazing light.
function turned(profile){
  return new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),160).rotateX(PI/2)
}

export function create(){
  const root=new T.Group()
  const {gold,bronze,drum}=plinth(root)
  drum(.321,.034,0,bronze)
  drum(.32,.006,.034,gold)
  drum(.15,.099,.04,bronze,96,.054)
  drum(.023,.57,.126,gold).position.z=-.095

  const mount=new T.Group(),mask=new T.Group(),sun=new T.Group()
  mount.position.y=.733
  mount.rotation.x=-.247
  root.add(mount)
  mount.add(mask,sun)
  function hoop(parent,r,w,mat,z){
    const line=new T.Mesh(new T.TorusGeometry(r,w,10,160),mat)
    line.position.z=z
    parent.add(line)
  }
  const ember=glow(),thread=glow()
  const lamp=new T.ShaderMaterial({
    uniforms:{...light,flare:{value:0}},
    vertexShader:`varying vec2 p;
      void main(){
        p=position.xy/.544;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:lightGLSL+`
      uniform float flare;
      varying vec2 p;
      void main(){
        float r=length(p);
        float a=atan(p.y,p.x);
        float grain=.5+.5*sin(87.*a+3.*sin(27.*a)+8.*r);
        float edge=smoothstep(.68,1.,r);
        vec3 pearl=vec3(.62,.47,.31);
        vec3 tint=mix(lightTint,vec3(1.),.17+.16*(1.-r));
        vec3 radiance=tint*(1.12+edge*(.65+.34*grain+flare*3.6));
        gl_FragColor=vec4(.22*pearl+lightPower*radiance,1.);
      }`
  })
  sun.add(new T.Mesh(turned([[0,-.047],[.514,-.047],[.546,-.033],[.546,-.004],[0,-.004]]),gold))
  sun.add(new T.Mesh(new T.CircleGeometry(.544,160),lamp))
  hoop(sun,.543,.006,ember,0)
  // Satin black ceramic, with a hairline of gold set back from its rim.
  const ink=new T.MeshPhysicalMaterial({color:0x17161c,metalness:.34,roughness:.51,
    clearcoat:.19,clearcoatRoughness:.41,envMapIntensity:.57})
  const face=turned([[0,.009],[.502,.009],[.516,.014],[.52,.023],
    [.518,.033],[.51,.039],[.46,.05],[.29,.078],[0,.094]])
  mask.add(new T.Mesh(face,ink))
  hoop(mask,.514,.004,gold,.036)
  hoop(mask,.487,.0019,bronze,.045)
  hoop(mask,.517,.0024,thread,.034)

  // A single off-centre inlay marks the direction the shadow was pulled.
  const star=new T.Mesh(new T.OctahedronGeometry(.016),ember)
  mask.add(star)
  const trail=sparks(mount,.009,1040)
  const pick=new T.Mesh(new T.CircleGeometry(.765,72),invisible())
  pick.position.z=.102
  mount.add(pick)
  const direction=new T.Vector2(.94,.34).normalize()
  const local=new T.Vector3(),rotation=new T.Quaternion()
  function draw(q,flare){
    // The two disks countertravel to leave equal space on either side.
    const x=.309*q*direction.x,y=(direction.y<0 ? .18 : .263)*q*direction.y
    mask.position.set(x,y,0)
    sun.position.set(-.62*x,-.62*y,0)
    star.position.set(-direction.x*.485,-direction.y*.485,.05)
    star.rotation.z=direction.angle()
    star.scale.set(1+flare*1.4,1,1)
    lamp.uniforms.flare.value=flare
    lit(ember,1.6+4.2*flare)
    lit(thread,.38+2.6*flare)
  }
  draw(0,0)
  return {root,pressTarget:pick,focusWidth:1.98,label:'ずれ',gesture:'黒い円盤を好きな方向へずらして離す',
    aim(vector){
      local.copy(vector).applyQuaternion(mount.getWorldQuaternion(rotation).invert())
      direction.set(local.x,local.y).normalize()
    },
    createMotion(auto,delay,voice){
      let time=0,next=delay+.35,cycle=0,rebound=1,q=0,held=false,shown=false
      let tap=0,returning=0,travel=0,age=5,force=0
      function pull(value){
        if(!held)shown=false
        held=true
        q=T.MathUtils.clamp(value,0,1)
        force=returning=0
        age=5
      }
      function release(){
        if(!held)return
        held=false
        travel=q
        tap=shown?0:.38
      }
      function align(){
        age=0
        force=travel
        travel=q=0
        if(force<.035)return
        voice?.hit(0,force,auto)
      }
      // The last sliver closes first. Two fronts sweep away from it and
      // meet on the opposite side, releasing motes from the actual rim.
      function corona(dt){
        const duration=.45+.077*rebound
        const start=direction.angle()+PI
        const from=Math.floor(54*smooth(age-dt,0,duration))
        const end=Math.floor(54*smooth(age,0,duration))
        for(let i=from;i<end;i++)for(const sign of [-1,1]){
          const a=start+sign*PI*(i+.5)/54
          trail.origin.set(.533*cos(a),.533*sin(a),.047)
          trail.direction.set(.57*cos(a)-sign*.24*sin(a),.57*sin(a)+sign*.24*cos(a),.24)
          trail.emit(time,.005*force,force*.68)
        }
        if(from<54&&end===54)voice?.hit(1,force*.44,auto)
      }
      return {
        get q(){return q},get auto(){return auto},
        set rebound(v){rebound=v},
        toggle(wait=0){release();auto=!auto;next=time+wait+.24},
        press(value){auto=false;tap=0;pull(value)},release,
        tick(dt){
          time+=dt
          if(auto&&time>=next){
            if(!held){
              const a=.37+cycle++*2.4
              direction.set(cos(a),sin(a))
            }
            pull(.96*smooth(time-next,0,1.42))
            if(time-next>1.62){release();next=time+4.65}
          }
          if(held)shown=true
          else if(tap>0){
            tap=Math.max(0,tap-dt)
            q=travel*(1-smooth(tap,0,.38))
          }else if(travel>0){
            returning+=dt
            const duration=.28+.22*travel+.065*rebound
            q=travel*(1-smooth(returning,0,duration))
            if(returning>=duration)align()
          }
          age+=dt
          if(force>.035)corona(dt)
          const flare=force*(1-Math.exp(-age*20))*Math.exp(-age*1.74)
          draw(q,flare)
          trail.emit(time,0,0)
        }}
    }}
}
