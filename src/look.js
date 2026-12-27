'use strict'
// Every level keeps the same picture. The steps trade internal resolution,
// samples and refresh rates. `scale` is relative to the canvas.
const presets=[
  {name:'Low',farShadow:1,contact:0,roadStep:.55,scale:.58,samples:0,shadow:1024,cascades:1,mirror:64,hz:6,range:168,ao:0,aoTaps:0,fogSteps:11,bloom:4,skyRows:3,
    reflect:256,reflectHz:12,cube:0,sharp:.55,foliage:.5,crops:13,particles:900,flame:14,blur:0},
  {name:'Medium',farShadow:3,contact:5,roadStep:.4,scale:.7,samples:2,shadow:1536,cascades:2,mirror:128,hz:12,range:231,ao:.85,aoTaps:7,fogSteps:17,bloom:5,skyRows:5,
    reflect:512,reflectHz:20,cube:1,sharp:.5,foliage:.85,crops:18,particles:2200,flame:22,blur:.45},
  {name:'High',farShadow:2,contact:7,roadStep:.32,scale:.9,samples:4,shadow:2048,cascades:2,mirror:256,hz:20,range:273,ao:1,aoTaps:10,fogSteps:24,bloom:6,skyRows:8,
    reflect:768,reflectHz:30,cube:1,sharp:.35,foliage:1.1,crops:22,particles:3200,flame:30,blur:.55},
  {name:'Ultra',farShadow:1,contact:9,roadStep:.26,scale:1,samples:4,shadow:3072,cascades:2,mirror:384,hz:30,range:315,ao:1,aoTaps:13,fogSteps:32,bloom:7,skyRows:12,
    reflect:1024,reflectHz:60,cube:2,sharp:.3,foliage:1.35,crops:26,particles:4200,flame:38,blur:.6},
  {name:'Cinematic',farShadow:1,contact:12,roadStep:.22,scale:1.25,samples:8,shadow:4096,cascades:2,mirror:512,hz:60,range:357,ao:1,aoTaps:16,fogSteps:48,bloom:7,skyRows:16,
    reflect:1536,reflectHz:240,cube:2,sharp:.22,foliage:1.6,crops:30,particles:6000,flame:48,blur:.7}
]
const settings={blur:!matchMedia('(prefers-reduced-motion: reduce)').matches,quality:1,fov:76,sensitivity:1,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,lights:true,sound:true}
try{Object.assign(settings,JSON.parse(localStorage.getItem('bbs-view-1')||'{}'))}catch{}
if(!Number.isInteger(settings.quality)||!presets[settings.quality])settings.quality=1
if(![0,1,2,3,4].includes(settings.mirrors))settings.mirrors='auto'
settings.fov=clamp(Number(settings.fov)||76,50,96)
settings.sensitivity=clamp(Number(settings.sensitivity)||1,.25,2.5)
function controlsForView(){
  const surface=document.querySelector('#scene')
  const look={x:0,y:0}
  const active=()=>mode==='driving'&&view===0
  const locked=()=>document.pointerLockElement===surface
  const reset=()=>{look.x=0;look.y=0}
  let drag=null
  function release(){
    drag=null
    if(locked())document.exitPointerLock()
  }
  function lock(){
    if(!active())return
    if(locked())return release()
    const fail=()=>announce(g,'Drag on the windscreen to look around')
    if(!surface.requestPointerLock)return fail()
    try{surface.requestPointerLock()?.catch(fail)}catch{fail()}
  }
  function pan(dx,dy){
    const rate=.0028*settings.sensitivity
    look.x=clamp(look.x-dx*rate,-1.86,1.86)
    look.y=clamp(look.y-dy*rate,-1.03,.82)
  }
  surface.addEventListener('pointerdown',e=>{
    if(!active()||locked())return
    surface.setPointerCapture(e.pointerId);drag=e
  })
  surface.addEventListener('pointermove',e=>{
    if(!active()||locked()||!drag||drag.pointerId!==e.pointerId)return
    pan(e.clientX-drag.clientX,e.clientY-drag.clientY);drag=e
  })
  surface.addEventListener('lostpointercapture',()=>{drag=null})
  surface.addEventListener('dblclick',reset)
  document.addEventListener('mousemove',e=>{if(active()&&locked())pan(e.movementX,e.movementY)})
  document.addEventListener('pointerlockerror',()=>announce(g,'Mouse capture unavailable · Drag to look'))
  addEventListener('keydown',e=>{
    if(e.repeat||mode!=='driving')return
    if(e.code==='KeyM')lock()
    if(e.code==='KeyH')reset()
    if(e.code==='KeyL'){settings.lights=!settings.lights;announce(g,settings.lights?'Headlights on':'Headlights off')}
  })
  settings.sandbox=!!settings.sandbox
  settings.sound=settings.sound!==false
  nitrous.unlimited=settings.sandbox
  const switches=['motion','blur','sound','sandbox']
  for(const k of ['quality','motion','blur','sound','sandbox','sensitivity','fov','mirrors']){
    const el=$(k)
    if(switches.includes(k))el.checked=settings[k]
    else el.value=settings[k]??'auto'
    el.oninput=()=>{
      settings[k]=switches.includes(k)?el.checked:el.value==='auto'?'auto':+el.value
      try{localStorage.setItem('bbs-view-1',JSON.stringify(settings))}catch{}
      if(k==='sandbox')nitrous.unlimited=settings.sandbox
      dirty=true
    }
  }
  return {look,release,reset}
}
