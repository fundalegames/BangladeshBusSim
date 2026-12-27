'use strict'
const atmosphere={
  truckPivot:{value:new T.Vector4()},probeOrigin:{value:new T.Vector3()},
  grassTone:{value:new T.Vector3()},
  normalOffset:{value:new T.Vector2()},
  windTime:{value:0},cutoff:{value:265},
  skyPower:{value:1},
  sunlight:{value:new T.Vector3()},sunTint:{value:new T.Color()},
  level:{value:1},mist:{value:.003},groundFog:{value:.03},fogShadow:{value:1},clockSeconds:{value:0},
  // Two moving lights shared by surfaces, particles and fog: exhaust flame and
  // impact sparks. The beam is the pair of headlights as the fog sees it.
  flareA:{value:new T.Vector4()},flareColourA:{value:new T.Vector3(.12,.42,1)},
  flareB:{value:new T.Vector4()},flareColourB:{value:new T.Vector3(1,.55,.2)},
  beam:{value:new T.Vector4()},beamDir:{value:new T.Vector3(0,0,-1)},
  capture:{value:0},localSky:{value:null},skyMix:{value:0},
  wetness:{value:0},rain:{value:0},rings:{value:Array.from({length:6},()=>new T.Vector4())},poolMap:{value:null},poolMatrix:{value:new T.Matrix4()},mirrorY:{value:-.009}
}
// Blend two overlapping, nested orthographic projections inside the same
// directional BRDF. The outer light only supplies a shadow map.
// A separable quadratic reconstruction over the closest nine packed depth
// texels. r94's PCF-Soft path performs 36 reads for this footprint.
const shadowFilter=`
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHTS > 0
  float softSun(sampler2D shadowMap,vec2 size,float bias,vec4 coord){
    vec2 texel=coord.xy*size;
    vec2 origin=floor(texel)+.5;
    vec2 f=texel-origin;
    vec2 a=.5*(.5-f)*(.5-f);
    vec2 b=.75-f*f;
    vec2 c=.5*(.5+f)*(.5+f);
    float z=coord.z+bias;
    vec2 stepUV=1./size;
    vec2 uv=origin*stepUV;
    vec2 x=vec2(stepUV.x,0.);
    vec2 y=vec2(0.,stepUV.y);
    vec3 wx=vec3(a.x,b.x,c.x);
    vec3 north=vec3(texture2DCompare(shadowMap,uv-y-x,z),texture2DCompare(shadowMap,uv-y,z),texture2DCompare(shadowMap,uv-y+x,z));
    vec3 centre=vec3(texture2DCompare(shadowMap,uv-x,z),texture2DCompare(shadowMap,uv,z),texture2DCompare(shadowMap,uv+x,z));
    vec3 south=vec3(texture2DCompare(shadowMap,uv+y-x,z),texture2DCompare(shadowMap,uv+y,z),texture2DCompare(shadowMap,uv+y+x,z));
    return dot(wx,a.y*north+b.y*centre+c.y*south);
  }
#endif
`
// Offset the lookup along the geometric normal on grazing faces. A large
// constant bias here detaches vertical tyre and post contacts from the road.
const biasShadow=`
  #include <shadowmap_vertex>
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHTS > 0
    vec3 wn=normalize(mat3(modelMatrix)*objectNormal);
    float incidence=dot(wn,sunlight);
    vec3 margin=wn*sign(incidence)*sqrt(max(0.,1.-incidence*incidence));
    vDirectionalShadowCoord[0]+=directionalShadowMatrix[0]*vec4(margin*normalOffset.x,0.);
    #if NUM_DIR_LIGHTS > 1
      vDirectionalShadowCoord[1]+=directionalShadowMatrix[1]*vec4(margin*normalOffset.y,0.);
    #endif
  #endif
`
const sunlightCode=`
#if NUM_DIR_LIGHTS > 0 && defined(RE_Direct)
  DirectionalLight key=directionalLights[0];
  getDirectionalDirectLightIrradiance(key,geometry,directLight);
  #ifdef USE_SHADOWMAP
    vec3 coord=vDirectionalShadowCoord[0].xyz;
    float edge=max(abs(coord.x-.5),abs(coord.y-.5));
    float nearMask=1.-smoothstep(.392,.495,edge);
    float lit=1.;
    if(nearMask>0.)lit=softSun(directionalShadowMap[0],key.shadowMapSize,key.shadowBias,vDirectionalShadowCoord[0]);
    float outer=1.;
    #if NUM_DIR_LIGHTS > 1
      if(nearMask<1.){
        DirectionalLight farKey=directionalLights[1];
        vec2 q=abs(vDirectionalShadowCoord[1].xy-.5);
        outer=mix(texture2DShadowLerp(directionalShadowMap[1],farKey.shadowMapSize,vDirectionalShadowCoord[1].xy,vDirectionalShadowCoord[1].z+farKey.shadowBias),1.,smoothstep(.43,.497,max(q.x,q.y)));
      }
    #endif
    directLight.color*=mix(outer,lit,nearMask);
  #endif
  RE_Direct(directLight,geometry,material,reflectedLight);
  #if defined(FOLIAGE) || defined(BRANCH)
    // Thin leaf approximation. Transmit warm light across the leaf even
    // when the visible surface faces away from the light.
    float through=max(dot(-geometry.normal,directLight.direction),0.);
    float forwardLobe=pow(max(dot(-geometry.viewDir,directLight.direction),0.),4.);
    reflectedLight.directDiffuse+=directLight.color*material.diffuseColor*vec3(1.2,1.,.55)*(.07+.58*through)*(.32+forwardLobe);
  #endif
  if(flareA.w>.002){
    vec3 to=(viewMatrix*vec4(flareA.xyz,1.)).xyz+vViewPosition;
    float r2=dot(to,to);
    directLight.direction=normalize(to);
    directLight.color=flareColourA*flareA.w/(.6+r2*.21);
    RE_Direct(directLight,geometry,material,reflectedLight);
  }
  if(flareB.w>.002){
    vec3 to=(viewMatrix*vec4(flareB.xyz,1.)).xyz+vViewPosition;
    float r2=dot(to,to);
    directLight.direction=normalize(to);
    directLight.color=flareColourB*flareB.w/(.5+r2*.3);
    RE_Direct(directLight,geometry,material,reflectedLight);
  }
#endif
`
const directChunk=T.ShaderChunk.lights_fragment_begin.replace(/#if \( NUM_DIR_LIGHTS[\s\S]*?(?=#if \( NUM_RECT_AREA_LIGHTS)/,sunlightCode)
const parallax=`
#if (defined(RELIEF) || defined(PAVEMENT)) && defined(USE_NORMALMAP)
  // Trace through the alpha channel of the packed ORM tile in tangent space.
  vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
  vec2 ux=dFdx(vUv),uy=dFdy(vUv);
  float flipUV=sign(ux.x*uy.y-uy.x*ux.y);
  vec3 tx=normalize(px*uy.y-py*ux.y)*flipUV;
  vec3 ty=normalize(py*ux.x-px*uy.x)*flipUV;
  float falloff=1.-smoothstep(4.,24.,length(vViewPosition));
  if(level>.5 && capture<.5 && falloff>0.){
    vec3 eye=normalize(vViewPosition);
    float slope=max(.22,abs(dot(eye,cross(tx,ty))));
    #ifdef RELIEF
      float heightScale=.013;
    #else
      float heightScale=.0027;
    #endif
    vec2 strideUV=vec2(dot(tx,eye),dot(ty,eye))*heightScale*falloff/(slope*9.);
    float prevDiff=1.;
    for(int k=0;k<10;k++){
      float delta=1.-texture2D(roughnessMap,surfaceUV).a-float(k)/9.;
      if(delta<=0.){
        surfaceUV+=strideUV*(-delta)/max(.0001,prevDiff-delta);
        break;
      }
      prevDiff=delta;
      surfaceUV-=strideUV;
    }
  }
#endif
`
// Fog belongs to the post pass. Only secondary views (water, cube, mirrors),
// which have no depth to march through, evaluate this cheaper version.
const airShader=`
uniform vec3 sunlight,sunTint;
uniform float skyPower,level,mist,groundFog,capture;
vec3 airColour(vec3 ray){return filteredSky(normalize(vec3(ray.x,max(.028,ray.y*.5+.02),ray.z)),.36);}
float opticalDepth(vec3 ray,float dist){return (mist*.95+groundFog*.09)*dist;}
`
// All targets hold scene-referred light. ACES is applied once, in post.js.
const displayLight='gl_FragColor.rgb=clamp(gl_FragColor.rgb,vec3(0.),vec3(400.));'
// A small, ground-locked analytic visibility term. Project the long chassis,
// each tyre pair and their soft shoulders into truck coordinates. This works
// across the grass/road seam and under a leaning, sprung vehicle.
const vehicleContact=`
  if(capture<.5){
    vec2 delta=(cameraPosition-inverseTransformDirection(geometry.viewDir,viewMatrix)*length(vViewPosition)).xz-truckPivot.xy;
    vec2 p=mat2(truckPivot.w,truckPivot.z,-truckPivot.z,truckPivot.w)*delta;
    p.x=abs(p.x);
    if(p.x<2.8 && p.y> -1.55 && p.y<13.18){
      vec2 d=max(vec2(0.),abs(p-vec2(0.,5.9))-vec2(.88,5.25));
      float floorShade=1.-smoothstep(.0,1.38,length(d));
      float axleDist=min(abs(p.y-2.46),abs(p.y-8.8));
      vec2 contact=vec2(p.x-1.04,axleDist);
      float tyreShade=1.-smoothstep(.09,.57,length(contact*vec2(1.,.85)));
      float visible=(1.-.77*floorShade)*(1.-.97*tyreShade);
      reflectedLight.indirectDiffuse*=visible;
      reflectedLight.indirectSpecular*=visible;
      reflectedLight.directDiffuse*=1.-.39*tyreShade;
    }
  }`
const finishLight=`
vec3 rayDir=inverseTransformDirection(-geometry.viewDir,viewMatrix);
float dist=length(vViewPosition);
float fresnel=pow(1.-clamp(dot(geometry.normal,geometry.viewDir),0.,1.),4.);
#if defined(COATED) || defined(GLAZED)
  vec3 reflected=filteredSky(skyDir,.068);
  #if defined(TINTED) || defined(COATED)
    vec3 fragment=cameraPosition+rayDir*dist;
    float local=skyMix*(1.-smoothstep(4.,11.,distance(fragment,probeOrigin)));
    if(local>0. && capture<.5){
      vec3 parallaxRay=normalize(skyDir+(fragment-probeOrigin)*.062);
      vec3 sampleRGB=textureCube(localSky,parallaxRay).rgb;
      reflected=mix(reflected,unpackRadiance(sampleRGB),local);
    }
  #endif
  #ifdef TINTED
    // Reflection from two laminated surfaces. Retain a transmitted image
    // of the seats and dash at normal incidence.
    float incidence=.08+.65*fresnel;
    diffuseColor.a=.68+.3*fresnel;
    outgoingLight=vec3(.013,.025,.026)+reflected*vec3(.96,1.,1.08)*incidence/diffuseColor.a+reflectedLight.directSpecular;
  #elif defined(GLAZED)
    outgoingLight+=reflected*(.056+.38*fresnel);
  #else
    outgoingLight+=reflected*(.032+.31*fresnel);
    float glint=pow(max(dot(skyDir,sunlight),0.),44.);
    float flake=texture2D(roughnessMap,vUv*3.13).a;
    outgoingLight+=sunTint*glint*smoothstep(.65,.85,flake)*.76*(1.-smoothstep(2.,13.,dist));
  #endif
#endif
#ifdef PAVEMENT
  ${pavingReflection}
#endif
#ifdef BRANCH
  outgoingLight*=3.2;
#endif
#ifdef USE_FOG
  if(capture>.5){
    float haze=1.-exp(-opticalDepth(rayDir,dist));
    outgoingLight=mix(outgoingLight,airColour(rayDir),mix(haze,1.,smoothstep(fogNear,fogFar,dist)));
  }
#endif
`
function shadeWorld(shader,kind,defines){
  Object.assign(shader.uniforms,atmosphere)
  const chunks=T.ShaderChunk
  if(defines.WEATHERED||defines.VINYL){
    const vary='varying vec3 exposurePos;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <project_vertex>',`
      #ifdef WEATHERED
        exposurePos=(modelMatrix*vec4(transformed,1.)).xyz;
      #else
        exposurePos=position;
      #endif
      #include <project_vertex>`)
    shader.fragmentShader=vary+shader.fragmentShader.replace('#include <normal_fragment_begin>',`
      float y=exposurePos.y;
      float widthAlong=exposurePos.x+.81*exposurePos.z;
      vec2 streakUV=vec2(widthAlong*.213,y*.017);
      float streak=texture2D(roughnessMap,streakUV).g;
      float grit=texture2D(roughnessMap,vUv*3.49).g;
      #ifdef WEATHERED
        float rising=1.-smoothstep(.23,2.05,y+1.12*(grit-.6));
        float runoff=1.-smoothstep(.08,.96,mod(3.341-y,3.077));
        vec3 rust=vec3(.56,.45,.32);
        float leak=clamp(.23+2.91*(streak-.74)+.5*(grit-.56),0.,1.);
        float stain=clamp(rising*(.63+leak*.29)+runoff*(.096+leak*.69)+leak*.24,0.,.94);
        diffuseColor.rgb*=mix(vec3(1.088),rust,stain);
        roughnessFactor=clamp(roughnessFactor+.12*stain,.17,1.);
      #endif
      #ifdef VINYL
        float spray=1.-smoothstep(.09,1.264,y+grit*.49-.24);
        float age=spray*clamp(.22+.95*(streak-.37)+.77*(grit-.48),0.,.71);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.139,.09,.058),age);
        roughnessFactor+=age*.42;
      #endif
      #include <normal_fragment_begin>`)
  }
  shader.vertexShader='uniform vec2 normalOffset;uniform vec3 sunlight;\n'+shader.vertexShader
    .replace('#include <shadowmap_vertex>',biasShadow)
  let src=shader.fragmentShader
    .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n'+shadowFilter)
    .replace('#include <packing>','#include <packing>\n'+airShader+`
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHTS > 0
        uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHTS];
      #endif
      uniform vec4 flareA,flareB;
      uniform vec3 flareColourA,flareColourB;
      #ifdef PAVEMENT
        uniform float wetness;
        uniform sampler2D poolMap;
        uniform mat4 poolMatrix;
      #endif
      #if defined(PAVEMENT) || defined(PASTURE)
        uniform vec4 truckPivot;
      #endif
      #if defined(COATED) || defined(TINTED)
        uniform vec3 probeOrigin;
        uniform samplerCube localSky;
        uniform float skyMix;
      #endif
      #ifdef USE_MAP
        vec2 surfaceUV=vec2(0.);
      #endif`)
    .replace('#include <lights_fragment_begin>',directChunk)
    .replace('#include <fog_fragment>','')
    .replace('gl_FragColor = vec4( outgoingLight',finishLight+'\n gl_FragColor = vec4( outgoingLight')
  if(kind==='asphalt')src=pavingShader(src)
  if(kind==='grass')src=pastureShader(src)
  for(const part of ['normalmap_pars_fragment','map_fragment','roughnessmap_fragment','metalnessmap_fragment','aomap_fragment']){
    let body=chunks[part].replace(/\bvUv2?\b/g,'surfaceUV').replace(/\b(aoMap|metalnessMap)\b/g,'roughnessMap')
    if(kind==='asphalt'&&part==='normalmap_pars_fragment')
      body=body.replace('mapN.xy *= normalScale;','mapN.xy *= normalScale; mapN.z=sqrt(max(.1,1.-dot(mapN.xy,mapN.xy)));')
    src=src.replace('#include <'+part+'>',part==='map_fragment'?'#ifdef USE_MAP\n surfaceUV=vUv;\n'+parallax+'\n#endif\n'+body:body)
  }
  if(kind==='asphalt'||kind==='grass')
    src=src.replace('vec3 outgoingLight =',vehicleContact+'\n vec3 outgoingLight =')
  shader.fragmentShader=src.replace(/#include <tonemapping_fragment>\s*#include <encodings_fragment>/,displayLight)
}
// Small ray-marched chimney plumes. Integrate density inside a local box,
// scrolling the turbulence upward while wind bends the centre line.
let plumeMaterial
function addSmoke(parent,x,y,z,size=1){
  if(!plumeMaterial){
    const noise=new Uint8Array(128*128*4)
    for(let i=0;i<128*128;i++)noise[i*4]=Terrain.noise(i%128,i>>7)*255
    plumeMaterial=new T.ShaderMaterial({
      uniforms:{time:atmosphere.clockSeconds,vapour:{value:texData(noise,128,128)},sunTint:atmosphere.sunTint,sunlight:atmosphere.sunlight},
      side:T.BackSide,transparent:true,depthWrite:false,
      vertexShader:`varying vec3 point,eye;varying float span;
      void main(){
        point=position;
        span=length(modelMatrix[0].xyz);
        eye=(cameraPosition-modelMatrix[3].xyz)/span;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
      }`,
      fragmentShader:`varying vec3 point,eye;varying float span;
      uniform vec3 sunlight;
      uniform sampler2D vapour;
      uniform vec3 sunTint;
      uniform float time;
      float cloudNoise(vec3 q){
        vec2 tile=q.xy+floor(q.z)*vec2(29.,47.);
        float f=fract(q.z);
        return mix(texture2D(vapour,tile/128.).r,texture2D(vapour,(tile+vec2(29.,47.))/128.).r,f*f*(3.-2.*f));
      }
      void main(){
        vec3 d=normalize(point-eye);
        vec3 bound=vec3(2.4,3.,1.5);
        vec3 k=(-sign(d)*bound-eye)/(d+.000001);
        float start=max(max(k.x,k.y),max(0.,k.z));
        float stride=max(0.,length(point-eye)-start)/14.;
        float density=0.;
        for(int i=0;i<14;i++){
          vec3 p=eye+d*(start+(float(i)+.5)*stride);
          float h=p.y+3.;
          vec3 q=p*2.3-vec3(.51,1.45,.18)*time/sqrt(span);
          float n=cloudNoise(q)*.68+cloudNoise(q*2.9)*.32;
          p.x+=1.-.31*h-.064*h*sin(h-time);
          float r=length(p.xz)/(.18+h*.21);
          density+=max(0.,n+.19-r*.62)*(1.-smoothstep(1.,5.8,h))*stride;
        }
        // Kiln soot is dark in the middle and burns orange where the low sun
        // shows through the thinner edges.
        float big=step(3.,span),body=1.-exp(-mix(.32,2.6,big)*density);
        float back=pow(max(0.,dot(d,sunlight)),3.);
        vec3 soot=vec3(.055,.047,.05)+sunTint*(.2+1.5*back)*(1.-body)+sunTint*.16;
        gl_FragColor=vec4(mix(sunTint*.63+vec3(.09),soot,big),body*mix(1.-smoothstep(41.,74.,length(eye)),.93,big));
      }`
    })
    plumeMaterial.userData.shared=true
  }
  const volume=new T.Mesh(new T.BoxBufferGeometry(4.8,6,3),plumeMaterial)
  volume.name=size>3?'stack':'plume'
  volume.scale.setScalar(size)
  // The sky dome is drawn at 20, behind everything that has written depth.
  volume.renderOrder=21
  volume.position.set(x+1,y+3,z)
  parent.add(volume)
}
let waterY=-.009
function reflections(scene,renderer){
  const mirror=new T.PerspectiveCamera(),cube=new T.CubeCamera(.35,94,128)
  const fx=atmosphere,focus=new T.Vector3(),up=new T.Vector3()
  // r94 skips the bind for a null cube (it has no image faces), leaving
  // the previous frame's target live on that sampler. Bind a real 1px cube.
  const black=texData(new Uint8Array([0,0,0,255]),1,1,false)
  const neutral=new T.CubeTexture(Array(6).fill(black))
  neutral.needsUpdate=true
  cube.renderTarget.texture.type=T.HalfFloatType;cube.renderTarget.texture.format=T.RGBFormat
  let plane,last=-1,lastCube=-1,face=0
  return (camera,pose,cab,chunks,t,reset)=>{
    const p=presets[settings.quality]
    if(reset||last>t){
      last=lastCube=-1;face=0;fx.skyMix.value=0
      fx.localSky.value=fx.poolMap.value=null
      plane?.dispose();plane=null
    }
    if(!p.reflect)return
    const poolDue=last<0||t-last>=1/p.reflectHz-.004
    const lookZ=(camera.position.z-pose.position.z)*Math.cos(pose.rotation.y)+
                (camera.position.x-pose.position.x)*Math.sin(pose.rotation.y)
    const cubed=p.cube>1||(p.cube>0&&!cab.root.visible)
    const origin=fx.probeOrigin.value
    const offset=Math.hypot(origin.x-pose.position.x,origin.z-pose.position.z)
    const renew=lastCube<0||offset>14
    const cubeDue=cubed&&(renew||((offset>.25||face!==0)&&t-lastCube>(p.cube>1?.022:.038)))
    if(!cubed)fx.skyMix.value=0
    if(!poolDue&&!cubeDue)return
    scene.updateMatrixWorld(true)
    camera.updateMatrixWorld(true)
    const hidden=[],shown=[]
    for(const [id,chunk] of chunks){
      if(!chunk.visible)continue
      if(Math.abs(id*84+42+pose.position.z)>149){
        chunk.visible=false;hidden.push(chunk);continue
      }
      for(const child of chunk.children){
        if(child.visible&&['pool','plume','detail','carriageway'].includes(child.name)){
          hidden.push(child);child.visible=false
        }else if(!child.visible&&child.name==='far'){
          shown.push(child);child.visible=true
        }
      }
    }
    const inside=cab.root.visible,body=pose.visible
    cab.root.visible=false
    renderer.shadowMap.autoUpdate=false
    fx.capture.value=1
    const oldSky=fx.localSky.value,oldPool=fx.poolMap.value
    // Never bind a sampler to the active framebuffer, even behind a branch.
    fx.poolMap.value=null
    try{
      if(poolDue){
        const w=p.reflect
        if(!plane)plane=new T.WebGLRenderTarget(w,w/2,{minFilter:T.LinearFilter,generateMipmaps:false,type:T.HalfFloatType,format:T.RGBFormat,stencilBuffer:false})
        mirror.position.setFromMatrixPosition(camera.matrixWorld)
        fx.mirrorY.value=waterY
        mirror.position.y=2*waterY-mirror.position.y
        camera.getWorldDirection(focus);focus.y*=-1
        up.set(0,1,0).transformDirection(camera.matrixWorld);up.y*=-1
        mirror.up.copy(up);mirror.lookAt(focus.add(mirror.position))
        mirror.updateMatrixWorld(true)
        mirror.projectionMatrix.copy(camera.projectionMatrix)
        // Oblique near plane rejects terrain below the reflecting surface.
        const clip=new T.Plane(new T.Vector3(0,1,0),-waterY).applyMatrix4(mirror.matrixWorldInverse)
        const v=new T.Vector4(...clip.normal.toArray(),clip.constant)
        const m=mirror.projectionMatrix.elements
        const corner=new T.Vector4((Math.sign(v.x)+m[8])/m[0],(Math.sign(v.y)+m[9])/m[5],-1,(1+m[10])/m[14])
        v.multiplyScalar(2/v.dot(corner))
        m[2]=v.x;m[6]=v.y;m[10]=v.z+1;m[14]=v.w
        pose.visible=true
        renderer.render(scene,mirror,plane,true)
        fx.poolMap.value=plane.texture
        fx.poolMatrix.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
        last=t
      }
      if(cubeDue){
        pose.visible=false
        fx.localSky.value=neutral
        if(renew||!face)origin.copy(pose.position).add(new T.Vector3(0,2.38,0))
        cube.position.copy(origin)
        cube.updateMatrixWorld(true)
        cube.renderTarget.texture.generateMipmaps=false
        cube.renderTarget.texture.minFilter=T.LinearFilter
        // A complete cube on first sight of the cab. Stream a face at a
        // time thereafter, skipping the stationary, unoccupied menu.
        for(let j=0;j<(renew?6:1);j++){
          cube.renderTarget.activeCubeFace=face
          renderer.render(scene,cube.children[face],cube.renderTarget,true)
          face=(face+1)%6
        }
        fx.skyMix.value=.95
        lastCube=t
      }
    }finally{
      fx.localSky.value=fx.skyMix.value?cube.renderTarget.texture:oldSky
      fx.poolMap.value=poolDue?plane.texture:oldPool
      for(const child of shown)child.visible=false
      fx.capture.value=0
      renderer.shadowMap.autoUpdate=true
      pose.visible=body;cab.root.visible=inside
      for(const child of hidden)child.visible=true
    }
  }
}
