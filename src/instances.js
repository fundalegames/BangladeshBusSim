'use strict'
// WebGL 1 instancing, with the same transform applied to the depth pass.
// Each instance is a translation, yaw and uniform scale. Without ANGLE the
// vertices are baked into one buffer per material instead.
// Keep a small set of CPU-side templates. Each streamed tile owns and
// disposes its actual GPU attributes independently.
const templates=new Map()
function template(key,build){
  if(!templates.has(key))templates.set(key,build().build())
  return templates.get(key)
}
const instanceMaterials=new Map()
function instancedShader(shader){
  shader.vertexShader='attribute vec3 offset;attribute vec2 turn;attribute float sizeFactor;\n'+shader.vertexShader
    .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal.xz=mat2(turn.x,-turn.y,turn.y,turn.x)*objectNormal.xz;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.xz=mat2(turn.x,-turn.y,turn.y,turn.x)*transformed.xz; transformed=transformed*sizeFactor+offset;')
}
const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
depth.onBeforeCompile=instancedShader
function copies(parent,batch,instances,detail=false,lod=''){
  if(!instances.length)return
  const shell=batch.isGroup?batch:batch.build()
  const positions=[],rotations=[],scales=[]
  for(const [x,y,z,angle=0,size=1] of instances){
    positions.push(x,y,z);rotations.push(Math.cos(angle),Math.sin(angle));scales.push(size)
  }
  for(const model of shell.children){
    const src=model.geometry
    let geom,mat=model.material
    if(lighting.instancing){
      geom=new T.InstancedBufferGeometry().copy(src)
      geom.maxInstancedCount=instances.length
      geom.addAttribute('offset',new T.InstancedBufferAttribute(new Float32Array(positions),3))
      geom.addAttribute('turn',new T.InstancedBufferAttribute(new Float32Array(rotations),2))
      geom.addAttribute('sizeFactor',new T.InstancedBufferAttribute(new Float32Array(scales),1))
      if(!instanceMaterials.has(mat)){
        const unique=mat.clone()
        unique.defines={...mat.defines}
        unique.onBeforeCompile=shader=>{ibl.call(unique,shader);instancedShader(shader)}
        unique.userData.shared=true
        instanceMaterials.set(mat,unique)
      }
      mat=instanceMaterials.get(mat)
    }else{
      geom=new T.BufferGeometry()
      for(const [key,attr] of Object.entries(src.attributes)){
        const a=attr.array,target=new Float32Array(a.length*instances.length)
        instances.forEach((pt,j)=>{
          const off=j*a.length
          target.set(a,off)
          if(key!=='position'&&key!=='normal')return
          const c=rotations[2*j],s=rotations[2*j+1],isPos=key==='position',k=isPos?scales[j]:1
          for(let i=0;i<a.length;i+=3){
            target[off+i]=(isPos?pt[0]:0)+k*(a[i]*c+a[i+2]*s)
            target[off+i+1]=(isPos?pt[1]:0)+k*a[i+1]
            target[off+i+2]=(isPos?pt[2]:0)+k*(-a[i]*s+a[i+2]*c)
          }
        })
        geom.addAttribute(key,new T.BufferAttribute(target,attr.itemSize))
      }
    }
    src.computeBoundingSphere()
    const bounds=new T.Box3().setFromArray(positions).expandByScalar((src.boundingSphere.radius+src.boundingSphere.center.length())*Math.max(...scales))
    geom.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
    geom.boundingBox=bounds
    const mesh=new T.Mesh(geom,mat)
    mesh.receiveShadow=true;mesh.castShadow=!detail&&lod!=='roots'
    if(lod)mesh.name=lod

    if(detail)mesh.name='detail'
    if(lighting.instancing)mesh.customDepthMaterial=depth
    parent.add(mesh)
    if(!batch.isGroup)src.dispose()
  }
}

// A town tile contains many different storefronts. Merge one-off parts into
// common material buffers, keeping the metre UVs and normals of the templates.
function streetscape(parent,sites){
  const placed=[]
  for(const o of sites){
    if(o.type!=='block'&&o.type!=='stall')continue
    const set=template(o.type+o.model,()=>o.type==='stall'?teaStall(o.model):shopHouse(o.model))
    const angle=-o.heading
    if(o.type==='stall'&&(o.model===1||o.model===4)&&settings.quality){
      const dx=1.704*o.scale,dz=-.891*o.scale
      addSmoke(parent,o.cx+dx*Math.cos(angle)+dz*Math.sin(angle),o.y+3.93*o.scale,
               -o.cs-dx*Math.sin(angle)+dz*Math.cos(angle))
    }
    const tint=.84+.26*Terrain.noise(o.cx*.322,o.cs*.299)
    placed.push([set,{x:o.cx,y:o.y,z:-o.cs,c:Math.cos(angle),s:Math.sin(angle),k:o.scale,tint}])
    if(o.type==='block'&&o.model!==1)addLamp(parent,o.cx+5.9*o.scale*Math.sin(angle),o.y+2.1*o.scale,-o.cs+5.9*o.scale*Math.cos(angle),2.6)
    if(o.type==='stall')addLamp(parent,o.cx+2.9*o.scale*Math.sin(angle),o.y+2.35*o.scale,-o.cs+2.9*o.scale*Math.cos(angle),2.2)
  }
  merge(parent,placed,'buildings')
}
function addLamp(parent,x,y,z,power){
  (parent.userData.lamps=parent.userData.lamps||[]).push([x,y,z,power])
}
// One stable choice per window: is anything on, how bright and what colour.
function glowFor(x,z,quad,v){
  const hash=n=>{const h=Math.sin(x*12.9898+z*78.233+quad*37.719+n*4.1414)*43758.5453;return h-Math.floor(h)}
  const row=(1-v)*2048,on=hash(1),warm=hash(2)<.72?.75+.25*hash(3):.1*hash(3)
  const odds=row<657?0:row<1055?.42:row<1449?.86:row<1780?.4:0
  return on<odds?[(row<1055?.55:row<1449?.8:.75)*(.55+.75*hash(4)),warm]:[0,0]
}
function merge(parent,placed,name){
  const groups=new Map()
  for(const [set,transform] of placed){
    for(const part of set.children){
      const mat=part.material
      if(!groups.has(mat))groups.set(mat,{count:0,sources:[]})
      const group=groups.get(mat)
      group.count+=part.geometry.attributes.position.count
      group.sources.push([part.geometry.attributes,transform])
    }
  }
  for(const [mat,{count,sources}] of groups){
    const p=new Float32Array(3*count),n=new Float32Array(3*count),rgb=new Float32Array(3*count)
    const uv=new Float32Array(2*count),glow=mat.name==='shops'?new Float32Array(2*count):null
    let offset=0
    for(const [src,{x,y,z,c,s,k,tint}] of sources){
      const pos=src.position.array,norm=src.normal.array,col=src.color.array
      uv.set(src.uv.array,offset/3*2)
      for(let i=0;i<pos.length;i+=3){
        const j=offset+i
        p[j]=x+k*(c*pos[i]+s*pos[i+2])
        p[j+1]=y+k*pos[i+1]
        p[j+2]=z+k*(-s*pos[i]+c*pos[i+2])
        n[j]=c*norm[i]+s*norm[i+2]
        n[j+1]=norm[i+1]
        n[j+2]=-s*norm[i]+c*norm[i+2]
        for(let h=i;h<=i+2;h++)rgb[offset+h]=col[h]*tint
      }
      // Decals are quads of six vertices. The middle of the uv picks the row.
      if(glow)for(let q=0;q<pos.length/18;q++){
        const st=src.uv.array,value=glowFor(x,z,q,(st[12*q+1]+st[12*q+3])*.5)
        for(let v=0;v<6;v++)glow.set(value,(offset/3+6*q+v)*2)
      }
      offset+=pos.length
    }
    const geo=new T.BufferGeometry()
    for(const [attr,array,stride] of [['position',p,3],['normal',n,3],['color',rgb,3],['uv',uv,2]])
      geo.addAttribute(attr,new T.BufferAttribute(array,stride))
    if(glow)geo.addAttribute('glow',new T.BufferAttribute(glow,2))
    geo.addAttribute('uv2',geo.attributes.uv)
    const mesh=new T.Mesh(geo,mat)
    mesh.name=name
    // Railings, ducts and stock are too fine to matter in the small shadow
    // and reflection maps of the lower presets.
    const fussy=settings.quality<3&&name==='buildings'&&['iron','fabric','plastic'].includes(mat.name)
    if(fussy)mesh.name='fittings'
    mesh.receiveShadow=true;mesh.castShadow=mat.name!=='shops'&&name!=='detail'&&!(settings.quality<2&&fussy)
    parent.add(mesh)
  }
}
