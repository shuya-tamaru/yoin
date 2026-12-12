// D major pentatonic. Each sculpture owns a register within the same chord.
const notes=[146.83,164.81,185,220,246.94,293.66,329.63,369.99,440,493.88]
const voices={aureole:0,volute:3,resonance:5,zephyr:7,snap:8,kresling:4,latch:2,cascade:6,iris:3,facet:7,gyre:9,bellows:1,rim:5,drop:8,crack:9,ferro:0,forge:2,chain:6}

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
    // Start somewhere new in the noise, so repeated cracks and rustles never match.
    source.start(time,Math.random()*.8)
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
    amp.gain.setTargetAtTime((.025+.083*Math.min(1,speed*14))*(handGain[id]??1),now,.014)
    amp.gain.setTargetAtTime(0,now+.045,.085)
    // Texture under the hand: cloth crumpling, or air drawn into the pleats.
    const motion=Math.min(1,speed*12)
    if(motion<.04 || now-(grains.get(id)??0)<.035)return
    grains.set(id,now)
    if(id==='aureole'){
      breath(now,900+1600*Math.random(),.5*motion,.003,.05+.04*Math.random(),Math.random()-.5)
      note(now,notes[voices[id]]*(.5-.12*q),.11*motion,.01,.16,0,1.08)
    }else if(id==='bellows'){
      const inhale=breath(now,360+900*q,.3*motion,.02,.1)
      inhale.Q.value=.8
    }
  }
  const handGain={aureole:2.2,bellows:1.5}
  const grains=new Map()
  let last=-1
  function release(id,q,rebound,scale=1){
    const now=ctx.currentTime
    if(q<.015 || now-last<.045)return
    last=now
    const f=notes[voices[id]]
    const level=scale*Math.sqrt(q)*(.72+.23*rebound)
    const tail=.9+.6*rebound
    const burst={aureole:.19,volute:.115,resonance:.26,zephyr:0,snap:.18,kresling:.04,latch:.08,iris:.14,facet:.155,gyre:0,bellows:.18}[id]
    const t=now+burst
    if(id==='aureole'){
      // A deep push of air as the crown lifts, the cloth drawing breath, then the pop.
      note(now,f*.25,.55*level,.012,.55,0,2.1)
      note(now,f*.5,.33*level,.028,tail,0,1.65)
      const inflow=breath(now,320,.75*level,.12,.5)
      inflow.frequency.setValueAtTime(320,now)
      inflow.frequency.exponentialRampToValueAtTime(1900,t)
      breath(t,3200,.58*level,.002,.08)
      note(t,f,.38*level,.004,tail,0,1.5)
      for(const [i,k] of [1.5,2,3].entries())note(t+.03*(i+1),f*k,.12*level/(1+i*.6),.006,tail*1.2,-.3+.3*i)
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
    }else if(id==='iris'){
      for(let i=0;i<5;i++){
        const hit=t+i*.052
        const pitch=notes[8-i]
        note(hit,pitch,.122*level,.002,.24+.074*i,0,1.08)
        note(hit,pitch*2.71,.052*level,.001,.15)
        breath(hit,3400,.19*level,.002,.065)
      }
      note(t+.208,f*.5,.16*level,.012,tail)
    }else if(id==='latch'){
      note(now,f*.25,.36*level,.006,.4,0,1.8)
      note(now,f*.5,.32*level,.01,tail,0,.53)
      breath(now,950,.46*level,.045,.52)
      for(let i=0;i<4;i++)note(t+.032*i,notes[3+2*i],.105*level,.006,tail,-.3+i*.2)
    }else if(id==='kresling'){
      // Paper creases letting go one after another, ending on one hard snap.
      let at=t
      for(let i=0;i<7;i++){
        crack(at,(.32+.05*i)*level,2600+4200*Math.random(),(Math.random()-.5)*.8)
        at+=.018+.03*Math.random()
      }
      crack(at+.03,.95*level,5200,0)
      note(at+.03,f*.5,.3*level,.002,.2,0,1.5)
      note(at+.03,f*2,.16*level,.003,tail*.9)
      note(at+.03,f*2.98,.07*level,.002,.35)
    }else if(id==='snap'){
      // Air rushes past the swinging edge, then the paper cracks open.
      const swish=breath(now,700,.42*level,t-now,.16,-.3)
      swish.frequency.setValueAtTime(700,now)
      swish.frequency.exponentialRampToValueAtTime(3200,t)
      breath(t,5200,.85*level,.001,.07,.25)
      breath(t+.004,2400,.6*level,.002,.24)
      note(t,f*.25,.3*level,.002,.22,0,2.2)
      note(t,f*.5,.2*level,.003,.34,0,1.94)
      note(t+.01,2*f,.11*level,.006,tail)
    }else if(id==='gyre'){
      // A struck bowl: detuned pairs beat slowly over inharmonic partials.
      for(const [k,ratio] of [1,2.76,5.4].entries()){
        for(const detune of [-.6,.6]){
          note(now,f*ratio+detune*(k+1),.1*level/(1+1.6*k),.004,tail*(2.3-.5*k),detune*.5)
        }
      }
      breath(now,4200,.12*level,.002,.08)
    }else if(id==='bellows'){
      // The exhale sweeps down through the paper, under a soft open fifth.
      const air=breath(now,1500,.85*level,t-now+.06,1.05)
      air.frequency.setValueAtTime(1500,now)
      air.frequency.exponentialRampToValueAtTime(360,t+.8)
      note(t,f*.5,.34*level,.03,.6,0,1.6)
      for(const [i,k] of [1,1.5,2,3].entries())note(t+.04*i,f*k,.24*level/(1+i*.5),.07,tail*1.4,-.3+.2*i)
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
  // A dry, bright transient: a crease or a catch giving way.
  function crack(time,level,hz,pan=0){
    const snap=breath(time,hz,level,.0008,.022+.02*Math.random(),pan)
    snap.Q.value=.7
    breath(time+.002,hz*.45,level*.45,.001,.04,pan)
  }
  function click(id,index,scale=1){
    const now=ctx.currentTime
    if(id==='kresling'){
      // Each tier folds with a crisp paper snap and a small knock.
      crack(now,.62*scale,4200+600*index,(index-1.5)*.25)
      note(now,notes[6-index]*2,.1*scale,.002,.12,0,1.3)
      note(now,notes[6-index]*.5,.14*scale,.003,.09,0,1.6)
    }else if(id==='latch'){
      // A weighted catch: a low thud, the pawl's click, and a ring that climbs per detent.
      const stage=3-index
      note(now,notes[2]*.5,.34*scale,.003,.16,0,2)
      crack(now+.004,.55*scale,3400,0)
      breath(now,520,.28*scale,.002,.07)
      note(now+.012,notes[3+2*stage]*2,.14*scale,.003,.42+.1*stage,(stage-1.5)*.25)
    }else{
      note(now,notes[7-index],.17*scale,.002,.19,0,1.44)
      breath(now,1750,.23*scale,.002,.095)
    }
  }
  function tile(index,pan,scale=1){
    const now=ctx.currentTime
    const f=notes[index%10]
    note(now,f*2,.092*scale,.002,.32,pan,1.035)
    note(now,f*5,.023*scale,.002,.085,pan)
    breath(now,3100,.13*scale,.001,.062)
  }
  // A sustained voice that follows a level every frame, such as a spinning top.
  const hums=new Map()
  function hum(key,id,level){
    const now=ctx.currentTime
    if(!hums.has(key)){
      if(level<=0)return
      const amp=gain(0,bus)
      const f=notes[voices[id]]
      const tones=[[1,-.7,.032],[1,.7,.032],[2.76,-1.1,.011],[2.76,1.1,.011]].map(([ratio,detune,share])=>{
        const tone=osc(f*ratio+detune,gain(share,amp))
        tone.start()
        return {tone,ratio,detune}
      })
      hums.set(key,{amp,tones,f})
    }
    const h=hums.get(key)
    // The pitch sags slightly as the top slows.
    for(const t of h.tones)t.tone.frequency.setTargetAtTime(h.f*t.ratio*(.985+.015*level)+t.detune,now,.1)
    h.amp.gain.setTargetAtTime(level*level,now,.08)
  }
  // One struck sound with its own strength, for the glass and iron prototypes.
  function hit(id,index,strength,scale=1){
    const now=ctx.currentTime
    const level=scale*Math.sqrt(strength)
    const f=notes[voices[id]]
    const jitter=()=>1+.004*(Math.random()-.5)
    const pan=()=>(Math.random()-.5)*.6
    const ring=(time,base,parts,level,p=0)=>{for(const [ratio,share,tail] of parts)note(time,base*ratio*jitter(),share*level,.0015,tail,p)}
    if(id==='drop'){
      if(index===0){
        // The neck parting: a thin, high tink.
        ring(now,f*4,[[1,.12,.8],[2.4,.05,.4],[5.1,.02,.2]],level)
        crack(now,.25*level,7000,0)
      }else{
        // The bead landing: a glassy clink, its pitch chosen from the scale.
        const g=notes[3+Math.floor(Math.random()*7)]*4
        const p=pan()
        ring(now,g,[[1,.2,1.4],[2.32,.08,.7],[4.25,.04,.35],[6.63,.02,.2]],level,p)
        breath(now,6500,.14*level,.0008,.018,p)
      }
    }else if(id==='crack'){
      if(index===0){
        // Splintering: dry, bright ticks with a glint of pitch.
        crack(now,.38*level,4800+3000*Math.random(),pan())
        if(Math.random()<.35)note(now,notes[5+Math.floor(Math.random()*5)]*4,.04*level,.001,.3,pan())
      }else if(index===1){
        // The whole pane rings once the flower is complete.
        ring(now,f*2,[[1,.16,2.6],[2.76,.07,1.5],[5.4,.035,.8],[8.93,.018,.4]],level)
      }else{
        // Healing: a soft descending shimmer.
        for(let k=0;k<5;k++)note(now+k*.09,notes[9-k]*4,.03*level,.02,.7,(k-2)*.2)
      }
    }else if(id==='ferro'){
      if(index===0){
        // Spikes rising: a rustle of small grains, low and dark.
        const g=breath(now,700+900*Math.random(),.22*level,.002,.03+.03*Math.random(),pan())
        g.Q.value=3
      }else{
        // The slump: a heavy slosh that sinks in pitch.
        const slosh=breath(now,900,.5*level,.02,.6)
        slosh.frequency.setValueAtTime(900,now)
        slosh.frequency.exponentialRampToValueAtTime(160,now+.5)
        note(now,f*.5,.3*level,.03,.7,0,1.5)
      }
    }else if(id==='forge'){
      // Hammer on hot iron: a thud, then the anvil's long, bright ring, and a hiss of sparks.
      note(now,f*.5,.4*level,.002,.22,0,1.8)
      crack(now,.55*level,2600,0)
      ring(now+.003,f*4,[[1,.13,2.2],[2.03,.06,1.6],[2.97,.05,1.1],[4.18,.03,.7]],level)
      breath(now+.02,5200,.12*level,.01,.5,pan())
    }else if(id==='chain'){
      if(index===0){
        // Links striking the bowl: a dull metal knock and a short ring.
        const p=pan()
        note(now,f*(1+Math.random()*.5),.16*level,.002,.12,p,1.4)
        ring(now,f*6*(1+.1*Math.random()),[[1,.05,.5],[2.7,.025,.3]],level,p)
        crack(now,.2*level,3000,p)
      }else{
        // Links against links: small, bright jingles.
        const p=pan()
        note(now,f*8*(1+.15*Math.random()),.045*level,.001,.12,p)
        crack(now,.16*level,6500,p)
      }
    }
  }
  // A sustained, slowly beating tone for each singing bowl.
  const songs=new Map()
  function sing(key,index,level){
    const now=ctx.currentTime
    if(!songs.has(key)){
      if(level<=0)return
      const amp=gain(0,bus)
      const f=notes[5+index*2]*2
      const tones=[[1,-.9,.05],[1,.9,.05],[2.71,.6,.012],[5.2,-.4,.004]].map(([ratio,detune,share])=>{
        const tone=osc(f*ratio+detune,gain(share,amp))
        tone.start()
        return tone
      })
      songs.set(key,{amp,tones})
    }
    songs.get(key).amp.gain.setTargetAtTime(level*level,now,.12)
  }
  return {master,score,drag,release,click,tile,hum,hit,sing}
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
      const voice={audible:true,id:id+Math.random()}
      const level=auto=>muted||!voice.audible?0:auto?AUTO:1
      return Object.assign(voice,{
        drag(q,distance){if(!muted)synth?.drag(id,q,distance)},
        click(index,auto=false){const s=level(auto);if(s)synth?.click(id,index,s)},
        tile(index,pan,auto=false){const s=level(auto);if(s)synth?.tile(index,pan,s)},
        release(q,rebound,auto=false){const s=level(auto);if(s)synth?.release(id,q,rebound,s)},
        hit(index,strength,auto=false){const s=level(auto);if(s)synth?.hit(id,index,strength,s)},
        sing(index,_note,amount,auto=false){synth?.sing(voice.id+index,index,amount*level(auto))},
        hum(amount,auto=false){synth?.hum(voice,id,amount*level(auto))}
      })
    }
  }
}
