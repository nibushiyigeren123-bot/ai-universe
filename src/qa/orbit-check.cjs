// Run against the standalone page. No profile, network, storage migration, or imported scene.
'use strict';
const {stage,seed}=require('../film-clock.cjs'),{launch}=require('../testkit.cjs'),E=require('../sim/engine.js');
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const html=path.resolve(__dirname,'../../AI宇宙.html');
(async()=>{
 const browser=await launch(),fps=15;
 try{
  const p=await stage(browser,fps,1,true);
  const result=await p.evaluate(fps=>{
    const log={},T=THREE,api=universe;
    const old=T.Scene.prototype.updateMatrixWorld;
    let scene;
    T.Scene.prototype.updateMatrixWorld=function(...args){
      const r=old.apply(this,args);
      if(this.children.some(b=>b.name?.startsWith('orbit:'))){scene=this;T.Scene.prototype.updateMatrixWorld=old}
      return r
    };
    filmTick();if(!scene)throw Error('No 3D scene');
    const bands={},axes=[],matrix=new T.Matrix4(),v=new T.Vector3(),world=new T.Matrix4();
    for(const name of ['qwen','apple']){
       const band=scene.getObjectByName('belt-'+name),bound=Orbits.belts[name];
       const o=bands[name]={count:0,shells:0,speeds:[],vertices:0,dust:0,lo:1e6,hi:0,chipLo:1e6,chipHi:0,start:bound.a-bound.half,end:bound.a+bound.half};
       for(const shell of band.children){
         if(!shell.isInstancedMesh)continue;
         ++o.shells;o.count+=shell.count;o.speeds.push(shell.userData.speed);
         const pos=shell.geometry.getAttribute('position');
         for(let i=0;i<shell.count;i++){
           shell.getMatrixAt(i,matrix);world.multiplyMatrices(shell.matrixWorld,matrix);
           o.vertices+=pos.count;
           for(let j=0;j<pos.count;j++){
             const r=v.fromBufferAttribute(pos,j).applyMatrix4(world).length();
             o.lo=Math.min(r,o.lo);o.hi=Math.max(r,o.hi)
           }
         }
         for(const fine of shell.children.filter(c=>c.isPoints)){
           const pos=fine.geometry.getAttribute('position');o.dust+=pos.count;
           for(let j=0;j<pos.count;j++){
             const r=v.fromBufferAttribute(pos,j).applyMatrix4(fine.matrixWorld).length();
             o.chipLo=Math.min(r,o.chipLo);o.chipHi=Math.max(r,o.chipHi)
           }
         }
       }
    }
    scene.traverse(o=>{
      if(!o.name.startsWith('orbit:'))return;
      const id=o.name.slice(6),[h,j]=id.split('/'),track=Orbits.trajectory(j==null?{home:0,brand:id}:{home:+h,slot:+j});
      const pos=o.geometry.getAttribute('position');let error=0;
      for(let i=0;i<pos.count;i++)error=Math.max(error,v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).distanceTo(track.point(Orbits.tau*i/(pos.count-1))));
      axes.push({id,error,points:pos.count,visible:o.visible,color:o.material.color.getHexString()})
    });
    let shown=0,sampled=0,lowest=Infinity,highest=-Infinity,maxErr=0,below=0,above=0,cross=0;
    for(let n=2;n<=40*fps;n++){
      const t=filmTick(),u=api.debug(),view=api.getView(),state=api.getState();
      const mask=u.rails.filter(l=>l.visible),p=u.positions.find(q=>q.id==='grok');
      const err=Orbits.trajectory({brand:'grok',home:0}).at(state.t+u.frac).distanceTo(v.set(...p.at));
      maxErr=Math.max(maxErr,err);
      if(t>14.15&&t<19){
        sampled++;if(u.labels.some(q=>q.target==='body:grok'))shown++;
        lowest=Math.min(lowest,p.at[1]);highest=Math.max(highest,p.at[1]);
        if(p.at[1]>22)above++;else if(p.at[1]<-22)below++;else cross++;
      }
      if([2,6,11,16,22,27,33,39].includes(t)){
        log[t]={t:state.t,focus:view.focus,angle:view.angle,trace:view.trace,lines:mask.length,
          keys:mask.length<3?mask.map(l=>l.id):[],crystals:u.labels.filter(l=>l.mass).map(l=>l.mass),
          remnants:u.labels.filter(l=>l.remnant).map(l=>l.remnant),
          rings:['apple','qwen'].map(s=>scene.getObjectByName('belt-'+s).visible)}
      }
    }
    return {axes,bands,log,sweep:{sampled,shown,lowest,highest,above,below,cross,maxErr},finish:api.getState()}
  },fps);
  const expected=E.create(seed);E.advance(expected,145);
  assert.deepEqual(result.finish,expected);delete result.finish;
  result.html=crypto.createHash('sha256').update(fs.readFileSync(html)).digest('hex');
  result.errors=p.captureErrors;
  const report=path.join(__dirname,'orbits-'+Date.now()+'.json');
  fs.writeFileSync(report,JSON.stringify(result,null,2),{flag:'wx'});
  const {axes,bands,log,sweep}=result;
  console.log(report,JSON.stringify(sweep));
  assert.deepEqual(result.errors,[]);
  assert.equal(new Set(axes.map(a=>a.id)).size,34);assert(axes.every(a=>a.error<.001));
  assert.equal(axes.filter(a=>a.visible).length,32);
  assert.deepEqual(axes.filter(a=>!a.visible).map(a=>a.id).sort(),['apple','qwen']);
  for(const band of Object.values(bands)){
    assert.equal(band.count,1970);assert.equal(band.shells,6);assert.equal(new Set(band.speeds).size,6);
    assert(band.dust>0);assert(band.lo>=band.start&&band.hi<=band.end);
    assert(band.chipLo>=band.start&&band.chipHi<=band.end)
  }
  assert.equal(log[2].lines,32);assert.deepEqual(log[6].keys,['grok']);
  assert.equal(log[11].angle,1);assert.equal(log[16].angle,2);
  assert.equal(log[16].trace,'grok');assert.equal(log[22].lines,0);assert(log[22].rings.every(Boolean));
  assert.deepEqual(log[27].crystals,['0.5B','7B','32B','72B']);
  assert.deepEqual(log[33].remnants.sort(),['Apple Intelligence','Siri']);assert.equal(log[39].lines,32);
  assert(sweep.above&&sweep.below&&sweep.cross&&sweep.maxErr<.001);
  assert(sweep.shown>=.92*sweep.sampled);
  console.log('PASS',axes.length,'paths',bands.apple.vertices+bands.qwen.vertices,'rock vertices',bands.apple.dust+bands.qwen.dust,'dust points, 145s replay')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,680));process.exitCode=1})