'use strict'
// Positions stay on the collision ribbons. UVs here are (crossfall, chainage)
// in metres. The paint and wheel paths follow a bend without shearing sideways.
const ROAD_WIDTH=18,ROAD_TEXELS=[256,1024]
// GLSL copy of damage.js. The integer hash matches Math.imul bit for bit.
const damageShader=`
uniform vec4 featA[24],featB[24];
uniform float from,sky,count,deck,flood;
varying vec2 st;
float hash(int x,int z){
  uint a=uint(x)*374761393u+uint(z)*668265263u;
  a=(a^(a>>13u))*1274126177u;
  return float(a^(a>>16u))/4294967296.;
}
float ease(float t){t=clamp(t,0.,1.);return t*t*(3.-2.*t);}
float noise(float x,float z){
  float i=floor(x),j=floor(z),u=ease(x-i),v=ease(z-j);
  int a=int(i),b=int(j);
  return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v);
}
const float EDGE=${Road.edge.toFixed(3)},LANE=${Road.laneWidth.toFixed(3)};
float severity(float s){
  return clamp(.12+.95*noise(s*.0105+3.7,11.3+sky)*.62+.42*noise(s*.034,41.9+sky),0.,1.)*mix(1.,.3,deck);
}
float level(float s){
  float f=.66*noise(s*.0135+19.1,2.7+sky)+.34*noise(s*.047,8.9+sky);
  return -.043+.05*f+flood-.012*deck;
}
vec3 surfaceAt(float d,float s){
  float sev=severity(s),side=abs(d);
  float calm=ease((s-4.)/26.)*mix(1.,.42,deck);
  float roll=.036*(noise(d*.17+7.3,s*.083)-.5)*2.+.013*(noise(d*.52,s*.33+40.7)-.5)*2.;
  float path=abs(abs(mod(side,LANE)-LANE*.5)-.93)/.36;
  float rut=-.012*exp(-path*path)*(.45+sev);
  float crown=.007-.021*(d/EDGE)*(d/EDGE);
  float bite=noise(s*.31,d>0.?17.1:29.7)*.72+noise(s*1.13,d>0.?5.3:63.1)*.28;
  float fray=-.058*ease((side-EDGE+.78-.95*(bite-.42))/.4)*ease((bite-.40)/.16);
  float h=(roll+rut+fray)*calm+crown;
  float kind=0.,crack=sev*.72+.5*(noise(d*.41+3.,s*.23)-.5)+.34*ease((side-EDGE+1.1)/1.)*step(.42,bite);
  for(int i=0;i<24;i++){
    if(float(i)>=count)break;
    vec4 a=featA[i],b=featB[i];
    float x=d-a.x,y=s-a.y;
    if(b.y>1.5){
      float t=abs(y+b.w*d+.42*(noise(d*.55+b.z,3.3)-.5))/a.w;
      if(t<1.)h+=b.x*(.5+.5*cos(3.14159265*t))*(1.-ease((side-6.7)/1.));
      if(b.y<2.5)crack+=.6*(1.-ease((t-.1)/1.));
      else kind=max(kind,2.*(1.-ease((t-.95)/.1)));
      continue;
    }
    if(abs(x)>a.z*1.7+.6||abs(y)>a.w*1.7+.6)continue;
    if(b.y>.5){
      float u=x+b.w*y,v=y-b.w*x;
      float q=max(abs(u)-a.z,abs(v)-a.w)+.16*(noise(d*1.7+b.z,s*1.7)-.5);
      float k=1.-ease((q+.09)/.15);
      h+=b.x*k;kind=max(kind,k);
      crack+=.42*(1.-ease(abs(q)/.3))-.55*k;
    }else{
      float q=length(vec2(x/a.z,y/a.w))+.62*(noise(d*2.1+b.z,s*2.1)-.5);
      float k=1.-ease((q-.5)/.42);
      h+=b.x*k+.011*ease((q-.82)/.2)*(1.-ease((q-1.02)/.4));
      kind=min(kind,-k);
      crack+=.75*(1.-ease((q-.7)/.95));
    }
  }
  return vec3(h*(1.-ease((side-EDGE)/.17)),crack,kind);
}
void main(){
  float d=(st.x-.5)*${ROAD_WIDTH.toFixed(1)};
  float s=from+(st.y*${ROAD_TEXELS[1]}.-.5)/${ROAD_TEXELS[1]-1}.*84.;
  vec3 k=surfaceAt(d,s);
  gl_FragColor=vec4(k.x,s<6.?-.05:level(s)-k.x,k.y,k.z);
}`
// Tileable fracture atlas. R main plates, G crazing, B stones, A soft mottling.
const crackShader=`
varying vec2 st;
uniform highp sampler3D noise3;
vec2 rnd(vec2 p,float n){
  p=mod(p,n);
  return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);
}
// Distance to the nearest Voronoi border and the identity of that border.
vec3 borders(vec2 p,float n){
  vec2 i=floor(p),f=fract(p),mg,mr;
  float md=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(float(x),float(y)),r=g+rnd(i+g,n)*.86+.07-f;
    float d=dot(r,r);
    if(d<md){md=d;mr=r;mg=g;}
  }
  float e=9.,id=0.;
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
    vec2 g=mg+vec2(float(x),float(y)),r=g+rnd(i+g,n)*.86+.07-f;
    if(dot(mr-r,mr-r)>.00001){
      float d=dot(.5*(mr+r),normalize(r-mr));
      if(d<e){e=d;vec2 a=rnd(i+g,n)+rnd(i+mg,n);id=fract(a.x*7.3+a.y*3.1);}
    }
  }
  return vec3(e,id,md);
}
vec4 vol(vec2 p,float z){return texture(noise3,vec3(p,z));}
void main(){
  vec4 w1=vol(st*2.,.21),w2=vol(st*6.,.57),w3=vol(st*17.,.83);
  vec2 warp=(w1.bg-.5)*.95+(w2.bg-.5)*.42+(w3.bg-.5)*.17;
  vec3 a=borders(st*5.+warp,5.);
  vec3 b=borders(st*12.+warp*1.5+.4,12.);
  vec3 c=borders(st*31.+warp*2.6,31.);
  vec3 s=borders(st*96.+warp*.8,96.);
  // Widths swell and pinch along each fracture and some borders never broke.
  float swell=smoothstep(.22,.82,vol(st*4.,.4).b);
  float wide=mix(.012,.115,swell*swell)*smoothstep(.12,.34,a.y);
  float chips=.055*(w3.a-.4)+.03*(w2.g-.4);
  float main1=smoothstep(wide*.25,wide+.012,a.x+chips*step(.13,a.y));
  float wide2=mix(.008,.075,swell)*step(.38,b.y);
  float main2=mix(1.,smoothstep(wide2*.2,wide2+.02,b.x+chips*1.4),.72*step(.38,b.y));
  float craze=mix(1.,smoothstep(.004,.085,c.x+chips*.8),step(.22,c.y));
  float stones=clamp(1.-sqrt(s.z)*1.25,0.,1.)*.62+.38*vol(st*41.,.13).a;
  float plate=.9+.1*a.y;
  gl_FragColor=vec4(min(main1,main2)*plate,craze,stones,w1.b*.5+w2.b*.5);
}`
let crackAtlas,roadBaker,roadGrid
function crackMap(){return crackAtlas.texture}
function preparePaving(renderer){
  const run=passes(renderer)
  crackAtlas=new T.WebGLRenderTarget(1024,1024,{minFilter:T.LinearMipMapLinearFilter,magFilter:T.LinearFilter,stencilBuffer:false,depthBuffer:false})
  crackAtlas.texture.wrapS=crackAtlas.texture.wrapT=T.RepeatWrapping
  crackAtlas.texture.anisotropy=lighting.aniso
  crackAtlas.texture.generateMipmaps=true
  run(screenMaterial({},crackShader),crackAtlas)
  const zeros=()=>Array.from({length:24},()=>new T.Vector4())
  const uniforms={featA:{value:zeros()},featB:{value:zeros()},from:{value:0},sky:{value:0},count:{value:0},deck:{value:0},flood:{value:0}}
  const material=screenMaterial(uniforms,damageShader)
  roadBaker=(from,route)=>{
    const target=new T.WebGLRenderTarget(...ROAD_TEXELS,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,
      generateMipmaps:false,stencilBuffer:false,depthBuffer:false})
    const list=[]
    for(let c=Math.floor(from/Damage.CELL);c*Damage.CELL<from+84;c++)list.push(...Damage.features(c,route))
    list.length=Math.min(list.length,24)
    list.forEach((f,i)=>{
      uniforms.featA.value[i].set(f.d,f.s,f.a,f.b)
      uniforms.featB.value[i].set(f.h,f.kind,f.salt,f.turn)
    })
    uniforms.count.value=list.length;uniforms.from.value=from;uniforms.sky.value=route.sky
    uniforms.deck.value=Terrain.crossing(from+42,route)?1:0
    uniforms.flood.value=[.002,.004,.010][route.sky]
    run(material,target)
    return target
  }
}
function gridFor(step){
  if(roadGrid?.step===step)return roadGrid
  const e=Road.edge,cols=[-e-1.12,-e-.44,-e-.17]
  const n=Math.round(2*e/step)
  for(let i=0;i<=n;i++)cols.push(-e+2*e*i/n)
  cols.push(e+.17,e+.44,e+1.12)
  const rows=Math.round(84/(step*1.15)),stride=cols.length,index=new Uint16Array(rows*(stride-1)*6)
  let k=0
  for(let j=0;j<rows;j++)for(let i=0;i<stride-1;i++){
    const a=j*stride+i
    index.set([a,a+1,a+stride,a+stride,a+1,a+stride+1],k);k+=6
  }
  const drop=d=>{const x=Math.abs(d)-e;return x<=0?-.009:x<.2?-.042:x<.5?-.07:-.101}
  return roadGrid={step,cols,rows,stride,index,levels:cols.map(drop)}
}
function carriageway(parent,from,to,route){
  const {cols,rows,stride,index,levels}=gridFor(presets[settings.quality].roadStep)
  const n=(rows+1)*stride,pos=new Float32Array(n*3),uv=new Float32Array(n*2),tint=new Float32Array(n*3),up=new Float32Array(n*3)
  for(let j=0,k=0;j<=rows;j++){
    const s=from+(to-from)*j/rows,x=bend(s),a=roadHeading(s,variant)
    for(let i=0;i<stride;i++,k++){
      pos[k*3]=x+cols[i];pos[k*3+1]=levels[i];pos[k*3+2]=-s
      uv[k*2]=cols[i];uv[k*2+1]=s
      tint[k*3]=a;tint[k*3+1]=j/rows;up[k*3+1]=1
    }
  }
  const geo=new T.BufferGeometry()
  geo.addAttribute('position',new T.BufferAttribute(pos,3))
  geo.addAttribute('normal',new T.BufferAttribute(up,3))
  geo.addAttribute('uv',new T.BufferAttribute(uv,2))
  geo.addAttribute('color',new T.BufferAttribute(tint,3))
  geo.setIndex(new T.BufferAttribute(index,1))
  const target=roadBaker(from,route),m=finish('asphalt').clone()
  m.userData={shared:false,site:target}
  m.defines={...m.defines,PAVEMENT:1}
  m.name='asphalt'
  m.onBeforeCompile=shader=>{
    shader.uniforms.roadMap={value:target.texture}
    shader.uniforms.crackMap={value:crackAtlas.texture}
    shader.vertexShader='uniform sampler2D roadMap;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec2 roadAt=vec2(uv.x/${ROAD_WIDTH.toFixed(1)}+.5,(color.g*${ROAD_TEXELS[1]-1}.+.5)/${ROAD_TEXELS[1]}.);
      transformed.y+=texture2DLodEXT(roadMap,roadAt,0.).r;`)
    ibl.call(m,shader)
  }
  const mesh=new T.Mesh(geo,m)
  mesh.name='carriageway'
  mesh.receiveShadow=true
  parent.add(mesh)
}

// Water seen from above: gusts, crossing wavelets, rain and expanding rings.
const rippleShader=`
uniform highp sampler3D noise3;
uniform float clockSeconds,rain;
uniform vec4 rings[6];
vec2 ringField(vec2 p){
  vec2 sum=vec2(0.);
  for(int i=0;i<6;i++){
    vec4 r=rings[i];
    if(r.w<=.01)continue;
    vec2 v=p-r.xy;
    float l=length(v),front=r.z*1.55+.35,q=l-front;
    sum+=v/max(l,.05)*cos(q*17.)*exp(-q*q*3.2)*r.w*exp(-r.z*1.15);
  }
  return sum;
}
vec2 rainField(vec2 p){
  vec2 sum=vec2(0.);
  for(int k=0;k<2;k++){
    vec2 q=p*(k==0?2.7:4.1)+float(k)*7.3,i=floor(q),f=fract(q)-.5;
    float h=fract(sin(dot(i,vec2(12.9898,78.233)))*43758.5453);
    float t=fract(clockSeconds*(.9+h*.5)+h*7.);
    vec2 v=f-(vec2(fract(h*17.3),fract(h*31.7))-.5)*.5;
    float l=length(v),e=l-t*.42;
    sum+=v/max(l,.01)*sin(e*62.)*exp(-e*e*420.)*(1.-t)*step(h,.35+rain*.6);
  }
  return sum;
}
vec2 waterSlope(vec2 p,float fetch,float near){
  vec3 a=texture(noise3,vec3(p*.19+clockSeconds*vec2(.031,.012),clockSeconds*.041)).rgb-.5;
  vec3 b=texture(noise3,vec3(p.yx*.47-clockSeconds*vec2(.021,.047),clockSeconds*.063+.4)).rgb-.5;
  vec2 n=(a.rb*.55+b.br*.5)*.085*fetch;
  if(near>.01)n+=near*(ringField(p)*.34+rain*rainField(p)*.42);
  return n;
}
float caustic(vec2 p){
  vec3 q=vec3(p*1.35,clockSeconds*.17);
  float a=texture(noise3,q*.31).b,b=texture(noise3,q.yxz*.43+.37).b;
  return pow(clamp(1.-abs(a-b)*5.5,0.,1.),5.);
}
`
const pavingMaterial=`
  vec2 road=vUv;
  float lateral=abs(road.x),viewDist=length(vViewPosition);
  const float halfWidth=7.86;
  const float lane=3.7;
  vec3 eyeRay=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  vec3 spot=cameraPosition-eyeRay*viewDist;
  vec3 R=vec3(cos(vColor.r),0.,sin(vColor.r)),F=vec3(sin(vColor.r),0.,-cos(vColor.r));
  vec2 mapUV=vec2(road.x/${ROAD_WIDTH.toFixed(1)}+.5,(vColor.g*${ROAD_TEXELS[1]-1}.+.5)/${ROAD_TEXELS[1]}.);
  vec4 site=texture2D(roadMap,mapUV);
  vec2 cellUV=vec2(1./${ROAD_TEXELS[0]}.,1./${ROAD_TEXELS[1]}.);
  float hx=texture2D(roadMap,mapUV+vec2(cellUV.x,0.)).r-texture2D(roadMap,mapUV-vec2(cellUV.x,0.)).r;
  float hy=texture2D(roadMap,mapUV+vec2(0.,cellUV.y)).r-texture2D(roadMap,mapUV-vec2(0.,cellUV.y)).r;
  vec2 slopeMacro=vec2(hx/(2.*${ROAD_WIDTH.toFixed(1)}/${ROAD_TEXELS[0]}.),hy/(2.*84./${ROAD_TEXELS[1]-1}.));
  vec3 broad=texture2D(roughnessMap,road/30.).rgb-.5;
  vec3 repair=texture2D(roughnessMap,road*vec2(.068,.026)+vec2(.32,.1)).rgb-.5;
  float shoulderBand=smoothstep(halfWidth-.02,halfWidth+.2,lateral);
  float pit=max(0.,-site.a),patched=clamp(site.a,0.,1.)*step(site.a,1.01),painted=step(1.01,site.a)*(site.a-1.);
  // Fracture strength is chosen in patches, so the network fades in and out.
  float hurt=site.b+repair.r*.42+broad.g*.35;
  float big=smoothstep(.44,.86,hurt)*(1.-shoulderBand),fine=smoothstep(.36,.80,hurt+.24*broad.r)*(1.-shoulderBand);
  float mid=smoothstep(.62,1.02,hurt-.18*broad.b)*(1.-shoulderBand);
  mat2 turnUV=mat2(.819,.574,-.574,.819);
  vec2 slip=vec2(0.);
  #define CRACKS(p) max(max((1.-texture2D(crackMap,(p)*.183).r)*big,(1.-texture2D(crackMap,turnUV*(p)*.437+.37).r)*mid*.7),(1.-texture2D(crackMap,(p)*.183).g)*fine*.36)
  float nearRelief=1.-smoothstep(11.,27.,viewDist);
  const float RELIEF_DEPTH=.044;
  if(level>.5&&nearRelief>0.&&capture<.5&&big+fine>.02){
    // March the eye ray down through the fractures.
    vec2 run=-vec2(dot(eyeRay,R),dot(eyeRay,F))/max(.13,eyeRay.y)*RELIEF_DEPTH*nearRelief;
    float layers=level>2.5?16.:level>1.5?11.:7.,before=0.,depthAt=0.;
    float jitterStep=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))/layers;
    for(float i=1.;i<17.;i++){
      if(i>layers)break;
      float t=i/layers;
      float here=CRACKS(road+run*t);
      if(here<=t){
        float under=t-here,over=max(0.,before-(t-1./layers));
        t-=under/max(.0001,under+over)/layers;
        depthAt=t;break;
      }
      before=here;depthAt=t;
    }
    slip=run*depthAt;
  }
  float crackDepth=CRACKS(road+slip);
  // Standing water. Depth is measured above the cracked surface itself.
  vec3 stoneTile=texture2D(crackMap,road*.183).rgb;
  float tileB=texture2D(crackMap,turnUV*road*.31).b;
  float depthWater=(site.g+crackDepth*RELIEF_DEPTH*.8-(stoneTile.b+tileB-.9)*.0055-.006*broad.g)*wetness*(1.-smoothstep(halfWidth-.1,halfWidth+.12,lateral));
  float pond=smoothstep(.0004,.0062,depthWater);
  float damp=clamp(smoothstep(-.034,.001,site.g+broad.b*.024+repair.g*.016)*.82+wetness*.26,0.,1.)*wetness;
  float nearWater=1.-smoothstep(14.,44.,viewDist);
  vec2 wave=pond>.001||rain>.01?waterSlope(spot.xz,.55+smoothstep(.0,.05,depthWater),nearWater):vec2(0.);
  // The bed shifts with the ripples: refraction through a few centimetres.
  vec2 bed=road+slip+vec2(dot(wave,R.xz),dot(wave,F.xz))*clamp(depthWater,0.,.08)*11.*pond;
  surfaceUV=bed/4.04;
  vec3 grains=texture2D(map,surfaceUV).rgb-.5;
  float chip=texture2D(map,bed*.631+vec2(.045,.065)).r-.5;
  float fissure=texture2D(map,bed*.121+repair.gb*.039).g-.5;
  float stainMask=smoothstep(-.14,.24,broad.z+.33*repair.x);
  float crack=min(0.,fissure+.096)*stainMask;
  float grit=grains.x+chip*.37;
  float edgeNoise=.37*broad.g+.16*repair.b+.12*grit;
  float shoulder=smoothstep(halfWidth+.07,halfWidth+.33,lateral+edgeNoise);
  float wearLine=abs(abs(mod(lateral,lane)-.5*lane+.095*repair.g+.035*broad.z)-.93);
  float track=exp(-wearLine*wearLine*11.);
  float centre=abs(road.x+.045*repair.b+.015*grit);
  float joint=(1.-smoothstep(.008,.057,centre))*(.7+repair.r);
  float dirt=clamp(.55+1.25*broad.y+.46*repair.y,0.,1.);
  // Bitumen, exposed aggregate, faded repairs, oil and dragged rubber.
  float tar=clamp(1.+grit*.84+crack*1.5+broad.r*.62+broad.g*.3+repair.g*.24,.32,1.75);
  vec3 asphalt=vec3(.083,.081,.079)*tar*(1.-.17*track)*(1.-.36*joint);
  float ravel=smoothstep(.34,.92,hurt+grains.b*.55+.3*stoneTile.b)*(1.-patched);
  vec3 stones=mix(vec3(.115,.105,.092),vec3(.205,.178,.142),stoneTile.b)*(.72+grains.b*1.1+chip*.5);
  asphalt=mix(asphalt,stones,ravel*.62);
  asphalt=mix(asphalt,vec3(.036,.036,.038)*(1.+grit*.9),patched*.86);
  float oil=smoothstep(.17,.34,texture2D(roughnessMap,road*vec2(.21,.058)+.63).b-.5+.12*broad.g)*exp(-pow((mod(lateral,lane)-.5*lane)/.62,2.));
  asphalt*=1.-.52*oil;
  float skid=smoothstep(.18,.3,texture2D(roughnessMap,vec2(road.x*.9,road.y*.013)+.21).g-.5)*track;
  asphalt*=1.-.45*skid;
  // Silt washes in from both verges and settles where the surface is broken.
  vec3 mudColour=vec3(.148,.088,.047)*(.75+grains.b*.8+broad.r*.5+chip*.4);
  float mud=smoothstep(.32,.95,dirt*.55+smoothstep(halfWidth-2.6,halfWidth+.1,lateral+edgeNoise*2.)*.75+pit*.62+.28*repair.b+.2*grit-.1);
  asphalt=mix(asphalt,mudColour,mud*.8);
  asphalt=mix(asphalt,mix(mudColour,stones,.45)*.8,pit*.75);
  vec3 stone=vec3(.185,.137,.088)*(.99+grains.b*1.55+broad.g*.83+chip*.47);
  vec3 aggregate=mix(asphalt,stone,shoulder);
  float lip=smoothstep(halfWidth+.35,halfWidth+.97,lateral+2.65*edgeNoise+.68*grains.b);
  aggregate=mix(aggregate,vec3(.062,.064,.026)*(.98+1.6*grains.g+.69*repair.y),lip);
  // Derivative widths keep the narrow road paint legible at the vanishing point.
  float dx=clamp(fwidth(road.x)*.59,.001,.32),dy=clamp(fwidth(road.y)*.59,.002,1.4);
  float bias=grit*.045+broad.g*.02+crack*.21;
  float dash=1.-smoothstep(1.445-dy,1.445+dy,abs(mod(road.y+1.55,6.)-3.)-bias);
  float dashWidth=.068+bias;
  float stripe=(1.-smoothstep(dashWidth-dx,dashWidth+dx,abs(lateral-lane)))*dash;
  float lineWidth=.062+bias;
  float rim=(1.-smoothstep(lineWidth-dx,lineWidth+dx,abs(lateral-halfWidth+.32)));
  float centrePaint=1.-smoothstep(lineWidth-dx,lineWidth+dx,abs(lateral-.121));
  float bars=painted*smoothstep(-.1,.1,sin(road.x*4.2)+bias*6.)*(1.-smoothstep(6.7,7.1,lateral));
  float paint=clamp(stripe+rim+centrePaint+bars,0.,1.);
  float fade=clamp(.86+.8*grit+.55*repair.b+crack*2.6-.72*smoothstep(.45,.9,hurt)-mud*.75,.05,.96)*(1.-patched*.97)*(1.-pit)*(1.-crackDepth*.9);
  aggregate=mix(aggregate,mix(vec3(.54,.51,.44),vec3(.70,.36,.045),max(centrePaint,bars*.6)),paint*fade);
  // Fractures drop into shadow and hold damp silt at the bottom.
  float gap=smoothstep(.03,.75,crackDepth);
  aggregate=mix(aggregate,mix(vec3(.012,.010,.009),mudColour*.24,.35),gap*.94);
  vec3 bedColour=aggregate*(1.-.56*damp);
  // Silty flood water: absorbs blue first and scatters warm light back.
  float optical=max(0.,depthWater)*(1.+.8/max(.2,eyeRay.y));
  vec3 clear=exp(-optical*vec3(15.,24.,41.));
  vec3 silt=vec3(.118,.070,.034)*(1.+.7*broad.r+.4*repair.b);
  float sparkle=pond>.01&&nearWater>0.?caustic(spot.xz+wave*.8)*smoothstep(.002,.016,depthWater)*exp(-depthWater*22.)*nearWater:0.;
  bedColour*=1.+sparkle*2.4;
  diffuseColor.rgb*=mix(bedColour,bedColour*clear+silt*(1.-clear),pond);
  vec3 slopeTex=texture2D(normalMap,surfaceUV).rgb;
  float stoneRough=slopeTex.b;
  float roughnessFactor=clamp(stoneRough+.2*shoulder-.12*track-.11*paint-.33*damp+.24*mud*(1.-damp*.6)-.16*patched-.14*oil,.24,.97);
  roughnessFactor=mix(roughnessFactor,.055+.05*smoothstep(20.,90.,viewDist),pond);
  float metalnessFactor=0.;
  // Combine settled ground, plates and stones, then flatten under water.
  vec2 grain=(slopeTex.xy-.5)*(1.15+.8*shoulder+.7*ravel)*(1.-.55*damp);
  vec2 cut=vec2(0.);
  if(nearRelief>0.&&big+fine>.02){
    vec2 e=vec2(.011,0.);
    cut=vec2(CRACKS(road+slip+e.xy)-crackDepth,CRACKS(road+slip+e.yx)-crackDepth)*RELIEF_DEPTH/.011*nearRelief;
  }
  vec2 tilt=mix(-slopeMacro+grain*.62+clamp(cut,-1.6,1.6),vec2(dot(wave,R.xz),dot(wave,F.xz)),pond);
  vec3 roadNormal=normalize(R*tilt.x+F*tilt.y+vec3(0.,1.,0.));
  float cavityRoad=(1.-.78*gap)*(1.-.42*pit*(1.-pond));
`
const pavingReflection=`
  if(capture<.5&&level>.5&&dist<170.){
    vec3 point=cameraPosition+rayDir*dist;
    vec4 projected=poolMatrix*vec4(point,1.);
    vec2 coord=projected.xy/max(.0001,projected.w)*.5+.5;
    float film=max(pond,damp*.34*(1.-gap));
    vec2 push=wave*pond*vec2(.42,.62)+(slopeTex.xy-.5)*(1.-pond)*.085;
    coord+=push/(1.+dist*.035);
    float visible=(1.-smoothstep(120.,170.,dist))*(1.-smoothstep(.46,.5,max(abs(coord.x-.5),abs(coord.y-.5))));
    vec3 reflected=min(texture2D(poolMap,coord).rgb,vec3(34.));
    float facing=clamp(dot(roadNormal,-rayDir),0.,1.);
    float mirror=.022+.978*pow(1.-facing,5.);
    float amount=visible*film;
    outgoingLight+=(reflected*mix(mirror*.62,mirror,pond)-reflectedLight.indirectSpecular)*amount;
  }
`
function pavingShader(src){
  return 'uniform sampler2D roadMap,crackMap;\n'+rippleShader+src.replace('#include <map_fragment>',pavingMaterial)
    .replace('#include <color_fragment>','')
    .replace('#include <roughnessmap_fragment>','')
    .replace('#include <metalnessmap_fragment>','')
    .replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(roadNormal,0.)).xyz);')
    .replace('#include <aomap_fragment>',`
      reflectedLight.indirectDiffuse*=cavityRoad;
      reflectedLight.indirectSpecular*=cavityRoad;`)
}
