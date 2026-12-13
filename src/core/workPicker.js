// Line drawings echo the silhouettes in the gallery.
const paths={
  mirror:'M16 3C14 8 11 9 11 13A5 5 0 0 0 21 13C21 9 18 8 16 3ZM8 16C-2 17 0 23 16 23S34 17 24 16M3 20Q16 34 29 20M11 29H21',
  eclipse:'M29 16A13 13 0 1 1 3 16A13 13 0 1 1 29 16ZM12 4C3 13 9 28 24 26M23 8V14M20 11H26',
  cradle:'M4 5H28M7 5V18M13 5V18M19 5V18M25 5L30 13M5 28H27M7 18A3 3 0 1 1 6.99 18M13 18A3 3 0 1 1 12.99 18M19 18A3 3 0 1 1 18.99 18M28 13A3 3 0 1 1 27.99 13',
  flywheel:'M28 15A12 12 0 1 1 4 15A12 12 0 1 1 28 15ZM16 15Q25 11 21 4M16 15Q8 10 5 17M16 15Q16 24 25 23M11 29H21',
  furin:'M16 2V5M5 16C7 14 5 5 16 5S25 14 27 16ZM14 16A2 2 0 1 0 18 16M16 20L17 22L15 23L18 30L22 28L19 21L17 22',
  marbles:'M3 12Q5 23 16 23T29 12M3 12Q16 16 29 12M16 23V27M10 28H22M6 10A4 4 0 1 0 14 10A4 4 0 1 0 6 10M15 9A5 5 0 1 0 25 9A5 5 0 1 0 15 9M12 17A3 3 0 1 0 18 17A3 3 0 1 0 12 17',
  lyre:'M3 16C3 0 17 11 27 8C31 7 29 17 19 25S3 22 3 16ZM8 9V25M12 8V28M16 9V27M20 9V24M24 9V20',
  helix:'M4 6L19 3L28 7L13 10ZM4 11L15 14L28 11M5 16L18 19L27 15M4 20L20 23L28 19M4 24L17 29L28 24',
  chladni:'M4 4H28V28H4ZM4 16Q16 16 16 4Q16 16 28 16Q16 16 16 28Q16 16 4 16ZM7 7L25 25M7 25L25 7',
  wings:'M16 18Q8 16 2 5Q2 19 16 22Q7 22 5 15Q6 28 16 23Q26 28 27 15Q25 22 16 22Q30 19 30 5Q24 16 16 18ZM16 15V27',
  moire:'M29 16A13 13 0 1 1 3 16A13 13 0 1 1 29 16ZM3 16Q16 3 29 16Q16 29 3 16M16 3Q3 16 16 29Q29 16 16 3M7 7Q16 7 25 25Q7 16 7 7M25 7Q25 16 7 25Q16 7 25 7',
  twins:'M16 2L20 9L28 8L24 16L28 24L20 23L16 30L12 23L4 24L8 16L4 8L12 9ZM16 9L22 16L16 23L10 16Z',
  reeds:'M16 21C-5 21 7 0 16 15S34 21 22 15S10 3 16 3S21 21 16 21ZM7 25Q16 31 25 25',
  bamboo:'M4 4H28L4 28H28ZM9 4L21 28M21 4L9 28M4 4Q16 18 4 28M28 4Q16 18 28 28',
  china:'M16 16Q3 0 16 3T16 16Q32 3 29 16T16 16Q29 32 16 29T16 16Q0 29 3 16T16 16Z',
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
