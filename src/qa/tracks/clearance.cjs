'use strict'
// Independent phases provide a stronger collision test than a single time sweep.
// If samples are spaced by 2pi/N in eccentric anomaly, each point lies within
// a*pi/N of a sample (ellipse derivative <= a). Subtract both errors for a
// conservative lower bound on the continuous minimum.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
global.window=global
require('../../vendor/three.min.js');require('../../orbit.js')
const {tracks,trajectory,centers,tau,belts}=Orbits
const paths=[]
for(const brand of Object.keys(tracks))paths.push({id:brand,...trajectory({brand,home:0})})
for(let home=1;home<4;home++)for(let slot=0;slot<7;slot++)paths.push({id:home+'/'+slot,...trajectory({home,slot})})
// Growth upper bound 1.15. Include branch moons out to 2.1 radius plus oscillation and diameter,
// and analytic ring envelopes. Belts use a radial guard band around the mass centre.
const guards={gpt:47,claude:43,gemini:51,ds:53,grok:44,qwen:54,apple:58,glm:77,mistral:96,llama:75,doubao:86,kimi:40,minimax:43}
for(const p of paths){
 p.guard=guards[p.id]||2.71*p.r
 p.lo=p.a*(1-p.e);p.hi=p.a*(1+p.e)
 assert.ok(p.lo-p.guard>75)
 const t=p.span*.127
 assert.ok(p.at(t).distanceTo(p.at(t+p.span))<1e-7)
}
const N=3072
function samples(p){
 if(!p.pts)p.pts=Array.from({length:N},(_,i)=>p.point(tau*i/N))
 return p.pts
}
function nearest(a,b){
 const aPts=samples(a),bPts=samples(b)
 let best=Infinity
 for(const p of aPts)for(const q of bPts){
  const dx=p.x-q.x,dy=p.y-q.y,dz=p.z-q.z
  const d=dx*dx+dy*dy+dz*dz
  if(d<best)best=d
 }
 return Math.sqrt(best)
}
const report={sampleCount:N,tracks:paths.length,pairs:0,byHome:{},minimum:{bound:Infinity},closestComets:{bound:Infinity},low:[],belts,screens:[]}
for(let home=0;home<4;home++){
 const group=paths.filter(o=>o.home===home)
 assert.equal(new Set(group.map(p=>p.a)).size,group.length)
}
for(let i=0;i<paths.length;i++)for(let j=0;j<i;j++){
 const a=paths[i],b=paths[j],distance=centers[a.home].distanceTo(centers[b.home])
 let lower=distance?distance-a.hi-b.hi:Math.max(a.lo-b.hi,b.lo-a.hi)
 const radial=lower-a.guard-b.guard
 let method='radial',sampled=null
 if(radial<20||((a.e>.1||b.e>.1)&&radial<250)){
   sampled=nearest(a,b)
   lower=Math.max(lower,sampled-Math.PI*(a.a+b.a)/N)
   method='grid+radial'
 }
 const bound=lower-a.guard-b.guard
 const item={a:a.id,b:b.id,bound,centerDistance:lower,method,sampled}
 report.pairs++
 if(bound<report.minimum.bound)report.minimum=item
 if(bound<report.closestComets.bound&&(a.e>.1||b.e>.1))report.closestComets=item
 if(bound<25)report.low.push(item)
 const key=a.home===b.home?String(a.home):'cross'
 if(!report.byHome[key]||bound<report.byHome[key].bound)report.byHome[key]=item
}
for(const [W,H]of [[1360,768],[1680,720]])for(const pitch of [.58,.62,.72])for(const distance of [3700,4000,4100]){
 const {sin,cos,tan,PI}=Math,k=H/(2*tan(19*PI/180))
 const bodies=paths.filter(p=>!p.home).map(p=>{
  const v=p.at(0),d=distance-v.z*cos(pitch)-v.y*sin(pitch)
  return {id:p.id,x:W/2+k*v.x/d,y:H/2+k*(v.z*sin(pitch)-v.y*cos(pitch))/d,r:k*p.guard/d}
 })
 bodies.push({id:'sun',x:W/2,y:H/2,r:k*76/distance})
 let gap=Infinity,pair
 for(const a of bodies)for(const b of bodies)if(a!==b){
    const dist=Math.hypot(a.x-b.x,a.y-b.y)-a.r-b.r
    if(dist<gap){gap=dist;pair=[a.id,b.id]}
 }
 const margin=Math.min(...bodies.map(p=>Math.min(p.x,W-p.x,p.y-68,H-72-p.y)-p.r))
 report.screens.push({W,H,pitch,distance,gap,pair,margin})
}
fs.writeFileSync(path.join(__dirname,'clearance-'+Date.now()+'.json'),JSON.stringify(report,null,2),{flag:'wx'})
console.log(JSON.stringify({pairs:report.pairs,min:report.minimum,comets:report.closestComets,onscreen:report.screens.sort((a,b)=>a.gap-b.gap)[0],margin:report.screens.sort((a,b)=>a.margin-b.margin)[0]}))
assert.ok(report.minimum.bound>0)
assert.ok(report.screens.every(c=>c.gap>0&&c.margin>0))
