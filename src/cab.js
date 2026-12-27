'use strict'
// Vehicle coordinates in metres, cab front near z=0, driver looking down -Z.
function makeCab(){
  const seat=.636, width=1.225
  const root=new T.Group(),head=new T.Group(),eyes=new T.Group()
  root.add(head);head.add(eyes)
  const b=new Batch('plastic'),box=b.box.bind(b),black=0x151b21,trim=0x37414a,ash=0x78808a
  const face=.058
  const roof=3.196
  const floor=1.19
  const eyeY=2.55
  const eyeZ=1.432
  const interior=new T.Group()
  root.add(interior)
  const mirrors=[]
  box(0,floor,1.19,width*2,.12,2.45,black)
  box(0,roof,1.15,2*width+.1,.16,2.5,0x6f7477)
  box(0,2.09,2.28,width*2,2.18,.12,trim)
  box(0,roof-.095,1.13,.44,.028,.18,cream)
  for(const k of [-1,1]){
    const x=k*width
    box(x,1.59,1.11,.096,.94,2.22,trim)
    box(x,2.92,1.12,.11,.19,2.33,trim)
    box(x,2.53,1.97,.13,1.13,.49,trim)
    box(x,2.4,.15,.115,1.35,.135,black,0,.115)
    box(x*.975,2.44,.167,.073,1.27,.084,ash,0,.115)
    box(x*.954,1.89,1.2,.12,.095,.89,black)
    box(x*.942,1.98,.81,.06,.045,.24,steel)
    box(x*.91,1.83,.92,.125,.054,.12,trim)
    box(x*.982,2.077,1.04,.09,.037,1.64,black)
    box(x*.972,2.851,1.02,.084,.048,1.66,black)
    box(x*.5,roof-.17,.22,width*.89,.22,.063,trim,0,-.32)
    box(x*.5,roof-.272,.264,width*.86,.023,.027,black)
    box(x*.5,2.095,face+.026,.94,.024,.034,black,k*.08)
    box(x*.68,2.034,face+.047,.47,.021,.025,black,k*-.24)
    // Side glass, mirror arm and casing.
    b.use('window')
    box(x,2.46,1,.009,.79,1.58,0xbdddef)
    b.use('plastic')
    const mx=k*(width+.39)
    box(x+k*.18,2.78,.21,.49,.048,.069,black)
    box(mx,2.46,.19,.254,.62,.124,black,0,0,-k*.29)
    box(mx,2.10,.21,.238,.16,.12,black,0,0,-k*.29)
    const pane=new T.Mesh(new T.PlaneBufferGeometry(.228,.557),new T.MeshBasicMaterial({color:0xffffff}))
    pane.position.set(mx-k*.021,2.458,.256)
    pane.rotation.y=-k*.29
    const uv=pane.geometry.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i))
    const cam=new T.PerspectiveCamera(54,.5,.09,175)
    cam.position.set(mx,2.46,.324)
    cam.rotation.order='YXZ'
    cam.rotation.y=Math.PI+k*.089
    cam.rotation.x=-.16
    interior.add(pane,cam)
    mirrors.push({cam,pane})
    // Seat frame, fabric panels and bolsters.
    const sx=k*Math.abs(seat)
    box(sx,floor+.23,1.36,.42,.47,.46,black)
    b.use('fabric')
    box(sx,1.71,1.33,.51,.14,.56,0x465b66)
    box(sx,2.09,1.61,.5,.78,.135,0x445562,0,.12)
    box(sx,2.5,1.7,.32,.23,.164,trim)
    for(const sign of [-1,1])box(sx+sign*.252,2.1,1.55,.067,.77,.19,trim,0,.12)
    b.use('plastic')
  }
  b.use('window')
  box(0,2.49,face,2*width,.99,.008,0xdbeef4)
  b.use('plastic')
  box(0,3,face+.045,2*width,.194,.15,black)
  box(0,1.49,.21,width*2,.59,.45,trim)
  box(0,1.907,.076,width*2,.126,.39,black)
  box(0,1.961,.076,width*1.98,.052,.39,0x424e53)
  box(-seat,1.79,.49,.84,.38,.54,trim)
  for(let i=-10;i<11;i++)box(i*.092,1.992,.139,.073,.014,.135,black)
  const clusterZ=.337
  box(seat,1.925,clusterZ,.789,.324,.206,black,0,-.2)
  box(seat,2.081,clusterZ,.826,.037,.237,0x20282f,0,-.07)
  box(seat,1.92,clusterZ+.105,.716,.278,.037,ash,0,-.2)
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=384
  const texture=new T.CanvasTexture(canvas)
  texture.encoding=T.sRGBEncoding;texture.anisotropy=4;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter
  const screen=new T.Mesh(new T.PlaneBufferGeometry(.696,.254),new T.MeshBasicMaterial({map:texture}))
  screen.position.set(seat,1.923,clusterZ+.13)
  screen.rotation.x=-.2
  interior.add(screen)
  const ctx=canvas.getContext('2d')
  function textAt(t,x,y,size,ink='#edfdfa'){
    ctx.fillStyle=ink;ctx.font='bold '+size+'px monospace';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText(String(t),x,y)
  }
  function dial(x,value,max,title,marks){
    const y=191
    for(let i=0;i<=marks*5;i++){
      const theta=(-.75+i/(marks*5)*1.5)*Math.PI
      const r=i%5?142:130
      for(let j=r;j<=150;j+=3){
        ctx.fillStyle=i>marks*4.35?'#ff7659':'#c5e9eb'
        ctx.fillRect(x+Math.sin(theta)*j-2,y-Math.cos(theta)*j-2,4,4)
      }
      if(!(i%5))textAt(Math.round(max*i/(marks*5)),x+Math.sin(theta)*103,y-Math.cos(theta)*103,22)
    }
    textAt(title,x,y+73,22,'#93ccdb')
    const theta=(-.75+clamp(value/max,0,1)*1.5)*Math.PI
    for(let i=0;i<128;i++){ctx.fillStyle='#ff5526';ctx.fillRect(x+Math.sin(theta)*i-3,y-Math.cos(theta)*i-3,6,6)}
    ctx.fillStyle='#b0c0c8';ctx.fillRect(x-9,y-9,18,18)
  }
  const wheel=new T.Group(),lever=new T.Group()
  interior.add(wheel,lever)
  const l=new Batch('plastic')
  const consoleX=-.106
  box(consoleX,1.622,.722,.454,.58,.475,trim)
  box(consoleX,1.935,.754,.408,.078,.454,black)
  box(consoleX,1.977,.784,.073,.012,.323,ash)
  l.box(0,.109,0,.038,.205,.035,steel)
  l.disc(0,.215,0,.042,.099,black,0,20)
  l.disc(0,.215,0,.034,.103,0xf1743c,0,20)
  lever.add(l.build());lever.position.set(consoleX,1.979,.777)
  {
    const rim=new T.Mesh(new T.TorusBufferGeometry(.223,.022,10,48),finish('leather',0x1d2328))
    wheel.add(rim)
    const spokes=new Batch('leather')
    spokes.disc(0,0,0,.085,.071,black,2,32)
    spokes.disc(0,0,.038,.056,.01,steel,2,32)
    spokes.plaque(0,0,.045,.087,.051,vinyl.crest)
    for(const k of [-1,1]){
      spokes.box(k*.133,-.013,0,.163,.056,.039,trim,k*.15)
      spokes.box(k*.122,-.016,.022,.085,.033,.012,black,k*.15)
      spokes.box(k*.052,-.135,0,.026,.15,.033,steel,k*.195)
    }
    wheel.add(spokes.build())
    wheel.position.set(seat,1.823,.788)
    wheel.rotation.order='XYZ';wheel.rotation.x=-.82
    box(seat,1.683,.678,.149,.48,.17,black,0,.79)
    box(seat-.17,1.83,.72,.31,.029,.04,black)
    for(const dx of [-.09,.106])box(seat+dx,1.32,.751,.094,.029,.186,black,0,.67)
  }
  for(let i=0;i<6;i++){
    const x=consoleX+-(.29+i*.072)
    box(x,1.992,.561,.057,.048,.108,black)
    box(x,2.021,.562,.044,.019,.069,i===1?0xe4682f:ash)
    box(x,2.036,.578,.023,.012,.007,i<3?0x47d9aa:cream)
  }
  // Centre console information display. The coach switches it to a
  // bumper-mounted rear camera in reverse, leaving the driver's view free.
  const aux=document.createElement('canvas')
  aux.width=512;aux.height=256
  const auxCtx=aux.getContext('2d'),auxMap=new T.CanvasTexture(aux)
  auxMap.encoding=T.sRGBEncoding
  const sign=-1,auxX=sign*.634
  const panel=new T.Mesh(new T.PlaneBufferGeometry(.407,.209),new T.MeshBasicMaterial({map:auxMap}))
  panel.position.set(auxX,2.067,.378)
  panel.rotation.set(-.196,-sign*.236,0,'YXZ')
  box(auxX+sign*.018,2.052,.298,.46,.29,.119,black,0,-.196,-sign*.236)
  interior.add(panel)
  let reverseCam
  {
    reverseCam=new T.PerspectiveCamera(74,2,.083,65)
    reverseCam.rotation.set(-.513,Math.PI,0,'YXZ')
    reverseCam.position.set(0,3.32,11.962)
    const monitor=new T.Mesh(new T.PlaneBufferGeometry(.407,.209),new T.MeshBasicMaterial())
    monitor.position.copy(panel.position);monitor.rotation.copy(panel.rotation)
    interior.add(reverseCam,monitor)
    mirrors.push({cam:reverseCam,pane:monitor,reverse:true})
  }
  for(const side of [-1,1]){
    const vx=seat+side*.447
    box(vx,1.906,.428,.095,.215,.168,black)
    for(let j=0;j<7;j++)box(vx,1.833+j*.024,.526,.083,.008,.03,ash,0,.2)
  }
  box(seat,1.696,.468,.82,.141,.128,trim)
  for(let j=0;j<12;j++)box(seat-.342+j*.062,1.706,.54,.048,.055,.028,j===4?0xc1362c:black)
  for(const x of [-.89,.89]){
    box(x,2.827,.166,.172,.032,.044,black)
    box(x,2.835,.189,.116,.014,.008,0x97a5ac)
  }
  b.plaque(-seat,1.855,.779,.489,.082,vinyl.turbo)
  // Sculpted binnacle, grab rail, stitched dash pad, two-piece shade.
  b.use('leather').bevel(seat,2.083,clusterZ+.018,.837,.061,.257,.026,black)
  b.bevel(-.654,1.959,.693,.872,.059,.135,.027,0x192928)
  b.use('metal').bar([-1.159,1.93,.779],[-.182,1.93,.779],.021,0x9d9180,12)
  for(const x of [-1.139,-.202])b.bar([x,1.926,.779],[x,1.83,.653],.021,trim,10)
  b.use('fabric').bevel(.606,2.981,.288,1.08,.219,.06,.041,0x14332f)
  b.use('plastic').bevel(.616,2.873,.295,1.028,.018,.076,.007,black)
  b.plaque(-.607,2.979,.296,.771,.081,vinyl.script)
  for(const x of [-1.144,-.989,-.22,.172,.873,1.106]){
    b.use('metal').disc(x,2.959,.329,.013,.012,steel,2,12)
  }
  for(const k of [-1,1]){
    const w=k*1.177
    b.use('plastic').bar([w,2.101,.28],[w,2.731,.351],.029,0x19211d,12)
    b.use('metal').bar([w,2.156,.298],[w,2.689,.356],.017,steel,10)
    b.use('leather').bevel(w*.969,1.941,1.116,.129,.088,.833,.028,black)
  }
  interior.add(b.build())
  let cache='',lastAux=''
  function update(g,motion){
    const remaining=Math.round(distance(g)),stop=g.route.destination
    const info=[stop,remaining,g.signal].join()
    if(info!==lastAux){
      lastAux=info
      auxCtx.fillStyle='#081b24';auxCtx.fillRect(0,0,512,256)
      auxCtx.textAlign='center';auxCtx.textBaseline='middle'
      auxCtx.fillStyle='#9edbbb';auxCtx.font='bold 32px sans-serif'
      auxCtx.fillText('ROUTE '+g.route.code+'    /    FINISH',256,38)
      auxCtx.font='bold 52px sans-serif';auxCtx.fillStyle='#fff6cc'
      auxCtx.fillText(stop,256,115,488)
      auxCtx.font='bold 45px monospace';auxCtx.fillStyle='#6ddef5'
      auxCtx.fillText(g.done?'FINISH':remaining+' m',256,203)
      auxMap.needsUpdate=true
    }
    panel.visible=!g.reverse
    if(reverseCam)mirrors[2].pane.visible=g.reverse
    const speed=Math.abs(g.v)*3.6
    const blink=Math.floor(g.time*2.5)%2===0
    const gear=g.reverse?'R':'D'+g.gear
    const rev=g.rpm/100
    const key=[speed.toFixed(1),gear,Math.round(rev*10),g.signal&&blink,g.shift>0,g.braking].join()
    if(cache!==key){
      cache=key
      ctx.fillStyle='#091824';ctx.fillRect(0,0,1024,384)
      dial(184,speed,220,'KM/H',11)
      dial(840,rev,32,'RPM ×100',8)
      textAt(gear,512,68,50,'#73f7cc')
      textAt(Math.round(speed),512,171,118)
      textAt('KM/H',512,265,32,'#ffc567')
      textAt(g.braking?'BRAKE':g.shift?'SHIFT':'RD 07',512,333,29)
      if(g.signal&&blink)textAt(g.signal<0?'◀':'▶',512+g.signal*101,69,50,'#65ff31')
      texture.needsUpdate=true
    }
    wheel.rotation.z=-(g.steer||0)*17
    lever.rotation.x=g.reverse?.42:-.28
    const track=g.bounce*.34
    head.position.set(seat,eyeY+(motion?track:0),eyeZ+(motion?clamp(g.accel||0,-6,4)*.004:0))
  }
  // Preserve the body silhouette in the sun's depth pass when the closed
  // exterior shell is hidden around the driver's eyes.
  const shade=new T.Mesh(new T.BoxBufferGeometry(2.55,2.8,9.94),
    new T.MeshBasicMaterial({depthWrite:false,colorWrite:false}))
  shade.position.set(0,1.866,6.763)
  shade.castShadow=true
  root.add(shade)
  return {root,interior,head,eyes,mirrors,update,screen,wheel,lever}
}
