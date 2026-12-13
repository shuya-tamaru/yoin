import * as T from 'three'
import { createWorkPicker } from './workPicker.js'

// Maximize the scale of evenly spaced plinths, centering any incomplete row.
export function arrange(count,aspect){
  let best
  for(let cols=1;cols<=count;cols++){
    if(count===9 && aspect>=.85 && cols!==3)continue
    const rows=Math.ceil(count/cols)
    const width=1.76+(cols-1)*1.98
    const height=1.82+(rows-1)*1.94
    const span=Math.max(width/aspect,height)
    if(best && span>=best.span)continue
    const positions=[]
    const sizes=count===20&&rows===3?[7,6,7]:null
    for(let row=0;row<rows;row++){
      const size=sizes?.[row]??(Math.floor(count/rows)+Number(row<count%rows))
      for(let i=0;i<size;i++)positions.push([(i-(size-1)/2)*1.98,((rows-1)/2-row)*1.94,0])
    }
    best={span,positions}
  }
  return best
}

// On wide screens the rows step back like tiers in a hall, and each row bows
// gently away from the viewer, its ends turned toward the centre.
export const TIER={depth:1.7,lift:-.42,curve:.05,view:.34,zoom:1.08}
export function stage(positions){
  const levels=[...new Set(positions.map(p=>p[1]))].sort((a,b)=>a-b)
  return positions.map(([x,y])=>{
    const tier=levels.indexOf(y)
    return {position:[x,y+tier*TIER.lift,-tier*TIER.depth-TIER.curve*x*x],turn:-Math.atan(2*TIER.curve*x)}
  })
}

export function createGallery(items,camera,select,overview=false){
  const aim=new T.Vector3()
  const nav=document.querySelector('#views')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let focused=null, flight
  const picker=createWorkPicker(items,show)
  const buttons=[null,...items].map((item,i)=>{
    const button=document.createElement('button')
    if(item){
      const number=String(i).padStart(2,'0')
      const name=document.createElement('span')
      name.textContent='  '+item.def.title
      button.append(number,name)
      button.title=item.def.title
      button.setAttribute('aria-label',number+' '+item.def.title)
    }else button.textContent='全体'
    button.onclick=()=>show(item)
    nav.append(button)
    return button
  })
  function show(item,animate=true,direction=0){
    const previous=focused
    const swap=previous && item && previous!==item
    focused=item
    document.querySelector('#focus').hidden=!!item
    if(animate)select(item)
    const index=item?items.indexOf(item)+1:0
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
    picker.select(index)
    if(nav.offsetWidth)buttons[index].scrollIntoView({block:'nearest',inline:'nearest'})
    const compact=innerWidth<920 && innerHeight>520
    const twenty=items.length===20&&!item
    const short=(overview||twenty)&&innerHeight<=520
    const padding=compact?272:short?122:172
    const usable=Math.max(short ? .26 : .46,1-padding/innerHeight)
    const grid=arrange(items.length,camera.aspect/usable)
    // In a very wide strip the bowed edges of a ten-column tier rise
    // into the toolbar. A flat stage keeps the whole row readable.
    const tiers=innerWidth>=920&&camera.aspect/usable<3.48
    const placed=tiers?stage(grid.positions):grid.positions.map(position=>({position,turn:0}))
    items.forEach((entry,i)=>{
      entry.mechanism.root.position.fromArray(placed[i].position)
      // Exhibits face the camera squarely once one is in focus.
      entry.mechanism.root.rotation.y=item?0:placed[i].turn
      entry.mechanism.root.visible=!item||entry===item
    })
    const shell=item?.def.id==='volute'
    const width=item?.mechanism.focusWidth??(shell?2.65:1.8)
    // Taller tiered arrangements bring the centre of the front row closer
    // to the controls. Leave room for its plinths and the outermost swings.
    const margin=twenty?(tiers?1.144:1.05):(tiers?TIER.zoom:1)
    const span=item?Math.max(1.79/usable,width/camera.aspect):grid.span/usable*margin
    const distance=span/(2*Math.tan(camera.fov*Math.PI/360))+.38
    camera.far=Math.max(40,distance*2+20)
    camera.updateProjectionMatrix()
    const target=item?item.mechanism.root.position.clone():new T.Vector3()
    // Aim the overview at the middle of the tiers rather than the front row.
    if(!item&&tiers)for(const {position} of placed)target.add(new T.Vector3(...position).divideScalar(placed.length))
    target.y+=twenty&&tiers ? .35 : .64
    if(shell)target.x+=.44
    const end=target.clone().addScaledVector(new T.Vector3(0,!item&&tiers?TIER.view:.19,.982).normalize(),distance)
    let outgoing
    if(swap && direction && animate && !reduced.matches){
      // Slide like a carousel: park the previous exhibit beside the new one and pan across.
      const prevWidth=previous.mechanism.focusWidth??(previous.def.id==='volute'?2.65:1.8)
      const shift=-direction*(span*camera.aspect/2+Math.max(width,prevWidth)/2+.1)
      previous.mechanism.root.position.copy(item.mechanism.root.position).x+=shift
      previous.mechanism.root.visible=true
      outgoing=previous
      aim.copy(target).x+=shift
      camera.position.copy(end).x+=shift
    }else if(swap){
      // When swapping isolated exhibits, start just outside the new framing.
      aim.copy(target)
      camera.position.copy(end).lerp(target,-.16)
    }
    flight={from:camera.position.clone(),origin:aim.clone(),end,target,t:0,outgoing}
    if(!animate||reduced.matches)tick(1)
  }
  function tick(dt){
    if(flight){
      const f=flight
      f.t=Math.min(1,f.t+dt/.52)
      const s=T.MathUtils.smootherstep(f.t,0,1)
      aim.lerpVectors(f.origin,f.target,s)
      camera.position.lerpVectors(f.from,f.end,s)
      camera.lookAt(aim)
      if(f.t===1){
        if(f.outgoing && f.outgoing!==focused)f.outgoing.mechanism.root.visible=false
        flight=null
      }
    }
  }
  window.addEventListener('resize',()=>show(focused,false))
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!picker.open)show(null)})
  document.querySelector('#reset').onclick=()=>show(null)
  // Step through exhibits in order, wrapping at both ends.
  function step(direction,from=focused){
    const index=items.indexOf(from)
    const next=index<0?(direction>0?0:items.length-1):(index+direction+items.length)%items.length
    show(items[next],true,direction)
  }
  // Phones open on the first exhibit; larger screens on the whole gallery.
  const first=!overview&&(items.length===1||matchMedia('(max-width:919px)').matches)?items[0]:null
  select(first)
  show(first,false)
  return {show,step,tick,get moving(){return !!flight}}
}
