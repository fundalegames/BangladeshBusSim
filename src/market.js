'use strict'
const signs=street.rects
function storefront(b,x,y,z,w,h,key,tint=0xffffff){
  const a=w/2,v=h/2
  b.decal([x-a,y+v,z],[x-a,y-v,z],[x+a,y-v,z],[x+a,y+v,z],signs[key],tint,'shops')
}
function sideSign(b,x,y,z,w,h,key,side=1){
  const a=w*side/2,v=h/2
  b.decal([x,y+v,z+a],[x,y-v,z+a],[x,y-v,z-a],[x,y+v,z-a],signs[key],0xffffff,'shops')
}
const streetColours=[0xc4a988,0xaac0a8,0xddaa83,0xdeb567,0x8eadae,0xcfc2b3,0x839fa8,0xdbaf9d,0xd4c487]
const tinColours=[0x718781,0x997361,0x507b74,0x908c81,0xa75f49,0x5e747b]

function awning(b,x,y,z,w,length,model){
  const left=x-w*.5,right=x+w*.5
  const rect=signs['awning'+model%4]
  const drop=.24*length
  const end=z+length
  b.decal([left,y,z],[left,y-drop,end],[right,y-drop,end],[right,y,z],rect,0xffffff,'shops')
  const cut=[rect[0],rect[3]-37,rect[2],rect[3]]
  b.decal([left,y-drop,end],[left,y-drop-.165,end],[right,y-drop-.165,end],[right,y-drop,end],cut,0xffffff,'shops')
  b.use('metal')
  for(const edge of [left+.056,right-.056]){
    b.bar([edge,y,z],[edge,y-drop,end],.027,0x484e4b,7)
    b.bar([edge,y-.707,z],[edge,y-drop,end-.173],.023,0x454941,7)
  }
  b.box(x,y-drop,end-.021,w,.059,.056,0x373734)
}
function teaStall(model){
  const b=new Batch('timber'),rand=seed(14049+model)
  const wood=0xd1a780,bar=0x534c40,roof=tinColours[model],light=0xefe4bd
  // Raised plinth, open counter, weatherboards and stocked display shelves.
  b.use('concrete').box(0,-.177,0,6.153,.748,4.42,0xbba891)
  b.box(0,.031,2.416,5.641,.245,.512,0xac957d)
  b.use('timber').box(0,1.559,-1.893,5.98,2.976,.095,wood)
  for(const side of [-1,1]){
    b.box(2.918*side,1.474,-.783,.096,2.954,2.247,wood)
    b.box(2.921*side,.641,1.071,.13,.951,1.998,wood)
    for(const z of [-1.935,-.237,1.859])b.bar([side*2.937,-.263,z],[side*2.937,3.237,z],.085,wood,9,.071)
    b.bar([side*2.937,1.23,1.864],[side*2.937,2.87,.008],.053,wood,8)
    sideSign(b,side*2.973,2.119,-.728,2.099,.651,'shop'+model,side)
    b.box(side*1.338,1.793,-1.63,2.621,2.343,.397,bar)
    storefront(b,side*1.338,1.816,-1.42,2.47,2.136,'stock'+(side>0?1:0))
    for(let i=0;i<5;i++)b.box(side*1.338,.707+.445*i,-1.369,2.573,.051,.211,0x8d6348)
  }
  const top=model%2?0x326e56:0x90523a
  b.use('timber').box(-.448,.69,1.315,4.884,1.061,.776,top)
  b.box(-.448,1.233,1.308,5.077,.104,1.009,wood)
  for(let i=0;i<14;i++)b.box(i*.335-2.687,.682,1.714,.045,.965,.029,wood)
  b.box(-.372,2.926,1.807,5.024,.127,.132,bar)
  for(const x of [-1.963,.001,1.902])b.bar([x,2.874,1.836],[x,3.889,.128],.061,wood,8)
  // Corrugated sheets and folded ridge flashing.
  for(const side of [-1,1]){
    b.use('sheet').box(0,3.458,side*1.189,6.52,.091,2.64,roof,0,side*.349)
    b.use('metal').box(0,3.023,side*2.42,6.52,.118,.08,0x615b50)
  }
  b.bar([-3.307,3.924,0],[3.307,3.924,0],.086,0x9f9481,10)
  if(model===1||model===4){
    b.use('sheet').bar([1.704,1.421,-.891],[1.704,4.016,-.891],.135,0x564338,14)
    b.use('metal').disc(1.704,3.977,-.891,.177,.118,0x5a564f,1,14)
  }
  b.use('plastic').bevel(0,2.909,2.556,5.642,.992,.102,.039,bar)
  storefront(b,0,2.905,2.624,5.561,.921,'shop'+model)
  if(model%3!==2)awning(b,0,2.397,2.487,5.917,.92,model)
  // Tea tins, stepped rims, trays and baskets of mangoes and limes.
  for(let i=0;i<5;i++){
    const x=-2.632+i*.268,h=1.591+rand()*.153
    b.use('metal').rings(x,0,1.257,[[1.281,.092],[1.32,.115],[h,.115],[h+.034,.089],[h+.034,0]],light,10)
    b.use('plastic').disc(x,h+.061,1.257,.104,.069,i%2?0x9b3221:0x24504e,1,10)
    b.disc(x,h-.179,1.257,.119,.105,i%3?0xc14423:0xf2b33c,1,10)
  }
  for(let j=0;j<3;j++){
    const x=-.946+j*.962
    b.use('timber').rings(x,0,1.32,[[1.274,.281],[1.423,.421],[1.479,.426],[1.48,0]],0xdeb278,14)
    for(let i=0;i<15;i++){
      const angle=i*2.4,d=Math.sqrt(i)*.083
      const y=1.597-.297*d
      b.use('plastic').oval(x+d*Math.sin(angle),y,1.321+d*Math.cos(angle),.088,.096,.082,
                           [0x749834,0xdda52b,0xbb832e][(model+j)%3],7)
    }
  }
  for(const x of [-2.41,-.674,1.557]){
    b.use('timber').box(x,.531,2.81,.78,.096,.369,wood)
    for(const k of [-1,1])b.box(x+.278*k,.204,2.81,.123,.626,.281,wood,k*.138)
  }
  return b
}
function shopHouse(model){
  const b=new Batch('concrete'),rand=seed(33713+model*711)
  const floors=[2,1,2,1,3,2,4,2,3][model]
  const walls=streetColours[model],trim=0xdfd6bb
  const wall=model===0||model===2||model===5||model===8?'brick':'plaster'
  const raw=wall==='brick',colour=raw?0xf0d0bc:walls
  const metal=0x484f48,bar=0x373e39
  b.box(0,-.119,-.11,11.164,1.09,8.82,0xbca889)
  b.box(0,.163,4.56,10.73,.322,.619,0xb59e80)
  b.box(0,.027,4.978,10.64,.241,.336,0xb9aa91)
  b.use(wall).box(0,1.794,-1.012,10.953,3.027,6.758,colour)
  for(const x of [-5.37,-1.79,1.79,5.37]){
    b.use('concrete').box(x,1.694,3.857,.281,3.236,.376,trim)
    b.box(x,.671,3.857,.331,.511,.426,0xa1a195)
  }
  const first=3.467
  for(let i=0;i<3;i++){
    const x=(i-1)*3.58,door=rand()<.36
    b.use('timber').box(x,1.664,2.538,3.481,2.51,.262,0x3a352c)
    storefront(b,x,1.511,2.688,3.332,2.201,'stock'+(Math.floor(rand()*2)+(door?2:0)))
    if(!door){
      b.box(x,.795,3.524,3.317,.854,.721,0x836d54)
      b.box(x,1.241,3.513,3.37,.068,.828,0xd2bc8a)
      for(let k=0;k<5;k++){
        b.use('plastic').box(x-1.285+k*.65,1.399,3.457,.574,.194+rand()*.199,.48,tinColours[(k+model)%6])
      }
    }
    b.use('metal').box(x,2.892,4.027,3.477,.922,.154,metal)
    storefront(b,x,2.89,4.107,3.416,.873,'shop'+(3*model+i)%12)
    if((model+i)%3!==1)awning(b,x,2.461,4.061,3.471,.96,(i+model)%4)
  }
  const roof=first+3.073*(floors-1)
  for(let floor=0;floor<floors;floor++){
    const base=first+floor*3.073
    b.use('concrete').box(0,base,-.058,11.38,.231,8.884,trim)
    b.box(0,base-.163,3.886,11.267,.171,.366,0xa79d87)
    for(const k of [-1,1]){
      const x=k*5.496
      for(let z=-2.799;z<2.4;z+=2.55){
        const y=base-1.376
        b.use('concrete').box(x,y,z,.13,1.658,1.532,trim)
        sideSign(b,k*5.565,y,z,1.387,1.508,'bay'+(floor+model+Math.floor(z+3))%6,k)
        b.box(x,y-.83,z,.359,.096,1.66,0xb5ac92)
        b.box(x,y+.852,z,.581,.103,1.89,trim)
      }
      if(!floor){
        b.use('brick').box(k*5.221,1.913,3.204,.494,3.088,1.786,0xc69a7f)
        sideSign(b,k*5.476,2.131,3.158,1.61,.676,'shop'+model,k)
      }
    }
    if(floor===floors-1)break
    b.use(wall).box(0,base+1.502,-.649,10.962,3.066,7.641,colour)
    for(const x of [-5.323,-1.786,1.786,5.323])b.use('concrete').box(x,base+1.5,3.58,.251,3.017,.267,trim)
    for(let j=0;j<3;j++){
      const x=(j-1)*3.58
      b.use('concrete').box(x,base+1.613,3.242,2.336,1.829,.206,trim)
      storefront(b,x,base+1.614,3.353,2.156,1.664,'bay'+(model+floor+j)%6)
      b.box(x,base+.69,3.341,2.469,.14,.427,0xbdb096)
    }
    if(!raw||floor%2===0){
      b.use('metal').box(0,base+1.062,4.12,10.94,.059,.085,bar)
      b.box(0,base+.279,4.12,10.92,.091,.089,metal)
      for(let j=-28;j<=28;j++)b.box(j*.192,base+.658,4.12,.028,.852,.036,bar)
      for(const k of [-1,1])b.box(k*5.416,base+.614,3.661,.1,.97,1.021,bar)
      if(rand()<.6){
        const x=rand()*6-3
        for(let j=0;j<3;j++){
          b.use('fabric').box(x+j*.67,base+.704,4.172,.599,.696+rand()*.241,.054,streetColours[(model+j)%9])
        }
      }
    }else b.use('plaster').box(0,base+.592,4.111,10.864,.941,.231,walls)
  }
  b.use('concrete').box(0,roof+.296,-4.184,11.14,.56,.17,colour)
  b.box(0,roof+.296,4.201,11.14,.56,.17,colour)
  for(const k of [-1,1])b.box(k*5.417,roof+.296,0,.17,.56,8.377,colour)
  if(model%3!==1){
    // Moulded rooftop water storage and pipe from its outlet to the apron.
    const x=model%2?3.61:-3.61
    b.use('concrete').box(x,roof+.306,-2.2,2.033,.52,2.077,0xbab19d)
    b.use('plastic').rings(x,roof,-2.2,[[.524,.646],[.648,.892],[1.869,.894],[2.011,.813],[2.177,.426],[2.181,0]],0x282e2e,24)
    for(const h of [.778,1.029,1.55,1.828])b.disc(x,roof+h,-2.2,.917,.064,0x3d4541,1,24)
    b.disc(x,roof+2.239,-2.2,.412,.116,0x191e21,1,20)
    b.bar([x,roof+.889,-1.5],[x,roof+.881,4.55],.047,0x9f9483,8)
    b.bar([x,roof+.89,4.55],[x,.09,4.55],.047,0xa39886,8)
  }
  serviceUnits(b,model,roof)
  shopApron(b,model,rand)
  if(raw){
    for(const x of [-5.294,-1.782,1.782,5.294])for(const z of [-4,3.69]){
      b.box(x,roof+.419,z,.329,.887,.329,0xb5a486)
      for(const k of [-1,1])b.use('metal').bar([x+k*.083,roof+.83,z],[x+k*.109,roof+1.391+rand()*.52,z],.016,0x794d37,5)
    }
  }else{
    b.use('brick').box(-2.201,roof+1.284,-2.73,4.068,2.5,2.875,0xc69f88)
    b.use('concrete').box(-2.201,roof+2.538,-2.73,4.45,.184,3.196,trim)
  }
  return b
}

// The footpath between the kerb and shop steps carries small displays,
// hand-painted direction boards and seating shared by neighbouring shops.
function shopApron(b,model,rand){
  const wood=0xb29166,bar=0x484740
  const side=model%2===0?1:-1
  const z=5.811
  const x=side*(2.482+rand())
  if(model%3!==1){
    for(const k of [-1,1]){
      b.use('metal').bar([x+k*.658,-.16,z-.216],[x+k*.658,.879,z-.146],.036,bar,8)
      b.bar([x+k*.658,-.16,z+.216],[x+k*.658,.879,z+.146],.036,bar,8)
      b.bar([x+k*.658,.148,z-.162],[x+k*.658,.148,z+.162],.032,bar,7)
    }
    b.use('timber').box(x,.879,z,1.967,.089,.821,wood)
    b.box(x,.422,z,1.573,.063,.431,wood)
    for(let j=0;j<3;j++){
      const c=x+(j-1)*.623
      b.use('timber').box(c,1.032,z,.587,.247,.52,0xa07d55)
      for(const k of [-1,1])b.box(c,1.187,z+.26*k,.59,.056,.044,wood)
      const hue=[0xddad3f,0xad3d22,0x8b9c31][(model+j)%3]
      for(let n=-1;n<=1;n++){
        b.use('plastic').oval(c+.155*n,1.249,z-.043,.118,.119,.171,hue,8)
        b.oval(c+.155*n,1.216,z+.156,.104,.107,.119,hue,8)
      }
    }
    b.use('metal').bar([x,.114,z-.381],[x,2.995,z-.381],.034,bar,9)
    // Jointed umbrella ribs. Shallow scallops sag between adjacent stays.
    const p=(a,r,h)=>[x+Math.cos(a)*r,h,z-.381+Math.sin(a)*r]
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5,c=a+Math.PI/5,u=(a+c)*.5
      b.use('fabric')
      const colour=j%2===0?[0x145950,0x995f27,0x8e2d34,0x214663][model%4]:0xe1cba0
      for(const t of [a,u]){
        const edge=v=>p(v,1.231,v===u?2.227:2.291)
        b.tri(p(t,0,2.867),p(t,.723,2.649),p(t+Math.PI/10,.723,2.649),colour)
        b.quad(p(t,.723,2.649),edge(t),edge(t+Math.PI/10),p(t+Math.PI/10,.723,2.649),colour)
      }
      b.use('metal').bar(p(a,.01,2.794),p(a,1.212,2.27),.013,bar,5)
    }
  }else{
    b.use('timber').box(x,.379,z,2.727,.092,.473,wood)
    for(const k of [-1,1]){
      b.box(x+k*1.134,.131,z,.131,.484,.428,wood)
      b.box(x+k*1.143,.721,z-.213,.076,.827,.052,wood)
    }
    for(let j=0;j<3;j++)b.box(x,.752+.143*j,z-.235,2.656,.112,.062,wood)
  }
  const px=-side*3.611
  for(const k of [-1,1]){
    b.use('metal').bar([px+k*.553,-.086,z-.307],[px+k*.553,1.337,z-.104],.028,bar,7)
    b.bar([px+k*.553,-.126,z+.374],[px+k*.553,1.338,z-.104],.028,bar,7)
  }
  b.use('plastic').box(px,.936,z,1.174,.764,.059,bar)
  storefront(b,px,1.065,z+.032,1.099,.361,'shop'+(3*model)%12)
  storefront(b,px,.719,z+.032,1.099,.279,'shop'+(3*model+1)%12)
}
function serviceUnits(b,model,roof){
  const wall=0xc2beb2,steel=0x6c655b,dark=0x424342
  for(const k of [-1,1]){
    const y=roof-.737
    b.use('metal').box(k*5.693,y,.801,.608,.789,1.159,wall)
    b.disc(6.009*k,y,.912,.323,.052,dark,0,19)
    for(let i=-4;i<=4;i++){
      const r=Math.sqrt(.104-i*i*.00518)
      b.box(6.038*k,y+i*.072,.902,.027,.016,2*r,steel)
    }
    for(const z of [.361,1.248])b.box(k*5.679,y-.439,z,.852,.079,.076,steel)
    b.use('plastic').bar([k*5.54,y+.171,.238],[k*5.611,y-.463,-.319],.043,0xa4a299,7)
    b.bar([k*5.611,y-.463,-.319],[k*5.607,.063,-.324],.046,0x988f81,7)
  }
  if(model%2!==0){
    b.use('metal').bar([4.03,roof,-3.022],[4.03,roof+3.416,-3.022],.027,0x9d9587,7)
    for(let j=0;j<4;j++)b.bar([3.68,roof+2.801+j*.189,-3.022],[4.428,roof+2.806+j*.189,-3.022],.014,steel,5)
  }
}
