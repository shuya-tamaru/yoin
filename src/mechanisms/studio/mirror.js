import * as T from 'three'
import { plinth,glass,glow,lit,invisible,sparks } from '../material/base.js'
import { light,lightGLSL } from '../../core/light.js'

const R=.644,gravity=6.4
const {sin,cos,PI}=Math
const smooth=T.MathUtils.smoothstep

// The height field and its normal use the same travelling wave. Moving the
// drop changes the origin of every crest, including the reflection at the rim.
function surface(origin){
  const uniforms={...light,origin:{value:origin},age:{value:10},force:{value:0},pull:{value:0},time:{value:0}}
  const material=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      uniform vec2 origin;
      uniform float age,force,pull,time;
      varying vec3 n,eye;
      varying vec2 reflection;
      varying float ridge,edge;
      float wave(float r,float t){
        float x=r-.76*t;
        float pulse=exp(-65.*x*x)*cos(44.*x);
        float wake=exp(-26.*(x+.13)*(x+.13))*cos(39.*x);
        return (pulse+.4*wake)*exp(-1.64*t)*smoothstep(0.,.046,t);
      }
      float water(vec2 p){
        float d=length(p-origin);
        float r=length(p);
        float h=wave(d,age)+.32*wave(d+2.*(.644-r),age);
        float column=.095*pull*exp(-43.*d*d);
        float splash=.19*force*exp(-116.*d*d)*exp(-90.*(age-.18)*(age-.18));
        float swell=.003*sin(21.*r-1.5*time)*sin(13.*p.y+3.*p.x+time);
        return (.06*force*h+column+splash+swell)*(1.-smoothstep(.56,.644,r));
      }
      void main(){
        vec2 p=position.xz;
        vec2 e=vec2(.003,0.);
        float h=water(p);
        vec3 normal=vec3(water(p-e)-water(p+e),.006,water(p-e.yx)-water(p+e.yx));
        vec4 mv=modelViewMatrix*vec4(p.x,h,p.y,1.);
        n=normalMatrix*normalize(normal);
        reflection=p+vec2(.56,.94)*normalize(normal).xz;
        eye=-mv.xyz;
        ridge=force*wave(length(p-origin),age);
        edge=length(p);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:lightGLSL+`
      varying vec3 n,eye;
      varying vec2 reflection;
      varying float ridge,edge;
      void main(){
        vec3 N=normalize(n);
        vec3 ray=reflect(-normalize(eye),N);
        float grazing=pow(max(0.,1.-abs(dot(N,normalize(eye)))),3.);
        float gleam=pow(max(0.,dot(ray,normalize(vec3(-.44,.82,-.37)))),44.);
        float horizon=exp(-14.*abs(ray.y-.72));
        vec3 sky=mix(vec3(.008,.013,.024),vec3(.048,.096,.14),smoothstep(.35,1.,ray.y));
        vec3 shade=sky+vec3(.76,.85,1.)*(1.6*gleam+.11*horizon+.18*grazing);
        // Reflected disk breaks into a path of light on the disturbed surface.
        vec2 d=reflection-vec2(-.105,-.21);
        float moon=1.-smoothstep(.121,.146,length(d));
        float path=exp(-13.*abs(d.x)-2.7*abs(d.y))*(.34+.28*cos(72.*d.y));
        shade*=.52+.48*smoothstep(-.6,.6,-reflection.y);
        shade+=lightPower*mix(lightTint,vec3(1.),.32)*(1.35*moon+path);
        float crest=max(0.,ridge);
        float lip=smoothstep(.625,.644,edge);
        shade+=lightTint*lightPower*(.028+.38*lip+crest*(4.+7.*crest));
        gl_FragColor=vec4(shade,1.);
      }`
  })
  const geo=new T.RingGeometry(0,R,128,68).rotateX(-PI/2)
  return new T.Mesh(geo,material)
}

export function create(){
  const root=new T.Group()
  const {gold,bronze,drum}=plinth(root)
  drum(.31,.039,0,bronze)
  drum(.296,.006,.039,gold)
  drum(.205,.112,.045,bronze,96,.108)
  const basin=new T.Group()
  basin.rotation.x=.295
  basin.position.y=.432
  root.add(basin)
  const lacquer=new T.MeshPhysicalMaterial({color:0x423128,metalness:.38,roughness:.26,clearcoat:1})
  const profile=[[0,-.305],[.152,-.30],[.304,-.26],[.45,-.202],[.571,-.134],
    [.641,-.065],[.68,.016],[.675,.031],[.656,.03],[.639,-.011],[0,-.038]]
  const shell=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),128)
  basin.add(new T.Mesh(shell,lacquer))
  const halo=glow()
  for(const [r,y,w,mat] of [[.676,.025,.009,gold],[.658,.03,.003,halo],[.644,-.064,.004,gold],
    [.304,-.259,.006,gold],[.154,-.30,.007,gold]]){
    const line=new T.Mesh(new T.TorusGeometry(r,w,10,128),mat)
    line.rotation.x=PI/2
    line.position.y=y
    basin.add(line)
  }
  const origin=new T.Vector2()
  const water=surface(origin),u=water.material.uniforms
  basin.add(water)
  const pick=new T.Mesh(new T.CircleGeometry(.69,72).rotateX(-PI/2),invisible())
  const pressTarget=new T.Group()
  pressTarget.position.copy(basin.position)
  pressTarget.rotation.copy(basin.rotation)
  pressTarget.add(pick)
  // The backstop also catches a finger on a rising or falling bead.
  const backstop=new T.Mesh(new T.PlaneGeometry(1.3,1.27),invisible())
  backstop.position.set(0,.22,-.76)
  pressTarget.add(backstop)
  root.add(pressTarget)

  const fluid=glass({color:0xe1f8ff,transmission:.89,ior:1.333,thickness:.19,
    roughness:.045,envMapIntensity:2.3,dispersion:.09})
  const bead=new T.Mesh(new T.SphereGeometry(1,48,32),fluid)
  const silk=new T.CylinderGeometry(1,1,1,40,30,true)
  const throat=new T.Mesh(silk,fluid)
  throat.frustumCulled=false
  const seed=glow()
  bead.add(new T.Mesh(new T.SphereGeometry(.165,16,10),seed))
  basin.add(bead,throat)
  const pos=silk.attributes.position,uv=silk.attributes.uv
  function column(h,r,breakup){
    throat.visible=h>.012&&breakup<1
    if(!throat.visible)return
    for(let i=0;i<pos.count;i++){
      const v=uv.getY(i),a=uv.getX(i)*2*PI
      const w=(r*.18+.179*(1-v)**6+r*.62*v**9)*(1-breakup)
      pos.setXYZ(i,origin.x+w*sin(a),v*h*(1-breakup)-.012,origin.y+w*cos(a))
    }
    pos.needsUpdate=true
    silk.computeVertexNormals()
  }

  const spray=sparks(basin,.012,620)
  const drops=new T.InstancedMesh(new T.SphereGeometry(.015,10,8),seed,18)
  drops.frustumCulled=false
  basin.add(drops)
  const pose=new T.Object3D()
  function draw(height,pull,breakup,age,force){
    const r=.128*Math.sqrt(pull)
    const stretch=1+.28*(1-breakup)
    bead.position.set(origin.x,height,origin.y)
    bead.scale.set(r/Math.sqrt(stretch),r*stretch,r/Math.sqrt(stretch))
    bead.visible=height>0
    column(height,r,breakup)
    u.pull.value=pull*(1-breakup)
    u.age.value=age
    u.force.value=force
    lit(halo,.64+2.2*force*Math.exp(-3*age))
    lit(seed,.89+2.8*pull+3*force*Math.exp(-5*age))
    drops.visible=age<.64&&force>.04
    if(!drops.visible)return
    for(let i=0;i<drops.count;i++){
      const a=2*PI*i/drops.count
      const reach=.049+age*(.56+.18*sin(i*13))*force
      const h=age*((1.55+.45*sin(i*8.3))*force-.5*gravity*age)
      const x=origin.x+reach*cos(a),z=origin.y+reach*sin(a)
      pose.position.set(x,h,z)
      pose.scale.setScalar(h>0&&x*x+z*z<R*R?force*(.72+.35*sin(i*6.8)):0)
      pose.updateMatrix()
      drops.setMatrixAt(i,pose.matrix)
    }
    drops.instanceMatrix.needsUpdate=true
  }
  draw(0,0,1,10,0)
  const finger=new T.Vector2()
  return {root,pressTarget,axis:'up',tap:true,label:'高さ',gesture:'水面を上にすくって離す',
    contact(point){
      const p=basin.worldToLocal(point.clone())
      finger.set(p.x,p.z<-.7?0:p.z).clampLength(0,.405)
    },
    createMotion(auto,delay,voice){
      let time=0,next=delay+.35,rebound=1,cycle=0,held=false,shown=false
      let q=0,fall=0,age=10,force=0,tap=0
      function pull(value){
        if(!held)shown=false
        held=true
        origin.copy(finger)
        q=T.MathUtils.clamp(value,0,1)
        force=fall=0
        age=10
      }
      function release(){
        if(!held)return
        held=false
        tap=shown?0:.28
      }
      function land(){
        force=q
        age=0
        q=0
        if(force<.04)return
        voice?.hit(origin.x<-.12?0:origin.x>.12?2:1,force,auto)
        for(let i=0;i<12;i++){
          const a=i*PI/6
          spray.origin.set(origin.x+.056*cos(a),.025,origin.y+.056*sin(a))
          spray.direction.set(.53*cos(a),.69,.53*sin(a))
          spray.emit(time,.016*force,force)
        }
      }
      return {
        get q(){return held?q:0},get auto(){return auto},
        set rebound(v){rebound=v},
        toggle(wait=0){release();auto=!auto;next=time+wait+.2},
        press(value){auto=false;tap=0;pull(value)},release,
        tick(dt){
          time+=dt
          if(auto||held||age<2)u.time.value+=dt
          if(auto&&time>=next){
            if(!held)finger.set([0,-.29,.22][cycle++%3],-.08)
            pull(smooth(time-next,0,1.15))
            if(time-next>1.32){release();next=time+5.15}
          }
          if(held)shown=true
          else if(tap>0)tap=Math.max(0,tap-dt)
          else if(q>0)fall+=dt
          const lift=q*(1-smooth(tap,0,.28))
          const h=.808*lift-gravity*.5*fall*fall
          if(!held&&tap===0&&q>0&&h<=0)land()
          else age+=dt
          draw(Math.max(0,h),lift,smooth(fall,0,.18),age,force*Math.exp(-age/(.72+.52*rebound)))
          spray.emit(time,0,0)
        }}
    }}
}
