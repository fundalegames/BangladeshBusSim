'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const {create,tick,routes}=require('../src/drive.js')
const {difficulties:levels}=require('../src/config.js')
const {centre,heading}=require('../src/road.js')
const terrain=require('../src/terrain.js')
const driver=require('../tools/driver.cjs')
test('Course lengths and peak curvature rise, geometry and collision plans agree',()=>{
  let length=0,peak=0
  for(const r of routes){
    assert.ok(r.length>length)
    length=r.length
    let max=0
    for(let s=1;s<length;s++)max=Math.max(max,Math.abs(heading(s,r.sky)-heading(s-1,r.sky)))
    assert.ok(max>peak&&max<.005)
    peak=max
    for(const [a,b] of r.bridges){
      assert.ok(b>a&&a%84===0&&b%84===0)
      const s=(a+b)/2
      assert.ok(terrain.sample(centre(s,r.sky),s,r)<-4.6)
    }
    for(const s of r.towers||[])assert.equal(centre(s-79,r.sky),centre(s+79,r.sky))
    const objects=[]
    for(let i=0;i<=Math.floor(r.length/84);i++)objects.push(...terrain.sites(i,r))
    assert.deepEqual(objects.filter(o=>o.type==='sign').map(o=>[o.cs,o.model]),r.signs)
    assert.equal(objects.filter(o=>o.type==='finish').length,2)
    for(const o of objects){
      const d=Math.abs(o.cx-centre(o.cs,r.sky))
      const edge=d-Math.abs(o.w*Math.cos(o.heading))-Math.abs(o.l*Math.sin(o.heading))
      // A guard segment follows the local tangent, so compare its midpoint.
      assert.ok((['guard','parapet'].includes(o.type)?d-o.w:edge)>7.6,JSON.stringify(o))
      assert.ok(Number.isFinite(o.y))
    }
  }
})
for(const r of routes)for(const level of levels){
  test(r.name+' / '+level.name+' finishes under keyboard input alone',()=>{
    const g=create(r,level.density),keys=driver(centre)
    for(let i=0;i<60*600&&!g.done;i++)tick(g,1/60,keys(g))
    assert.ok(g.done&&g.s>=r.length&&g.elapsed>0&&g.elapsed<600)
    assert.equal(g.reset,0)
    assert.equal(g.penalty,0)
  })
}
