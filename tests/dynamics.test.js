'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {create,routes,action,tick}=require('../src/drive.js')
const Physics=require('../src/physics.js')
const fixedClock=require('../src/step.js')
function straight(){
  const g=create(routes[0],0)
  Physics.position(g,-5.55,-2700,0);Physics.project(g)
  return g
}
const go={KeyW:true}
function run(g,n,keys=go){
  for(let i=0;i<n;i++)tick(g,1/60,keys)
}
test('Responsive throttle, interrupted shifts, governed speed, predictable stop',()=>{
  const g=straight()
  run(g,1)
  assert.ok(g.throttle>0&&g.throttle<.12&&g.v<.02)
  let kicks=0,prior=1,hundred=0
  for(let i=0;i<60*49;i++){
    run(g,1)
    if(!hundred&&g.v*3.6>100)hundred=i/60
    if(g.gear!==prior){
      assert.ok(g.shift>0&&g.shiftKick<0)
      kicks++;prior=g.gear
    }
  }
  const s=g.s
  assert.equal(kicks,6)
  assert.ok(hundred>4&&hundred<11,hundred)
  assert.ok(Math.abs(g.v*3.6-Physics.coach.topKph)<.6,g.v*3.6)
  run(g,44,{KeyS:true})
  assert.ok(g.pitch+g.dive<-.018&&g.frontLoad>.52)
  run(g,960,{KeyS:true})
  assert.equal(g.v,0)
  assert.ok(g.s-s>150&&g.s-s<260,g.s-s)
})
test('Steering answers quickly, leans the body and centres itself',()=>{
  const g=straight()
  run(g,2800)
  run(g,1,{KeyD:true})
  const initial=g.steer
  run(g,18,{KeyD:true})
  assert.ok(initial>0&&initial<g.steer*.35,'filtered onset')
  assert.ok(g.steer>.9*Physics.steerLock(g.v)&&g.omega>.12,g.omega)
  assert.ok(g.roll+g.heel>.04&&g.omega*g.v<11)
  run(g,120,{})
  // The carriageway is uneven, so the body settles to the road, not to zero.
  assert.ok(Math.abs(g.steer)<.0001&&Math.abs(g.roll+g.heel)<.03)
})
test('Nitrous is far faster than the governor, drains, recharges and can be unlimited',()=>{
  const {nitrous}=require('../src/config.js')
  const g=straight()
  run(g,1500)
  const cruise=g.v,boost={KeyW:true,ShiftLeft:true}
  run(g,120,boost)
  assert.ok(g.v>cruise+14,g.v-cruise)
  assert.ok(g.nitro<.7&&g.boost>.95)
  run(g,60*4,boost)
  assert.ok(g.nitro<.1&&g.spent)
  assert.ok(!g.firing&&g.boost<.05)
  assert.ok(g.topSpeed*3.6<=nitrous.topKph+1)
  // Holding the button must not stutter on a recharging tank.
  run(g,60*2,boost)
  assert.ok(!g.firing)
  run(g,60*14)
  assert.equal(g.nitro,1)
  assert.ok(g.v*3.6<Physics.coach.topKph+2,'excess speed bleeds off')
  nitrous.unlimited=true
  try{run(g,60*8,boost);assert.ok(g.firing&&g.nitro===1)}finally{nitrous.unlimited=false}
})
test('Ridges launch a boosted coach, which lands upright and in control',()=>{
  const Damage=require('../src/damage.js'),{nitrous}=require('../src/config.js')
  let best=0
  nitrous.unlimited=true
  try{
    for(const r of routes)for(let c=0;c*42<r.length-300;c++)for(const f of Damage.features(c,r)){
      if(f.kind!==2)continue
      const g=create(r,0),s=f.s-30
      Physics.position(g,Physics.road(s,r.sky)-3.7,s,Physics.direction(s,r.sky));Physics.project(g)
      const v=70;g.v=v;g.vx=v*Math.sin(g.heading);g.vs=v*Math.cos(g.heading);g.gear=7;g.boost=1
      for(let i=0;i<90;i++){
        tick(g,1/60,{KeyW:true,ShiftLeft:true})
        // Nobody is steering. Later bends end in a barrier, which is not a landing.
        if(g.impacts)break
        assert.ok(Number.isFinite(g.bounce)&&Math.abs(g.pitch)<.3&&Math.abs(g.roll)<.3,r.name+' '+f.s)
      }
      best=Math.max(best,g.longest)
    }
  }finally{nitrous.unlimited=false}
  assert.ok(best>.6&&best<2,'longest flight '+best)
})
test('A heavy glancing blow spins the coach, sheds speed and stays recoverable',()=>{
  const g=straight(),v=45
  g.v=g.vs=v;g.gear=7
  const wall={id:'w',type:'pole',cx:g.cx+1.5,cs:g.cs+14,w:.4,l:.4,heading:0,im:0,ii:0,vx:0,vs:0,omega:0}
  const step=()=>{g.area=Math.floor(g.cs/84);g.obstacles=[wall];run(g,1,{KeyW:true})}
  let spin=0
  for(let i=0;i<60;i++){step();spin=Math.max(spin,Math.abs(g.omega))}
  assert.equal(g.impacts,1)
  assert.ok(spin>.3&&spin<1.4,spin)
  const hit=g.events.find(e=>e.kind==='hit')
  assert.ok(hit&&Math.hypot(hit.x-wall.cx,hit.s-wall.cs)<1.2)
  assert.ok(g.v<v-4)
  for(let i=0;i<150;i++)step()
  assert.ok(Math.abs(g.omega)<.03&&g.unstable===0)
})
test('Interpolation is display-only and independent of render frequency',()=>{
  const trace=hz=>{
    const g=straight(),advance=fixedClock()
    for(let i=0;i<8*hz;i++){
      const keys={KeyW:i<hz*6,KeyD:i>=hz*3&&i<hz*3.5,KeyS:i>=hz*6}
      advance(g,1/hz,h=>tick(g,h,keys))
    }
    return [g.v,g.s,g.x,g.heading,g.roll,g.rpm]
  }
  assert.deepEqual(trace(30),trace(60))
  assert.deepEqual(trace(60),trace(120))
})
test('Reverse requires rest, recovery clears motion at a cost',()=>{
  const g=straight()
  action(g,'KeyR');run(g,180)
  assert.ok(g.v<0)
  action(g,'KeyR')
  assert.ok(g.reverse)
  const before=g.s
  action(g,'KeyX')
  assert.equal(g.penalty,8)
  assert.ok(g.s<=before&&!g.reverse&&!g.v)
})
