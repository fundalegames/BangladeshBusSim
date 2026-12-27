'use strict'
// Two staggered streams, each with a near-side and passing lane. Planning
// runs at 10 Hz. Cars still integrate, contact and interpolate with the bus.
const Traffic=(()=>{
  const {clamp,seed,centre,heading,lane}=typeof module!=='undefined'?require('./road.js'):Road
  const span=1200
  function spawn(c,s,sky){
    c.cs=s;c.cx=centre(s,sky)+lane(c.dir,c.lane)
    c.heading=heading(s,sky)+(c.dir<0?Math.PI:0)
    c.targetLane=c.lane;c.blink=0;c.signal=0;c.stunned=0
    c.omega=c.steer=c.command=c.changeTime=0
    c.v=c.target=c.cruise;c.vx=c.v*Math.sin(c.heading);c.vs=c.v*Math.cos(c.heading)
    c.braking=false
    c.generation++
  }
  function populate(g,density,body){
    const n=Math.round(2*density*span/1000),spacing=span/n
    const rand=seed(34892+137*g.route.sky)
    g.spacing=spacing;g.nextPlan=0;g.random=rand
    for(const dir of [1,-1]){
      for(let j=0;j<n;j++){
        // Perturb a stratified distribution, maintaining one open lane per
        // carriageway and a launch gap around the bus.
        const i=g.traffic.length
        const c=body(i+1,'car')
        c.dir=dir;c.lane=(j+Number(rand()<.29))%2
        c.cruise=14.1+10.5*rand()+c.lane*2.4
        c.cooldown=1.3+rand()*10
        c.generation=0
        let s=-span/2+(j+.53+(rand()-.5)*.59)*spacing
        if(dir>0&&s> -28&&s<42)s=s<7?-30:44
        const last=g.traffic.at(-1)
        if(last?.dir===dir)s=Math.max(s,last.cs+17)
        spawn(c,s,g.route.sky)
        if(dir>0&&s<0&&s> -148){
          c.v=c.target=Math.min(c.v,Math.sqrt(Math.max(0,6.1*(-s-23))))
          c.vs=c.v*Math.cos(c.heading);c.vx=c.v*Math.sin(c.heading)
        }
        g.traffic.push(c)
      }
    }
  }
  function recycle(g){
    const sky=g.route.sky
    for(const c of g.traffic){
      const delta=c.cs-g.cs
      if(Math.abs(delta)<span*.5+8)continue
      // Find the largest gap on the entering side. Even High has fully
      // attenuated by 351 m, with another 22 m reserved for the camera.
      const edge=Math.sign(-delta)
      let end=415
      for(const other of g.traffic)
        if(other!==c&&other.dir===c.dir)end=Math.max(end,edge*(other.cs-g.cs))
      if(end>span*.5-22)continue
      const at=Math.min(span*.5,end+g.spacing*(.71+g.random()*.58))
      c.lane=Number(g.random()>.54)
      c.cruise=14.1+10.5*g.random()+c.lane*2.4
      c.cooldown=2+8*g.random()
      spawn(c,g.cs+edge*at,sky)
    }
  }
  function plan(g){
    if(g.time<g.nextPlan)return
    const dt=.1
    g.nextPlan=g.time+dt-.000001
    recycle(g)
    const r=g.route.sky
    for(const b of g.bodies)b.offset=b.cx-centre(b.cs,r)
    for(const c of g.traffic){
      const {dir,cs}=c
      c.cooldown-=dt
      if(c.stunned>0){
        c.signal=2;c.target=0;c.command=0;c.braking=true
        c.changeTime=c.blink=0
        c.targetLane=c.lane;c.cooldown=3
        continue
      }
      const changing=c.targetLane!==c.lane
      const other=lane(dir,1-c.lane),own=lane(dir,c.lane)
      let target=c.cruise,room=true,leadSpeed=Infinity
      const town=g.route.towns?.some(([start,end])=>cs+dir*42>start&&cs+dir*42<end)
      if(town)target*=.74
      for(const o of g.bodies){
        if(o===c||o.dir===-dir)continue
        const diff=(o.cs-cs)*dir
        if(diff< -75||diff>112)continue
        const relative=c.v-o.vs*dir
        const clearance=c.l+o.l
        const rightOfWay=o.type==='car'&&o.lane!==o.targetLane
        if(rightOfWay||Math.abs(other-o.offset)<o.w+1.21){
          if(diff> -clearance-11+Math.min(0,relative)*2.7&&diff<clearance+16+Math.max(0,relative)*2.7)room=false
        }
        const ahead=diff-clearance
        if(diff<=0)continue
        const overlap=Math.abs(c.offset-o.offset)<o.w+1.28||
          Math.abs(own-o.offset)<o.w+1.2||rightOfWay||
          (changing&&Math.abs(other-o.offset)<o.w+1.2)
        if(!overlap&&o.type==='bus')continue
        // Drivers in the adjacent lane keep a shortened stagger. This
        // preserves passing space even if both streams are braking.
        const desired=overlap?4.3+Math.max(0,c.v)*1.01:6.6+Math.max(0,c.v)*.24
        const lead=Math.max(0,o.vs*dir)
        const aim=Math.max(0,lead+(ahead-desired)*.61)
        const safe=Math.sqrt(Math.max(0,lead*lead+8.5*(ahead-2.8)))
        target=Math.min(target,aim,safe)
        if(overlap&&ahead<61)leadSpeed=Math.min(leadSpeed,lead)
      }
      if(!changing&&room&&c.cooldown<=0&&(leadSpeed<c.cruise-1.15||g.random()<.025)){
        c.targetLane=1-c.lane;c.blink=1.05;c.changeTime=0
      }
      c.signal=c.lane===c.targetLane?0:c.targetLane>c.lane?1:-1
      if(c.blink>0&& !room){
        c.targetLane=c.lane;c.signal=0;c.cooldown=1.5;c.blink=0
      }
      c.blink=Math.max(0,c.blink-dt)
      if(c.targetLane!==c.lane&&c.blink===0){
        c.changeTime=Math.min(1,c.changeTime+dt/2.87)
        if(c.changeTime===1&&Math.abs(c.offset-other)<.41){
          c.lane=c.targetLane;c.signal=0;c.cooldown=4+g.random()*13;c.changeTime=0
        }
      }
      const t=c.changeTime
      const x=lane(dir,c.lane)+(lane(dir,c.targetLane)-lane(dir,c.lane))*t*t*(3-2*t)
      const look=5+Math.max(0,c.v)*.53
      const dx=centre(cs+dir*look,r)+x-c.cx
      const desired=Math.atan2(dx,dir*look)
      const err=Math.atan2(Math.sin(desired-c.heading),Math.cos(desired-c.heading))
      if(Math.abs(err)>1.23)target=Math.min(3.6,target)
      c.command=clamp(Math.atan2(5.36*Math.sin(err),look),-.5,.5)
      c.target=target
      c.braking=c.v>target+.43
    }
  }
  return {populate,plan,span}
})()
if(typeof module!=='undefined')module.exports=Traffic
