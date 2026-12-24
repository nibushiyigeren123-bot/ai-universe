// Local capture apparatus. The shipping HTML supplies every simulation step and the 3D scene.
// This clock supplies the sample interval and the same camera / speed controls as a spectator.
'use strict';
const kit=require('./testkit.cjs'),E=require('./sim/engine.js'),fs=require('fs'),path=require('path');
const seed=319,seconds=104,tourLength=40;
async function stage(b,fps,deviceScaleFactor=1,tour=false){
 const ctx=await b.newContext({viewport:{width:1680,height:720},deviceScaleFactor,offline:true});
 const p=await ctx.newPage();
 const errors=[];
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,330))}});
 p.on('pageerror',e=>{errors.push(String(e));console.log(String(e).slice(0,400))});
 p.captureErrors=errors;
 await p.addInitScript(({init,fps,tour})=>{
   const base=Date.now();init.savedAt=base;
   localStorage.setItem('aster.live.v3e.world2',JSON.stringify(init));
   let redraw,at=0;const raf=requestAnimationFrame.bind(window);
   window.requestAnimationFrame=cb=>cb.name==='redraw'?(redraw=cb,-1):raf(cb);
   Date.now=()=>base+Math.floor(at);Object.defineProperty(performance,'now',{value:()=>at});
   let count=0;
   window.filmTick=()=>{
     const api=window.universe,now=++count/fps;
     at=now*1000;redraw(at);
     // Observation commands only. The movie never sends an action to a simulated actor.
     if(tour){
       if(count===4*fps)api.cmd('focus','grok');
       if(count===8*fps){api.cmd('angle');api.cmd('speed',4)}
       if(count===13*fps){api.cmd('angle');api.cmd('speed',16)}
       if(count===19*fps){api.cmd('home');api.cmd('speed',1)}
       if(count===21*fps)api.cmd('orbits');
       if(count===24*fps)api.cmd('focus','qwen');
       if(count===30*fps)api.cmd('focus','apple');
       if(count===36*fps){api.cmd('home');api.cmd('orbits')}
       return now
     }
     if(count===40*fps)api.cmd('focus','doubao-1');
     if(count===44*fps)api.cmd('speed',16);
     if(count===49*fps)api.cmd('speed',1);
     if(count===54*fps){api.cmd('scope',-1);api.cmd('speed',16)}
     if(count===59*fps)api.cmd('speed',64);
     if(count===66*fps){api.cmd('scope',1);api.cmd('speed',4)}
     if(count===69*fps)api.cmd('focus','doubao-1');
     if(count===74*fps)api.cmd('speed',1);
     if(count===83*fps)api.cmd('speed',4);
     if(count===89*fps)api.cmd('speed',1);
     if(count===96*fps)api.cmd('focus','doubao-26');
     return now
   };
 },{init:{format:'ai-universe-v3',owner:0,number:0,state:E.create(seed),frac:.0001,view:{speed:1,paused:false,scope:0,auto:!tour,focus:'',orbits:true,labels:true}},fps,tour});
 await p.goto(kit.def);
 await p.waitForFunction(()=>!!window.universe,null,{timeout:24000});
 await p.addScriptTag({path:path.resolve(__dirname,'film-overlay.js')});
 await p.evaluate(flag=>{window.filmPanel=window.buildFilmPanel(flag)},tour);
 return p
}
module.exports={stage,seconds,seed,tourLength};
if(require.main===module)(async()=>{
 const b=await kit.launch(),fps=10,tour=process.argv.includes('--tour');
 try{
  const p=await stage(b,fps,1,tour);
  for(const t of tour?[.1,3.4,4.6,5.4,7.5,8.8,9.9,11,12.7,13.7,14.6,16.5,18.8,20.4,21.4,23.6,24.8,25.5,27.5,29.6,30.4,30.9,31.8,33.4,35.4,37.4,39.8]:[0.1,4.1,8.4,12,18.5,21,25.5,30.6,33.3,36.2,38.5,43.2,47,50.8,56,60,66,72,77,81.7,86,93.2,95,98,103.8]){
    const res=await p.evaluate(({t,fps})=>{
       let n;while((window.index||0)<Math.round(t*fps)){
         n=filmTick();window.index=(window.index||0)+1
       }
       filmPanel.draw(n);
       let {t:clock,rendered,camera}=universe.debug();
       const c=document.createElement('canvas');c.width=840;c.height=360;c.getContext('2d').drawImage(filmPanel.sheet,0,0,840,360);
       return {clock,rendered,k:camera.shot,frame:c.toDataURL('image/png').split(',')[1]}
    },{t,fps});
    console.log(t,res.clock,res.k,res.rendered);
    fs.writeFileSync((tour?'qa/guide-':'qa/film-')+Math.round(t*10)+'.png',Buffer.from(res.frame,'base64'))
  }
  if(p.captureErrors.length)throw Error('Capture errors')
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,640));process.exitCode=1});