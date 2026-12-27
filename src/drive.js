'use strict'
const routes=[
  {code:'01',name:'Paddy Express',origin:'Faridpur',destination:'Bhanga',sky:0,length:3780,
   towns:[[358,717],[1991,2366],[3251,3812]],bridges:[[1260,1512]],
   signs:[[32,'route0'],[321,'market'],[781,'route0'],[1188,'river0'],[1918,'market'],[2690,'route0'],[3280,'finish500'],[3680,'finish100']]},
  {code:'02',name:'Payra Crossing',origin:'Barishal',destination:'Patuakhali',sky:1,length:4788,
   towns:[[151,467],[662,916],[1881,2274],[2794,3029],[3610,3890],[4428,4876]],
   bridges:[[1008,1680],[3276,3528]],towers:[1260,1428],
   signs:[[32,'route1'],[115,'market'],[538,'route1'],[944,'river1'],[1746,'route1'],[1826,'market'],
          [2354,'bend'],[2736,'market'],[3140,'route1'],[3568,'market'],[4069,'route1'],[4288,'finish500'],[4688,'finish100']]},
  {code:'03',name:'Monsoon Hills',origin:'Chattogram',destination:'Kaptai',sky:2,length:5796,
   towns:[[74,558],[841,1140],[1634,2020],[2917,3333],[3835,4107],[4878,5085],[5334,5845]],
   cuts:[[585,771,-1],[1167,1278,1],[2088,2223,-1],[2739,2862,1],
         [3390,3693,-1],[4647,4779,-1],[5112,5226,1]],
   bridges:[[1344,1512],[2352,2688],[4200,4536]],
   signs:[[32,'route2'],[583,'hill'],[785,'market'],[1186,'bend'],[1291,'river2'],[1589,'market'],
          [2146,'route2'],[2290,'river2'],[2729,'bend'],[2862,'market'],[3393,'hill'],[3772,'market'],
          [4150,'river2'],[4615,'route2'],[4816,'market'],[5157,'bend'],[5296,'finish500'],[5696,'finish100']]}
]
const dynamics=typeof module!=='undefined'?require('./physics.js'):Physics
const modes=typeof module!=='undefined'?require('./config.js').difficulties:difficulties
const nitro=typeof module!=='undefined'?require('./config.js').nitrous:nitrous
function create(route,density=modes[1].density){
  return Object.assign(dynamics.init(route,density),{time:0,elapsed:0,started:false,topSpeed:0,penalty:0,reset:0,notice:'',timer:0,done:false})
}
function distance(g){return Math.max(0,g.route.length-g.s)}
function announce(g,text,seconds=2.2){g.notice=text;g.timer=seconds}
function action(g,key){
  if(g.done)return
  if(key==='KeyQ'||key==='KeyF'){
    const side=key==='KeyQ'?-1:1
    g.signal=g.signal===side?0:side
  }
  if(key==='KeyR'){
    if(g.v)return announce(g,'Stop to change gear')
    g.reverse=!g.reverse;g.timer=0
  }
  if(key==='KeyX'){
    const r=g.route.sky
    const target=Math.min(g.s,g.route.length-35)
    for(let s=target;s>target-500;s-=8){
      for(const x of [-5.55,-1.85]){
        if(g.traffic.some(c=>Math.abs(c.cs-s+g.l)<20&&Math.abs(c.cx-dynamics.road(c.cs,r)-x)<2.85))continue
        dynamics.position(g,dynamics.road(s,r)+x,s,dynamics.direction(s,r))
        dynamics.project(g)
        g.reset++;g.penalty+=8;g.signal=0;g.contacts.clear()
        return announce(g,'Back on road  +8 s')
      }
    }
  }
}
function tick(g,dt,keys={}){
  if(g.done)return
  g.timer-=dt
  g.time+=dt
  if(keys.KeyW||keys.ShiftLeft&&g.nitro>0&&!g.reverse)g.started=true
  const prior=g.s
  dynamics.step(g,dt,keys)
  // Far off the course, or down in a river: nothing left to drive on.
  const lost=Math.abs(g.x)>70||g.bounce<-2.6
  g.lost=lost?(g.lost||0)+dt:0
  if(g.lost>1.6||Math.abs(g.x)>160){action(g,'KeyX');g.lost=0}
  if(!g.started)return
  g.topSpeed=Math.max(g.topSpeed,Math.abs(g.v))
  const finish=g.route.length
  if(nitro.unlimited&&g.boost>0)g.sandbox=true
  if(prior<finish&&g.s>=finish&&Math.abs(g.x)<=8.72){
    g.elapsed+=dt*(finish-prior)/(g.s-prior)
    g.done=true
  }else{
    g.elapsed+=dt
    if(g.s>finish+15)action(g,'KeyX')
  }
}
function advice(g){
  if(g.timer>0)return g.notice
  if(g.reverse)return 'Reverse  ·  Brake to a stop, then R for drive'
  if(!g.started)return 'W  Accelerate     A / D  Steer     S  Brake'
  if(Math.abs(g.x)>8.18)return 'Off the road  ·  X to recover (+8 s)'
  if(g.x>.19)return 'Oncoming traffic  ·  Keep left'
  if(g.v<.32)return 'W  Accelerate     X  Recover (+8 s)'
  if(distance(g)<140)return 'Finish ahead'
  return ''
}
if(typeof module!=='undefined')module.exports={routes,create,action,tick,distance}
