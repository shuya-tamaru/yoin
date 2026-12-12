// Preserve the original curve through 200%, then ease off so the spring settles.
export function decayScale(rebound){
  return rebound>2 ? 1/(2+.5*(rebound-2)) : 2**Math.min(0,1-rebound)
}

export function createMotion(mechanism,auto=true,delay=0,voice){
  if(mechanism.createMotion)return mechanism.createMotion(auto,delay,voice)
  const {stiffness=115,damping:base=14}=mechanism.spring??{}
  const critical=2*Math.sqrt(stiffness)
  let rebound=1,damping=base
  let phase=-delay, q=0, velocity=0, time=0, held=false
  let movement=0, drive=0
  function release(){
    if(!held)return
    held=false
    velocity=-.001
    mechanism.release(q,time)
    voice?.release(q,rebound)
  }
  return {
    get q(){return q},
    set rebound(value){
      rebound=Math.max(0,Math.min(4,value))
      // Critical damping at zero, original response at 100%, longer decay above.
      damping=rebound<=1 ? critical+(base-critical)*rebound : base*decayScale(rebound)
    },
    get auto(){return auto},
    toggle(delaySeconds=0){
      if(!auto){
        phase=Math.acos(1-2*Math.max(0,Math.min(q,1)))/Math.PI*1.2+1.65
        if(q===0)phase-=delaySeconds
      }
      auto=!auto
      held=false
      velocity=0
    },
    press(value,distance){
      if(!held)mechanism.grab?.()
      auto=false
      held=true
      velocity=0
      const next=Math.max(0,Math.min(1,value))
      const travel=distance??Math.abs(next-q)
      movement+=travel
      if(travel>0)voice?.drag(next,travel)
      q=next
    },
    release,
    tick(dt){
      time+=dt
      if(auto){
        const prev=phase
        phase=(phase+dt)%4.5
        if(phase>=1.65 && phase<3.1){
          velocity=0
          q=.5-.5*Math.cos(Math.PI*Math.min(1,(phase-1.65)/1.2))
        }
        if(prev<3.1 && phase>=3.1){mechanism.release(1,time); voice?.release(1,rebound,true); velocity=-.001}
      }
      if(!held && velocity!==0){
        for(let i=0;i<8;i++){
          velocity+=(-stiffness*q-damping*velocity)*dt/8
          q+=velocity*dt/8
        }
        if(Math.abs(q)+Math.abs(velocity)<.001){velocity=0;q=0}
      }
      drive=Math.min(1,drive*Math.exp(-dt*12)+movement*5)
      mechanism.update(q,time,drive,rebound,held?voice?.click:undefined)
      mechanism.trail?.(time,movement,drive)
      movement=0
    }
  }
}
