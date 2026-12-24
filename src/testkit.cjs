'use strict';
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
const pw=require(process.env.PW_CORE||'playwright-core')
const def=pathToFileURL(path.resolve(__dirname,'../AI宇宙.html')).href;
async function launch(){return pw.chromium.launch({channel:process.env.ORRERY_BROWSER||'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']})}
async function open(b,w=1600,h=900,url=def,init=null){
 const errors=[],ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,acceptDownloads:true});
 const p=await ctx.newPage();p.on('pageerror',e=>{errors.push(String(e));console.log('ERROR',String(e).slice(0,440))});
 p.on('console',q=>{if(['warning','error'].includes(q.type())){if(q.type()==='error')errors.push(q.text());console.log(q.type(),q.text().slice(0,900))}});
 p.pageErrors=errors;
 if(init)await p.addInitScript(init);
 await p.goto(url);return p
}
const shot=async(p,name)=>{let out=path.join(__dirname,'qa',name+'.png');await p.screenshot({path:out});return out};
module.exports={open,launch,shot,def,pw};
if(require.main===module)(async()=>{
 const b=await launch();
 try{
  const p=await open(b,1540,840,pathToFileURL(require('./build.cjs').publish('qa/plate.html',true)).href);
  await p.evaluate(()=>{
    window.s=Ecology.create(123);window.v={scope:0,auto:false,focus:'',speed:1,paused:false,labels:true,orbits:true,hidden:false,storage:'测试'};
    window.universe={getState:()=>s,getView:()=>v,cmd(){},canAct:(type,id)=>Ecology.canAct(s,type,id)};
    window.sky=createSky(document.getElementById('space'),document.getElementById('overlay'));
    window.hud=makeHud(window.universe);
    document.querySelector('#boot').remove();sky.size(innerWidth,innerHeight,1);
    window.draw=(t,h=0,id='')=>{Ecology.advance(s,t-s.t);v.scope=h;v.focus=id;
      sky.render(s,s.t,v,1/60,true);hud.update(s,v)};
    window.draw(0);
  });
  console.log(await p.evaluate(()=>{const q=sky.debug();return [q.calls,q.triangles,q.memory,q.hits.length,q.labels.length]}));
  for(const [t,h,id,name]of [[0,0,'','init'],[18,-1,'','galaxy'],[88,1,'','blue'],[90,0,'doubao','focus'],[1200,2,'','later']]){
   await p.evaluate(([t,h,id])=>draw(t,h,id),[t,h,id]);await p.waitForTimeout(120);await shot(p,'view-'+name)
  }
  if(p.pageErrors.length)throw Error('GPU problems');
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,900));process.exitCode=1});
