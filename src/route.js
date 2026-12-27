'use strict'
// The physics site plan also locates the visible guardrails, uprights and
// bridge parapets. Local roadside models face +Z before the bend is applied.
function guardRail(){
  const b=new Batch('iron')
  for(const z of [-2.87,0]){
    b.box(0,.269,z,.133,1.12,.156,0x9d9b8e)
    b.box(.021,.58,z,.199,.259,.216,0x7b807b)
    for(const side of [-1,1])b.disc(.15*side,.631,z,.028,.03,0x84827b,0,8)
  }
  for(const side of [-1,1]){
    let prior
    for(const [y,x] of [[.353,.061],[.384,.137],[.451,.138],[.551,.093],[.635,.153],[.706,.153],[.754,.086]]){
      if(prior)b.quad([prior[0],prior[1],-3.08],[prior[0],prior[1],3.08],[x*side,y,3.08],[x*side,y,-3.08],0xc9c8bf)
      prior=[x*side,y]
    }
  }
  return b
}
function parapet(){
  const b=new Batch('concrete')
  for(let j=0;j<6;j++)b.box(0,.186,j-2.5,.47,.427,1.016,j%2?0xf4b828:0x363934)
  for(const z of [-2.81,-.806,1.198]){
    b.box(0,.769,z,.256,.889,.286,0xf0e7cd)
    b.box(0,.393,z,.326,.266,.359,0xc3b99d)
    b.box(0,1.168,z,.334,.176,.355,0xdad3ba)
  }
  for(const y of [.739,1.228])b.box(0,y,0,.218,.156,6.081,0xf8f2dc)
  b.use('iron').bar([0,1.327,-3.047],[0,1.327,3.047],.051,0x777f82,10)
  return b
}
function streetLamp(){
  const b=new Batch('iron')
  b.bar([0,0,0],[0,7.59,0],.118,0xb8b7b0,12,.063)
  b.bar([0,7.59,0],[.29,7.99,0],.063,0xb8b7b0,10,.058)
  b.bar([.29,7.99,0],[1.719,8.193,0],.058,0xb8b7b0,10,.042)
  b.bevel(1.691,8.177,0,.848,.133,.274,.052,0x596067)
  b.use('sodium').bevel(1.741,8.121,0,.651,.098,.236,.042,0xffa552)
  b.use('concrete').box(0,.286,0,.376,.711,.4,0xa9a592)
  return b
}
// A lamp arm bolted to the electric pole, reaching over the carriageway.
function lampArm(){
  const b=new Batch('iron')
  b.bar([-.08,6.9,0],[-1.72,7.42,0],.036,0x8f8d84,8)
  b.bar([-.08,6.2,0],[-.95,7.17,0],.022,0x8f8d84,7)
  b.bevel(-1.98,7.43,0,.66,.12,.25,.05,0x6a6c69)
  b.use('sodium').bevel(-2.02,7.375,0,.5,.07,.2,.03,0xffa552)
  return b
}
function utility(){
  const b=new Batch('concrete')
  b.rings(0,0,0,[[-.72,.161],[.46,.155],[8.548,.092],[8.67,.087],[8.69,0]],0xaba99f,13)
  for(let i=0;i<5;i++)b.disc(0,.248+i*.218,0,.173-.002*i,.216,i%2?0xe3ce99:0x353937,1,12)
  b.use('iron')
  for(const y of [6.238,8.191]){
    b.box(0,y,0,2.14,.108,.109,0x565e5c)
    for(const k of [-1,1]){
      b.bar([k*.094,y-.613,0],[k*.93,y,0],.033,0x655043,7)
      for(const x of [k*.451,k*.973]){
        b.disc(x,y+.126,0,.047,.227,0x464a43,1,9)
        for(const h of [.127,.204,.263])b.disc(x,y+h,0,.082,.04,0x685744,1,10)
      }
    }
  }
  b.use('plastic').box(-.163,2.351,0,.117,.591,.342,0x868776)
  b.box(-.226,2.417,0,.017,.176,.198,0x252e2b)
  return b
}
function powerLines(b,o,r){
  const s=o.cs,end=s+28
  if(Terrain.spans(end,r.bridges)<=0)return
  const first=point(s,10.211,0),last=point(end,10.211,0)
  const r0=Terrain.sample(first[0],s,r),r1=Terrain.sample(last[0],end,r)
  const sway=.39*Terrain.noise(s*.53,27)
  b.use('plastic')
  for(const [x,h,slack] of [[-.973,8.469,.81],[.451,8.469,.81],[.973,8.469,.76],
                            [-.973,6.503,1.137],[-.451,6.503,1.064],[.973,6.503,.939]]){
    let previous
    for(let i=0;i<=9;i++){
      const t=i/9,u=4*t*(1-t)
      const p=[first[0]+x+t*(last[0]-first[0])+u*.12,
        h+(1-t)*r0+t*r1-u*(slack+sway),-s-t*28]
      if(i)b.bar(previous,p,h>7?.014:.019,0x282521,5)
      previous=p
    }
  }
  if(o.model===0){
    const x=o.cx+.371
    b.use('iron').disc(x,4.624+r0,-s,.296,1.008,0x8c948e,1,16)
    for(let j=0;j<7;j++)b.disc(x,4.222+r0+j*.147,-s,.318,.043,0x656d6c,1,16)
    for(const k of [-1,1])b.bar([x,5.137+r0,-s+k*.159],[x+k*.43,6.41+r0,-s],.025,0x372e26,7)
  }
}
function board(o){
  const b=new Batch('iron'),w=3.786,h=1.578
  b.bar([0,-.58,-.179],[0,3.997,-.179],.093,0xa9afa5,14)
  b.bevel(0,3.36,0,w+.094,h+.094,.134,.107,0x8d9990)
  for(const y of [2.842,3.819]){
    b.box(0,y,-.088,w-.042,.126,.094,0x78827e)
    b.box(0,y,-.176,.238,.192,.126,0x8b8e88)
  }
  for(const k of [-1,1])b.bar([0,2.017,0],[k*1.212,2.577,0],.041,0x969d98,8)
  storefront(b,0,3.362,.07,w,h,o.model)
  const m=b.build()
  m.position.set(o.cx,o.y,-o.cs+.179)
  m.rotation.y=-o.heading+.129
  return m
}
function finishArch(root,s){
  const b=new Batch('iron')
  for(const side of [-1,1]){
    const x=side*8.94
    b.use('concrete').box(x,.284,0,.712,.886,.771,0xb4ad97)
    for(const z of [-.244,.244])b.use('iron').bar([x,.518,z],[x,7.467,z],.116,0xa2a699,13)
    b.bar([x,4.55,0],[x-side*1.52,6.066,0],.083,0x717d76,10)
    for(let j=0;j<7;j++)b.box(x,.788+j*.67,0,.11,.088,.526,0x6b766e)
  }
  b.use('iron')
  for(const z of [-.242,.242])for(const y of [6.04,7.457])b.bar([-9.077,y,z],[9.077,y,z],.08,0xc5c4b1,12)
  for(let i=0;i<20;i++){
    b.bar([-8.944+.893*i,6.07,-.218],[-8.944+.893*(i+1),7.41,-.218],.052,0x9ba095,8)
    for(let j=0;j<2;j++)b.use('plastic').box(-8.51+.896*i,6.388+j*.718,.284,.9,.73,.098,(i+j)%2?0xf7f0da:0x1e2928)
  }
  b.use('iron').bevel(0,6.738,.331,5.426,2.131,.17,.13,0x273f38)
  storefront(b,0,6.74,.431,5.337,2.032,'finish')
  for(let i=0;i<34;i++)for(let j=0;j<2;j++){
    b.use('mark').quad([-7.65+i*.45,-.004,j*.45],[-7.2+i*.45,-.004,j*.45],
      [-7.2+i*.45,-.004,(j+1)*.45],[-7.65+i*.45,-.004,(j+1)*.45],(i+j)%2?0xeceada:0x282a27)
  }
  const arch=b.build()
  arch.position.set(...point(s,0,0));arch.rotation.y=yaw(s)
  root.add(arch)
}
function arrowBoard(k){
  const b=new Batch('iron')
  b.bar([0,-.21,-.13],[0,2.158,-.13],.061,0x9c9c92,10)
  b.bevel(0,1.774,0,.96,1.147,.079,.068,0x4c4a42)
  b.use('mark').bevel(0,1.774,.043,.892,1.079,.025,.035,0xffc134)
  for(const j of [-1,1]){
    const q=(x,y)=>[k*x,1.774+j*y,.061]
    b.quad(q(-.089,.445),q(-.364,.445),q(.044,0),q(.338,0),0x212018)
  }
  for(const y of [1.34,2.208])b.use('iron').disc(k*.288,y,.065,.021,.014,0xc6ba9d,2,8)
  return b
}
function retainingWall(b,side,s,route){
  const h=t=>Terrain.cutting(t,side,route)
  const a=h(s),c=h(s+3)
  if(!(a||c))return
  const p=(t,x,y)=>point(t,side*x,y)
  const upper=p(s,14.75,a-.287),end=p(s+3,14.75,c-.287)
  b.use('stone').quad(p(s,14.436,-.994),p(s+3,14.436,-.994),end,upper,0xc2a37c)
  b.use('concrete')
  b.quad(upper,end,p(s+3,15.087,c-.287),p(s,15.087,a-.287),0xaba28d)
  b.bar(upper,end,.13,0xc7b596,8)
  if(s%6===0){
    b.bar(p(s,14.397,-.961),p(s,14.69,a-.236),.174,0x978972,10,.138)
    if(a>1.65)b.use('plastic').bar(p(s,14.14,.421),p(s,14.74,.47),.076,0x534638,10)
  }
}
function infrastructure(root,index,route,objects){
  const sections={guard:[],parapet:[],pole:[],lamp:[],arm:[]}
  const b=new Batch('iron')
  for(const o of objects){
    if(o.type==='chevron')
      copies(root,template('arrow'+o.side,()=>arrowBoard(-o.side)),[[o.cx,o.y,-o.cs,-o.heading-o.side*.18]])
    if(o.type==='sign')root.add(board(o))
    if(o.type==='pole')powerLines(b,o,route)
    if(o.type==='pole'&&Terrain.town(o.cs,route)>.45){
      sections.arm.push([o.cx,o.y,-o.cs])
      addLamp(root,o.cx-2.02,o.y+7.2,-o.cs,13)
    }
    if(o.type==='lamp')addLamp(root,o.cx+1.74,o.y+7.95,-o.cs,13)
    if(!sections[o.type])continue
    const pole=o.type==='pole'
    const length=o.type==='guard'||o.type==='parapet'?o.l/3.02:1
    sections[o.type].push([o.cx,pole?o.y:0,-o.cs,pole?0:-o.heading,length])
    if(o.type==='parapet'&&o.side===-1&&o.cs%42===3){
      sections.lamp.push([o.cx-.23,0,-o.cs,-o.heading])
      addLamp(root,o.cx+1.51,7.95,-o.cs,13)
    }
  }
  const from=index*84,to=from+84
  if(route.length>=from&&route.length<to)finishArch(root,route.length)
  for(const [name,build] of Object.entries({guard:guardRail,parapet,pole:utility,lamp:streetLamp,arm:lampArm})){
    if(sections[name].length)copies(root,template(name,build),sections[name])
  }
  if(route.cuts)for(const side of [-1,1])for(let s=from;s<to;s+=3)retainingWall(b,side,s,route)
  // Raised kerb and open storm drains outside the market frontage.
  for(const side of [-1,1])for(let s=from+1.5;s<to;s+=3){
    if(Terrain.town(s,route)<.49)continue
    const d=side*8.663,a=yaw(s)
    b.use('concrete').box(...point(s,d,.015),.249,.253,3.126,
      Math.floor(s/3)%2?0xd7ceaf:0x4a4840,0,0,a)
    b.use('concrete').box(...point(s,d+.544*side,-.034),.84,.173,3.083,0xb9aa95,0,0,a)
    if(Math.floor(s/3)%3!==0)continue
    b.use('iron').box(...point(s,d+.566*side,.057),.48,.023,.636,0x383937,0,0,a)
    for(let i=-3;i<=3;i++)b.box(...point(s+i*.081,d+.566*side,.076),.44,.022,.028,0x666861,0,0,a)
  }
  root.add(b.build())
}
