'use strict'
// Ponds, canals, flooded fields and the rivers under the bridges share one
// surface. Each vertex carries the true depth to the ground below it, so the
// shoreline, colour, foam and caustics all follow the terrain.
let waterSurface
function waterMaterial(){
  if(waterSurface)return waterSurface
  const m=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,
    uniforms:{...atmosphere,valleyProbe:lighting.probe,silt:{value:bakedMap('patches')}},
    vertexShader:`attribute float depth;
      varying vec3 pos;varying float deep;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        pos=w.xyz;deep=depth;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:probeShader+'\n#include <packing>\n'+airShader+rippleShader+`
      uniform sampler2D poolMap,silt;
      uniform mat4 poolMatrix;
      uniform float mirrorY,cutoff;
      uniform vec4 flareA,flareB;
      uniform vec3 flareColourA,flareColourB;
      varying vec3 pos;varying float deep;
      vec3 lampOn(vec4 lamp,vec3 tint,vec3 r){
        vec3 to=lamp.xyz-pos;float q=dot(to,to);
        return tint*lamp.w*pow(max(0.,dot(r,to/sqrt(q))),70.)*3./(1.+q*.05);
      }
      void main(){
        if(deep<=0.)discard;
        vec3 toward=pos-cameraPosition;
        float dist=length(toward);
        vec3 ray=toward/dist;
        float river=step(pos.y,-3.),near=1.-smoothstep(16.,52.,dist);
        float fetch=mix(.62,1.75,river)*smoothstep(.0,.35,deep);
        vec2 slope=waterSlope(pos.xz,fetch,near);
        // A long swell on open water, turned a little by the wind.
        vec3 broad=texture(noise3,vec3(pos.xz*vec2(.021,.034)+clockSeconds*vec2(.009,.004),clockSeconds*.013)).rgb-.5;
        slope+=broad.rb*.05*fetch;
        slope*=1./(1.+dist*.011);
        vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
        vec3 r=reflect(ray,n);r.y=abs(r.y);
        float cosine=max(.02,-dot(ray,n)),fresnel=.075+.925*pow(1.-cosine,4.6);
        float rough=.05+.1*smoothstep(20.,140.,dist);
        vec3 sky=filteredSky(r,rough);
        if(level>.5&&capture<.5){
          // The mirror was rendered at another height. Follow the reflected
          // ray to a typical distance and look that point up instead.
          vec3 hit=pos+vec3(ray.x,-ray.y,ray.z)*mix(26.,5.,river*step(abs(pos.y-mirrorY),.2));
          vec4 q=poolMatrix*vec4(hit,1.);
          vec2 uv=q.xy/max(.0001,q.w)*.5+.5+slope*vec2(.62,.95)/(1.+dist*.02);
          vec2 a=abs(uv-.5);
          float ok=(1.-smoothstep(.42,.49,max(a.x,a.y)))*step(0.,q.w);
          sky=mix(sky,min(texture2D(poolMap,uv).rgb,vec3(30.)),ok);
        }
        // Refracted bed, then absorption and suspended silt along the path.
        float path=deep/max(.34,sqrt(1.-(1.-cosine*cosine)*.565));
        vec2 bedAt=pos.xz-ray.xz/max(.3,-ray.y)*deep*.55-slope*deep*1.4;
        vec3 mud=texture2D(silt,bedAt*.13).rgb,weed=texture2D(silt,bedAt*.031+.4).rgb;
        vec3 bed=mix(vec3(.13,.088,.05),vec3(.05,.066,.022),smoothstep(.46,.62,weed.g))*(.45+1.1*mud.r);
        vec3 ambient=radianceAt(vec2(.5,.98),5.)*skyPower,sunlit=sunTint*4.6*max(.06,sunlight.y);
        float net=near>0.?caustic(pos.xz*.62+slope*2.)*near*exp(-deep*2.4)*smoothstep(.02,.16,deep):0.;
        bed*=(ambient*.32+sunlit*(.8+5.*net));
        vec3 clear=exp(-path*mix(vec3(1.35,1.6,3.1),vec3(1.05,.92,1.5),river));
        vec3 haze=mix(vec3(.105,.088,.042),vec3(.17,.155,.105),river)*(ambient*.3+sunlit*.75);
        vec3 body=bed*clear+haze*(1.-clear);
        vec3 light=mix(body,sky,fresnel);
        // Sun glitter widens with distance as small waves fall below a pixel.
        float glint=max(0.,dot(r,sunlight)),wide=smoothstep(10.,120.,dist);
        light+=sunTint*(pow(glint,mix(1500.,240.,wide))*mix(46.,9.,wide)+pow(glint,42.)*.32)*(.25+.75*fresnel);
        light+=lampOn(flareA,flareColourA,r)+lampOn(flareB,flareColourB,r);
        // Lapping foam at the bank and torn lines of scum on the river.
        vec3 f1=texture(noise3,vec3(pos.xz*.41,clockSeconds*.05)).rgb,f2=texture(noise3,vec3(pos.xz*1.37+.3,clockSeconds*.09)).rgb;
        float lap=deep*7.5+.55*sin(clockSeconds*.8+f1.b*7.)-.2;
        float foam=(1.-smoothstep(.0,1.,abs(lap-.35)))*smoothstep(.42,.72,f1.r*.55+f2.g*.6);
        foam=max(foam,river*smoothstep(.6,.72,texture(noise3,vec3(pos.xz*vec2(.013,.05)+broad.rg*.2,clockSeconds*.006)).b)*smoothstep(.5,.75,f2.r)*.55);
        light=mix(light,vec3(.62,.56,.48)*(ambient*.34+sunlit*.8),clamp(foam,0.,1.)*.62*(1.-smoothstep(60.,130.,dist)));
        // Water hyacinth and duckweed close over still, shallow corners.
        float mat=(1.-river)*smoothstep(.575,.625,texture(noise3,vec3(pos.xz*.037+3.1,.37)).b+.14*(f1.r-.5)+.05*(f2.g-.5))*smoothstep(.05,.3,deep);
        vec3 leaves=mix(vec3(.036,.062,.012),vec3(.10,.135,.03),f2.r*f2.r*1.4);
        light=mix(light,leaves*(ambient*.36+sunlit*(.6+1.3*f2.g)),mat*.94);
        if(capture>.5)light=mix(light,airColour(ray),mix(1.-exp(-opticalDepth(ray,dist)),1.,smoothstep(cutoff*.64,cutoff,dist)));
        gl_FragColor=vec4(light,smoothstep(.0,.055,deep));
        ${displayLight}
      }`
  })
  m.name='water'
  m.userData.shared=true
  waterSurface=m
  return m
}
function waterSheet(parent,index,route,height,reach){
  const cols=Terrain.columns.filter(d=>Math.abs(d)>=reach),stride=cols.length
  const p=[],deep=[],idx=[]
  for(let j=0;j<=28;j++)for(let i=0;i<stride;i++){
    const s=index*84+j*3,x=bend(s)+cols[i]
    // The river bed is also below the pond table, so ponds end with their basin.
    const inside=reach===0||Terrain.basin(x,s,route)>0
    p.push(x,height,-s);deep.push(inside?height-Terrain.elevation(x,s,route):-.3)
  }
  for(let j=0;j<28;j++)for(let i=0;i<stride-1;i++){
    if(cols[i]<0&&cols[i+1]>0&&reach>0)continue
    const a=j*stride+i,quad=[a,a+1,a+stride,a+stride+1]
    if(quad.every(k=>deep[k]<=0))continue
    idx.push(a,a+1,a+stride,a+stride,a+1,a+stride+1)
  }
  if(!idx.length)return
  const geo=new T.BufferGeometry()
  geo.addAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.addAttribute('depth',new T.Float32BufferAttribute(deep,1))
  geo.setIndex(idx)
  const mesh=new T.Mesh(geo,waterMaterial())
  mesh.name='pool';mesh.renderOrder=1
  parent.add(mesh)
}
// Reeds crowd the shallows, floating leaves gather in the still water and
// flooded rice stands in the margins (see rice() in woodland.js).
function marsh(parent,index,route){
  const rand=seed(index*4127+route.sky*389+11),reeds=new Sprigs(),pads=new Sprigs()
  const density=presets[settings.quality].foliage,level=Terrain.table
  let wet=false
  for(const side of [-1,1])for(let i=0;i<1150*density;i++){
    const s=(index+rand())*84,d=12.2+Math.pow(rand(),1.7)*62,x=bend(s)+side*d
    if(Terrain.basin(x,s,route)<.04)continue
    wet=true
    const y=Terrain.sample(x,s,route),depth=level-y,clump=Terrain.noise(x*.19+7,s*.16)
    const a=rand()*Math.PI,c=Math.cos(a),n=Math.sin(a)
    if(depth>-.24&&depth<.62&&clump>.43){
      const h=(.95+1.5*rand())*(.62+clump*.7),dry=rand()
      for(let k=0;k<2;k++){
        const w=.72+rand()*.5,u=k?n:c,v=k?-c:n
        reeds.grow([0,1,4,5,15][Math.floor(rand()*5)],x+rand()*.3,y-.07,-s+rand()*.3,w*u,0,w*v,.12*h*(rand()-.3),h,.1*h*(rand()-.5),
          v*.3,1,-u*.3,.75+.55*dry,.82+.2*dry,.5+.2*rand(),.36,.35)
      }
    }else if(depth>.3&&clump>.5&&d<48){
      const w=.45+rand()*.75,lit=.75+.5*rand()
      pads.grow(8+i%4,x,level+.012+rand()*.03,-s,w*c,.02,w*n,-w*n,.05+.1*rand(),w*c,0,1,0,lit*.75,lit*1.02,lit*.6,.8,.12)
    }
  }
  if(wet){
    reeds.build(parent,'herb','detail',false)
    pads.build(parent,'herb','detail',false)
  }
}
// Brick kilns and mill stacks stand behind the fields. Only their outlines,
// lamps and smoke usually survive the smog.
function millStack(model){
  const b=new Batch('brick'),h=[34,42,29][model],tone=[0xb07860,0xa5806b,0x9d6a55][model]
  const rings=[[-3,2.1],[0,2.05],[1.2,1.82]]
  for(let i=1;i<=14;i++)rings.push([1.2+(h-1.2)*i/14,1.75-.85*i/14])
  rings.push([h+.02,1.12],[h+.7,1.14],[h+.72,.7],[h+.3,0])
  b.rings(0,0,0,rings,tone,18)
  b.use('iron')
  for(const y of [h*.42,h*.7,h*.93]){
    const r=1.86-.85*y/h
    b.disc(0,y,0,r+.07,.22,0x4a4541,1,18)
  }
  for(let y=1;y<h-1;y+=.62)b.box(1.95-.86*y/h,y,0,.05,.045,.5,0x423c37)
  b.use('red')
  for(const k of [0,1,2])b.oval(Math.cos(k*2.09)*1.16,h+.25,Math.sin(k*2.09)*1.16,.17,.2,.17,0xff2a10,7)
  // Kiln bank, drying sheds and stacked green bricks around the foot.
  b.use('brick').bevel(0,.5,0,17,3.6,9,.5,tone)
  b.use('sheet')
  for(const k of [-1,1])b.box(k*9.5,3.2,7.4,11.5,.12,5.2,0x7b6455,0,k*.13)
  b.use('concrete')
  for(const k of [-1,1])for(let j=0;j<4;j++)b.box(k*9.5+(j%2?5:-5),1.2,j<2?5.2:9.6,.22,4.2,.22,0x8c8375)
  b.use('sodium')
  for(let j=0;j<3;j++)b.bevel(-6+j*6,3.1,4.62,.62,.42,.12,.03,0xffc36a)
  return b
}
function industry(parent,index,route){
  const rand=seed(index*6151+route.sky*2003+5)
  if(index<2||rand()>.42)return
  const side=rand()<.5?-1:1,s=(index+.3+rand()*.4)*84,d=78+rand()*46,x=bend(s)+side*d
  if(Terrain.spans(s,route.bridges)<90||Terrain.basin(x,s,route)>.02)return
  const count=rand()<.45?2:1
  for(let i=0;i<count;i++){
    const model=Math.floor(rand()*3),at=s+i*(17+rand()*6),px=x+side*i*9,y=Terrain.sample(px,at,route),k=.85+rand()*.3
    copies(parent,template('stack'+model,()=>millStack(model)),[[px,y,-at,rand()*6.28,k]],false,'stack')
    addSmoke(parent,px+7.4,y+([34,42,29][model]+.4)*k+20.5,-at,7.2)
  }
}
