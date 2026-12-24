(()=>{
'use strict';
const T=THREE,V=(...n)=>new T.Vector3(...n),{centers,stars,tracks,trajectory,tau}=Orbits;
const clamp=(v,m=0,M=1)=>Math.min(M,Math.max(m,v));
function createSky(canvas,layer){
 const gl=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false,preserveDrawingBuffer:false});
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.95,75000);
 const live=new Map(),rails=[];
 let width,height,ratio,token,hover='',rendered=0;
 const hemi=new T.HemisphereLight(0xe3edff,0x758cd8,.66),key=new T.DirectionalLight(0xfff0dc,1.28),rim=new T.DirectionalLight(0x8cbaff,1.55);
 key.position.set(-3,4,3.5);rim.position.set(2,2,-4);scene.add(hemi,key,rim);
 const field=makeStarfield(gl,scene,85372177),map=AstroArt.dustTexture(),art=WorldArt.factory(scene,map);
 const cores=centers.map((_,i)=>art.core(i));
 const voyages=makeVoyages(scene,art),pilot=makeObserver(cam,live,voyages),ink=makeLabeler(layer,cam);
 function path(o,color,alpha,slot,id){
    const l=AstroArt.arc(scene,o.point,0,tau,color,alpha,o.e>.3?640:360);
    l.name='orbit:'+id;
    rails.push({l,o,alpha,slot,id,color});
 }
 for(const id of Object.keys(tracks)){
   const o=trajectory({brand:id,home:0});
   const color={grok:0xffc451,kimi:0x52dfff,minimax:0xff677f,apple:0xd7ecff,qwen:0xcd91ff}[id]||0x9ed1ff;
   path(o,color,id==='grok'?.54:o.e>.3?.25:.19,-1,id)
 }
 for(let h=1;h<4;h++)for(let j=0;j<7;j++)path(trajectory({home:h,slot:j}),stars[h],.23,j,h+'/'+j);
 function size(w,h,dpr){
   if(w===width&&height===h&&ratio===dpr)return;
   width=w;height=h;ratio=dpr;gl.setPixelRatio(dpr);gl.setSize(w,h,false);
   layer.width=Math.round(w*dpr);layer.height=Math.round(h*dpr);
 }
 function invalidate(){
   token=null;hover='';voyages.clear();pilot.reset(true);for(let b of live.values())b.dispose();live.clear();
 }
 function render(s,t,v,dt=1/60,instant=false){
   if(s!==token){invalidate();token=s}
   const ids=new Set(s.nodes.map(n=>n.id));
   for(let [id,b] of live)if(!ids.has(id)){voyages.retire(id,b.root.position,b.r);b.dispose();live.delete(id)}
   for(let n of s.nodes){
     let b=live.get(n.id);
     if(!b){b=art.create(n,trajectory(n));b.name=n.name;live.set(n.id,b)}
     b.update(t,n);
   }
   for(let i=0;i<4;i++)cores[i].update(t,s.systems[i]);
   voyages.update(s,t,live,cam,v);
   const gesture=pilot.update(s,t,v,width,height,dt,instant);
   voyages.alignCarrier(t,cam,v);
   field.update(t,cam,width*ratio,gesture,live.get(v.focus));
   const focus=s.nodes.find(n=>n.id===(v.focus||v.trace));
   const pointed=hover.startsWith('body:')?s.nodes.find(n=>n.id===hover.slice(5)):null;
   const lane=n=>n&&(n.home?n.home+'/'+n.slot:n.brand);
   const selected=lane(focus),hovered=lane(pointed);
   for(let {l,o,alpha,slot,id,color} of rails){
     const d=cam.position.distanceTo(centers[o.home]);
     const occupied=slot<0||s.nodes.some(n=>n.home===o.home&&n.slot===slot);
     const active=selected===id||hovered===id, belt=id==='apple'||id==='qwen';
     // Close-ups isolate the selected orbit. Both asteroid belts are defined
     // by the rocks themselves; never draw a spurious centreline through them.
     l.visible=!!v.orbits&&!belt&&(!v.focus||selected===id);
     l.material.color.setHex(active&&id!=='grok'?0xb7f5ff:color);
     const distOpacity=clamp((v.angle?7900:5150)/d,.13,1);
     const remote=v.scope===o.home?1:v.scope===-1?.14:.085;
     l.material.opacity=remote*(active?.86:alpha*(occupied?1:.38)*(focus?.58:1)*distOpacity*clamp(gesture.distance/950,.34,1))
   }
   for(let b of live.values()){
     b.root.visible=cam.position.distanceTo(b.root.position)>b.r*.925;
   }
   gl.render(scene,cam);rendered++;
   ink.draw(s,t,v,width,height,ratio,live,cores,voyages.craft,gesture,hover)
 }
 function debug(){
    return {...ink.debug(),camera:pilot.inspect(),rendered,width,height,ratio,calls:gl.info.render.calls,triangles:gl.info.render.triangles,
     memory:{...gl.info.memory},programs:gl.info.programs.length,
     rails:rails.map(({id,l})=>({id,visible:l.visible,opacity:l.material.opacity,color:l.material.color.getHex()})),
     flights:[...voyages.craft.values()].map(o=>({id:o.f.id,progress:o.p,at:o.base.position.toArray(),from:o.a.toArray(),to:o.b.toArray()})),
     positions:[...live.values()].map(o=>({id:o.id,r:o.r,span:o.orbit.span,at:o.root.position.toArray()}))}
 }
 function dispose(lost=false){
   // After WebGL restoration old buffers and VAOs have already been released by the driver.
   if(!lost){invalidate();field.dispose();art.free(scene);map.dispose()}
   gl.dispose();
 }
 return {size,render,debug,dispose,pick:ink.pick,hover(target){hover=target},pilot,invalidate};
}
window.createSky=createSky;
})();
