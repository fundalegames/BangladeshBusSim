'use strict'
// Normal and roughness share a travelling swell. Both riverbanks and boats
// reflect into the same plane. The water itself stays out of that pass.
let riverSurface
function riverMaterial(){
  if(riverSurface)return riverSurface
  const water=maps('water')
  const m=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{...atmosphere,valleyProbe:lighting.probe,silt:{value:water.map},
      ripples:{value:water.normalMap||water.map},film:{value:water.roughnessMap}},
    vertexShader:`
      uniform mat4 poolMatrix;
      varying vec4 mirrorPoint;
      varying vec3 pos;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        mirrorPoint=poolMatrix*w;pos=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:probeShader+'\n#include <packing>\n'+airShader+`
      uniform sampler2D poolMap,silt,ripples,film;
      uniform float clockSeconds,cutoff;
      varying vec4 mirrorPoint;
      varying vec3 pos;
      void main(){
        vec3 ray=normalize(pos-cameraPosition);
        float dist=length(pos-cameraPosition);
        vec2 uv=pos.xz/vec2(11.,4.);
        vec2 wave1=uv+vec2(.018,-.038)*clockSeconds;
        vec2 wave2=mat2(.69,.24,-.31,.51)*uv+vec2(-.011,.019)*clockSeconds;
        vec2 bump=texture2D(ripples,wave1).rg+texture2D(ripples,wave2).gr-1.;
        vec2 ripple=texture2D(ripples,uv*vec2(2.78,3.77)-vec2(.018,.19)*clockSeconds).rg-.5;
        float wave=pos.z*3.6+pos.x*1.73+clockSeconds*1.71+1.79*bump.x+
          2.71*sin(pos.x*.53+pos.z*.11)+2.34*cos(pos.z*.43);
        float waveWeight=1.-smoothstep(19.,69.,dist);
        bump+=.76*ripple+waveWeight*vec2(.086*cos(wave),.14*sin(wave));
        vec3 n=normalize(vec3(bump.x*.19,1.,bump.y*.331));
        vec3 reflected=reflect(ray,n);
        vec3 water=vec3(.119,.136,.092)*texture2D(silt,uv*.084+wave2*.107).rgb;
        float rough=texture2D(film,wave2).g;
        vec3 sky=filteredSky(reflected,.121+rough*.43);
        if(level>.5&&capture<.5){
          vec2 q=mirrorPoint.xy/max(.0001,mirrorPoint.w)*.5+.5;
          vec2 a=abs(q-.5);
          float weight=1.-smoothstep(.404,.483,max(a.x,a.y));
          vec3 scene=unpackRadiance(texture2D(poolMap,q+bump*.027).rgb);
          sky=mix(sky,scene,weight);
        }
        float glitter=pow(max(0.,dot(reflected,sunlight)),mix(706.,383.,rough));
        float f=pow(1.-abs(dot(ray,n)),4.);
        vec3 result=mix(water,sky,.106+.57*f)+sunTint*glitter*.64;
        float mist=1.-exp(-opticalDepth(ray,dist));
        float fade=mix(mist,1.,smoothstep(.73*cutoff,cutoff,dist));
        gl_FragColor=vec4(mix(result,airColour(ray),fade),1.);
        ${displayLight}
      }`
  })
  m.userData.shared=true
  riverSurface=m
  return m
}
function countryBoat(model){
  const b=new Batch('timber'),oak=0x9b6743,ink=0x372d25
  const hue=[0x15737c,0x8b3126,0x237342][model]
  const hull=(u,k,v)=>{
    const width=(1-Math.pow(Math.abs(u),2.47))*(.69+.527*v)
    return [u*5.917,-.268+v*.903+u*u*.51+(u**8)*.48,k*width]
  }
  for(let j=0;j<32;j++){
    const a=j/16-1,d=(j+1)/16-1
    for(const k of [-1,1]){
      for(let h=0;h<5;h++){
        const v=h*.2
        b.use('timber').quad(hull(a,k,v),hull(a,k,v+.2),hull(d,k,v+.2),hull(d,k,v),h===4?hue:ink)
      }
      b.bar(hull(a,k,1),hull(d,k,1),.046,oak,6)
    }
    b.quad(hull(a,-1,.66),hull(a,1,.66),hull(d,1,.66),hull(d,-1,.66),oak)
    if(j%3===0)b.bar(hull(a,-1,.87),hull(a,1,.87),.067,oak,6)
  }
  b.use('fabric')
  for(let j=0;j<12;j++){
    const p=(x,i)=>[x,.619+1.158*Math.sin(i*Math.PI/12),.993*Math.cos(i*Math.PI/12)]
    b.quad(p(-1.968,j),p(1.532,j),p(1.532,j+1),p(-1.968,j+1),model===1?0xc59e5f:0xae9157)
    for(let x=-1.968;x<1.6;x+=.875)b.bar(p(x,j),p(x,j+1),.031,ink,5)
  }
  b.use('timber').bar([2.97,.394,.51],[3.722,3.765,.678],.051,oak,8)
  b.bar([2.57,.579,-1.012],[-1.513,.041,-1.799],.038,oak,9)
  return b
}
// Paired stay fans on the straight, navigable section of the Payra.
// The legs lean inward above the deck, leaving the lamp arms clear.
function pylon(){
  const b=new Batch('concrete'),shell=0xe3d9be,accent=0x2e807e
  b.bevel(0,-1.76,0,23.287,1.53,4.16,.24,0xaaa394)
  for(const [y,w,h] of [[11.45,17,1.14],[27.61,12.1,1.06]]){
    b.bevel(0,y,0,w,h,1.89,.168,shell)
    for(const face of [-1,1])b.bevel(0,y,face*.961,w-.43,h*.38,.087,.039,accent)
  }
  for(const k of [-1,1]){
    const axis=h=>[k*(10.052-Math.max(h,0)*.163),h,0]
    b.use('concrete').disc(k*9.672,-4.21,0,1.771,6.32,0x918577,1,32)
    b.bevel(k*10.048,-.42,0,2.61,2.61,3.41,.29,0xbeb4a3)
    // Chamfered, tapered concrete with formwork joints.
    const section=h=>{
      const [x]=axis(h),w=1.028-h*.013,d=1.253-h*.012,e=.166
      return [[w,d-e],[w-e,d],[-w+e,d],[-w,d-e],[-w,-d+e],[-w+e,-d],[w-e,-d],[w,-d+e]]
        .map(([u,v])=>[x+u,h,v])
    }
    let prior=section(.61)
    for(let i=1;i<=22;i++){
      const y=.61+i*1.402,next=section(y)
      for(let j=0;j<8;j++){
        const n=(j+1)%8
        b.quad(prior[j],prior[n],next[n],next[j],i>20?accent:shell,i%3===0?.938:1)
      }
      for(const face of [-1,1]){
        const d=face*(1.253-y*.012)
        b.bar([axis(y)[0]-.85+y*.013,y,d],[axis(y)[0]+.85-y*.013,y,d],.017,0x82786b,6)
      }
      prior=next
    }
    b.bevel(...axis(31.48),1.49,.34,1.98,.133,shell)
    b.use('metal').disc(...axis(31.55),.113,1.618,0x888782,1,16)
    b.use('red').disc(...axis(32.554),.169,.364,0xf1491e,1,16)
    for(const face of [-1,1])for(let j=0;j<10;j++){
      const y=15.48+1.292*j
      const top=[axis(y)[0],y,face*.873],foot=[k*8.828,.262,face*(14.5+j*7.318)]
      const near=(a,c,d)=>a.map((v,i)=>v+(c[i]-v)*d)
      b.use('plastic').bar(top,foot,.076,0xf6dfaf,10)
      b.use('metal').bar(foot,near(foot,top,.044),.18,0x25858a,12,.11)
      b.bar(top,near(top,foot,.042),.15,0x2a5859,12,.108)
      b.use('concrete').bevel(k*8.791,.083,foot[2],.51,.596,1.157,.088,0xc4b99f)
    }
  }
  return b
}
function bridge(root,index,r){
  const from=index*84,to=from+84
  if(Terrain.spans(from+42,r.bridges)>42)return
  const river=new T.Mesh(new T.PlaneBufferGeometry(680,84),riverMaterial())
  river.rotation.x=-Math.PI/2
  river.position.set(bend(from+42),-4.6,-from-42);river.name='pool'
  root.add(river)
  if(!Terrain.crossing(from+42,r))return
  for(const s of r.towers||[])if(s>=from&&s<to)
    copies(root,template('pylon',pylon),[[...point(s,0,0)]])
  const b=new Batch('concrete')
  for(let s=from;s<to;s+=3){
    for(const k of [-1,1]){
      const p=(q,d,h)=>point(q,k*d,h)
      b.quad(p(s,8.93,-.083),p(s,8.93,-.679),p(s+3,8.93,-.679),p(s+3,8.93,-.083),0xadab9d)
      b.quad(p(s,8.117,-.027),p(s,8.936,-.027),p(s+3,8.936,-.027),p(s+3,8.117,-.027),0xcabfa9)
      b.quad(p(s,7.8,-.681),p(s,7.8,-1.239),p(s+3,7.8,-1.239),p(s+3,7.8,-.681),0x979683)
    }
    if(s%28===0||s%42===0){
      b.use('metal').box(...point(s,0,-.012),16.4,.024,.071,0x4b4744,0,0,yaw(s))
      b.use('concrete')
    }
  }
  for(let s=from+14;s<to;s+=28){
    if(r.towers?.some(t=>Math.abs(s-t)<84))continue
    b.box(...point(s,0,-1.216),17.373,.966,2.052,0xb4ae9f,0,0,yaw(s))
    for(let k=-1;k<=1;k++)b.disc(...point(s,6.373*k,-4.941),.881,7.813,0x9f9b8a,1,20)
  }
  root.add(b.build())
  for(const side of [-1,1]){
    const rng=seed(80573+index*2338+657*side)
    if(rng()<.283)continue
    const i=Math.floor(rng()*3)
    const boat=template('boat'+i,()=>countryBoat(i))
    copies(root,boat,[[...point(from+14+rng()*57,side*(21+rng()*47),-4.6),side*.87-rng()*1.93,.81+rng()*.32]])
  }
}
