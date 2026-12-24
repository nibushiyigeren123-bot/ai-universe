'use strict';
const kit=require('../testkit.cjs'),fs=require('fs'),path=require('path'),url=require('url'),assert=require('assert/strict'),E=require('../sim/engine.js');
const entry=path.resolve(process.argv[2]||'../平行宇宙实验.html');
const main=url.pathToFileURL(entry).href,origin=JSON.parse(fs.readFileSync('../片尾续玩-蓝移星系.json','utf8'));
const check=(actual,expect)=>{assert(E.validate(actual));assert.deepEqual(actual,expect)};
(async()=>{
 const b=await kit.launch(),r={source:require('crypto').createHash('sha256').update(fs.readFileSync(entry)).digest('hex')};
 const out=fs.mkdtempSync(path.resolve('qa','compare-'));
 console.log(out,r.source);
 try{
 const p=await kit.open(b,1300,760,main);
 p.on('dialog',d=>d.accept());await p.context().setOffline(true);
 p.setDefaultTimeout(12000);await p.waitForFunction(()=>!!window.parallelDebug);
 const state=()=>p.evaluate(()=>parallelDebug()),screen=name=>p.screenshot({path:path.join(out,name+'.png')});
 const exp=structuredClone(origin.state);
 const x=await state();
 for(const s of x.sides)check(s,exp);
 assert(x.paused);assert.equal(x.anchor,'26');await screen('start');
 await p.click('#step');
 let data=await state();
 for(const s of data.sides)check(s,E.advance(structuredClone(exp),60));
 assert.equal(data.fork,null);assert.equal(data.changed,0);
 r.control={t:data.sides[0].t,birth:data.sides[0].nodes.at(-1).name,equal:true};
 await p.click('#reset');
 await p.click('[data-act=open]');
 await p.waitForFunction(()=>parallelDebug().elapsed>=7);
 const at7=await state();
 assert.equal(at7.anchor,'24');assert.equal(at7.changed,1);
 assert(at7.sides[1].events.some(e=>e.t===743&&e.from==='doubao-26'&&e.to==='gpt-24'&&e.kind==='share'));
 r.delivery=at7.sides[1].events.find(e=>e.t===743&&e.from==='doubao-26'&&e.to==='gpt-24');
 await p.waitForTimeout(1500);await screen('delivery');
 await p.waitForFunction(()=>parallelDebug().fork!==null,null,{timeout:23000});
 await p.keyboard.press('Space');
 data=await state();assert(data.paused);
 r.first=data.fork;
 assert.equal(data.fork.first,'Llama·28');assert.equal(data.fork.second,'MiniMax·28');
 assert.deepEqual(data.views.map(v=>v.focus),['llama-28','minimax-28']);
 const v=structuredClone(exp);assert(E.act(v,'open','doubao-26').ok);
 check(data.sides[0],E.advance(structuredClone(exp),data.elapsed));check(data.sides[1],E.advance(v,data.elapsed));
 await p.waitForTimeout(2300);await screen('comparison');
 console.log('PASS live comparison',r.control,r.delivery,r.first);
 const exported=[];
 for(const [i,side] of ['A','B'].entries()){
   const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('.take').nth(i).click()]);
   assert(dl.suggestedFilename().includes('-'+side+'-'));
   const f=path.join(out,side+'.json');await dl.saveAs(f);exported.push(f);
   const z=JSON.parse(fs.readFileSync(f,'utf8'));
   check(z.state,data.sides[i]);assert(z.view.paused&&z.view.focus===data.views[i].focus);
 }
 assert.equal(await p.evaluate(()=>localStorage.length),0);
 await p.click('#reset');
 await p.locator('input').setInputFiles(exported[1]);
 await p.waitForFunction(t=>parallelDebug().sides[0].t===t,data.sides[1].t);
 const rel=await state();for(const s of rel.sides)check(s,data.sides[1]);assert(rel.paused);
 await p.locator('input').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"state":"bad"}')});
 await p.waitForFunction(()=>document.querySelector('output').innerText.includes('无效'));
 for(const s of (await state()).sides)check(s,data.sides[1]);
 await p.click('#info');await p.click('#demo');
 for(const side of (await state()).sides)check(side,exp);
 await p.click('[data-view="-1"]');await p.waitForFunction(()=>parallelDebug().views.every(x=>x.scope===-1));
 await p.selectOption('select','doubao');await p.click('[data-act=pulse]');await p.click('#step');
 const z=await state();const zp=structuredClone(exp);assert(E.act(zp,'pulse','doubao').ok);
 check(z.sides[0],E.advance(structuredClone(exp),z.elapsed));check(z.sides[1],E.advance(zp,z.elapsed));
 await p.click('#reset');await p.click('#step');await p.selectOption('select','apple');
 const seedState=(await state()).sides[1];const res=E.act(seedState,'seed','apple');assert(res.ok,res.message);
 await p.click('[data-act=seed]');await p.click('#step');
 const q=await state();check(q.sides[1],E.advance(seedState,q.elapsed-60));
 assert.equal(q.changed,1);r.seed=res.message;
 await p.click('#reset');
 const evolved=await p.evaluate(()=>{
   for(let i=0;i<24;i++)document.querySelector('#step').click();
   return parallelDebug()
 });
 for(const side of evolved.sides)check(side,E.advance(structuredClone(exp),1440));
 r.syncNoActions=evolved.elapsed;assert(!evolved.changed&&!evolved.fork);assert.equal(p.pageErrors.length,0);
 assert.equal(await p.evaluate(()=>localStorage.length),0);await p.close();
 const u=await kit.open(b,1300,780);u.setDefaultTimeout(12000);u.on('dialog',d=>d.accept());await u.context().setOffline(true);
 await u.waitForFunction(()=>!!window.universe);
 r.reloaded=[];
 for(const [i,f] of exported.entries()){
   await u.locator('[data-c=settings]').click();
   const [fc]=await Promise.all([u.waitForEvent('filechooser'),u.locator('[data-c=import]').click()]);
   await fc.setFiles(f);
   await u.waitForFunction(id=>universe.getView().focus===id&&universe.getView().paused,data.views[i].focus);
   const loaded=await u.evaluate(()=>universe.getState());check(loaded,data.sides[i]);
   await u.keyboard.press('Space');
   await u.waitForFunction(t=>universe.getState().t>t,loaded.t);
   const next=await u.evaluate(()=>universe.getState());r.reloaded.push({source:path.basename(f),start:loaded.t,next:next.t,focus:data.views[i].focus});
   check(next,E.advance(loaded,next.t-loaded.t));await u.keyboard.press('Space');
 }
 assert.equal(u.pageErrors.length,0);
 console.log('PASS three actions, 1440s parity, fresh start, bad file handling, no writes to main storage, resume both',JSON.stringify(r.reloaded));
 r.passed=true
 }finally{fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(r,null,2));await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,1100));process.exitCode=1})