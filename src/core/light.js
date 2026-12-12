import * as T from 'three'

export const light={
  lightTint:{value:new T.Color('#ff9d38')},
  lightPower:{value:1}
}
export const lightGLSL='uniform vec3 lightTint; uniform float lightPower;\n'
export let density=1

export function setupSettings(items){
  const panel=document.querySelector('#settings')
  const toggle=document.querySelector('#settingsToggle')
  const {amount,power,tint,rebound}=panel.elements
  function update(){
    light.lightTint.value.set(tint.value)
    light.lightPower.value=power.value/100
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
    update()
  }
  panel.oninput=update
  panel.onreset=()=>requestAnimationFrame(update)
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
}
