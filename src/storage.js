// The simulation is a deterministic sequence of integer ticks. Wall time only enters here.
(()=>{
'use strict';
const KEY='aster.live.v3e.world2',BAK=KEY+'.backup',LAST=KEY+'.manual';
const MAX=604800,validSpeeds=[1,4,16,64],finite=Number.isFinite;
const nonce=()=>crypto.getRandomValues(new Uint32Array(1))[0]||1;
const preserved=v=>({paused:v.paused,speed:v.speed,scope:v.scope,auto:v.auto,focus:v.focus,orbits:v.orbits,labels:v.labels});
function decode(text){
 if(typeof text!=='string'||text.length>290000||text.includes('\uFFFD'))return null;
 try{
  const o=JSON.parse(text),v=o?.view;
  if(o?.format!=='ai-universe-v3' || !Number.isSafeInteger(o.savedAt)||o.savedAt<0 ||
    !finite(o.frac)||o.frac<0||o.frac>=1||!v||!validSpeeds.includes(v.speed)||
    !['paused','auto','orbits','labels'].every(k=>typeof v[k]==='boolean')||
    ![-1,0,1,2,3].includes(v.scope)||typeof v.focus!=='string'||v.focus.length>64||
    !Ecology.validate(o.state)||o.state.t>1e12)return null;
  o.view=preserved(v);
  const n=o.state.nodes.find(n=>n.id===v.focus);
  if(!n)o.view.focus='';else{o.view.scope=n.home;o.view.auto=false}
  return o
 }catch{return null}
}
function journal(){
 let memory,expected=null,frozen=false,failure='',serial=0;
 const id=nonce(),notes=[];
 const first={speed:1,paused:false,scope:0,focus:'',auto:true,labels:true,orbits:true};
 const now=()=>Date.now();
 function fail(msg){failure=msg;if(!notes.includes(msg))notes.push(msg)}
 function load(){
   let o;
   try{
     memory=window.localStorage;
     expected=memory.getItem(KEY);
     o=decode(expected);
     if(!o&&expected!==null){
        o=decode(memory.getItem(BAK))||decode(memory.getItem(LAST));
        if(o)notes.push('上一次保存不完整，已恢复最近的备份');
        else{
          memory.setItem(KEY+'.recovery',expected);
          notes.push('旧记录无法读取，已保留损坏记录并新建宇宙')
        }
     }
   }catch(e){memory=null;fail('浏览器未开放存储，请手动导出存档')}
   if(!o)return {state:Ecology.create(nonce()),view:{...first},frac:0,elapsed:0};
   o.elapsed=o.view.paused?0:Math.max(0,(now()-o.savedAt)*.001);
   return o
 }
 function pack(s,v,frac,stamp=now()){
   return JSON.stringify({format:'ai-universe-v3',savedAt:stamp,owner:id,number:++serial,view:preserved(v),frac,state:s})
 }
 function save(s,v,frac,manual=false){
   if(!memory||frozen)return false;
   try{
     const previous=memory.getItem(KEY);
     if(expected!==previous){frozen=true;fail('另一个窗口已保存。此窗口仅可手动导出');return false}
     const next=pack(s,v,frac);
     if(!decode(next)){fail('当前状态未通过校验，已保护上次存档');return false}
     if(previous&&decode(previous)){
       memory.setItem(BAK,previous);
       if(manual)memory.setItem(LAST,previous)
     }
     memory.setItem(KEY,next);expected=next;failure='';return true
   }catch(e){fail('自动保存失败，请先导出存档');return false}
 }
 function catchUp(s,v,frac,elapsed){
   const elapsedSec=Math.min(MAX,Math.max(0,elapsed));
   let total=frac+(v.paused?0:elapsedSec);
   const ticks=Math.floor(total),before=s.stats.births;
   if(ticks>0)Ecology.advance(s,ticks);
   if(!v.paused&&elapsedSec>=15){
     const duration=ticks>=86400?Math.floor(ticks/86400)+' 天':ticks>=3600?Math.floor(ticks/3600)+' 小时':ticks>=60?Math.floor(ticks/60)+' 分钟':ticks+' 秒';
     const more=elapsed>MAX?'（已达离线补算上限）':'';
     notes.push('离开了 '+duration+'，新生 '+(s.stats.births-before)+' 个分支'+more)
   }
   if(v.focus&&!s.nodes.some(n=>n.id===v.focus))v.focus='';
   return total-ticks
 }
 function download(s,v,frac){
   const text=pack(s,v,frac);
   if(!decode(text))return false;
   const url=URL.createObjectURL(new Blob([text],{type:'application/json;charset=utf-8'}));
   const a=document.createElement('a');a.download='AI宇宙-'+s.seed+'-'+s.t+'.json';a.href=url;
   document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
   return true
 }
 return {load,save,decode,pack,catchUp,first,notes,download,nonce,status:()=>failure||'已在本机自动保存',canWrite:()=>!!memory&&!frozen}
}
window.createJournal=journal;
})();