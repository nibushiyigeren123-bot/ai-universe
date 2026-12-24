// Flights always interpolate between the actual departure and future rendezvous.
(()=>{
'use strict';
const T=THREE,V=(...n)=>new T.Vector3(...n),{sin,cos,abs,pow,sqrt}=Math,U=Math.PI*2;
const {bezier,between,centers,pigments,atSlot}=Orbits;
const clamp=(v,m=0,M=1)=>Math.min(M,Math.max(m,v));
function voyages(scene,art) {
 const craft=new Map(),echoes=new Map(),retired=[];
 let carrier=null,owner=null;
 function launch(f,live){
   let n=live.get(f.from),to=live.get(f.to),seed=f.kind==='seed';
   if(!n||(!seed&&!to))return null;
   const a=n.orbit.at(f.start),b=seed?atSlot(f.home,f.slot,f.end):to.orbit.at(f.end);
   const span=a.distanceTo(b),c=between(a,b,(seed?.18:.36)*span,3.8*f.id);
   const color=seed?0xffce72:0x62ebff;
   const root=new T.Group();scene.add(root);
   const route=AstroArt.arc(root,t=>bezier(a,c,b,t),0,1,color,.22,76);
   const trail=new T.BufferGeometry();
   const xy=new T.BufferAttribute(new Float32Array(3*37),3).setUsage(T.DynamicDrawUsage);
   trail.setAttribute('position',xy);const values=[];
   const cc=new T.Color(color);
   for(let j=0;j<37;j++){const f=(j/36)**1.26;values.push(f*cc.r,f*cc.g,f*cc.b)}
   trail.setAttribute('color',new T.Float32BufferAttribute(values,3));
   const ray=new T.Line(trail,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.91,blending:T.AdditiveBlending,depthWrite:false}));ray.frustumCulled=false;root.add(ray);
   const base=new T.Group();root.add(base);
   const hull=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xfffceb}));
   hull.scale.set(seed?5.1:3.2,seed?5.1:3.2,seed?16:6.5);base.add(hull);
   const plume=art.glow(base,color,seed?106:54,.96);
   art.glow(base,color,seed?52:22,1);
   const wing=new T.Mesh(new T.ConeGeometry(10,22,4,1,true),new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.6}));
   if(seed){wing.rotation.x=Math.PI/2;wing.position.z=-6;base.add(wing)}
   else {wing.geometry.dispose();wing.material.dispose()}
   const tail=Array.from({length:10},(_,i)=>art.glow(root,color,(1-i*.068)*(seed?43:22),.8));
   const aux=V(),up=V(0,0,1);
   return {root,base,hull,wing,plume,route,f,a,b,c,source:n.home,seed,color,p:.01,
     update(t,distance,labels){
       const p=this.p=clamp((t-f.start)/(f.end-f.start)),fade=clamp(Math.min(p,1-p)*16);
       bezier(a,c,b,p,base.position);
       aux.copy(c).sub(a).multiplyScalar(1-p).addScaledVector(b,p).addScaledVector(c,-p);
       base.quaternion.setFromUnitVectors(up,aux.normalize());
       const scale=clamp(distance/1680,.6,seed?4.9:1.5);
       base.scale.setScalar(scale*(.77+.23*fade));plume.material.opacity=.87+.13*sin(t*9);
       route.visible=!!labels;route.material.opacity=fade*.32;
       let len=seed?.145:.277;
       for(let i=0;i<37;i++){bezier(a,c,b,Math.max(0,p-len*(1-i/36)),aux);xy.setXYZ(i,aux.x,aux.y,aux.z)}
       xy.needsUpdate=true;
       for(let i=0;i<tail.length;i++){
         let k=1-i/10,s=tail[i],phase=p-(i+1)*len/13;
         s.visible=phase>=0;
         if(s.visible){bezier(a,c,b,phase,s.position);s.scale.setScalar(scale*k*(seed?49:23));s.material.opacity=k*.81}
       }
     }};
 }
 function ripple(event,origin,r,shade){
   const burst=new T.Group();scene.add(burst);burst.position.copy(origin);
   const color=shade||({heat:0xff5932,birth:0xffe19a,release:0x70faff,pulse:0xffce65,open:0x6dffb7,retire:0xba86ff,seed:0xffd473})[event.kind];
   if(!color){burst.removeFromParent();return}
   const ring=new T.Mesh(new T.RingGeometry(.958,1,92),new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));
   const flash=art.glow(burst,color,r*5,1);
   burst.add(ring);
   const dur=event.kind==='birth'?4.5:3.3;
   const p=[],random=AstroArt.randomSequence(2848+event.id*813);
   for(let i=0;i<58;i++){let n=random()*2-1,a=random()*U,l=sqrt(1-n*n),d=.58+.55*random();p.push(l*d*cos(a),n*d,l*d*sin(a))}
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
   const sparks=new T.Points(geo,new T.PointsMaterial({color,map:art.texture,size:7.2,transparent:true,opacity:.82,blending:T.AdditiveBlending,depthWrite:false}));burst.add(sparks);
   const obj={root:burst,update(t,live){
     const a=(t-event.t)/dur;if(a>=1||a<0)return false;
     const follow=live.get(event.kind==='birth'?event.to:event.from);
     if(follow)burst.position.copy(follow.root.position);
     const z=1-(1-a)**2,k=event.kind==='retire'?1-z:z;
     ring.scale.setScalar(r*(.94+k*2.3));ring.rotation.set(1.22+.051*sin(a*U),.28,event.id*.93,'ZXY');ring.material.opacity=(1-a)**1.4*.61;
     flash.material.opacity=.71*(1-a)**4;flash.scale.setScalar(r*(6.3+2*a));
     sparks.scale.setScalar(r*(.78+z*2.33));sparks.material.opacity=.89*(1-a);return true;
   }};
   echoes.set(event.id,obj)
 }
 let previous=-1;
 return {craft,retire(id,pos,r){retired.push({id,pos:pos.clone(),r});if(retired.length>48)retired.shift()},
   update(s,t,live,cam,v){
     const flightKeys=new Set(s.flights.map(f=>f.id));
     if(owner&&(!flightKeys.has(owner.f.id)||owner.f.id!==(v.flight||v.liveShip))){
       owner.hull.visible=owner.wing.visible=true;
       if(carrier){art.free(carrier.frame);carrier=null}
       owner=null
     }
     for(let [id,c] of craft)if(!flightKeys.has(id)){art.free(c.root);craft.delete(id)}
     for(let f of s.flights){
       let c=craft.get(f.id);
       if(!c){c=launch(f,live);if(!c)continue;craft.set(f.id,c)}
       c.update(t,cam.position.distanceTo(c.base.position),v.orbits&&!(v.trace==='grok'&&v.angle));
     }
     if(previous!==s.eventId){
       for(let i=s.events.length-1;i>=0;i--){
         const ev=s.events[i];if(ev.id<=previous||t-ev.t>5)break;
         if(ev.kind==='retire'){
           const dead=retired.find(n=>n.id===ev.from);if(dead)ripple(ev,dead.pos,dead.r);
         }else{
           const b=live.get(ev.kind==='birth'?ev.to:ev.from);if(b&&ev.kind!=='share')ripple(ev,b.root.position,b.orbit.r);
         }
       }
       previous=s.eventId;
     }
     for(let [id,echo] of echoes)if(!echo.update(t,live)){art.free(echo.root);echoes.delete(id)}
   },
   alignCarrier(t,cam,v){
     const ship=craft.get(v.flight||v.liveShip);
     if(!ship||cam.position.distanceTo(ship.base.position)>1720)return;
     if(!carrier){
       owner=ship;carrier=makeCarrier(art,pigments[ship.f.from.split("-")[0]]||0x6edfff,ship.seed);
       ship.base.add(carrier.frame)
     }
     if(owner!==ship)return;
     ship.base.scale.setScalar(ship.seed?1:.68);
     carrier.update(t);ship.hull.visible=ship.wing.visible=false;ship.plume.material.opacity=.14;
   },
   clear(){carrier=null;owner=null;for(let o of [...craft.values(),...echoes.values()])art.free(o.root);craft.clear();echoes.clear();retired.length=0;previous=-1}
 };
}
window.makeVoyages=voyages;
})();