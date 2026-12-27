'use strict'
// Cab face is z=0, rear is z=11.8. Positive X is the driver's side.
const coachInk={jade:0x087478,deep:0x07323c,ink:0x172124,gold:0xffb932,ivory:0xfff4d8,
  silver:0xd5ddda,ruby:0xa91816,black:0x10181a,amber:0xdd580d,seal:0x272d2c}
const vinyl=signwriting.rects
function coachWheel(front){
  const b=new Batch('tyre')
  const rubber=0x272727,aluminium=0xbfc0bc
  const tyre=[[-.186,.323],[-.198,.369],[-.21,.457],[-.194,.508],[-.162,.544],
    [-.133,.554],[.133,.554],[.162,.544],[.194,.508],[.21,.457],[.211,.401],[.186,.33]]
  b.turning(tyre,rubber)
  b.turning([[.206,.465],[.211,.47],[.204,.475]],0x363631)
  b.turning([[.207,.38],[.211,.388],[.211,.392]],0x353534)
  if(!front)b.turning([[-.568,.319],[-.591,.502],[-.539,.551],[-.303,.551],[-.247,.504],[-.231,.31]],0x1e2020,24)
  b.use('metal')
  b.turning([[-.177,.28],[-.183,.337],[.181,.341],[.205,.348],[.209,.335],
    [.201,.322],[.171,.314],[.15,.301]],aluminium)
  b.turning([[.15,.302],[front?.188:.083,.242],[front?.213:.084,.219],[front?.217:.081,.076]],front?0x999c98:0x727672)
  const face=front?.219:.091
  b.turning([[face,.103],[face+.024,.119],[face+.09,.104],[face+.094,.091]],0x848889,24)
  b.disc(face+.091,0,0,.09,.018,front?aluminium:0x4a5052,0,20)
  b.disc(face+.102,0,0,.053,.009,0x494c4e,0,12)
  for(let i=0;i<10;i++){
    const a=Math.PI*i/5,y=Math.cos(a)*.164,z=Math.sin(a)*.164
    b.disc(face,y,z,.033,.013,0x32373b,0,8)
    b.disc(face+.018,y,z,.023,.038,0xc8c6b9,0,6)
    const t=a+Math.PI/10
    // Punched openings in the wheel dish.
    const at=r=>[front?.183:.118,Math.cos(t)*r,Math.sin(t)*r]
    b.disc(...at(.267),.041,.009,0x171c1f,0,10)
    if(!front)b.disc(face+.108,y*.49,z*.49,.009,.022,0xa2a09c,0,6)
  }
  return b.build()
}

// Each arch trims the actual skin and its corresponding printed sheet.
// The side facing the driver has its own artwork so the wordmark reads forward.
function coachFlank(b,side){
  const {jade,ink,gold,silver,black,seal}=coachInk
  const x=1.278*side
  const {front,rear}=Physics.coach
  const frontEdge=.247,backEdge=11.56
  const sheet=vinyl[side<0?'side0':'side1']
  const u=z=>sheet[0]+(side<0?z-frontEdge:backEdge-z)/(backEdge-frontEdge)*(sheet[2]-sheet[0])
  function panel(z1,z2,a,c){
    const w=side<0?z1:z2,e=side<0?z2:z1
    const lo=side<0?a:c,hi=side<0?c:a
    const height=y=>sheet[1]+(1.934-y)/1.592*(sheet[3]-sheet[1])
    const out=1.286*side
    b.use('paint')
    b.quad([x,a,z1],[x,c,z2],[x,1.945,z2],[x,1.945,z1],jade)
    b.decal([out,1.934,w],[out,lo,w],[out,hi,e],[out,1.934,e],[u(w),height(1.934),u(e),height(hi)])
    const uv=b.parts.get('signwriting').uv
    uv[uv.length-9]=1-height(lo)/2048
    b.use('plastic').quad([x,a,z1],[x,c,z2],[side*.85,c,z2],[side*.85,a,z1],black)
  }
  let at=frontEdge
  for(const z of [front,rear]){
    const arc=t=>Math.PI*t/24
    const arch=(i,r,d)=>[side*d,.552+r*Math.sin(arc(i)),z-r*Math.cos(arc(i))]
    panel(at,z-.672,.342,.342)
    for(let j=0;j<24;j++){
      const p=arch(j,.672,1.298),q=arch(j+1,.672,1.298)
      panel(p[2],q[2],p[1],q[1])
      b.use('plastic')
      b.quad(arch(j,.623,1.281),arch(j+1,.623,1.281),q,p,seal)
      b.quad(arch(j,.683,1.286),arch(j+1,.683,1.286),q,p,ink)
      b.quad(arch(j,.622,1.281),arch(j+1,.622,1.281),arch(j+1,.622,.74),arch(j,.622,.74),black)
    }
    for(const k of [-1,1]){
      b.box(1.263*side,.449,z+k*.655,.076,.225,.067,ink)
      b.box(side*.995,.449,z+k*.655,.527,.21,.055,black)
    }
    b.box(side*.982,.353,z+.713,.536,.559,.044,ink,0,.087)
    at=z+.672
  }
  panel(at,backEdge,.342,.342)
  b.use('plastic')
  b.box(side*1.291,1.954,5.903,.024,.047,11.35,ink)
  b.use('metal').box(side*1.297,1.977,5.903,.014,.022,11.33,silver)
  // Luggage locker seams, compression latches and lower reflectors.
  for(const z of [3.24,4.81,6.38,7.95,9.612,11.427]){
    b.use('plastic').box(side*1.289,.859,z,.009,1.022,.013,ink)
    if(z===7.95||z>10)continue
    const c=z+.78
    b.box(side*1.289,1.37,c,.009,.015,1.566,ink)
    b.side(side*1.295,.576,c,.024,.097,.244,.026,seal)
    b.use('metal').side(side*1.309,.586,c,.011,.037,.174,.009,silver)
    for(const k of [-1,1])b.disc(side*1.305,1.356,c+k*.59,.019,.104,silver,2,10)
  }
  for(const z of [.38,3.33,5.59,7.881,9.75,11.44]){
    b.use('plastic').side(side*1.293,.431,z,.027,.084,.17,.021,black)
    b.use('glass').side(side*1.31,.431,z,.015,.048,.139,.018,gold)
  }
  // A folding glazed entrance on the kerb side, driver hatch opposite.
  if(side<0){
    b.use('plastic').side(-1.298,1.197,1.013,.026,1.68,1.187,.053,ink)
    for(const z of [.732,1.298]){
      b.use('paint').side(-1.319,1.173,z,.021,1.546,.53,.042,jade)
      b.use('glass').side(-1.34,1.419,z,.024,1.028,.445,.048,0x123941)
      for(let j=0;j<3;j++)b.use('metal').box(-1.334,.54+j*.081,z,.024,.023,.45,silver)
    }
    b.use('metal').bar([-1.343,1.137,1.687],[-1.343,1.81,1.687],.018,silver,10)
  }else{
    for(const z of [.32,1.79])b.use('plastic').box(1.292,1.132,z,.014,1.57,.015,ink)
    b.use('metal').side(1.298,1.619,1.539,.033,.067,.221,.017,silver)
  }
}
function coachGlazing(b){
  const {jade,ink,ivory,black,seal,silver}=coachInk
  b.use('plastic').pressing([[1.918,1.273,.046,11.796,.263],[1.982,1.282,.05,11.803,.262],[2.011,1.263,.051,11.787,.258]],ink)
  b.use('paint').pressing([[3.13,1.246,.259,11.726,.248],[3.244,1.261,.261,11.74,.256],
    [3.316,1.249,.283,11.719,.275],[3.38,1.214,.319,11.67,.304],[3.443,1.14,.434,11.57,.332],
    [3.473,.965,.558,11.417,.34]],jade)
  // Bowed laminated glass held in a continuous rubber gasket.
  for(const end of [-1,1]){
    const frame=(u,v)=>{
      const z=end<0?-.023+.249*v+.135*u*u:11.798-.087*v-.077*u*u
      return [u*(1.145-v*.049),1.981+v*1.201,z]
    }
    for(let i=-10;i<10;i++){
      const u=i/10,t=(i+1)/10
      b.use('windscreen')
      const n=x=>[-end*.21*x,.13,end]
      b.patch(frame(u,0),frame(t,0),frame(t,1),frame(u,1),0x91b0b4,n(u),n(t),n(t),n(u))
      for(const v of [0,.998])b.use('plastic').bar(frame(u,v),frame(t,v),.041,ink)
    }
    for(const k of [-1,1])b.use('plastic').bar(frame(k,0),frame(k,1),.069,black,10)
  }
  for(const k of [-1,1]){
    const x=k*1.263
    for(const front of [true,false]){
      b.use('paint').bar([x*.924,1.967,front?.192:11.676],[x*.915,3.178,front?.408:11.572],.124,jade,18,.146)
    }
    const zlist=[.304,1.786,2.985,4.187,5.391,6.6,7.813,9.018,10.223,11.557]
    for(let i=1;i<zlist.length;i++){
      const a=zlist[i-1],c=zlist[i],z=(a+c)/2
      const y0=1.989,y1=3.145
      const left=i===1?a+.19:a,right=i===9?c-.107:c
      b.use('windscreen').quad([x,y0,a],[x,y0,c],[x*.981,y1,right],[x*.981,y1,left],0x80a9b1)
      b.use('plastic').bar([x,1.973,a],[x*.981,3.16,left],.046,ink,8)
      b.box(x*.99,2.884,z,.043,.037,c-a,seal)
      b.box(x*.996,3.116,z,.05,.091,c-a,black)
      b.use('metal').box(x*1.001,2.883,z,.018,.012,c-a,silver)
      if(i===1)continue
      // Drapery folds and ties are behind the window, with darker recesses.
      for(let j=0;j<4;j++){
        const w=.048+j*.049,v=j===3?.062:.032
        const col=j%2?0x786437:0xd4ac65
        b.use('fabric')
        b.quad([k*1.202,3.086,a+w],[k*1.178,2.46,a+w*.56],
          [k*1.173,2.464,a+(w+v)*.56],[k*1.177,3.091,a+w+v],col)
        b.quad([k*1.178,2.46,a+w*.56],[k*1.198,2.011,a+w*.78],
          [k*1.19,2.011,a+(w+v)*.78],[k*1.173,2.464,a+(w+v)*.56],col)
      }
      b.use('plastic').box(k*1.18,2.457,a+.085,.074,.055,.154,0x78462f)
    }
    b.use('metal').box(k*1.268,3.19,5.997,.035,.029,11.151,silver)
    b.use('plastic').box(k*1.257,3.233,6.01,.035,.021,11.135,ink)
    b.use('metal').bar([k*1.03,2.881,2.08],[k*1.03,2.881,11.3],.022,silver,10)
  }
  b.use('fabric')
  for(let i=0;i<11;i++)for(const side of [-1,1]){
    const x=.717*side,z=2.315+.851*i
    b.bevel(x,2.098,z,.919,.691,.124,.118,i%3?0x17434a:0x245a63)
    for(const j of [-1,1]){
      b.bevel(x+j*.236,2.399,z+.04,.393,.226,.151,.051,ivory)
      b.box(x+j*.236,2.397,z+.118,.32,.026,.011,jade)
    }
  }
  b.use('plastic').bevel(.648,2.104,1.721,.557,.835,.19,.075,ink)
  b.use('fabric').bevel(.648,2.507,1.759,.388,.254,.153,.077,seal)
  b.use('leather').bar([.64,1.96,.49],[.64,2.088,.787],.054,seal,12)
}
function coachRoof(b){
  const {ivory,ink,seal,silver}=coachInk
  for(const x of [-.967,-.903,-.706,-.65,.65,.706,.903,.967]){
    b.use('paint').bar([x,3.469,.758],[x,3.469,11.238],.019,0x1a8786,8)
  }
  // Moulded air-conditioning cowling with open condenser fan covers.
  b.use('plastic').pressing([[3.455,.823,4.744,8.417,.16],[3.499,.838,4.745,8.417,.17]],seal)
  b.use('paint').pressing([[3.49,.876,4.587,8.52,.154],[3.55,.878,4.611,8.513,.165],
    [3.707,.81,4.968,8.397,.19],[3.756,.744,5.124,8.317,.186]],0xc0c6bd)
  for(let j=0;j<3;j++){
    const z=5.753+j*.976
    b.use('plastic').disc(0,3.762,z,.427,.023,ink,1,36)
    for(let k=0;k<8;k++){
      const a=Math.PI*k/4
      b.bar([.08*Math.sin(a),3.784,z+.08*Math.cos(a)],[.38*Math.sin(a+.24),3.784,z+.38*Math.cos(a+.24)],.027,seal,5,.047)
    }
    for(const r of [.081,.189,.281,.374,.414]){
      b.use('metal').rings(0,3.802,z,[[0,r-.007],[.006,r],[0,r+.007]],0x858c89,32)
    }
    for(let k=-3;k<=3;k++)for(const side of [-1,1]){
      b.use('plastic').box(side*.597,3.759,z+k*.089,.186,.01,.041,seal)
    }
    b.disc(0,3.8,z,.089,.026,0x888f87,1,16)
  }
  for(const z of [2.19,9.99]){
    b.use('plastic').pressing([[3.467,.534,z-.413,z+.413,.089],[3.509,.531,z-.414,z+.414,.086]],seal)
    b.use('paint').pressing([[3.503,.505,z-.392,z+.392,.073],[3.572,.464,z-.35,z+.35,.092]],0xdce1d5)
    for(const x of [-.369,.369]){
      b.use('metal').box(x,3.574,z,.018,.011,.553,silver)
      b.box(x,3.527,z+.404,.168,.061,.039,0x939c96)
    }
    b.use('plastic').box(0,3.569,z-.221,.442,.026,.069,0x777d78)
  }
  b.use('plastic').bar([.855,3.476,.94],[.929,3.92,1.11],.018,ink,9,.006)
}

function rearCoachwork(b,brakes,lamps){
  const {jade,deep,ink,ivory,black,seal,silver,ruby,amber}=coachInk
  b.use('paint').pressing([[.301,1.103,11.264,11.737,.12],[.387,1.252,11.312,11.822,.177],
    [.601,1.28,11.342,11.839,.18],[.65,1.264,11.355,11.817,.15]],jade)
  b.pressing([[.63,1.263,11.192,11.796,.173],[.73,1.28,11.161,11.794,.186],
    [1.923,1.278,11.106,11.794,.21]],jade)
  b.use('plastic').bevel(0,1.319,11.794,1.938,1.296,.06,.076,deep)
  b.use('paint').bevel(0,1.328,11.817,1.899,1.255,.061,.052,jade)
  b.plaque(0,1.559,11.851,1.849,.711,vinyl.stern)
  b.plaque(0,.965,11.848,1.772,.311,vinyl.engine)
  b.use('metal')
  b.bevel(0,1.164,11.859,1.879,.052,.043,.019,silver)
  b.bevel(0,1.942,11.818,2.046,.048,.036,.019,silver)
  for(const k of [-1,1]){
    b.bevel(.704*k,.744,11.854,.187,.044,.037,.013,0x989e9a)
    b.disc(.867*k,1.16,11.888,.015,.025,seal,2,10)
    b.disc(.736*k,.736,11.888,.012,.03,seal,2,10)
    // Deep black return with a stack of fluted lenses and bright edging.
    b.use('metal').bevel(1.074*k,1.284,11.78,.25,1.318,.098,.085,silver)
    b.use('plastic').bevel(1.074*k,1.284,11.808,.216,1.269,.1,.084,ink)
    for(const [y,h,colour] of [[1.654,.416,ruby],[1.314,.19,amber],[1.124,.144,ivory],[.876,.276,ruby]]){
      b.use('glass').bevel(1.074*k,y,11.868,.168,h,.051,.047,colour)
      for(let j=0;j<Math.floor(h/.051);j++){
        const v=y-h*.5+.046+.045*j
        b.use('plastic').box(1.074*k,v,11.896,.133,.009,.005,colour)
      }
    }
    brakes.bevel(1.074*k,1.667,11.898,.149,.322,.019,.048,0xff2521)
    for(const y of [.801,.86,.919])lamps.use('red').bevel(1.074*k,y,11.899,.105,.022,.012,.009,0xff3922)
    b.use('plastic').bevel(.814*k,.473,11.844,.564,.196,.042,.041,ink)
    b.plaque(.814*k,.49,11.872,.501,.084,vinyl['tape'+(k>0?1:0)])
    b.use('metal').bar([.221*k,2.035,11.802],[.96*k,2.103,11.768],.012,seal,7)
    b.use('plastic').bevel(.94*k,3.237,11.727,.215,.084,.051,.022,black)
    lamps.use('red').bevel(.94*k,3.237,11.765,.172,.048,.041,.014,ruby)
    b.use('metal').disc(.95*k,3.237,11.735,.011,.016,silver,2)
  }
  b.use('plastic').bevel(0,.519,11.862,.686,.307,.066,.04,black)
  b.plaque(0,.512,11.899,.624,.252,vinyl.plate)
  b.use('metal').bevel(0,.694,11.882,.471,.053,.065,.013,silver)
  b.use('plastic').bevel(0,.316,11.733,2.189,.116,.237,.044,black)
  b.use('metal').bar([-.822,.275,11.37],[-.822,.236,11.9],.079,0x787564,20)
  b.disc(-.822,.236,11.905,.063,.021,ink,2,20)
  b.use('plastic').bevel(0,3.209,11.747,.884,.093,.076,.039,ink)
  brakes.bevel(0,3.208,11.793,.813,.045,.019,.017,ruby)
  b.use('plastic').bevel(0,2.93,11.758,1.606,.281,.055,.051,ink)
  b.plaque(0,2.932,11.792,1.533,.208,vinyl.distance)
  b.plaque(-.824,2.21,11.815,.296,.125,vinyl.fleet)
  b.use('metal').bar([-.21,2.016,11.82],[.526,2.211,11.809],.015,ink,9)
  b.use('plastic').bar([.26,2.205,11.843],[.911,2.277,11.793],.023,black,8)
}
function frontCoachwork(b,lamps){
  const {jade,deep,ink,black,gold,seal,silver,ivory}=coachInk
  b.use('paint').pressing([[.278,1.047,.037,.636,.137],[.399,1.247,-.069,.677,.21],
    [.727,1.285,-.093,.694,.227],[1.331,1.276,-.06,.727,.216],
    [1.823,1.271,-.023,.621,.187],[1.99,1.255,-.016,.53,.194]],jade)
  b.use('plastic').bevel(0,1.661,-.043,2.134,.573,.118,.111,ink)
  b.plaque(0,1.675,-.104,2.022,.435,vinyl.brow,-1)
  b.use('metal').bevel(0,1.365,-.076,2.127,.067,.124,.016,silver)
  b.use('plastic').bevel(0,.923,-.077,1.342,.627,.154,.129,deep)
  b.plaque(0,.927,-.162,1.202,.477,vinyl.mesh,-1)
  for(let j=0;j<5;j++){
    for(const side of [-1,1]){
      const y=.711+j*.104
      b.use('metal').bar([.03*side,y,-.182],[.615*side,y+.081,-.184],.024,silver,9)
    }
  }
  b.use('paint').bevel(0,.981,-.177,.382,.241,.073,.071,deep)
  b.plaque(0,.982,-.216,.355,.184,vinyl.crest,-1)
  b.use('plastic').bevel(0,.475,-.134,.683,.289,.086,.04,black)
  b.plaque(0,.477,-.182,.617,.248,vinyl.plate,-1)
  b.use('plastic').bevel(0,.308,.032,2.132,.104,.277,.03,ink)
  b.use('plastic').bevel(0,3.075,.191,2.187,.216,.121,.041,black)
  b.plaque(0,3.077,.123,1.561,.163,vinyl.script,-1)
  for(const k of [-1,1]){
    const x=.914*k
    b.use('metal').bevel(x,.95,-.072,.47,.662,.135,.1,silver)
    b.use('plastic').bevel(x,.95,-.124,.441,.611,.082,.087,ink)
    for(const y of [.812,1.043]){
      b.use('metal').disc(x,y,-.168,.116,.03,silver,2,24)
      b.use('glass').disc(x,y,-.187,.094,.034,0x9eaeb4,2,24)
      lamps.use('lamp').disc(x,y,-.206,.069,.01,ivory,2,24)
    }
    b.use('glass').bevel(x,1.203,-.172,.335,.067,.037,.022,gold)
    b.use('plastic').bevel(k*.818,.473,-.101,.556,.154,.084,.063,ink)
    lamps.use('lamp').bevel(k*.814,.481,-.159,.371,.036,.029,.015,ivory)
    for(let j=0;j<2;j++)b.use('plastic').bar([k*.15,1.99+j*.033,-.079],[k*.934,2.062+j*.03,.036],.011,black,9)
    b.bar([k*.436,2.105,-.051],[k*.982,2.161,.024],.021,seal,10)
    // Double arm, rounded coloured shell and independent convex spot mirror.
    for(const y of [2.768,2.872]){
      b.use('plastic').bar([k*1.174,y,.383],[k*1.62,y-.052,.039],.036,ink,10)
      b.bar([k*1.62,y-.052,.039],[k*1.62,2.599,.044],.034,ink,10)
    }
    b.use('paint').bevel(k*1.62,2.438,.041,.286,.632,.239,.106,jade)
    b.use('plastic').bevel(k*1.62,2.409,.168,.269,.653,.101,.065,black)
    b.use('glass').bevel(k*1.62,2.482,.225,.226,.439,.019,.037,0x517285)
    b.bevel(k*1.62,2.175,.225,.219,.112,.019,.027,0x668092)
    for(const d of [.648,.879])lamps.use('lamp').bevel(d*k,3.297,.29,.103,.051,.093,.019,ivory)
  }
}
// Wear painted in coach coordinates: road mud on the skirts, fans of spray
// behind each axle, dust on the tail and roof, chips, scratches, dents and the
// arcs the wipers keep clean. `soaked` rises when the coach hits water.
const coachWear=`
  vec3 cp=coachAt,cn=normalize(coachN);
  vec4 w0=texture(noise3,cp*.23+.17),w1=texture(noise3,cp*vec3(1.1,.9,.8)),w2=texture(noise3,cp*4.7);
  float drip=texture(noise3,vec3(cp.x*2.1,cp.y*.16,cp.z*2.1)).b;
  float relief=0.,film=0.;
  #ifdef HUB
    float r=length(cp.yz);
    film=clamp(.35+.9*(w2.r-.4)+.5*smoothstep(.3,.5,r)-.25*smoothstep(.5,.56,r),0.,.85);
    float shade=mix(.55,1.,smoothstep(.02,.2,abs(cp.x)+.2*r));
    diffuseColor.rgb*=shade;
    #ifdef BARE_METAL
      float bite=smoothstep(.5,.62,w2.g*.6+w1.b*.45);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.075,.03),bite*.6);
      metalnessFactor*=1.-.7*bite;roughnessFactor=mix(roughnessFactor,.85,bite);
    #endif
  #else
    float side=smoothstep(.55,.8,abs(cn.x)),tail=smoothstep(11.55,11.72,cp.z)*smoothstep(.4,.8,abs(cn.z)),top=smoothstep(.5,.9,abs(cn.y))*step(3.,cp.y);
    float a1=cp.z-2.46,a2=cp.z-8.8;
    float fan=max(exp(-max(a1,0.)*.62)*smoothstep(-.3,.45,a1),exp(-max(a2,0.)*.48)*smoothstep(-.3,.45,a2));
    float reachUp=.42+.5*w1.b+.42*w0.b+fan*(.62+.5*soaked)+tail*.9;
    float mud=(1.-smoothstep(reachUp-.55,reachUp+.32,cp.y))*(.4+.8*w1.g);
    float flecks=smoothstep(.62,.7,w2.g+.13*(w2.r-.5))*(1.-smoothstep(reachUp+.1,reachUp+.95,cp.y));
    float dust=tail*(.16+.42*smoothstep(.4,.6,drip))*(1.-.5*smoothstep(1.4,3.,cp.y))+top*(.2+.5*w1.b)+.07*w0.g+.22*smoothstep(.53,.66,drip)*side;
    film=clamp(max(max(mud,flecks*.8),dust),0.,.93);
    // Light is lost inside the arches, under the skirts and along the seams.
    float arch=min(length(vec2(a1,cp.y-.545)),length(vec2(a2,cp.y-.545)));
    float hidden=mix(1.,smoothstep(.45,.78,arch),side)*mix(.62,1.,smoothstep(.25,.75,cp.y));
    diffuseColor.rgb*=hidden;
    #if defined(COATED) && !defined(VINYL)
      // Sun-bleached lacquer, long key marks and stone chips down to primer.
      diffuseColor.rgb*=.84+.36*w0.b;
      float mark=abs(texture(noise3,vec3(cp.y*2.9+cp.x*.7,cp.z*.05,cp.y*.4+.3)).g-.52);
      float scratch=(1.-smoothstep(.0008,.0035,mark))*smoothstep(.5,.6,w1.b+.25*(w0.r-.5))*side;
      float chip=smoothstep(.683,.705,w2.r*.62+w2.g*.34+.1*(1.-smoothstep(.4,1.2,cp.y)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.37,.35),scratch*.7);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.3,.27,.23),vec3(.19,.07,.03),w1.r),chip*.9);
      roughnessFactor=mix(roughnessFactor,.72,max(scratch*.6,chip));
      relief-=scratch*.35+chip*.6;
      // Pressed panels are never flat: a slow ripple bends the reflections.
      relief+=(w0.b-.5)*9.*side;
    #endif
    #ifdef BARE_METAL
      float bite=smoothstep(.5,.63,w1.r*.5+drip*.5);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.08,.03),bite*.55);
      metalnessFactor*=1.-.6*bite;roughnessFactor=mix(roughnessFactor,.8,bite*.8);
    #endif
    #ifdef TINTED
      if(cp.z<.6){
        // Two wipers sweep about their pivots below the screen.
        vec2 pane=vec2(abs(cp.x)-.44,cp.y-2.04);
        float r=length(pane);
        film=max(film,.3+.5*(w1.b-.4))*(1.-.92*smoothstep(1.03,.98,r)*smoothstep(.12,.17,r)*smoothstep(-.05,.02,pane.y));
      }else film=max(film*.8,.12+.55*smoothstep(.45,.62,drip)*smoothstep(3.1,2.,cp.y));
    #endif
  #endif
  vec3 clay=mix(vec3(.155,.103,.062),vec3(.23,.17,.115),w1.r)*(.72+.55*w2.r);
  float wetFilm=soaked*(1.-smoothstep(.8,2.4,cp.y+w1.b));
  diffuseColor.rgb=mix(diffuseColor.rgb,clay*(1.-.45*wetFilm),film);
  metalnessFactor*=1.-film;
  roughnessFactor=mix(roughnessFactor,.93,film);
  roughnessFactor=mix(roughnessFactor,.16,wetFilm*(.45+.55*smoothstep(.42,.6,drip)));
  relief+=film*(w2.g-.4)*.8;
`
const coachLight=`
  // Gold light wraps the silhouette when the sun is ahead of the coach, and
  // the lit road returns a little warmth to panels that face away from it.
  vec3 bodyN=inverseTransformDirection(geometry.normal,viewMatrix);
  float grazing=pow(1.-clamp(dot(geometry.normal,geometry.viewDir),0.,1.),3.);
  float behind=pow(max(0.,dot(inverseTransformDirection(-geometry.viewDir,viewMatrix),normalize(vec3(sunlight.x,0.,sunlight.z)))),2.);
  outgoingLight+=sunTint*grazing*behind*(.4+.6*max(0.,bodyN.y+.4))*1.5;
  outgoingLight+=diffuseColor.rgb*sunTint*(.24-.14*bodyN.y);
  #ifdef TINTED
    outgoingLight=mix(outgoingLight,clay*(sunTint*(.35+.8*behind)+vec3(.12)),film*.55);
    diffuseColor.a=max(diffuseColor.a,film*.8);
  #endif
`
const coachMaterials=new Map(),coachSoak={value:0}
function weatherCoach(root,hub){
  root.traverse(mesh=>{
    const mat=mesh.material
    if(!mat||mat.userData.coach||!['paint','signwriting','metal','plastic','tyre','glass','windscreen'].includes(mat.name))return
    const key=mat.name+hub
    if(!coachMaterials.has(key)){
      const m=mat.clone()
      m.name=mat.name
      m.defines={...mat.defines,COACH:1}
      if(hub)m.defines.HUB=1
      if(mat.name==='metal')m.defines.BARE_METAL=1
      m.userData={shared:true,coach:true}
      m.onBeforeCompile=shader=>{
        ibl.call(m,shader)
        shader.uniforms.soaked=coachSoak
        const vary='varying vec3 coachAt,coachN;\n'
        shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n coachAt=position;coachN=normal;')
        shader.fragmentShader=vary+'uniform highp sampler3D noise3;uniform float soaked;\n'+shader.fragmentShader
          .replace('#include <normal_fragment_begin>',coachWear+'\n#include <normal_fragment_begin>')
          .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+weatherRelief)
          .replace(' gl_FragColor = vec4( outgoingLight',coachLight+'\n gl_FragColor = vec4( outgoingLight')
      }
      coachMaterials.set(key,m)
    }
    mesh.material=coachMaterials.get(key)
  })
}
function vehicle(){
  const b=new Batch('metal'),brakes=new Batch('red'),lamps=new Batch('lamp')
  const {jade,black,ink}=coachInk
  b.pressing([[.291,.662,.513,11.586,.135],[1.287,.69,.467,11.361,.128]],ink)
  b.use('paint').pressing([[1.246,1.271,.055,11.773,.257],[1.934,1.278,.047,11.775,.273]],jade)
  const hubs=[]
  for(const side of [-1,1]){
    coachFlank(b,side)
    for(const z of [Physics.coach.front,Physics.coach.rear]){
      const front=z===Physics.coach.front
      const hub=coachWheel(front)
      hub.position.set(side*1.04,.545,z)
      hub.scale.x=side;hubs.push(hub);b.root.add(hub)
    }
    b.use('plastic').box(side*.89,.356,5.621,.39,.113,4.812,black)
  }
  // Diesel tailpipe and the two nitrous jets under the rear bumper.
  b.use('metal').bar([-.93,.42,11.2],[-.93,.42,11.7],.055,ink,12)
  for(const side of [-1,1]){
    b.bar([side*.64,.47,11.35],[side*.64,.47,12],.125,0x8f959c,18)
    b.bar([side*.64,.47,11.9],[side*.64,.47,12.03],.148,0x4c5870,18)
  }
  coachGlazing(b);coachRoof(b)
  rearCoachwork(b,brakes,lamps)
  frontCoachwork(b,lamps)
  const m=b.build(),tail=brakes.build(),head=lamps.build()
  for(const hub of hubs)weatherCoach(hub,true)
  weatherCoach(m,false)
  m.add(tail,head)
  m.userData={brakes:tail,lamps:head,hubs}
  m.userData.signals=[-1,1].map(k=>{
    const s=new Batch('amber')
    s.bevel(.914*k,1.203,-.199,.334,.072,.013,.021,0xff9911)
    s.bevel(1.074*k,1.314,11.902,.155,.18,.017,.037,0xff9911)
    s.side(k*1.312,1.222,1.684,.058,.079,.162,.019,0xff9911)
    const lamp=s.build()
    m.add(lamp)
    return lamp
  })
  return m
}
function indicators(m,b,time){
  const blink=Math.floor(time*2.5)%2===0
  m.userData.signals.forEach((o,i)=>{o.visible=blink&&(b.signal===2||b.signal===2*i-1)})
}
function positionVehicle(m,g){
  const {l,front,rear,radius}=Physics.coach
  // Physical attitude plus the softer lean of the body on its mounts.
  const pitch=g.pitch+(g.dive||0),roll=g.roll+(g.heel||0)
  m.position.set(g.cx+l*Math.sin(g.heading),g.bounce+l*pitch,-g.cs-l*Math.cos(g.heading))
  m.rotation.set(pitch,-g.heading,roll,'YXZ')
  m.userData.brakes.visible=g.braking
  m.userData.lamps.visible=settings.lights
  indicators(m,g,g.time)
  for(const hub of m.userData.hubs){
    const {x,z}=hub.position,base=rear-front
    const angle=z===front?Math.atan(base*Math.tan(g.steer)/(base-x*Math.tan(g.steer))):0
    hub.rotation.set(-g.rotation,-angle,0,'YXZ')
    const wheel=(z===front?0:2)+(x>0?1:0)
    hub.position.y=radius+(g['wheel'+wheel]??0)-g.bounce-roll*x+pitch*(z-l)
  }
}
