// Render the live 3D scene at a specific instant. No external graphics, saved profiles, or video frames.
'use strict';
const {stage}=require('./film-clock.cjs'), {launch}=require('./testkit.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const dest=path.resolve(__dirname,process.argv[2]||'../AI宇宙-实时全景.png');
 if(fs.existsSync(dest))throw Error('Choose a new filename');
 const b=await launch();
 try{
    const page=await stage(b,60,2800/1680+0.000001);
    const data=await page.evaluate(()=>{
      for(let i=0;i<27;i++)filmTick();
      const src=document.getElementById('space'), ink=document.getElementById('overlay');
      const c=document.createElement('canvas');c.width=src.width;c.height=src.height;
      const r=c.getContext('2d');r.drawImage(src,0,0);r.drawImage(ink,0,0);
      const tiny=document.createElement('canvas');tiny.width=1400;tiny.height=600;tiny.getContext('2d').drawImage(c,0,0,1400,600);
      return {width:c.width,height:c.height,rendered:universe.debug().rendered,
        full:c.toDataURL('image/png').split(',')[1],tiny:tiny.toDataURL('image/png').split(',')[1]};
    });
    assert.deepEqual(page.captureErrors,[]);assert.equal(data.width,2800);assert.equal(data.height,1200);
    fs.writeFileSync(dest,Buffer.from(data.full,'base64'),{flag:'wx'});
    fs.mkdirSync(path.resolve(__dirname,'qa'),{recursive:true});
    const preview=path.resolve(__dirname,'qa','panorama-'+Date.now()+'.png');
    fs.writeFileSync(preview,Buffer.from(data.tiny,'base64'),{flag:'wx'});
    console.log(data.width,data.height,data.rendered,fs.statSync(dest).size,dest,preview);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})