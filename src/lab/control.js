(()=>{
'use strict';
const $=(q,el=document)=>el.querySelector(q),all=(q,el=document)=>[...el.querySelectorAll(q)];
const set=(el,text)=>{text=String(text);if(el.textContent!==text)el.textContent=text};
const engine=Ecology,db=createJournal(),start=$('#start'),chooser=$('select'),modal=$('dialog');
const keys=['A','B'],label=['自然演化','自由干预'],live=[],loss=new Set();
const one=(s,id)=>s.nodes.find(n=>n.id===id);
const code=n=>n.home?n.id.split('-')[1]:n.id;
const pad=n=>String(n).padStart(2,'0');
function elapsed(t){return '+'+(t>=3600?pad(Math.floor(t/3600))+':':'')+pad(Math.floor(t/60)%60)+':'+pad(t%60)}
let toastTimer;
function toast(text){
 const output=$('output');set(output,text);output.hidden=false;clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>output.hidden=true,3800)
}
let pair=new Map(),anchor,base,frac=0,paused=true,speed=4,mode='focus',changed=0;
let fork=null,notice=null,actionTarget='',follow=true,runUntil=0,mark=0,last=0,updated=0,menuKey='';
function drawSoon(time=2500){runUntil=performance.now()+time}
function detect(){
 const [a,b]=live.map(x=>x.s);
 const bySerial=new Map(a.nodes.map(n=>[code(n),n]));
 pair=new Map();
 let hit;
 for(const n of b.nodes){
   const k=code(n),other=bySerial.get(k);if(!other)continue;
   pair.set(k,[other,n]);
   if(!hit&&other.id!==n.id)hit={key:k,first:other.name,second:n.name,h1:a.systems[other.home].name,h2:b.systems[n.home].name}
 }
 if(!pair.has(anchor)){
   const prior=live[1].v.focus.split('-')[0];anchor=pair.has(prior)?prior:'doubao';
   if(mode==='focus')view(mode,false);
 }
 if(actionTarget&&b.t>=actionTarget.time){
    const ship=actionTarget;
    actionTarget='';
    const target=ship.to?one(b,ship.to):b.nodes.find(n=>n.home===ship.home&&n.slot===ship.slot&&n.born===ship.time);
    if(target){
      const ev=b.events.find(e=>e.t===ship.time&&e.from===ship.from&&e.to===target.id);
      if(ev)notice={label:'B 已抵达',text:ev.text,until:b.t+22};
      if(pair.has(code(target))&&follow&&mode==='focus')select(code(target),false);
    }
 }
 if(hit&&!fork){
    fork=hit;
    if(follow&&mode==='focus')select(hit.key,false);
    if(notice)notice.until=b.t;
 }
}
function view(value,isHand=true){
 mode=value;if(isHand)follow=false;
 for(const x of live){
   const n=pair.get(anchor)[x.i];
   x.v.angle=0;x.v.trace='';x.v.scope=mode==='focus'?n.home:Number(mode);
   x.v.focus=mode==='focus'?n.id:'';
   x.sky.pilot.reset()
 }
 drawSoon(3500);
}
function select(key,manual=true){
 if(!pair.has(key)){toast('这颗星体在另一侧没有相同编号的在轨星体');return}
 anchor=key;view('focus',manual);
}
function clear(snapshot){
 base=snapshot;paused=true;speed=4;changed=0;frac=base.frac;menuKey='';notice=fork=null;actionTarget='';follow=true;
 for(const x of live){
   x.s=structuredClone(base.state);x.v={scope:0,auto:false,flight:0,hidden:true,labels:true,orbits:true,paused:true,focus:''};
 }
 const startNode=one(live[1].s,base.view.focus)||one(live[1].s,'doubao');
 anchor=code(startNode);
 detect();view('focus',false);paint(0,true);update();mark=last=performance.now();drawSoon(400);
}
function advance(n){
 if(!n)return;
 // Sample at small intervals even in fast forward so a newborn pair can be seen.
 while(n>0){
   const dt=Math.min(12,n);n-=dt;
   for(const x of live)engine.advance(x.s,dt);
   detect()
 }
}
function interact(type){
 const n=pair.get(anchor)[1],b=live[1].s;
 const r=engine.act(b,type,n.id);if(!r.ok)return toast(r.message);
 changed++;follow=true;notice={label:'B 已干预',text:r.message,until:b.t+26};
 actionTarget='';
 if(type!=='pulse'){
   const f=b.flights.at(-1);
   actionTarget={time:f.end,from:f.from,to:f.to,home:f.home,slot:f.slot};
   notice.until=f.end;
 }
 if(paused)play(true);
 drawSoon();update()
}
function play(on){paused=!on;mark=performance.now();drawSoon();update()}
function size(){
 for(const x of live){
   const rect=x.canvas.getBoundingClientRect();
   const w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));
   const scale=Math.min(1.65,devicePixelRatio||1,Math.sqrt(1460000/(w*h)));
   x.sky.size(w,h,scale)
 }
 drawSoon()
}
function paint(dt,instant=false){
 for(const x of live){
   x.v.paused=paused;
   x.sky.render(x.s,x.s.t+frac,x.v,dt,instant)
 }
}
function update(){
 const [a,b]=live.map(x=>x.s),comparisons=pair.get(anchor);
 const k=[...pair.values()].map(([l,r])=>l.id+'/'+r.id).join(' ');
 if(k!==menuKey){
   menuKey=k;chooser.replaceChildren();
   for(const [key,[l,r]] of pair){
     chooser.add(new Option(l.id===r.id?r.name:'分支 · '+key,key))
   }
 }
 chooser.value=anchor;
 for(const x of live){
   const n=comparisons[x.i],insight=engine.insight(n),box=x.box;
   const city=x.s.systems[n.home].name,life=n.home?'第 '+n.generation+' 代':'母星';
   set($('.target b',box),n.name);
   set($('.target span',box),city+' · '+life+' · 版本 '+n.level+' · '+insight.strategy);
   set($('.progress',box),Math.floor(n.progress)+'%');
   set($('.energy',box),Math.round(n.energy));
   set($('.births',box),x.s.stats.births);set($('.versions',box),x.s.stats.releases);
   const meters=all('u',box);meters[0].style.width=n.progress+'%';meters[1].style.width=n.energy+'%';
   const e=x.s.events.at(-1);
   const event=e?e.text:'正在等候第一起事件';
   const row=$('.latest',box);
   set(row,'最近动态　'+event);row.title=event;
   $('.target',box).title=insight.reason+' · 已学习 '+insight.rounds+' 轮 · 上轮收益 '+insight.lastReward;
 }
 const playButton=$('#play');
 if(playButton.dataset.stopped!==String(paused)){
    playButton.dataset.stopped=String(paused);playButton.setAttribute('aria-label',paused?'播放':'暂停');
    playButton.innerHTML='<svg viewBox="0 0 24 24">'+(paused?'<path d="M6 4L20 12 6 20Z"/>':'<path d="M6 4H10V20H6ZM14 4H18V20H14Z"/>')+'</svg>';
 }
 set($('time'),elapsed(b.t-base.state.t));
 for(const el of all('[data-rate]'))el.setAttribute('aria-pressed',String(speed===Number(el.dataset.rate)));
 for(const el of all('[data-view]'))el.setAttribute('aria-pressed',String(mode===el.dataset.view));
 for(const el of all('[data-act]')){
   const r=engine.canAct(b,el.dataset.act,comparisons[1].id);el.title=comparisons[1].name+'　'+r.message;
   el.setAttribute('aria-disabled',String(!r.ok))
 }
 let headline='同一起点',description='两边从同一刻出发。点「让 B 开源」，看看接下来谁会受益。';
 const jump=$('.jump');jump.hidden=true;
 if(!engine.canAct(b,'open',comparisons[1].id).ok)description='选择星体，试着为 B 补算力或播种。A 会继续自然演化。';
 if(changed===0&&b.t>base.state.t){headline='同步演化';description='两边的进度仍然一致。三个干预按钮只会影响 B。'}
 if(notice&&notice.until>b.t){
    headline=notice.label;description=notice.text+(actionTarget?'，还需 '+(actionTarget.time-b.t)+' 秒':'');
 }else if(fork){
    headline='新星分岔';
    description=(fork.h1===fork.h2?fork.h1+'星系迎来':'两边都诞生了')+'第 '+fork.key+' 号分支。A 是 '+fork.first+'，B 是 '+fork.second+'。';
    jump.hidden=!pair.has(fork.key)||(anchor===fork.key&&mode==='focus');
 }else if(changed){
    headline='已干预 '+changed+' 次';description='留意接下来诞生的分支，两边可能出现不同的家族。'
 }
 $('.pair').classList.toggle('fork',!!changed);set($('.pair'),headline);set($('.note'),description);
}
function tick(now){
 requestAnimationFrame(tick);
 if(document.hidden||loss.size||modal.open||now-last<1000/46)return;
 const dt=Math.min(60,Math.max(0,(now-mark)/1000));mark=now;
 const delta=Math.min(.11,Math.max(0,(now-last)/1000));last=now;
 if(!paused){
   frac+=dt*speed;const count=Math.floor(frac);frac-=count;advance(count)
 }
 if(!paused||now<=runUntil){
   paint(delta);
   if(now-updated>=115){update();updated=now}
 }
}
function take(x){
 const n=pair.get(anchor)[x.i];
 const raw=db.pack(x.s,{auto:false,paused:true,scope:n.home,speed:1,focus:n.id,orbits:true,labels:true},frac);
 if(!db.decode(raw))return toast('这份进度未通过校验，无法导出');
 const a=document.createElement('a');
 a.download='平行宇宙-'+keys[x.i]+'-'+x.s.seed+'-'+x.s.t+'.json';a.href=URL.createObjectURL(new Blob([raw],{type:'application/json;charset=utf-8'}));
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 toast('正在导出 '+keys[x.i]+' 的进度，可在主程序中导入')
}
function controls(x){
 const c=x.canvas;
 let down=null;
 c.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0)return;
   c.setPointerCapture(e.pointerId);down={x:e.clientX,y:e.clientY,drag:0};c.style.cursor='grabbing';
 });
 c.addEventListener('pointermove',e=>{
   if(!down||!e.isPrimary)return;
   const dx=e.clientX-down.x,dy=e.clientY-down.y;
   down.drag+=Math.hypot(dx,dy);down.x=e.clientX;down.y=e.clientY;
   if(down.drag>4){for(const q of live)q.sky.pilot.drag(dx,dy,false,c.clientHeight);follow=false;drawSoon()}
 });
 c.addEventListener('pointerup',e=>{
   if(!down||!e.isPrimary)return;
   if(down.drag<5){
    const rect=c.getBoundingClientRect(),hit=x.sky.pick(e.clientX-rect.left,e.clientY-rect.top);
    if(hit){
      const [kind,id]=hit.split(':');
      if(kind==='body')select(code(one(x.s,id)));
      if(kind==='system')view(id);
      update()
    }
   }
   down=null;c.style.cursor='grab'
 });
 c.addEventListener('lostpointercapture',()=>{down=null;c.style.cursor='grab'});
 c.addEventListener('wheel',e=>{
    e.preventDefault();follow=false;
    const factor=Math.exp(-Math.max(-200,Math.min(200,e.deltaY*(e.deltaMode?18:1)))*.0016);
    for(const q of live)q.sky.pilot.rescale(factor);
    drawSoon()
 },{passive:false});
 c.addEventListener('webglcontextlost',e=>{
   e.preventDefault();loss.add(x.i);start.hidden=false;set(start,'两边已同步暂停，正在恢复显示…');
   setTimeout(()=>{if(loss.size){start.hidden=true;toast('未能恢复显示。可先分别导出进度，再重新载入页面。')}},8500);
 });
 c.addEventListener('webglcontextrestored',()=>setTimeout(()=>{
   x.sky.dispose(true);x.sky=createSky(c,x.ink);loss.delete(x.i);size();
   if(!loss.size){view(mode,false);paint(0,true);mark=last=performance.now();start.hidden=true}
 },0));
 $('.take',x.box).onclick=()=>take(x)
}
function confirmStart(){return !(changed||live[1].s.t>base.state.t)||confirm('这会替换两边的实验进度。已经导出想保留的宇宙了吗？')}
function begin(){
 for(const [i,box] of all('article').entries()){
   box.append($('#window').content.cloneNode(true));
   const canvas=$('.view',box),ink=$('.ink',box),sky=createSky(canvas,ink);
   const x={i,box,canvas,ink,sky};
   set($('h2',box),label[i]);$('h2',box).dataset.key=keys[i];$('.take',box).title='导出宇宙 '+keys[i]+' 的存档';
   live.push(x);controls(x)
 }
 size();clear(window.twinBase);
 for(const el of all('[data-view]'))el.onclick=()=>{view(el.dataset.view);update()};
 for(const el of all('[data-rate]'))el.onclick=()=>{speed=Number(el.dataset.rate);play(true)};
 for(const el of all('[data-act]'))el.onclick=()=>interact(el.dataset.act);
 $('.jump').onclick=()=>{if(fork&&pair.has(fork.key))select(fork.key);update()};
 $('#step').onclick=()=>{play(false);advance(60);paint(1/60);drawSoon(3400);update()};
 chooser.onchange=()=>{select(chooser.value);update()};
 $('#play').onclick=()=>play(paused);
 $('#reset').onclick=()=>{if(confirmStart())clear(base)};
 const input=$('input');
 $('#import').onclick=()=>{input.value='';input.click()};
 input.onchange=async()=>{
    if(!input.files.length)return;
    try{
       const f=input.files[0];
       if(f.size>320000)throw Error('size');
       const source=db.decode(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));
       if(!source)throw Error('format');
       if(!confirmStart())return;
       clear(source);toast('两边已载入同一份存档')
    }catch(err){toast('存档无效，已保留本次实验')}
 };
 $('#info').onclick=()=>modal.showModal();
 $('#demo').onclick=()=>{if(confirmStart()){modal.close();clear(twinBase)}};
 $('#ok').onclick=()=>modal.close();
 modal.onclose=()=>{mark=last=performance.now();drawSoon()};
 addEventListener('resize',size);
 document.addEventListener('visibilitychange',()=>{mark=last=performance.now();drawSoon()});
 addEventListener('keydown',e=>{
    if(modal.open||e.target.matches('select,input')||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)play(paused)}
    if(e.repeat||e.isComposing)return;
    if(e.code==='KeyO'){
       for(const item of live)item.v.orbits=!item.v.orbits;
       drawSoon();toast(live[0].v.orbits?'已显示两边的轨道线':'两边的轨道线已隐藏，碎石带仍可见')
    }
    if(e.code==='KeyV'){
       const oldMode=mode,angle=((live[0].v.angle||0)+1)%3;
       const trace=live.map(q=>q.v.focus||q.v.trace);
       const home=oldMode==='focus'?live[1].v.scope:mode==='-1'?0:live[0].v.scope;
       view(String(home));
       for(const x of live){x.v.angle=angle;x.v.trace=trace[x.i]||''}
       update();drawSoon()
    }
 });
 start.hidden=true;
 window.parallelDebug=()=>({sides:live.map(x=>x.s),views:live.map(x=>x.v),changed,elapsed:live[1].s.t-base.state.t,paused,speed,mode,anchor,fork,graphics:live.map(x=>x.sky.debug().memory)});
 requestAnimationFrame(tick)
}
try{begin()}catch(err){
 set(start,'请在支持 WebGL 2 的 Edge 或 Chrome 中开启硬件加速后重试。'+String(err?.message||err).slice(0,132));console.error(err)
}
})();