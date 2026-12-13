import * as T from 'three'
import { createStage } from './core/stage.js'
import { createMotion } from './core/motion.js'
import { createGallery } from './core/gallery.js'
import { setupSettings } from './core/light.js'
import { createSound } from './core/sound.js'
import { setupTaps } from './core/taps.js'
import { mechanisms,layout,studies,studio,sketches } from './mechanisms/index.js'

const $=s=>document.querySelector(s)
const canvas=$('canvas')
const demo=new URLSearchParams(location.search).get('demo')
setupTaps()
if(['studio','finalists'].includes(demo)){
  document.title='余韻 ｜ '+(demo==='finalists'?'水鏡と月蝕':'新作'+studio.length+'作品')
  const nav=document.createElement('nav')
  nav.id='compare'
  nav.setAttribute('aria-label','展示の切り替え')
  function link(href,label){
    const a=document.createElement('a')
    a.href=href
    a.textContent=label
    nav.append(a)
  }
  link('?demo=ensemble','全'+layout.length+'作品を見る')
  if(demo==='studio')link('?demo=finalists','水鏡と月蝕')
  else link('?demo=studio','新作'+studio.length+'作品')
  document.body.append(nav)
}
const solo=studies.find(s=>s.id===demo)
if(solo)document.title='余韻 ｜ '+solo.title
const demos={studio:layout.slice(-studio.length),ensemble:layout,
  finalists:[{type:'mirror',delay:0},{type:'eclipse',delay:.4}],
  sketches:sketches.map(({id})=>({type:id})),
  pair:[{type:'aureole'},{type:'aureole'}],
  material:['rim','drop','crack','ferro','forge','chain'].map(type=>({type}))}
const placements=solo?[{type:solo.id}]:demos[demo]??layout
document.body.classList.toggle('ensemble',placements===layout)

// The model download dominates loading, so it counts for several works.
const loader=$('#loader')
const MODEL=placements.some(p=>p.type==='aureole')?8:0
let ready=0,model=0
function progress(){
  const p=Math.min(1,(ready+MODEL*model)/(placements.length+MODEL))
  loader.style.setProperty('--p',p)
  $('#loader .trace').style.strokeDashoffset=1-p
}
progress()

async function start(){
  const {renderer,scene,camera,composer,govern}=createStage(canvas)
  const autoplay=!matchMedia('(prefers-reduced-motion: reduce)').matches
  const ensemble=placements===layout
  const sound=createSound()
  const items=await Promise.all(placements.map(async ({type,delay},i)=>{
    const def=mechanisms.find(m=>m.id===type)
    if(!def)throw new Error('Unknown mechanism: '+type)
    const {create}=await def.load()
    const mechanism=await create({progress:f=>{model=Math.max(model,f);progress()}})
    ready++
    progress()
    scene.add(mechanism.root)
    const voice=sound.voice(type)
    return {def,mechanism,voice,motion:createMotion(mechanism,autoplay&&!ensemble,delay??i*.7,voice)}
  }))
  $('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()

  const slider=$('#q'), button=$('#play')
  const advance=$('#advance')
  const playAll=$('#playAll')
  let active
  const updateScene=setupSettings(items)
  function syncPlay(){
    playAll.hidden=items.every(item=>item.motion.auto)
    if(!active)return
    const auto=active.motion.auto
    button.innerHTML='<svg viewBox="0 0 24 24" style="fill:currentColor">'+(auto?'<path d="M6 5h3v14H6zM15 5h3v14h-3z"/>':'<path d="M7 4l12 8-12 8z"/>')+'</svg>'
    button.title=auto?'一時停止':'再生'
    button.setAttribute('aria-label',button.title)
  }
  function select(item){
    active=item
    $('#chooseWork b').textContent=item?.def.title??'作品一覧'
    $('#chooseWork small').textContent=item?.def.english??''
    document.body.classList.toggle('overview',!item)
    if(!item)return syncPlay()
    $('#index').textContent=item.def.english
    $('h1').textContent=item.def.title
    slider.hidden=!!item.motion.advance
    advance.hidden=!item.motion.advance
    advance.textContent=item.mechanism.action??'押す'
    $('label[for=q]').textContent=item.mechanism.label??'圧縮'
    $('#gesture').textContent=item.mechanism.gesture??(item.mechanism.axis==='x'?'右に引いて離す':item.mechanism.axis==='up'?'上に引いて離す':'下に押して離す')
    syncPlay()
  }
  // Keep the twenty-work overview still until a work is selected or played.
  // Selecting a mesh on the canvas does not change the gallery camera.
  let focused=null,playTogether=false,dirty=true
  const visited=new Set()
  function focusWork(item){
    focused=item
    dirty=true
    if(ensemble&&item&&!visited.has(item)){
      visited.add(item)
      if(autoplay&&!item.motion.auto)item.motion.toggle()
    }
    select(item)
  }
  const gallery=createGallery(items,camera,focusWork,demo==='ensemble'||demo==='finalists')
  const invalidate=()=>{dirty=true}
  window.addEventListener('resize',invalidate)
  canvas.addEventListener('webglcontextrestored',invalidate)
  for(const event of ['input','click'])document.addEventListener(event,invalidate,true)
  $('#focus').onclick=()=>gallery.show(active)
  $('#prev').onclick=()=>gallery.step(-1,active)
  $('#next').onclick=()=>gallery.step(1,active)
  playAll.onclick=()=>{
    playTogether=true
    drag=null
    let delay=0
    for(const {motion} of items){
      if(motion.auto)continue
      motion.toggle(delay)
      delay+=.15
    }
    syncPlay()
  }
  button.onclick=()=>{active.motion.toggle(); syncPlay()}
  advance.onclick=()=>{active.motion.advance();syncPlay()}
  slider.oninput=()=>{active.motion.press(Number(slider.value)/100);syncPlay()}
  slider.onchange=slider.onpointerup=slider.onpointercancel=()=>active.motion.release()

  const ray=new T.Raycaster()
  let drag
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary)return
    ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera)
    let nearest=Infinity,hit,contact
    for(const item of items){
      if(!item.mechanism.root.visible)continue
      const [point]=ray.intersectObject(item.mechanism.pressTarget)
      if(point && point.distance<nearest){nearest=point.distance;hit=item;contact=point.point}
    }
    if(hit){
      visited.add(hit)
      select(hit)
      hit.mechanism.contact?.(contact)
      if(hit.motion.radial){
        // Track the finger's distance from the ring's centre on screen.
        const centre=hit.mechanism.root.localToWorld(hit.mechanism.pivot.clone()).project(camera)
        const cx=(centre.x+1)*innerWidth/2,cy=(1-centre.y)*innerHeight/2
        drag={id:e.pointerId,radial:hit.motion,cx,cy,r0:Math.hypot(e.clientX-cx,e.clientY-cy),
          units:2*nearest*Math.tan(camera.fov*Math.PI/360)/innerHeight}
        canvas.setPointerCapture(e.pointerId)
        syncPlay()
        return
      }
      if(hit.motion.spin){
        // Track the finger's angle around the top's centre on screen.
        const centre=hit.mechanism.root.localToWorld(hit.mechanism.pivot.clone()).project(camera)
        const cx=(centre.x+1)*innerWidth/2,cy=(1-centre.y)*innerHeight/2
        drag={id:e.pointerId,spin:hit.motion,cx,cy,angle:Math.atan2(e.clientY-cy,e.clientX-cx)}
        canvas.setPointerCapture(e.pointerId)
        hit.motion.spin(0)
        syncPlay()
        return
      }
      if(hit.motion.trace){
        drag={id:e.pointerId,trace:hit.motion.trace,end:hit.motion.end,target:hit.mechanism.pressTarget}
        canvas.setPointerCapture(e.pointerId)
        drag.trace(contact)
        syncPlay()
        return
      }
      if(hit.motion.advance){
        hit.motion.advance()
        syncPlay()
        return
      }
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,active:false,motion:hit.motion,horizontal:hit.mechanism.axis==='x',upward:hit.mechanism.axis==='up',sweep:hit.mechanism.sweep}
      drag.aim=hit.mechanism.aim
      drag.reach=hit.mechanism.reach
      drag.tap=hit.mechanism.tap
      drag.units=2*nearest*Math.tan(camera.fov*Math.PI/360)/innerHeight
      canvas.setPointerCapture(e.pointerId)
    }
  },true)
  canvas.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    if(drag.radial){
      // About a third of a unit outward opens it fully; inward closes it.
      drag.radial.radial((Math.hypot(e.clientX-drag.cx,e.clientY-drag.cy)-drag.r0)*drag.units/.3)
      return
    }
    if(drag.spin){
      const angle=Math.atan2(e.clientY-drag.cy,e.clientX-drag.cx)
      // Screen y points down, so a clockwise stroke on screen is a positive angle.
      const delta=Math.atan2(Math.sin(angle-drag.angle),Math.cos(angle-drag.angle))
      drag.angle=angle
      drag.spin.spin(delta)
      return
    }
    if(drag.trace){
      ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera)
      const [hit]=ray.intersectObject(drag.target)
      if(hit)drag.trace(hit.point)
      return
    }
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.active){
      if(Math.hypot(dx,dy)<5)return
      if(!drag.aim && Math.abs(drag.horizontal?dx:dy)<5)return
      drag.active=true
      drag.start=drag.motion.q
    }
    if(drag.sweep){
      const scale=drag.units/(drag.reach??.85)
      drag.sweep(Math.sign(dx)||1)
      drag.motion.press(Math.abs(dx)*scale,Math.abs(dx-(drag.dx??0))*scale)
      drag.dx=dx
      syncPlay()
      return
    }
    if(drag.aim){
      drag.aim(new T.Vector3(dx,-dy,0).normalize().applyQuaternion(camera.quaternion))
      const scale=drag.units/.46
      drag.motion.press(Math.hypot(dx,dy)*scale,Math.hypot(dx-(drag.dx??0),dy-(drag.dy??0))*scale)
      drag.dx=dx
      drag.dy=dy
      syncPlay()
      return
    }
    const delta=drag.horizontal?dx:drag.upward?-dy:dy
    drag.motion.press(drag.start+delta*drag.units/(drag.horizontal ? .72 : .8))
    if(button.title==='一時停止')syncPlay()
  },true)
  function lift(e){
    if(drag?.id!==e.pointerId)return
    if(drag.radial){
      drag.radial.release()
      drag=null
      syncPlay()
      return
    }
    if(drag.spin){
      drag.spin.release()
      drag=null
      syncPlay()
      return
    }
    if(drag.trace){
      drag.end?.()
      drag=null
      syncPlay()
      return
    }
    if((drag.aim||drag.tap) && !drag.active && e.type==='pointerup'){
      drag.motion.press(.84)
      syncPlay()
      drag.active=true
    }
    if(drag.active)drag.motion.release()
    drag=null
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,lift,true)
  const clock=new T.Clock()
  let shown=false
  renderer.setAnimationLoop(()=>{
    const elapsed=clock.getDelta()
    const wasDirty=dirty
    dirty=false
    const fading=updateScene(Math.min(.1,elapsed))
    const still=ensemble&&!focused&&!playTogether
    sound.tick()
    if(still&&!active&&!wasDirty&&!fading&&!gallery.moving&&shown)return
    govern(still&&!active?0:elapsed)
    const dt=Math.min(.05,elapsed)
    for(const item of items){
      const running=!still||item===active
      if(item.voice)item.voice.audible=running&&item.mechanism.root.visible
      if(running)item.motion.tick(dt)
      else if(!shown||wasDirty||fading)item.motion.tick(0)
    }
    const percent=T.MathUtils.clamp((active?.motion.q??0)*100,0,100)
    slider.value=percent
    slider.style.setProperty('--p',percent+'%')
    $('output[for=q]').value=active?.motion.steps?active.motion.charge+' / '+active.motion.steps:Math.round(percent)+'%'
    if(active?.motion.advance)advance.disabled=!!active.motion.locked
    gallery.tick(dt)
    composer.setOverviewPlayback(!focused&&!gallery.moving&&(playTogether||!ensemble))
    composer.render(elapsed)
    if(!shown){
      shown=true
      $('#status').textContent=''
      requestAnimationFrame(()=>loader.classList.add('done'))
    }
  })
}
start().catch(err=>{
  console.error(err)
  loader.classList.add('error')
  $('#status').textContent='読み込みに失敗しました。'+err.message
})


