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
test('Progressive throttle, interrupted shifts, governed speed, long service stop',()=>{
  const g=straight()
  run(g,1)
  assert.ok(g.throttle>0&&g.throttle<.05&&g.v<.005)
  let kicks=0,prior=1
  for(let i=0;i<60*49;i++){
    run(g,1)
    if(g.gear!==prior){
      assert.ok(g.shift>0&&g.shiftKick<0)
      kicks++;prior=g.gear
    }
  }
  const s=g.s
  assert.equal(kicks,6)
  assert.ok(Math.abs(g.v*3.6-Physics.coach.topKph)<.1,g.v*3.6)
  run(g,44,{KeyS:true})
  assert.ok(g.pitch<-.018&&g.frontLoad>.52)
  run(g,960,{KeyS:true})
  assert.equal(g.v,0)
  assert.ok(g.s-s>255&&g.s-s<360,g.s-s)
})
test('Column lag and speed stability while cornering',()=>{
  const g=straight()
  run(g,2800)
  run(g,1,{KeyD:true})
  const initial=g.steer
  run(g,40,{KeyD:true})
  assert.ok(initial>0&&initial<g.steer*.35&&g.steer<.024)
  assert.ok(g.roll>.03&&g.omega*g.v<6.5)
  run(g,120,{})
  // The carriageway is uneven, so the body settles to the road, not to zero.
  assert.ok(Math.abs(g.steer)<.0001&&Math.abs(g.roll)<.02,g.roll)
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
