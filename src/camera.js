// The observer follows the current, live world. No sequence or period is built into the camera.
(()=>{
'use strict';
const T=THREE,V=(...n)=>new T.Vector3(...n),{sin,cos,exp,abs,atan2,PI}=Math;
const {centers,stars,trajectory,tau}=Orbits;
const clamp=(v,m=0,M=1)=>Math.min(M,Math.max(m,v));
function makeObserver(camera,live,voyages){
 const cluster=centers[1].x/-2470,atlasCenter=V(-76,18,30).multiplyScalar(cluster);
 const atlasDist=a=>cluster*Math.max(8050,11900/a);
 const radius=h=>h===0?Math.max(1100,Orbits.tracks.doubao[0]+100):1530;
 let yaw=0,pitch=.62,zoom=1,offset=V(),hand=false;
 let frameD=3900,lead=V(),keep=V(),lastLook=0;
 const ahead=V(),starDir=V();
 function frame(scope,alpha,beta,aspect,height,hidden,probeView){
    const r=probeView?(probeView===2?1340:1160):radius(scope);
    const h=Math.max(.215,.5-(hidden?20:height<510?58:height<770?88:94)/height);
    const face=abs(sin(beta)),c=cos(beta);
    const fitV=face*1.451*r/h,fitH=3.22*r/aspect;
    const dist=Math.max(r*(scope?2.04:2.175),fitV,fitH);
    const taper=clamp(face*6);
    const advance=r*r*c/(dist*.5+Math.hypot(dist*.5,r*c));
    lead.set(sin(alpha),0,cos(alpha)).multiplyScalar(advance*taper*.93);
    return dist
 }
 const last=V(),at=V(),eye=V(),up=V(),right=V(),look=V(),wish=V(),start=V();
 let distance=1730,dist0=1730,phase=0,lastKey='',shotAngle=0,blend=0,first=true,travel=0;
 let sx=0,sy=0,cy=0,cp=.62,spin=0,cy0=0,cp0=.62;
 let idle=0,lock=null,visited=[],recentStudy='',afterFlight=null;
 function reset(hard=false){
   zoom=1;offset.setScalar(0);yaw=0;pitch=.62;hand=false;lastLook=0;
   phase=0;lastKey='';idle=0;lock=null;afterFlight=null;recentStudy='';
   if(hard){first=true;visited=[];spin=0}
 }
 function drag(x,y,pan,height){
   if(!hand){pitch=cp;yaw=cy}
   if(pan){
     const scalar=distance*.68/height;
     offset.addScaledVector(right,-x*scalar).addScaledVector(up,y*scalar);
     offset.clampLength(0,15500)
   }else{
     yaw-=x*Math.min(.0075,4.2/height);pitch=clamp(pitch+y*.0044,-1.569,1.569)
   }
   hand=true;
 }
 function rescale(k){if(!hand){pitch=cp;yaw=cy}zoom=clamp(zoom*k,.062,9);hand=true}
 function pilot(s,t,v,dt){
   if(!v.auto||v.focus||v.flight||v.paused)return;
   idle+=dt;spin+=dt;
   // No camera resets on arbitrary time boundaries. A new dispatch, arrival, or change
   // in the population can attract the observer after a minimum unhurried dwell.
   if(lock?.type==='transit'&&voyages.craft.get(lock.id)?.p>.82){idle=Math.max(idle,9)}
   if(idle<9)return;
   if(lock?.type==='transit'){
     const route=voyages.craft.get(lock.id);
     if(!route||route.p>.80){
       const home=lock.dest,slot=lock.slot;
       v.scope=home;lock={type:'landing',home,slot,deadline:lock.end+12};
       idle=0;
     }
     return
   }
   if(lock?.type==='landing'&&t<lock.deadline&&idle<17)return;
   const fresh=[...voyages.craft.values()].filter(x=>x.seed&&x.p<.77&&!visited.includes('v'+x.f.id));
   if(fresh.length&&v.speed<=4&&(!lock||idle>12)){
     const entry=fresh.sort((a,b)=>Math.abs(a.p-.23)-Math.abs(b.p-.23))[0],f=entry.f;
     v.scope=-1;lock={type:'transit',id:f.id,dest:f.home,slot:f.slot,end:f.end};visited.push('v'+f.id);
     visited=visited.slice(-20);idle=0;return
   }
   if(idle<13)return;
   const event=s.events.slice().reverse().find(e=>t-e.t<15&&['heat','release','open','birth','pulse'].includes(e.kind)&&live.has(e.kind==='birth'?e.to:e.from)&&e.from!==recentStudy&&!visited.includes('e'+e.id));
   if(event&&v.speed<=4&&lock?.type!=='study'){
     const id=event.kind==='birth'?event.to:event.from;
     recentStudy=id;v.scope=live.get(id).home;lock={type:'study',id};
     visited.push('e'+event.id)
   }else{
     const weights=s.systems.map((h,i)=>(i===v.scope?-1:0)+(i===v.scope||visited.indexOf('h'+i)>visited.length-4?-5:0)+
       .02*h.power+Math.sin(i*4.786+s.eventId*.53)+.04*s.nodes.filter(n=>n.home===i).length);
     let h=weights.indexOf(Math.max(...weights));
     if(visited.slice(-4).indexOf('g')===-1&&v.scope!==-1){h=-1;visited.push('g')}else visited.push('h'+h);
     v.scope=h;lock={type:'overview'}
   }
   visited=visited.slice(-20);idle=0
 }
 function update(s,t,v,W,H,dt,instant=false){
   const a=W/H,isNarrow=W<=760&&H>=510;
   if(v.focus&&!live.has(v.focus)){v.focus='';reset()}
   if(v.flight&&!voyages.craft.has(v.flight)){
     const child=afterFlight&&s.nodes.find(n=>n.home===afterFlight.home&&(n.id===afterFlight.to||(!afterFlight.to&&n.slot===afterFlight.slot)));
     if(afterFlight)v.scope=afterFlight.home;
     v.flight=0;reset();
     if(child){v.scope=child.home;v.focus=child.id}
   }
   pilot(s,t,v,dt);
   let guided=v.auto&&lock?.type==='transit'&&v.speed===1?voyages.craft.get(lock.id):null;
   v.liveShip=guided&&guided.p>.414&&guided.p<.84?guided.f.id:0;
   const follow=voyages.craft.get(v.flight||v.liveShip);
   const starMap=v.scope===-1,scaleForScreen=Math.max(1,1.505/a);
   let focus=live.get(v.focus),key='system'+v.scope,profile;
   if(v.trace&&!live.has(v.trace))v.trace='';
   const angle=v.angle||0,probeView=v.trace==='grok'&&!v.focus&&v.scope===0?angle:0;
   if(!hand&&!v.auto&&!focus&&!follow&&angle!==lastLook){
     pitch=angle===1?1.569:angle===2?(probeView?-.12:.083):.62;
     // Shift the line of sight off the nodes so the probe clears the sun in projection.
     yaw=angle===2?(probeView?-.44:.56):0;lastLook=angle
   }
   let tyaw=yaw,tpitch=pitch;
   if(starMap)wish.copy(atlasCenter);else wish.copy(centers[v.scope]);
   if(v.auto&&!v.focus&&!v.flight){
     tyaw=.26*sin(spin*.045)+sin(spin*.02)*.098;
     tpitch=starMap?.569+.077*sin(spin*.082):.62+.034*sin(spin*.082);
   }
   if(starMap)lead.setScalar(0);
   frameD=profile=starMap?atlasDist(a):frame(v.scope,tyaw,tpitch,a,H,v.hidden,probeView);
   keep.copy(wish).add(lead);
   if(v.auto&&!v.focus&&!v.flight){
     if(lock?.type==='study'){
       const obj=live.get(lock.id);
       if(obj){key='study'+obj.id;wish.lerp(obj.root.position,.89);profile=(955+obj.r*4)*scaleForScreen}
     }
     if(lock?.type==='landing'){
       const q=Orbits.atSlot(lock.home,lock.slot,t);wish.lerp(q,.58);profile=(1690+.37*q.distanceTo(centers[lock.home]))*scaleForScreen;
     }
   }
   if(key==='system'+v.scope&&!starMap&&!focus&&!follow)wish.add(lead);
   if(focus){
      if(!hand)tpitch=.805;
      key='focus'+focus.id;wish.copy(focus.root.position);
      const group=focus.id==='qwen'||focus.id==='apple';
      if(group&&!hand){
        starDir.copy(centers[focus.home]).sub(wish);
        tyaw=atan2(starDir.x,starDir.z);tpitch=.32;
      }
      const aim=group?focus.id==='qwen'?10.65:8.6:focus.id==='grok'?6.65:7.74;
      const safe=group&&W<1030&&!isNarrow&&!v.hidden?Math.min(1.72,1.22/(a*.57)):1;
      profile=Math.max(focus.orbit.r,25)*aim*Math.max(1,(group?1.12:.97)/a)*Math.max(1,safe)
   }
   if(follow){
     if(v.flight)afterFlight=follow.f;key='ship'+follow.f.id;wish.copy(follow.base.position);
     const forward=follow.b.clone().sub(follow.base.position).normalize();
     const toHome=centers[follow.f.home].clone().sub(follow.base.position).normalize();
     if(follow.seed)forward.lerp(toHome,.53*Math.min(1,(1-follow.p)*3)).normalize();
     tyaw=Math.atan2(-forward.x,-forward.z)+.32+.073*sin(follow.p*5.3);tpitch=-Math.asin(clamp(forward.y,-.83,.83))+.145;
     profile=(follow.seed?235:170)*Math.max(1,1.19/a);
     wish.addScaledVector(forward,11);
   }
   wish.add(offset);
   let desired=clamp(profile/zoom,(focus?focus.r*2.5:100),64800);
   if(key!==lastKey||angle!==shotAngle){
     shotAngle=angle;
     dist0=distance;start.copy(at);phase=0;cy0=cy;cp0=cp;
     const meters=start.distanceTo(wish);
     travel=follow?(v.auto?3.14:1.48):v.auto?(meters>1560?Math.min(4.2,2+meters/3900):1.8):(meters>2200?1.86:1.01);
     blend=meters>890?Math.min(meters*.69,6990):0;
     lastKey=key;
   }
   phase=clamp(phase+(hand?2.33:1)*dt/travel);
   if(first||instant)phase=1;
   const ease=phase*phase*(3-2*phase);
   const travelRatio=desired/dist0;
   const dolly=dist0*Math.pow(travelRatio,ease);
   const weight=abs(travelRatio-1)>.01?(dolly-dist0)/(desired-dist0):ease;
   at.copy(start).lerp(wish,weight);
   distance=dolly+blend*sin(weight*PI);
   const move=instant||first?1:1-exp(-dt*11.5);
   if(phase<1&&!hand){
      const k=1-(1-ease)**1.6;
      cy=cy0+Math.atan2(sin(tyaw-cy0),cos(tyaw-cy0))*k;cp=cp0+(tpitch-cp0)*k
   }else{
      cy+=Math.atan2(sin(tyaw-cy),cos(tyaw-cy))*move;cp+=(tpitch-cp)*move
   }
   const vis=focus&&!v.hidden;
   const shiftX=vis?(H<510?Math.min(145,W*.22):!isNarrow?Math.min(155,W*.192):0):0;
   const shiftY=vis&&isNarrow?Math.min(134,H*.18):0;
   sx+=(shiftX-sx)*move;sy+=(shiftY-sy)*move;
   
   look.set(sin(cy)*cos(cp),sin(cp),cos(cy)*cos(cp));
   right.set(cos(cy),0,-sin(cy));up.crossVectors(look,right).normalize();
   camera.position.copy(at).addScaledVector(look,distance);camera.up.copy(up);camera.lookAt(at);
   camera.aspect=a;camera.setViewOffset(W,H,sx,sy,W,H);camera.updateMatrixWorld(true);
   first=false;
   const fieldRange=starMap?distance:distance/Math.max(1,frameD/4800);
   return {distance,fieldRange,scope:v.scope,at,phase,zoom,focusId:focus?.id||'',what:key};
 }
 function settle(v){
   yaw=cy;pitch=cp;hand=true;
   offset.copy(at).sub(keep);offset.clampLength(0,13800);
   zoom=clamp(frameD/distance,.062,9);
   phase=1;lock=null;
 }
 return {update,drag,rescale,reset,settle,inspect:()=>({yaw:cy,pitch:cp,zoom,at:at.toArray(),distance,phase,shot:lastKey,lock:lock?.type||''})};
}
window.makeObserver=makeObserver;
})();