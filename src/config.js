'use strict'
// Nominal vehicles per kilometre per lane. Local gaps change as queues form.
// Difficulty affects only the number of drivers in the streaming window.
const difficulties=Object.freeze([
  {id:'easy',name:'Easy',density:5},
  {id:'medium',name:'Medium',density:9},
  {id:'hard',name:'Hard',density:14}
].map(Object.freeze))
if(typeof module!=='undefined')module.exports=difficulties
