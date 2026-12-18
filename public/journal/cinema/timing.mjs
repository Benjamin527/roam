// Serialized into the authenticated player with its private transport metadata.
export function createTiming(Ec, names, Tf) {
function isScenic(p){
 return p.road && Ec[p.i]===1 && /观光|海景|景观|scenic/i.test(names[p.i])
}
// The photo interval is independent of time spent in the moving 3D scene.
function pace(p,count){
 if(!p.road)return {base:count?2:3.3,hold:5,quick:count?3.7:2.5}
 if(isScenic(p))return {base:16,hold:5,quick:4.6}
 if(Ec[p.i]===1)return {base:6,hold:3.5,quick:3.5}
 if(Ec[p.i]===2)return {base:5,hold:3.5,quick:3.5}
 return {base:3,hold:2.5,quick:count?2.5:2}
}
function cameraU(part,u){
 // Take a shorter shot of the same route instead of accelerating all the scenery.
 if(!part.road||isScenic(part))return u
 const span=Math.min(1,part.length/Tf[part.i])
 return .5+(u-.5)*span
}
// Compact the intervals between pictures separately from the pictures themselves.
function quickTiming(p){
 const n=p.inserts.length
 const plan=pace(p,n)
 if(!n)return {travel:plan.quick,hold:0}
 if(!p.road)return {travel:.7,hold:1.5}
 if(isScenic(p))return {travel:2.6,hold:2}
 if(Ec[p.i]===1||Ec[p.i]===2)return {travel:1.4,hold:1.3}
 return {travel:1.1,hold:1.4}
}
function shotFrames(p,quick,fps=24){
 const {travel,hold}=quickTiming(p)
 return Math.round(fps*(quick?travel+hold*p.inserts.length:p.end-p.start))
}
function sourceTime(p,fraction,short){
 if(!short)return p.start+(p.end-p.start)*fraction
 const {travel,hold}=quickTiming(p)
 const rate=travel/p.length
 let remaining=fraction*(travel+hold*p.inserts.length),cursor=p.start
 for(const photo of p.inserts){
   const gap=(photo.begin-cursor)*rate
   if(remaining<gap)return cursor+remaining/rate
   remaining-=gap
   if(remaining<hold)return photo.begin+remaining/hold*(photo.end-photo.begin)
   remaining-=hold
   cursor=photo.end
 }
 return Math.min(p.end-1e-6,cursor+remaining/rate)
}

return {pace, cameraU, isScenic, shotFrames, sourceTime}
}
