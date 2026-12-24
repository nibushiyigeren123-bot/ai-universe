'use strict';
const kit=require('../testkit.cjs'),fs=require('fs'),path=require('path'),url=require('url'),assert=require('assert/strict');
const main=url.pathToFileURL(path.resolve(process.argv[2]||'../平行宇宙实验.html')).href;
(async()=>{
 const b=await kit.launch(),records=[];
 const out=fs.mkdtempSync(path.resolve('qa','duo-layout-'));
 console.log(out);
 try{
 const page=await kit.open(b,1500,820,main);
 await page.context().setOffline(true);
 await page.waitForFunction(()=>!!window.parallelDebug);
 await page.click('[data-act="open"]');await page.click('#step');await page.waitForTimeout(2450);
 for(const [width,height]of [[1500,820],[1360,768],[1024,768],[860,600],[844,390],[768,1024],[740,360],[710,525],[670,560],[640,400],[568,320],[480,320],[430,830],[390,844],[360,640],[320,568]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(160);
   const report=await page.evaluate(()=>{
     const items=[...document.querySelectorAll('h1,button,select,time,.target span,.target b,.meters>div,.note,.pair')];
     const visible=items.filter(n=>n.offsetWidth>0),overflow=[];
     const ext=document.documentElement;
     if(ext.scrollWidth>innerWidth+2||ext.scrollHeight>innerHeight+2)overflow.push(['page',ext.scrollWidth,ext.scrollHeight]);
     const covered=[];
     for(const el of visible){
       const r=el.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2;
       const name=el.id||el.textContent.slice(0,24);
       if(r.x<-1||r.y<-1||r.bottom>innerHeight+1||r.right>innerWidth+1||el.tagName!=='SELECT'&&el.scrollWidth>el.offsetWidth+2)overflow.push([name,...[r.x,r.y,r.width,r.height,el.scrollWidth].map(Math.round)]);
       if(el.matches('button,select')&&!el.contains(document.elementFromPoint(cx,cy)))covered.push(name);
     }
     return {overflow,covered,canvases:[...document.querySelectorAll('.view')].map(r=>[r.width,r.height])}
   });
   records.push({width,height,...report});
   if([1500,320,390,568,480,844,860].includes(width)||report.overflow.length||report.covered.length)await page.screenshot({path:path.join(out,width+'.png')});
   if(report.overflow.length||report.covered.length)console.log(width,height,JSON.stringify(report))
 }
 assert.equal(page.pageErrors.length,0);assert(records.every(r=>!r.overflow.length&&!r.covered.length));
 console.log('PASS',records.length,'viewports with visible controls')
 }finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(records,null,2));await b.close()}
})().catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1})