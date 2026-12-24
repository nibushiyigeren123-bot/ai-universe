// Screen-space names are laid out after projection and participate in picking.
(()=>{
'use strict';
const T=THREE,V=(...n)=>new T.Vector3(...n),{sin,cos,abs,pow,sqrt,PI}=Math,U=2*PI;
const {centers,stars}=Orbits;
const clamp=(v,m=0,M=1)=>Math.min(M,Math.max(m,v));
const hex=n=>'#'+n.toString(16).padStart(6,'0');
const hotColor='#ffa66d';
const col=n=>new T.Color(n).lerp(new T.Color(0xe7f3ff),.43).getStyle();
const font=(n,bold=600)=>bold+' '+n+'px "Segoe UI","Microsoft YaHei UI","Microsoft YaHei",sans-serif';
const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
function labeler(canvas,cam){
 const ctx=canvas.getContext('2d'),hits=[],labels=[],points=[],temp=V();
 let W,H,scale;
 const project=(p,r)=>{
   temp.copy(p).applyMatrix4(cam.matrixWorldInverse);let z=-temp.z;
   if(z<2)return null;
   temp.applyMatrix4(cam.projectionMatrix);
   let x=(temp.x+1)*W/2,y=(1-temp.y)*H/2,pix=r*scale/z;
   if(x+pix<0||x-pix>W||y+pix<0||y-pix>H)return null;
   return {x,y,r:pix,z}
 };
 function draw(s,t,v,w,h,dpr,live,cores,ships,gesture,hover){
   W=w;H=h;scale=H*cam.projectionMatrix.elements[5]*.5;hits.length=labels.length=points.length=0;
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
   const narrow=W<740&&H>510, small=W<945||H<542;
   const map=v.scope===-1&&gesture.distance>6750;
   let top=v.hidden?8:narrow?105:H<510?49:79,bot=H-(v.hidden?9:H<510?51:narrow?103:90);
   const reserved=[];
   const marks=[],etchings=[];
   const probeView=v.trace==='grok'&&v.angle&&!v.focus&&v.scope===0;
   const traced=v.trace||'';
   const compact=W<650;
   const expanded=W>920&&H>485&&!v.focus&&!v.flight&&!map&&v.angle!==2;
   const massVisible=v.focus==='qwen'&&v.labels&&live.get('qwen')?.masses&&gesture.distance<2600;
   if(v.focus&&!v.hidden){
     if(!narrow)reserved.push({x:W-(H<510?Math.min(310,W*.45):341),y:top,w:354,h:bot-top});
     else bot-=Math.min(277,H*.36)
   }
   if(v.labels&&v.focus==='apple'&&gesture.phase>.85){
     // Anchor the two names on the actual projected rock faces. Leave small rocks clean.
     const group=live.get('apple');
     for(const [id,lines,k] of [['apple-ice',['Siri'],.73],['apple-iron',['Apple','Intelligence'],.94]]){
       const mesh=group?.root.getObjectByName(id);
       if(!mesh)continue;
       const p=project(mesh.getWorldPosition(V()),group.r*k);
       if(!p||p.r<22||p.r>H*.6)continue;
       const size=Math.min(lines.length===1?19:17,Math.floor(p.r*(lines.length===1?.53:.279)));
       if(size<10)continue;
       ctx.font=font(size,700);
       const w=6+Math.ceil(Math.max(...lines.map(line=>ctx.measureText(line).width))),h=(size+2)*lines.length+3;
       const box={x:p.x-w/2,y:p.y-h/2,w,h};
       if(box.x<3||box.x+w>W-3||box.y<top||box.y+h>bot||reserved.some(a=>overlaps(box,a)))continue;
       etchings.push({p,box,lines,size});reserved.push(box)
     }
   }
   if(massVisible){
     // Project the actual four model centres. Keep each callout attached to its own crystal.
     const right=reserved[0]?reserved[0].x-10:W-9;
     const positions=live.get('qwen').masses.map(m=>({name:m.name,p:project(m.object.getWorldPosition(V()),m.r)})).filter(o=>o.p);
     if(positions.length>=2){
       const size=clamp(Math.round(Math.min(W/54,H/46)),compact?11:12,18);
       const rowH=size+11;
       ctx.font=font(size,650);
       const row=positions.sort((l,r)=>l.p.x-r.p.x);
       const widest=Math.ceil(Math.max(...row.map(e=>ctx.measureText(e.name).width)))+9;
       const stride=Math.min(widest+5,(right-10)/row.length);
       let x0=6+stride*.5;
       const upper=Math.min(...row.map(e=>e.p.y-e.p.r)),lower=Math.max(...row.map(e=>e.p.y+e.p.r));
       const below=lower+rowH+18<bot||upper<top+rowH+16;
       const y=clamp(below?lower+rowH*.5+15:upper-rowH*.5-15,top+rowH*.5,bot-rowH*.5);
       for(let i=0;i<row.length;i++){
         const {name,p}=row[i],x=clamp(p.x,x0,right-(row.length-i-.5)*stride);
         x0=x+stride;
         const box={x:x-stride*.5,y:y-rowH*.5,w:stride,h:rowH};
         marks.push({name,p,x,y,size,box,below});
         reserved.push(box)
       }
     }
   }
   function add(p,r,kind,id,main,sub,color,rank,opts={}){
      const q=project(p,r);if(!q)return;
      const target=kind+':'+id,over=(hover===target),focus=kind==='body'&&id===v.focus;
      const hit={...q,kind,id,main,sub,color,over,focus,target,rank:rank+(over?44:0)+(focus?33:0),...opts};
      points.push(hit);
   }
   for(let k=0;k<4;k++){
     const d=cam.position.distanceTo(centers[k]);
     if(!map&&k!==v.scope&&d>3000)continue;
     const nodes=s.nodes.filter(n=>n.home===k),star=s.systems[k];
     const sub=map?nodes.length+' 颗星体   ·   储备 '+Math.round(star.power)+'%':(d<900?'算力储备 '+Math.round(star.power)+'%':'');
     add(centers[k],cores[k].r,'system',k,star.name+(map?'星系':''),sub,col(stars[k]),14,{system:true});
   }
   for(const n of s.nodes){
     const b=live.get(n.id),own=v.focus===n.id,d=cam.position.distanceTo(b.root.position);
     if(map&&!own)continue;
     if(v.scope!==n.home&&!own&&d>2210)continue;
     let accent=col(Orbits.pigments[n.brand]);
     const release=n.publishingUntil>t&&n.level>1,young=n.generation&&t-n.born<12;
     let sub='';
     if(own&&!v.hidden)sub=n.mode+'  ·  第 '+n.level+' 版';
     else if(!v.focus&&!small&&!probeView){
       if(young)sub='新生 · 第 '+n.generation+' 代';
       else if(release)sub='发布第 '+n.level+' 版';
       else if(n.cooling)sub='过热冷却'
     }
     const material=n.id==='apple'||n.id==='qwen';
     const station=n.id==='grok';
     let title=n.name;
     if(expanded||own||hover==='body:'+n.id){
       if(n.id==='apple')title=own&&compact?'苹果残骸带':'苹果失落行星带';
       if(n.id==='qwen')title='千问小行星带';
       if(station)title='Grok 观测卫星'
     }
     if(n.id==='apple')accent='#e0e6f5';
     if(n.id==='qwen')accent='#e0b9ff';
     if(station)accent='#ffda89';
     if(!own&&n.id===traced&&v.angle)sub=station?'倾角 '+Orbits.tracks.grok[4]+'°':material?'碎石带':n.mode;
     if(station&&probeView&&v.angle===2){
       const h=b.root.position.y;
       if(!narrow)title='Grok 观测卫星';
       sub+=(abs(h)<22?' · 穿过星盘':h>0?' · 星盘上方':' · 星盘下方')
     }
     let proxy=b.r;
     if(material)proxy*=own?(n.id==='apple'?2.05:1.06):(n.id==='qwen'?2.02:1.8);
     if(station&&!own)proxy*=1.24;
     if(own&&material&&v.hidden)sub='';
     add(b.root.position,proxy,'body',n.id,title,sub,accent,n.id===traced?21:station||material?15:young?13:release?12:8+Math.min(3,b.r/37),
       {energy:n.progress/100,hot:n.cooling,fresh:!!young,mode:n.mode,material,station})
   }
   for(const ship of ships.values()){
     const f=ship.f;
     if(!ship.seed&&map)continue;
     const name=live.get(f.from)?.name||s.nodes.find(n=>n.id===f.from)?.name||'';
     const end=s.systems[f.home].name;
     const to=ship.seed?end:s.nodes.find(n=>n.id===f.to)?.name||'';
     const withWord=ship.seed?(probeView?'种子舱 → '+end:'飞往'+end):'权重传输';
     const track=(v.flight||v.liveShip)===f.id;
     add(ship.base.position,track?(ship.seed?25:17):0,'flight',f.id,track||map?name+' → '+to:withWord,
       track||map?(ship.seed?'种子舱':'权重')+' · '+Math.ceil(f.end-t)+' 秒后抵达':'',ship.seed?'#ffdb91':'#8ef1ff',track?59:ship.seed?17:2,{quiet:!track&&(!ship.seed||!!v.focus),follow:track,seed:ship.seed});
   }
   points.sort((a,b)=>a.z-b.z);
   const bodies=[];
   for(const point of points){
     const {x,y,z,r,kind}=point;
     if(bodies.some(q=>q.z+r<z&&Math.hypot(x-q.x,y-q.y)<q.r-r*.23))continue;
     if(kind!=='flight'&&r>5&&r<H){
       bodies.push(point);
       const m=Math.min(r*.94,245);reserved.push({x:x-m,y:y-m,w:m*2,h:m*2})
     }
     hits.push(point)
   }
   if(probeView&&v.angle===2&&v.orbits&&v.labels&&gesture.phase>.7){
      const obj=live.get('grok'),hit=hits.find(q=>q.id==='grok'&&q.kind==='body');
      if(hit&&obj){
        // A perpendicular down to the star's reference plane; both ends are projected in 3D.
        const ref=obj.root.position.clone();ref.y=0;
        const foot=project(ref,.5);
        if(foot){
          const d=Math.hypot(foot.x-hit.x,foot.y-hit.y);
          if(d>hit.r+14){
            const l=(hit.r+2)/d;
            ctx.save();ctx.lineWidth=1.15;ctx.strokeStyle='#ffe59f';ctx.globalAlpha=.70*clamp((gesture.phase-.7)/.3);ctx.setLineDash([3,4]);
            ctx.beginPath();ctx.moveTo(hit.x+(foot.x-hit.x)*l,hit.y+(foot.y-hit.y)*l);ctx.lineTo(foot.x,foot.y);ctx.stroke();
            ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(foot.x-4,foot.y);ctx.lineTo(foot.x+4,foot.y);ctx.stroke();ctx.restore()
          }
        }
      }
   }
   const painted=hits.slice().sort((a,b)=>b.rank-a.rank);
   for(const point of painted){
     const {x,y,z,r,kind,over,focus,system,color,main,follow}=point;
     if(r>H*.52||x<0||x>W||y<0||y>H)continue;
     if(!v.labels&&!over)continue;
     if(point.quiet&&!over)continue;
     if(probeView&&v.angle===2&&!over&&kind==='body'&&!point.station&&!point.material)continue;
     if(v.focus&&!focus&&!over&&!system&&z>2100)continue;
     if((kind==='flight'||focus||over||system&&map)&&!point.material&&!point.station){
       ctx.save();ctx.strokeStyle=color;ctx.lineWidth=focus?1.4:1;
       const radius=kind==='flight'?Math.max(8,r*.96):Math.max(system&&map?14:2,r*1.16+2);
       ctx.globalAlpha=over?.94:.60;
       for(let i=0;i<4;i++){
         ctx.beginPath();const a=i*PI/2;ctx.arc(x,y,radius,a-.31,a+.31);ctx.stroke();
       }
       if(focus){
         ctx.strokeStyle=point.hot?hotColor:color;ctx.globalAlpha=.76;ctx.beginPath();
         ctx.arc(x,y,radius+4,-PI/2,-PI/2+U*point.energy);ctx.stroke()
       }
       ctx.restore()
     }
     const big=system&&map;
     let size=big?(small?15:19):focus?17:clamp(Math.round(Math.min(W/110+1.1,H/63+1)),small?11:12,16)+(system?1:0);
     let sub=point.sub;
     if(narrow&&!focus&&!over&&!follow)sub='';
     if(!sub&&over&&kind==='body')sub=point.mode;
     ctx.font=font(size);
     const width=ctx.measureText(main).width+12;
     const size2=Math.max(10,size-3);
     ctx.font=font(size2,500);const width2=sub?ctx.measureText(sub).width+12:0;
     const ww=Math.ceil(Math.max(width,width2)),hh=size+8+(sub?size2+4:0);
     const gap=Math.max(9,r+(system?10:6))+(kind==='flight'?7:0)+(point.station&&r<28?6:0);
     let candidates=[[x-ww/2,y+gap],[x-ww/2,y-hh-gap],[x+gap,y-hh/2],[x-ww-gap,y-hh/2]];
     if(point.id==='qwen'&&focus&&marks.length){
       const edge=marks[0].below?Math.min(...marks.map(m=>m.p.y-m.p.r))-hh-Math.max(21,r*.61):Math.max(...marks.map(m=>m.p.y+m.p.r))+Math.max(21,r*.61);
       candidates.unshift([x-ww/2,edge])
     }
     if(point.station&&probeView&&v.angle===2&&live.get('grok')?.root.position.y>0)candidates.splice(0,2,candidates[1],candidates[0]);
     if(narrow&&x<W*.15)candidates.reverse();
     for(let side=0;side<2;side++)for(let j=1;j<=3;j++)candidates.push([x-ww/2+(side?1:-1)*ww*.33,y+(y>H*.54?-hh-gap-9*j:gap+12*j)]);
     let place;
     for(const [px,py] of candidates){
        const p={x:clamp(px,3,W-ww-3),y:py,w:ww,h:hh};
        if(p.y<top||p.y+p.h>bot||reserved.some(q=>overlaps(p,q)))continue;
        place=p;break
     }
     if(!place&&(compact||point.id===traced||point.station)){
        search:for(let k=1;k<=6;k++){
          for(let i=0;i<16;i++){
             const a=(i%2===0?i*.5:-(1+i)*.5)*PI/8;
             const d=r+17+8*k,p={x:clamp(x+sin(a)*d-ww/2,4,W-ww-4),y:y+cos(a)*d-hh/2,w:ww,h:hh};
             if(p.y<top||p.y+p.h>bot||reserved.some(q=>overlaps(p,q)))continue;
             place=p;break search
          }
        }
     }
     if(!place&&!(focus||over||follow))continue;
     if(!place)place={x:clamp(x-ww/2,4,W-ww-4),y:clamp(y+gap,top,bot-hh-4),w:ww,h:hh};
     if(place.y<top)continue;
     reserved.push(place);labels.push({...place,target:point.target});
     const tx=place.x+ww/2,ty=place.y+size*.5+4;
     const dx=tx-x,dy=ty-y,dist=Math.hypot(dx,dy);
     ctx.save();
     if((dist-r>46||point.material&&!focus&&dist-r>10)&&!(point.id==='qwen'&&focus)){
       const ex=dx/dist,ey=dy/dist;
       ctx.strokeStyle=color;ctx.globalAlpha=.49;ctx.lineWidth=.8;ctx.beginPath();const inset=point.material&&!focus?r*.56:r+3;ctx.moveTo(x+ex*inset,y+ey*inset);ctx.lineTo(tx-ex*Math.min(ww*.46,24),ty-ey*(hh*.59));ctx.stroke()
     }
     ctx.globalAlpha=1;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
     ctx.font=font(size,focus||system?700:600);ctx.lineWidth=3.6;ctx.strokeStyle='rgba(0,7,17,.94)';
     ctx.shadowColor='rgba(1,6,14,.88)';ctx.shadowBlur=6;
     ctx.strokeText(main,tx,ty);ctx.fillStyle=over||focus?'#ffffff':color;ctx.fillText(main,tx,ty);
     if(sub){ctx.font=font(size2,500);ctx.fillStyle=point.hot?hotColor:'#d0eaff';ctx.strokeText(sub,tx,ty+size+2);ctx.fillText(sub,tx,ty+size+2)}
     ctx.restore()
   }
   for(const {name,p,x,y,size,box,below} of marks){
     ctx.save();
     const sign=below?1:-1;
     const a=p.y+sign*(p.r+3),b=y-sign*(size*.55+4);
     ctx.strokeStyle='rgba(216,175,255,.78)';ctx.lineWidth=1.05;
     if(sign*(b-a)>1){
       ctx.beginPath();ctx.moveTo(p.x,a);ctx.lineTo(x,b);ctx.stroke()
     }
     ctx.font=font(size,650);ctx.lineJoin='round';ctx.textAlign='center';ctx.textBaseline='middle';
     ctx.lineWidth=4;ctx.strokeStyle='#04071c';ctx.strokeText(name,x,y);ctx.fillStyle='#f1dfff';ctx.fillText(name,x,y);ctx.restore();
     labels.push({...box,target:'body:qwen',mass:name});
   }
   for(const {p,box,lines,size} of etchings){
     ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=font(size,700);
     ctx.lineJoin='round';ctx.lineWidth=3.5;ctx.strokeStyle='rgba(6,12,29,.74)';ctx.fillStyle='#ebf3ff';
     ctx.globalAlpha=clamp((gesture.phase-.85)/.15);
     lines.forEach((line,i)=>{
       const y=p.y+(i-(lines.length-1)/2)*(size+2);
       ctx.strokeText(line,p.x,y);ctx.fillText(line,p.x,y)
     });
     ctx.restore();labels.push({...box,target:'body:apple',remnant:lines.join(' ')})
   }
 }
 function pick(x,y){
   let p=labels.find(q=>x>=q.x&&x<=q.x+q.w&&y>=q.y&&y<=q.y+q.h);
   if(p)return p.target;
   let best=Infinity,item=null;
   for(let a of hits){
      let d=Math.hypot(x-a.x,y-a.y)/Math.max(16,a.r*1.05);
      if(d<=1.03&&d<best){best=d;item=a.target}
   }
   return item
 }
 return {draw,pick,debug:()=>({hits:hits.map(({target,x,y,r,main})=>({target,x,y,r,main})),labels:labels.map(l=>({...l}))})}
}
window.makeLabeler=labeler;
})();