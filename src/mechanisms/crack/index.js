import * as T from 'three'
import { light,lightGLSL } from '../../core/light.js'
import { plinth,glow,lit,glass,sparks,invisible } from '../material/base.js'

// Glass C: a thick glass disc. Press into it and a flower of light cracks out from
// the finger, branching and ringing as it spreads; let go and it heals from the edge in.
const radius=.4, centre=.66, thickness=.05

// A crack tree from the press point: radial branches that fork, then the rings
// of a spider web between them. Every segment carries the distance at which it opens.
export function growth(ox,oy,random=Math.random){
  const segments=[]
  const arms=7+Math.floor(random()*3)
  const paths=[]
  function walk(x,y,angle,from,depth){
    const path=[[x,y,from]]
    let d=from
    for(let k=0;k<60;k++){
      const step=.018+.018*random()
      angle+=(random()-.5)*.5
      const nx=x+step*Math.cos(angle), ny=y+step*Math.sin(angle)
      if(Math.hypot(nx,ny)>radius-.012)break
      d+=step
      segments.push([x,y,nx,ny,d-step,d,depth])
      x=nx;y=ny
      path.push([x,y,d])
      if(depth<2 && random()<.07)walk(x,y,angle+(random()<.5?-1:1)*(.4+.4*random()),d,depth+1)
    }
    if(depth===0)paths.push(path)
  }
  for(let i=0;i<arms;i++)walk(ox,oy,(i+random()*.6)/arms*Math.PI*2,0,0)
  paths.sort((a,b)=>Math.atan2(a[1]?.[1]-oy,a[1]?.[0]-ox)-Math.atan2(b[1]?.[1]-oy,b[1]?.[0]-ox))
  for(const ring of [.05,.11,.19]){
    for(let i=0;i<paths.length;i++){
      const a=paths[i].find(p=>p[2]>=ring), b=paths[(i+1)%paths.length].find(p=>p[2]>=ring)
      if(a&&b&&random()<.85)segments.push([a[0],a[1],b[0],b[1],ring+.01,ring+.03,1])
    }
  }
  return segments
}

export function create(){
  const root=new T.Group()
  const {gold,bronze,drum}=plinth(root)
  drum(.16,.05,0,bronze)
  const stem=new T.Mesh(new T.CylinderGeometry(.018,.024,centre-radius,24),gold)
  stem.position.y=.05+(centre-radius-.05)/2
  root.add(stem)
  const frame=new T.Group()
  frame.position.y=centre
  root.add(frame)
  const pane=new T.Mesh(new T.CylinderGeometry(radius,radius,thickness,128),glass({thickness:.05,attenuationDistance:2}))
  pane.rotation.x=Math.PI/2
  frame.add(pane)
  const bezel=new T.Mesh(new T.TorusGeometry(radius+.006,.011,16,160),gold)
  frame.add(bezel)
  const haloMaterial=glow()
  const halo=new T.Mesh(new T.TorusGeometry(radius+.006,.0025,8,160),haloMaterial)
  halo.position.z=.012
  frame.add(halo)

  // The cracks are thin ribbons inside the glass, revealed by a shader.
  const uniforms={progress:{value:0},heal:{value:9},clock:{value:0}}
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{...uniforms,...light},
    vertexShader:`attribute vec2 birth; varying vec2 b; void main(){b=birth;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:lightGLSL+`uniform float progress,heal,clock; varying vec2 b;
      void main(){
        float open=smoothstep(b.x,b.x+.012,progress);
        float front=exp(-max(0.,progress-b.x)*14.);
        float healed=smoothstep(heal-.04,heal,b.x);
        float a=open*(1.-healed)*(.35+2.6*front)*(1.-.35*b.y);
        if(a<.003)discard;
        gl_FragColor=vec4(lightTint*lightPower*a,1.);
      }`})
  const cracks=new T.Mesh(new T.BufferGeometry(),material)
  cracks.frustumCulled=false
  cracks.renderOrder=4
  frame.add(cracks)
  let births=[]
  function build(ox,oy){
    const segments=growth(ox,oy)
    const position=[],birth=[],index=[]
    births=segments.map(s=>s[4]).sort((a,b)=>a-b)
    for(const [x0,y0,x1,y1,d0,d1,depth] of segments){
      const dx=x1-x0, dy=y1-y0, l=Math.hypot(dx,dy)||1
      const w=(.0032-.0008*depth)*Math.max(.35,1-d0*1.6)
      const nx=-dy/l*w, ny=dx/l*w
      const base=position.length/3
      for(const z of [-.012,.012]){
        position.push(x0+nx,y0+ny,z, x0-nx,y0-ny,z, x1+nx,y1+ny,z, x1-nx,y1-ny,z)
        birth.push(d0,depth,d0,depth,d1,depth,d1,depth)
      }
      for(const o of [0,4])index.push(base+o,base+o+1,base+o+2,base+o+1,base+o+3,base+o+2)
    }
    cracks.geometry.dispose()
    cracks.geometry=new T.BufferGeometry()
    cracks.geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
    cracks.geometry.setAttribute('birth',new T.Float32BufferAttribute(birth,2))
    cracks.geometry.setIndex(index)
  }
  build(0,0)
  const pick=new T.Mesh(new T.CylinderGeometry(radius,radius,.12,48),invisible())
  pick.rotation.x=Math.PI/2
  frame.add(pick)
  const dust=sparks(frame,.01,1400)
  const origin=new T.Vector2()
  const local=new T.Vector3()

  return {root,pressTarget:pick,focusWidth:1.5,
    label:'圧',action:'押し込む',gesture:'ガラスを押さえ続けると、触れた所からひびが咲く。離すと縁から癒える',
    createMotion(auto,delay,voice){
      let time=0,rebound=1,held=false,progress=0,heal=9,next=delay+.8,pressing=null,opened=0,lastTick=0,rang=false
      function begin(x,y){
        build(x,y)
        origin.set(x,y)
        dust.origin.set(x,y,.03)
        progress=0
        heal=9
        opened=0
        rang=false
      }
      function advance(to,byAuto){
        progress=to
        // Count the segments that opened this frame: each burst of them crackles.
        let count=0
        while(opened<births.length && births[opened]<=progress){opened++;count++}
        if(count && time-lastTick>.028){
          lastTick=time
          voice?.hit?.(0,Math.min(1,.25+count/10),byAuto)
          dust.emit(time,.004*count,.6)
        }
        if(!rang && opened>births.length*.92){rang=true;voice?.hit?.(1,1,byAuto)}
      }
      const motion={
        get q(){return Math.min(1,progress/.6)},
        get auto(){return auto},
        set rebound(value){rebound=value},
        toggle(delaySeconds=0){auto=!auto;next=time+.3+delaySeconds},
        // Holding a finger on the glass keeps pressing: the cracks grow while it stays.
        trace(point){
          if(held)return
          frame.worldToLocal(local.copy(point))
          local.z=0
          if(Math.hypot(local.x,local.y)>radius*.85)local.setLength(radius*.85)
          held=true
          auto=false
          pressing=null
          begin(local.x,local.y)
        },
        end(){motion.release()},
        press(value){
          if(!held){held=true;begin(0,0)}
          auto=false
          pressing=null
          advance(Math.max(progress,T.MathUtils.clamp(value,0,1)*.6),false)
        },
        release(){
          if(!held)return
          held=false
          heal=Math.max(progress,.05)+.04
          voice?.hit?.(2,.6,false)
        },
        tick(dt){
          time+=dt
          if(auto && !pressing && !held && heal<=-.05 && time>=next){
            pressing={t:0}
            begin((Math.random()-.5)*.4,(Math.random()-.5)*.4)
          }
          if(auto && !pressing && !held && heal>8 && time>=next){pressing={t:0};begin(0,0)}
          if(held && progress<.62)advance(progress+dt*(.5-.55*progress),false)
          if(pressing){
            pressing.t+=dt
            advance(.62*T.MathUtils.smoothstep(pressing.t,0,1.7),true)
            if(pressing.t>2.4){pressing=null;heal=progress+.04;next=time+4;voice?.hit?.(2,.6,true)}
          }
          // Healing runs from the edge back to the point that was pressed.
          if(!held && !pressing && heal<9)heal=Math.max(-.05,heal-dt*(.12+.1*(1-Math.min(1,rebound))))
          uniforms.progress.value=progress
          uniforms.heal.value=heal
          const open=held||pressing?progress:Math.max(0,heal)
          lit(haloMaterial,.45+1.6*open)
          dust.direction.set(0,.2,.45)
          dust.emit(time,0,0)
        }
      }
      return motion
    }}
}
