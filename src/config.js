'use strict'
// Nominal vehicles per kilometre per lane. Local gaps change as queues form.
// Difficulty affects only the number of drivers in the streaming window.
const difficulties=Object.freeze([
  {id:'easy',name:'Easy',density:5},
  {id:'medium',name:'Medium',density:9},
  {id:'hard',name:'Hard',density:14}
].map(Object.freeze))
// Nitrous. A full tank lasts `duration` seconds and refills in `recharge`
// seconds, after `delay` seconds off the button. `unlimited` never drains it.
const nitrous={duration:4.6,recharge:12,delay:.9,restart:.12,attack:.16,release:.34,
  accel:15.5,topKph:340,unlimited:false}
if(typeof module!=='undefined')module.exports={difficulties,nitrous}
