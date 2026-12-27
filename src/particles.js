'use strict'
// One pool and one draw call for every transient effect. Particles are drawn
// after the fog, into linear light, with premultiplied alpha: sparks add,
// smoke covers. They test and soften against the resolved scene depth.
const SPARK=0,DROP=1,PUFF=2,CHIP=3,EMBER=4
const NOZZLES=[[-.64,.47,12.02],[.64,.47,12.02]],TAILPIPE=[-.93,.42,11.72]
const effectDepth=`
uniform sampler2D depthMap;
uniform mat4 invView;
uniform vec2 texel;
uniform vec3 eye;
float sceneDistance(){
  vec2 uv=gl_FragCoord.xy*texel;
  vec4 p=invView*vec4(vec3(uv,texture2D(depthMap,uv).r)*2.-1.,1.);
  return distance(p.xyz/p.w,eye);
}
`
function flameVolume(){
  const uniforms={...frameUniforms,boost:{value:0},clockSeconds:atmosphere.clockSeconds,steps:{value:22},spool:{value:0}}
  const material=new T.ShaderMaterial({uniforms,side:T.BackSide,transparent:true,depthTest:false,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`varying vec3 at;varying vec3 from;varying vec3 world;
    uniform mat4 bodyInverse;
    void main(){
      vec4 w=modelMatrix*vec4(position,1.);
      at=position;world=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`.replace('varying vec3 from;','').replace('uniform mat4 bodyInverse;',''),
    fragmentShader:effectDepth+`
    varying vec3 at,world;
    uniform highp sampler3D noise3;
    uniform vec3 localEye;
    uniform float boost,clockSeconds,steps,spool;
    const vec3 LO=vec3(-2.3,-.35,11.9),HI=vec3(2.3,3.3,23.);
    // rgb emission, a density
    vec4 jet(vec3 p,float cx,float seed){
      float reach=2.3+7.6*boost;
      float z=p.z-12.02,u=z/reach;
      if(u<0.||u>1.25)return vec4(0.);
      float t=clockSeconds;
      vec3 a=textureLod(noise3,vec3(p.xy*.17+seed,z*.105-t*1.55),0.).rgb;
      vec3 b=textureLod(noise3,vec3(p.xy*.46+seed*2.7,z*.27-t*3.1),0.).rgb;
      vec2 q=p.xy-vec2(cx*(1.-.35*u),.47+.55*u*u);
      q+=(a.br-.5)*vec2(1.5,1.2)*smoothstep(.04,.7,u)+(b.gb-.5)*.42*smoothstep(.02,.3,u);
      // Rolling puffs shed along the jet, tight at the nozzle.
      float puff=.74+.36*sin(z*2.3-t*31.+seed*9.+a.b*5.);
      float R=mix(.12,.78*puff+.12,smoothstep(0.,.42,u))*(1.-.42*u)*(.55+.45*boost);
      float d=length(q)/R;
      float tongue=1.-smoothstep(.42,1.02,u+(b.b-.5)*.62+(a.g-.5)*.35);
      float body=smoothstep(1.05,.1,d+(b.r-.55)*.95*smoothstep(.03,.4,u))*tongue;
      float core=exp(-d*d*(5.+4.*u))*exp(-u*3.6);
      float rings=exp(-d*d*10.)*pow(.5+.5*cos(z*7.2-.4),5.)*exp(-u*4.2);
      float rim=body*(1.-body)*4.;
      // Green keeps the body blue: ACES turns bright pure blue to lilac.
      vec3 c=vec3(0.,1.75,5.6)*body*body*.8;
      c+=vec3(0.,2.1,3.6)*rim*(.35+.65*b.g)*(1.-.55*u)*.72;
      c+=vec3(.8,.2,3.)*rim*smoothstep(.45,1.,u)*.5;
      c+=vec3(8.,13.,19.)*(core*1.05+rings*1.5);
      // Unburnt fuel flares orange in a few ragged licks near the tips.
      c+=vec3(7.,2.1,.25)*body*smoothstep(.62,.8,b.b+a.g*.22)*smoothstep(.16,.5,u)*.55;
      return vec4(c,body);
    }
    void main(){
      vec3 dir=normalize(at-localEye),inv=1./(dir+vec3(1e-6));
      vec3 t0=(LO-localEye)*inv,t1=(HI-localEye)*inv,lo=min(t0,t1),hi=max(t0,t1);
      float near=max(0.,max(lo.x,max(lo.y,lo.z))),end=min(hi.x,min(hi.y,hi.z));
      end=min(end,sceneDistance());
      if(end<=near)discard;
      float stride=(end-near)/steps;
      float noise=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+clockSeconds*7.3);
      vec3 light=vec3(0.);float clear=1.;
      for(float i=0.;i<64.;i++){
        if(i>=steps||clear<.03)break;
        vec3 p=localEye+dir*(near+(i+noise)*stride);
        vec4 k=jet(p,-.64,.13)+jet(p,.64,.71);
        float fade=exp(-min(k.a,1.5)*stride*1.15);
        light+=clear*k.rgb*stride*1.05;
        clear*=fade;
      }
      gl_FragColor=vec4(light*spool,(1.-clear)*.86*spool);
    }`})
  uniforms.localEye={value:new T.Vector3()}
  const mesh=new T.Mesh(new T.BoxBufferGeometry(4.6,3.65,11.1),material)
  mesh.geometry.translate(0,1.475,17.45)
  mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.visible=false
  return mesh
}
function particleSystem(renderer){
  const most=presets[presets.length-1].particles
  const scene=new T.Scene(),flame=flameVolume(),rand=seed(90210)
  const N=most
  const px=new Float32Array(N),py=new Float32Array(N),pz=new Float32Array(N)
  const vx=new Float32Array(N),vy=new Float32Array(N),vz=new Float32Array(N)
  const age=new Float32Array(N),life=new Float32Array(N),size=new Float32Array(N),grow=new Float32Array(N)
  const tone=new Float32Array(N),dense=new Float32Array(N),salt=new Float32Array(N),kind=new Uint8Array(N)
  let alive=0
  const geo=new T.InstancedBufferGeometry()
  geo.addAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3))
  geo.setIndex([0,1,2,0,2,3])
  const at=new T.InstancedBufferAttribute(new Float32Array(N*4),4),move=new T.InstancedBufferAttribute(new Float32Array(N*4),4)
  const look=new T.InstancedBufferAttribute(new Float32Array(N*4),4)
  for(const a of [at,move,look])a.setDynamic(true)
  geo.addAttribute('at',at);geo.addAttribute('move',move);geo.addAttribute('look',look)
  const {flareA,flareB,flareColourA,flareColourB,sunTint,sunlight,mist,clockSeconds}=atmosphere
  const material=new T.ShaderMaterial({
    uniforms:{...frameUniforms,flareA,flareB,flareColourA,flareColourB,sunTint,sunlight,mist,clockSeconds},
    // Streaks are built along their velocity, which can mirror the quad.
    side:T.DoubleSide,transparent:true,depthTest:false,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`attribute vec4 at,move,look;
    varying vec2 q;varying vec4 k;varying vec3 where;varying float turn;
    void main(){
      // look: kind, age 0..1, tone, salt. move: velocity, opacity.
      q=position.xy;k=vec4(look.xyz,move.w);turn=look.w;
      vec4 v=viewMatrix*vec4(at.xyz,1.);
      float s=at.w;
      vec2 o=position.xy*s;
      if(look.x<1.5||look.x>3.5){
        // Streaks are as long as the shutter is open.
        vec3 w=(viewMatrix*vec4(move.xyz,0.)).xyz;
        vec2 dir=w.xy-v.xy*w.z/min(v.z,-1.5);
        float len=length(dir);
        dir=len>.01?dir/len:vec2(0.,1.);
        float shutter=look.x<.5?.026:look.x<1.5?.011:.02;
        // Never thinner than about a pixel, so distant sparks do not flicker.
        float wide=max(s,-v.z*.00075);
        k.w*=smoothstep(1.2,4.5,-v.z);
        o=dir*position.y*(wide+min(len*shutter,.55))+vec2(-dir.y,dir.x)*position.x*wide;
      }else{
        float a=look.w*6.283+(look.x>2.5?look.y*19.:look.y*1.1),c=cos(a),n=sin(a);
        o=mat2(c,n,-n,c)*o;
      }
      v.xy+=o;
      where=(at.xyz);
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader:effectDepth+`
    varying vec2 q;varying vec4 k;varying vec3 where;varying float turn;
    uniform highp sampler3D noise3;
    uniform vec4 flareA,flareB;
    uniform vec3 flareColourA,flareColourB,sunTint,sunlight;
    uniform float mist,clockSeconds;
    vec3 flares(){
      vec3 a=where-flareA.xyz,b=where-flareB.xyz;
      return flareColourA*flareA.w/(1.4+dot(a,a)*.4)+flareColourB*flareB.w/(1.2+dot(b,b)*.45);
    }
    void main(){
      float dist=distance(where,eye),gap=sceneDistance()-dist;
      float air=exp(-dist*mist*1.7);
      float r2=dot(q,q);
      if(k.x<.5){
        // Steel burns white, then yellow, orange and a dull red.
        if(gap<-.12||abs(q.x)>1.)discard;
        float w=exp(-q.x*q.x*5.)*(1.-smoothstep(.55,1.,abs(q.y)));
        float heat=k.z*(1.-k.y);
        vec3 c=mix(vec3(1.4,.12,.01),vec3(9.,2.6,.22),smoothstep(.05,.45,heat));
        c=mix(c,vec3(21.,13.,5.2),smoothstep(.45,.95,heat));
        gl_FragColor=vec4(c*w*k.w*air,0.);
      }else if(k.x<1.5){
        if(gap<-.05)discard;
        float w=(1.-smoothstep(.35,1.,abs(q.x)))*(1.-smoothstep(.5,1.,abs(q.y)));
        float back=pow(max(0.,dot(normalize(where-eye),sunlight)),9.);
        vec3 c=vec3(.16,.135,.13)+sunTint*(.55+6.5*back)*(.6+.4*q.x)+flares()*.6;
        gl_FragColor=vec4(c*w,w*.62)*k.w*air;
      }else if(k.x<2.5){
        if(r2>1.)discard;
        vec2 uv=q*.17+turn*7.3;
        vec3 n=textureLod(noise3,vec3(uv,turn*3.1+k.y*.35),0.).rgb;
        vec3 n2=textureLod(noise3,vec3(uv*2.6,turn*1.7-k.y*.5),0.).rgb;
        float cloud=smoothstep(.2,.95,(1.-r2)*1.05+(n.r-.5)*1.05+(n2.g-.5)*.62-.12);
        float a=cloud*k.w*smoothstep(0.,1.,gap/.55)*smoothstep(.25,2.2,dist);
        vec3 view=normalize(where-eye);
        float forward=pow(max(0.,dot(view,sunlight)),5.);
        // The billow facing the sun is lit, the rest holds sky light.
        vec3 side=normalize(cross(view,vec3(0.,1.,0.))),up=cross(side,view);
        vec3 bump=normalize(side*(q.x+(n2.r-.5)*1.1)+up*(q.y+(n2.b-.5)*1.1)-view*sqrt(max(.05,1.-r2)));
        float lit=max(0.,dot(bump,sunlight)*.62+.38);
        // tone: 0 diesel soot, 1 dust, 2 water mist, 3 nitrous vapour
        vec3 base=k.z<.5?vec3(.05,.045,.043):k.z<1.5?vec3(.42,.27,.16):k.z<2.5?vec3(.62,.6,.6):vec3(.3,.42,.62);
        vec3 c=base*(sunTint*(1.5*lit+3.2*forward*(1.-cloud*.6))+vec3(.17,.15,.16)+flares()*2.2);
        gl_FragColor=vec4(c*a,a)*air;
      }else if(k.x<3.5){
        if(gap<0.||abs(q.x)+abs(q.y)*(.6+turn)>.8+.3*fract(turn*7.))discard;
        vec3 base=k.z<.5?vec3(.045,.043,.042):k.z<1.5?vec3(.15,.1,.06):vec3(.03,.07,.02);
        gl_FragColor=vec4(base*(sunTint*(1.+q.y)+vec3(.16)+flares()),1.)*air*k.w;
      }else{
        if(gap<-.1)discard;
        float w=exp(-q.x*q.x*4.)*(1.-smoothstep(.4,1.,abs(q.y)));
        vec3 c=mix(vec3(.35,1.9,9.),vec3(5.,8.,13.),k.z*(1.-k.y));
        gl_FragColor=vec4(c*w*(1.-k.y)*k.w*air,0.);
      }
    }`})
  const cloud=new T.Mesh(geo,material)
  cloud.frustumCulled=false
  scene.add(cloud,flame);flame.renderOrder=1;cloud.renderOrder=2
  let limit=1000
  function emit(k,x,y,z,ax,ay,az,seconds,s,g,opacity,t){
    if(alive>=limit){
      // Prefer fresh detail: replace a random older particle.
      const i=Math.floor(rand()*alive)
      if(age[i]/life[i]<.35&&rand()<.7)return
      copy(alive-1,i);alive--
    }
    const i=alive++
    px[i]=x;py[i]=y;pz[i]=z;vx[i]=ax;vy[i]=ay;vz[i]=az
    age[i]=0;life[i]=seconds;size[i]=s;grow[i]=g;dense[i]=opacity;tone[i]=t;salt[i]=rand();kind[i]=k
  }
  function copy(a,b){
    if(a===b)return
    for(const f of [px,py,pz,vx,vy,vz,age,life,size,grow,tone,dense,salt,kind])f[b]=f[a]
  }
  const spread=()=>rand()+rand()-1
  const point=new T.Vector3(),turned=(pose,x,y,z)=>point.set(x,y,z).applyQuaternion(pose.quaternion).add(pose.position)
  const debt={}
  // Fractional emission keeps rates independent of the frame rate.
  function due(key,rate,dt){
    const n=(debt[key]||0)+rate*dt,whole=Math.floor(n)
    debt[key]=n-whole
    return Math.min(whole,60)
  }
  let lastEvent=0,lastTime=0,glow=0,run=null,ringAt=0,ring=0
  const soaked=[0,0,0,0]
  function clear(g){
    alive=0;glow=0;lastEvent=g.eventId||0;run=g.events;lastTime=g.time
    for(const k of Object.keys(debt))delete debt[k]
    for(const r of atmosphere.rings.value)r.set(0,0,0,0)
    soaked.fill(0)
  }
  const metal=new Set(['car','guard','sign','pole','finish','chevron','parapet','block','stall'])
  const wooden=new Set(['tree','palm','banana'])
  function impact(g,e,ground){
    const x=e.x,z=-e.s,y=ground+.35+.75*rand(),hard=clamp(e.impact/16,0,1),scrape=e.kind==='scrape'
    // Sparks leave along the contact normal and are dragged down the tangent.
    const tx=-e.ns,tz=-e.nx,drag=clamp(e.scrub*.32,-16,16)
    const share=wooden.has(e.type)?.12:e.type==='bank'?0:metal.has(e.type)?1:.5
    const n=Math.round((scrape?9+hard*20:50+520*hard)*share*limit/2800)
    for(let i=0;i<n;i++){
      const power=(scrape?3:4+15*hard)*(.25+rand()*rand()*1.4),lift=(scrape?1.4:2.5+6*hard)*rand()
      const side=spread()*(scrape?1.2:3+6*hard)+drag*rand()
      emit(SPARK,x+spread()*.12,y+spread()*(scrape?.12:.4),z+spread()*.12,
        e.nx*power+tx*side+e.vx*.35+spread()*2,lift+spread()*1.4,-e.ns*power+tz*side-e.vs*.35+spread()*2,
        .35+rand()*(scrape?.5:1.25),.007+.011*rand(),0,.75+rand()*.6,.75+.4*rand())
    }
    if(!scrape){
      const dust=Math.round((5+26*hard)*limit/2800)
      for(let i=0;i<dust;i++)emit(PUFF,x+spread()*.5,y+spread()*.4,z+spread()*.5,e.nx*2*rand()+spread()*2.4+e.vx*.2,.6+rand()*2.2,-e.ns*2*rand()+spread()*2.4-e.vs*.2,
        .7+rand()*1.3,.25+.3*rand(),1.6+2.2*rand(),.16+.26*hard,e.type==='car'||rand()<.35?0:1)
      const bits=Math.round((8+70*hard)*limit/2800)
      for(let i=0;i<bits;i++)emit(CHIP,x,y,z,e.nx*7*rand()*hard+spread()*5+e.vx*.4,1.5+rand()*6*(.3+hard),-e.ns*7*rand()*hard+spread()*5-e.vs*.4,
        1+rand()*1.5,.018+.05*rand()*rand(),0,1,wooden.has(e.type)?(rand()<.6?1:2):e.type==='car'?0:rand()<.5?0:1)
    }
    const strength=(scrape?1.3:3+18*hard)*share
    if(strength>glow*.5){
      glow=Math.max(glow,strength)
      atmosphere.flareB.value.set(x+e.nx*.4,y+.25,z-e.ns*.4,glow)
    }
  }
  function splash(g,pose,i,depth,v,dt,wet){
    const [wx,wz]=Physics.wheels[i],side=wx<0?-1:1
    const p=turned(pose,wx+side*.2,0,wz+.2),x=p.x,z=p.z,y=(g['wheel'+i]||0)+Math.min(depth,1.4)
    const sin=Math.sin(g.heading),cos=Math.cos(g.heading),power=clamp(v/38,0,1.7)
    const entry=soaked[i]<.004&&depth>.004
    soaked[i]=depth
    const deep=clamp(depth/.05,0,1.5),front=i<2
    if(depth>.004)coachSoak.value=Math.min(1,coachSoak.value+deep*power*(entry?.22:dt*1.1))
    let n=due('w'+i,depth>.004?v*(14+80*deep)*(front?1:.6)*limit/2800:0,dt)
    if(entry)n+=Math.round((30+190*deep)*power*limit/2800)
    // Water is thrown sideways off the tread shoulder in a rising sheet.
    for(let j=0;j<n;j++){
      const out=(1.2+6.4*power*rand())*(rand()<.84?side:-side*.4),up=(.7+5.2*power*Math.sqrt(deep)*rand())*(entry?1.25:1),carry=v*(.12+.5*rand())
      emit(DROP,x+spread()*.16,y+rand()*.07,z+spread()*.3,cos*out+sin*carry+spread()*.6,up,sin*out-cos*carry+spread()*.6,
        .4+rand()*.9,.011+.034*rand()*rand(),0,.75+.25*rand(),0)
    }
    const m=due('m'+i,(depth>.004?v*(1+3.4*deep):wet>.6&&v>9?(v-9)*.34:0)*limit/2800,dt)+(entry?Math.round(7*power*deep):0)
    for(let j=0;j<m;j++){
      const carry=v*(.32+.3*rand())
      emit(PUFF,x+side*rand()*.3,y+.12+rand()*.25,z+spread()*.4,cos*side*rand()*2.4*power+sin*carry,.5+rand()*1.9*power,sin*side*rand()*2.4*power-cos*carry,
        .45+rand()*.9,.2+.25*rand(),1.7+2.2*power,(depth>.004?.15+.17*deep:.05)*(.6+.4*power),2)
    }
    if(depth>.004&&v>.7&&(entry||g.time-ringAt>.13)){
      ringAt=g.time
      atmosphere.rings.value[ring=(ring+1)%6].set(x,z,0,clamp(.25+v*.035,.2,1.1))
    }
  }
  function simulate(g,dt){
    const r=g.route,windX=.7,windZ=.25,calm=Math.exp(-dt*2.1),thin=Math.exp(-dt*.55)
    for(let i=0;i<alive;i++){
      age[i]+=dt
      if(age[i]>=life[i]){copy(--alive,i);i--;continue}
      const k=kind[i]
      if(k===PUFF){
        vx[i]=windX+(vx[i]-windX)*calm;vz[i]=windZ+(vz[i]-windZ)*calm
        vy[i]=.42+(vy[i]-.42)*calm
        size[i]+=grow[i]*dt*(1-.55*age[i]/life[i])
      }else{
        vy[i]-=(k===EMBER?1.4:9.81)*dt
        const air=k===DROP?Math.exp(-dt*1.1):k===EMBER?calm:thin
        vx[i]*=air;vy[i]*=air;vz[i]*=air
      }
      px[i]+=vx[i]*dt;py[i]+=vy[i]*dt;pz[i]+=vz[i]*dt
      if(k!==PUFF&&k!==EMBER&&py[i]<.32&&vy[i]<0){
        const floor=Physics.ground(px[i],-pz[i],r)
        if(py[i]<floor){
          if(k===DROP){copy(--alive,i);i--;continue}
          py[i]=floor+.004
          vy[i]*=-(k===SPARK?.42:.26)-.12*salt[i]
          vx[i]*=.66;vz[i]*=.66
          if(k===SPARK)age[i]+=.09*life[i]
        }
      }
    }
  }
  function upload(){
    const a=at.array,b=move.array,c=look.array
    let n=0
    // Covering smoke first, then water and chips, then everything that glows.
    for(let pass=0;pass<3;pass++)for(let i=0;i<alive;i++){
      const k=kind[i]
      if((k===PUFF?0:k===DROP||k===CHIP?1:2)!==pass)continue
      const t=age[i]/life[i],o=n*4
      a[o]=px[i];a[o+1]=py[i];a[o+2]=pz[i];a[o+3]=size[i]
      b[o]=vx[i];b[o+1]=vy[i];b[o+2]=vz[i]
      b[o+3]=dense[i]*(k===PUFF?Math.min(1,age[i]*9)*(1-t)*(1-t*.35):k===SPARK?1-t*t*t:Math.min(1,(1-t)*4))
      c[o]=k;c[o+1]=t;c[o+2]=tone[i];c[o+3]=salt[i]
      n++
    }
    geo.maxInstancedCount=n
    cloud.visible=n>0
    for(const x of [at,move,look]){x.updateRange.offset=0;x.updateRange.count=Math.max(4,n*4);x.needsUpdate=true}
  }
  const inverse=new T.Matrix4()
  // Advance everything that follows the displayed coach by g.time.
  function update(g,pose,camera,preset,menu){
    limit=Math.min(N,preset.particles)
    if(run!==g.events||g.time<lastTime||g.time-lastTime>.5)clear(g)
    const dt=clamp(g.time-lastTime,0,.05)
    // Wet bodywork dries over about half a minute.
    coachSoak.value*=Math.exp(-dt/11)
    lastTime=g.time
    const boost=menu?0:g.boost||0,v=Math.abs(g.v),flick=.86+.14*Math.sin(g.time*71)+.1*Math.sin(g.time*113+1)
    if(dt>0&&!menu){
      for(const e of g.events||[])if(e.id>lastEvent){
        lastEvent=e.id
        if(e.kind==='land'){
          const force=clamp(e.impact/5+e.air*.6,0,1.4)
          for(let i=0;i<4;i++){
            const [wx,wz]=Physics.wheels[i],p=turned(pose,wx,.05,wz),x=p.x,z=p.z
            for(let j=0;j<26*force*limit/2800;j++)emit(PUFF,x,.1,z,spread()*3.4+g.vx*.3,.4+rand()*1.2,spread()*3.4-g.vs*.3,.6+rand(),.2+.2*rand(),2*rand()+1,.2*force,1)
            if(force>.5)for(let j=0;j<34*force*limit/2800;j++)emit(SPARK,x*.7+pose.position.x*.3,.12,z,spread()*4+g.vx*.75,rand()*3.4,spread()*4-g.vs*.75,.3+rand()*.7,.007+.009*rand(),0,1,.95)
          }
        }else impact(g,e,Physics.ground(e.x,e.s,g.route))
      }
      const wet=atmosphere.wetness.value
      for(let i=0;i<4;i++)splash(g,pose,i,g.water[i],v,dt,g.force[i]>0?wet:0)
      // Diesel exhaust thickens with load and clears as the revs come up.
      const load=g.throttle*(1.25-.6*clamp((g.rpm-900)/1700,0,1))+(g.shift>0?.6:0)
      let n=due('soot',(14+74*load)*limit/2800,dt)
      let p=turned(pose,...TAILPIPE)
      const sin=Math.sin(g.heading),cos=Math.cos(g.heading)
      for(let i=0;i<n;i++)emit(PUFF,p.x+spread()*.05,p.y+spread()*.05,p.z+spread()*.05,g.vx*.8-sin*(1.6+2*load)+spread()*.35,.35+rand()*.5,-g.vs*.8+cos*(1.6+2*load)+spread()*.35,
        1+rand()*1.7,.12+.07*rand(),.95+1.4*rand(),.13+.42*load,0)
      if(Physics.surface(g.cx,g.cs,g.route)<1&&v>3){
        n=due('dust',v*2.6*limit/2800,dt)
        for(let i=0;i<n;i++){
          const [wx,wz]=Physics.wheels[2+(rand()<.5?1:0)];p=turned(pose,wx,.1,wz+.4)
          emit(PUFF,p.x+spread()*.3,p.y,p.z,g.vx*.35+spread()*1.6,.5+rand()*1.6,-g.vs*.35+spread()*1.6,.9+rand()*1.4,.25+.2*rand(),1.5+1.6*rand(),.17,1)
        }
      }
      // Rubber smoke when the tail steps out.
      const slide=Math.abs(g.vx*cos-g.vs*sin)
      if(slide>2.6&&g.load>.2){
        n=due('skid',Math.min(60,slide*7)*limit/2800,dt)
        for(let i=0;i<n;i++){
          const [wx,wz]=Physics.wheels[2+(rand()<.5?1:0)];p=turned(pose,wx,.08,wz)
          emit(PUFF,p.x,p.y,p.z,g.vx*.3+spread(),.4+rand(),-g.vs*.3+spread(),.7+rand(),.2+.2*rand(),1.5+rand(),.15,2)
        }
      }
      if(boost>.05)for(const [k,[a,b,c]] of NOZZLES.entries()){
        p=turned(pose,a,b,c+.6);const x=p.x,y=p.y,z=p.z
        n=due('ember'+k,170*boost*limit/2800,dt)
        for(let i=0;i<n;i++){
          const push=7+20*rand()
          emit(EMBER,x+spread()*.25,y+spread()*.2,z,g.vx-sin*push+spread()*2.6,spread()*2+1,-g.vs+cos*push+spread()*2.6,.35+rand()*1.05,.008+.02*rand()*rand(),0,.8,.6+.4*rand())
        }
        n=due('fuel'+k,26*boost*limit/2800,dt)
        for(let i=0;i<n;i++)emit(SPARK,x,y,z,g.vx-sin*(4+13*rand())+spread()*3,1+rand()*3,-g.vs+cos*(4+13*rand())+spread()*3,.5+rand()*.7,.007+.008*rand(),0,.9,.75)
        n=due('vapour'+k,22*boost*limit/2800,dt)
        for(let i=0;i<n;i++)emit(PUFF,x-sin*4,y+.4,z+cos*4,g.vx*.55+spread(),.7+rand(),-g.vs*.55+spread(),.6+rand()*.9,.4+.3*rand(),2.4+1.6*rand(),.07,3)
      }
      for(const ringState of atmosphere.rings.value)if(ringState.w>0){ringState.z+=dt;if(ringState.z>3.2)ringState.w=0}
      glow*=Math.exp(-dt*11)
      if(glow<.02)glow=0
      simulate(g,dt)
    }
    atmosphere.flareB.value.w=glow
    const light=turned(pose,0,.95,13.4+1.6*boost)
    atmosphere.flareA.value.set(light.x,light.y,light.z,boost>.004?13*boost*flick:0)
    flame.visible=boost>.004
    if(flame.visible){
      flame.matrix.compose(pose.position,pose.quaternion,pose.scale);flame.matrixWorldNeedsUpdate=true
      inverse.getInverse(flame.matrix)
      const u=flame.material.uniforms
      camera.getWorldPosition(u.localEye.value).applyMatrix4(inverse)
      u.boost.value=boost;u.spool.value=smooth(boost/.25)*flick;u.steps.value=preset.flame
    }
    upload()
  }
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
  return {scene,update,clear,get count(){return alive},impact}
}
