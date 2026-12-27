'use strict'
// Batched variable-radius tubes. Use the same joint orientation on
// adjacent rings for continuous bark, including through a leaning fork.
class Boles {
  constructor(){
    this.p=[];this.n=[];this.c=[];this.st=[];this.idx=[]
  }
  stem(points,origin,turn,scale,value,sides){
    const [x,y,z]=origin,[c,s]=turn
    const base=this.p.length/3
    const axial=new T.Vector3(),right=new T.Vector3(1,0,0),back=new T.Vector3()
    let length=0
    for(let j=0;j<points.length;j++){
      const [a,b,d,r]=points[j]
      const p=points[Math.max(0,j-1)],q=points[Math.min(points.length-1,j+1)]
      if(j)length+=Math.hypot(a-p[0],b-p[1],d-p[2])
      axial.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize()
      back.crossVectors(right,axial).normalize()
      right.crossVectors(axial,back).normalize()
      const shade=value*clamp(.69+.28*b,.55,1)*clamp(1.3-b*.089,.51,1)
      for(let i=0;i<=sides;i++){
        const t=i/sides,dx=Math.cos(t*6.2831853),dz=Math.sin(t*6.2831853)
        const nx=right.x*dx+back.x*dz,ny=right.y*dx+back.y*dz,nz=right.z*dx+back.z*dz
        const wx=a+nx*r,wz=d+nz*r
        this.p.push(x+(wx*c+wz*s)*scale,y+(b+ny*r)*scale,z+(wz*c-wx*s)*scale)
        this.c.push(shade,value>2?shade*1.46:shade,value>2?shade*.87:shade)
        this.n.push(nx*c+nz*s,ny,nz*c-nx*s)
        this.st.push(t*(sides>5?1.36:.48),length*.58)
        if(j&&i<sides){
          const v=base+j*(sides+1)+i,l=v-sides-1
          this.idx.push(v,l+1,l,v,v+1,l+1)
        }
      }
    }
  }
  build(parent){
    if(!this.idx.length)return
    const geo=new T.BufferGeometry()
    geo.addAttribute('position',new T.Float32BufferAttribute(this.p,3))
    geo.addAttribute('normal',new T.Float32BufferAttribute(this.n,3))
    geo.addAttribute('color',new T.Float32BufferAttribute(this.c,3))
    geo.addAttribute('uv',new T.Float32BufferAttribute(this.st,2))
    geo.addAttribute('uv2',geo.attributes.uv)
    geo.setIndex(this.idx)
    const mesh=new T.Mesh(geo,finish('wood'))
    mesh.name='wood'
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
  }
}
function treeTint(i,species,rand){
  const v=.72+rand()*.45
  return [v*(.72+rand()*.29),v*(.91+rand()*.21),v*(.71+rand()*.23)]
}
function crownCards(out,origin,species,turn,scale,tint){
  const [x,y,z]=origin,[c,s]=turn
  const [r,g,b]=tint
  for(const [id,a,h,d,u,v,w,i,j,k,value] of cutouts.trees[species].sprigs){
    // Crown normals follow the canopy volume, not the card boundaries.
    const nx=(a+i*.5)*.44,nz=(d+k*.5)*.44
    const ny=species>=6?.31:(h+j*.5-5.94)*.42
    const occlusion=Math.min(1,.35+.31*(nx*nx+ny*ny+nz*nz))
    const lit=value*occlusion
    out.grow(id,x+(c*a+s*d)*scale,y+h*scale,z+(c*d-s*a)*scale,
      (c*u+s*w)*scale,v*scale,(c*w-s*u)*scale,
      (c*i+s*k)*scale,j*scale,(c*k-s*i)*scale,
      c*nx+s*nz,ny,c*nz-s*nx,
      r*lit,g*lit,b*lit,.65,.52/scale)
  }
}
function treeElevation(out,x,y,z,species,angle,scale,tint){
  for(let i=0;i<2;i++){
    const r=angle+i*1.570796,dx=Math.cos(r),dz=-Math.sin(r)
    const w=12*scale
    out.grow(species+8*i,x,y-.35*scale,z,dx*w,0,dz*w,0,w,0,
             .09,.49,.07,tint[0],tint[1],tint[2],.45,.29/scale)
  }
}
// Develop a leaf along its midrib, curling downward under its own weight.
// The two wings have different pitch and twist as they leave the spine.
function frond(out,id,origin,angle,length,width,pitch,droop,twist,lit){
  const a=id%4*.25+.002,b=.75-Math.floor(id/4)*.25+.002
  const [x,y,z]=origin,c=Math.cos(angle),s=Math.sin(angle)
  const steps=7
  for(let j=0;j<=steps;j++){
    const t=j/steps,r=length*t*(Math.cos(pitch)+.07*t)
    const h=length*t*(Math.sin(pitch)-droop*t)
    const rise=Math.sin(pitch)-2*droop*t
    const twistAt=t*twist
    for(let k=-1;k<=1;k++){
      const u=width*.5*k
      const slope=twistAt-.31*k
      const i=out.p.length/3
      out.p.push(x+c*r-s*u,y+h+u*slope,z+s*r+c*u)
      out.st.push(a+(k+1)*.123,b+t*.246)
      out.n.push(-rise*c+slope*s,.75+.14*t,-rise*s-slope*c)
      const value=lit*(.52+.48*t)*(k===0?1:.87)
      out.c.push(value,value,value)
      if(j&&k>-1)out.idx.push(i-4,i-3,i-1,i-3,i,i-1)
    }
  }
}
function grove(origin,k,banana,wood,leaves,rand){
  const height=(banana?1.8+rand()*.54:7+rand()*3.9)
  const lean=(rand()-.5)*(banana?.84:2.12)
  const turn=rand()*6.28
  const points=[],segments=banana?6:15
  const r=banana?.14:.186
  for(let j=0;j<=segments;j++){
    const t=j/segments
    const trunk=lean*t*(1.52-.63*t)
    const thick=r*(1.07-.33*t+(j===0?.61:j===1?.13:0)+(j%2?.04:0))
    points.push([trunk,height*t-.156,.188*Math.sin(t*3.14),thick])
  }
  wood.stem(points,origin,[Math.cos(turn),Math.sin(turn)],k,banana?4.37:1.82,12)
  const x=origin[0]+points.at(-1)[0]*k*Math.cos(turn)
  const z=origin[2]-points.at(-1)[0]*k*Math.sin(turn)
  const n=banana?11:19
  for(let j=0;j<n;j++){
    const t=j/n
    const id=banana?6+Math.floor(rand()*5):j<2&&rand()<.56?5:Math.floor(rand()*5)
    const length=k*(banana?1.81+rand()*.93:3.17+rand()*1.86)
    const width=k*(banana?.872+rand()*.55:1.32+rand()*.81)
    const pitch=-.17+t*1.66+rand()*.147
    const droop=(banana?.42:.51)+rand()*.21-t*.36
    const head=[x,origin[1]+(height-.38+.31*t)*k,z]
    frond(leaves,id,head,turn+j*2.399+rand()*.26,length,width,pitch,droop,(rand()-.5)*1.27,.91+rand()*.46+.27*t)
  }
}
function woodland(parent,index,route,objects,height){
  const rand=seed(index*733+77)
  const crowns=new Sprigs(),trees=new Sprigs(),fronds=new Sprigs(),wood=new Boles()
  for(const o of objects){
    const {cx:x,cs:s,y,scale:k}=o,z=-s,site=[x,y,z]
    if(o.type==='palm')grove(site,k,false,wood,fronds,rand)
    if(o.type==='banana'){
      grove(site,k,true,wood,fronds,rand)
      for(let i=0;i<2;i++){
        const dx=rand()*.93-.45,dz=rand()*.88+.23
        grove([x+dx,height(x+dx,s+dz),z-dz],k*(.51+rand()*.37),true,wood,fronds,rand)
      }
    }
    if(o.type!=='tree')continue
    const a=rand()*6.28,species=Math.floor(rand()*6),tint=treeTint(route.sky,species,rand)
    if(Math.abs(x-bend(s))<44){
      const turn=[Math.cos(a),Math.sin(a)]
      cutouts.trees[species].stems.forEach((line,i)=>
        wood.stem(line,site,turn,k,species===5?1.31:.82,i?5:10))
      crownCards(crowns,site,species,turn,k,tint)
    }else treeElevation(trees,x,y,z,species,a,k,tint)
  }
  for(const side of [-1,1])for(let n=0;n<174;n++){
    const s=(index+rand())*84
    if(Terrain.spans(s,route.bridges)<12)continue
    const d=(route.sky===2?46:55)+rand()*191,x=bend(s)+side*d
    if(Terrain.basin(x,s,route)>.05)continue
    const gather=Terrain.noise(x*.027,s*.021)
    if(gather+rand()*.51<(route.sky===2?.54:.73))continue
    const species=Math.floor(rand()*6),tint=treeTint(route.sky,species,rand)
    treeElevation(trees,x,height(x,s)-.212,-s,species,rand()*6.28,.63+rand()*.91,
                  tint.map(v=>v*.83))
  }
  wood.build(parent)
  crowns.build(parent,'bough','crown')
  fronds.build(parent,'frond','fronds')
  trees.build(parent,'copse','forest',false)
}

function rice(parent,index,route,height,footprints){
  const rand=seed(9149+index*751+route.sky),out=new Sprigs()
  const n=presets[settings.quality].crops
  for(const side of [-1,1]){
    for(let j=0;j<134;j++){
      const s0=index*84+j*84/134
      if(Terrain.cutting(s0,side,route)||Terrain.town(s0,route)>.1||Terrain.spans(s0,route.bridges)<7)continue
      const soil=Terrain.noise(bend(s0)*.031,s0*.036)
      const id=soil<.24?15:soil<.48?11:soil<.7?12:soil<.76?13:14
      const base=12.27+Terrain.noise(side,s0*.036)*1.66
      for(let i=0;i<n;i++){
        const s=s0+rand()*.29,x=bend(s)+side*(base+i*.757+rand()*.26)
        if(footprints.some(o=>Math.sign(o.cx-bend(o.cs))===side&&Math.abs(o.cs-s)<o.w+.88&&Math.abs(x-bend(s))<Math.abs(o.cx-bend(o.cs))+o.l+.31))continue
        // Rice stands in shallow flood water but not out in the pond.
        if(Terrain.basin(x,s,route)>.42)continue
        const lush=Terrain.noise(x*.079,s*.11)
        const h=.47+.21*lush+rand()*.163,w=1.46+rand()*.61
        const angle=(rand()-.5)*1.12+side*.29
        const v=.73+rand()*.33
        out.grow(id,x,height(x,s)-.094,-s,w*Math.cos(angle),.018,w*Math.sin(angle),
                 .067*h,h,.079*h,.11,1,-.13,v,v,v,.37,.27)
      }
    }
  }
  out.build(parent,'crop','detail',false)
}
