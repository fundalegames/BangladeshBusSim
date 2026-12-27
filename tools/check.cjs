'use strict'
// Playwright receives an actual file:// page, including WebGL, dialogs and
// localStorage. Advance the page's own frame loop by specified intervals.
const assert=require('node:assert/strict')
const path=require('node:path')
module.exports=async function check(page,dest,opts){
  const shot=name=>page.screenshot({path:path.join(dest,name+'.png')})
  const mode=()=>page.evaluate(()=>mode)
  const frame=async(ms=33)=>page.evaluate(ms=>{frame(last+ms)},ms)
  const press=code=>page.keyboard.press(code)
  const click=id=>page.locator('#'+id).click()
  const assertFits=async()=>{
    const clipped=await page.evaluate(()=>Array.from(document.querySelectorAll('#menu button,#hud button,#route,#places,h1,#hud .panel'),el=>{
      const r=el.getBoundingClientRect()
      return r.width&&(r.left<-.01||r.right>innerWidth+.1||r.top<-.01||r.bottom>innerHeight+.1)?el.id||el.textContent:null
    }).filter(Boolean))
    assert.deepEqual(clipped,[])
  }
  assert.equal(await mode(),'menu')
  await assertFits()
  await click('controls')
  assert.equal(await mode(),'help')
  await shot('controls')
  await page.locator('summary').click()
  await page.locator('#fov').fill('82')
  assert.equal(await page.evaluate(()=>settings.fov),82)
  await press('Escape')
  assert.equal(await mode(),'menu')
  const count=await page.evaluate(()=>routes.length)
  await click('next');assert.equal(await page.evaluate(()=>selected),1%count)
  await click('prev');assert.equal(await page.evaluate(()=>selected),0)
  await page.locator('[data-level="2"]').click()
  assert.equal(await page.evaluate(()=>difficulty),2)
  await click('start');await frame()
  assert.equal(await mode(),'driving')
  assert.equal(await page.evaluate(()=>g.elapsed),0)
  await assertFits()
  if(opts.touch){
    const pad=await page.locator('[data-key="W"]').boundingBox()
    await page.mouse.move(pad.x+17,pad.y+13)
    await page.mouse.down()
    await frame(120)
    assert.equal(await page.evaluate(()=>!!keys.KeyW),true)
    await page.mouse.move(5,5)
    await page.mouse.up()
    assert.equal(await page.evaluate(()=>!!keys.KeyW),false)
  }
  await page.keyboard.down('ArrowUp')
  for(let j=0;j<7;j++)await frame(117)
  await page.keyboard.up('ArrowUp')
  assert.ok(await page.evaluate(()=>g.elapsed>.74&&g.v>0))
  await press('q');assert.equal(await page.evaluate(()=>g.signal),-1)
  await press('x')
  assert.deepEqual(await page.evaluate(()=>[g.penalty,g.v]),[8,0])
  await press('r');assert.equal(await page.evaluate(()=>g.reverse),true)
  await press('c');await frame()
  assert.equal(await page.evaluate(()=>view),2)
  await click('camera');await frame()
  assert.equal(await page.evaluate(()=>view),0)
  assert.ok(await page.evaluate(()=>world.cab.mirrors.every(m=>m.target&&m.target.width>0)))
  await page.mouse.move(opts.width*.56,(opts.height||opts.width*9/16)*.41)
  await page.mouse.down()
  await page.mouse.move(opts.width*.64,(opts.height||opts.width*9/16)*.44)
  await page.mouse.up()
  assert.ok(await page.evaluate(()=>Math.abs(world.look.look.x)>.05))
  await press('h')
  assert.equal(await page.evaluate(()=>world.look.look.x),0)
  await press('l')
  assert.equal(await page.evaluate(()=>settings.lights),false)
  // Nitrous: thrust, tank, meter, flame light and the wider field of view.
  await click('camera');await frame()
  const boosted=await page.evaluate(()=>{
    g.reverse=false;g.v=20;g.vx=20*Math.sin(g.heading);g.vs=20*Math.cos(g.heading)
    const before={v:g.v,fov:world.camera.fov,tank:g.nitro};world.rig
    keys.ShiftLeft=keys.KeyW=true
    for(let i=0;i<24;i++)frame(last+34)
    const now={v:g.v,fov:world.camera.fov,tank:g.nitro,bar:$('nitro').style.transform,firing:$('tank').classList.contains('firing'),glow:atmosphere.flareA.value.w}
    delete keys.ShiftLeft;delete keys.KeyW
    return {before,now}
  })
  assert.ok(boosted.now.v>boosted.before.v+4,JSON.stringify(boosted))
  assert.ok(boosted.now.tank<.95&&boosted.now.firing&&boosted.now.glow>1,JSON.stringify(boosted))
  assert.ok(boosted.now.fov>boosted.before.fov+1,JSON.stringify(boosted))
  assert.match(boosted.now.bar,/scaleX\(0\.\d+\)/)
  assert.ok(['running','suspended'].includes(await page.evaluate(()=>sound.state())))
  await press('p')
  const pauseTime=await page.evaluate(()=>g.elapsed)
  await frame(123)
  assert.equal(await page.evaluate(()=>g.elapsed),pauseTime)
  assert.equal(await mode(),'paused')
  await shot('pause')
  // Sandbox runs hold a full tank and are never recorded.
  await page.evaluate(()=>{$('preferences').open=true;$('sandbox').click()})
  assert.equal(await page.evaluate(()=>nitrous.unlimited&&settings.sandbox),true)
  await page.evaluate(()=>$('sandbox').click())
  assert.equal(await page.evaluate(()=>nitrous.unlimited),false)
  for(const level of [0,2,3,4,1])await page.evaluate(level=>{
    const el=$('quality');el.value=level;el.oninput()
    if(settings.quality!==level)throw Error('preset '+level)
  },level)
  await click('ok')
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  assert.equal(await mode(),'paused')
  await click('retry');await frame()
  assert.deepEqual(await page.evaluate(()=>[g.penalty,g.elapsed,g.v,view]),[0,0,0,1])
  const counts=[]
  for(let i=0;i<7;i++){
    await press('t')
    await frame()
    counts.push(await page.evaluate(()=>world.stats()))
  }
  for(const field of ['geometries','textures'])assert.equal(counts.at(-1)[field],counts[1][field])
  const final=await page.evaluate(()=>{
    const s=g.route.length-.101,r=g.route.sky
    Physics.position(g,roadX(s,r)-5.55,s,roadHeading(s,r));Physics.project(g)
    g.v=21;g.vx=21*Math.sin(g.heading);g.vs=21*Math.cos(g.heading)
    g.elapsed=132.124;g.started=true;g.penalty=8
    frame(last+34)
    return {time:g.elapsed+g.penalty,pb:records.read(g.route,difficulties[difficulty]),next:routes.length}
  })
  assert.equal(await mode(),'finished')
  assert.ok(Math.abs(final.time-final.pb)<.0006)
  await shot('result')
  await click('ok');await frame()
  assert.equal(await mode(),'driving')
  assert.equal(await page.evaluate(()=>selected),1%count)
  assert.equal(await page.evaluate(()=>gl.getError()),0)
  await page.reload({waitUntil:'load',timeout:120000})
  await page.evaluate(async()=>{await window.renderReady})
  await page.locator('[data-level="2"]').click()
  assert.equal(await page.evaluate(()=>$('record').textContent),await page.evaluate(t=>clockText(t),final.time))
  assert.equal(await page.evaluate(()=>settings.fov),82)
  await page.locator('[data-level="0"]').click()
  assert.equal(await page.evaluate(()=>$('record').textContent),'No runs yet')
  await frame()
  return {restarts:counts.map(s=>[s.geometries,s.textures]),record:final.pb,routeCount:count}
}
