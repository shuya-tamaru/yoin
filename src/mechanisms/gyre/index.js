import * as T from 'three'
import { light } from '../../core/light.js'
import { createTrail } from '../../particles/trail.js'

const smooth=T.MathUtils.smoothstep
// Tip-up profile of the top: a broad shoulder, a waist and a slender stem.
const profile=[[0,0],[.014,.006],[.06,.045],[.15,.12],[.228,.19],[.262,.236],[.266,.254],
  [.25,.276],[.19,.312],[.11,.338],[.056,.352],[.036,.37],[.03,.52],[.044,.534],[.046,.566],[.036,.58],[0,.584]]
const tipHeight=.118, rest=.27

// Friction grows as rebound falls: zero rebound stops in a few seconds,
// the default coasts for about ten, and the maximum hums for half a minute.
export function friction(rebound){
  return .28/(.35+.65*Math.max(0,rebound))
}

export function create(){
  const root=new T.Group()
  const gold=new T.MeshStandardMaterial({color:0xe8b284,roughness:.2,metalness:.92})
  const bronze=new T.MeshStandardMaterial({color:0x706253,roughness:.43,metalness:.52})
  const dark=new T.MeshStandardMaterial({color:0x3a2c24,roughness:.32,metalness:.78})
  function turn(points,material,y=0,segments=128){
    const mesh=new T.Mesh(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),segments),material)
    mesh.position.y=y
    root.add(mesh)
    return mesh
  }
  function drum(radius,height,y,material){
    const mesh=new T.Mesh(new T.CylinderGeometry(radius,radius,height,128),material)
    mesh.position.y=y+height/2
    root.add(mesh)
    return mesh
  }
  drum(.555,.047,-.047,bronze)
  drum(.556,.003,-.042,gold)
  drum(.43,.1,0,bronze)
  drum(.432,.004,.1,gold)
  // A shallow dish holds the tip, so the top settles leaning instead of falling.
  turn([[0,.104],[.1,.108],[.22,.122],[.33,.142],[.392,.158],[.404,.166],[.398,.171],
    [.32,.152],[.21,.133],[.1,.12],[0,.116]],gold,0)
  const glow=new T.MeshBasicMaterial({color:0xffac48})
  const halo=new T.Mesh(new T.TorusGeometry(.397,.0035,10,160),glow)
  halo.rotation.x=Math.PI/2
  halo.position.y=.171
  root.add(halo)

  // The top pivots at its tip: precession, then tilt, then spin about its own axis.
  const precess=new T.Group(), tilt=new T.Group(), top=new T.Group()
  precess.position.y=tipHeight
  root.add(precess)
  precess.add(tilt)
  tilt.add(top)
  const body=new T.Mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),128),gold)
  top.add(body)
  const bands=new T.MeshBasicMaterial({color:0xffac48})
  for(const [radius,y,tube] of [[.266,.254,.0042],[.2,.304,.0026],[.037,.52,.0032]]){
    const band=new T.Mesh(new T.TorusGeometry(radius,tube,8,128),bands)
    band.rotation.x=Math.PI/2
    band.position.y=y
    top.add(band)
  }
  // Inlaid stones on the shoulder make the spin readable and shed the light trails.
  const stones=[]
  for(let i=0;i<6;i++){
    const angle=i*Math.PI/3
    const stone=new T.Mesh(new T.SphereGeometry(i%2?.013:.017,16,12),i%2?dark:bands)
    stone.position.set(.158*Math.cos(angle),.326,.158*Math.sin(angle))
    top.add(stone)
    stones.push(stone)
  }
  const pick=new T.Mesh(new T.CylinderGeometry(.3,.3,.62,24),new T.MeshBasicMaterial({visible:false}))
  pick.position.y=.43
  root.add(pick)

  const sources=[0,3].map(i=>{
    const origin=new T.Vector3(),direction=new T.Vector3()
    return {stone:stones[i],origin,direction,emit:createTrail(root,origin,direction,.012,1500)}
  })
  const local=new T.Vector3(),ahead=new T.Vector3()

  let angle=0,heading=.6,lean=rest
  function update(omega,time,dt,strike){
    const speed=Math.min(1,Math.abs(omega))
    const upright=smooth(speed,.05,.45)
    // Slow tops precess fastest; a sleeping top barely wanders.
    heading+=dt*Math.sign(omega||1)*(3.3*(1-upright)*smooth(speed,0,.06)+.45*upright)
    angle+=dt*omega*30
    const target=rest*(1-upright)+.014*upright*(1+Math.sin(time*8.7))
    lean+=(target-lean)*(1-Math.exp(-dt*3.2))
    precess.rotation.y=heading
    tilt.rotation.z=lean
    top.rotation.y=angle
    // The leaning tip rolls a little way up the dish.
    precess.position.set(-.06*Math.sin(lean)*Math.cos(heading),tipHeight+.02*(1-Math.cos(lean))*4,.06*Math.sin(lean)*Math.sin(heading))
    const hum=speed*speed
    bands.color.copy(light.lightTint.value).multiplyScalar((.55+3.2*hum+2.2*strike)*light.lightPower.value)
    glow.color.copy(light.lightTint.value).multiplyScalar((.5+2.4*hum+3*strike)*light.lightPower.value)
    root.updateMatrixWorld()
    for(const s of sources){
      s.stone.getWorldPosition(local)
      root.worldToLocal(s.origin.copy(local))
      // Shed motes along the rim's direction of travel, lifted slightly.
      ahead.set(-Math.sin(angle),0,Math.cos(angle))
      s.direction.copy(ahead).multiplyScalar(-.55*Math.sign(omega||1)).applyAxisAngle(T.Object3D.DEFAULT_UP,heading)
      s.direction.y+=.22
      s.emit(time,hum*dt*1.3+strike*.06,Math.min(1,speed+strike))
    }
  }

  return {root,pressTarget:pick,pivot:new T.Vector3(0,.42,0),
    label:'回転',action:'回す',gesture:'円を描くようになぞって離す',
    createMotion(auto,delay,voice){
      let time=0,omega=0,rebound=1,next=delay+.4,strike=0,spun=0,held=false
      function kick(amount,byHand){
        const sign=Math.sign(omega)||1
        omega=sign*Math.min(1,Math.abs(omega)+amount)
        strike=1
        voice?.release(Math.min(1,Math.abs(omega)),rebound,!byHand)
      }
      return {
        get q(){return Math.min(1,Math.abs(omega))},
        get auto(){return auto},
        get locked(){return Math.abs(omega)>.96},
        set rebound(value){rebound=value},
        toggle(delaySeconds=0){auto=!auto;next=time+.3+delaySeconds},
        advance(){auto=false;kick(.6,true)},
        // Angle swept by the finger around the top, in radians.
        spin(delta){
          if(!held)spun=0
          held=true
          auto=false
          omega=T.MathUtils.clamp(omega+delta*.085,-1,1)
          spun+=Math.abs(delta)
          voice?.drag(Math.min(1,Math.abs(omega)),Math.abs(delta)*.05)
        },
        release(){
          if(!held)return
          held=false
          // A tap without a stroke flicks the top; a stroke rings it as it lets go.
          if(spun<.15)kick(.32,true)
          else{strike=.7;voice?.release(Math.min(1,Math.abs(omega)),rebound)}
        },
        tick(dt){
          time+=dt
          if(auto && Math.abs(omega)<.1 && time>=next){
            kick(.75+.2*Math.random(),false)
            next=time+3
          }
          const k=friction(rebound)
          const speed=Math.abs(omega)
          omega=Math.sign(omega)*Math.max(0,speed-dt*(k*speed+.012))
          strike*=Math.exp(-dt*4)
          voice?.hum?.(Math.min(1,Math.abs(omega)),auto)
          update(omega,time,dt,strike)
        }
      }
    }}
}
