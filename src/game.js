'use strict'
const $=id=>document.getElementById(id)
const modal=$('modal'),page=document.body
const keys={},pointers=new Map(),advance=fixedClock()
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const touch=matchMedia('(any-pointer:coarse)')
const records=recordBook(()=>window.localStorage)
const alias={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD'}
const sound=soundscape()
let world,g,view=1,last=0,mode='menu',dirty=true,selected=0,difficulty=1
function releaseAll(){
  for(const k of Object.keys(keys))delete keys[k]
  for(const el of document.querySelectorAll('.held'))el.classList.remove('held')
  pointers.clear()
}
function show(state){
  world?.look.release()
  releaseAll()
  mode=page.dataset.mode=state
  $('menu').hidden=state!=='menu'&&state!=='help'
  $('hud').hidden=state!=='driving'
  if(modal.open)modal.close()
  document.activeElement?.blur()
  dirty=true
}
function choose(step=0){
  selected=(selected+step+routes.length)%routes.length
  const r=routes[selected],level=difficulties[difficulty]
  const best=records.read(r,level)
  g=create(r,level.density)
  $('route').textContent=r.name
  $('places').textContent=r.origin+'  →  '+r.destination
  $('facts').textContent='Route '+r.code+'   /   '+(r.length/1000).toFixed(2)+' km   /   '+['Amber haze','River dusk','Wet hills'][r.sky]
  $('record').textContent=Number.isFinite(best)?clockText(best):'No runs yet'
  for(const el of document.querySelectorAll('[data-level]')){
    el.setAttribute('aria-pressed',Number(el.dataset.level)===difficulty)
  }
  dirty=true
}
function start(){
  choose()
  view=1
  show('driving')
  sound.wake()
  updateHud()
}
function menu(){show('menu');choose()}
function cycle(){
  if(mode!=='driving')return
  world.look.release()
  view=(view+1)%3
  announce(g,['Cab view','Chase view','Overhead view'][view],1.1)
  updateHud()
}
const bindings=[
  ['W / S','Accelerate / brake'],['A / D','Steer left / right'],['Space','Handbrake'],['Left Shift','Nitrous boost'],
  ['R','Drive / reverse at rest'],['Q / F','Left / right indicator'],['L','Headlights'],
  ['X','Recover on the road (+8 s)'],['T','Restart run'],['C','Change camera'],
  ['Drag / M','Look around / capture mouse'],['H','Centre cab view'],['P / Esc','Pause / resume']
]
function row(a,b){
  return '<div class="entry"><span>'+a+'</span><b>'+b+'</b></div>'
}
function dialog(kind){
  show(kind)
  const finish=kind==='finished',pause=kind==='paused',r=g.route
  const level=difficulties[difficulty]
  $('category').textContent=r.name+'   /   '+level.name
  $('heading').textContent=finish?'Run complete':pause?'Paused':'Controls'
  $('preferences').hidden=finish
  $('preferences').open=false
  $('retry').hidden=!pause&&!(finish&&routes.length>1)
  $('home').hidden=kind==='help'
  if(finish){
    const result=g.sandbox?{record:false,best:records.read(r,level)}:records.finish(g,level)
    const label=g.sandbox?'Sandbox run · Not recorded':result.record?(result.saved?'New personal best':'Session best · Storage unavailable'):'Finish time'
    $('detail').innerHTML='<div class="result"><small>'+label+'</small><strong>'+clockText(g.elapsed+g.penalty)+'</strong></div>'+
      row('Driving time',clockText(g.elapsed))+row('Recovery penalties','+'+g.penalty+' s')+
      row('Top speed',Math.round(g.topSpeed*3.6)+' km/h')+row('Longest flight',g.longest.toFixed(2)+' s')+row('Impacts',g.impacts)+
      row('Personal best',Number.isFinite(result.best)?clockText(result.best):'—')
    $('ok').textContent=routes.length>1?'Next route':'Drive again'
  }else{
    const help='The clock starts when you accelerate. Keep left, steer early and leave space to brake. Cross the chequered line on the road.'
    const instructions='<p>'+help+'</p><div class="bindings">'+bindings.map(pair=>row(...pair)).join('')+'</div>'
    $('detail').innerHTML=pause?row('Time',clockText(g.elapsed+g.penalty))+
      row('To '+r.destination,formatDistance(distance(g)))+
      '<details><summary>Driving controls</summary>'+instructions+'</details>':instructions
    $('ok').textContent=pause?'Resume':'Got it'
  }
  modal.showModal()
  modal.scrollTop=0
}
function togglePause(){
  if(mode==='driving')dialog('paused')
  else if(mode==='paused'){show('driving');sound.wake()}
  else if(mode==='finished'||mode==='help')menu()
}
function formatDistance(d){return d>=1000?(d/1000).toFixed(2)+' km':Math.ceil(d)+' m'}
function put(id,value){
  const el=$(id)
  if(el.textContent!==String(value))el.textContent=value
}
function updateHud(){
  const r=g.route,kmh=Math.abs(g.v)*3.6
  page.dataset.cab=view===0?'yes':'no'
  put('call','Route '+r.code+'  /  '+difficulties[difficulty].name)
  put('target',r.destination);put('distance',formatDistance(distance(g)))
  $('progress').style.transform='scaleX('+clamp(g.s/r.length,0,1)+')'
  put('clock',clockText(g.elapsed+g.penalty))
  $('penalty').hidden=!g.penalty
  if(g.penalty)put('penalty','+'+g.penalty+'s')
  put('speed',Math.round(kmh))
  $('needle').style.transform='scaleX('+Math.min(1,kmh/nitrous.topKph)+')'
  $('nitro').style.transform='scaleX('+clamp(g.nitro,0,1).toFixed(3)+')'
  $('tank').classList.toggle('firing',!!g.firing);$('tank').classList.toggle('spent',!!g.spent)
  put('gear',g.reverse?'R':'D'+g.gear)
  put('rpm',keys.Space?'Handbrake':g.braking?'Braking':g.shift>0?'Shifting':Math.round(g.rpm/10)*10+' RPM')
  put('signal',g.signal&&Math.floor(g.time*2.5)%2===0?(g.signal<0?'◀':'▶'):'')
  let prompt=advice(g)
  if(touch.matches){
    if(!g.started&&g.timer<=0&&!g.reverse)prompt='Hold Go to start'
    else prompt=prompt.replace('W  Accelerate','Hold Go').replace('X  Recover','Reset').replace('X to recover','Reset').replace('then R for drive','then D/R for drive')
  }
  $('prompt').hidden=!prompt
  put('prompt',prompt)
  $('camera').title=['Cab','Chase','Overhead'][view]+' · Change view (C)'
}
$('start').onclick=start
$('prev').onclick=()=>choose(-1)
$('next').onclick=()=>choose(1)
for(const el of document.querySelectorAll('[data-level]')){
  el.onclick=()=>{difficulty=Number(el.dataset.level);choose()}
}
$('controls').onclick=()=>dialog('help')
$('camera').onclick=cycle
$('pause').onclick=togglePause
$('retry').onclick=start
$('home').onclick=menu
$('ok').onclick=()=>{
  if(mode==='finished'){selected=(selected+1)%routes.length;start()}
  else togglePause()
}
modal.addEventListener('cancel',e=>{e.preventDefault();togglePause()})
if(!document.fullscreenEnabled)$('fullscreen').hidden=true
$('fullscreen').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{$('fullscreen').hidden=true}
}
function press(key){
  if(mode!=='driving'||keys[key])return
  keys[key]=true
  action(g,key)
}
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||!world)return
  const k=alias[e.code]||e.code
  if(k==='Escape'&&(modal.open||document.pointerLockElement))return
  if(k==='KeyP'||k==='Escape'){e.preventDefault();togglePause();return}
  if(modal.open)return
  if(mode==='menu'){
    if(k==='KeyA'||k==='KeyD'){
      e.preventDefault();choose(k==='KeyA'?-1:1)
    }
    if(k==='KeyW'||k==='KeyS'){
      e.preventDefault()
      difficulty=(difficulty+(k==='KeyS'?1:2))%3
      choose()
    }
    if(k==='Enter'&&document.activeElement===page)start()
    return
  }
  if(k==='KeyT'){start();return}
  if(k==='KeyC'){cycle();return}
  if(['ShiftLeft','KeyQ','KeyF','Space','KeyW','KeyS','KeyD','KeyA','KeyR','KeyX'].includes(k)){
    e.preventDefault();press(k)
  }
})
addEventListener('keyup',e=>delete keys[alias[e.code]||e.code])
function loseFocus(){if(mode==='driving')dialog('paused')}
addEventListener('blur',loseFocus)
document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus()})
addEventListener('resize',()=>{dirty=true})

const touchGroups=[[['A','←'],['D','→']],[['R','D/R'],['X','Reset']],[['ShiftLeft','Boost'],['S','Brake'],['W','Go']]]
for(const group of touchGroups){
  const wrap=document.createElement('div')
  for(const [name,label] of group){
    const el=document.createElement('button'),key=name.length>1?name:'Key'+name
    el.dataset.key=name;el.textContent=label
    el.addEventListener('pointerdown',e=>{
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId,key)
      el.classList.add('held')
      press(key)
    })
    el.addEventListener('lostpointercapture',e=>{
      pointers.delete(e.pointerId)
      if(![...pointers.values()].includes(key)){
        el.classList.remove('held')
        delete keys[key]
      }
    })
    el.addEventListener('click',e=>{if(e.detail===0){press(key);delete keys[key]}})
    el.oncontextmenu=()=>false
    wrap.append(el)
  }
  $('keys').append(wrap)
}
function frame(t){
  const dt=clamp((t-last)/1000,0,.15)
  last=t
  let display=g
  if(mode==='driving'){
    display=advance(g,dt,h=>tick(g,h,keys))
    if(g.done)dialog('finished')
    else updateHud()
  }
  sound.update(g,mode==='driving',view===0)
  if(dirty||mode==='driving'||(mode==='menu'&&!reduced&&settings.motion)){
    world.draw(display,mode==='menu'||mode==='help',view,reduced?0:t/1000)
    dirty=false
  }
  requestAnimationFrame(frame)
}
async function launch(){
  choose()
  world=createView()
  await world.prepare(g)
  frame(0)
  $('loading').hidden=true
}
function failed(error){
  $('loading').hidden=true
  $('error').hidden=false
  console.error(error)
}
window.renderReady=decodedMaps.then(launch).catch(failed)
