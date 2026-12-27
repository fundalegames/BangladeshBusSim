'use strict'
// Exterior cameras. The chase boom is a set of damped springs in world space,
// so the coach surges, leans and flies within the frame instead of being
// welded to it. All shake is bounded and disabled with camera motion.
function cameraRig(){
  const pos=new T.Vector3(),aim=new T.Vector3(),want=new T.Vector3(),look=new T.Vector3()
  const spring=(value=0)=>({value,speed:0,to(target,stiffness,dt,damping=1){
    // Semi-implicit and split, so long frames stay stable.
    const n=Math.ceil(dt*120)||0,h=dt/Math.max(1,n),c=2*damping*Math.sqrt(stiffness)
    for(let i=0;i<n;i++){this.speed+=((target-this.value)*stiffness-this.speed*c)*h;this.value+=this.speed*h}
    return this.value
  },set(v){this.value=v;this.speed=0;return v}})
  const yawing=spring(),lift=spring(),reach=spring(17),fov=spring(55),bank=spring(),side=spring()
  let trauma=0,lastTime=0,lastEvent=0,clear=1,events=null
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
  const wave=(t,k)=>Math.sin(t*37.1+k*1.7)*.5+Math.sin(t*23.3+k*4.1)*.34+Math.sin(t*61.7+k*2.9)*.16
  // Fraction of the boom that is clear of buildings, cut banks and stalls.
  function unobstructed(g,x,z){
    let best=1
    const ax=g.cx,as=g.cs,dx=x-ax,ds=-z-as
    for(const o of g.obstacles||[]){
      if(o.type!=='block'&&o.type!=='stall'&&o.type!=='bank')continue
      const c=Math.cos(o.heading),n=Math.sin(o.heading)
      const px=(ax-o.cx)*c-(as-o.cs)*n,ps=(ax-o.cx)*n+(as-o.cs)*c
      const vx=dx*c-ds*n,vs=dx*n+ds*c,w=o.w+.7,l=o.l+.7
      let lo=0,hi=1
      for(const [p,v,e] of [[px,vx,w],[ps,vs,l]]){
        if(Math.abs(v)<1e-6){if(Math.abs(p)>e)hi=-1;continue}
        const a=(-e-p)/v,b=(e-p)/v
        lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
      }
      if(lo<hi&&lo>0)best=Math.min(best,lo)
    }
    return best
  }
  function update(camera,g,pose,view,snap){
    const dt=clamp(g.time-lastTime,0,.1)
    if(g.time<lastTime||g.time-lastTime>1||events!==g.events){snap=true;lastEvent=g.eventId||0;events=g.events;trauma=0}
    lastTime=g.time
    const v=Math.abs(g.v),boost=g.boost||0,fast=clamp(v/56,0,1.75),motion=settings.motion?1:0
    for(const e of g.events||[])if(e.id>lastEvent){
      lastEvent=e.id
      if(e.kind==='hit')trauma=Math.min(1,trauma+.16+e.impact*.045)
      else if(e.kind==='land')trauma=Math.min(1,trauma+clamp(e.impact*.07,0,.4))
      else trauma=Math.max(trauma,.14)
    }
    trauma=Math.max(0,trauma-dt*1.5)
    const narrow=Math.max(0,1.35-camera.aspect)*15
    const chase=view===1
    // Look partly where the coach is going, so a slide reads as a slide.
    const course=v>4&&g.v>0?wrap(Math.atan2(g.vx,g.vs)-g.heading):0
    const heading=g.heading+clamp(course,-.6,.6)*.45
    const wantFov=(chase?53:58)+narrow+(chase?motion:0)*(9*clamp(fast,0,1)+4*Math.max(0,fast-1)+13*boost)
    const wantReach=16.2+1.1*fast+1.9*boost
    if(snap){
      yawing.set(heading);lift.set(g.bounce||0);reach.set(wantReach);fov.set(wantFov);bank.set(0);side.set(0);clear=1
    }else{
      const near=yawing.value+wrap(heading-yawing.value)
      yawing.to(near,30,dt)
      lift.to(g.bounce||0,19,dt,.9)
      // Acceleration stretches the boom and braking lets the coach run back.
      reach.to(wantReach+motion*clamp(g.accel||0,-8,14)*.13,14,dt,.95)
      fov.to(wantFov,16,dt)
      bank.to(motion*clamp(-g.v*g.omega*.0032,-.035,.035),12,dt)
      side.to(motion*clamp(g.v*g.omega*.055,-.6,.6),9,dt)
    }
    const s=Math.sin(yawing.value),c=Math.cos(yawing.value)
    const buzz=motion*(.006*clamp(fast-.5,0,1)+.02*boost+.0035*Math.min(3,Math.abs(g.bounceSpeed||0)))
    const kick=motion*trauma*trauma*.4+buzz,t=g.time
    if(chase){
      const l=Physics.coach.l,length=reach.value,height=5.15-.45*Math.min(1,fast)
      look.set(g.cx+s*15+c*side.value*.5,1.35+lift.value*.55,-g.cs-c*15+s*side.value*.5)
      want.set(g.cx-s*length+c*side.value,height+lift.value*.42,-g.cs+c*length+s*side.value)
      const free=unobstructed(g,want.x,want.z)
      clear=snap?free:free<clear?clear+(free-clear)*(1-Math.exp(-dt*14)):clear+(free-clear)*(1-Math.exp(-dt*1.8))
      const k=Math.max(.42,clear)
      pos.set(g.cx+(want.x-g.cx)*k,want.y+(1-k)*3.2,-g.cs+(want.z+g.cs)*k)
      pos.y=Math.max(pos.y,Terrain.sample(pos.x,-pos.z,g.route)+1.3)
    }else{
      const local=(x,y,z,out)=>out.set(g.cx+c*x+s*(Physics.coach.l-z),y,-g.cs+s*x-c*(Physics.coach.l-z))
      local(4.65,13.8+lift.value*.3,9.1,pos);local(0,0,4.5,look)
    }
    camera.position.set(pos.x+wave(t,1)*kick*.55,pos.y+wave(t,2)*kick*.5,pos.z+wave(t,3)*kick*.4)
    camera.fov=fov.value
    camera.updateProjectionMatrix()
    aim.set(look.x+wave(t,4)*kick,look.y+wave(t,5)*kick,look.z)
    camera.lookAt(aim)
    camera.rotateZ(bank.value+wave(t,6)*kick*.018)
  }
  return {update,shake:()=>trauma,wave,unobstructed}
}
