(()=>{
'use strict';
const $=id=>document.getElementById(id),canvas=$('space'),boot=$('boot');
const softError=e=>{
  boot.classList.remove('hide');
  boot.querySelector('em').textContent='星系未能载入，请使用支持 WebGL 2 的新版 Edge 或 Chrome，并开启硬件加速。 '+String(e?.message||e).slice(0,140);
  console.error(e)
};
try{
 const db=createJournal(),snap=db.load();
 let s=snap.state,v={...snap.view,hidden:false,flight:0,angle:0,trace:'',storage:'正在读取'},frac=db.catchUp(s,v,snap.frac,snap.elapsed);
 let hud,clock=performance.now(),saveAt=-1,lastMotion=clock,lastHud=0,asleep=false,hiddenAt=0;
 let sky=createSky(canvas,$('overlay')),deviceLost=false,repairTimer=0;
 const prefs={passive:false};
 let w=1,h=1,dpr=1;
 function resize(){
   w=Math.max(1,innerWidth);h=Math.max(1,innerHeight);
   dpr=Math.max(.65,Math.min(devicePixelRatio||1,1.85,Math.sqrt(3750000/(w*h))));
   sky.size(w,h,dpr)
 }
 function notify(){hud?.update(s,v);if(hud&&db.notes.length)hud.toast(db.notes.splice(0).join('　'))}
 function save(manual=false){
   if(asleep&&manual!==true)return true; // preserve the instant when this window went to sleep
   const ok=db.save(s,v,frac,manual===true);
   v.storage=db.status();saveAt=performance.now();return ok
 }
 function step(now){
   const dt=Math.max(0,now-clock)*.001;clock=now;
   if(!v.paused&&!asleep){
      const a=frac+Math.min(604800,dt*v.speed),ticks=Math.floor(a);
      if(ticks)Ecology.advance(s,ticks);
      frac=a-ticks
   }
   return Math.min(.12,dt)
 }
 function redraw(now){
   if(!asleep&&now-clock>=1000/95){
     const dt=step(now),old=v.focus;
     if(!v.paused||now-lastMotion<6000){
       sky.render(s,s.t+frac,v,dt);
       if(old&&!v.focus&&!s.nodes.some(n=>n.id===old))hud.toast('这颗分支星已退役，算力回到恒星')
     }
     if(now-saveAt>4500&&!v.paused)save();
     if(now-lastHud>150){notify();lastHud=now}
   }
   requestAnimationFrame(redraw)
 }
 function show(){lastMotion=performance.now()}
 function stopPilot(){
   if(v.auto||v.flight){
     v.auto=false;v.flight=0;
     sky.pilot.settle?.(v)
   }
   show()
 }
 function home(h=v.scope){
   v.auto=false;v.scope=h;v.focus='';v.flight=0;v.angle=0;v.trace='';sky.pilot.reset()
 }
 function fresh(state,view,portion){
    s=state;v={...view,flight:0,hidden:false,angle:0,trace:''};frac=portion;
    sky.invalidate();clock=performance.now();show();save(true);notify()
 }
 const file=document.createElement('input');file.type='file';file.accept='.json,application/json';file.hidden=true;document.body.appendChild(file);
 file.addEventListener('change',async()=>{
   const f=file.files?.[0];if(!f)return;
   try{
     if(f.size>320000)throw Error('size');
     const item=db.decode(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));
     if(!item)throw Error('format');
     if(!confirm('载入第 '+(Math.floor(item.state.t/86400)+1)+' 天的宇宙？将替换当前进度，载入后暂停。'))return;
     fresh(item.state,{...item.view,paused:true},item.frac);
     hud.toast(v.storage===db.status()&&db.canWrite()?'存档已载入。按空格继续演化':db.status());
   }catch{hud.toast('存档格式不符或文件损坏，当前进度已保留')}
   finally{file.value=''}
 });
 function cmd(key,data){
   const now=performance.now();
   if(!asleep)step(now);
   show();
   switch(key){
     case 'scope':if([-1,0,1,2,3].includes(data))home(data);break;
     case 'focus':{
       const n=s.nodes.find(n=>n.id===data);
       if(!n&&data){hud.toast('该分支已退役');break}
       home(n?n.home:v.scope);v.focus=n?n.id:'';break
     }
     case 'flight':{
       const f=s.flights.find(f=>f.id===data);if(!f)break;
       home(f.kind==='seed'?-1:f.home);v.flight=data;
       hud.toast(f.kind==='seed'?'正在跟随种子舱，抵达后追踪新分支':'正在跟随权重传输，抵达后追踪接收方');break
     }
     case 'home':home();break;
     case 'angle':{
       const lens=((v.angle||0)+1)%3,track=v.focus||v.trace||'';
       home(v.scope===-1?0:v.scope);
       v.angle=lens;v.trace=track;
       const target=s.nodes.find(n=>n.id===track);
       if(target)v.scope=target.home;
       if(!v.orbits)hud.toast('轨道线已隐藏，按 O 可以显示');
       break
     }
     case 'auto':{
       let on=!v.auto;home(v.scope);v.auto=on;break
     }
     case 'speed':if([1,4,16,64].includes(data)){v.speed=data;v.paused=false}break;
     case 'pause':v.paused=!v.paused;break;
     case 'labels':case 'orbits':case 'hidden':v[key]=!v[key];break;
     case 'act':{
        const result=Ecology.act(s,data?.type,data?.id);hud.toast(result.message);break
     }
     case 'export':{
        hud.toast(db.download(s,v,frac)?'正在导出当前星系与策略记忆':'当前进度暂时无法导出');return
     }
     case 'import':file.value='';file.click();return;
     case 'new':fresh(Ecology.create(db.nonce()),db.first,0);hud.toast('新的宇宙已诞生');return;
   }
   save();notify()
 }
 const api={getState:()=>s,getView:()=>v,canAct:(type,id)=>Ecology.canAct(s,type,id),cmd,save:()=>save(),debug:()=>({...sky.debug(),frac,t:s.t,asleep})};
 const fingers=new Map();let move=0,pressTime=0,hover='';
 const mapHit=(id)=>{
   if(!id)return false;const [kind,key]=id.split(':');
   if(kind==='system')cmd('scope',Number(key));
   else if(kind==='body')cmd('focus',key);
   else if(kind==='flight')cmd('flight',Number(key));
   return true
 };
 function clearPointer(id){
    if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);fingers.delete(id);
    canvas.style.cursor='grab'
 }
 canvas.addEventListener('pointerdown',e=>{
    if(![0,1,2].includes(e.button))return;
    canvas.focus({preventScroll:true});show();canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.button});
    move=fingers.size===1?0:100;pressTime=performance.now();canvas.style.cursor='grabbing';
 });
 canvas.addEventListener('pointermove',e=>{
    const f=fingers.get(e.pointerId);
    if(!f){
      const next=sky.pick(e.clientX,e.clientY)||'';
      if(next!==hover){hover=next;sky.hover(next);canvas.style.cursor=next?'pointer':'grab';show()}
      return
    }
    const dx=e.clientX-f.x,dy=e.clientY-f.y;move+=Math.hypot(dx,dy);
    const other=[...fingers.values()].find(i=>i!==f);
    if(move>3){
       stopPilot();
       if(!other)sky.pilot.drag(dx,dy,f.button!==0||e.shiftKey,h);
       else {
         const x=other.x-f.x,y=other.y-f.y;
         sky.pilot.rescale(Math.max(4,Math.hypot(x-dx,y-dy))/Math.max(4,Math.hypot(x,y)));
         sky.pilot.drag(dx/2,dy/2,true,h)
       }
    }
    f.x=e.clientX;f.y=e.clientY
 });
 canvas.addEventListener('pointerup',e=>{
    const click=fingers.size===1&&move<=5&&e.button===0&&performance.now()-pressTime<680;
    clearPointer(e.pointerId);
    if(click){sky.hover('');hover='';mapHit(sky.pick(e.clientX,e.clientY))}
 });
 canvas.addEventListener('pointerleave',()=>{hover='';sky.hover('');show()});
 canvas.addEventListener('pointercancel',e=>clearPointer(e.pointerId));
 canvas.addEventListener('lostpointercapture',e=>fingers.delete(e.pointerId));
 canvas.addEventListener('wheel',e=>{e.preventDefault();stopPilot();sky.pilot.rescale(Math.exp(-Math.max(-220,Math.min(220,e.deltaY*(e.deltaMode?18:1)))*.00165))},prefs);
 canvas.addEventListener('dblclick',()=>cmd('home'));
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 addEventListener('resize',()=>{resize();show()});
 function suspend(){
   if(asleep)return;
   step(performance.now());save();asleep=true;hiddenAt=Date.now()
 }
 function resume(){
   if(!asleep||deviceLost)return;
   frac=db.catchUp(s,v,frac,(Date.now()-hiddenAt)/1000);asleep=false;clock=performance.now();show();save();notify()
 }
 document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
 addEventListener('pagehide',suspend);addEventListener('pageshow',()=>{if(!document.hidden)resume()});
 function requestReload(){
   const hint=boot.querySelector('em');
   hint.textContent='显示设备暂不可用，点击这里重新载入本机存档';
   hint.setAttribute('role','button');hint.tabIndex=0;hint.style.cursor='pointer';
   hint.onclick=()=>location.reload();
   hint.onkeydown=ev=>{if(ev.key==='Enter')location.reload()};
 }
 canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault();suspend();deviceLost=true;
   boot.querySelector('em').textContent='正在恢复显示设备…';boot.classList.remove('hide');
   clearTimeout(repairTimer);repairTimer=setTimeout(requestReload,9000);
 });
 // Rebuild off-screen star maps and shaders from the same state, even in a read-only tab.
 canvas.addEventListener('webglcontextrestored',()=>setTimeout(()=>{
   if(!deviceLost)return;
   clearTimeout(repairTimer);
   try{
     sky.dispose(true);sky=createSky(canvas,$('overlay'));resize();
     deviceLost=false;
     if(!document.hidden)resume();
     sky.render(s,s.t+frac,v,1/60,true);
     clock=lastMotion=performance.now();
     boot.classList.add('hide');hud.toast(v.paused?'显示已恢复，仍在暂停':'显示已恢复，宇宙继续运行')
   }catch{deviceLost=true;requestReload()}
 },0));
 resize();hud=makeHud(api);sky.render(s,s.t+frac,v,1/60,true);
 clock=lastMotion=performance.now();save();notify();window.universe=api;
 if(!s.t&&!snap.format&&db.canWrite())hud.toast("点星体追踪，按 V 换视角，按 G 看四个星系");
 boot.classList.add('hide');requestAnimationFrame(redraw)
}catch(err){softError(err)}
})();