'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {routes}=require('../src/drive.js')
const Damage=require('../src/damage.js'),Physics=require('../src/physics.js'),Road=require('../src/road.js')
test('Road damage is deterministic, bounded, continuous and meets the verge',()=>{
  for(const r of routes){
    let deepest=0,highest=0,wet=0,n=0
    for(let s=30;s<r.length;s+=2.3)for(let d=-7.7;d<7.8;d+=.7){
      const h=Damage.height(d,s,r)
      assert.equal(h,Damage.height(d,s,r))
      assert.ok(Math.abs(Damage.height(d,s+.01,r)-h)<.012,'step at '+s)
      deepest=Math.min(deepest,h);highest=Math.max(highest,h);n++
      if(Damage.water(d,s,r)>.002)wet++
    }
    assert.ok(deepest<-.09&&deepest>-.26,deepest)
    assert.ok(highest>.09&&highest<.34,highest)
    assert.ok(wet/n>.1&&wet/n<.5,wet/n)
    for(let s=30;s<r.length;s+=31)assert.equal(Damage.height(Road.edge+.2,s,r),0)
  }
})
test('Every cell fits the shader feature table and tyres use the same heights',()=>{
  for(const r of routes){
    for(let from=0;from<r.length;from+=84)
      assert.ok(Damage.features(from/42,r).length+Damage.features(from/42+1,r).length<=24)
    const s=777.3,x=Physics.road(s,r.sky)-2.4
    assert.ok(Math.abs(Physics.ground(x,s,r)-Damage.height(-2.4,s,r)+.009)<1e-9)
  }
})
