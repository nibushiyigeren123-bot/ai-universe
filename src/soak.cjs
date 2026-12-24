'use strict';
const {launch,open,def,shot}=require('./testkit.cjs');
const E=require('./sim/engine.js'),fs=require('fs'),assert=require('node:assert/strict');
const initialConfig=()=>({speed:1,paused:false,scope:0,auto:true,labels:true,orbits:true,focus:''});
const key='aster.live.v3e.world2',now=1798142850000;
const state=E.create(20261224);
const origin={format:'ai-universe-v3',owner:1,number:1,savedAt:now,frac:.357,state,view:initialConfig()};
const records={};
async function mount(b,hours=0,paused=false,speed=1){
 let o={...origin,view:{...initialConfig(),paused,speed},savedAt:now-hours*3600000};
 const p=await open(b,1104,624,def,'('+function(payload){
    const {key,o,wall}=payload;
    if(!sessionStorage.getItem('seeded')){localStorage.setItem(key,JSON.stringify(o));sessionStorage.setItem('seeded','1')}
    const raf=window.requestAnimationFrame.bind(window);
    let next=null;let at=0;window.wall=wall;
    Date.now=()=>window.wall;
    Object.defineProperty(performance,'now',{value:()=>at,configurable:true});
    // Only move this application's clock explicitly. Keep the actual renderer and UI in the loop.
    window.requestAnimationFrame=fn=>fn.name==='redraw'?(next=fn,-1):raf(fn);
    window.frame=(ms)=>{at+=ms;window.wall+=ms;const cb=next;next=null;cb(at)};
  }.toString()+')('+JSON.stringify({key,o,wall:now})+');');
 await p.waitForFunction(()=>!!window.universe,null,{timeout:17000});return p
}
async function clockTest(b){
 const p=await mount(b);
 try{
   const data=await p.evaluate(async(key)=>{
     const q=universe,t=()=>q.getState().t;
     const ticks=[];frame(24000);ticks.push(t());frame(24000);ticks.push(t());
     q.cmd('pause');frame(500000);ticks.push(t());
     q.cmd('speed',16);frame(2500);ticks.push(t());
     window.dispatchEvent(new PageTransitionEvent('pagehide'));frame(15000);ticks.push(t());window.dispatchEvent(new PageTransitionEvent('pageshow'));ticks.push(t());
     window.dispatchEvent(new PageTransitionEvent('pageshow'));ticks.push(t());
     q.cmd('pause');window.dispatchEvent(new PageTransitionEvent('pagehide'));frame(7000000);window.dispatchEvent(new PageTransitionEvent('pageshow'));ticks.push(t());
     const playing=structuredClone(q.getState());
     const x=JSON.parse(localStorage.getItem(key));x.owner=77;x.number=6654;localStorage.setItem(key,JSON.stringify(x));
     const conflict=q.save()===false&&JSON.parse(localStorage.getItem(key)).number===6654;
     return {ticks,playing,conflict,message:q.getView().storage}
   },key);
   assert.deepEqual(data.ticks,[24,48,48,88,88,103,103,103]);assert.ok(data.conflict);const copy=E.create(state.seed);
   E.advance(copy,103);assert.deepEqual(data.playing,copy);delete data.playing;
   console.log('wall+focus',data);records.visibility=data;
   assert.equal(p.pageErrors.length,0);
 }finally{await p.context().close()}
}
async function offline(b){
 const times=[[24,true,64,0],[-1,false,1,0],[21,false,64,75600],[190,false,4,604800]];
 records.offline=[];
 for(const [hours,paused,speed,want] of times){
   const p=await mount(b,hours,paused,speed);
   try{
     const obj=await p.evaluate(()=>({s:universe.getState(),v:universe.getView(),f:universe.debug().frac}));
     const test=E.create(state.seed);E.advance(test,want);
     assert.equal(obj.s.t,want);assert.deepEqual(obj.s,test);assert.equal(obj.v.paused,paused);assert(Math.abs(obj.f-.357)<1e-9);
     assert.ok(E.validate(obj.s));assert.equal(p.pageErrors.length,0);
     const result={hours,paused,speed,want,actual:obj.s.t,alive:obj.s.nodes.length,births:obj.s.stats.births};console.log(result);records.offline.push(result);
   }finally{await p.context().close()}
 }
}
async function timeline(b){
 const p=await mount(b,0,false,64);
 try{
   const samples=[];
   const chunks=50,frames=20,per=11250;
   for(let i=0;i<chunks;i++){
     let stats=await p.evaluate(async([frames,per,i])=>{
        const u=universe;
        for(let j=0;j<frames;j++){
          if(j===0&&i%7===2)u.cmd('scope',i%5-1);
          if(j===2&&i%7===6)u.cmd('auto');
          frame(per);
          if(j%4===0)await new Promise(resolve=>requestAnimationFrame(resolve))
        }
        const q=u.debug(),s=u.getState();
        if(!Ecology.validate(s))throw Error('bad state '+s.t);
        return {t:s.t,alive:s.nodes.length,frames:q.rendered,calls:q.calls,geo:q.memory.geometries,tex:q.memory.textures,programs:q.programs,heap:Math.round((performance.memory?.usedJSHeapSize||0)/1024/1024),bytes:localStorage.getItem('aster.live.v3e.world2').length}
     },[frames,per,i]);
     samples.push(stats);
     if(i%10===0||i===chunks-1)console.log(JSON.stringify(stats));
     if(i%17===1)await shot(p,'soak-'+i);
   }
   const report=await p.evaluate(()=>({s:universe.getState(),dbg:universe.debug().memory,status:universe.getView().storage}));
   const control=E.create(state.seed);E.advance(control,frames*chunks*per*64/1000);
   assert.deepEqual(report.s,control);
   assert.equal(p.pageErrors.length,0);
   const high=Math.max(...samples.map(q=>q.geo)),tex=Math.max(...samples.map(q=>q.tex)),programs=Math.max(...samples.map(q=>q.programs));
   assert(high<620&&tex<20&&programs<115);
   records.runtime={samples,maxGeometries:high,maxTextures:tex,maxPrograms:programs,stats:report.s.stats};
 }finally{await p.context().close()}
}
(async()=>{
 const b=await launch();
 try{await clockTest(b);await offline(b);await timeline(b);console.log('PASS: clocks, 7-day boundary, collision between windows, sustained WebGL and full state')}
 finally{fs.writeFileSync('qa/soak-'+Date.now()+'.json',JSON.stringify(records,null,2));await b.close()}
})().catch(e=>{console.error(e.message.slice(0,1100));process.exitCode=1})