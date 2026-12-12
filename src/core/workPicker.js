// Line drawings echo the silhouettes in the gallery.
const paths={
  aureole:'M16 3a12 12 0 1 0 .01 0M15 3Q3 15 15 27M17 3Q29 15 17 27M11 29h10',
  volute:'M16 15c0-5-7-4-7 1 0 9 14 7 14-2C23 0 3 1 3 16c0 9 7 12 15 12h11V17h-5M26 17v11',
  resonance:'M5 10C9 2 20 1 26 9S27 27 18 28 0 22 5 10ZM6 13Q10 5 16 6M9 19q4 8 13 4',
  zephyr:'M4 7Q13 7 26 3C21 12 32 16 27 25Q16 29 5 29C10 20-1 16 4 7ZM11 6C6 15 17 19 12 28M19 5C14 14 25 18 20 27',
  snap:'M14 27 2 9Q16-3 30 9L18 27ZM15 27 9 5M16 27V3M17 27 23 5M12 29h8',
  kresling:'M5 4h22v24H5ZM5 4l11 8 11-8M5 12h22L16 20 5 12M5 20h22L16 28 5 20',
  latch:'M5 4h22v4H5ZM5 11h22v4H5ZM5 18h22v4H5ZM5 25h22v4H5Z',
  cascade:'M4 8l13-5 11 5v16l-12 5-12-5ZM4 8l12 5 12-5M16 13v16M10 11v15M22 11v15M4 16l12 5 12-5M10 6l12 5M10 11l12-6',
  iris:'M16 4l3 7 7-3-3 7 7 3-7 3 3 7-7-3-3 7-3-7-7 3 3-7-7-3 7-3-3-7 7 3ZM16 12a4 4 0 1 0 .01 0',
  facet:'M16 2 28 9v14l-12 7-12-7V9ZM16 2l-6 18h12L16 2ZM4 9h24L16 30 4 9ZM4 23l6-3M22 20l6 3',
  gyre:'M16 3v5M9 9h14l5 8-12 12L4 17ZM4 17h24M3 28q13 5 26 0',
  bellows:'M10 3h12M16 3v3M6 6h20L8 10h16L8 14h16L8 18h16L8 22h16L6 26h20M5 29h22'
}

export function createWorkPicker(items,show){
  const trigger=document.querySelector('#chooseWork')
  const dialog=document.querySelector('#workPicker')
  const list=dialog.querySelector('nav')
  const buttons=[null,...items].map(item=>{
    const button=document.createElement('button')
    if(item){
      const {id,title,english}=item.def
      button.innerHTML=`<svg aria-hidden="true" viewBox="0 0 32 32"><path d="${paths[id]??''}"/></svg>
        <span>${title}<small lang="en">${english}</small></span>`
    }else button.textContent='全体を表示'
    button.onclick=()=>{dialog.close();show(item)}
    list.append(button)
    return button
  })
  trigger.onclick=()=>dialog.showModal()
  dialog.querySelector('button').onclick=()=>dialog.close()
  dialog.onclick=e=>{
    if(e.target!==dialog)return
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
  }
  window.addEventListener('resize',()=>{
    if(dialog.open&&!trigger.offsetWidth)dialog.close()
  })
  return {
    get open(){return dialog.open},
    select(index){buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))}
  }
}
