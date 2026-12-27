'use strict'
// The body, glass and lights stay continuous through the whole sight line.
// Only the rolling tyre assembly loses the recessed spokes beyond 85 m.
let carRim
function roadWheel(){
  if(carRim)return carRim.clone()
  const wheel=new Batch('tyre')
  wheel.turning([[-.111,.183],[-.105,.292],[-.081,.319],[.079,.319],
    [.104,.303],[.113,.253],[.11,.187]],0x202124,32)
  wheel.use('metal')
  wheel.turning([[.111,.212],[.119,.208],[.119,.19],[.089,.178]],0xcacac3,32)
  wheel.disc(.081,0,0,.19,.044,0x282d31,0,16)
  wheel.disc(.118,0,0,.053,.025,0x95958e,0,10)
  for(let i=0;i<7;i++){
    const a=i*2*Math.PI/7
    const p=(r,d)=>[.125-r*.05,r*Math.cos(a+d),r*Math.sin(a+d)]
    wheel.quad(p(.04,-.37),p(.2,-.16),p(.2,.07),p(.04,.37),0xc5c7c7)
  }
  carRim=wheel.build()
  carRim.children.forEach(o=>{o.castShadow=false})
  return carRim
}

function trafficCar(i){
  const b=new Batch('paint'),box=b.box.bind(b)
  const colors=[0xeeeada,0xc6c9c7,0xf0f3f0,0xa2afb5,0xc2513b,0x334f75,0x918775,
    0x354046,0x437379,0x9c2836,0xe3decf,0x617782,0x354360,0x84866e,0x262929,0x5983a8]
  const rng=seed(7251+i*10731)
  const body=colors[(i*7+Math.floor(i/3)*3)%colors.length]
  const type=(i+Math.floor(i/7))%5
  const top=[1.476,1.694,1.449,1.573,1.807][type],bonnet=[.892,1.004,.86,.917,.999][type]
  const brow=[-.448,-.568,-.427,-.587,-.853][type]
  const rear=[1.199,1.571,.845,1.331,1.694][type],end=[1.89,1.967,1.631,1.876,1.99][type]
  const black=0x1c2123,trim=0x515659,nickel=0xbdbdb9
  const rows=[[-2.105,.682,.236,.635,.097],[-1.958,.858,.209,bonnet-.189,.124],
    [-1.615,.89,.229,bonnet-.075,.108],[-1.133,.905,.224,bonnet-.013,.093],
    [-.331,.909,.222,bonnet+.031,.102],[.821,.908,.229,1.004,.106],
    [1.406,.909,.237,1.022,.134],[1.884,.881,.261,1.008,.141],
    [2.08,.737,.291,.923,.083]]
  // Smooth the transitions where the bonnet and shoulders roll down, while
  // keeping the shut lines and the door character line crisp.
  const bands=rows.map(([z,w,y,h,r])=>[
    [-w+.068,y,z],[w-.068,y,z],[w,y+.093,z],[w,h-r,z],
    [w-.026,h-r*.37,z],[w-r,h,z],[0,h+.027,z],[-w+r,h,z],
    [-w+.026,h-r*.37,z],[-w,h-r,z],[-w,y+.093,z]])
  const normals=bands.map((ring,j)=>ring.map((pt,k)=>{
    const a=bands[Math.max(0,j-1)][k],d=bands[Math.min(j+1,bands.length-1)][k]
    const prev=ring[(k+ring.length-1)%ring.length],next=ring[(k+1)%ring.length]
    const tangent=new T.Vector3().fromArray(next).sub(new T.Vector3().fromArray(prev))
    return tangent.cross(new T.Vector3().fromArray(d).sub(new T.Vector3().fromArray(a))).normalize().toArray()
  }))
  for(let j=1;j<bands.length;j++){
    const p=bands[j-1],q=bands[j],n=normals[j-1],m=normals[j]
    for(let k=0;k<p.length;k++){
      const l=(k+1)%p.length
      b.patch(p[k],p[l],q[l],q[k],body,n[k],n[l],m[l],m[k])
    }
  }
  for(const ring of [bands[0],bands.at(-1)])for(let k=1;k<ring.length-1;k++)
    b.tri(ring[0],ring[k],ring[k+1],body)
  const lift=type===1||type===4
  const frontBase=-1.157,hip=.031+bonnet
  const belt=z=>hip+(1.056-hip)*clamp((z-frontBase)/(end-frontBase),0,1)
  // Three-dimensional rake and crown across each pane. Follow the curved
  // roof section with a rolled seal and the painted cantrail above it.
  const pillars=(k,aft,u,t)=>{
    const z=aft?end+(rear-end)*t:frontBase+(brow-frontBase)*t
    const x=k*u*(.782-.124*t+.017*Math.sin(t*Math.PI))
    const bow=(1-u*u)*(.081-.042*t)
    const y=belt(aft?end:frontBase)+(top-.068-belt(aft?end:frontBase))*t+bow*.31
    return [x,y,z+(aft?1:-1)*bow]
  }
  const seal=0x171c21
  for(const aft of [false,true]){
    const p=(u,t)=>pillars(1,aft,u,t)
    for(let j=-5;j<5;j++){
      const a=j/5,d=a+.2,k=aft?1:-1
      const n=u=>[u*.13,.79,k*(lift&&aft?.974:.72)]
      b.use('windscreen').patch(p(a,0),p(d,0),p(d,1),p(a,1),0x81a7ac,n(a),n(d),n(d),n(a))
      b.use('plastic').bar(p(a,.026),p(d,.026),.018,seal,5)
      b.bar(p(a,.98),p(d,.98),.017,seal,5)
    }
  }
  for(const k of [-1,1]){
    const outer=(t,v)=>{
      const nose=pillars(k,false,1,v),tail=pillars(k,true,1,v)
      const z=nose[2]+(tail[2]-nose[2])*t
      return [nose[0]+k*Math.sin(t*Math.PI)*.041,nose[1]+(tail[1]-nose[1])*t+.026*Math.sin(t*Math.PI)*v,z]
    }
    for(let j=0;j<7;j++){
      const a=j/7,d=(j+1)/7
      const n=u=>[k,.32,(u-.5)*.175]
      b.use('windscreen').patch(outer(a,0),outer(a,1),outer(d,1),outer(d,0),0x85a2ac,n(a),n(a),n(d),n(d))
      const A=outer(a,0),B=outer(d,0)
      b.use('paint').quad(A,B,[B[0],B[1]-.14,B[2]],[A[0],A[1]-.14,A[2]],body)
      b.use('plastic').bar(A,B,.027,black,6)
      b.bar(outer(a,.988),outer(d,.988),.023,black,6)
      b.use('paint').bar(outer(a,1.039),outer(d,1.039),.044,body,8)
    }
    for(const [u,w] of [[0,.032],[.429,.033],[.463,.025],[1,.051]]){
      const a=outer(u,0),d=outer(u,1)
      b.use('plastic').bar(a,d,w,black,8)
    }
    b.use('paint').bar(outer(0,-.079),outer(0,1.024),.056,body,10,.048)
    b.bar(outer(1,-.09),outer(1,1.022),type===2?.136:.106,body,10,.066)
    if(lift){
      b.use('plastic').bar(outer(.817,.014),outer(.809,.995),.038,seal,7)
      b.bar([k*.512,top+.027,brow+.199],[k*.512,top+.046,rear-.105],.022,black,7)
      for(const z of [brow+.246,rear-.169])box(k*.512,top+.012,z,.047,.076,.085,black)
    }
    b.use('plastic').bar([k*.799,bonnet+.081,-.716],[k*.937,bonnet+.12,-.808],.026,black,8)
    b.use('paint').bevel(k*.972,bonnet+.159,-.784,.251,.132,.159,.054,body)
    b.use('plastic').bevel(k*.979,bonnet+.159,-.698,.211,.099,.026,.036,0x485455)
  }
  b.use('paint').pressing([[top-.071,.658,brow-.058,rear+.061,.103],
      [top-.029,.644,brow-.049,rear+.036,.114],[top-.001,.583,brow+.053,rear-.052,.131],
      [top+.013,.451,brow+.185,rear-.191,.162]],body,0,4)
  b.use('plastic')
  b.bevel(0,bonnet+.026,-.737,1.368,.094,.589,.036,black)
  b.box(0,1.019,1.342,1.408,.055,.442,trim)
  const cloth=i%3?0x303534:0x8d7a64
  for(const x of [-.39,.39])for(const z of [.116,.859]){
    const up=top-.246
    b.bevel(x,(up+.864)*.5,z,.431,up-.847,.126,.037,cloth)
    b.bevel(x,up,z+.047,.258,.157,.125,.034,cloth)
  }
  for(let j=0;j<14;j++){
    const p=a=>[.395+.169*Math.cos(a),bonnet+.074+.119*Math.sin(a),-.432+.079*Math.sin(a)]
    b.bar(p(j*Math.PI/7),p((j+1)*Math.PI/7),.015,black,5)
  }
  const hubs=[]
  for(const k of [-1,1]){
    for(const a of [-.815,.166,.929]){
      const y=belt(a)-.061
      const lower=a>.8?.545:.289
      const z=a>.8?a-.165:a-.062
      b.use('plastic').bar([k*.912,y,a],[k*.914,lower,z],.0059,trim,5)
      if(a>0)b.side(k*.918,y-.074,a-.137,.026,.029,.173,.012,nickel)
    }
    b.use('plastic').bar([k*.881,.248,-.973],[k*.881,.248,.963],.049,black,7)
    b.use('paint').bar([k*.897,bonnet-.144,-1.127],[k*.897,.812,1.332],.012,body,6)
    for(const z of [-1.342,1.342]){
      const arch=(a,r,d)=>[k*d,.319+r*Math.cos(a),z+r*Math.sin(a)]
      for(let j=-6;j<6;j++){
        const a=j*Math.PI/12,c=(j+1)*Math.PI/12
        b.quad(arch(a,.304,.918),arch(c,.304,.918),arch(c,.368,.935),arch(a,.368,.935),black)
        b.quad(arch(a,.369,.936),arch(c,.369,.936),arch(c,.383,.891),arch(a,.383,.891),body)
      }
      const hub=roadWheel()
      hub.scale.x=k
      hub.position.set(.824*k,.311,z)
      hubs.push(hub)
    }
    // Wrap the dipped beam and indicator around the shoulder of the nose.
    const lens=(u,v,offset)=>{
      const x=.383+.449*u
      return [k*x,bonnet-.341+.066*u+(.163-.049*u)*v,-2.138+.186*u*u-offset]
    }
    for(let j=0;j<5;j++){
      const a=j*.2,d=(j+1)*.2
      b.use('plastic').quad(lens(a,-.072,0),lens(d,-.072,0),lens(d,1.072,0),lens(a,1.072,0),black)
      b.quad(lens(a,.011,.004),lens(d,.011,.004),lens(d,.906,.004),lens(a,.906,.004),0x67737b)
      b.use('lamp').quad(lens(a,.618,.009),lens(d,.618,.009),lens(d,.788,.009),lens(a,.788,.009),cream)
      if(j===4)b.use('plastic').quad(lens(.855,.11,.009),lens(1,.11,.009),lens(1,.578,.009),lens(.855,.578,.009),0xe58629)
    }
    b.use('metal').disc(...lens(.312,.35,.014),.055,.028,nickel,2,14)
    b.use('lamp').disc(...lens(.312,.35,.03),.04,.018,0xffeacc,2,14)
    b.use('plastic').bevel(.716*k,.349,-2.049,.17,.112,.148,.03,black)
    b.use('lamp').bevel(.71*k,.362,-2.126,.125,.024,.024,.01,0xfff3c2)
    b.use('plastic').bar([k*.463,.809,2.105],[k*.833,.85,2.009],.096,0x7e1816,8)
    b.use('paint').bar([k*.492,.81,2.156],[k*.77,.851,2.075],.059,0xc51b16,8)
    if(lift)b.bar([k*.801,.876,2.025],[k*.73,top-.189,end-.125],.054,0xa3291b,8)
    b.use('plastic').bar([k*.59,.731,2.155],[k*.754,.758,2.097],.016,0xc57d35,6)
  }
  b.use('paint').pressing([[.213,.699,-2.122,-1.742,.111],[.276,.803,-2.131,-1.708,.173],
    [.436,.839,-2.132,-1.71,.196],[bonnet-.301,.823,-2.113,-1.682,.218],
    [bonnet-.179,.768,-2.047,-1.725,.226]],body,0,4)
  b.use('plastic')
  b.bevel(0,.341,-2.128,1.098,.147,.057,.049,black)
  b.bevel(0,bonnet-.248,-2.116,.813,.185,.079,.044,black)
  box(0,bonnet-.179,-2.158,.752,.012,.018,nickel)
  b.disc(0,bonnet-.247,-2.159,.055,.023,nickel,2,14)
  for(const y of [.282,.319,.356,.394])box(0,y,-2.163,1.024,.009,.011,trim)
  b.bevel(0,.316,2.056,1.471,.139,.111,.053,black)
  b.bar([0,top+.049,.764],[0,top-.012,.651],.021,black,4)
  box(0,.909,2.073,.934,.014,.029,nickel)
  if(type===1||type===4){
    b.use('paint').bevel(0,top-.026,rear+.048,1.361,.065,.303,.026,body)
    b.use('plastic').box(0,.271,-1.975,1.426,.122,.312,trim)
    b.box(0,.275,2.07,1.431,.122,.076,trim)
  }else if(type===2){
    b.use('metal').box(0,.947,2.079,1.427,.014,.028,nickel)
    b.use('paint').bevel(0,1.028,1.971,1.463,.057,.216,.026,body)
  }
  for(const k of [-1,1])b.plaque(0,k>0?.711:.475,k>0?2.132:-2.173,.479,.148,vinyl['car'+i%24],k)
  // Dust collects below the belt line, especially behind the wheel arches.
  // Tint individual panels in linear space so metallic highlights survive.
  const age=rng()**2*.67
  for(const kind of ['paint','plastic']){
    const {p,c}=b.parts.get(kind)
    for(let j=0;j<p.length;j+=3){
      const y=p[j+1],z=p[j+2]
      const spray=Math.max(0,.97-y)*(.78+.22*Math.sin(z*4.6-.73))
      const dust=age*spray
      for(let k=0;k<3;k++)c[j+k]=c[j+k]*(1-dust)+[.201,.143,.102][k]*dust
    }
  }
  const car=b.build()
  for(const child of car.children){
    child.castShadow=child.material.name==='paint'
    if(child.material.name==='paint')addCarWear(child,age)
  }
  const low=rollingSet(),fine=new T.Group()
  fine.add(...hubs)
  const brakes=new Batch('red')
  for(const k of [-1,1])brakes.bar([.456*k,.81,2.178],[.744*k,.847,2.109],.051,0xff2420,8)
  brakes.box(0,top-.107,rear+.072,.393,.029,.045,0xff2521)
  const lit=brakes.build()
  car.add(fine,low,lit,shadow(1.991,4.27,-.003,0))
  car.userData={fine,low,brakes:lit,hubs}
  car.userData.signals=[-1,1].map(k=>{
    const s=new Batch('amber')
    s.bevel(k*.765,bonnet-.241,-2.022,.121,.064,.041,.022,0xff8812)
    s.bevel(k*.681,.751,2.143,.16,.041,.023,.019,0xff8812)
    const signals=s.build()
    car.add(signals)
    return signals
  })
  return car
}

let wheelsAtDistance
function rollingSet(){
  if(wheelsAtDistance)return wheelsAtDistance.clone()
  const b=new Batch('tyre')
  for(const k of [-1,1])for(const z of [-1.342,1.342]){
    b.disc(.824*k,.311,z,.318,.212,0x242423,0,20)
    b.disc(.932*k,.311,z,.202,.017,0xa2a5a5,0,16)
    b.disc(.943*k,.311,z,.148,.012,0x666867,0,14)
  }
  wheelsAtDistance=b.build()
  for(const child of wheelsAtDistance.children)child.castShadow=false
  return wheelsAtDistance
}

function addCarWear(mesh,age){
  const attribute=mesh.geometry.attributes.position
  const dust=new Float32Array(attribute.count)
  for(let i=0;i<dust.length;i++)dust[i]=age
  mesh.geometry.addAttribute('age',new T.BufferAttribute(dust,1))
  if(!carFinish){
    const mat=mesh.material.clone()
    mat.name='paint'
    mat.defines={...mesh.material.defines,CAR:1}
    mat.onBeforeCompile=shader=>{
      ibl.call(mat,shader)
      const varying='varying vec3 panel; varying float wear;\n'
      shader.vertexShader=varying+'attribute float age;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        panel=position; wear=age;`)
      shader.fragmentShader=varying+shader.fragmentShader.replace('#include <normal_fragment_begin>',`
        vec3 roadDust=texture2D(roughnessMap, panel.zy*vec2(1.12,.23)).rgb;
        float dirty=wear*(1.-smoothstep(.18,1.21,panel.y+.07*roadDust.g));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.118,.084),dirty*(.23+roadDust.g));
        roughnessFactor+=dirty*.49;
        #include <normal_fragment_begin>`)
    }
    mat.userData.shared=true
    carFinish=mat
  }
  mesh.material=carFinish
}
let carFinish
function trafficPool(scene){
  const models=[]
  let lastTime=0
  // Cars follow the same broken surface as the coach. The four wheel heights
  // set the body, eased so that a sharp edge reads as a jolt and not a jump.
  function settle(m,c,route,dt){
    const sin=Math.sin(c.heading),cos=Math.cos(c.heading)
    const at=(x,z)=>Physics.ground(c.cx+x*cos+z*sin,c.cs-x*sin+z*cos,route)
    const a=at(-.82,1.34),b=at(.82,1.34),d=at(-.82,-1.34),e=at(.82,-1.34)
    const goal=[(a+b+d+e)/4+.009,(a+b-d-e)/5.36,(b+e-a-d)/3.28],now=m.userData.ride
    const k=now&&dt>=0&&dt<.2?1-Math.exp(-dt*16):1
    const ride=now?now.map((n,i)=>n+(goal[i]-n)*k):goal
    m.userData.ride=ride
    m.position.y=ride[0]
    m.rotation.set(ride[1],-c.heading,ride[2],'YXZ')
  }
  return function moveTraffic(g,menu,view){
    const dt=g.time-lastTime
    lastTime=g.time
    const visible=presets[settings.quality].range+64
    for(let j=0;j<Math.max(models.length,g.traffic.length);j++){
      const c=g.traffic[j]
      const distance=c?c.cs-g.cs:Infinity
      const shown=!menu&&Math.abs(distance)<visible
      if(!shown){
        if(models[j]){models[j].visible=false;models[j].userData.ride=null}
        continue
      }
      if(!models[j]){
        const model=trafficCar(j)
        models[j]=model;scene.add(model)
        // Only the body and the turning hubs move, and only while on show.
        model.traverse(o=>{if(o!==model&&!model.userData.hubs.includes(o)){o.updateMatrix();o.matrixAutoUpdate=false}})
        const whenSeen=function(force){if(this.visible)T.Object3D.prototype.updateMatrixWorld.call(this,force)}
        model.updateMatrixWorld=model.userData.fine.updateMatrixWorld=whenSeen
      }
      const m=models[j],parts=m.userData
      m.visible=true
      const near=Math.abs(distance)<94
      m.position.set(c.cx,0,-c.cs)
      if(near)settle(m,c,g.route,dt)
      else m.rotation.set(0,-c.heading,0,'YXZ')
      const close=Math.abs(distance)<46
      if(close&&!parts.fine.visible)parts.fine.matrixWorldNeedsUpdate=true
      parts.fine.visible=close
      parts.low.visible=!close
      if(close)for(const hub of parts.hubs)hub.rotation.set(-c.rotation,hub.position.z<0?-c.steer:0,0,'YXZ')
      parts.brakes.visible=c.braking
      indicators(m,c,g.time)
    }
    return models
  }
}
