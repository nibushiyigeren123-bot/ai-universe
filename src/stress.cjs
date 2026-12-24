// Replay the exact recording load without writing a second copy of the movie.
'use strict';
const {stage}=require('./film-clock.cjs'),{launch}=require('./testkit.cjs');
const fs=require('fs'),assert=require('assert/strict');
(async()=>{
 const b=await launch();
 const start=Date.now(),samples=[];
 try{
  const p=await stage(b,60,2800/1680+.000001);
  await p.evaluate(()=>{
    window.count=0;window.error='';
    window.enc=new VideoEncoder({output(){count++},error(e){window.error=String(e)}});
    enc.configure({codec:'avc1.640034',width:2800,height:1200,framerate:60,bitrate:31000000,bitrateMode:'variable',hardwareAcceleration:'prefer-software',latencyMode:'quality',avc:{format:'annexb'}})
  });
  const seg=Number(process.argv[2]||75);
  for(let sec=0;sec<seg;sec++){
    const stat=await p.evaluate(async(sec)=>{
      for(let i=0;i<60;i++){
        const now=filmTick();filmPanel.draw(now);
        const v=new VideoFrame(filmPanel.sheet,{timestamp:Math.round((sec*60+i)*1e6/60),duration:16667,alpha:'discard'});
        enc.encode(v,{keyFrame:i===0&&sec%2===0});v.close();
        while(enc.encodeQueueSize>5&&!window.error)await new Promise(r=>setTimeout(r,2))
      }
      await enc.flush();if(window.error)throw Error(window.error);
      const d=universe.debug();return {count,t:d.t,geometry:d.memory.geometries,textures:d.memory.textures,utc:Date.now()}
    },sec);
    stat.real=Date.now();samples.push(stat);
    assert.equal(stat.count,(sec+1)*60);
    if(sec%20===0)console.log('Recording load at',stat.count,stat.real)
  }
  await p.evaluate(()=>enc.close());
  assert.equal(p.captureErrors.length,0);console.log('Encoder load validated',seg*60,Date.now()-start)
 }finally{fs.writeFileSync('qa/encode-load-'+start+'.json',JSON.stringify(samples));await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,650));process.exitCode=1});