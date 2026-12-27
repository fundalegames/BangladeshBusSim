'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const {difficulties}=require('../src/config.js')
const {recordBook,clockText}=require('../src/records.js')
const {routes,create,tick,action}=require('../src/drive.js')
const P=require('../src/physics.js')
const {span}=require('../src/traffic.js')
const dt=1/60
function arrive(r,elapsed){
  const g=create(r,0)
  P.position(g,P.road(r.length-.06,r.sky)-5.55,r.length-.06,P.direction(r.length,r.sky))
  P.project(g)
  g.elapsed=elapsed
  g.v=10;g.vs=g.v*Math.cos(g.heading);g.vx=g.v*Math.sin(g.heading)
  tick(g,dt,{KeyW:true})
  assert.ok(g.done&&g.elapsed>elapsed&&g.elapsed<elapsed+dt)
  return g
}
test('Traffic presets use vehicles/km/lane, bus response and gear timings stay identical',()=>{
  const traces=difficulties.map(({density})=>{
    const g=create(routes[0],density)
    assert.equal(g.traffic.length,2*Math.round(2*density*span/1000))
    const trace=[]
    for(let i=0;i<300;i++){
      tick(g,dt,{KeyW:true})
      trace.push([g.s,g.v,g.gear,g.rpm])
    }
    return trace
  })
  assert.deepEqual(traces[0],traces[1])
  assert.deepEqual(traces[0],traces[2])
})
test('First throttle starts timer, finish interpolates at the nose and locks it',()=>{
  const g=create(routes[0],0)
  for(let i=0;i<90;i++)tick(g,dt)
  assert.equal(g.elapsed,0)
  tick(g,dt,{KeyW:true})
  assert.equal(g.elapsed,dt)
  action(g,'KeyX')
  assert.equal(g.penalty,8)
  const done=arrive(routes[0],59.997)
  assert.match(clockText(done.elapsed),/^01:00\.00[0-9]$/)
  const final=done.elapsed
  tick(done,dt,{KeyW:true})
  action(done,'KeyX')
  assert.equal(final,done.elapsed)
  assert.equal(done.penalty,0)
})
test('Every route and mode stores its fastest penalised time independently',()=>{
  const data=new Map()
  const local=()=>({setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)})
  const book=recordBook(local)
  for(const [i,r] of routes.entries())for(const [j,d] of difficulties.entries()){
    const time=100+10*i+j
    assert.equal(book.read(r,d),Infinity)
    const first=arrive(r,time)
    first.penalty=8
    assert.equal(book.finish(first,d).saved,true)
    assert.equal(book.finish(arrive(r,time+10),d).record,false)
    assert.equal(book.finish(arrive(r,time+2),d).record,true)
    assert.equal(book.finish(arrive(r,time+2),d).record,false)
    assert.ok(Math.abs(recordBook(local).read(r,d)-time-2)<dt)
  }
  assert.equal(data.size,routes.length*3)
})
test('Unavailable storage keeps session records and never claims persistence',()=>{
  const book=recordBook(()=>{throw Error('storage unavailable')})
  const r=routes[0],d=difficulties[2],g=arrive(r,95)
  const result=book.finish(g,d)
  assert.equal(result.saved,false)
  assert.ok(result.record)
  assert.equal(book.read(r,d),result.best)
  assert.throws(()=>book.finish(create(r),d),/unfinished/)
})
