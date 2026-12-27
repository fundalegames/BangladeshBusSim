'use strict'
// GPU milliseconds per material and pass, from timer queries. Each group keeps
// a low percentile over many frames, so `idle` estimates the cost on a free GPU
// even while another program is competing for it. `median` includes that load.
module.exports=async function passes(){
  stage({route:options.route,s:options.from})
  const r=world.renderer,q=world.gl,ext=q.getExtension('EXT_disjoint_timer_query_webgl2')
  if(!ext)throw Error('Timer queries are unavailable. Use --adapter=d3d11.')
  let scene=world.pose,pass='',open=null,list=[]
  while(scene.parent)scene=scene.parent
  const stop=()=>{if(open!==null){q.endQuery(ext.TIME_ELAPSED_EXT);open=null}}
  const {render,renderBufferDirect}=r
  r.render=function(s,camera,target,...rest){
    const outer=pass
    stop()
    pass=s!==scene?'post':atmosphere.capture.value?'reflect':target===world.post.target?'main':'mirror'
    try{return render.call(this,s,camera,target,...rest)}finally{stop();pass=outer}
  }
  r.renderBufferDirect=function(camera,fog,geometry,material,object,group){
    const depth=material.isMeshDepthMaterial,name=(depth?object.material:material).name||'other'
    const tag=pass==='post'?'post':(depth?'shadow':pass)+' '+name
    if(open!==tag){
      stop()
      const query=q.createQuery()
      q.beginQuery(ext.TIME_ELAPSED_EXT,query);open=tag;list.push([tag,query])
    }
    return renderBufferDirect.call(this,camera,fog,geometry,material,object,group)
  }
  const rows=[],frames=options.frames||40
  for(let i=-8;i<frames;i++){
    list=[]
    where(options.from+i*.9,4+i/24)
    renderShot();q.flush()
    for(let k=0;k<900&&!list.every(([,x])=>q.getQueryParameter(x,q.QUERY_RESULT_AVAILABLE));k++)await new Promise(done=>setTimeout(done,2))
    const row={}
    for(const [tag,x] of list){row[tag]=(row[tag]||0)+q.getQueryParameter(x,q.QUERY_RESULT)/1e6;q.deleteQuery(x)}
    if(i>=0)rows.push(row)
  }
  Object.assign(r,{render,renderBufferDirect})
  const groups={},total={idle:0,median:0}
  for(const key of new Set(rows.flatMap(Object.keys))){
    const v=rows.map(row=>row[key]||0).sort((a,b)=>a-b),mean=v.slice(0,Math.ceil(v.length*.75)).reduce((a,b)=>a+b,0)/Math.ceil(v.length*.75)
    // Work that is not done every frame is charged by its average instead.
    const idle=v[0]===0||key.startsWith('shadow')||key.startsWith('reflect')?Math.min(mean,v[v.length>>1]):v[Math.floor(v.length*.12)]
    groups[key]=[idle,v[v.length>>1]].map(x=>+x.toFixed(2))
    total.idle+=idle;total.median+=v[v.length>>1]
  }
  const sorted=Object.fromEntries(Object.entries(groups).sort((a,b)=>b[1][0]-a[1][0]))
  return {idle:+total.idle.toFixed(1),median:+total.median.toFixed(1),groups:sorted,error:q.getError()}
}
