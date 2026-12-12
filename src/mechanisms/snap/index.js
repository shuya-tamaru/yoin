import * as T from 'three'
import { canvasCloth } from '../../materials/canvasCloth.js'
import { createTrail } from '../../particles/trail.js'
import { decayScale } from '../../core/motion.js'

const folds=10, cols=folds*12, rows=56
const length=1.075, foot=.176
const smooth=T.MathUtils.smoothstep

// Bend at the free edge, in radians, and how much of it gathers toward the tip.
const reach=2.15, whip=1.45
// Damped recoil with zero initial speed. The bend reaches the free edge last.
function response(t,rebound){
  if(t<=0)return 1
  const decay=3.3*decayScale(rebound)
  const swing=Math.exp(-decay*t)*(Math.cos(16*t)+decay/16*Math.sin(16*t))
  const settle=(1+20*t)*Math.exp(-20*t)
  return T.MathUtils.lerp(settle,swing,Math.min(1,rebound))
}

export function create(){
  const root=new T.Group()
  const gold=new T.MeshStandardMaterial({color:0xe8b284,roughness:.23,metalness:.91})
  const bronze=new T.MeshStandardMaterial({color:0x706253,roughness:.43,metalness:.52})
  function turn(bottom,top,y,height,material){
    const part=new T.Mesh(new T.CylinderGeometry(top,bottom,height,96),material)
    part.position.y=y+height/2
    root.add(part)
  }
  turn(.56,.56,-.047,.047,bronze)
  turn(.561,.561,-.042,.003,gold)
  turn(.17,.115,0,.035,gold)
  turn(.115,.082,.035,.092,bronze)
  turn(.084,.106,.127,.052,gold)
  turn(.107,.107,.17,.01,bronze)

  const geometry=new T.PlaneGeometry(1,1,cols,rows)
  const pos=geometry.attributes.position
  pos.setUsage(T.DynamicDrawUsage)
  const energy={value:0},flash={value:0}
  const fan=new T.Mesh(geometry,canvasCloth(energy,null,folds,{flash}))
  root.add(fan)
  const outlets=Array.from({length:folds+1},(_,i)=>{
    const origin=new T.Vector3(),direction=new T.Vector3()
    const emit=createTrail(root,origin,direction,.022,960)
    return {origin,direction,emit,index:i*cols/folds,spread:i/folds-.5}
  })

  let side=1, start=-10, force=0, previousTime=0
  // While held, each row trails the one below it, so a swing whips the tip.
  const follow=new Float32Array(rows+1)
  function sweep(sign){side=sign}
  function grab(){force=0}
  function release(q,time){
    start=time
    force=Math.max(0,q)
  }
  const tilt=new Float32Array(rows+1)
  function update(q,time,drive=0,rebound=1){
    const age=time-start
    const dt=Math.max(0,time-previousTime)
    previousTime=time
    const ringing=force>0 && age<2.8
    const power=ringing?force*(1-smooth(age,2.3,2.8)):0
    const held=ringing?0:Math.max(0,q)
    const peak=power*Math.exp(-(((age-.18)/.05)**2))
    flash.value=1.6*peak+.34*drive
    energy.value=held+3.4*peak+1.6*drive
    const idle=.032*Math.sin(2.1*time)
    for(let j=1;j<=rows;j++){
      const h=(j-.5)/rows
      follow[j]+=(held-follow[j])*(1-Math.exp(-dt/(.012+.085*h*h)))
      if(ringing)follow[j]=0
      const bend=follow[j]+power*response(age-.12*h*h,rebound)
      tilt[j]=h*idle+reach*side*bend*h**whip
    }

    // Integrate each pleat from its fixed socket, keeping strip length constant.
    // The fan gathers under tension and opens as it passes through vertical.
    const opening=.45-.20*Math.min(1,Math.abs(tilt[rows])/reach)+.16*peak
    for(let i=0;i<=cols;i++){
      const s=2*i/cols-1
      const crease=Math.asin(.995*Math.cos(i*folds*2*Math.PI/cols))/1.47
      const step=length/rows
      let x=s*.073,y=foot
      for(let j=0;j<=rows;j++){
        const h=j/rows
        if(j){
          const angle=tilt[j]+s*opening
          x+=step*Math.sin(angle)
          y+=step*Math.cos(angle)
        }
        const z=(.017+.035*h)*crease+.095*h*(1-s*s)
          +.014*h*h*Math.sin(2.4*time+3*s)
        pos.setXYZ((rows-j)*(cols+1)+i,x,y,z)
      }
    }
    pos.needsUpdate=true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()

    // A single impulse across the whole moving edge near maximum return speed.
    const pulse=power*(smooth(age,.13,.24)-smooth(age-dt,.13,.24))
    const manual=drive*dt*.28
    for(const o of outlets){
      o.origin.fromBufferAttribute(pos,o.index)
      const sign=pulse>0?-side:side
      o.direction.set(1.26*sign,.31-sign*.94*o.spread,.15)
      o.emit(time,.85*pulse+manual,Math.min(1,drive+(pulse>0?1.4*power:0)))
    }
  }
  update(0,0)
  return {root,pressTarget:fan,axis:'x',sweep,grab,release,update,focusWidth:2.5,reach:.6,
    label:'しなり',gesture:'左右どちらかに引いて離す'}
}
