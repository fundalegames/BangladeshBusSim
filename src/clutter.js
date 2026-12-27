'use strict'
// Roadside structures and loose debris. Solid pieces come from the site plan
// in terrain.js; everything small enough to drive over is placed here.
function compoundWall(model){
  const b=new Batch('plaster'),rand=seed(6011+model*97),broken=model>=100,style=model%12
  const paint=[0xc9bda2,0xa9b8a4,0xc7a27f,0xb9b3a6][style%4],h=broken?1.05:2.02
  if(broken){
    // A collapsed bay: ragged brickwork stepping down to a heap of rubble.
    b.use('brick')
    for(let i=0;i<9;i++){
      const y=.25+rand()*1.35
      b.box(0,y*.5-.45,-1.36+i*.34,.19,y+.9,.342,0xc08a70)
    }
    for(let i=0;i<22;i++)b.box((rand()-.5)*1.7,-.02+rand()*.2,(rand()-.5)*2.7,.24,.075,.115,0xb87c62,rand()*2,rand()*2,rand()*3)
  }else{
    b.box(0,h*.5-.35,0,.15,h+.7,3.06,paint)
    b.use('concrete').box(0,h+.05,0,.3,.1,3.08,0xb3aa97)
    if(style%3===0){
      const key='shop'+(style%12)
      sideSign(b,-.082,1.08,0,2.6,.66,key,-1);sideSign(b,.082,1.08,0,2.6,.66,key,1)
    }
  }
  b.use('concrete').box(0,.7,-1.5,.27,2.9,.27,0xa79f8d)
  b.box(0,2.2,-1.5,.35,.12,.35,0xb9b09c)
  if(!broken&&style%3===1){
    b.use('iron')
    for(const y of [2.3,2.5])b.bar([0,y,-1.52],[0,y,1.52],.009,0x6b5a4a,4)
    for(const z of [-.76,.76])b.bar([0,2.05,z],[.12,2.56,z],.017,0x6b5a4a,5)
  }
  return b
}
function tinShed(model){
  const b=new Batch('sheet'),rand=seed(733+model*41),wall=tinColours[(model*2+1)%6],roof=tinColours[(model+2)%6]
  const w=5.2,d=4,h=2.35
  b.use('concrete').box(0,-.25,0,w+.5,.7,d+.6,0x9c8c74)
  b.use('sheet')
  // Lapped sheets, each hung at its own slight angle.
  for(let i=0;i<7;i++){
    const x=-w/2+(i+.5)*w/7,tone=i%3===model?0x8d6a52:wall
    b.box(x,h/2+.05,-d/2,w/7+.05,h,.035,tone,(rand()-.5)*.035)
    if(i<2||i>4||model===2&&i===2)b.box(x,h/2+.05,d/2,w/7+.05,h,.035,tone,(rand()-.5)*.035)
  }
  for(const side of [-1,1])for(let i=0;i<5;i++)
    b.box(side*w/2,h/2+.05,-d/2+(i+.5)*d/5,.035,h,d/5+.05,i===model+1?0x7c7568:wall,0,(rand()-.5)*.03)
  for(const side of [-1,1])for(let i=0;i<6;i++)
    b.box(-w/2+(i+.5)*w/6,2.88,side*1.19,w/6+.09,.04,2.75,(i+model)%4?roof:0x9a7458,(rand()-.5)*.02,side*.35)
  b.use('iron').bar([-w/2-.2,3.36,0],[w/2+.2,3.36,0],.07,0x7d7468,8)
  b.use('timber')
  for(const x of [-w/2,-.95,.95,w/2])b.bar([x,-.1,d/2+.03],[x,2.45,d/2+.03],.055,0x8b6c4b,7)
  b.box(.1,1.02,d/2-.35,1.7,2,.06,0x4c3a29,0,0,.35)
  // Lean-to with firewood, a water drum and sacks.
  if(model!==1){
    b.use('sheet').box(-w/2-1,2.02,.2,2.15,.04,3.1,0x8a6b55,.2)
    b.use('timber')
    for(const z of [-1.1,1.5])b.bar([-w/2-1.9,-.2,z],[-w/2-1.9,1.86,z],.05,0x7a6146,7)
    for(let i=0;i<26;i++)b.bar([-w/2-.35-rand()*1.1,.13+Math.floor(i/7)*.15,-1.05],[-w/2-.35-rand()*1.1,.13+Math.floor(i/7)*.15,.15+rand()*.2],.06,0x73583c,5,.045)
  }
  b.use('iron').rings(w/2+.6,0,.9,[[-.1,.29],[.28,.3],[.3,.315],[.32,.3],[.58,.3],[.6,.315],[.62,.3],[.88,.29],[.88,0]],0x37617a,16)
  b.use('fabric')
  for(let i=0;i<4;i++)b.oval(w/2+.62+(i%2)*.5,.2+Math.floor(i/3)*.3,-.5-(i%3)*.52,.32,.2,.25,0xc9bb98,9)
  return b
}
function haystack(){
  const b=new Batch('fabric'),rand=seed(431)
  const girth=y=>y<.9?1.3+.12*Math.sin(y*2.4):1.42*Math.sqrt(Math.max(0,1-Math.pow((y-.9)/2.15,1.7)))
  const rings=[[-.3,1.2]]
  for(let i=0;i<=11;i++)rings.push([i*.275,Math.max(.03,girth(i*.275))])
  rings.push([3.05,0])
  b.rings(0,0,0,rings,0x9a7638,22)
  // Combed straw, hanging in overlapping courses from the pole.
  for(let i=0;i<620;i++){
    const a=rand()*6.283,y=.12+rand()*2.85,r=girth(y)+.015,low=Math.max(-.12,y-.35-rand()*.3),q=girth(Math.max(0,low))+.05+rand()*.09,c=a+(rand()-.5)*.24
    b.bar([Math.cos(a)*r,y,Math.sin(a)*r],[Math.cos(c)*q,low,Math.sin(c)*q],.013+.014*rand(),[0xcda658,0xb18a45,0x8d6b34,0xdab96f][i%4],3,.006)
  }
  b.use('timber').bar([0,2.6,0],[.06,3.7,.03],.045,0x80674a,6)
  return b
}
function roadBlock(model){
  const b=new Batch('concrete'),tone=model%2?0xb7ab95:0xa89f8d
  // New Jersey profile, swept along the road, with worn hazard stripes.
  const side=[[-.24,-.12],[-.24,.08],[-.12,.3],[-.085,.86],[.085,.86],[.12,.3],[.24,.08],[.24,-.12]]
  for(let j=0;j<8;j++){
    const z0=-1+j*.25,z1=z0+.25
    for(let i=0;i<7;i++){
      const [a,c]=side[i],[d,e]=side[i+1],stripe=model<3&&(i===2||i===4)
      b.quad([a,c,z0],[a,c,z1],[d,e,z1],[d,e,z0],stripe?(j%2?0xd19a35:0x2f2d29):tone)
    }
  }
  for(const z of [-1,1])for(let i=1;i<7;i++)b.tri([side[0][0],side[0][1],z],[...side[i],z],[...side[i+1]||side[7],z],tone)
  b.use('iron')
  for(const z of [-.5,.5])b.bar([-.05,.85,z],[.05,.97,z],.014,0x71503b,5)
  if(model===2)b.use('red').disc(0,.94,-.86,.06,.07,0xff5a20,1,10)
  return b
}
const litter=[
  // Tumbled bricks, broken concrete, tyres, planks, sacks, crates, rubbish.
  b=>{const r=seed(5);b.use('brick');for(let i=0;i<34;i++){const u=r()*r();b.box((r()-.5)*1.5,.04+(1-u)*.3*(1-Math.abs(r()-.5)),(r()-.5)*1.2,.24,.075,.115,0xb5775c,r()*.8,r()*3,r()*.7)}},
  b=>{const r=seed(17);b.use('concrete');for(let i=0;i<16;i++)b.box((r()-.5)*1.7,.05+r()*.14,(r()-.5)*1.4,.12+r()*.4,.09+r()*.16,.14+r()*.33,0xa39b8b,r(),r()*3,r());b.use('iron');for(let i=0;i<5;i++)b.bar([(r()-.5)*.8,.05,(r()-.5)*.8],[(r()-.5)*1.7,.3+r()*.5,(r()-.5)*1.6],.009,0x70452d,4)},
  b=>{b.use('tyre');for(let k=0;k<2;k++)for(let i=0;i<14;i++){const a=i/14*6.2832,c=a+6.2832/14,x=k*.24,y=.11+k*.2;b.bar([x+Math.cos(a)*.38,y,Math.sin(a)*.38],[x+Math.cos(c)*.38,y,Math.sin(c)*.38],.105,0x2b2a28,8)}},
  b=>{const r=seed(29);b.use('timber');for(let i=0;i<9;i++)b.box((r()-.5)*.5,.03+i*.035,(r()-.5)*.3,.14+r()*.08,.03,1.5+r()*1.2,0x9a7a56,0,(r()-.5)*.3)},
  b=>{const r=seed(37);b.use('fabric');for(let i=0;i<7;i++)b.oval((i%3-.9)*.55+r()*.1,.16+Math.floor(i/3)*.24,(r()-.5)*.5,.33,.17,.23,i%2?0xc7b894:0xaebfc0,9)},
  b=>{const r=seed(43);b.use('timber');for(let i=0;i<3;i++){const x=(i-1)*.62,y=i===1?.3:.17;for(let k=0;k<3;k++)for(const z of [-.2,.2])b.box(x,y-.13+k*.12,z,.52,.08,.02,0xa9845b,0,0,r()*.05);b.box(x,y-.16,0,.52,.02,.4,0x8b6b49)}},
  b=>{const r=seed(59);b.use('plastic');for(let i=0;i<26;i++){const x=(r()-.5)*2.6,z=(r()-.5)*2.1;if(i%3===0)b.bar([x,.035,z],[x+(r()-.5)*.22,.035,z+(r()-.5)*.22],.033,[0x7fa9a0,0xa9b4b0,0x4e7a56][i%4%3],6);else b.oval(x,.03,z,.05+r()*.1,.03+r()*.03,.05+r()*.08,[0xb7b2a6,0x7e3e33,0x3e5878,0xc9a24a][i%4],5)}}
]
function roadside(parent,index,route,objects,height){
  const solid=[],loose=[]
  const build={wall:compoundWall,shed:tinShed,stack:haystack,barrier:roadBlock}
  for(const o of objects){
    if(!build[o.type])continue
    const a=-o.heading,tint=.82+.3*Terrain.noise(o.cx*.31,o.cs*.27)
    solid.push([template(o.type+o.model,()=>build[o.type](o.model)),
      {x:o.cx,y:o.y,z:-o.cs,c:Math.cos(a),s:Math.sin(a),k:o.scale,tint}])
  }
  // Rubbish gathers along the kerbs of markets, rubble by the broken verges.
  const rand=seed(index*2393+route.sky*617+31),count=Math.round(34*presets[settings.quality].foliage)
  for(const side of [-1,1])for(let i=0;i<count;i++){
    const s=(index+rand())*84,pick=rand(),d=8.95+Math.pow(rand(),1.6)*7,a=rand()*6.28,k=.55+rand()*.55
    const town=Terrain.town(s,route),x=bend(s)+side*d
    if(Terrain.spans(s,route.bridges)<14||s<16||Terrain.cutting(s,side,route)&&d>13.6)continue
    if(Terrain.noise(s*.11+side*9,3.3)<(town>.4?.46:.66))continue
    if(Terrain.basin(x,s,route)>.05||objects.some(o=>Math.hypot(o.cx-x,o.cs-s)<Math.max(o.w,o.l)+.75))continue
    const model=town>.4?[6,6,5,4,6,2,3][Math.floor(pick*7)]:[1,0,6,1,3,2,6][Math.floor(pick*7)]
    loose.push([template('litter'+model,()=>{const b=new Batch('brick');litter[model](b);return b}),
      {x,y:height(x,s)-.02,z:-s,c:Math.cos(a),s:Math.sin(a),k,tint:.75+.4*rand()}])
  }
  merge(parent,solid,'structures')
  merge(parent,loose,'detail')
}
