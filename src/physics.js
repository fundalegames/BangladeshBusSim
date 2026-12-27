'use strict'
// Planar dynamics at the centre of mass. Forward is +S (-Z on screen).
const Physics=(()=>{
  const land=typeof module!=='undefined'?require('./terrain.js'):Terrain
  const flow=typeof module!=='undefined'?require('./traffic.js'):Traffic
  const roadData=typeof module!=='undefined'?require('./road.js'):Road
  const broken=typeof module!=='undefined'?require('./damage.js'):Damage
  const nitro=typeof module!=='undefined'?require('./config.js').nitrous:nitrous
  const {clamp:cap,centre:road,heading:direction,edge}=roadData
  const approach=(x,target,k)=>x+cap(target-x,-k,k)
  const relax=(x,target,h,seconds)=>x+(target-x)*(1-Math.exp(-h/seconds))
  const coach=Object.freeze({mass:14200,w:1.28,l:5.9,front:2.46,rear:8.8,radius:.554,
    topKph:200,axle:3.8,torque:7300,track:1.04,gears:[4.75,3.1,2.16,1.55,1.16,.90,.705]})
  const wheelbase=coach.rear-coach.front
  const car={mass:1480,w:.923,l:2.15}
  // Per unit of body mass. Static deflection is g/spring, about 8 cm, so a
  // wheel that droops further than that is carrying nothing.
  const susp=Object.freeze({spring:117,damper:13.5,stop:.105,bump:560,pitchInertia:11.6,rollInertia:2.5,bar:95,droop:.17,fall:4.2})
  const gravity=9.81
  const wheels=[[-coach.track,coach.front],[coach.track,coach.front],[-coach.track,coach.rear],[coach.track,coach.rear]]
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
    b.gear=1;b.rpm=650;b.hand=0;b.firing=false;b.braking=b.reverse=false
    b.accel=b.pitch=b.roll=b.bounce=b.pitchSpeed=b.rollSpeed=b.bounceSpeed=0
    b.frontLoad=(coach.rear-coach.l)/wheelbase
    b.load=1;b.air=b.unstable=b.boost=0
    b.dive=b.heel=b.diveSpeed=b.heelSpeed=0
    if(b.type!=='bus')return
    const sin=Math.sin(a),cos=Math.cos(a)
    b.water=[0,0,0,0];b.force=[1,1,1,1]
    let sum=0
    wheels.forEach(([wx,z],i)=>{
      const o=b.l-z
      sum+=b['wheel'+i]=ground(b.cx+wx*cos+o*sin,b.cs-wx*sin+o*cos,b.route)
    })
    b.bounce=sum/4+.009
  }
  function project(g){
    g.s=g.cs+g.l*Math.cos(g.heading)
    g.x=g.cx+g.l*Math.sin(g.heading)-road(g.s,g.route.sky)
  }
  function surface(x,s,r){
    const d=Math.abs(x-road(s,r.sky))-edge
    return d<0?1:d<.67?.73:.43
  }
  const damp=[.985,.97,.93]
  // Standing water lifts the tread and takes grip in proportion to its depth.
  const soaked=depth=>1-.24*cap((depth-.003)/.03,0,1)
  const steerLock=speed=>.62/(1+.0096*speed*speed)
  function record(g,event){
    g.events.push(Object.assign(event,{id:++g.eventId,time:g.time}))
    if(g.events.length>24)g.events.shift()
  }
  function ground(x,s,r){
    const across=x-road(s,r.sky),d=Math.abs(across)-edge
    if(d<=0)return -.009+broken.height(across,s,r)
    if(d<.17)return -.009-d*.033/.17+broken.height(across,s,r)
    if(d<.44)return -.042-(d-.17)*.028/.27
    if(d>1.16&&!land.crossing(s,r))return land.sample(x,s,r)
    return -.07-.031*cap((d-.44)/.68,0,1)
  }
  function refill(g,keys,h){
    const wanted=!!keys.ShiftLeft&&!g.reverse
    if(!wanted)g.spent=false
    const firing=wanted&&!g.spent&&(nitro.unlimited||g.nitro>(g.firing?0:.02))
    if(firing){
      g.idle=0
      if(!nitro.unlimited)g.nitro=Math.max(0,g.nitro-h/nitro.duration)
      // An empty tank must recover a little and the button be released.
      if(!nitro.unlimited&&g.nitro===0)g.spent=true
    }else{
      g.idle+=h
      if(g.idle>nitro.delay)g.nitro=Math.min(1,g.nitro+h/nitro.recharge)
    }
    if(nitro.unlimited)g.nitro=1
    g.firing=firing
    g.boost=relax(g.boost,firing?1:0,h,firing?nitro.attack:nitro.release)
    if(!firing&&g.boost<.002)g.boost=0
  }
  function powertrain(g,keys,h,grip){
    const {axle,radius,gears,torque,topKph}=coach
    const speed=Math.abs(g.v),shaft=speed*axle*60/(radius*2*Math.PI)
    const input=Number(!!keys.KeyD)-Number(!!keys.KeyA)
    // Quick assisted column. The lock shrinks with speed to roughly what the
    // tyres can use, so full input is always worth holding.
    g.stick=relax(g.stick,input,h,input?.045:.036)
    const rate=(input?2:2.7)/(1+speed*.1)
    g.steer=approach(g.steer,steerLock(speed)*g.stick,rate*h)
    refill(g,keys,h)
    g.shift=Math.max(0,g.shift-h)
    if(!g.reverse&&!g.shift){
      const rpm=shaft*gears[g.gear-1]
      let delta=0
      if(rpm>2680&&g.gear<gears.length)delta=1
      else if(rpm<1390&&g.gear>1)delta=-1
      if(delta){
        g.gear+=delta;g.shift=delta>0?.2:.15
        g.shiftKick=-delta*.84
        g.pitchSpeed+=g.shiftKick*.045
      }
    }
    const ratio=g.reverse?5.2:gears[g.gear-1]
    g.braking=!!(keys.Space||keys.KeyS)
    g.brake=relax(g.brake,g.braking?1:0,h,g.braking?.085:.06)
    g.hand=relax(g.hand,keys.Space?1:0,h,.09)
    const pedal=(keys.KeyW||g.firing)&&!g.braking?1:0
    g.throttle=relax(g.throttle,pedal,h,pedal?.21:.09)
    g.rpm=relax(g.rpm,Math.min(3400,Math.max(650+g.throttle*610,shaft*ratio))+g.boost*180,h,.075)
    const band=cap(1-Math.max(0,g.rpm-2190)/2940,.48,1)
    const clutch=g.shift>0?.25:1
    const drive=torque*band*axle*ratio*.92/radius*g.im
    const traction=grip*9.6*cap(1-g.frontLoad,.29,.66)
    const push=Math.min(drive,4.7,traction)*g.throttle*clutch
    const braking=(keys.Space?8.6:7.1)*g.brake
    const top=topKph/3.6,over=Math.max(0,speed-top)
    // Speed won with nitrous bleeds away afterwards instead of snapping back.
    const drag=.089+.00021*speed*speed+Math.max(0,1-grip)*1.7*Math.min(1,g.load)+.148*(1-g.throttle)+(1-g.boost)*Math.min(5,over*.7)
    const limit=g.reverse?5.4:top
    const thrust=speed<limit?push:0
    // Thrust tapers over the last tenth of the boosted range.
    const jet=g.boost*nitro.accel*cap((nitro.topKph/3.6-g.v)/(nitro.topKph*.028),0,1)
    const before=g.v+(g.reverse?-thrust:thrust)*h
    const governed=g.v<=limit&&before>limit?limit:before
    const v=approach(governed+jet*h,0,(drag+Math.min(braking,grip*9.3))*h)
    return g.reverse?Math.max(v,-limit):v
  }
  function move(b,h,v,grip){
    const bus=b.type==='bus',base=bus?wheelbase:2.68
    const target=v*Math.tan(b.steer)/base
    // The finite friction budget is shared with braking. As weight moves
    // forward under brakes, the rear axle has less cornering reserve.
    const loose=bus?b.unstable:0
    const reserve=bus?Math.sqrt(1-.42*b.brake*b.brake)*cap(1.36-.76*b.frontLoad,.71,1)*(1-.42*b.hand)*(1-.55*loose):1
    const lateral=(bus?9.4:8.3)*grip*reserve
    const yawLimit=lateral/Math.max(Math.abs(v),1)*(bus?1+.45*b.hand:1)
    const rate=cap(target,-yawLimit,yawLimit)
    const follow=relax(b.omega,rate,h,bus?.07+.25*loose:.056)
    b.omega=approach(b.omega,follow,h*(bus?3.4*(1-.6*loose):3.5)*grip)
    if(grip===0)b.omega=relax(b.omega,0,h,.55)
    b.heading+=b.omega*h
    // Momentum is carried in world space. The tyres have to turn it, so a
    // bus in the air, or sliding, keeps going the way it was going.
    const sin=Math.sin(b.heading),cos=Math.cos(b.heading),gain=v-b.v
    const forward=b.vx*sin+b.vs*cos+gain
    const side=approach(b.vx*cos-b.vs*sin,b.omega*(bus?coach.rear-coach.l:1.34)*Math.min(1,grip),lateral*h)
    b.vx=forward*sin+side*cos
    b.vs=forward*cos-side*sin
    b.cx+=b.vx*h;b.cs+=b.vs*h
    b.rotation+=v*h/(bus?coach.radius:.319)
    b.v=forward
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
    // A rail or parapet turns a vehicle aside, even when its end is caught.
    if(!b.im&&b.l>b.w*5){
      const [x,y]=B[0],d=x*dx+y*ds,side=radius(A,x,y)+radius(B,x,y)-Math.abs(d)
      if(side<1.1&&Math.abs(nx*x+ny*y)<.6){depth=side;nx=d<0?-x:x;ny=d<0?-y:y}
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
    const spin=g.omega,scrub=(a.vx-b.vx)*-ny+(a.vs-b.vs)*nx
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
        g.pitchSpeed-=Math.min(.42,impact*.021)
        // Arm of the contact about the centre of mass, across the normal.
        // Off-centre blows swing the tail; the slide is always recoverable.
        const arm=ay*nx-ax*ny,severity=cap((impact-1.2)/13,0,1)
        const twist=cap((g.omega-spin)*1.4*cap(impact/5,.1,1)+Math.sign(arm)*Math.min(1,Math.abs(arm)/1.1)*.62*severity,-.95,.95)
        g.omega=cap(g.omega+twist,-1.35,1.35)
        g.rollSpeed+=cap(twist*.9+nx*Math.cos(g.heading)*severity*.5,-.7,.7)
        g.bounceSpeed+=severity*.7
        g.unstable=Math.max(g.unstable,severity)
        g.throttle*=.34
        record(g,{kind:'hit',type:(a===g?b:a).type,x,s,nx:a===g?-nx:nx,ns:a===g?-ny:ny,impact,scrub,vx:g.vx,vs:g.vs})
      }
    }else if((a===g||b===g)&&Math.abs(scrub)>5&&g.time>=g.scrape){
      g.scrape=g.time+.05
      record(g,{kind:'scrape',type:(a===g?b:a).type,x,s,nx:a===g?-nx:nx,ns:a===g?-ny:ny,impact:Math.abs(scrub)*.12,scrub,vx:g.vx,vs:g.vs})
    }
    now.add(key)
  }
  // Four sprung corners under a rigid body. A corner can only push, so the
  // coach leaves the ground whenever the road falls away faster than it does.
  function ride(g,h,old,rough){
    g.accel=relax(g.accel,cap((g.v-old)/h,-11,17),h,.11)
    g.frontLoad=cap((coach.rear-coach.l-1.31*g.accel/gravity)/wheelbase,.22,.72)
    const {spring,damper,stop,bump,pitchInertia,rollInertia,bar,droop,fall}=susp
    // Hard hits are clipped. Nitrous loosens the clip, so ridges launch.
    const most=gravity*(3.1+g.boost*(6+Math.abs(g.v)*.085)),kick=1.25+g.boost*(1.6+Math.abs(g.v)*.045)
    const sin=Math.sin(g.heading),cos=Math.cos(g.heading)
    let up=0,pitch=0,roll=0,down=0
    for(let i=0;i<4;i++){
      const [x,z]=wheels[i],o=g.l-z,key='wheel'+i
      const wx=g.cx+x*cos+o*sin,ws=g.cs-x*sin+o*cos
      // The carcass wraps small edges over its contact length.
      let y=ground(wx,ws,g.route)*.5+ground(wx+sin*.27,ws+cos*.27,g.route)*.25+ground(wx-sin*.27,ws-cos*.27,g.route)*.25
      if(rough<1)y+=(1-rough)*.05*Math.sin(g.rotation*(1.61+.23*(i%2))+i*1.7)
      const body=g.bounce+g.pitch*o+g.roll*x,rate=g.bounceSpeed+g.pitchSpeed*o+g.rollSpeed*x
      const drop=Math.max(g[key]-fall*h,body-.009-droop),lifted=drop>y
      const travel=lifted?0:(y-g[key])/h
      g[key]=lifted?drop:y
      const share=(i<2?(coach.rear-coach.l):(coach.l-coach.front))/wheelbase*.5
      let push=0
      if(!lifted){
        const c=g[key]+.009-body
        push=gravity+spring*c+damper*cap(travel-rate,-1.5,kick)+bump*(1+1.4*g.boost)*Math.max(0,c-stop)
        push=cap(push,0,most)
      }
      g.force[i]=push/gravity
      push*=share
      up+=push;pitch+=push*o;roll+=push*x
      if(push>0)down++
    }
    g.load=relax(g.load,Math.min(1.25,up/gravity),h,.03)
    // Weight transfer through the true height of the centre of mass.
    pitch+=1.31*cap(g.accel,-9,9)+g.shiftKick*4
    if(down){
      const bank=(g.wheel1-g.wheel0+g.wheel3-g.wheel2)/(4*coach.track),slope=(g.wheel0+g.wheel1-g.wheel2-g.wheel3)/(2*wheelbase)
      roll+=.62*cap(g.v*g.omega,-9,9)*Math.min(1,g.load)-bar*(g.roll-bank)-9*g.rollSpeed
      pitch-=(300*(g.pitch-slope)+22*g.pitchSpeed)*Math.min(1,g.load)
    }
    g.shiftKick=relax(g.shiftKick,0,h,.17)
    // The body leans further on its bushes than the axles do. This is display
    // only, so exaggerating it cannot upset the wheel loads.
    const sway=(key,target,k,damping)=>{
      g[key+'Speed']+=((target-g[key])*k-g[key+'Speed']*damping)*h
      g[key]+=g[key+'Speed']*h
    }
    sway('dive',.0052*cap(g.accel,-9,13)*Math.min(1,g.load)+g.shiftKick*.011,96,11)
    sway('heel',.0118*cap(g.v*g.omega,-9.5,9.5)*Math.min(1,g.load),74,9)
    const flying=down===0
    if(flying){
      // Slight self-righting in flight keeps every landing drivable.
      pitch=-g.pitch*16*pitchInertia*.5-g.pitchSpeed*1.4*pitchInertia
      roll=-g.roll*16*rollInertia*.5-g.rollSpeed*1.4*rollInertia
    }
    g.bounceSpeed+=(up-gravity)*h
    g.pitchSpeed=cap(g.pitchSpeed+pitch/pitchInertia*h,-1.6,1.6)
    g.rollSpeed=cap(g.rollSpeed+roll/rollInertia*h,-2,2)
    const falling=g.bounceSpeed
    g.bounce+=g.bounceSpeed*h
    g.pitch=cap(g.pitch+g.pitchSpeed*h,-.3,.3)
    g.roll=cap(g.roll+g.rollSpeed*h,-.3,.3)
    if(flying)g.air+=h
    else{
      if(g.air>.12)record(g,{kind:'land',x:g.cx,s:g.cs,impact:Math.max(0,-falling),air:g.air,vx:g.vx,vs:g.vs})
      g.longest=Math.max(g.longest,g.air)
      g.air=0
    }
  }
  function drift(c,h){
    c.stunned=Math.max(0,c.stunned-h)
    const hurt=c.stunned>0
    c.steer=approach(c.steer,hurt?0:c.command,h*1.31)
    const speed=approach(c.v,hurt?0:c.target,(hurt?5.6:c.braking?5.14:2.1)*h)
    move(c,h,speed,hurt?.68:1)
  }
  function integrate(g,h,keys,pairs,now,cars){
    const rough=surface(g.cx,g.cs,g.route),old=g.v
    const wet=(soaked(Math.max(g.water[0],g.water[1]))+soaked(Math.max(g.water[2],g.water[3])))*.5
    const grip=rough*wet*damp[g.route.sky]*(g.load>.04?cap(.3+.78*g.load,0,1.1):0)
    g.unstable=Math.max(0,g.unstable-h/1.15)
    move(g,h,powertrain(g,keys,h,grip),grip)
    for(const c of cars)drift(c,h)
    for(let n=0;n<4;n++){
      let active=false
      for(const [a,b] of pairs){
        const c=contact(a,b)
        if(c){resolve(g,a,b,c,now);active=true}
      }
      if(!active)break
    }
    g.v=g.vx*Math.sin(g.heading)+g.vs*Math.cos(g.heading)
    for(const b of cars)b.v=b.vx*Math.sin(b.heading)+b.vs*Math.cos(b.heading)
    if(!keys.KeyW&&Math.abs(g.v)<.002)g.v=0
    project(g)
    ride(g,h,old,rough)
  }
  function activeObstacles(g){
    const area=Math.floor(g.cs/84)
    if(area===g.area)return
    g.area=area
    g.obstacles=[]
    for(let i=area-1;i<=area+1;i++)g.obstacles.push(...land.sites(i,g.route))
  }
  function soak(g){
    const sin=Math.sin(g.heading),cos=Math.cos(g.heading)
    let deepest=0
    for(let i=0;i<4;i++){
      const [x,z]=wheels[i],o=g.l-z,s=g.cs-x*sin+o*cos
      const wx=g.cx+x*cos+o*sin,off=wx-road(s,g.route.sky)
      const d=!(g.force[i]>0)?0:Math.abs(off)>12.5?(land.basin(wx,s,g.route)?Math.max(0,land.table-g['wheel'+i]):0):broken.water(off,s,g.route)
      g.water[i]=d;deepest=Math.max(deepest,d)
    }
    // Ploughing through a flooded section costs speed as well as grip.
    if(deepest>.004){
      const keep=1-Math.min(.012,deepest*Math.abs(g.v)*.0016)
      g.v*=keep;g.vx*=keep;g.vs*=keep
    }
  }
  function step(g,dt,keys){
    soak(g)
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
    // Cars with nothing in reach during this tick take it in one step.
    const busy=new Set()
    for(const [a,b] of pairs){busy.add(a);busy.add(b)}
    const cars=[]
    for(const c of g.traffic)if(busy.has(c)||c.stunned)cars.push(c);else drift(c,dt)
    for(let i=0;i<n;i++)integrate(g,dt/n,keys,pairs,now,cars)
    for(const key of now)g.contacts.set(key,g.time+.8)
    for(const [key,end] of g.contacts)if(end<g.time)g.contacts.delete(key)
  }
  function init(route,density){
    const g=Object.assign(body(0,'bus'),{route,contacts:new Map(),traffic:[],obstacles:[],impacts:0,
      events:[],eventId:0,scrape:0,nitro:1,idle:0,spent:false,firing:false,hand:0,longest:0})
    position(g,roadData.lane(1,0),0,0);project(g)
    flow.populate(g,density,body)
    g.bodies=[g,...g.traffic]
    return g
  }
  return {init,position,project,coach,wheels,steerLock,body,step,contact,ground,surface,road,direction}
})()
if(typeof module!=='undefined')module.exports=Physics
