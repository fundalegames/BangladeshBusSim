'use strict'
let variant=0
function bend(s){return roadX(s,variant)}
function yaw(s){return -roadHeading(s,variant)}
function point(s,x,y){return [bend(s)+x,y,-s]}
function chunk(index,route){
  const root=new T.Group(),from=index*84
  const objects=Terrain.sites(index,route)
  const height=(x,s)=>Terrain.sample(x,s,route)
  carriageway(root,from,from+84)
  delta(root,index,route,objects)
  woodland(root,index,route,objects,height)
  const footprints=objects.filter(o=>o.type==='block'||o.type==='stall')
  meadow(root,index,route,height,footprints)
  rice(root,index,route,height,footprints)
  streetscape(root,objects)
  infrastructure(root,index,route,objects)
  bridge(root,index,route)
  return root
}
function createView(){
  const renderer=new T.WebGLRenderer({antialias:presets[settings.quality].aa})
  document.querySelector('#scene').append(renderer.domElement)
  const scene=new T.Scene(),climate=weather(scene,renderer)
  const camera=new T.PerspectiveCamera(56,1,.045,470)
  const cab=makeCab(),chunks=new Map(),pose=vehicle()
  scene.add(pose,cab.root)
  const updateCars=trafficPool(scene)
  let width,height,previous,quality=-1,index=0,lastMirror=-1,lastView=-1,lastReverse=false
  let ratio=1,perf={},prevClock=0
  const look=controlsForView()
  const reflect=reflections(scene,renderer),blur=objectBlur(renderer,scene)
  const frameStats=renderer.info
  frameStats.autoReset=false
  function resize(){
    width=innerWidth;height=innerHeight
    ratio=Math.min(devicePixelRatio,presets[settings.quality].pixel,Math.sqrt(2800000/width/height))
    renderer.setPixelRatio(ratio);renderer.setSize(width,height)
    camera.aspect=width/height
  }
  addEventListener('resize',resize)
  function mirrors(g,reset){
    const p=presets[settings.mirrors==='auto'||settings.mirrors==null?settings.quality:settings.mirrors]
    if(!reset&&g.time>=lastMirror&&g.time-lastMirror<.5/p.hz)return
    const both=reset||!cab.mirrors[0].target||cab.mirrors[0].target.width!==p.mirror
    lastMirror=g.time
    // Omit the glass panes and interior during the two rearward passes.
    cab.interior.visible=false
    pose.visible=true
    renderer.shadowMap.autoUpdate=false
    for(let i=0;i<cab.mirrors.length;i++){
      const m=cab.mirrors[i]
      if(m.reverse?!g.reverse:(!both&&i!==index))continue
      const w=m.reverse?p.mirror*2:p.mirror
      if(!m.target||m.target.width!==w){
        m.target?.dispose()
        m.target=new T.WebGLRenderTarget(w,m.reverse?p.mirror:p.mirror*2,{minFilter:T.LinearFilter,generateMipmaps:false})
        m.pane.material.map=m.target.texture
        m.pane.material.needsUpdate=true
      }
      m.cam.far=m.reverse?65:Math.min(p.range,175);m.cam.updateProjectionMatrix()
      renderer.render(scene,m.cam,m.target,true)
    }
    renderer.shadowMap.autoUpdate=true
    pose.visible=false
    cab.interior.visible=true
    index=1-index
  }
  function draw(g,menu,view,clock){
    const route=g.route,p=presets[settings.quality]
    frameStats.reset()
    const s=g.s,i=Math.floor(s/84),first=!menu&&view===0
    const changed=previous!==route||quality!==settings.quality
    if(changed){
      for(const m of chunks.values())dispose(m)
      chunks.clear()
      quality=settings.quality
      lighting.ao=p.ao
      for(const m of materials.values())m.aoMapIntensity=p.ao
      resize()
      previous=route;variant=route.sky
      scene.fog=new T.Fog([0xcedbea,0xf9bc8c,0xb8cbd5][variant],p.range*.72,p.range+36)
    }
    const span=Math.ceil((p.range+65)/84)
    for(const [id,m] of chunks)if(Math.abs(i-id)>span){dispose(m);chunks.delete(id)}
    for(let id=i-span;id<=i+span;id++)if(!chunks.has(id)){
      const m=chunk(id,route)
      scene.add(m);chunks.set(id,m)
    }
    for(const [id,m] of chunks){
      const dist=Math.abs(id*84+42-s)
      m.visible=dist<p.range+103
      for(const child of m.children){
        if(child.name==='plume')child.visible=dist<139
        if(child.name==='detail')child.visible=dist<139
        if(child.name==='wood'||child.name==='fronds'||child.name==='crown')child.visible=dist<p.range+93
      }
    }
    pose.visible=!first
    positionVehicle(pose,g)
    const cars=updateCars(g,menu,view)
    cab.root.position.copy(pose.position);cab.root.quaternion.copy(pose.quaternion)
    cab.root.visible=first
    atmosphere.truckPivot.value.set(pose.position.x,pose.position.z,Math.sin(pose.rotation.y),Math.cos(pose.rotation.y))
    climate(g,pose,p,settings.lights)
    const t=menu?clock:g.time
    atmosphere.clockSeconds.value=t
    atmosphere.windTime.value=settings.motion?t:0
    atmosphere.cutoff.value=p.range+36
    const switching=lastView!==(menu?-1:view)
    if(switching){
      look.release();look.reset()
      if(!menu&&lastView>=0&&settings.motion)renderer.domElement.animate?.([{opacity:.45},{opacity:1}],{duration:210})
    }
    lastView=menu?-1:view
    if(camera.parent)camera.parent.remove(camera)
    camera.near=first ? .027 : .095
    if(first){
      cab.update(g,settings.motion)
      cab.eyes.rotation.set(-.201+look.look.y,look.look.x,0,'YXZ')
      cab.eyes.add(camera)
      camera.position.set(0,0,0);camera.rotation.set(0,0,0)
      camera.fov=settings.fov
      camera.updateProjectionMatrix()
      mirrors(g,switching||changed||!!g.reverse!==lastReverse)
      lastReverse=!!g.reverse
    }else if(menu){
      const narrow=width/height<=1,x=g.x,sway=settings.motion?Math.sin(clock*.24)*.48:0
      camera.fov=narrow?Math.min(87,50/Math.pow(camera.aspect,.68)):Math.max(32,46/Math.pow(camera.aspect,.54))
      camera.position.set(x-8.24+sway,2.37+Math.cos(clock*.27)*.17,-8.65-sway)
      camera.lookAt(new T.Vector3(x,1.71,2.73))
      camera.updateProjectionMatrix()
      camera.projectionMatrix.elements[8]=narrow ? .025 : -.39
      camera.projectionMatrix.elements[9]=narrow ? -.086 : -.058
    }else{
      const chase=view===1,narrow=Math.max(0,1.35-camera.aspect)
      camera.fov=(chase?56:60)+narrow*15
      camera.updateProjectionMatrix()
      const local=(x,y,z)=>new T.Vector3(x,y,z).applyAxisAngle(new T.Vector3(0,1,0),pose.rotation.y).add(pose.position)
      camera.position.copy(chase?local(0,6.96,21.2):local(4.65,13.8,9.1))
      camera.lookAt(chase?local(0,.29,-10.6):local(0,0,4.5))
    }
    waterY=Terrain.spans(s,route.bridges)<124?-4.6:-.009
    reflect(camera,pose,cab,chunks,t,switching||changed)
    if(!blur(camera,settings.quality===2?[pose,...cars.filter(m=>m?.visible)]:[pose],t,switching||changed))renderer.render(scene,camera)
    const ms=(clock-prevClock)*1000
    prevClock=clock
    perf={ms,calls:frameStats.render.calls,triangles:frameStats.render.triangles,...frameStats.memory,ratio}
    if(!menu&&ms>0&&ms<180){
      mean+=.045*(ms-mean)
      if(++count>=120){
        count=0
        const max=Math.min(devicePixelRatio,p.pixel,Math.sqrt(2800000/width/height))
        const target=Math.min(max,mean>24?Math.max(.72,ratio-.14):mean<17.1?ratio+.07:ratio)
        if(Math.abs(target-ratio)>.01){ratio=target;renderer.setPixelRatio(ratio)}
      }
    }
  }
  let mean=17,count=0
  return {draw,look,stats:()=>perf,cab,camera,pose}
}
