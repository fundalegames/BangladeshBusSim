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
    for(let s=from+11;s<to;s+=28){
      if(spans(s,r.bridges)>0)add('pole',1,s,10.211,.136,.136,Math.floor(rand()*6))
    }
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
  return {ease,noise,cutting,spans,crossing,town,shore,elevation,columns,sample,sites,railAt}
})()
if(typeof module!=='undefined')module.exports=Terrain
