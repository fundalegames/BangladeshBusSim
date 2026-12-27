'use strict'
const {create,tick,routes}=require('../src/drive.js')
const P=require('../src/physics.js')
const Road=require('../src/road.js')
const assert=require('node:assert/strict'),test=require('node:test')
const dt=1/60

function impact(speed,counter,ds){
  const g=create(routes[0],5),c=g.traffic[0]
  g.traffic=[c];g.bodies=[g,c]
  g.nextPlan=Infinity
  g.v=g.vs=speed;g.gear=7
  Object.assign(c,{cx:g.cx,cs:ds,v:Math.abs(counter),target:Math.abs(counter),vx:0,vs:counter,
    dir:Math.sign(counter)||1,heading:counter<0?Math.PI:0,omega:0})
  let dropped=0
  for(let i=0;i<14;i++){
    tick(g,dt)
    if(g.impacts){
      dropped=speed-g.v
      assert.ok(c.cs>g.cs,'car passed through coach')
      break
    }
  }
  assert.equal(g.impacts,1)
  assert.ok(!g.done&&c.stunned>0)
  return dropped
}
test('Closing speed sets impact loss, no tunnelling at varied step phases',()=>{
  for(let i=0;i<20;i++){
    const speed=P.coach.topKph/3.6,s=2.18+i*.068
    const small=impact(speed,22,s),large=impact(speed,-40,s)
    assert.ok(small>1&&large>2*small)
  }
})
test('Traffic yields to a stopped bus, indicates before merging and recycles beyond all cameras',()=>{
  const g=create(routes[0],14),old=new Map()
  let changes=0,brakes=0,recycled=0
  const signalling=new Set()
  for(let i=0;i<60*32;i++){
    tick(g,dt)
    for(const c of g.traffic){
      const prior=old.get(c)
      if(prior&&Math.abs(c.cs-prior.s)>100){
        assert.ok(Math.min(Math.abs(c.cs-g.cs),Math.abs(prior.s-g.cs))>400)
        recycled++
        signalling.delete(c)
      }else if(prior&&prior.lane!==c.lane){
        assert.ok(signalling.has(c))
        changes++;signalling.delete(c)
      }
      if(c.blink>0&&Math.abs(c.signal)===1)signalling.add(c)
      if(c.braking)brakes++
      assert.ok(!c.stunned)
      assert.ok(c.dir*(c.cx-P.road(c.cs,g.route.sky))<-.6)
      old.set(c,{s:c.cs,lane:c.lane})
    }
  }
  assert.equal(g.impacts,0)
  assert.ok(changes&&brakes&&recycled)
})
test('A fast-moving observer cannot catch a spawn or an AI roadblock',()=>{
  const g=create(routes[0],14)
  for(let i=0;i<60*75;i++){
    P.position(g,150,i/60*55,0);P.project(g)
    tick(g,dt)
    if(i%12)continue
    for(const dir of [-1,1]){
      const cars=g.traffic.filter(c=>c.dir===dir).sort((a,b)=>a.cs-b.cs)
      for(let j=1;j<cars.length;j++){
        const gap=cars[j].cs-cars[j-1].cs
        assert.ok(gap>5,'simultaneous obstruction at '+cars[j].cs)
      }
      for(const c of cars){
        assert.ok(Math.abs(c.cx-P.road(c.cs,g.route.sky))<Road.edge-c.w)
      }
    }
  }
})
