export const mechanisms = [
  {id:'aureole', title:'光球', english:'Aureole', load: () => import('./aureole/index.js')},
  {id:'volute', title:'巻貝', english:'Volute', load: () => import('./volute/index.js')},
  {id:'resonance', title:'共鳴', english:'Resonance', load: () => import('./resonance/index.js')},
  {id:'zephyr', title:'風幕', english:'Zephyr', load: () => import('./zephyr/index.js')},
  {id:'snap', title:'張り扇', english:'Snap', load: () => import('./snap/index.js')},
  {id:'kresling', title:'折り筒', english:'Kresling', load: () => import('./kresling/index.js')},
  {id:'latch', title:'蓄光', english:'Latch', load: () => import('./latch/index.js')},
  {id:'cascade', title:'波紋', english:'Cascade', load: () => import('./cascade/index.js')},
  {id:'iris', title:'円環', english:'Iris', load: () => import('./iris/index.js')},
  {id:'facet', title:'結晶', english:'Facet', load: () => import('./facet/index.js')},
  {id:'gyre', title:'独楽', english:'Gyre', load: () => import('./gyre/index.js')},
  {id:'bellows', title:'蛇腹', english:'Bellows', load: () => import('./bellows/index.js')},
  // Glass and iron prototypes, shown only with ?demo=material.
  {id:'rim', title:'案A 鳴器', english:'Rim', load: () => import('./rim/index.js')},
  {id:'drop', title:'案B 雫', english:'Drop', load: () => import('./drop/index.js')},
  {id:'crack', title:'案C 罅', english:'Crack', load: () => import('./crack/index.js')},
  {id:'ferro', title:'案D 磁性流体', english:'Ferro', load: () => import('./ferro/index.js')},
  {id:'forge', title:'案E 鍛造', english:'Forge', load: () => import('./forge/index.js')},
  {id:'chain', title:'案F 鎖', english:'Chain', load: () => import('./chain/index.js')},
]

// Each entry creates an independently animated instance in the same scene.
export const layout = [
  {type:'aureole',delay:1.85},
  {type:'volute',delay:0},
  {type:'resonance',delay:.95},
  {type:'zephyr',delay:2.9},
  {type:'snap',delay:3.7},
  {type:'kresling',delay:.44},
  {type:'latch',delay:.3},
  {type:'cascade',delay:1.42},
  {type:'iris',delay:2.46},
  {type:'facet',delay:3.24},
  {type:'gyre',delay:1.1},
  {type:'bellows',delay:2.2},
]
