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
  const groups=new Map()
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
    const transform={x:o.cx,y:o.y,z:-o.cs,c:Math.cos(angle),s:Math.sin(angle),k:o.scale,tint}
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
    const uv=new Float32Array(2*count)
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
      offset+=pos.length
    }
    const geo=new T.BufferGeometry()
    for(const [attr,array,stride] of [['position',p,3],['normal',n,3],['color',rgb,3],['uv',uv,2]])
      geo.addAttribute(attr,new T.BufferAttribute(array,stride))
    geo.addAttribute('uv2',geo.attributes.uv)
    const mesh=new T.Mesh(geo,mat)
    mesh.name='buildings'
    mesh.receiveShadow=true;mesh.castShadow=mat.name!=='shops'
    parent.add(mesh)
  }
}
