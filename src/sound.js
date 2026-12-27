'use strict'
// Everything heard is synthesised, so the game still ships without audio
// files. The context is created by the key press or click that starts a run.
function soundscape(){
  let ctx,master,engine,wind,road,jet,noise,lastId=0,run=null
  const ramp=(param,value,time=.06)=>param.setTargetAtTime(value,ctx.currentTime,time)
  function loop(type,frequency,q=.7){
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
    source.buffer=noise;source.loop=true
    filter.type=type;filter.frequency.value=frequency;filter.Q.value=q;gain.gain.value=0
    source.connect(filter);filter.connect(gain);gain.connect(master)
    source.start(0,Math.random()*2)
    return {filter,gain}
  }
  function build(){
    const Context=window.AudioContext||window.webkitAudioContext
    if(!Context)return false
    ctx=new Context()
    master=ctx.createGain();master.gain.value=0
    const limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-14;limiter.ratio.value=8
    master.connect(limiter);limiter.connect(ctx.destination)
    noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    // Six cylinders: firing order, its half and the lumpy crank beat, driven
    // into a soft clipper and muffled by the load on the engine.
    const clip=ctx.createWaveShaper(),curve=new Float32Array(257)
    for(let i=0;i<257;i++)curve[i]=Math.tanh((i/128-1)*2.4)
    clip.curve=curve
    const muffler=ctx.createBiquadFilter(),gain=ctx.createGain()
    muffler.type='lowpass';muffler.Q.value=1.1;gain.gain.value=0
    const voices=[[3,'sawtooth',.42],[1.5,'triangle',.5],[.5,'sine',.5],[6.02,'sawtooth',.09]].map(([order,type,level])=>{
      const o=ctx.createOscillator(),a=ctx.createGain()
      o.type=type;a.gain.value=level;o.connect(a);a.connect(clip);o.start()
      return [order,o]
    })
    clip.connect(muffler);muffler.connect(gain);gain.connect(master)
    const turbo=ctx.createOscillator(),whistle=ctx.createGain()
    turbo.type='sine';whistle.gain.value=0;turbo.connect(whistle);whistle.connect(master);turbo.start()
    engine={voices,muffler,gain,turbo,whistle}
    wind=loop('bandpass',500,.5)
    road=loop('lowpass',130,.8)
    jet=loop('bandpass',900,.45)
    jet.low=loop('lowpass',95,2.5)
    return true
  }
  function burst(type,from,to,level,time,q=.8){
    const t=ctx.currentTime,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
    source.buffer=noise;filter.type=type;filter.Q.value=q
    filter.frequency.setValueAtTime(from,t);filter.frequency.exponentialRampToValueAtTime(to,t+time)
    gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.0004,t+time)
    source.connect(filter);filter.connect(gain);gain.connect(master)
    source.start(t,Math.random()*2,time+.05)
  }
  function tone(from,to,level,time,type='sine'){
    const t=ctx.currentTime,o=ctx.createOscillator(),gain=ctx.createGain()
    o.type=type;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+time)
    gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.0004,t+time)
    o.connect(gain);gain.connect(master);o.start(t);o.stop(t+time+.05)
  }
  function react(e){
    const force=clamp((e.impact||0)/14,.06,1)
    if(e.kind==='hit'){
      tone(120,38,.55*force+.1,.32)
      burst('lowpass',2600,240,.6*force+.08,.34)
      for(const f of [417,683,1130,1790])tone(f*(.94+.12*Math.random()),f*.9,.05*force,.25+.5*Math.random(),'triangle')
    }else if(e.kind==='scrape')burst('bandpass',2400+900*Math.random(),1500,.1+.12*force,.11,3)
    else if(e.kind==='land'){
      tone(82,31,.22+.5*force,.36)
      burst('lowpass',900,120,.16+.35*force,.3)
    }
  }
  let wasWet=false
  return {
    // Browsers only allow audio after a gesture. Called on every run start.
    wake(){
      if(!settings.sound)return
      try{
        if(!ctx&&!build())return
        if(ctx.state==='suspended')ctx.resume()
      }catch{ctx=null}
    },
    update(g,active,cab){
      if(!ctx)return
      const on=active&&settings.sound
      ramp(master.gain,on?.55:0,on?.12:.05)
      if(run!==g.events){run=g.events;lastId=g.eventId||0}
      if(!on){lastId=g.eventId||0;return}
      const v=Math.abs(g.v),rev=Math.max(600,g.rpm)/60,boost=g.boost||0,quiet=cab?.62:1
      for(const [order,o] of engine.voices)ramp(o.frequency,rev*order*(1+.004*Math.sin(g.time*31)),.035)
      ramp(engine.muffler.frequency,(190+rev*9+g.throttle*760+boost*900)*quiet)
      ramp(engine.gain.gain,.1+.17*g.throttle+.05*boost)
      ramp(engine.turbo.frequency,900+rev*46+boost*700,.2)
      ramp(engine.whistle.gain,.011*g.throttle*Math.min(1,rev/28)+.012*boost,.2)
      const rush=Math.min(1.6,v/52)
      ramp(wind.filter.frequency,330+v*15+boost*420,.15)
      ramp(wind.gain.gain,.3*rush*rush*(cab?.7:1)+.1*boost*rush,.12)
      ramp(road.filter.frequency,70+v*3.2)
      ramp(road.gain.gain,Math.min(.6,v*.017)*Math.min(1.5,g.load??1),.05)
      const flutter=.86+.14*Math.sin(g.time*47)+.1*Math.sin(g.time*113)
      ramp(jet.filter.frequency,720+boost*900+160*Math.sin(g.time*19),.03)
      ramp(jet.gain.gain,.55*boost*flutter*quiet,.03)
      ramp(jet.low.gain.gain,1.1*boost*flutter,.04)
      const depth=Math.max(...g.water),wet=depth>.004&&v>2
      if(wet&&!wasWet)burst('bandpass',2600,520,clamp(v/45,.05,.8)*clamp(depth/.05,.25,1),.5,.5)
      wasWet=wet
      for(const e of g.events)if(e.id>lastId){lastId=e.id;react(e)}
    },
    state(){return ctx?ctx.state:'none'}
  }
}
