#!/usr/bin/env node
'use strict'
// Development only. No automation library or browser flags are needed to play.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url')
const {chromium}=require('playwright-core')
const [dest,...args]=process.argv.slice(2)
if(!dest)throw Error('Specify a capture directory, followed by view names or bench.')
const opts={width:1440,quality:1,adapter:'software',route:0,difficulty:2,frames:32,from:67,speed:15}
const tasks=args.filter(arg=>{
  if(!arg.startsWith('--'))return true
  const [key,value]=arg.slice(2).split('=')
  opts[key]=Number.isFinite(+value)?+value:value
})
const {width,quality,adapter}=opts,height=opts.height||Math.round(width*9/16)
const result={width,height,quality,adapter,errors:[],views:{}}
fs.mkdirSync(dest,{recursive:true})
function save(){fs.writeFileSync(path.join(dest,'report.json'),JSON.stringify(result,null,2))}
function write(name,url){
  fs.writeFileSync(path.join(dest,name),Buffer.from(url.slice(url.indexOf(',')+1),'base64'))
}
function summary(samples){
  const a=samples.slice().sort((a,b)=>a-b),n=a.length
  return {median:(a[n>>1]+a[(n-1)>>1])/2,p90:a[Math.ceil(n*.9)-1],p99:a[Math.ceil(n*.99)-1],mean:a.reduce((s,v)=>s+v,0)/n,max:a.at(-1)}
}
const backends={
  software:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],
  gl:['--use-gl=angle','--use-angle=gl'],
  d3d11:['--use-gl=angle','--use-angle=d3d11'],
}
async function capture(){
  const browser=await chromium.launch({executablePath:process.env.BROWSER||undefined,headless:true,
    args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist','--disable-dev-shm-usage',
      '--no-first-run','--disable-background-timer-throttling',...backends[adapter]]})
  try{
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:!!opts.touch})
    const fail=msg=>{result.errors.push(String(msg).slice(0,4000));console.error(result.errors.at(-1))}
    page.on('pageerror',e=>fail(e.stack||e))
    page.on('console',m=>{
      if(m.type()==='error'||/GL_INVALID|GL_OUT_OF_MEMORY|shader error/i.test(m.text()))fail(m.text())
    })
    page.on('requestfailed',r=>fail(r.url().slice(0,128)))
    await page.addInitScript(({quality,reference,blur})=>{
      window.startLoad=performance.now()
      const raf=window.requestAnimationFrame
      window.requestAnimationFrame=cb=>cb.name==='frame'?0:raf.call(window,cb)
      const storageKey=reference?'dale-view-2':'bbs-view-1'
      if(!localStorage.getItem(storageKey))localStorage.setItem(storageKey,JSON.stringify({quality,...blur===undefined?{}:{blur:!!blur}}))
    },opts)
    await page.goto(pathToFileURL(path.resolve(opts.reference||'.','index.html')).href,{timeout:120000})
    result.launch=await page.evaluate(async opt=>{
      await document.fonts.ready
      await window.renderReady
      const cv=document.querySelector('canvas'),gl=world.gl
      if(!gl)throw Error('No browser WebGL context.')
      const ext=gl.getExtension('WEBGL_debug_renderer_info'),pixel=new Uint8Array(4)
      const sync=window.sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      sync();window.gl=gl
      window.options=opt
      return {ms:performance.now()-startLoad,gpu:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
        browser:navigator.userAgent,size:[cv.width,cv.height],msaa:world.post.coverage,scene:world.post.size,
        error:gl.getError(),stats:world.stats()}
    },opts)
    console.log('Launch',result.launch)
    save()
    if(!tasks.length)tasks.push('chase')
    for(const key of tasks){
      if(key==='check'){
        if(key!==tasks[0])await page.evaluate(()=>{selected=0;menu();frame(last+34)})
        result.check=await require("./check.cjs")(page,dest,opts)
        console.log("Browser checks passed",result.check)
        save();continue
      }
      if(key==='sky'){
        // The cloud panorama for the chosen route, unwrapped.
        await page.evaluate(r=>{selected=r;start();world.draw(g,false,1,0);world.showSky()},opts.route)
        await page.screenshot({path:path.join(dest,'sky.png')})
        continue
      }
      if(key==='launch'){
        await page.screenshot({path:path.join(dest,key+'.png')})
        continue
      }
      await page.evaluate(()=>{
        const opt=options
        window.stage=({route=opt.route,view:which=1,s=0,custom=null,menu:home=false,x,time=4,reverse=false}={})=>{
          selected=route
          if(typeof difficulty!=='undefined')difficulty=opt.difficulty
          if(typeof start!=='function')g=create(routes[route])
          else if(home)menu()
          else start()
          view=which
          const r=g.route.sky
          window.where=(d,t)=>{
            Physics.position(g,roadX(d,r)+(x??(opt.reference?-2.15:-5.55)),d,roadHeading(d,r))
            Physics.project(g)
            g.rotation=d/.55;g.time=t;g.reverse=reverse
          }
          if(!opt.reference)for(const c of g.traffic){
            const d=c.cx-roadX(c.cs,r)
            c.cs+=s;c.cx=roadX(c.cs,r)+d
            c.heading=roadHeading(c.cs,r)+(c.dir<0?Math.PI:0)
          }
          where(s,time)
          if(typeof updateHud==='function')updateHud()
          if(typeof custom==='number'){
            const cars=g.traffic.filter(c=>c.dir===Math.sign(custom)&&c.cs>s).sort((a,b)=>a.cs-b.cs)
            const car=cars[Math.abs(custom)-1],d=car.cs-s,x=car.cx-roadX(car.cs,r)
            window.target=[x-3.81,1.52,d+4.204*car.dir,x,.773,d,47]
          }else window.target=custom
          const cam=world.camera
          if(!cam.aim){
            cam.aim=cam.lookAt
            cam.lookAt=function(...args){
              if(!window.target)return this.aim(...args)
              const [x,y,d,tx,ty,td,fov]=target
              this.position.set(...point(g.s+d,x,y))
              this.fov=fov;this.updateProjectionMatrix()
              return this.aim(new T.Vector3(...point(g.s+td,tx,ty)))
            }
          }
          window.renderShot=()=>world.draw(g,home,view,options.adaptive||home?g.time:0)
        }
      })
      if(key==='profile'){
        const report=await page.evaluate(require('./profile.cjs'))
        for(const [name,samples] of Object.entries(report.times))report.times[name]=summary(samples)
        result.profile=report
        console.log(Object.fromEntries(Object.entries(report.times).map(([k,v])=>[k,Number(v.median.toFixed(2))])))
        if(report.error)fail('WebGL '+report.error)
      }else if(key==='passes'){
        const report=result.passes=await page.evaluate(require('./passes.cjs'))
        console.log('passes: idle estimate',report.idle,'ms, median',report.median,'ms',Object.entries(report.groups).slice(0,12).map(([k,v])=>k+' '+v[0]).join(', '))
        if(report.error)fail('WebGL '+report.error)
      }else if(key==='bench'||key==='motion'){
        const report=await page.evaluate(motion=>{
          const {frames,route,from,speed,reference}=options
          stage({route,s:from})
          const samples=[]
          for(let i=-6;i<frames;i++){
            const t=i/(options.hz||24)
            where(from+t*speed,4+t)
            g.v=speed
            for(const b of g.traffic){
              const q=(b.initial??=b.cs)+t*b.dir*b.cruise,r=g.route.sky
              b.cs=q;b.cx=roadX(q,r)+(b.initialX??=(reference?-2.15*b.dir:b.cx-roadX(b.initial,r)))
              b.heading=roadHeading(q,r)+(b.dir<0?Math.PI:0)
            }
            const start=performance.now()
            renderShot()
            const issued=performance.now()-start
            sync()
            const elapsed=performance.now()-start
            if(i>=0)samples.push({elapsed,issued,...world.stats(),url:motion?gl.canvas.toDataURL('image/jpeg',.96):undefined})
          }
          return {samples,error:gl.getError(),heap:performance.memory?.usedJSHeapSize}
        },key==='motion')
        report.samples.forEach((s,i)=>{
          if(s.url)write('move'+String(i).padStart(3,'0')+'.jpg',s.url)
          delete s.url
        })
        for(const field of ['elapsed','issued','calls','triangles'])report[field]=summary(report.samples.map(s=>s[field]))
        result[key]=report
        console.log(key,report.elapsed,report.issued,report.calls,report.triangles,report.error)
        if(report.error)fail('WebGL '+report.error)
      }else{
        const views={chase:{},oncoming:{custom:-1},saloon:{custom:1},estate:{custom:2},
          crop:{s:129,custom:[-10.38,2.319,2,-16,1.914,8,66]},
          detail:{s:0,custom:[-3.98,1.927,-15.17,-5.55,1.691,-11,54]},
          cross:{s:531,custom:[-.74,1.466,-6,-14,2.189,3,66]},town:{s:461},bridge:{s:1301},river:{s:1384,custom:[-27,6.7,21,-8.86,1.56,-8,61]},
          approach:{s:1208},finish:{s:[3735,4743,5751][opts.route]},stall:{s:21,custom:[-6.93,1.869,-8,-14.4,1.643,1,58]},grazing:{s:26,custom:opts.reference?[3.78,.36,-6,3.69,.47,12,62]:[7,.36,-6,6.9,.47,12,62]},depth:{s:125},
          cab:{view:0,s:28},menu:{menu:true},overhead:{view:2,s:37},wet:{s:61,route:2},dusk:{s:82,route:1},
          pylon:{route:1,s:1176},stays:{route:1,s:1237},delta:{route:1,s:1264,custom:[-66,17,50,-5,8,1,68]},
          hill:{route:2,s:704},bazaar:{route:2,s:259},channel:{route:2,s:2414},side:{s:34,custom:[-11.8,1.58,4,-5.55,1.82,-5.8,59]},reverse:{view:0,s:40,reverse:true},
          custom:opts, ...JSON.parse(process.env.VIEWS||'{}')}
        if(!views[key])throw Error('Unknown view '+key)
        const report=await page.evaluate(params=>{
          stage(params)
          for(let i=0;i<(options.passes||2);i++)renderShot()
          // Effects need history: drive the real simulation for a while.
          if(params.play){
            const {speed=30,seconds=1,keys:held={}}=params.play
            g.v=speed;g.vx=speed*Math.sin(g.heading);g.vs=speed*Math.cos(g.heading);g.gear=speed>30?7:4;g.started=true
            if(params.play.traffic===false)for(const c of g.traffic)c.cs+=c.cs>g.cs?600:-600
            if(params.play.ahead){
              // Park one car across the coach's path for a certain impact.
              const c=g.traffic.find(c=>c.dir>0)
              c.cs=g.cs+params.play.ahead;c.cx=roadX(c.cs,g.route.sky)+g.x+(params.play.offset||0)
              c.v=c.vx=c.vs=c.target=c.cruise=0;c.stunned=9;c.heading=roadHeading(c.cs,g.route.sky)+.3
            }
            for(let i=0;i<seconds*60;i++){tick(g,1/60,held);renderShot()}
          }
          for(const a of document.getAnimations())if(Number.isFinite(a.effect.getComputedTiming().endTime))a.finish()
          const hits=[]
          if(options.pick){
            const ray=new T.Raycaster(),[x,y]=options.pick.split(',').map(Number)
            ray.setFromCamera(new T.Vector2(2*x/gl.canvas.width-1,1-2*y/gl.canvas.height),world.camera)
            for(const {object:m,point:p,faceIndex:n} of ray.intersectObjects(world.pose.parent.children,true).slice(0,14)){
              hits.push([m.name,m.material.name,m.material.type,n,...p.toArray().map(a=>a.toFixed(2))])
            }
          }
          return {hits,stats:world.stats(),matrix:world.camera.matrixWorld.elements,fov:world.camera.fov,time:g.time,
            s:g.s,mode,view,error:gl.getError(),url:gl.canvas.toDataURL()}
        },views[key])
        write(key+'.png',report.url);delete report.url
        if(opts.hud||key==='chase'||key==='menu')await page.screenshot({path:path.join(dest,key+'-ui.png'),timeout:90000})
        result.views[key]=report
        console.log(key,report.stats,report.error)
        if(report.error)fail('WebGL '+report.error)
      }
      save()
    }
    if(result.errors.length||result.launch.error)process.exitCode=1
  }finally{await browser.close()}
}
capture().catch(e=>{console.error(e);process.exitCode=1}).finally(save)
