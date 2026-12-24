// Usage: node record.cjs [--tour] [relative-output-name.mp4]  •  no recording touches the user's save.
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const kit=require('./testkit.cjs'),E=require('./sim/engine.js'),{stage,seconds:storyLength,tourLength,seed}=require('./film-clock.cjs');
async function film(){
 const args=process.argv.slice(2),tour=args.includes('--tour'),custom=args.find(a=>a!=='--tour');
 const seconds=tour?tourLength:storyLength,topic=tour?'轨道导览':'一颗分支星的一生';
 const fps=60,width=2800,height=1200,total=fps*seconds;
 const outfile=path.resolve(__dirname,custom||'../AI宇宙-'+topic+'.mp4');
 const savefile=custom?outfile.replace(/\.mp4$/i,'.json'):path.resolve(__dirname,'../片尾续玩-蓝移星系.json');
 const reuse=!tour&&!custom&&fs.existsSync(savefile);
 if(!/\.mp4$/i.test(outfile)||fs.existsSync(outfile)||(!tour&&!reuse&&fs.existsSync(savefile)))throw Error('Use a new output name');
 fs.mkdirSync(path.join(__dirname,'qa'),{recursive:true});
 const name='record-'+Date.now(),raw=path.resolve(__dirname,'qa',name+'.h264');
 const b=await kit.launch();
 const metadata={topic,fps,width,height,seed,seconds,changes:[],moments:[],versions:[],start:Date.now()};
 try{
   const p=await stage(b,fps,width/1680+0.000001,tour);
   const info=await p.evaluate(async({width,height,fps})=>{
     const cfg={codec:'avc1.640034',width,height,framerate:fps,bitrate:31000000,bitrateMode:'variable',hardwareAcceleration:'prefer-software',latencyMode:'quality',avc:{format:'annexb'}};
     if(filmPanel.sheet.width!==width||filmPanel.sheet.height!==height)throw Error('Resolution mismatch '+filmPanel.sheet.width+'x'+filmPanel.sheet.height);
     if(!(await VideoEncoder.isConfigSupported(cfg)).supported)throw Error('Requested H264 profile not available');
     window.parts=[];window.fault=null;window.count=0;window.lastStamp=-1;window.lastShot='';window.eventLog=0;
     window.enc=new VideoEncoder({output(chunk){
        if(chunk.timestamp<=lastStamp)fault='Unexpected pts';lastStamp=chunk.timestamp;
        const buffer=new Uint8Array(chunk.byteLength);chunk.copyTo(buffer);parts.push(buffer);count++
     },error(e){fault=String(e)}});
     enc.configure(cfg);
     return cfg
   },{width,height,fps});
   console.log('Recording',JSON.stringify(info));metadata.info=info;
   const start=Date.now();
   for(let n=0;n<total;n+=60){
     const group=await p.evaluate(async({n,fps})=>{
       const wait=()=>new Promise(done=>setTimeout(done,2));
       const cameras=[],events=[];
       for(let i=n;i<n+60;i++){
         if(fault)throw Error(fault);
         let time=filmTick();
         filmPanel.draw(time);
         const vf=new VideoFrame(filmPanel.sheet,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps),alpha:'discard'});
         enc.encode(vf,{keyFrame:i%(2*fps)===0});vf.close();
         const u=universe,s=u.getState();
         if(i%6===0){
            const view=u.debug().camera;
            if(view.shot&&view.shot!==lastShot){cameras.push({frame:i,t:s.t,view:view.shot});lastShot=view.shot}
         }
         if(s.eventId>eventLog){
            events.push(...s.events.filter(e=>e.id>eventLog&&(/豆包/.test(e.text)||e.kind==='birth'&&e.from.includes('-'))));eventLog=s.eventId
         }
         while(enc.encodeQueueSize>5&&!fault)await wait()
       }
       await enc.flush();if(fault)throw Error(fault);
       if(count!==n+60||universe.debug().rendered!==n+61)throw Error('Frame count '+count+' / '+(n+60));
       const data=await new Promise((resolve,fail)=>{let reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=fail;reader.readAsDataURL(new Blob(parts))});
       parts.length=0;
       const s=universe.getState(),n1=s.nodes.find(n=>n.id==='doubao-1');
       return {count,data,cameras,events,stats:{t:s.t,releases:s.stats.releases,retired:s.stats.retired,births:s.stats.births,strategy:n1?Ecology.insight(n1):null}}
     },{n,fps});
     fs.appendFileSync(raw,Buffer.from(group.data,'base64'));
     metadata.moments.push(...group.events);metadata.versions.push(group.stats);metadata.changes.push(...group.cameras);
     if(n===0||group.count%600===0||group.count===total)console.log('frames',group.count,'of',total,'elapsed',((Date.now()-start)/1000).toFixed(1),'s, world',group.stats.t);
   }
   const snap=await p.evaluate(()=>{
      enc.close();
      if(!universe.save())throw Error('Cannot save at final frame');
      return localStorage.getItem('aster.live.v3e.world2')
   });
   const ending=JSON.parse(snap),expected=E.create(seed),endAt=tour?145:737;E.advance(expected,endAt);
   assert.equal(ending.state.t,endAt);assert(E.validate(ending.state));assert.deepEqual(ending.state,expected);
   assert.equal(ending.view.focus,tour?'':'doubao-26');assert.equal(p.captureErrors.length,0);
   if(reuse){
     const old=JSON.parse(fs.readFileSync(savefile,'utf8'));
     assert.deepEqual(ending.state,old.state);assert.deepEqual(ending.view,old.view);assert.equal(ending.frac,old.frac)
   }
   metadata.finish=Date.now();metadata.state={focus:ending.view.focus,simSec:ending.state.t,stats:ending.state.stats};
   const mux=spawnSync('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-f','h264','-r',String(fps),'-i',raw,'-an','-c:v','copy','-metadata','title=AI 宇宙 · '+topic,'-movflags','+faststart','-n',outfile],{encoding:'utf8',windowsHide:true});
   if(mux.status!==0)throw Error(mux.stderr);
   if(!tour&&!reuse)fs.writeFileSync(savefile,snap,{flag:'wx'});
   metadata.bytes=fs.statSync(outfile).size;
   fs.writeFileSync(path.join(__dirname,'qa',name+'.json'),JSON.stringify(metadata,null,2));
   console.log('PASS',name,metadata.bytes,JSON.stringify(metadata.state));
 }finally{await b.close()}
}
film().catch(e=>{console.error(e.stack.slice(0,980));process.exitCode=1})