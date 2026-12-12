// D major pentatonic. Each sculpture owns a register within the same chord.
const notes=[146.83,164.81,185,220,246.94,293.66,329.63,369.99,440,493.88]
const voices={aureole:0,volute:3,resonance:5,zephyr:7,snap:8,kresling:4,latch:2,cascade:6,zigzag:3,facet:7}

function instrument(ctx){
  const node=(source,dest)=>{source.connect(dest);return source}
  const gain=(value,dest)=>{
    const g=node(ctx.createGain(),dest)
    g.gain.value=value
    return g
  }
  const master=gain(0,ctx.destination)
  const limiter=node(ctx.createDynamicsCompressor(),master)
  limiter.threshold.value=-15
  limiter.ratio.value=5
  const bus=gain(1,limiter)
  const room=node(ctx.createConvolver(),gain(.34,limiter))
  const impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*3.6),ctx.sampleRate)
  for(let ch=0;ch<2;ch++){
    const data=impulse.getChannelData(ch)
    let low=0
    for(let i=0;i<data.length;i++){
      low=.76*low+.24*(Math.random()*2-1)
      data[i]=low*(1-i/data.length)**3
    }
  }
  room.buffer=impulse
  bus.connect(room)
  const air=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
  const samples=air.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1

  function osc(freq,dest,type='sine'){
    const o=node(ctx.createOscillator(),dest)
    o.type=type
    o.frequency.value=freq
    return o
  }
  function envelope(time,level,attack,tail,pan){
    const stereo=node(ctx.createStereoPanner(),bus)
    stereo.pan.value=pan
    const g=gain(0,stereo)
    g.gain.setValueAtTime(0,time)
    g.gain.linearRampToValueAtTime(level,time+attack)
    g.gain.exponentialRampToValueAtTime(.00001,time+attack+tail)
    return g
  }
  function note(time,hz,level,attack,tail,pan=0,bend=1){
    const o=osc(hz,envelope(time,level,attack,tail,pan))
    o.frequency.setValueAtTime(hz*bend,time)
    o.frequency.exponentialRampToValueAtTime(hz,time+attack+.085)
    o.start(time)
    o.stop(time+attack+tail+.01)
  }
  function breath(time,hz,level,attack,tail,pan=0){
    const filter=node(ctx.createBiquadFilter(),envelope(time,level,attack,tail,pan))
    filter.type='bandpass'
    filter.frequency.value=hz
    filter.Q.value=1.4
    const source=node(ctx.createBufferSource(),filter)
    source.buffer=air
    source.start(time)
    source.stop(time+attack+tail)
    return filter
  }

  // A slowly breathing chord and a sparse, repeating music-box phrase.
  const bed=gain(0,bus)
  bed.gain.setTargetAtTime(1,ctx.currentTime,1.7)
  for(const [i,f] of [73.42,146.83,220,293.66,329.63,440].entries()){
    const level=i<3?.026:.011
    const amp=gain(level,bed)
    osc(.047+i*.012,gain(level*.88,amp.gain)).start()
    osc(f,amp).start()
    osc(f+.21+i*.055,gain(.36,amp)).start()
  }
  let next=ctx.currentTime+2.5,step=0
  function score(){
    const now=ctx.currentTime
    if(next<now)next=now+.05
    if(now+.3<next)return
    const n=[5,8,7,3,4,6,5,1,3,8,9,7][step%12]
    note(next,notes[n],.048,.32,4.8,Math.sin(step)*.42)
    note(next,notes[n]*2,.009,.15,2.5)
    next+=[3.75,1.875,5.625,3.75][step++%4]
  }
  const glides=new Map()
  function drag(id,q,speed){
    const now=ctx.currentTime
    if(!glides.has(id)){
      const amp=gain(0,bus)
      const tone=osc(notes[voices[id]],amp)
      tone.start()
      glides.set(id,{tone,amp})
    }
    const glide=glides.get(id)
    const {amp,tone}=glide
    tone.frequency.setTargetAtTime(notes[voices[id]]*2**(q*5/12),now,.036)
    amp.gain.cancelScheduledValues(now)
    amp.gain.setTargetAtTime(.025+.083*Math.min(1,speed*14),now,.014)
    amp.gain.setTargetAtTime(0,now+.045,.085)
  }
  let last=-1
  function release(id,q,rebound,scale=1){
    const now=ctx.currentTime
    if(q<.015 || now-last<.045)return
    last=now
    const f=notes[voices[id]]
    const level=scale*Math.sqrt(q)*(.72+.23*rebound)
    const tail=.9+.6*rebound
    const burst={aureole:.2,volute:.115,resonance:.26,zephyr:0,snap:.135,kresling:.095,latch:.08,zigzag:.065,facet:.155}[id]
    const t=now+burst
    if(id==='aureole'){
      note(now,f*.5,.29*level,.028,tail,0,1.65)
      note(now,f,.19*level,.032,tail)
      breath(now,680,.38*level,.1,.75)
    }else if(id==='volute'){
      // Open the air jet with the mouth flash, then let it fall in pitch.
      const jet=breath(now,420,.69*level,t-now,.83,.22)
      jet.frequency.setValueAtTime(420,now)
      jet.frequency.exponentialRampToValueAtTime(1750+950*q,t)
      jet.frequency.exponentialRampToValueAtTime(580,t+.34)
      note(t-.012,f*.5,.27*level,.012,.54,.08,1.84)
      for(const k of [1,2,3])note(now,k*f,.27*level/(k*k),t-now,tail,.1,.74)
      breath(t+.032,3600,.23*level,.028,.74,.44)
    }else if(id==='resonance'){
      for(let i=0;i<3;i++)note(now+i*.27,f*(i===1?1.5:1),.22*level*.53**i,.008,.86,-.14+i*.14,i===1?1.6:.56)
    }else if(id==='facet'){
      note(now,f*.5,.11*level,.025,.56,0,.84)
      for(const [i,k] of [1,1.5,2,3.01,4.02].entries()){
        note(t+i*.021,f*k,.135*level/(1+i*.68),.005,tail*1.48,Math.sin(i*4)*.5)
      }
      breath(t+.3,3700,.16*level,.002,.12)
    }else if(id==='zigzag'){
      for(let i=0;i<5;i++){
        const hit=t+i*.052
        const pitch=notes[8-i]
        note(hit,pitch,.122*level,.002,.24+.074*i,0,1.08)
        note(hit,pitch*2.71,.052*level,.001,.15)
        breath(hit,3400,.19*level,.002,.065)
      }
      note(t+.208,f*.5,.16*level,.012,tail)
    }else if(id==='latch'){
      note(now,f*.5,.28*level,.01,tail,0,.53)
      breath(now,950,.36*level,.045,.52)
      for(let i=0;i<4;i++)note(t+.032*i,notes[3+2*i],.105*level,.006,tail,-.3+i*.2)
    }else if(id==='kresling'){
      note(t,f,.21*level,.003,tail*.48,0,1.17)
      note(t,f*2.98,.08*level,.002,.22)
      breath(t,1400,.22*level,.002,.15)
    }else if(id==='zephyr'){
      breath(now,1800,.23*level,.18,.8)
      for(let i=0;i<5;i++)note(now+i*.18,notes[5+i]*2,.074*level,.012,tail,-.48+i*.24)
    }else{
      breath(t,2600,.56*level,.003,.20)
      note(t,f*.5,.215*level,.003,.29,0,1.94)
      note(t,2*f,.105*level,.006,tail)
    }
    for(let i=0;i<4;i++){
      const pitch=notes[(voices[id]+3*i)%10]*4
      note(t+i*.063,pitch,.046*level*.82**i,.008,.85+.17*i,(i-1.5)*.3)
    }
  }
  function click(index,scale=1){
    const now=ctx.currentTime
    note(now,notes[7-index],.17*scale,.002,.19,0,1.44)
    breath(now,1750,.23*scale,.002,.095)
  }
  function tile(index,pan,scale=1){
    const now=ctx.currentTime
    const f=notes[index%10]
    note(now,f*2,.092*scale,.002,.32,pan,1.035)
    note(now,f*5,.023*scale,.002,.085,pan)
    breath(now,3100,.13*scale,.001,.062)
  }
  return {master,score,drag,release,click,tile}
}

export function createSound(){
  const button=document.querySelector('#sound')
  const volume=document.querySelector('#volume')
  let ctx,synth,muted=true
  function sync(){
    const enabled=!!synth && !muted && Number(volume.value)>0
    button.setAttribute('aria-pressed',String(enabled))
    button.querySelector('span').textContent=enabled?'Sound On':'Sound Off'
    button.title=enabled?'消音する':'音を出す'
    button.setAttribute('aria-label',button.title)
    volume.style.setProperty('--p',volume.value+'%')
    document.querySelector('output[for=volume]').value=volume.value+'%'
    if(synth){
      const value=enabled&&!document.hidden?Number(volume.value)/100:0
      synth.master.gain.setTargetAtTime(value,ctx.currentTime,.024)
    }
  }
  button.disabled=!window.AudioContext
  button.onclick=()=>{
    button.classList.remove('hint')
    if(!muted){
      muted=true
      sync()
      return
    }
    if(!Number(volume.value))volume.value=volume.defaultValue
    if(!ctx){
      ctx=new AudioContext()
      synth=instrument(ctx)
    }
    muted=false
    sync()
    if(ctx.state!=='running')ctx.resume().catch(()=>{muted=true;sync()})
  }
  volume.oninput=()=>{
    if(!Number(volume.value))muted=true
    sync()
  }
  volume.form.addEventListener('reset',()=>requestAnimationFrame(sync))
  document.addEventListener('visibilitychange',sync)
  sync()
  // Every exhibit on screen sounds while it moves, whether by hand or on its own.
  // Automatic motions play a little softer so a full gallery stays calm.
  const AUTO=.62
  return {
    tick(){if(!muted&&!document.hidden)synth?.score()},
    voice(id){
      if(!(id in voices))return
      const voice={audible:true}
      const level=auto=>muted||!voice.audible?0:auto?AUTO:1
      return Object.assign(voice,{
        drag(q,distance){if(!muted)synth?.drag(id,q,distance)},
        click(index,auto=false){const s=level(auto);if(s)synth?.click(index,s)},
        tile(index,pan,auto=false){const s=level(auto);if(s)synth?.tile(index,pan,s)},
        release(q,rebound,auto=false){const s=level(auto);if(s)synth?.release(id,q,rebound,s)}
      })
    }
  }
}
