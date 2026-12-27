'use strict'
// Three versions of the same polluted evening. Sun elevation and azimuth are
// in degrees, azimuth measured from straight ahead (-Z) towards the right.
const conditions=[
  {el:10.5,az:-21,sun:[1,.35,.075],power:5.2,ambient:3.7,mie:1.1,cover:.555,cirrus:.8,mist:.0034,ground:.030,gain:1,cloud:1,tint:[1.12,.84,.56],foliage:[.50,.40,.36],grass:[1.02,.86,.98]},
  {el:6.8,az:17,sun:[1,.285,.055],power:5.4,ambient:3.8,mie:1.35,cover:.57,cirrus:1,mist:.0040,ground:.036,gain:1.05,cloud:1,tint:[1.16,.76,.50],foliage:[.50,.36,.33],grass:[1.08,.82,.92]},
  {el:8.4,az:-13,sun:[1,.325,.075],power:4.6,ambient:3.9,mie:1.25,cover:.625,cirrus:.62,mist:.0047,ground:.044,gain:1,cloud:1.35,tint:[1.1,.83,.62],foliage:[.50,.42,.41],grass:[.95,.86,1.05]}
]
const sunVector=c=>{
  const e=c.el*Math.PI/180,a=c.az*Math.PI/180
  return new T.Vector3(Math.cos(e)*Math.sin(a),Math.sin(e),-Math.cos(e)*Math.cos(a))
}
// The panorama spends most of its texels straight ahead and near the horizon.
const panoMap=`
const float PI=3.14159265;
vec2 panoUv(vec3 d){
  float a=atan(d.x,-d.z)/PI,e=asin(clamp(d.y,-1.,1.))/(.5*PI);
  float t=asinh(a*6.695)/2.6;
  return vec2(.5+.5*t,clamp(asinh(max(e,0.)*4.457)/2.2,.001,.999));
}
vec3 panoRay(vec2 uv){
  float a=sinh((uv.x*2.-1.)*2.6)/6.695*PI,e=sinh(uv.y*2.2)/4.457*.5*PI;
  return vec3(cos(e)*sin(a),sin(e),-cos(e)*cos(a));
}`
const cloudShader=panoMap+`
varying vec2 st;
uniform highp sampler3D noise3;
uniform vec3 sunlight,sunTint,skyTint;
uniform float cover,cirrus,mie,when,cloudGain,skyGain,salt;
float hash2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
// Single scattering through a Rayleigh, aerosol and ozone atmosphere (km).
vec3 airLight(vec3 d,out vec3 through){
  const float R=6360.;
  const vec3 rayleigh=vec3(.0058,.0135,.0331),ozone=vec3(.00065,.00188,.000085);
  float m=.009*mie;
  float y=max(d.y,.0),top=sqrt(R*R*y*y+2.*R*62.)-R*y;
  float mu=dot(d,sunlight);
  float pr=.0596831*(1.+mu*mu);
  float g=.78,pm=.1193662*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
  vec3 sum=vec3(0.),tau=vec3(0.);
  float previous=0.;
  for(int i=0;i<18;i++){
    float f=(float(i)+.5)/18.,t=top*f*f,ds=top*(float(i+1)*float(i+1))/324.-previous;
    previous+=ds;
    vec3 p=vec3(0.,R+.05,0.)+d*t;
    float h=max(0.,length(p)-R);
    float dr=exp(-h/8.),dm=exp(-h/1.35),dz=max(0.,1.-abs(h-25.)/15.);
    tau+=(rayleigh*dr+vec3(m*1.1*dm)+ozone*dz)*ds;
    float b=dot(p,sunlight),exit=-b+sqrt(max(0.,b*b-dot(p,p)+(R+62.)*(R+62.)));
    vec3 s=vec3(0.);
    for(int k=0;k<7;k++){
      float e=(float(k)+.5)/7.;
      float q=max(0.,length(p+sunlight*exit*e*e)-R),dl=exit*(2.*float(k)+1.)/49.;
      s+=(rayleigh*exp(-q/8.)+vec3(m*1.1*exp(-q/1.35))+ozone*max(0.,1.-abs(q-25.)/15.))*dl;
    }
    // Smoke absorbs blue more strongly than the clean aerosol does.
    vec3 reach=exp(-(s+tau)*vec3(1.,1.22,1.85));
    sum+=reach*(rayleigh*dr*pr+vec3(m*dm*pm)*vec3(1.,.93,.8))*ds;
    // Second-order light keeps the zenith from falling to black.
    sum+=exp(-tau*.6)*(rayleigh*dr*vec3(.05,.05,.075)+m*dm*vec3(.06,.036,.022))*ds*.16;
  }
  through=exp(-tau);
  return sum*11.;
}
float billow(vec3 p,float h,float fine){
  // Shape is erased towards the top, and the base stays flatter.
  vec3 q=p+vec3(when*.0034+salt*23.7,0.,when*.0012+salt*41.3);
  vec3 warp=textureLod(noise3,q*.011,0.).rgb-.5;
  vec4 low=textureLod(noise3,vec3(q.x,q.y*1.6,q.z)*.052+warp*.16,0.);
  float field=textureLod(noise3,vec3(q.xz*.0265,.3).xzy+warp.yxz*.09,0.).b;
  float shape=low.r*.62+low.b*.5+(field-.5)*1.25;
  float profile=smoothstep(0.,.16,h)*smoothstep(1.,.28,h);
  float d=shape*profile-(1.-cover)*.98;
  if(d<=0.)return 0.;
  if(fine>.5){
    vec4 n=textureLod(noise3,q*.171+warp*.31+vec3(0.,when*.0009,0.),0.);
    vec4 e=textureLod(noise3,q*.53-warp*.2,0.);
    d-=(1.-(n.g*.62+n.b*.28+e.a*.24))*.34*(1.-d*.4);
  }
  return min(1.,max(0.,d)*3.1);
}
const float BASE=1.25,TOP=3.55;
float shell(vec3 d,float h){const float R=6360.;float b=R*d.y;return sqrt(b*b+2.*R*h+h*h)-b;}
void main(){
  vec3 d=panoRay(st),through;
  vec3 sky=airLight(d,through)*skyGain;
  float mu=dot(d,sunlight);
  // Tint the air opposite the sun towards violet dust.
  sky*=mix(vec3(.62,.80,1.22),skyTint,smoothstep(-.35,.93,mu));
  float jitter=hash2(gl_FragCoord.xy);
  // High streaks. Two warped sheets sheared by the upper wind.
  float t2=shell(d,7.2);
  vec2 c=(d*t2).xz+vec2(when*.012+salt*31.,when*.004-salt*17.);
  vec3 w=textureLod(noise3,vec3(c*.0105,.17).xzy,0.).rgb-.5;
  mat2 turn=mat2(.92,.39,-.39,.92);
  vec2 s=turn*c;
  float a=textureLod(noise3,vec3(s.x*.0075,.61,s.y*.031)+w*.16,0.).b;
  float b=textureLod(noise3,vec3(s.x*.021,.27,s.y*.087)+w*.34,0.).b;
  float e=textureLod(noise3,vec3(s.x*.071,.83,s.y*.19)+w*.6,0.).g;
  float streak=smoothstep(.44,.83,a*.66+b*.42+(e-.35)*.17)*cirrus;
  float rippled=smoothstep(.40,.70,textureLod(noise3,vec3(c*.022,.44).xzy+w*.2,0.).r)*smoothstep(.45,.7,a)*cirrus;
  float thin=clamp(streak*.82+rippled*.42,0.,1.)*smoothstep(.015,.10,d.y);
  float fwd=pow(max(mu,0.),7.);
  vec3 high=sunTint*(.26+1.25*fwd+.36*max(mu,0.))+sky*.42+vec3(.052,.043,.062);
  sky=mix(sky,high,thin*.78);
  float open=1.-thin*.55;
  // Thick broken cumulus and smoke-stained stratocumulus.
  float t0=shell(d,BASE),t1=shell(d,TOP);
  float len=min(t1-t0,16.);
  vec3 light=vec3(0.);
  float trans=1.,depthSum=0.,wsum=0.;
  if(d.y>.004){
    // At grazing sun the beam enters under the deck and lights the bases.
    vec3 beam=normalize(sunlight*vec3(1.,.42,1.));
    float ph1=(1.-.49)/(12.566*pow(1.49-1.4*mu,1.5)),ph2=(1.-.04)/(12.566*pow(1.04+.4*mu,1.5));
    float phase=ph1*.72+ph2*.62+.022;
    float dt=len/float(STEPS);
    for(int i=0;i<STEPS;i++){
      if(trans<.02)break;
      float t=t0+(float(i)+jitter)*dt;
      vec3 p=d*t;
      float alt=p.y+t*t*(1.-d.y*d.y)/12720.;
      float h=clamp((alt-BASE)/(TOP-BASE),0.,1.);
      vec3 q=vec3(p.x,alt,p.z);
      float far=smoothstep(95.,48.,t);
      float n=billow(q,h,1.)*far;
      if(n<=.001)continue;
      float shade=0.,k=.09;
      for(int j=0;j<LIGHT;j++){
        vec3 u=q+beam*k;
        shade+=billow(u,clamp((u.y-BASE)/(TOP-BASE),0.,1.),j<2?1.:0.)*k*1.25;
        k*=1.95;
      }
      float sigma=n*3.1*cloudGain;
      float direct=exp(-shade*2.7*cloudGain)+.28*exp(-shade*.62*cloudGain)*(1.-.4*max(mu,0.));
      float powder=1.-.72*exp(-sigma*1.5);
      vec3 ambient=mix(vec3(.050,.036,.036),vec3(.058,.068,.098),h)*(.5+.9*h)+sky*.11;
      vec3 inside=sunTint*direct*powder*phase*17.+ambient*1.12;
      float part=exp(-sigma*dt);
      light+=trans*(1.-part)*inside;
      depthSum+=t*trans*(1.-part);wsum+=trans*(1.-part);
      trans*=part;
    }
    // Distance dissolves the deck into the smog above the horizon.
    float t=wsum>0.?depthSum/wsum:0.;
    float veil=exp(-t*.0215*(.6+mie*.5));
    light=light*veil+sky*(1.-trans)*(1.-veil);
    trans=mix(1.,trans,1.);
  }
  vec3 result=sky*trans+light;
  // A dense brown-orange smog bank sits on the horizon.
  float bank=exp(-max(d.y,0.)*15.)+.32*exp(-max(d.y,0.)*4.2);
  vec3 smoke=sunTint*(.24+.62*pow(max(mu,0.),4.)+.95*pow(max(mu,0.),40.))*vec3(1.,.93,.8)+vec3(.036,.024,.022);
  result=mix(result,smoke*.62,clamp(bank*.72*min(mie,1.25),0.,.93));
  gl_FragColor=vec4(max(result,vec3(0.)),open*trans*(1.-.55*bank));
}`
function snapLight(light,aim,axis,distance){
  // Snap in the actual raster axes of this orthographic light. Snapping
  // the camera's XZ position instead drags diagonal shadows across texels.
  const cam=light.shadow.camera
  const right=new T.Vector3(axis.z,0,-axis.x).normalize()
  const up=new T.Vector3().crossVectors(axis,right)
  const pos=light.target.position.copy(aim)
  const snap=(v,size)=>{
    const d=v.dot(aim)
    pos.addScaledVector(v,Math.round(d/size)*size-d)
  }
  snap(right,(cam.right-cam.left)/light.shadow.mapSize.x)
  snap(up,(cam.top-cam.bottom)/light.shadow.mapSize.y)
  light.position.copy(pos).addScaledVector(axis,distance)
}
// Clouds are far away, so the march is spread over many frames. Two finished
// panoramas are crossfaded while the third is filled in horizontal strips.
function panorama(renderer){
  const W=2048,H=512,run=passes(renderer)
  const make=(w,h,wrap)=>{
    const r=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,
      magFilter:T.LinearFilter,generateMipmaps:false,stencilBuffer:false,depthBuffer:false})
    if(wrap)r.texture.wrapS=T.RepeatWrapping
    return r
  }
  const slots=[0,1,2].map(()=>make(W,H,true)),coarse=make(256,128,true),probe=make(256,768,true)
  const uniforms={sunlight:atmosphere.sunlight,sunTint:{value:new T.Vector3()},skyTint:{value:new T.Vector3()},cover:{value:.5},
    cirrus:{value:.5},mie:{value:1},when:{value:0},cloudGain:{value:1},skyGain:{value:1},salt:{value:0}}
  const march=screenMaterial(uniforms,'#define STEPS 44\n#define LIGHT 5\n'+cloudShader)
  // Full-sphere equirectangular copy with the bounce from wet ground below.
  const unwrap=screenMaterial({pano:{value:null},bounce:{value:new T.Vector3(.10,.066,.045)}},panoMap+`
    varying vec2 st;uniform sampler2D pano;uniform vec3 bounce;
    void main(){
      float a=(st.x-.5)*2.*PI,e=(st.y-.5)*PI;
      vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a)),sum=vec3(0.);
      for(int i=0;i<9;i++){
        vec2 o=vec2(float(i%3)-1.,float(i/3)-1.)*vec2(.008,.004);
        vec3 k=normalize(vec3(d.x,max(d.y,.006),d.z));
        sum+=min(textureLod(pano,panoUv(k)+o,0.).rgb,vec3(14.));
      }
      vec3 c=sum/9.;
      gl_FragColor=vec4(mix(bounce*(1.+.8*dot(c,vec3(.33))),c,smoothstep(-.06,.02,d.y)),1.);
    }`)
  const convolve=screenMaterial({source:{value:coarse.texture},row:{value:0}},`
    varying vec2 st;uniform sampler2D source;
    vec3 at(vec3 d){return textureLod(source,vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5),0.).rgb;}
    void main(){
      float level=floor(st.y*6.),v=fract(st.y*6.);
      float a=(st.x-.5)*6.2831853,e=(v-.5)*3.14159265;
      vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));
      vec3 u=vec3(-sin(a),0.,cos(a)),w=cross(u,d),sum=vec3(0.);
      if(level<.5){gl_FragColor=vec4(at(d),1.);return;}
      float weight=0.;
      for(int i=0;i<72;i++){
        float t=(float(i)+.5)/72.,b=float(i)*2.3999632,z,k;
        if(level>4.5){z=sqrt(1.-t);k=1.;}
        else{float r=pow(level/5.,4.);z=max(0.,2.*(1.-t)/(1.+(r-1.)*t)-1.);k=z;}
        if(k<=0.)continue;
        float r=sqrt(1.-z*z);
        sum+=k*at(d*z+u*(r*cos(b))+w*(r*sin(b)));weight+=k;
      }
      gl_FragColor=vec4(sum/weight,1.);
    }`)
  let current=0,line=0,cycle=0,started=0
  function strip(target,from,count){
    target.scissorTest=true;target.scissor.set(0,from,W,count)
    run(march,target)
    target.scissorTest=false
  }
  function light(slot){
    unwrap.uniforms.pano.value=slots[slot].texture
    run(unwrap,coarse);run(convolve,probe)
    lighting.probe.value=probe.texture
  }
  const out={a:{value:null},b:{value:null},mix:{value:0}}
  function reset(c,t){
    uniforms.sunTint.value.fromArray(c.sun);uniforms.skyTint.value.fromArray(c.tint)
    uniforms.cover.value=c.cover;uniforms.cirrus.value=c.cirrus;uniforms.mie.value=c.mie
    uniforms.cloudGain.value=c.cloud;uniforms.skyGain.value=c.gain;uniforms.salt.value=conditions.indexOf(c)
    // The first pair is complete before the route appears.
    for(const [i,offset] of [[0,0],[1,40]]){
      uniforms.when.value=(t+offset)*9
      for(let y=0;y<H;y+=64)strip(slots[i],y,64)
    }
    current=0;line=0;cycle=0;started=t
    out.a.value=slots[0].texture;out.b.value=slots[1].texture;out.mix.value=0
    light(0)
  }
  function advance(rows,t,motion){
    if(!motion||rows<=0)return
    const next=(current+2)%3
    if(line===0)uniforms.when.value=(started+(cycle+2)*40)*9
    strip(slots[next],line,Math.min(rows,H-line))
    line+=rows
    out.mix.value=Math.min(1,line/H)
    if(line<H)return
    line=0;cycle++
    current=(current+1)%3
    out.a.value=slots[current].texture;out.b.value=slots[(current+1)%3].texture;out.mix.value=0
    if(cycle%2===0)light(current)
  }
  return {reset,advance,out}
}
function weather(scene,renderer){
  renderer.gammaOutput=false
  renderer.toneMapping=T.NoToneMapping
  renderer.autoClear=false
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  lighting.aniso=Math.min(8,renderer.capabilities.getMaxAnisotropy()||1)
  const sun=new T.DirectionalLight()
  const vector=atmosphere.sunlight.value
  const outer=new T.DirectionalLight(0xffffff,0)
  scene.add(sun,sun.target,outer,outer.target)
  outer.castShadow=sun.castShadow=true
  // The far cascade changes slowly. Lower presets redraw it every second or
  // third frame, and at once after a jump. Its matrix stays with its map.
  const redraw=renderer.shadowMap.render,drawnAt=new T.Vector3(1e9,0,0)
  let turn=0
  renderer.shadowMap.render=(lights,scene,camera)=>{
    const every=presets[settings.quality].farShadow
    const due=!outer.shadow.map||++turn%every===0||drawnAt.distanceToSquared(outer.position)>144
    if(due&&renderer.shadowMap.autoUpdate)drawnAt.copy(outer.position)
    redraw(due?lights:lights.filter(light=>light!==outer),scene,camera)
  }
  const wide=outer.shadow.camera,cam=sun.shadow.camera
  Object.assign(wide,{left:-92,right:92,bottom:-60,top:60,near:1,far:470})
  Object.assign(cam,{left:-23,right:23,bottom:-18,top:18,near:1,far:190})
  wide.updateProjectionMatrix()
  cam.updateProjectionMatrix()
  const pano=panorama(renderer)
  const material=new T.ShaderMaterial({
    uniforms:{...atmosphere,panoA:pano.out.a,panoB:pano.out.b,panoMix:pano.out.mix},
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
      void main(){
        dir=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:panoMap+`
      uniform sampler2D panoA,panoB;
      uniform float panoMix,capture;
      uniform vec3 sunlight,sunTint;
      varying vec3 dir;
      void main(){
        vec3 d=normalize(dir),e=normalize(vec3(d.x,max(d.y,.0015),d.z));
        vec2 uv=panoUv(e);
        vec4 sky=mix(textureLod(panoA,uv,0.),textureLod(panoB,uv,0.),smoothstep(0.,1.,panoMix));
        // The swollen disc reddens towards its lower limb inside the smog.
        float mu=dot(d,sunlight),angle=acos(clamp(mu,-1.,1.));
        const float size=.0275;
        float disc=smoothstep(size,size*.88,angle);
        float limb=sqrt(max(0.,1.-angle*angle/(size*size)));
        vec3 body=sunTint*vec3(1.,.93,.78)*(9.+17.*limb)*mix(.5,1.,smoothstep(-size,size,d.y-sunlight.y));
        float halo=exp(-angle*21.)*1.15+exp(-angle*6.)*.13;
        sky.rgb+=(body*disc+sunTint*halo)*smoothstep(-.012,.02,d.y)*(.08+.92*sky.a);
        float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        gl_FragColor=vec4(sky.rgb*(1.+(n-.5)*.03),1.);
      }`
  })
  const dome=new T.Mesh(new T.BoxBufferGeometry(2,2,2),material)
  dome.name='dome'
  dome.renderOrder=20;dome.frustumCulled=false
  scene.add(dome)
  const lamps=[-1,1].map(sign=>{
    const lamp=new T.SpotLight(0xffe2b8,1,58,.4,.6,1.5)
    scene.add(lamp,lamp.target)
    return {lamp,sign}
  })
  function shadowSize(light,size,bias){
    const s=light.shadow
    if(s.mapSize.x!==size){
      s.map?.dispose()
      s.map=null
      s.mapSize.set(size,size)
    }
    s.bias=bias/size
  }
  let last=-1
  function update(g,pose,preset,headlights,clock){
    const i=g.route.sky,climate=conditions[i]
    if(i!==last){
      vector.copy(sunVector(climate)).normalize()
      atmosphere.sunTint.value.fromArray(climate.sun)
      atmosphere.skyPower.value=climate.ambient
      atmosphere.grassTone.value.fromArray(climate.grass)
      lighting.foliage.value.fromArray(climate.foliage)
      atmosphere.mist.value=climate.mist
      atmosphere.groundFog.value=climate.ground
      sun.color.fromArray(climate.sun);sun.intensity=climate.power
      pano.reset(climate,clock)
      last=i
    }else pano.advance(preset.skyRows,clock,settings.motion)
    outer.visible=preset.cascades>1
    atmosphere.level.value=settings.quality
    atmosphere.wetness.value=[.78,.86,1][i]
    if(!outer.visible&&outer.shadow.map){outer.shadow.map.dispose();outer.shadow.map=null}
    shadowSize(outer,Math.min(preset.shadow,2048),-.27)
    shadowSize(sun,preset.shadow,-.2)
    atmosphere.normalOffset.value.set(1.55*46/preset.shadow,1.2*184/outer.shadow.mapSize.x)
    const a=pose.rotation.y
    const forward=new T.Vector3(-Math.sin(a),0,-Math.cos(a))
    const aim=pose.position.clone().addScaledVector(forward,5)
    aim.y=1
    snapLight(sun,aim,vector,95)
    snapLight(outer,aim.addScaledVector(forward,40),vector,235)
    for(const {lamp,sign} of lamps){
      lamp.intensity=headlights?1.9:0
      lamp.position.set(sign,.84,-.74).applyQuaternion(pose.quaternion).add(pose.position)
      lamp.target.position.set(sign*1.43,-.62,-18).applyQuaternion(pose.quaternion).add(pose.position)
    }
    const beam=atmosphere.beam.value,ahead=new T.Vector3(0,-.055,-1).applyQuaternion(pose.quaternion).normalize()
    const nose=new T.Vector3(0,.9,-.4).applyQuaternion(pose.quaternion).add(pose.position)
    beam.set(nose.x,nose.y,nose.z,headlights?.85:0)
    atmosphere.beamDir.value.copy(ahead)
  }
  // Development aid for tools/capture.cjs.
  const plain=screenMaterial({a:pano.out.a},`varying vec2 st;uniform sampler2D a;
    void main(){vec3 c=texture2D(a,st).rgb*1.2;gl_FragColor=vec4(pow(c/(1.+c*.75),vec3(.4545)),1.);}`),run=passes(renderer)
  return {update,sun,outer,show:()=>run(plain,null)}
}
