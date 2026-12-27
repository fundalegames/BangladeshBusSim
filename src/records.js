'use strict'
function clockText(seconds){
  const t=Math.round(Math.max(0,seconds)*1000)
  const two=v=>String(v).padStart(2,'0')
  return two(Math.floor(t/60000))+':'+two(Math.floor(t/1000)%60)+'.'+String(t%1000).padStart(3,'0')
}
function recordBook(storage){
  const session=new Map()
  function key(route,level){return 'bbs.best.1.'+route.code+'.'+level.id}
  function read(route,level){
    const name=key(route,level)
    let ms
    try{ms=Number(storage().getItem(name))}catch{}
    if(!Number.isSafeInteger(ms)||ms<=0)ms=Infinity
    return Math.min(session.get(name)??Infinity,ms)/1000
  }
  function finish(g,level){
    if(!g.done)throw Error('Cannot record an unfinished run')
    const time=Math.round((g.elapsed+g.penalty)*1000)
    const old=read(g.route,level)
    if(time>=Math.round(old*1000))return {record:false,best:old}
    const name=key(g.route,level)
    session.set(name,time)
    let saved=false
    try{storage().setItem(name,String(time));saved=true}catch{}
    return {record:true,best:time/1000,saved}
  }
  return {read,finish}
}
if(typeof module!=='undefined')module.exports={clockText,recordBook}
