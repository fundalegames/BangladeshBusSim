'use strict'
// The broken road. Heights are metres above the nominal carriageway, sampled
// by lateral offset from the centreline and chainage. Suspension, collision
// meshes, water and shading all come from this one function. paving.js holds
// a GLSL copy with the same integer hash, so what is seen is what is felt.
const Damage=(()=>{
  const node=typeof module!=='undefined'
  const {seed,clamp,edge,laneWidth}=node?require('./road.js'):Road
  const land=node?require('./terrain.js'):Terrain
  const {noise,ease}=land
  const CELL=42,PIT=0,PATCH=1,HEAVE=2,BREAKER=3
  const cache=new Map()
  // Slow variation in how badly a stretch has been maintained, from 0 to 1.
  const severity=(s,r)=>clamp(.12+.95*noise(s*.0105+3.7,11.3+r.sky)*.62+.42*noise(s*.034,41.9+r.sky),0,1)*(land.crossing(s,r)?.3:1)
  function features(cell,r){
    const key=r.sky+'/'+cell
    if(cache.has(key))return cache.get(key)
    const list=[],from=cell*CELL,rand=seed(cell*7919+r.sky*104729+17)
    const mid=from+CELL/2,bridge=land.spans(mid,r.bridges)<CELL*.75,sev=severity(mid,r)
    const free=(s,d,w,l)=>!list.some(f=>Math.abs(f.s-s)<f.b+l+.5&&Math.abs(f.d-d)<f.a+w+.3)
    const add=(kind,d,s,a,b,h,turn=0)=>list.push({kind,d,s,a,b,h,turn,salt:rand()*97})
    if(cell>=0){
      // Speed breakers guard each market. Heaves are left by failed culverts.
      const gate=r.towns.flat().map((s,i)=>s+(i%2?13:-13)).find(s=>s>from+5&&s<from+CELL-5)
      if(gate&&gate>70&&gate<r.length-60&&land.spans(gate,r.bridges)>15)add(BREAKER,0,gate,8,1.15+rand()*.25,.082+rand()*.025)
      else if(!bridge&&from>110&&from<r.length-150&&land.town(mid,r)<.4&&rand()<.27)
        add(HEAVE,0,from+13+rand()*16,8,2.3+rand()*1.7,.115+rand()*.105,(rand()-.5)*.1)
      const patches=bridge?0:1+Math.floor(rand()*2.4)
      for(let i=0;i<patches;i++){
        const a=.7+rand()*1.25,b=1.1+rand()*2.7,d=(rand()*2-1)*(edge-a-.5),s=from+b+1+rand()*(CELL-2*b-2)
        if(free(s,d,a,b))add(PATCH,d,s,a,b,.014+rand()*.026,(rand()-.5)*.16)
      }
      const pits=bridge?0:Math.floor(.7+rand()*1.5+sev*4.4)
      for(let i=0;i<pits&&from>20;i++){
        const a=.33+rand()*rand()*.95,b=a*(1+rand()*1.15)
        const track=(rand()<.5?-1:1)*(laneWidth*(rand()<.5?.5:1.5)+(rand()<.5?-.93:.93))
        const d=clamp(track+(rand()-.5)*.9,-6.9,6.9),s=from+b+1.4+rand()*(CELL-2*b-2.8)
        if(free(s,d,a,b))add(PIT,d,s,a,b,-(.045+.105*Math.min(1,a)*(.45+.55*rand())))
      }
    }
    if(cache.size>900)cache.clear()
    cache.set(key,list)
    return list
  }
  function profile(f,d,s){
    if(f.kind>=HEAVE){
      const t=Math.abs(s-f.s+f.turn*d+.42*(noise(d*.55+f.salt,3.3)-.5))/f.b
      if(t>=1)return 0
      return f.h*(.5+.5*Math.cos(Math.PI*t))*(1-ease((Math.abs(d)-6.7)/1))
    }
    const x=d-f.d,y=s-f.s
    if(Math.abs(x)>f.a*1.7+.3||Math.abs(y)>f.b*1.7+.3)return 0
    if(f.kind===PATCH){
      const u=x+f.turn*y,v=y-f.turn*x
      const q=Math.max(Math.abs(u)-f.a,Math.abs(v)-f.b)+.16*(noise(d*1.7+f.salt,s*1.7)-.5)
      return f.h*(1-ease((q+.09)/.15))
    }
    const q=Math.hypot(x/f.a,y/f.b)+.62*(noise(d*2.1+f.salt,s*2.1)-.5)
    return f.h*(1-ease((q-.5)/.42))+.011*ease((q-.82)/.2)*(1-ease((q-1.02)/.4))
  }
  // Long settlement, two worn wheel paths per lane, crown and frayed edges.
  function shape(d,s,r){
    const calm=ease((s-4)/26)*(land.crossing(s,r)?.42:1)
    const roll=.036*(noise(d*.17+7.3,s*.083)-.5)*2+.013*(noise(d*.52,s*.33+40.7)-.5)*2
    const path=Math.abs(Math.abs(Math.abs(d)%laneWidth-laneWidth*.5)-.93)/.36
    const rut=-.012*Math.exp(-path*path)*(.45+severity(s,r))
    const crown=.007-.021*(d/edge)*(d/edge)
    const bite=noise(s*.31,d>0?17.1:29.7)*.72+noise(s*1.13,d>0?5.3:63.1)*.28
    const fray=-.058*ease((Math.abs(d)-edge+.78-.95*(bite-.42))/.4)*ease((bite-.40)/.16)
    return (roll+rut+fray)*calm+crown
  }
  function height(d,s,r){
    if(Math.abs(d)>edge+.17)return 0
    let h=shape(d,s,r)
    for(const f of features(Math.floor(s/CELL),r))h+=profile(f,d,s)
    // Meet the shoulder ribbon without a step.
    return h*(1-ease((Math.abs(d)-edge)/.17))
  }
  // The water table follows long low sections. Rain fills whatever dips below.
  function level(s,r){
    const flood=.66*noise(s*.0135+19.1,2.7+r.sky)+.34*noise(s*.047,8.9+r.sky)
    return -.043+.05*flood+[.002,.004,.010][r.sky]-(land.crossing(s,r)?.012:0)
  }
  const water=(d,s,r)=>Math.abs(d)>edge+.1||s<6?0:Math.max(0,level(s,r)-height(d,s,r))
  return {CELL,features,height,level,water,severity}
})()
if(typeof module!=='undefined')module.exports=Damage
