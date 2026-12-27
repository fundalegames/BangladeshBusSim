'use strict'
// Positions stay on the collision ribbons. UVs here are (crossfall, chainage)
// in metres. The paint and wheel paths follow a bend without shearing sideways.
function carriageway(parent,from,to){
  const pos=[],uv=[],tint=[],indices=[]
  const e=Road.edge
  const samples=[-e-1.12,-e-.44,-e-.17,-e,e,e+.17,e+.44,e+1.12]
  const levels=[-.101,-.07,-.042,-.009,-.009,-.042,-.07,-.101]
  const count=Math.ceil((to-from)/1.5),stride=samples.length
  for(let j=0;j<=count;j++){
    const s=from+(to-from)*j/count
    for(let i=0;i<stride;i++){
      const d=samples[i],k=j*stride+i
      pos.push(...point(s,d,levels[i]))
      uv.push(d,s)
      tint.push(1,1,1)
      if(j<count&&i<stride-1)indices.push(k,k+1,k+stride,k+stride,k+1,k+1+stride)
    }
  }
  const geo=new T.BufferGeometry()
  geo.addAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.addAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.addAttribute('color',new T.Float32BufferAttribute(tint,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,finish('asphalt'))
  mesh.name='carriageway'
  mesh.receiveShadow=true
  parent.add(mesh)
}

const pavingMaterial=`
  vec2 road=vUv;
  float s=road.y;
  float lateral=abs(road.x);
  const float halfWidth=7.86;
  const float lane=3.7;
  vec3 broad=texture2D(roughnessMap,road/30.).rgb-.5;
  vec3 repair=texture2D(roughnessMap,road*vec2(.068,.026)+vec2(.32,.1)).rgb-.5;
  // Fractures and wear are selected in patches, independent of the fine stone repeat.
  surfaceUV=road/4.04;
  #ifdef USE_NORMALMAP
    float fadeRelief=1.-smoothstep(2.,19.,length(vViewPosition));
    if(level>.5&&fadeRelief>0.&&capture<.5){
      vec3 worldRay=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      vec2 slide=vec2(worldRay.x,-worldRay.z)*.00061*fadeRelief/max(.21,abs(worldRay.y));
      for(int k=0;k<5;k++){
        if(texture2D(map,surfaceUV).g>1.-.2*float(k))break;
        surfaceUV-=slide;
      }
    }
  #endif
  vec3 grains=texture2D(map,surfaceUV).rgb-.5;
  float chip=texture2D(map,road*.631+vec2(.045,.065)).r-.5;
  float fissure=texture2D(map,road*.121+repair.gb*.039).g-.5;
  float stain=smoothstep(-.14,.24,broad.z+.33*repair.x);
  float crack=min(0.,fissure+.096)*stain;
  float grit=grains.x+chip*.37;
  float edgeNoise=.37*broad.g+.16*repair.b+.12*grit;
  float shoulder=smoothstep(halfWidth+.07,halfWidth+.33,lateral+edgeNoise);
  float wearLine=abs(mod(lateral,lane)-.5*lane+.095*repair.g+.035*broad.z)-.91;
  float track=exp(-wearLine*wearLine*11.);
  float trackRim=exp(-wearLine*wearLine*3.1);
  float centre=abs(road.x+.045*repair.b+.015*grit);
  float joint=(1.-smoothstep(.008,.057,centre))*(.7+repair.r);
  float roughEdge=smoothstep(halfWidth-.51,halfWidth+.27,lateral+edgeNoise);
  float dirt=clamp(.62+1.25*broad.y+.46*repair.y,0.,1.);
  float path=1.-(.154+.14*repair.z)*track-.081*trackRim;
  float tar=clamp(1.+grit*.73+crack*1.35+broad.r*.49+broad.g*.25+repair.g*.18,.36,1.67);
  float old=step(.31,repair.b+grains.x*.032)*smoothstep(.09,.24,repair.y);
  vec3 asphalt=vec3(.106,.106,.105)*tar*path*(1.-.36*joint-.26*old);
  asphalt*=mix(vec3(1.),vec3(1.35,1.18,.98),roughEdge*dirt);
  vec3 stone=vec3(.21,.173,.124)*(.99+grains.b*1.55+broad.g*.83+chip*.47);
  vec3 aggregate=mix(asphalt,stone,shoulder);
  // A crumbling outer lip in place of a sharp double line at the grass.
  float lip=smoothstep(halfWidth+.35,halfWidth+.97,lateral+2.65*edgeNoise+.68*grains.b);
  aggregate=mix(aggregate,vec3(.078,.086,.027)*(.98+1.6*grains.g+.69*repair.y),lip);
  // Derivative widths keep the narrow road paint legible at the vanishing point.
  #ifdef USE_NORMALMAP
    float dx=clamp(fwidth(road.x)*.59,.001,.32);
    float dy=clamp(fwidth(road.y)*.59,.002,1.4);
  #else
    float dx=clamp(.00085*length(vViewPosition),.002,.24);
    float dy=min(1.,dx*5.);
  #endif
  float bias=grit*.039+broad.g*.014+crack*.21;
  float dash=1.-smoothstep(1.445-dy,1.445+dy,abs(mod(s+1.55,6.)-3.)-bias);
  float dashWidth=.068+bias;
  float stripe=(1.-smoothstep(dashWidth-dx,dashWidth+dx,abs(lateral-lane)))*dash;
  float lineWidth=.062+bias;
  float rim=(1.-smoothstep(lineWidth-dx,lineWidth+dx,abs(lateral-halfWidth+.2)));
  float centrePaint=1.-smoothstep(lineWidth-dx,lineWidth+dx,abs(lateral-.121));
  float paint=clamp(stripe+rim+centrePaint,0.,1.);
  float fade=clamp(.88+.57*grit+.18*repair.b+crack*2.-.19*old,.12,.99);
  aggregate=mix(aggregate,mix(vec3(.67,.656,.596),vec3(.84,.51,.083),centrePaint),paint*fade);
  // Fine pores remain dark and rough. A continuous film forms further down,
  // with specular pools where tyre grooves and road depressions coincide.
  float hollow=broad.y*.74+repair.g*.61+repair.x*.35+trackRim*.082-.15*grains.g;
  float water=wetness*(1.-shoulder);
  float pond=smoothstep(.11,.23,hollow)*water;
  float sheen=smoothstep(-.29,.18,hollow)*water;
  diffuseColor.rgb*=aggregate*(1.-.27*water-.28*sheen);
  #ifdef USE_NORMALMAP
    vec3 slope=texture2D(normalMap,surfaceUV).rgb;
    float stoneRough=slope.b;
  #else
    float stoneRough=.76;
  #endif
  float roughnessFactor=clamp(stoneRough+.21*shoulder-.165*track-.11*paint-.18*water-.35*sheen-.13*pond,.085,.97);
  float metalnessFactor=0.;
`
const pavingReflection=`
  if(wetness>0. && capture<.5 && level>.5 && dist<84.){
    vec3 point=cameraPosition+rayDir*dist;
    vec4 projected=poolMatrix*vec4(point,1.);
    vec2 coord=projected.xy/max(.0001,projected.w)*.5+.5;
    float visible=(1.-smoothstep(46.,84.,dist))*
      (1.-smoothstep(.436,.499,max(abs(coord.x-.5),abs(coord.y-.5))));
    vec3 reflected=texture2D(poolMap,coord+vec2(grit,grains.b)*(.012-.01*pond)).rgb;
    float film=clamp(.17*water+.43*sheen+.48*pond,0.,1.);
    outgoingLight=mix(outgoingLight,unpackRadiance(reflected),visible*film*(.073+.86*fresnel));
  }
`
function pavingShader(src){
  return src.replace('#include <map_fragment>',pavingMaterial)
    .replace('#include <color_fragment>','')
    .replace('#include <roughnessmap_fragment>','')
    .replace('#include <metalnessmap_fragment>','')
    .replace('#include <normal_fragment_maps>',`
#ifdef USE_NORMALMAP
    vec3 detail=perturbNormal2Arb(-vViewPosition,normal);
    normal=normalize(mix(normal,detail,(.55+.63*shoulder-.18*track)*(1.-.84*pond)));
#endif`)
}
