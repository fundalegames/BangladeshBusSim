'use strict'
// Planar dynamics at the centre of mass. Forward is +S (-Z on screen).
const Physics=(()=>{
  const land=typeof module!=='undefined'?require('./terrain.js'):Terrain
  const flow=typeof module!=='undefined'?require('./traffic.js'):Traffic
  const roadData=typeof module!=='undefined'?require('./road.js'):Road
  const broken=typeof module!=='undefined'?require('./damage.js'):Damage
  const {clamp:cap,centre:road,heading:direction,edge}=roadData
  const approach=(x,target,k)=>x+cap(target-x,-k,k)
  const relax=(x,target,h,seconds)=>x+(target-x)*(1-Math.exp(-h/seconds))
  const coach=Object.freeze({mass:14200,w:1.28,l:5.9,front:2.46,rear:8.8,radius:.554,
    topKph:200,axle:3.8,torque:4650,gears:[4.75,3.1,2.16,1.55,1.16,.90,.705]})
  const wheelbase=coach.rear-coach.front
  const car={mass:1480,w:.923,l:2.15}
  function body(id,type){
    const {mass,w,l}=type==='bus'?coach:car
    return {id,type,cx:0,cs:0,heading:0,w,l,im:1/mass,ii:3/(mass*(w*w+l*l)),
      vx:0,vs:0,v:0,omega:0,steer:0,rotation:0,stunned:0,braking:false,signal:0}
  }
  function position(b,x,s,a){
    b.heading=a
    b.cx=x-b.l*Math.sin(a);b.cs=s-b.l*Math.cos(a)
    b.vx=b.vs=b.v=b.omega=b.steer=0
    b.throttle=b.brake=b.stick=b.shift=b.shiftKick=0
    b.gear=1;b.rpm=650;b.braking=b.reverse=false
    b.accel=b.pitch=b.roll=b.bounce=b.pitchSpeed=b.rollSpeed=b.bounceSpeed=0
    b.frontLoad=(coach.rear-coach.l)/wheelbase
  }
  function project(g){
    g.s=g.cs+g.l*Math.cos(g.heading)
    g.x=g.cx+g.l*Math.sin(g.heading)-road(g.s,g.route.sky)
  }
  function surface(x,s,r){
    const d=Math.abs(x-road(s,r.sky))-edge
    return d<0?1:d<.67?.73:.43
  }
  function ground(x,s,r){
    const across=x-road(s,r.sky),d=Math.abs(across)-edge
    if(d<=0)return -.009+broken.height(across,s,r)
    if(d<.17)return -.009-d*.033/.17+broken.height(across,s,r)
    if(d<.44)return -.042-(d-.17)*.028/.27
    if(d>1.16&&!land.crossing(s,r))return land.sample(x,s,r)
    return -.07-.031*cap((d-.44)/.68,0,1)
  }
  function powertrain(g,keys,h,grip){
    const {axle,radius,gears,torque,topKph}=coach
    const speed=Math.abs(g.v),shaft=speed*axle*60/(radius*2*Math.PI)
    const input=Number(!!keys.KeyD)-Number(!!keys.KeyA)
    // The column trails the driver. Hydraulic assist gradually reduces the
    // lock available at speed, without using any knowledge of the lane.
    g.stick=relax(g.stick,input,h,input?.084:.054)
    const lock=.56/(1+.0114*speed*speed)
    const rate=(input?.68:.95)/(1+speed*.133)
    g.steer=approach(g.steer,lock*g.stick,rate*h)
    g.shift=Math.max(0,g.shift-h)
    if(!g.reverse&&!g.shift){
      const rpm=shaft*gears[g.gear-1]
      let delta=0
      if(rpm>2680&&g.gear<gears.length)delta=1
      else if(rpm<1390&&g.gear>1)delta=-1
      if(delta){
        g.gear+=delta;g.shift=delta>0?.29:.21
        g.shiftKick=-delta*.84
        g.pitchSpeed+=g.shiftKick*.045
      }
    }
    const ratio=g.reverse?5.2:gears[g.gear-1]
    g.braking=!!(keys.Space||keys.KeyS)
    g.brake=relax(g.brake,g.braking?1:0,h,g.braking?.12:.084)
    const pedal=keys.KeyW&&!g.braking?1:0
    g.throttle=relax(g.throttle,pedal,h,pedal?.46:.12)
    g.rpm=relax(g.rpm,Math.max(650+g.throttle*610,shaft*ratio),h,.075)
    const band=cap(1-Math.max(0,g.rpm-2190)/2940,.48,1)
    const clutch=g.shift>0?0:1
    const drive=torque*band*axle*ratio*.92/radius*g.im
    const traction=grip*7.9*cap(1-g.frontLoad,.29,.66)
    const push=Math.min(drive,3.27,traction)*g.throttle*clutch
    const braking=(keys.Space?5.82:4.58)*g.brake
    const drag=.089+.00021*speed*speed+(1-grip)*2.36+.148*(1-g.throttle)
    const limit=g.reverse?5.4:topKph/3.6
    const thrust=speed<limit?push:0
    const v=approach(g.v+(g.reverse?-thrust:thrust)*h,0,(drag+Math.min(braking,grip*7.1))*h)
    return g.reverse?Math.max(v,-limit):Math.min(v,limit)
  }
  function move(b,h,v,grip){
    const bus=b.type==='bus',base=bus?wheelbase:2.68
    const sin=Math.sin(b.heading),cos=Math.cos(b.heading)
    const side=b.vx*cos-b.vs*sin
    const target=v*Math.tan(b.steer)/base
    // The finite friction budget is shared with braking. As weight moves
    // forward under brakes, the rear axle has less cornering reserve.
    const reserve=bus?Math.sqrt(1-.52*b.brake*b.brake)*cap(1.36-.76*b.frontLoad,.71,1):1
    const lateral=(bus?6.25:8.3)*grip*reserve
    const yawLimit=lateral/Math.max(Math.abs(v),1)
    const rate=cap(target,-yawLimit,yawLimit)
    const follow=relax(b.omega,rate,h,bus?.095:.056)
    b.omega=approach(b.omega,follow,h*(bus?1.86:3.5)*grip)
    const slip=approach(side,b.omega*(bus?coach.rear-coach.l:1.34),lateral*h)
    b.heading+=b.omega*h
    b.vx=v*Math.sin(b.heading)+slip*Math.cos(b.heading)
    b.vs=v*Math.cos(b.heading)-slip*Math.sin(b.heading)
    b.cx+=b.vx*h;b.cs+=b.vs*h
    b.rotation+=v*h/(bus?coach.radius:.319)
    b.v=v
  }
  function axes(b){
    const s=Math.sin(b.heading),c=Math.cos(b.heading)
    return [[c,-s,b.w],[s,c,b.l]]
  }
  const radius=(ax,x,y)=>Math.abs(ax[0][0]*x+ax[0][1]*y)*ax[0][2]+Math.abs(ax[1][0]*x+ax[1][1]*y)*ax[1][2]
  // Separating axes of the two oriented boxes. Intersect the supporting
  // features along the contact tangent for a stable face/edge contact.
  function contact(a,b){
    const dx=b.cx-a.cx,ds=b.cs-a.cs
    const reach=Math.hypot(a.w,a.l)+Math.hypot(b.w,b.l)
    if(Math.abs(dx)>reach||Math.abs(ds)>reach)return
    const A=axes(a),B=axes(b)
    let depth=Infinity,nx,ny
    for(const [x,y] of [...A,...B]){
      const d=x*dx+y*ds
      const overlap=radius(A,x,y)+radius(B,x,y)-Math.abs(d)
      if(overlap<=0)return
      if(overlap<depth){depth=overlap;nx=d<0?-x:x;ny=d<0?-y:y}
    }
    const range=(ax,sign,start)=>{
      let mid=start,extent=0
      for(const [u,v,r] of ax){
        const dot=u*nx+v*ny,t=(v*nx-u*ny)*r
        if(Math.abs(dot)<.035)extent+=Math.abs(t)
        else mid+=Math.sign(dot)*sign*t
      }
      return [mid-extent,mid+extent]
    }
    const ra=range(A,1,0),rb=range(B,-1,ds*nx-dx*ny)
    const t=(Math.max(ra[0],rb[0])+Math.min(ra[1],rb[1]))*.5
    const k=radius(A,nx,ny)-depth*.5
    return {depth,nx,ny,x:a.cx+k*nx-t*ny,s:a.cs+k*ny+t*nx}
  }
  function resolve(g,a,b,c,now){
    const {depth,nx,ny,x,s}=c
    const sum=a.im+b.im
    const shift=Math.max(0,depth-.002)*.78/sum
    const ax=x-a.cx,ay=s-a.cs,bx=x-b.cx,by=s-b.cs
    a.cx-=nx*shift*a.im;a.cs-=ny*shift*a.im
    if(b.im){b.cx+=nx*shift*b.im;b.cs+=ny*shift*b.im}
    function impulse(u,v,max){
      const armA=ay*u-ax*v,armB=by*u-bx*v
      const relative=(b.vx-a.vx)*u+(b.vs-a.vs)*v+b.omega*armB-a.omega*armA
      const j=-relative/(sum+armA*armA*a.ii+armB*armB*b.ii)
      const amount=max===undefined?Math.max(0,j)*(relative< -1?1.065:1):cap(j,-max,max)
      a.vx-=amount*u*a.im;a.vs-=amount*v*a.im
      a.omega=cap(a.omega-amount*armA*a.ii,-3,3)
      if(b.im){
        b.vx+=amount*u*b.im;b.vs+=amount*v*b.im
        b.omega=cap(b.omega+amount*armB*b.ii,-4,4)
      }
      return amount
    }
    const j=impulse(nx,ny)
    if(j)impulse(-ny,nx,.51*j)
    const key=a.id+'/'+b.id
    const impact=j*sum
    if(impact>.45&&!now.has(key)&&!(g.contacts.get(key)>g.time)){
      for(const other of [a,b])if(other.type==='car'){
        other.stunned=cap(impact*.08,.39,3.6)
        other.signal=2
      }
      if(a===g||b===g){
        g.impacts++
        g.notice='Impact  ·  '+Math.round(impact*3.6)+' km/h'
        g.timer=1.5
        g.pitchSpeed-=Math.min(.22,impact*.011)
        g.throttle*=.34
      }
    }
    now.add(key)
  }
  function ride(g,h,old,grip){
    g.accel=relax(g.accel,cap((g.v-old)/h,-9,5),h,.13)
    g.frontLoad=cap((coach.rear-coach.l-1.31*g.accel/9.81)/wheelbase,.22,.72)
    const sin=Math.sin(g.heading),cos=Math.cos(g.heading)
    const patch=(x,z)=>ground(g.cx+x*cos-z*sin,g.cs-x*sin-z*cos,g.route)
    const front=patch(0,coach.front-coach.l),rear=patch(0,coach.rear-coach.l)
    const ripple=(1-grip)*.043*Math.sin(g.rotation*1.61)
    const lift=(front+rear)*.5+.009+ripple
    const gradient=(front-rear)/wheelbase
    const bank=(patch(1.04,0)-patch(-1.04,0))/2.08
    const pitch=gradient+.0057*g.accel+g.shiftKick*.011
    const roll=bank+cap(g.v*g.omega,-7.5,7.5)*.0118
    g.shiftKick=relax(g.shiftKick,0,h,.17)
    function spring(key,target,k,damping){
      const speed=key+'Speed'
      g[speed]+=((target-g[key])*k-g[speed]*damping)*h
      g[key]+=g[speed]*h
    }
    spring('bounce',lift,117,14)
    spring('pitch',pitch,103,12.5)
    spring('roll',roll,79,10)
  }
  function integrate(g,h,keys,pairs,now){
    const grip=surface(g.cx,g.cs,g.route),old=g.v
    move(g,h,powertrain(g,keys,h,grip),grip)
    for(const c of g.traffic){
      c.stunned=Math.max(0,c.stunned-h)
      const hurt=c.stunned>0
      c.steer=approach(c.steer,hurt?0:c.command,h*1.31)
      const speed=approach(c.v,hurt?0:c.target,(hurt?5.6:c.braking?5.14:2.1)*h)
      move(c,h,speed,hurt?.68:1)
    }
    for(let n=0;n<4;n++){
      let active=false
      for(const [a,b] of pairs){
        const c=contact(a,b)
        if(c){resolve(g,a,b,c,now);active=true}
      }
      if(!active)break
    }
    for(const b of g.bodies)b.v=b.vx*Math.sin(b.heading)+b.vs*Math.cos(b.heading)
    if(!keys.KeyW&&Math.abs(g.v)<.002)g.v=0
    project(g)
    ride(g,h,old,grip)
  }
  function activeObstacles(g){
    const area=Math.floor(g.cs/84)
    if(area===g.area)return
    g.area=area
    g.obstacles=[]
    for(let i=area-1;i<=area+1;i++)g.obstacles.push(...land.sites(i,g.route))
  }
  function step(g,dt,keys){
    activeObstacles(g)
    flow.plan(g)
    const pairs=[],now=new Set()
    let maxSpeed=coach.topKph/3.6
    for(const b of g.bodies)maxSpeed=Math.max(maxSpeed,Math.hypot(b.vx,b.vs)+Math.abs(b.omega)*b.l,Math.abs(b.v))
    const travel=dt*(2*maxSpeed+.51)
    for(let i=0;i<g.bodies.length;i++){
      const a=g.bodies[i]
      for(let k=i+1;k<g.bodies.length;k++){
        const b=g.bodies[k]
        if(Math.abs(a.cs-b.cs)<a.l+b.l+1+travel&&Math.abs(a.cx-b.cx)<a.l+b.l+1+travel)pairs.push([a,b])
      }
      if(a===g||a.stunned||Math.abs(a.offset)>7){
        for(const o of g.obstacles){
          const radius=a.l+Math.max(o.l,o.w)*1.42+1+travel
          if(Math.abs(o.cs-a.cs)<radius&&Math.abs(o.cx-a.cx)<radius)pairs.push([a,o])
        }
      }
    }
    // Keep combined angular and linear travel under 16 cm near a contact.
    // The normal subdivision is fixed by the governor, even on an empty
    // road. An unusually fast post-impact spin may require more substeps.
    const n=Math.max(1,Math.ceil(travel/.16))
    for(let i=0;i<n;i++)integrate(g,dt/n,keys,pairs,now)
    for(const key of now)g.contacts.set(key,g.time+.8)
    for(const [key,end] of g.contacts)if(end<g.time)g.contacts.delete(key)
  }
  function init(route,density){
    const g=Object.assign(body(0,'bus'),{route,contacts:new Map(),traffic:[],obstacles:[],impacts:0})
    position(g,roadData.lane(1,0),0,0);project(g)
    flow.populate(g,density,body)
    g.bodies=[g,...g.traffic]
    return g
  }
  return {init,position,project,coach,body,step,contact,ground,surface,road,direction}
})()
if(typeof module!=='undefined')module.exports=Physics
