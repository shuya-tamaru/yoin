import * as T from 'three'
import { light,lightGLSL } from '../../core/light.js'
import { plinth,glow,lit,glass,sparks,invisible } from '../material/base.js'

// Glass A: three glass bowls holding water. Stroke round a rim and the bowl sings;
// the water inside stands up in a ring of waves that follows the finger.
const bowls=[{x:-.2,z:.12,r:.25,y:.2},{x:.25,z:.08,r:.19,y:.34},{x:.0,z:-.24,r:.15,y:.5}]
const notesOf=[0,2,4]
// The bowl's wall: narrow at the foot, flaring to the rim.
const wall=(r,t)=>r*(.42+.58*Math.sin(t*Math.PI/2))

export function create(){
  const root=new T.Group()
  const {gold,drum}=plinth(root)
  drum(.46,.03,0,gold.clone()).material.color.set(0x8a7764)
  const crystal=glass({thickness:.03,attenuationDistance:1.4})
  const parts=bowls.map((b,i)=>{
    const group=new T.Group()
    group.position.set(b.x,.03+b.y,b.z)
    // Each bowl stands on its own gold stem, stepped up toward the back.
    const stem=new T.Mesh(new T.CylinderGeometry(.008,.012,b.y,24),gold)
    stem.position.set(b.x,.03+b.y/2,b.z)
    root.add(stem)
    root.add(group)
    const h=b.r*.78, t=.007
    const outline=[]
    for(let k=0;k<=24;k++){const s=k/24;outline.push(new T.Vector2(wall(b.r,s),s*h))}
    for(let k=24;k>=0;k--){const s=k/24;outline.push(new T.Vector2(Math.max(.001,wall(b.r,s)-t),Math.max(t,s*h)))}
    outline.push(new T.Vector2(0,t))
    outline.unshift(new T.Vector2(0,0))
    const body=new T.Mesh(new T.LatheGeometry(outline,128),crystal)
    group.add(body)
    const foot=new T.Mesh(new T.TorusGeometry(wall(b.r,0)*.9,.004,8,96),gold)
    foot.rotation.x=Math.PI/2
    foot.position.y=.004
    group.add(foot)
    // The water: a disc that bends into a standing wave.
    const level=.55, inner=wall(b.r,level)-t-.002
    const uniforms={amp:{value:0},phase:{value:0},clock:{value:0},radius:{value:inner},mode:{value:[4,4,3][i]}}
    const water=new T.Mesh(new T.RingGeometry(.0001,inner,128,40),new T.MeshPhysicalMaterial({color:0x101418,roughness:.05,metalness:.2,
      clearcoat:1,transmission:.4,thickness:.05,envMapIntensity:2.2,side:T.DoubleSide}))
    water.material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms,light)
      const surface=`
        uniform float amp,phase,clock,radius,mode;
        float wave(vec2 p){
          float r=length(p)/radius, a=atan(p.y,p.x);
          float ring=sin(3.14159*min(r,1.))*pow(r,1.5);
          float stand=cos(mode*(a-phase))*cos(clock*14.);
          float lip=sin(46.*r-clock*22.)*smoothstep(.55,1.,r);
          return amp*(.03*ring*stand+.005*lip*amp)*smoothstep(1.,.92,r);
        }
        varying float crest;
      `
      shader.vertexShader=surface+shader.vertexShader
        .replace('#include <beginnormal_vertex>',`
          float e=.002;
          float hx=wave(position.xy+vec2(e,0.))-wave(position.xy-vec2(e,0.));
          float hy=wave(position.xy+vec2(0.,e))-wave(position.xy-vec2(0.,e));
          vec3 objectNormal=normalize(vec3(-hx/(2.*e),-hy/(2.*e),1.));
        `).replace('#include <begin_vertex>','vec3 transformed=position; transformed.z+=wave(position.xy); crest=wave(position.xy)/.02;')
      shader.fragmentShader=lightGLSL+'varying float crest; uniform float amp;\n'+shader.fragmentShader
        .replace('#include <emissivemap_fragment>',`
          totalEmissiveRadiance+=lightPower*lightTint*(.05+.5*amp+1.6*max(0.,crest));
        `)
    }
    water.rotation.x=-Math.PI/2
    water.position.y=level*h
    group.add(water)
    const halo=glow()
    const rim=new T.Mesh(new T.TorusGeometry(b.r-.002,.0025,8,160),halo)
    rim.rotation.x=Math.PI/2
    rim.position.y=h
    group.add(rim)
    // A bright bead rides the rim where the finger rubs.
    const beadMaterial=glow()
    const bead=new T.Mesh(new T.SphereGeometry(.009,16,12),beadMaterial)
    group.add(bead)
    const spray=sparks(group,.01,900)
    const pick=new T.Mesh(new T.CylinderGeometry(b.r+.05,b.r+.05,h+.15,24),invisible())
    pick.position.y=h/2
    group.add(pick)
    return {group,h,uniforms,halo,bead,beadMaterial,spray,pick,energy:0,phase:Math.random()*6}
  })
  const pick=new T.Group()
  for(const p of parts){p.group.remove(p.pick);p.pick.position.add(p.group.position);pick.add(p.pick)}
  root.add(pick)
  const pivot=new T.Vector3(bowls[0].x,.4,bowls[0].z)
  let current=0
  const local=new T.Vector3()

  return {root,pressTarget:pick,pivot,focusWidth:1.5,
    label:'響き',action:'なぞる',gesture:'器の縁を円を描くようになぞる',
    contact(point){
      root.worldToLocal(local.copy(point))
      let best=Infinity
      bowls.forEach((b,i)=>{const d=Math.hypot(local.x-b.x,local.z-b.z)-b.r;if(d<best){best=d;current=i}})
      pivot.set(bowls[current].x,.03+bowls[current].y+parts[current].h,bowls[current].z)
    },
    createMotion(auto,delay,voice){
      let time=0,rebound=1,next=delay+.5,rubbing=null,held=false
      function rub(i,delta){
        const p=parts[i]
        p.phase+=delta
        // Rubbing feeds the bowl; a steady stroke builds it to full voice.
        p.energy=Math.min(1,p.energy+Math.abs(delta)*.055)
        voice?.drag(p.energy,Math.abs(delta)*.03)
      }
      return {
        get q(){return Math.max(...parts.map(p=>p.energy))},
        get auto(){return auto},
        set rebound(value){rebound=value},
        toggle(delaySeconds=0){auto=!auto;next=time+.3+delaySeconds},
        spin(delta){held=true;auto=false;rubbing=null;rub(current,delta)},
        press(value){auto=false;parts[current].energy=value},
        release(){held=false},
        tick(dt){
          time+=dt
          if(auto && !rubbing && time>=next)rubbing={i:Math.floor(Math.random()*3),t:0,dir:Math.random()<.5?-1:1}
          if(rubbing){
            rubbing.t+=dt
            rub(rubbing.i,rubbing.dir*dt*5.5)
            if(rubbing.t>2.4){rubbing=null;next=time+4}
          }
          const decay=.22/(.3+.7*Math.max(0,rebound))
          for(const [i,p] of parts.entries()){
            if(!(held&&i===current)&&!(rubbing&&rubbing.i===i))p.energy*=Math.exp(-dt*decay)
            if(p.energy<.002)p.energy=0
            p.uniforms.amp.value=p.energy
            p.uniforms.phase.value=p.phase
            p.uniforms.clock.value=time
            voice?.sing?.(i,notesOf[i],p.energy,auto)
            lit(p.halo,.4+2.4*p.energy)
            lit(p.beadMaterial,p.energy>.02?1+5*p.energy:0)
            p.bead.visible=p.energy>.02
            const b=bowls[i]
            p.bead.position.set((b.r+.004)*Math.cos(p.phase),p.h+.004,-(b.r+.004)*Math.sin(p.phase))
            // At full voice, droplets leap from the wave crests.
            const mode=p.uniforms.mode.value
            const a=p.phase+(Math.floor(Math.random()*mode)*2*Math.PI/mode)
            const r=(b.r*.55)*.8
            p.spray.origin.set(r*Math.cos(a),p.h*.55,-r*Math.sin(a))
            p.spray.direction.set(0,.9,0)
            p.spray.emit(time,Math.max(0,p.energy-.6)*dt*6,p.energy)
          }
        }
      }
    }}
}
