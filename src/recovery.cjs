'use strict';
const kit=require('./testkit.cjs'),fs=require('node:fs'),assert=require('node:assert/strict'),E=require('./sim/engine.js');
const {resolve}=require('path');
const end=resolve(__dirname,'../片尾续玩-蓝移星系.json');
const key='aster.live.v3e.world2',file=JSON.parse(fs.readFileSync(end,'utf8'));
(async()=>{
 const old=process.argv.includes('--baseline'),b=await kit.launch();
 const data={old,contexts:[]};
 try{
   const p=await kit.open(b,1300,780);await p.context().setOffline(true);p.on('dialog',d=>d.accept());
   await p.waitForFunction(()=>!!window.universe);
   await p.locator('[data-c=settings]').click();
   const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.locator('[data-c=import]').click()]);
   await picker.setFiles(end);
   await p.waitForFunction(()=>universe.getState().seed===319&&universe.getView().paused);
   const imported=await p.evaluate(()=>universe.getState());
   assert.deepEqual(imported,file.state);assert(E.validate(imported));assert.equal(imported.t,737);
   const test=E.create(319);E.advance(test,737);assert.deepEqual(test,imported);
   await p.waitForTimeout(1300);
   await kit.shot(p,'resume-'+(old?'before':'after'));
   console.log('Imported via UI',imported.t,imported.stats);
   let navigations=0;p.on('framenavigated',()=>navigations++);
   const result=await p.evaluate(()=>{
     const u=universe,canvas=document.getElementById('space'),gl=canvas.getContext('webgl2');
     const ext=gl.getExtension('WEBGL_lose_context');if(!ext)throw Error('Unsupported context loss');
     window.restoreKey=u.getState().seed;
     window.noteRestore=false;
     canvas.addEventListener('webglcontextrestored',()=>{window.noteRestore=true},{once:true});
     setTimeout(()=>{ext.loseContext();setTimeout(()=>ext.restoreContext(),650)},0);
     return {seed:u.getState().seed,focus:u.getView().focus,t:u.getState().t}
   });
   await p.waitForTimeout(3450);
   await p.waitForFunction(()=>!!window.universe);
   const recovered=await p.evaluate(()=>({state:universe.getState(),noteRestore:!!window.noteRestore,v:universe.getView(),ready:document.getElementById('boot').classList.contains('hide'),asleep:universe.debug().asleep}));
   data.recovery={before:result,after:{returnedInPlace:recovered.noteRestore,t:recovered.state.t,focus:recovered.v.focus,ready:recovered.ready,asleep:recovered.asleep},navigations};
   console.log('WebGL',data.recovery);assert.deepEqual(recovered.state,imported);assert(recovered.ready&&!recovered.asleep);
   if(!old){assert.equal(navigations,0);assert(recovered.noteRestore)}
   await kit.shot(p,'restore-'+(old?'before':'after'));
   if(!old){
     await p.getByRole('button',{name:/继续|播放/}).first().click({timeout:2200}).catch(()=>p.keyboard.press('Space'));
     await p.waitForFunction(()=>universe.getState().t>737,null,{timeout:5800});
     let running=await p.evaluate(()=>universe.getState());
     E.advance(test,running.t-test.t);assert.deepEqual(running,test);
     console.log('Live continuation',running.t);
     await p.evaluate(()=>{if(!universe.getView().paused)universe.cmd('pause')});
     const ok=await p.evaluate(()=>universe.save());
     assert.equal(ok,true);const current=await p.evaluate(()=>universe.getState());
     const input=p.locator('input[type=file]');
     await input.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"format":"corrupt"}')});
     await p.waitForTimeout(170);
     assert.deepEqual(await p.evaluate(()=>universe.getState()),current);
     const [backup,expected]=await p.evaluate(key=>{
        const b=localStorage.getItem(key+'.backup');localStorage.setItem(key,'broken');return [!!b,JSON.parse(b).state]
     },key);
     assert(backup);await p.reload();await p.waitForFunction(()=>!!window.universe);
     assert.deepEqual(await p.evaluate(()=>universe.getState()),expected);
     console.log('Bad import rejected, previous backup restored');
     assert.equal(p.pageErrors.length,0)
   }
   data.ok=true
 }finally{fs.writeFileSync('qa/restore-'+Date.now()+'.json',JSON.stringify(data));await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,770));process.exitCode=1});