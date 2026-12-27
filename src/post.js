'use strict'
// The scene is drawn once into a multisampled HDR target, then resolved.
// Everything after that works on linear light and the resolved depth.
const screenVertex='varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'
const frameUniforms={
  depthMap:{value:null},invView:{value:new T.Matrix4()},oldView:{value:new T.Matrix4()},viewProj:{value:new T.Matrix4()},
  eye:{value:new T.Vector3()},texel:{value:new T.Vector2()},frame:{value:0},
  nearMap:{value:null},nearSpace:{value:new T.Matrix4()},farMap:{value:null},farSpace:{value:new T.Matrix4()},
  hasFar:{value:0},far:{value:260},busPose:{value:new T.Vector4()},busShift:{value:new T.Vector3()}
}
const depthTools=`
#include <packing>
uniform sampler2D depthMap;
uniform mat4 invView,viewProj,oldView;
uniform vec3 eye;
uniform vec2 texel;
uniform float frame;
varying vec2 st;
vec3 worldAt(vec2 uv,float z){
  vec4 p=invView*vec4(vec3(uv,z)*2.-1.,1.);
  return p.xyz/p.w;
}
float rawDepth(vec2 uv){return texture2D(depthMap,uv).r;}
float dither(vec2 p){return fract(52.9829189*fract(dot(p+5.588238*mod(frame,64.),vec2(.06711056,.00583715))));}
`
// Density of the smog in world space. A uniform haze, slow banks tens of
// metres across and a shallow layer that rolls over the road and the water.
const smogShader=`
uniform highp sampler3D noise3;
uniform float mist,groundFog,clockSeconds;
vec2 smogAt(vec3 p,float dist){
  // The rolling layer lies at field level and thins again over the rivers.
  float h=max(p.y+1.3,(-1.3-p.y)*.8);
  vec3 drift=vec3(clockSeconds*.0105,0.,clockSeconds*.0042);
  vec3 broad=textureLod(noise3,p*vec3(.0061,.021,.0061)+drift*.31,0.).rgb;
  float bank=smoothstep(.36,.74,broad.b*.72+broad.g*.42);
  vec3 wisp=textureLod(noise3,p*vec3(.031,.085,.031)+drift*vec3(1.9,0.,1.4)+broad*.13,0.).rgb;
  float roll=smoothstep(.33,.78,wisp.b*.7+wisp.g*.36+(broad.b-.5)*.5);
  float haze=mist*(.42+1.18*bank*exp(-h*.03))*exp(-h*.026);
  float low=groundFog*(exp(-h*.46)*(.1+1.45*roll)+.42*exp(-h*.115)*bank*(.3+.9*roll));
  // Keep a pocket of clearer air in front of the driver.
  low*=smoothstep(3.,34.,dist)*.86+.14;
  return vec2(haze,low);
}
`
function passes(renderer){
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const quad=new T.Mesh(new T.PlaneBufferGeometry(2,2))
  quad.frustumCulled=false
  scene.add(quad)
  return (material,target)=>{
    quad.material=material
    renderer.render(scene,cam,target||undefined,false)
  }
}
const screens=[]
function screenMaterial(uniforms,fragmentShader,extra={}){
  const m=new T.ShaderMaterial({uniforms,vertexShader:screenVertex,fragmentShader,depthTest:false,depthWrite:false,...extra})
  screens.push(m)
  return m
}
function pipeline(renderer,sun,outer){
  const gl=renderer.context,run=passes(renderer),F=frameUniforms
  let w=0,h=0,samples=-1,flip=0,msaa=null,fresh=true,frame=0
  let t={}
  const hdr=(w,h,alpha=false,depth=false)=>new T.WebGLRenderTarget(Math.max(1,w|0),Math.max(1,h|0),{
    format:alpha?T.RGBAFormat:T.RGBFormat,type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,
    generateMipmaps:false,stencilBuffer:false,depthBuffer:depth})
  const ldr=(w,h)=>new T.WebGLRenderTarget(Math.max(1,w|0),Math.max(1,h|0),{minFilter:T.LinearFilter,generateMipmaps:false,stencilBuffer:false,depthBuffer:false})
  function release(){
    if(msaa){
      renderer.properties.get(t.scene).__webglFramebuffer=msaa.resolve
      gl.deleteFramebuffer(msaa.fb);gl.deleteRenderbuffer(msaa.colour);gl.deleteRenderbuffer(msaa.depth)
      msaa=null
    }
    for(const x of Object.values(t))for(const r of [].concat(x)){r.depthTexture?.dispose();r.dispose()}
    t={}
  }
  function resize(nw,nh,p){
    if(nw===w&&nh===h&&p.samples===samples&&t.scene)return
    release();w=nw;h=nh;samples=p.samples;fresh=true
    t.scene=hdr(w,h,false,true)
    t.scene.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType)
    t.lit=hdr(w,h);t.swap=hdr(w,h);t.out=ldr(w,h)
    t.ao=ldr(w/2,h/2)
    t.fog=[hdr(w/2,h/2,true),hdr(w/2,h/2,true)]
    t.bloom=[]
    for(let i=0,a=w/2,b=h/2;i<7&&Math.min(a,b)>6;i++,a/=2,b/=2)t.bloom.push(hdr(a,b))
    renderer.setRenderTarget(t.scene)
    if(samples>1){
      const n=Math.min(samples,gl.getParameter(gl.MAX_SAMPLES)),props=renderer.properties.get(t.scene)
      msaa={resolve:props.__webglFramebuffer,fb:gl.createFramebuffer(),colour:gl.createRenderbuffer(),depth:gl.createRenderbuffer()}
      gl.bindFramebuffer(gl.FRAMEBUFFER,msaa.fb)
      gl.bindRenderbuffer(gl.RENDERBUFFER,msaa.colour)
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.R11F_G11F_B10F,w,h)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,msaa.colour)
      gl.bindRenderbuffer(gl.RENDERBUFFER,msaa.depth)
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.DEPTH_COMPONENT24,w,h)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,msaa.depth)
      gl.bindRenderbuffer(gl.RENDERBUFFER,null)
      gl.bindFramebuffer(gl.FRAMEBUFFER,msaa.resolve)
    }
  }
  function drawScene(scene,camera){
    const props=renderer.properties.get(t.scene)
    if(msaa){
      renderer.setRenderTarget(null)
      props.__webglFramebuffer=msaa.fb
    }
    renderer.render(scene,camera,t.scene,true)
    if(msaa){
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,msaa.fb)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,msaa.resolve)
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST)
      gl.bindFramebuffer(gl.FRAMEBUFFER,msaa.fb)
      gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT])
      props.__webglFramebuffer=msaa.resolve
    }
  }

  const occlusion=screenMaterial({...F,...atmosphere,radius:{value:1.35},count:{value:8},probes:{value:9}},depthTools+`
    uniform vec3 sunlight;
    uniform float radius,count,probes;
    void main(){
      float z=rawDepth(st);
      if(z>=1.){gl_FragColor=vec4(1.);return;}
      vec3 p=worldAt(st,z);
      vec2 e=texel;
      // Choose the flatter side of each axis so silhouettes keep their normals.
      vec3 l=worldAt(st-vec2(e.x,0.),rawDepth(st-vec2(e.x,0.))),r=worldAt(st+vec2(e.x,0.),rawDepth(st+vec2(e.x,0.)));
      vec3 b=worldAt(st-vec2(0.,e.y),rawDepth(st-vec2(0.,e.y))),u=worldAt(st+vec2(0.,e.y),rawDepth(st+vec2(0.,e.y)));
      vec3 dx=dot(p-l,p-l)<dot(r-p,r-p)?p-l:r-p;
      vec3 dy=dot(p-b,p-b)<dot(u-p,u-p)?p-b:u-p;
      vec3 n=normalize(cross(dx,dy));
      float dist=distance(p,eye);
      vec3 view=(eye-p)/dist;
      if(dot(n,view)<0.)n=-n;
      vec4 clip=viewProj*vec4(p,1.);
      float reach=radius*(1.+dist*.02);
      vec4 off=viewProj*vec4(p+normalize(cross(view,vec3(0.,1.,.01)))*reach,1.);
      float px=clamp(length(off.xy/off.w-clip.xy/clip.w)*.5,.004,.22);
      float aspect=texel.x/texel.y,phase=dither(gl_FragCoord.xy)*6.2831853,sum=0.;
      for(float i=0.;i<16.;i++){
        if(i>=count)break;
        float a=phase+i*2.3999632,k=sqrt((i+.5)/count);
        vec2 q=st+vec2(cos(a)*aspect,sin(a))*px*k;
        float d=rawDepth(q);
        if(d>=1.)continue;
        vec3 v=worldAt(q,d)-p;
        float m=dot(v,v);
        sum+=max(0.,dot(v,n)-.018-.0011*dist)/(sqrt(m)+.0001)*(1.-smoothstep(reach*.4,reach*1.7,sqrt(m)));
      }
      float ao=pow(clamp(1.-1.75*sum/count,0.,1.),1.45);
      // Screen-space contact shadows towards the sun for small gaps that the
      // cascades cannot resolve: tyres, kerbs, stems and stones.
      float contact=1.;
      if(dist<46.&&dot(n,sunlight)>.02){
        float len=.16+.011*dist,j=dither(gl_FragCoord.xy+17.);
        for(float i=0.;i<12.;i++){
          if(i>=probes)break;
          vec3 s=p+n*(.008+.0009*dist)+sunlight*len*(i+j)*3./probes;
          vec4 c=viewProj*vec4(s,1.);
          vec2 q=c.xy/c.w*.5+.5;
          float d=rawDepth(q);
          float gap=distance(s,eye)-distance(worldAt(q,d),eye);
          if(gap>.012+.0012*dist&&gap<.3+len*.6){contact=(i+j)/probes*.6;break;}
        }
        contact=mix(contact,1.,smoothstep(28.,46.,dist));
      }
      gl_FragColor=vec4(ao,contact,1.,1.);
    }`)

  const volume=screenMaterial({...F,...atmosphere,valleyProbe:lighting.probe,history:{value:null},steps:{value:22},blend:{value:.9}},
    depthTools+probeShader+smogShader+`
    uniform sampler2D nearMap,farMap,history;
    uniform mat4 nearSpace,farSpace;
    uniform float hasFar,steps,blend,skyPower,fogShadow;
    uniform vec3 sunlight,sunTint;
    uniform vec4 flareA,flareB,beam;
    uniform vec3 flareColourA,flareColourB,beamDir,lampTint;
    uniform vec4 lamps[6];
    float lit(vec3 p){
      vec3 q=(nearSpace*vec4(p,1.)).xyz;
      vec2 a=abs(q.xy-.5);
      if(max(a.x,a.y)<.485)return step(q.z-.0009,unpackRGBAToDepth(textureLod(nearMap,q.xy,0.)));
      if(hasFar>.5){
        q=(farSpace*vec4(p,1.)).xyz;a=abs(q.xy-.5);
        if(max(a.x,a.y)<.49)return step(q.z-.0012,unpackRGBAToDepth(textureLod(farMap,q.xy,0.)));
      }
      return 1.;
    }
    float hg(float mu,float g){float k=1.+g*g-2.*g*mu;return (1.-g*g)/(12.566*k*sqrt(k));}
    void main(){
      float z=rawDepth(st);
      vec3 target=worldAt(st,min(z,.99999));
      vec3 ray=target-eye;
      float dist=length(ray);ray/=dist;
      if(z>=1.)dist=900.;
      float end=min(dist,240.);
      float mu=dot(ray,sunlight);
      float phase=hg(mu,.66)*.42+hg(mu,.25)*.5+.008;
      vec3 up=radianceAt(vec2(.5,.98),5.)*skyPower;
      vec3 side=filteredSky(normalize(vec3(ray.x,.14,ray.z)),.7);
      vec3 ambient=mix(up*.34,side,.55);
      vec3 cool=ambient*vec3(.62,.74,.96);
      vec3 light=vec3(0.);
      float trans=1.,j=dither(gl_FragCoord.xy),prev=0.;
      for(float i=0.;i<48.;i++){
        if(i>=steps||trans<.015)break;
        float f=(i+j)/steps,d=end*(.12*f+.88*f*f),stepLength=max(.02,end*((i+1.)/steps*(.12+.88*(i+1.)/steps))-prev);
        prev+=stepLength;
        vec3 p=eye+ray*d;
        vec2 s=smogAt(p,d);
        float sigma=s.x+s.y;
        float open=mix(1.,lit(p),fogShadow);
        vec3 inside=sunTint*phase*open*3.7+mix(cool,ambient,open*.8+.2);
        vec3 a=p-flareA.xyz,b=p-flareB.xyz;
        inside+=flareColourA*flareA.w/(1.+dot(a,a)*.42)+flareColourB*flareB.w/(1.+dot(b,b)*.35);
        vec3 c=p-beam.xyz;
        float reach=length(c),cone=smoothstep(.93,.995,dot(c/max(reach,.01),beamDir));
        inside+=vec3(1.,.87,.66)*beam.w*cone/(1.+reach*reach*.021);
        float part=exp(-sigma*stepLength);
        light+=trans*(1.-part)*inside;
        trans*=part;
      }
      // Street lamps: exact integral of an inverse-square glow along the ray.
      for(int i=0;i<6;i++){
        vec3 o=lamps[i].xyz-eye;
        float b=dot(o,ray),h=sqrt(max(.05,dot(o,o)-b*b)+.12);
        light+=lampTint*lamps[i].w*(atan((min(dist,240.)-b)/h)+atan(b/h))/h*smogAt(lamps[i].xyz-vec3(0.,2.,0.),b).x*1.6;
      }
      vec4 now=vec4(light,trans);
      // Reproject a point at the mean scattering depth and blend with history.
      vec4 old=oldView*vec4(eye+ray*min(dist,42.),1.);
      vec2 q=old.xy/old.w*.5+.5;
      vec2 edge=abs(q-.5);
      if(blend>0.&&old.w>0.&&max(edge.x,edge.y)<.499){
        vec4 past=texture2D(history,q);
        // Bound the past by the present so moving silhouettes do not smear.
        vec4 span=vec4(.1)+abs(now)*.55;
        now=mix(now,clamp(past,now-span,now+span),blend);
      }
      gl_FragColor=now;
    }`)

  const compose=screenMaterial({...F,...atmosphere,valleyProbe:lighting.probe,colour:{value:null},fogMap:{value:null},aoMap:{value:null},aoPower:{value:1}},
    depthTools+probeShader+`
    uniform sampler2D colour,fogMap,aoMap;
    uniform float far,aoPower,mist;
    uniform vec3 sunlight,sunTint;
    float linear(float z){vec4 a=invView*vec4(0.,0.,z*2.-1.,1.);return distance(a.xyz/a.w,eye);}
    void main(){
      float z=rawDepth(st);
      vec3 c=texture2D(colour,st).rgb;
      vec2 cell=texel*2.,pos=st/cell-.5,base=floor(pos),f=pos-base;
      float here=linear(z),total=0.;
      vec4 fog=vec4(0.);vec2 ao=vec2(0.);
      for(int i=0;i<4;i++){
        vec2 o=vec2(float(i&1),float(i>>1)),uv=(base+o+.5)*cell;
        float there=linear(rawDepth(uv));
        float w=(o.x>.5?f.x:1.-f.x)*(o.y>.5?f.y:1.-f.y)*1./(.04+abs(there-here)/max(here,.5)*9.)+.0001;
        fog+=texture2D(fogMap,uv)*w;total+=w;
        ao+=w*(.5*texture2D(aoMap,uv).rg+.125*(texture2D(aoMap,uv+cell*vec2(1.6,.7)).rg+texture2D(aoMap,uv+cell*vec2(-.7,1.6)).rg+
          texture2D(aoMap,uv+cell*vec2(-1.6,-.7)).rg+texture2D(aoMap,uv+cell*vec2(.7,-1.6)).rg));
      }
      fog/=total;ao/=total;
      vec3 p=worldAt(st,z),v=p-eye;
      float d=length(v);
      vec3 ray=v/d;
      if(z<1.&&aoPower>0.){
        // Bright pixels are mostly direct light and keep more of their energy.
        float lum=dot(c,vec3(.3,.5,.2));
        float k=mix(1.,ao.r,aoPower*(1.-.45*smoothstep(.5,3.,lum)));
        c*=k*mix(1.,mix(.52,1.,ao.g),aoPower);
      }
      if(z<1.){
        // Aerial perspective beyond the marched range, then a soft limit that
        // hides streaming. Tall silhouettes stay visible through the haze.
        vec3 airDir=normalize(vec3(ray.x,max(.028,ray.y*.5+.02),ray.z));
        vec3 air=filteredSky(airDir,.36);
        float tau=mist*max(0.,d-150.)*.75;
        float limit=max(smoothstep(far*.7,far,abs(v.z)),smoothstep(185.,290.,abs(v.x)));
        limit=mix(limit,limit*.5,smoothstep(11.,24.,p.y));
        c=mix(air,c,exp(-tau)*(1.-limit));
      }
      gl_FragColor=vec4(max(vec3(0.),c*fog.a+fog.rgb),1.);
    }`)

  const smear=screenMaterial({...F,colour:{value:null},amount:{value:0},burst:{value:0}},depthTools+`
    uniform sampler2D colour;
    uniform float amount,burst;
    uniform vec4 busPose;
    uniform vec3 busShift;
    void main(){
      vec3 p=worldAt(st,rawDepth(st));
      // Points inside the coach's oriented box move with it, not with the road.
      vec2 d=p.xz-busPose.xy;
      vec2 q=vec2(busPose.w*d.x-busPose.z*d.y,busPose.z*d.x+busPose.w*d.y);
      bool coach=abs(q.x)<1.75&&q.y>-.6&&q.y<12.5&&p.y<4.6&&p.y>.12;
      vec4 o=oldView*vec4(coach?p-busShift:p,1.);
      vec2 v=(st-(o.xy/o.w*.5+.5))*amount;
      vec2 c=st-vec2(.5,.56);
      if(!coach)v+=c*burst*smoothstep(.08,.6,length(c));
      float len=length(v);
      v*=min(1.,.05/max(len,.00001));
      vec3 sum=texture2D(colour,st).rgb;
      if(len>texel.x*.7){
        float j=dither(gl_FragCoord.xy)-.5,n=1.;
        for(int i=-3;i<=3;i++){
          if(i==0)continue;
          vec2 uv=st+v*(float(i)+j)/7.;
          vec3 w=worldAt(uv,rawDepth(uv));
          vec2 e=w.xz-busPose.xy;
          vec2 k=vec2(busPose.w*e.x-busPose.z*e.y,busPose.z*e.x+busPose.w*e.y);
          bool other=abs(k.x)<1.75&&k.y>-.6&&k.y<12.5&&w.y<4.6&&w.y>.12;
          if(other!=coach)continue;
          sum+=texture2D(colour,uv).rgb;n+=1.;
        }
        sum/=n;
      }
      gl_FragColor=vec4(sum,1.);
    }`)

  const bright=screenMaterial({colour:{value:null},texel:{value:new T.Vector2()},first:{value:1}},`
    varying vec2 st;uniform sampler2D colour;uniform vec2 texel;uniform float first;
    vec3 tap(vec2 o){
      vec3 c=min(texture2D(colour,st+o*texel).rgb,vec3(90.));
      if(first>.5){
        float l=max(c.r,max(c.g,c.b));
        // Selective: only light above display white, weighted against fireflies.
        c*=smoothstep(.85,2.6,l)/(1.+l*.045);
      }
      return c;
    }
    void main(){
      vec3 c=tap(vec2(0.))*.25;
      c+=(tap(vec2(-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.)))*.125;
      c+=(tap(vec2(-2.,0.))+tap(vec2(2.,0.))+tap(vec2(0.,-2.))+tap(vec2(0.,2.)))*.0625;
      gl_FragColor=vec4(c,1.);
    }`)
  const widen=screenMaterial({colour:{value:null},texel:{value:new T.Vector2()},gain:{value:1}},`
    varying vec2 st;uniform sampler2D colour;uniform vec2 texel;uniform float gain;
    void main(){
      vec3 c=texture2D(colour,st).rgb*.25;
      for(int i=0;i<4;i++){
        float a=float(i)*1.5707963;
        c+=texture2D(colour,st+vec2(cos(a),sin(a))*texel*1.3).rgb*.125;
        c+=texture2D(colour,st+vec2(cos(a+.785),sin(a+.785))*texel*1.6).rgb*.0625;
      }
      gl_FragColor=vec4(c*gain,1.);
    }`,{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,transparent:true})

  const grade=screenMaterial({...F,...atmosphere,colour:{value:null},glow:{value:null},bloomPower:{value:.13},exposure:{value:1},
    boost:{value:0},heatA:{value:new T.Vector4()},heatB:{value:new T.Vector4()},vignette:{value:1}},depthTools+`
    uniform sampler2D colour,glow;
    uniform highp sampler3D noise3;
    uniform float bloomPower,exposure,boost,clockSeconds,vignette;
    uniform vec4 heatA,heatB;
    vec2 shimmer(vec4 h){
      // Rising hot air around an exhaust: xy centre, z radius, w strength.
      if(h.w<=.001)return vec2(0.);
      vec2 d=(st-h.xy)*vec2(texel.y/texel.x,1.);
      float k=h.w*exp(-dot(d,d)/(h.z*h.z));
      vec3 q=vec3(st*vec2(texel.y/texel.x,1.)*9.-vec2(0.,clockSeconds*1.1),clockSeconds*.37);
      return (textureLod(noise3,q*.4,0.).bg-.5)*k*.0085;
    }
    vec3 aces(vec3 c){
      vec3 v=mat3(.59719,.076,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;
      vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;
      return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);
    }
    void main(){
      vec2 uv=st+shimmer(heatA)+shimmer(heatB);
      vec3 c=texture2D(colour,uv).rgb;
      vec2 r=st-.5;
      if(boost>.01){
        vec2 o=r*dot(r,r)*.012*boost;
        c.r=texture2D(colour,uv+o).r;c.b=texture2D(colour,uv-o).b;
      }
      c+=texture2D(glow,uv).rgb*bloomPower;
      c*=exposure*(1.-vignette*.42*smoothstep(.16,.9,dot(r,r)*1.9));
      c=aces(c);
      // Split tone. Smoke-blue shadows, amber highlights, gentle contrast.
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(c,c*vec3(.93,1.005,1.1),(1.-smoothstep(0.,.32,l))*.55);
      c=mix(c,c*vec3(1.045,1.,.93),smoothstep(.35,.95,l)*.6);
      c=max(vec3(0.),mix(vec3(l),c,1.2));
      c=pow(max(c,vec3(0.)),vec3(1./2.2));
      c+=(dither(gl_FragCoord.xy)-.5)*(1./255.+.011*(1.-l));
      gl_FragColor=vec4(c,1.);
    }`)

  // FXAA on the graded picture, followed by a light adaptive sharpen so the
  // reduced internal resolutions stay crisp at the size of the canvas.
  const present=screenMaterial({colour:{value:null},texel:{value:new T.Vector2()},sharp:{value:.35}},`
    varying vec2 st;uniform sampler2D colour;uniform vec2 texel;uniform float sharp;
    float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
    void main(){
      vec3 m=texture2D(colour,st).rgb;
      vec3 a=texture2D(colour,st+texel*vec2(-1.,-1.)).rgb,b=texture2D(colour,st+texel*vec2(1.,-1.)).rgb;
      vec3 c=texture2D(colour,st+texel*vec2(-1.,1.)).rgb,d=texture2D(colour,st+texel).rgb;
      float lm=luma(m),la=luma(a),lb=luma(b),lc=luma(c),ld=luma(d);
      float lo=min(lm,min(min(la,lb),min(lc,ld))),hi=max(lm,max(max(la,lb),max(lc,ld)));
      vec3 outColour=m;
      if(hi-lo>max(.045,hi*.11)){
        vec2 dir=vec2(-((la+lb)-(lc+ld)),(la+lc)-(lb+ld));
        float k=1./(min(abs(dir.x),abs(dir.y))+max((la+lb+lc+ld)*.03125,.0078));
        dir=clamp(dir*k,-6.,6.)*texel;
        vec3 e=.5*(texture2D(colour,st+dir*(-1./6.)).rgb+texture2D(colour,st+dir*(1./6.)).rgb);
        vec3 f=e*.5+.25*(texture2D(colour,st-dir*.5).rgb+texture2D(colour,st+dir*.5).rgb);
        float lf=luma(f);
        outColour=lf<lo||lf>hi?e:f;
      }
      vec3 n=texture2D(colour,st+vec2(0.,texel.y)).rgb,s=texture2D(colour,st-vec2(0.,texel.y)).rgb;
      vec3 w=texture2D(colour,st-vec2(texel.x,0.)).rgb,e=texture2D(colour,st+vec2(texel.x,0.)).rgb;
      vec3 mn=min(m,min(min(n,s),min(w,e))),mx=max(m,max(max(n,s),max(w,e)));
      vec3 amount=sqrt(clamp(min(mn,1.-mx)/max(mx,vec3(.001)),0.,1.))*sharp*-.2;
      outColour=clamp((outColour+(n+s+w+e)*amount)/(1.+4.*amount),0.,1.);
      gl_FragColor=vec4(outColour,1.);
    }`)

  const inverse=new T.Matrix4(),vp=new T.Matrix4(),priorVP=new T.Matrix4(),lastBus=new T.Vector3()
  let hasPrior=false
  return {
    resize,release,
    get size(){return [w,h]},
    get depth(){return t.scene.depthTexture},
    get coverage(){return samples>1},
    get target(){return t.scene},
    draw(scene,camera,o){
      const p=o.preset
      drawScene(scene,camera)
      frame++
      camera.getWorldPosition(F.eye.value)
      camera.matrixWorldInverse.getInverse(camera.matrixWorld)
      vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      if(o.cut||!hasPrior){priorVP.copy(vp);lastBus.copy(o.pose.position);fresh=true;hasPrior=true}
      F.viewProj.value.copy(vp);F.oldView.value.copy(priorVP)
      F.invView.value.getInverse(vp)
      F.texel.value.set(1/w,1/h);F.frame.value=frame
      F.depthMap.value=t.scene.depthTexture
      F.nearMap.value=sun.shadow.map.texture;F.nearSpace.value.copy(sun.shadow.matrix)
      const wide=outer.visible&&outer.shadow.map
      F.hasFar.value=wide?1:0
      F.farMap.value=(wide?outer:sun).shadow.map.texture;F.farSpace.value.copy(outer.shadow.matrix)
      F.far.value=p.range+36
      F.busPose.value.set(o.pose.position.x,o.pose.position.z,Math.sin(o.pose.rotation.y),Math.cos(o.pose.rotation.y))
      F.busShift.value.subVectors(o.pose.position,lastBus)
      if(p.ao>0){
        occlusion.uniforms.count.value=p.aoTaps;occlusion.uniforms.probes.value=p.contact
        run(occlusion,t.ao)
      }
      volume.uniforms.steps.value=p.fogSteps
      volume.uniforms.history.value=t.fog[flip].texture
      volume.uniforms.blend.value=fresh?0:.88
      run(volume,t.fog[1-flip])
      flip=1-flip;fresh=false
      compose.uniforms.colour.value=t.scene.texture
      compose.uniforms.fogMap.value=t.fog[flip].texture
      compose.uniforms.aoMap.value=t.ao.texture
      compose.uniforms.aoPower.value=p.ao
      run(compose,t.lit)
      let result=t.lit
      if(o.blur>0||o.burst>.001){
        smear.uniforms.colour.value=t.lit.texture
        smear.uniforms.amount.value=o.blur;smear.uniforms.burst.value=o.burst*.055
        run(smear,t.swap);result=t.swap
      }
      // Particles carry their own shutter streaks, so they follow the blur.
      if(o.effects)renderer.render(o.effects,camera,result,false)
      const n=Math.min(p.bloom,t.bloom.length)
      for(let i=0;i<n;i++){
        const src=i?t.bloom[i-1]:result
        bright.uniforms.colour.value=src.texture
        bright.uniforms.texel.value.set(1/src.width,1/src.height)
        bright.uniforms.first.value=i?0:1
        run(bright,t.bloom[i])
      }
      for(let i=n-1;i>0;i--){
        widen.uniforms.colour.value=t.bloom[i].texture
        widen.uniforms.texel.value.set(1/t.bloom[i].width,1/t.bloom[i].height)
        widen.uniforms.gain.value=.92
        run(widen,t.bloom[i-1])
      }
      const u=grade.uniforms
      u.colour.value=result.texture;u.glow.value=t.bloom[0].texture
      u.bloomPower.value=.16;u.exposure.value=o.exposure
      u.boost.value=o.burst;u.vignette.value=o.cab?.45:1
      u.heatA.value.copy(o.heat[0]);u.heatB.value.copy(o.heat[1])
      run(grade,t.out)
      present.uniforms.colour.value=t.out.texture
      present.uniforms.texel.value.set(1/w,1/h)
      present.uniforms.sharp.value=p.sharp
      run(present,null)
      priorVP.copy(vp);lastBus.copy(o.pose.position)
    }
  }
}
