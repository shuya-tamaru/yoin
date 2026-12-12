// With ?taps in the URL, draw a glowing ring under each touch so screen recordings show the gesture.
export function setupTaps(){
  if(!new URLSearchParams(location.search).has('taps'))return
  const tint=document.querySelector('#tint')
  const live=new Map()
  const place=(ring,e)=>{ring.style.translate=`${e.clientX}px ${e.clientY}px`}
  const options={capture:true,passive:true}
  addEventListener('pointerdown',e=>{
    const ring=document.createElement('div')
    ring.className='tap'
    ring.style.setProperty('--c',tint?.value||'#ff9d38')
    place(ring,e)
    document.body.append(ring)
    live.set(e.pointerId,ring)
  },options)
  addEventListener('pointermove',e=>{
    const ring=live.get(e.pointerId)
    if(ring)place(ring,e)
  },options)
  function end(e){
    const ring=live.get(e.pointerId)
    if(!ring)return
    live.delete(e.pointerId)
    ring.classList.add('up')
    ring.addEventListener('animationend',()=>ring.remove(),{once:true})
  }
  for(const type of ['pointerup','pointercancel'])addEventListener(type,end,options)
}
