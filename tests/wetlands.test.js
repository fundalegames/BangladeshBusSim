'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {routes}=require('../src/drive.js')
const Terrain=require('../src/terrain.js'),Road=require('../src/road.js')
test('Rivers and ponds lie beside the road, below the table and clear of the verge',()=>{
  for(const r of routes){
    let wet=0,n=0
    for(let s=90;s<r.length;s+=7)for(const side of [-1,1]){
      const at=d=>Road.centre(s,r.sky)+side*d
      n++;if(Terrain.basin(at(19),s,r)>.8)wet++
      assert.equal(Terrain.basin(at(12.5),s,r),0)
      assert.ok(Terrain.spans(s,r.bridges)<25||Terrain.sample(at(8.4),s,r)>Terrain.table,'verge under water at '+s)
      if(Terrain.basin(at(24),s,r)>.99)assert.ok(Terrain.sample(at(24),s,r)<Terrain.table-.2,'dry basin at '+s)
      if(Terrain.spans(s,r.towns)<0)assert.equal(Terrain.basin(at(24),s,r),0)
    }
    assert.ok(wet/n>.12,r.name+' '+wet/n)
    assert.ok(Terrain.rivers(r).length>=1,r.name)
    for(const [a,b,side] of Terrain.rivers(r)){
      const s=(a+b)/2
      assert.ok(Terrain.basin(Road.centre(s,r.sky)+side*24,s,r)>.9,'river missing at '+s)
    }
  }
})
test('Buildings and trees stand on dry ground',()=>{
  for(const r of routes)for(let i=0;i*84<r.length;i++)for(const o of Terrain.sites(i,r))
    if(['block','stall','tree','palm','banana'].includes(o.type))
      assert.ok(Terrain.basin(o.cx,o.cs,r)<=.1,o.type+' in water at '+o.cs)
})
