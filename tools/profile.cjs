'use strict'
// Diagnostic only. Count submissions, including depth and secondary passes,
// and compare fixed-camera medians with one source of work masked at a time.
module.exports=async function profile(){
  const {pose,cab,camera}=world
  const scene=pose.parent
  if(!scene)throw Error('Need a rendered scene')
  stage({s:options.from})
  let renderer
  const hook=scene.onBeforeRender
  scene.onBeforeRender=r=>{renderer=r}
  renderShot()
  scene.onBeforeRender=hook
  const count={},groups=new Map()
  const identify=m=>{
    let ancestor=m
    while(ancestor.parent&&ancestor.parent!==scene)ancestor=ancestor.parent
    if(ancestor===pose||ancestor===cab.root)return 'bus'
    if(ancestor.userData.hubs)return 'cars'
    return m.name||m.material.name||'other'
  }
  const original=renderer.renderBufferDirect
  const info=renderer.info.render
  renderer.renderBufferDirect=function(cam,fog,geo,mat,obj,group){
    const id=identify(obj)
    const pass=cam===camera?'scene':cam.isOrthographicCamera?'shadows':'aux'
    const row=(count[id]??={})[pass]??={calls:0,tri:0}
    const n=info.triangles
    original.call(this,cam,fog,geo,mat,obj,group)
    row.calls++;row.tri+=info.triangles-n
  }
  renderShot()
  renderer.renderBufferDirect=original
  scene.traverseVisible(m=>{
    if(!m.isMesh)return
    const id=identify(m)
    if(!groups.has(id))groups.set(id,[])
    groups.get(id).push(m)
  })
  sync()
  const times={},variants=[
    ['all'],['shadows'],['buildings'],['cars'],['bus'],['ground','grass','carriageway'],
    ['plants','detail','crown','wood','forest','fronds'],['detail'],['fronds'],['all-end']
  ]
  for(let i=-4;i<(options.frames||24);i++){
    for(let j=0;j<variants.length;j++){
      const [name,...list]=variants[(j+i+variants.length)%variants.length]
      const hide=(list.length?list:[name]).flatMap(key=>groups.get(key)||[])
      if(name==='shadows')renderer.shadowMap.autoUpdate=false
      hide.forEach(m=>{m.visible=false})
      const start=performance.now()
      renderShot()
      sync()
      const elapsed=performance.now()-start
      hide.forEach(m=>{m.visible=true})
      renderer.shadowMap.autoUpdate=true
      if(i>=0)(times[name]??=[]).push(elapsed)
    }
  }
  return {count,times,error:gl.getError()}
}
