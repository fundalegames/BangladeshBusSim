'use strict'
let variant=0
function bend(s){return roadX(s,variant)}
function yaw(s){return -roadHeading(s,variant)}
function point(s,x,y){return [bend(s)+x,y,-s]}
function chunk(index,route){
  const root=new T.Group(),from=index*84
  const objects=Terrain.sites(index,route)
  const height=(x,s)=>Terrain.sample(x,s,route)
  carriageway(root,from,from+84,route)
  delta(root,index,route,objects)
  woodland(root,index,route,objects,height)
  const footprints=objects.filter(o=>['block','stall','shed','stack','wall'].includes(o.type))
  meadow(root,index,route,height,footprints)
  rice(root,index,route,height,footprints)
  streetscape(root,objects)
  roadside(root,index,route,objects,height)
  infrastructure(root,index,route,objects)
  bridge(root,index,route)
  waterSheet(root,index,route,Terrain.table,12)
  marsh(root,index,route)
  industry(root,index,route)
  return root
}
// Feed the six nearest lamps to the shaders. Each fades out as it reaches
// the distance of the seventh, so the set can change without a visible step.
function lightLamps(chunks,pose){
  const near=[],x=pose.position.x,z=pose.position.z-16
  for(const m of chunks.values())for(const lamp of m.userData.lamps||[])near.push([Math.hypot(lamp[0]-x,lamp[2]-z)*(lamp[3]<5?1.5:1),lamp])
  near.sort((a,b)=>a[0]-b[0])
  const limit=Math.min(near[6]?near[6][0]:Infinity,95)
  atmosphere.lamps.value.forEach((v,i)=>{
    if(!near[i])return v.set(0,-99,0,0)
    const [d,[a,b,c,power]]=near[i]
    v.set(a,b,c,power*clamp((limit-d)/14,0,1))
  })
}
function createView(){
  const canvas=document.createElement('canvas'),gl=openContext(canvas)
  const renderer=new T.WebGLRenderer({canvas,context:gl})
  bindVolume(gl)
  document.querySelector('#scene').append(canvas)
  const scene=new T.Scene(),climate=weather(scene,renderer)
  preparePaving(renderer)
  const post=pipeline(renderer,climate.sun,climate.outer),heat=[new T.Vector4(),new T.Vector4()]
  const camera=new T.PerspectiveCamera(56,1,.045,470)
  const cab=makeCab(),chunks=new Map(),pose=vehicle()
  scene.add(pose,cab.root)
  const updateCars=trafficPool(scene)
  let width,height,previous,quality=-1,index=0,lastMirror=-1,lastView=-1,lastReverse=false
  let unseen=false,ratio=1,dynamic=1,perf={},prevClock=0
  const look=controlsForView()
  const reflect=reflections(scene,renderer),effects=particleSystem(renderer),rig=cameraRig()
  const frameStats=renderer.info
  frameStats.autoReset=false
  function resize(){
    width=innerWidth;height=innerHeight
    ratio=Math.min(devicePixelRatio,2,Math.sqrt(8300000/width/height))
    renderer.setPixelRatio(ratio);renderer.setSize(width,height)
    camera.aspect=width/height
    fit()
  }
  // The canvas keeps its full size. Only the scene behind it is scaled.
  function fit(){
    const p=presets[settings.quality],k=ratio*p.scale*dynamic
    post.resize(Math.max(64,Math.round(width*k/2)*2),Math.max(64,Math.round(height*k/2)*2),p)
    lighting.coverage=post.coverage;lighting.sceneTarget=post.target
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
        m.target=new T.WebGLRenderTarget(w,m.reverse?p.mirror:p.mirror*2,{minFilter:T.LinearFilter,generateMipmaps:false,type:T.HalfFloatType,format:T.RGBFormat,stencilBuffer:false})
        m.pane.material.map=m.target.texture
        m.pane.material.needsUpdate=true
      }
      m.cam.far=m.reverse?65:Math.min(p.range,175);m.cam.updateProjectionMatrix()
      renderer.render(scene,viewAs(m.cam,camera),m.target,true)
    }
    renderer.shadowMap.autoUpdate=true
    pose.visible=false
    cab.interior.visible=true
    index=1-index
  }
  // Create the chunks around the bus and drop the ones it has left behind.
  function stream(route,s){
    const p=presets[settings.quality],i=Math.floor(s/84)
    const changed=previous!==route||quality!==settings.quality
    if(changed){
      for(const m of chunks.values())dispose(m)
      chunks.clear()
      quality=settings.quality
      lighting.ao=p.ao
      for(const m of materials.values())m.aoMapIntensity=p.ao
      resize()
      previous=route;variant=route.sky
      // Keep one fog object: r94 re-initialises every draw once it is replaced.
      scene.fog=scene.fog||new T.Fog(0xffffff)
      scene.fog.near=p.range*.72;scene.fog.far=p.range+36
    }
    const span=Math.ceil((p.range+65)/84)
    for(const [id,m] of chunks)if(Math.abs(i-id)>span){dispose(m);chunks.delete(id)}
    for(let id=i-span;id<=i+span;id++)if(!chunks.has(id)){
      const m=chunk(id,route)
      scene.add(m);chunks.set(id,m)
      // Scenery never moves. Settle its matrices once and skip it afterwards.
      m.updateMatrixWorld(true)
      m.updateMatrixWorld=()=>{}
    }
    return changed
  }
  // Build the opening scenery and compile its shaders before the first frame.
  function prepare(g){
    stream(g.route,g.s);unseen=true
    climate.outer.visible=presets[settings.quality].cascades>1
    const flat=new T.Scene(),quad=new T.PlaneBufferGeometry(2,2)
    for(const m of screens)flat.add(new T.Mesh(quad,m))
    const far=climate.outer.visible?null:climate.outer
    if(far)scene.remove(far)
    const ready=precompile(renderer,gl,camera,[scene,effects.scene,flat])
    if(far)scene.add(far)
    return ready
  }
  function draw(g,menu,view,clock){
    const route=g.route,p=presets[settings.quality]
    frameStats.reset()
    const s=g.s,first=!menu&&view===0
    const changed=stream(route,s)||unseen
    unseen=false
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
    const t=menu?clock:g.time
    climate.update(g,pose,p,settings.lights,t)
    atmosphere.clockSeconds.value=t
    atmosphere.windTime.value=settings.motion?t:0
    atmosphere.cutoff.value=p.range+36
    const switching=lastView!==(menu?-1:view)
    if(switching){
      look.release();look.reset()
      if(!menu&&lastView>=0&&settings.motion)renderer.domElement.animate?.([{opacity:.45},{opacity:1}],{duration:210})
    }
    lastView=menu?-1:view
    const snap=switching||changed||cut!==g.reset,boost=menu?0:g.boost||0
    if(camera.parent)camera.parent.remove(camera)
    camera.near=first ? .027 : .095
    if(first){
      cab.update(g,settings.motion)
      cab.eyes.rotation.set(-.201+look.look.y,look.look.x,0,'YXZ')
      cab.eyes.add(camera)
      // The cab keeps its own spring seat. Only boost adds a fine tremor.
      const buzz=settings.motion?.0016*boost+.004*rig.shake()**2:0
      camera.position.set(rig.wave(g.time,1)*buzz,rig.wave(g.time,2)*buzz,0);camera.rotation.set(0,0,rig.wave(g.time,3)*buzz*.4)
      camera.fov=Math.min(108,settings.fov+(settings.motion?9*boost:0))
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
      rig.update(camera,g,pose,view,snap)
    }
    lightLamps(chunks,pose)
    waterY=Terrain.spans(s,route.bridges)<124?-4.6:-.009
    reflect(camera,pose,cab,chunks,t,switching||changed)
    camera.updateMatrixWorld(true)
    effects.update(g,pose,camera,p,menu)
    haze(g,boost,menu)
    post.draw(scene,camera,{preset:p,pose,heat,cab:first,exposure:1,effects:effects.scene,burst:settings.motion?boost*(first?.4:.68):0,cut:snap,
      blur:settings.blur&&settings.motion&&!menu?p.blur:0})
    cut=g.reset
    const ms=(clock-prevClock)*1000
    prevClock=clock
    perf={ms,calls:frameStats.render.calls,triangles:frameStats.render.triangles,...frameStats.memory,ratio:ratio*p.scale*dynamic}
    if(!menu&&ms>0&&ms<180){
      mean+=.045*(ms-mean)
      if(++count>=90){
        count=0
        const target=clamp(mean>25?dynamic-.09:mean<17.6?dynamic+.04:dynamic,.62,1)
        if(Math.abs(target-dynamic)>.01){dynamic=target;fit()}
      }
    }
  }
  // Screen position, radius and strength of the hot air behind the exhausts.
  function haze(g,boost,menu){
    const place=(out,x,y,z,radius,strength)=>{
      const p=new T.Vector3(x,y,z).applyQuaternion(pose.quaternion).add(pose.position),d=p.distanceTo(camera.getWorldPosition(new T.Vector3()))
      p.project(camera)
      out.set(p.x*.5+.5,p.y*.5+.5,radius/d*camera.projectionMatrix.elements[5]*.5,p.z<1&&d>1&&!menu&&pose.visible?strength:0)
    }
    place(heat[0],TAILPIPE[0],TAILPIPE[1]+.5,TAILPIPE[2]+.9,1.1,.1+.32*(g.throttle||0))
    place(heat[1],0,1.3,15.5+3*boost,2.9,1.5*boost)
  }
  let mean=17,count=0,cut=0
  return {draw,prepare,look,stats:()=>perf,cab,camera,pose,gl,renderer,post,effects,rig,showSky:climate.show}
}
