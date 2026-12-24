const kit=require('../testkit.cjs');
(async()=>{
 const b=await kit.launch();
 try{
   const p=await kit.open(b,1260,710,kit.def,()=>{
     let epoch=0;const gen=new WeakMap();window.diag=[];
     const proto=WebGL2RenderingContext.prototype;
     for(let k of ['Buffer','Texture','Program','VertexArray']){
       const mk='create'+k,rm='delete'+k,orig=proto[mk],del=proto[rm];
       proto[mk]=function(...args){const e=orig.apply(this,args);if(e)gen.set(e,epoch);return e};
       proto[rm]=function(e){if(e&&gen.get(e)<epoch&&window.diag.length<4)window.diag.push({rm,stack:new Error().stack.split('\n').slice(-6).join('\n')});return del.call(this,e)}
     }
     window.burn=()=>{const c=document.getElementById('space');c.addEventListener('webglcontextrestored',()=>epoch++,{once:true});const ext=c.getContext('webgl2').getExtension('WEBGL_lose_context');ext.loseContext();setTimeout(()=>ext.restoreContext(),300)};
   });
   await p.waitForFunction(()=>!!window.universe);await p.waitForTimeout(650);
   const data=await p.evaluate(()=>{universe.cmd('speed',16);window.burn();return universe.getState().seed});
   await p.waitForTimeout(3200);
   console.log(data,await p.evaluate(()=>[universe.getState().seed,universe.getState().t,diag.length,diag[0],universe.debug().memory]));
 }finally{await b.close()}
})().catch(e=>{console.log(String(e));process.exitCode=1})