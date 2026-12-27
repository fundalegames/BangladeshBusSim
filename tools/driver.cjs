'use strict'
const {steerLock}=require('../src/physics.js')
// Test-only lane following. Uses only the same four keys as the player.
// No force, telemetry or state changes are injected during a run.
module.exports=function driver(road,desired=55){
  let lane=0
  return g=>{
    const route=g.route
    const speed=Math.abs(g.v),lead=9+speed*.52
    const closest=[Infinity,Infinity],away=[Infinity,Infinity]
    for(const c of g.traffic){
      if(c.dir<0)continue
      const d=c.cs-g.s-2
      if(d< -16)continue
      for(const j of [0,1]){
        const x=-5.55+j*3.7
        if(Math.abs(x-c.cx+road(c.cs,route.sky))<2.51){
          if(d<closest[j]){
            closest[j]=d;away[j]=Math.max(3,c.v)
          }
        }
      }
    }
    const decel=(a,b)=>Math.max(0,a-b)**2/8.1+Math.max(0,a-b)*.89
    if(closest[lane]<Math.max(54,decel(speed,away[lane])+38)&&closest[1-lane]>closest[lane]+16&&closest[1-lane]>56)lane=1-lane
    const x=-5.55+lane*3.7
    // Follow the tangent a little way ahead and close the lateral error.
    const at=g.s+lead*.5-8.8,tangent=Math.atan2(road(at+2,route.sky)-road(at-2,route.sky),4)
    const err=tangent+Math.atan((x-g.x)/lead)-g.heading-.1*g.omega
    const turn=err*2*6.34/lead
    const max=steerLock(speed)
    const left=turn/max<-.039,right=turn/max>.039
    const slow=closest[lane]<decel(speed,away[lane])+14&&speed>away[lane]-2
    return {KeyW:!slow&&speed<desired,KeyS:slow||speed>desired+.6,KeyD:right,KeyA:left}
  }
}
