'use strict'
// The embankment and landform use global rows. Both sides of a stream seam
// therefore share exactly the same positions, heights and surface normals.
const Terrain=(()=>{
  const {clamp,seed,centre,heading,edge}=typeof module!=='undefined'?require('./road.js'):Road
  function hash(x,z){
    let a=Math.imul(x,374761393)+Math.imul(z,668265263)
    a=Math.imul(a^(a>>>13),1274126177)
    return ((a^(a>>>16))>>>0)/4294967296
  }
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
  function noise(x,z){
    const i=Math.floor(x),j=Math.floor(z),u=ease(x-i),v=ease(z-j)
    return (1-v)*(hash(i,j)*(1-u)+hash(i+1,j)*u)+v*(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)
  }
  const spans=(s,intervals)=>{
    let d=Infinity
    for(const [a,b] of intervals)d=Math.min(d,Math.max(a-s,s-b))
    return d
  }
  const crossing=(s,r)=>spans(s,r.bridges)<=0
  const town=(s,r)=>1-ease((spans(s,r.towns)+9)/29)
  const shore=(x,s,r)=>spans(s,r.bridges)+10+
    ease(Math.abs(x-centre(s,r.sky))/50)*(noise(x*.044,s*.014)*19-9)
  function cutting(s,side,r){
    if(!r.cuts)return 0
    for(const [a,b,k] of r.cuts){
      if(k===side&&s>a&&s<b)return ease(Math.min(b-s,s-a)/23)*(2.457+1.28*noise(side*33,s/39))
    }
    return 0
  }
  // Standing water beside the road. Ponds, canals and flooded fields lie in
  // basins cut below the water table, away from towns, cuttings and rivers.
  const table=-1.06
  // A river keeps company with the road through each long gap between towns,
  // on the side that has no cutting. Returns the [start, end, side] list.
  const courses=new Map()
  function rivers(r){
    if(courses.has(r))return courses.get(r)
    const list=[],stops=[...r.towns,...r.bridges].sort((a,b)=>a[0]-b[0])
    for(let i=1;i<stops.length;i++){
      const a=stops[i-1][1],b=stops[i][0]
      if(b-a<240)continue
      const cut=(r.cuts||[]).find(c=>c[1]>a&&c[0]<b)
      list.push([a,b,cut?-cut[2]:(list.length+r.sky)%2?1:-1])
    }
    courses.set(r,list)
    return list
  }
  function basin(x,s,r){
    const offset=x-centre(s,r.sky),d=Math.abs(offset)
    if(d<12.6||d>104||s<70)return 0
    const side=offset<0?-1:1
    const river=rivers(r).some(([a,b,k])=>k===side&&s>a&&s<b)
    const open=river?1:ease((noise(s*.0068+side*31.7+r.sky*13,5.3+side*2)-.3)/.13)
    if(!open)return 0
    const cuts=r.cuts?ease((spans(s,r.cuts.filter(c=>c[2]===side))-3)/14):1
    const free=ease((spans(s,r.towns)-5)/17)*ease((spans(s,r.bridges)-46)/30)*ease((s-74)/30)*ease((r.length-s-50)/40)*cuts
    if(!free)return 0
    const wander=5*(noise(x*.07,s*.07)-.5),lake=noise(s*.0093+40,side*3)
    const near=13+2.4*noise(s*.051,side*7),far=(r.sky===2?37:river?98:Math.min(96,near+10+lake*lake*105))+wander
    return open*free*ease((d-near)/3.4)*ease((far-d)/6.5)
  }
  // Bank height, fertile silt and the flatter apron occupied by shops.
  function elevation(x,s,r){
    const d=Math.abs(x-centre(s,r.sky)),side=d-edge
    const water=shore(x,s,r)
    if(water<0)return -6.33
    const wave=noise(x/34,s/29)
    const crest=ease((side-1.1)/2.1),flat=town(s,r)*(1-ease((d-34)/27))
    let y=-.102-(.43+.39*wave)*crest*(1-flat)
    if(d>22)y+=(1-flat)*ease((d-22)/28)*(.24*noise(x/21,s*.049)-.12)
    y-=.31*ease((side-.96)/.73)*(1-ease((side-1.89)/.98))*(1-flat)
    if(d>52){
      const hills=ease((d-52)/112)*(noise(x/83,s/121)*6.4+1.71*noise(x/24,s/46))
      y+=hills*(1-ease((d-237)/69))
    }
    if(r.cuts&&d>14.5&&d<95){
      const cut=cutting(s,x<centre(s,r.sky)?-1:1,r)
      y+=cut*ease((d-14.51)/.4)*(1-ease((d-42)/53))
    }
    if(r.sky===2&&d>39){
      // The road skirts alternating spurs of red earth. Keep the shop strip
      // flat and lower the ridges gradually into the river valleys.
      const side=x<centre(s,r.sky)?-1:1
      const spur=noise(side*19,s/164)
      const fault=noise(x/42,s/66)
      const skirt=ease((d-39)/(37+64*(1-spur)))
      const crest=ease((d-69)/113)
      const outcrop=(.4+1.21*spur)*skirt*(.4+fault*.75)
      y+=ease(water/95)*outcrop*(15+crest*(27+noise(x/93,s/116)*31))*(1-ease((d-190)/116))
    }
    const pond=basin(x,s,r)
    if(pond)y+=(-2.02+.34*wave-y)*pond
    return y-(y+6.33)*(1-ease(water/12))
  }
  const distances=[0,7.6,8.6,9,9.45,9.76,10.35,11,12.5,14,14.51,14.93,16,19,23,28,34,42,51,62,76,92,111,137,172,211,254,306]
  const columns=[...distances.slice(1).reverse().map(n=>-n),...distances]
  function sample(x,s,r){
    const z=Math.floor(s/3)*3,t=(s-z)/3
    const d=x-(1-t)*centre(z,r.sky)-t*centre(z+3,r.sky)
    let i=1
    while(i<columns.length-1&&columns[i]<d)i++
    const a=columns[i-1],b=columns[i],u=clamp((d-a)/(b-a),0,1)
    const h=(off,row)=>elevation(centre(row,r.sky)+off,row,r)
    return u+t<=1?h(a,z)*(1-u-t)+h(b,z)*u+h(a,z+3)*t:
      h(a,z+3)*(1-u)+h(b,z)*(1-t)+h(b,z+3)*(t+u-1)
  }
  function railAt(s,r){
    if(spans(s,r.bridges)<28)return true
    if(town(s,r)>.08||s<90)return false
    return Math.floor((s+34)/126)%4===2
  }
  function sites(index,r){
    const rand=seed(index*2687+532+r.sky*591),from=index*84,to=from+84
    const list=[]
    function add(type,side,s,d,w,l,model=0,scale=1,turn=0){
      const x=centre(s,r.sky)+side*d,a=heading(s,r.sky)+turn
      const y=sample(x,s,r)
      const broad=['block','stall','shed','stack','wall'].includes(type)
      if((broad||type==='tree'||type==='palm'||type==='banana')&&
         (basin(x,s,r)>.1||broad&&[-7,7].some(k=>basin(x+k,s,r)>.1||basin(x,s+k,r)>.1)))return
      list.push({type,side,model,scale,y,cx:x,cs:s,heading:a,w:w*scale,l:l*scale,
        id:'s'+index+'.'+list.length,im:0,ii:0,vx:0,vs:0,omega:0})
    }
    for(const side of [-1,1]){
      for(let s=from+3;s<to;s+=6){
        const delta=heading(s+6,r.sky)-heading(s-6,r.sky)
        if(r.sky&&s%18===3&&delta*side<-.032&&!crossing(s,r)&&town(s,r)<.1&&
           !r.signs.some(([p])=>Math.abs(p-s)<11))add('chevron',side,s,9.57,.061,.056)
        const cut=cutting(s,side,r)
        if(cut>.52)add('bank',side,s,14.696,.26,3.03/Math.cos(heading(s,r.sky)))
        if(railAt(s,r))add(crossing(s,r)?'parapet':'guard',side,s,8.46,.174,3.02*Math.hypot(1,centre(s+1,r.sky)-centre(s,r.sky)))
      }
      for(let j=0;j<6;j++){
        const s=from+7+j*14+(rand()-.5)*2.9
        const market=town(s,r),rural=market<.45
        if(spans(s,r.bridges)<12)continue
        if(cutting(s,side,r)>0){
          add('tree',side,s,19+rand()*6,.275,.275,0,.78+rand()*.66)
          if(rand()<.62)add('banana',side,s+3.58,17.19+rand()*2,.27,.27,0,.9+rand()*.39)
          if(rand()<.72)add('tree',side,s-4,34+rand()*7,.22,.22,0,.78+rand()*.81)
          continue
        }
        const scale=.89+rand()*.19
        const turn=Math.PI*.5*side
        // Constrain near properties to one lot each, leaving a shoulder and
        // a strip for utility poles. Keep the starting camera unobstructed.
        const stop=side===-1&&(index===0&&j===1||index===9&&j===3||index===20&&j===2)
        if(!rural||stop){
          const kind=stop||rand()<(r.sky===2?.21:.29)?'stall':'block'
          if(kind==='stall')add(kind,side,s,13.77+rand()*.78,3.09,2.21,Math.floor(rand()*6),scale,turn)
          else add(kind,side,s,16.61+rand()*2.66,5.59,4.42,Math.floor(rand()*9),scale,turn)
          if(rand()<(r.sky===2?.81:.66))add('block',side,s+2,32.7+rand()*3,5.59,4.42,Math.floor(rand()*9),.84+rand()*.28,turn+.05)
          if(rand()<.53)add('palm',side,s-5.94,12.38,.164,.164,0,.68+rand()*.53)
        }else{
          // Leave room for the orbiting menu camera on the near verge.
          if(index===0&&j===0&&side<0){
            add('palm',side,s-3,18.35,.213,.213,0,.96)
            continue
          }
          const first=index===0&&j===0
          const near=rand()
          if(first||near<.48)add('palm',side,s,12.28+rand()*3.6,.213,.213,0,.69+rand()*.62)
          else if(near<.72)add('tree',side,s,14.68+rand()*3.6,.288,.288,0,.74+rand()*.63)
          else if(near<.81)add('banana',side,s,12.95+rand()*3,.26,.26,0,.77+rand()*.49)
          if(rand()<.53)add('banana',side,s+4.66,11.77+rand()*2.9,.26,.26,0,.62+rand()*.51)
          if(rand()<(r.sky===1?.088:.19))add('block',side,s+1,33+rand()*6,5.59,4.42,Math.floor(rand()*4),scale,turn+rand()*.44)
          else if(rand()<.62)add('tree',side,s-2,27+rand()*13,.21,.21,0,.7+rand()*.69)
        }
        if(rand()<.65)add('tree',side,s+2,44+rand()*23,.22,.22,0,.76+rand()*.84)
      }
    }
    // Areca and coconut palms line the far bank and the nearer bunds.
    const shoreline=seed(index*911+r.sky*77+3)
    for(const side of [-1,1])for(let s=from+4;s<to;s+=6.5){
      const pick=shoreline(),scale=.5+.55*shoreline(),nudge=shoreline()*4
      const at=d=>basin(centre(s,r.sky)+side*d,s,r)
      if(at(19)<.6)continue
      if(pick<.3)add('palm',side,s,11.9+nudge*.22,.16,.16,0,scale)
      let d=22
      while(d<104&&at(d)>.02)d+=3
      if(pick>.25)add(pick>.86?'tree':pick>.76?'banana':'palm',side,s,d+1+nudge,.18,.18,0,scale+.14)
    }
    for(let s=from+11;s<to;s+=28){
      if(spans(s,r.bridges)>0)add('pole',1,s,10.211,.136,.136,Math.floor(rand()*6))
    }
    // Compound walls, tin sheds, haystacks, broken road barriers and market
    // lamps. They use their own seed, so the planting above never moves.
    const spare=seed(index*1307+r.sky*431+9)
    const clear=(side,s,d,room)=>{
      const x=centre(s,r.sky)+side*d
      return list.every(o=>Math.hypot(o.cs-s,o.cx-x)>room+Math.max(o.w,o.l))
    }
    for(const side of [-1,1]){
      const at=from+6+spare()*18,pick=spare(),count=4+Math.floor(spare()*6),style=Math.floor(spare()*12)
      const usable=(s,d)=>s>95&&s<r.length-20&&town(s,r)<.1&&spans(s,r.bridges)>34&&!cutting(s,side,r)&&
        basin(centre(s,r.sky)+side*d,s,r)<.02
      if(pick<.34)for(let i=0;i<count;i++){
        const s=at+i*3.04,gap=spare()
        if(gap>.13&&s<to&&usable(s,19.6)&&clear(side,s,19.6,.5))
          add('wall',side,s,19.6,.11,1.52,style+(gap<.24?100:0))
      }else if(pick<.8){
        for(let k=0;k<9;k++){
          const s=from+4+(k*31+style*7)%76,d=16.8+spare()*8
          if(!usable(s,d)||!clear(side,s,d,1.6))continue
          add('shed',side,s,d,2.7,2.1,style%3,.9+spare()*.25,Math.PI*.5*side+spare()*.5-.25)
          break
        }
      }
      if(spare()<.55)for(let k=0;k<7;k++){
        const s=from+3+spare()*78,d=15.5+spare()*10
        if(!usable(s,d)||!clear(side,s,d,1.1))continue
        add('stack',side,s,d,1.35,1.35,0,.8+spare()*.4)
        break
      }
      const run=from+spare()*50,blocks=3+Math.floor(spare()*5)
      if(spare()<.3)for(let i=0;i<blocks;i++){
        const s=run+i*2.3,tilt=(spare()-.5)*.16
        if(s<to&&s>150&&usable(s,9.4)&&!railAt(s,r)&&!r.signs.some(([p])=>Math.abs(p-s)<14)&&clear(side,s,9.4,.35))
          add('barrier',side,s,9.4+spare()*.12,.19,1,Math.floor(spare()*4),1,tilt)
      }
    }
    for(let s=from+25;s<to;s+=28)
      if(town(s,r)>.45&&spans(s,r.bridges)>16&&clear(-1,s,10.2,.25))add('lamp',-1,s,10.2,.13,.13)
    for(const [s,which] of r.signs)if(s>=from&&s<to)add('sign',-1,s,10.64,.109,.109,which)
    if(r.length>=from&&r.length<to)for(const side of [-1,1])add('finish',side,r.length,8.94,.157,.188)
    // Stagger finishes within a block, even across the back row.
    let last=-1
    for(const site of list)if(site.type==='block'){
      if(site.model===last)site.model=(site.model+4)%9
      last=site.model
    }
    return list
  }
  return {ease,noise,cutting,spans,crossing,town,shore,elevation,columns,sample,basin,rivers,table,sites,railAt}
})()
if(typeof module!=='undefined')module.exports=Terrain
