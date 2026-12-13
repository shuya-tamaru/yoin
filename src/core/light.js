import * as T from 'three'

export const light={
  lightTint:{value:new T.Color('#ff9d38')},
  lightPower:{value:1}
}
export const lightGLSL='uniform vec3 lightTint; uniform float lightPower;\n'
export let density=1
export const moonlight={value:0}

// The top half of the control eases into a ceiling. A white source has
// more luminance than an amber one even at identical peak RGB values.
export function emission(percent,tint){
  const x=T.MathUtils.clamp(percent/100,0,2.5)
  const intensity=x<=1 ? .88*x : .88+.64*(1-Math.exp(-1.375*(x-1)))
  const luminance=.2126*tint.r+.7152*tint.g+.0722*tint.b
  return intensity*Math.sqrt(.46/Math.max(.46,luminance))
}

export function setupSettings(items){
  const panel=document.querySelector('#settings')
  const toggle=document.querySelector('#settingsToggle')
  const {amount,power,tint,rebound}=panel.elements
  const scenes=document.querySelectorAll('#scenes button')
  const target=new T.Color(),source=new T.Color()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let fade=1,start=0,night=0
  function step(dt){
    fade=Math.min(1,fade+dt/.75)
    const t=T.MathUtils.smootherstep(fade,0,1)
    light.lightTint.value.lerpColors(source,target,t)
    light.lightPower.value=emission(power.value,light.lightTint.value)
    moonlight.value=T.MathUtils.lerp(start,night,t)
  }
  function update(){
    target.set(tint.value)
    night=Number(tint.value==='#ffffff')
    for(const button of scenes)button.setAttribute('aria-pressed',String(button.dataset.tint===tint.value))
    document.body.classList.toggle('moonlight',!!night)
    step(0)
    for(const {motion} of items)motion.rebound=rebound.value/100
    for(const input of [rebound,amount,power]){
      input.style.setProperty('--p',100*input.value/input.max+'%')
      panel.querySelector('output[for='+input.id+']').value=input.value+'%'
    }
    panel.querySelector('output[for=tint]').value=tint.value.toUpperCase()
    for(const {mechanism} of items)mechanism.root.traverse(obj=>{
      if(obj.isPoints && obj.userData.burstSize){
        obj.geometry.setDrawRange(0,Math.round(obj.userData.burstSize*amount.value/100))
      }
    })
    density=amount.value/100
  }
  for(const button of scenes)button.onclick=()=>{
    source.copy(light.lightTint.value)
    start=moonlight.value
    fade=reduced.matches?1:0
    tint.value=button.dataset.tint
    update()
  }
  function open(value){
    panel.hidden=!value
    toggle.setAttribute('aria-expanded',String(value))
  }
  toggle.onclick=()=>open(panel.hidden)
  panel.querySelector('#randomTint').onclick=()=>{
    // Keep the light bright and skip hues close to the current one.
    const hue=light.lightTint.value.getHSL({},T.SRGBColorSpace).h
    const next=new T.Color().setHSL((hue+.16+.68*Math.random())%1,.92,.63,T.SRGBColorSpace)
    tint.value='#'+next.getHexString()
    fade=1
    update()
  }
  panel.oninput=e=>{if(e.target===tint)fade=1;update()}
  panel.onreset=()=>requestAnimationFrame(()=>{fade=1;update()})
  panel.onsubmit=e=>e.preventDefault()
  document.addEventListener('pointerdown',e=>{
    if(!panel.contains(e.target)&&!toggle.contains(e.target))open(false)
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!panel.hidden){
      open(false)
      toggle.focus()
      e.stopPropagation()
    }
  })
  update()
  return dt=>{
    if(fade>=1)return false
    step(dt)
    return true
  }
}
