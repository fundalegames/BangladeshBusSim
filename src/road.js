'use strict'
// Metres along S run towards -Z. All consumers sample the same centreline.
const Road=(()=>{
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))
  function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
  const laneWidth=3.7,edge=2*laneWidth+.46
  const lane=(dir,i)=>-dir*laneWidth*(1.5-i)
  // Ease onto and off a straight fairway so the two stay fans share an axis.
  function payra(s){
    const u=Math.abs(s-1344)
    const t=Math.max(0,u-252)
    const v=Math.min(t/168,1)
    const distance=t<168?168*v*v*v*(1-.5*v):t-84
    return 1008+Math.sign(s-1344)*distance
  }
  function centre(s,i=0){
    if(i===1){
      const t=payra(Math.max(41,s))-41
      return 16.1*(Math.cos(t/91)-1)+12.7*(1-Math.cos(t/185))+3.35*(Math.cos(t/53)-1)
    }
    if(i===2){
      const t=Math.max(0,s-45)
      return 10.8*(1-Math.cos(t/72))+10.4*(1-Math.cos(t/151))+3.9*(Math.cos(t/45)-1)
    }
    const t=Math.max(0,s-58)
    return 14.8*(1-Math.cos(t/114))+9.8*(1-Math.cos(t/207))+3.45*(1-Math.cos(t/63))
  }
  function heading(s,i){return Math.atan(centre(s+.5,i)-centre(s-.5,i))}
  return {centre,heading,laneWidth,edge,lane,seed,clamp}
})()
const {clamp,seed,centre:roadX,heading:roadHeading}=Road
if(typeof module!=='undefined')module.exports=Road
