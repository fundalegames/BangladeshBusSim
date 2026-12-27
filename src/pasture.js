'use strict'
// A single land surface. The plot grid is anchored to the delta, independent
// of the highway's bends. Local shadows and trampled soil follow the site plan.
function fieldMask(objects,index){
  const size=128,data=new Uint8Array(size*size*4),from=index*84
  for(let i=0;i<data.length;i+=4){data[i]=255;data[i+3]=255}
  function stamp(x,s,w,l,shade,soil){
    const cx=(x/84+.5)*size,cy=(s-from)/84*size,rx=w*size/84,ry=l*size/84
    for(let j=Math.max(0,Math.floor(cy-ry));j<=Math.min(size-1,cy+ry);j++){
      const f=(j+.5-cy)/ry
      for(let i=Math.max(0,Math.floor(cx-rx));i<=Math.min(size-1,cx+rx);i++){
        const u=(i+.5-cx)/rx
        const a=clamp(1-u*u-f*f,0,1),k=(i+j*size)*4
        data[k]=Math.min(data[k],255-244*shade*a*a)
        data[k+1]=Math.max(data[k+1],252*soil*a)
      }
    }
  }
  for(const o of objects){
    const d=o.cx-bend(o.cs)
    if(o.type==='block'||o.type==='stall'){
      stamp(d,o.cs,o.l*1.83,o.w*1.71,1,.99)
      stamp((d+o.side*8)*.5,o.cs,(Math.abs(d)-8)*.81,o.w*1.16,.21,1)
      stamp(d-o.side*o.l,o.cs,o.l*1.26,o.w*1.47,.64,1)
    }else if(['palm','banana','tree'].includes(o.type)){
      stamp(d,o.cs,2.93*o.scale,2.8*o.scale,.77,.66)
    }
  }
  return texData(data,size,size,false)
}
const pastureGL=`
  vec2 ground=vUv;
  float across=vColor.r, distAcross=abs(across);
  vec2 uvSite=vec2(.5+across/84.,vColor.b);
  vec4 site=mix(texture2D(siteMap,uvSite),vec4(1.,0.,0.,1.),smoothstep(37.,42.,distAcross));
  vec3 zone=texture2D(roughnessMap,ground*.0128).rgb-.5;
  vec3 hay=texture2D(roughnessMap,ground/17.).rgb-.5;
  surfaceUV=ground/1.87;
  vec3 blade=texture2D(map,surfaceUV).rgb;
  vec3 turf=texture2D(map,mat2(.83,.56,-.56,.83)*ground*.174).rgb;
  vec3 field=mix(blade,turf,.46);
  vec2 tilled=mat2(.986,-.166,.166,.986)*ground+vec2(.25*zone.y,.36*zone.x);
  vec2 parcel=tilled/vec2(27.,34.);
  vec2 lot=floor(parcel);
  vec2 bund=(.5-abs(fract(parcel)-.5))*vec2(27.,34.);
  float ridge=1.-smoothstep(.12,.63,min(bund.x,bund.y)+hay.g*.41);
  float ditch=(1.-smoothstep(.1,.57,abs(bund.x-1.18)+hay.r*.41))*smoothstep(-.2,.17,zone.b+.31*hay.g);
  float crop=texture2D(roughnessMap,lot*.033+.46).r;
  float harvest=smoothstep(.42,.73,crop+zone.z*.24);
  float irrigation=1.-smoothstep(.33,.48,crop);
  float rows=.5+.5*sin(tilled.x*12.+3.*hay.y);
  float lineFade=1.-smoothstep(22.,69.,length(vViewPosition));
  float farm=smoothstep(11.2,14.,distAcross+.65*hay.r)*(1.-vColor.g)*(1.-smoothstep(81.,132.,distAcross));
  float verge=1.-smoothstep(9.02,9.63,distAcross+hay.r*.46+blade.x*.16);
  float path=clamp(max(verge,site.g+.41*hay.y)+vColor.g*.77,0.,1.);
  float leafShade=1.+.36*hay.x+.31*hay.y+.26*zone.x;
  vec3 bare=vec3(.177,.119,.068)*(.36+field.r+.72*blade.r+hay.x*.36);
  vec3 green=field*field*grassTone*vec3(.94,1.21,.94)*leafShade;
  vec3 paddies=mix(vec3(.089,.167,.018),vec3(.307,.251,.04),harvest);
  paddies*=clamp(.99+zone.g*.51+hay.r*.71+hay.b*.41,.56,1.68);
  vec3 micro=texture2D(map,tilled*vec2(.517,.216)).rgb;
  float stalks=dot(micro-.41,vec3(.38,.9,.05));
  paddies*=mix(.88,1.12,rows*lineFade)+.45*(turf.r-.37)+stalks;
  paddies*=.91+.16*sin(tilled.x*2.9+hay.r*.46)*lineFade;
  float water=max(irrigation*(.88-.38*rows*lineFade),ditch)*farm;
  paddies=mix(paddies,vec3(.062,.099,.078),water);
  paddies=mix(paddies,green*.56+.29*bare,ridge);
  green=mix(green,paddies,farm);
  #ifdef HILL
    // Bare, rain-washed laterite shows through the grass on steep slopes.
    float slope=1.-smoothstep(.44,.932,abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y)+hay.r*.26);
    green=mix(green,green*vec3(.8,.86,.78),smoothstep(15.,19.,distAcross));
    green=mix(green,bare*vec3(1.36,.829,.622),slope*smoothstep(14.1,15.24,distAcross));
  #endif
  vec2 pathUV=ground*.236;
  vec3 grit=texture2D(roadside,pathUV).rgb;
  float sand=.26*path+.39*hay.g+.29*blade.g+.21*zone.z;
  vec3 soil=mix(bare*(.71+hay.g*.39),grit*grit,clamp(sand,.07,.74));
  green=mix(green,soil,path);
  green*=1.-.26*(1.-smoothstep(8.6,10.03,distAcross))*vColor.g;
  float cavity=site.r*(1.-.28*ridge*farm);
  // Mud darkens and turns glossy towards the water line of the ponds.
  float groundY=cameraPosition.y-inverseTransformDirection(normalize(vViewPosition),viewMatrix).y*length(vViewPosition);
  float bank=(1.-smoothstep(-1.04,-.62,groundY+.22*hay.r+.12*blade.g))*smoothstep(12.2,13.2,distAcross);
  green=mix(green,vec3(.075,.05,.03)*(.55+blade.r+.8*hay.g),bank*.9);
  // Rainwater stands in stretches of the drain at the foot of the verge.
  float drain=(1.-smoothstep(.2,.52,abs(distAcross-10.32)+.5*hay.r))*smoothstep(-.06,.05,zone.x+.4*zone.b)*(1.-smoothstep(.2,.5,vColor.g));
  green=mix(green,vec3(.034,.03,.022),drain*.9);
  diffuseColor.rgb*=green*(.55+.45*cavity);
  float roughnessFactor=clamp(.947-.13*path-.52*water+.19*hay.r,.316,1.);
  float metalnessFactor=0.;
  // Break up the specular return from a flooded plot at grazing incidence.
  roughnessFactor=mix(roughnessFactor,max(.42,roughnessFactor),.7*(1.-lineFade));
  // Paddies flooded for planting are flat enough to hold the sky.
  roughnessFactor=mix(roughnessFactor,.13,irrigation*farm*(1.-ridge)*(.55+.45*smoothstep(.2,.7,1.-rows*lineFade)));
  roughnessFactor=mix(roughnessFactor,.34,bank*.85);
  roughnessFactor=mix(roughnessFactor,.07,drain);
`
function pastureShader(src){
  return 'uniform sampler2D siteMap,roadside;uniform vec3 grassTone;\n'+src
    .replace('#include <map_fragment>',pastureGL)
    .replace('#include <color_fragment>','')
    .replace('#include <roughnessmap_fragment>','')
    .replace('#include <metalnessmap_fragment>','')
    .replace('#include <aomap_fragment>',`
      reflectedLight.indirectDiffuse*=cavity;
      reflectedLight.indirectSpecular*=mix(.41,1.,water)*cavity;`)
}
function fieldMaterial(index,objects){
  const m=finish('grass').clone()
  m.userData.shared=false
  m.defines={...m.defines,PASTURE:1}
  if(variant===2)m.defines.HILL=1
  m.name='grass'
  const tile=fieldMask(objects,index)
  m.userData.site=tile
  m.onBeforeCompile=shader=>{
    shader.uniforms.siteMap={value:tile}
    shader.uniforms.roadside={value:bakedMap('ballast',true)}
    ibl.call(m,shader)
  }
  return m
}
function delta(parent,index,route,objects){
  const p=[],uv=[],shade=[],norm=[],indices=[]
  const cols=Terrain.columns,stride=cols.length
  for(let j=0;j<=28;j++){
    const s=index*84+j*3,town=Terrain.town(s,route)
    for(let i=0;i<stride;i++){
      const d=cols[i],x=bend(s)+d,at=j*stride+i
      const y=Terrain.elevation(x,s,route)
      const h=(dx,ds)=>Terrain.elevation(x+dx,s+ds,route)
      const nx=h(-.45,0)-h(.45,0),nz=h(0,.45)-h(0,-.45),f=1/Math.hypot(nx,.9,nz)
      p.push(x,y,-s)
      norm.push(f*nx,f*.9,f*nz)
      uv.push(x,s)
      shade.push(d,town,j/28)
      if(i<stride-1&&j<28)indices.push(at,at+1,at+stride,at+stride,at+1,at+stride+1)
    }
  }
  const geo=new T.BufferGeometry()
  for(const [name,array,n] of [['position',p,3],['normal',norm,3],['uv',uv,2],['color',shade,3]]){
    geo.addAttribute(name,new T.Float32BufferAttribute(array,n))
  }
  geo.setIndex(indices)
  const m=new T.Mesh(geo,fieldMaterial(index,objects))
  m.receiveShadow=true
  parent.add(m)
}
