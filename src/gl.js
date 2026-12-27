'use strict'
// Three r94 only knows WebGL 1. Give it a WebGL 2 context that answers to the
// old extension names, and translate its ESSL 1.00 programs to 3.00. This is
// what makes multisampled HDR targets, depth resolves and 3D noise available.
const NOISE_UNIT=15
function openContext(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance'})
  if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw new Error('WebGL 2 with floating-point colour targets is required')
  const native=gl.getExtension.bind(gl)
  const alias={
    OES_standard_derivatives:{},OES_element_index_uint:{},OES_texture_float:{},OES_texture_half_float_linear:{},
    EXT_shader_texture_lod:{},EXT_frag_depth:{},
    OES_texture_half_float:{HALF_FLOAT_OES:gl.HALF_FLOAT},
    WEBGL_depth_texture:{UNSIGNED_INT_24_8_WEBGL:gl.UNSIGNED_INT_24_8},
    ANGLE_instanced_arrays:{
      drawArraysInstancedANGLE:gl.drawArraysInstanced.bind(gl),
      drawElementsInstancedANGLE:gl.drawElementsInstanced.bind(gl),
      vertexAttribDivisorANGLE:gl.vertexAttribDivisor.bind(gl)
    }
  }
  gl.getExtension=name=>alias[name]||native(name)
  // Unsized formats of WebGL 1 become the sized formats that can be rendered.
  const tex=gl.texImage2D.bind(gl)
  gl.texImage2D=(...a)=>{
    if(a.length===9){
      const type=a[7]
      if(type===gl.HALF_FLOAT)a[2]=a[2]===gl.RGB?gl.R11F_G11F_B10F:gl.RGBA16F
      else if(type===gl.FLOAT)a[2]=gl.RGBA32F
      else if(a[2]===gl.DEPTH_COMPONENT||a[2]===gl.DEPTH_COMPONENT16)a[2]=gl.DEPTH_COMPONENT24
    }
    return tex(...a)
  }
  const storage=gl.renderbufferStorage.bind(gl)
  gl.renderbufferStorage=(t,f,w,h)=>storage(t,f===gl.DEPTH_COMPONENT16?gl.DEPTH_COMPONENT24:f,w,h)
  const kinds=new WeakMap(),create=gl.createShader.bind(gl),source=gl.shaderSource.bind(gl)
  gl.createShader=type=>{const s=create(type);kinds.set(s,type);return s}
  const common='#define texture2D texture\n#define textureCube texture\n#define texture2DProj textureProj\n'+
    '#define texture2DLodEXT textureLod\n#define texture2DProjLodEXT textureProjLod\n#define textureCubeLodEXT textureLod\n'+
    '#define texture2DGradEXT textureGrad\n#define texture2DLod textureLod\n'
  gl.shaderSource=(shader,text)=>{
    const vertex=kinds.get(shader)===gl.VERTEX_SHADER
    const head=vertex?'#define attribute in\n#define varying out\n':
      '#define varying in\nlayout(location=0) out highp vec4 pc_FragColor;\n#define gl_FragColor pc_FragColor\n#define gl_FragDepthEXT gl_FragDepth\n'
    source(shader,'#version 300 es\n'+head+common+text.replace(/^\s*#extension.*$/gm,''))
  }
  // r94 has no setter for sampler3D. The volume stays on a reserved unit.
  const use=gl.useProgram.bind(gl),seen=new WeakSet()
  gl.useProgram=p=>{
    use(p)
    if(!p||seen.has(p))return
    seen.add(p)
    const at=gl.getUniformLocation(p,'noise3')
    if(at)gl.uniform1i(at,NOISE_UNIT)
  }
  return gl
}

// r94 reads each program's log as soon as it links, so its shaders compile one
// at a time. Walk the materials first with a throwaway renderer whose context
// only builds programs. They compile side by side, and the real renderer then
// finds them in the browser's program cache. Resolves when all have finished.
function precompile(renderer,gl,camera,scenes){
  const parallel=gl.getExtension('KHR_parallel_shader_compile')
  if(!parallel)return Promise.resolve()
  const programs=[],quiet=()=>({})
  const real=new Set(['createShader','shaderSource','compileShader','attachShader','bindAttribLocation','deleteShader',
    'getExtension','getParameter','getContextAttributes','getShaderPrecisionFormat','isContextLost'])
  const answers={
    createProgram(){const p=gl.createProgram();programs.push(p);return p},
    linkProgram:p=>gl.linkProgram(p),
    getProgramParameter:(p,name)=>name===gl.LINK_STATUS?true:0,
    getShaderParameter:()=>true,getProgramInfoLog:()=>'',getShaderInfoLog:()=>'',
    checkFramebufferStatus:()=>gl.FRAMEBUFFER_COMPLETE,getError:()=>0
  }
  const context=new Proxy(gl,{get(_,key){
    if(answers[key])return answers[key]
    const v=gl[key]
    return typeof v!=='function'?v:real.has(key)?v.bind(gl):quiet
  }})
  const scout=new T.WebGLRenderer({canvas:document.createElement('canvas'),context})
  for(const key of ['gammaInput','gammaOutput','gammaFactor','toneMapping','physicallyCorrectLights'])scout[key]=renderer[key]
  scout.shadowMap.enabled=renderer.shadowMap.enabled;scout.shadowMap.type=renderer.shadowMap.type
  for(const scene of scenes)scout.compile(scene,camera)
  const limit=performance.now()+60000
  return new Promise(done=>{
    const poll=()=>{
      if(performance.now()<limit&&!programs.every(p=>gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR)))return setTimeout(poll,15)
      // Reading the result is what stores a program in the cache.
      for(const p of programs){gl.getProgramParameter(p,gl.LINK_STATUS);gl.deleteProgram(p)}
      done()
    }
    poll()
  })
}

// Tileable 64 cubed volume. R Perlin-Worley billows, G inverted Worley FBM,
// B gradient FBM, A fine Worley. Every procedural shader reads this field.
function noiseVolume(){
  const N=64,out=new Uint8Array(N*N*N*4)
  function lattice(period,salt){
    const g=new Float32Array(period**3*3),rand=seed(salt)
    for(let i=0;i<g.length;i+=3){
      const z=rand()*2-1,a=rand()*6.2831853,r=Math.sqrt(1-z*z)
      g[i]=r*Math.cos(a);g[i+1]=r*Math.sin(a);g[i+2]=z
    }
    return g
  }
  const fade=t=>t*t*t*(t*(t*6-15)+10)
  function gradient(field,period,weight,salt){
    const g=lattice(period,salt),step=period/N,q=N/period
    const w=new Float32Array(q),f=new Float32Array(q)
    for(let i=0;i<q;i++){f[i]=(i+.5)*step;w[i]=fade(f[i])}
    for(let z=0,k=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++,k++){
      const cx=x/q|0,cy=y/q|0,cz=z/q|0,ix=x%q,iy=y%q,iz=z%q
      let sum=0
      for(let c=0;c<8;c++){
        const a=c&1,b=c>>1&1,d=c>>2
        const at=(((cx+a)%period)+((cy+b)%period)*period+((cz+d)%period)*period*period)*3
        const dot=g[at]*(f[ix]-a)+g[at+1]*(f[iy]-b)+g[at+2]*(f[iz]-d)
        sum+=dot*(a?w[ix]:1-w[ix])*(b?w[iy]:1-w[iy])*(d?w[iz]:1-w[iz])
      }
      field[k]+=weight*sum
    }
  }
  function worley(field,period,weight,salt){
    const rand=seed(salt),pts=new Float32Array(period**3*3)
    for(let i=0;i<pts.length;i++)pts[i]=rand()
    const s=period/N
    for(let z=0,k=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++,k++){
      const px=(x+.5)*s,py=(y+.5)*s,pz=(z+.5)*s,cx=px|0,cy=py|0,cz=pz|0
      let near=9
      for(let d=-1;d<2;d++)for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){
        const at=((cx+a+period)%period+(cy+b+period)%period*period+(cz+d+period)%period*period*period)*3
        const u=cx+a+pts[at]-px,v=cy+b+pts[at+1]-py,w=cz+d+pts[at+2]-pz
        const r=u*u+v*v+w*w
        if(r<near)near=r
      }
      field[k]+=weight*(1-Math.min(1,Math.sqrt(near)))
    }
  }
  const size=N**3,base=new Float32Array(size),cell=new Float32Array(size),soft=new Float32Array(size),fine=new Float32Array(size)
  gradient(soft,4,.62,11);gradient(soft,8,.31,23);gradient(soft,16,.16,37);gradient(soft,32,.08,51)
  worley(base,4,1,71);worley(cell,8,.68,91);worley(cell,16,.32,13);worley(fine,16,.62,29)
  gradient(fine,32,.34,67)
  for(let i=0;i<size;i++){
    const billow=clamp(.5+soft[i]*1.15,0,1),w=base[i]*.72+cell[i]*.28
    out[i*4]=255*clamp((billow-(1-w))/Math.max(.08,w)*.62+.38,0,1)
    out[i*4+1]=255*clamp(cell[i],0,1)
    out[i*4+2]=255*billow
    out[i*4+3]=255*clamp(fine[i]+.12,0,1)
  }
  return {size:N,data:out}
}
function bindVolume(gl){
  const {size,data}=noiseVolume(),t=gl.createTexture()
  gl.activeTexture(gl.TEXTURE0+NOISE_UNIT)
  gl.bindTexture(gl.TEXTURE_3D,t)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)
  gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,size,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,data)
  gl.generateMipmap(gl.TEXTURE_3D)
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.activeTexture(gl.TEXTURE0)
}
