// Surface, atmosphere, heat and inhabited night sides. One program for all descendant planets.
(()=>{
'use strict';
const T=THREE,{sin,cos,pow,abs,exp}=Math,V=(...v)=>new T.Vector3(...v),U=2*Math.PI;
const {stars,centers,pigments}=Orbits;
const surface=AstroArt.noiseCode+String.raw`
uniform vec3 col,source; uniform float seed,tick,hot,activity,capacity,biome;
varying vec3 vN,vRay,vPos;
void main(){
 vec3 n=normalize(vN),p=normalize(vPos),light=normalize((viewMatrix*vec4(source,0.)).xyz);
 float a=dot(n,light),mu=max(0.,dot(n,normalize(vRay)));
 float t=tick*.008;
 vec3 s=vec3(seed*9.,seed*.097,6.41);
 float land=fbm(p*3.8+s);
 float ridges=fbm(p*15.+vec3(land)*2.+s);
 float continent=smoothstep(.475,.55,land+.27*(ridges-.5));
 float lightness=.10+.77*smoothstep(-.21,.91,a)+.13*max(0.,n.y);
 vec3 ocean=mix(col*.16,col*.57,clamp(.48+.96*(land-.5)+.21*ridges,0.,1.));
 vec3 ground=mix(.33*col+.20*vec3(.26,.32,.56),mix(col,vec3(.94,.99,1.),.32),ridges);
 vec3 surfaceColor=mix(ocean,ground,continent);
 float cloudNoise=fbm(p*6.+s+vec3(2.*sin(t),ridges*.62,2.*cos(t)));
 float banks=smoothstep(.55,.76,cloudNoise+.053*sin(p.y*43.+land*16.));
 float ice=smoothstep(.81,.99,abs(p.y)+.12*(ridges-.35));
 surfaceColor=mix(surfaceColor,vec3(.9,.91,1.),max(.71*banks,.68*ice));
 // Alternating ocean climates, banded gas giants, rift worlds and ice shelves.
 float volcanic=0.;
 if(biome>.5 && biome<1.5) {
   float lat=p.y+.049*sin(9.*p.x+2.9*land)+.06*(cloudNoise-.5);
   float flow=sin(49.*lat+2.*ridges)+.43*sin(96.*lat+8.*land);
   vec3 storm=mix(col*.28,1.06*col,.45+.37*flow);
   surfaceColor=mix(storm,vec3(.88,.91,.96),.33*smoothstep(.51,.78,ridges)+.36*banks);
   continent=.17;
 } else if(biome>1.5 && biome<2.5){
   float rock=clamp(3.3*(ridges-.47)+.63,0.,1.);
   surfaceColor=mix(vec3(.026,.035,.075),col*.98,rock*(.22+.85*land));
   volcanic=(1.-smoothstep(.004,.018,abs(land+ridges*.18-.598)))*(.33+ridges*.9);
   continent=.84;
 } else if(biome>2.5){
   float floe=smoothstep(.34,.59,ridges+.12*ice);
   surfaceColor=mix(col*.33,mix(col,vec3(1.,.97,1.),.43),floe)*(.42+.96*cloudNoise);
   surfaceColor+=.16*col*smoothstep(.23,.73,land);
 }
 vec3 c=surfaceColor*lightness;
 c+=volcanic*mix(col,vec3(1.,.39,.07),.7)*(.76+.46*hot);
 float shine=pow(max(0.,dot(normalize(light+normalize(vRay)),n)),31.);
 c+=shine*(1.-continent)*vec3(.86,.9,1.)*.51;
 float twilight=smoothstep(-.18,.55,-a);
 float cities=smoothstep(.70,.86,n3(p*123.+s))*smoothstep(.4,.65,ridges)*continent;
 c+=cities*(vec3(1.,.76,.41)+.3*col)*twilight*(.17+1.92*activity);
 float f=abs(ridges-.49);
 c+=hot*hot*vec3(1.,.22,.018)*(.13+(1.-smoothstep(0.,.045,f))*.81);
 c+=col*(.07+.094*capacity+.10*activity)+vec3(1.,.28,.1)*.25*hot;
 c+=mix(col,vec3(.89,.96,1.),.51)*pow(1.-mu,2.5)*(.43+.63*lightness);
 gl_FragColor=vec4(c,1.);
}`;
const vert='varying vec3 vPos,vN,vRay;void main(){vPos=position;vN=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);vRay=-p.xyz;gl_Position=projectionMatrix*p;}';
const air='varying vec3 vN,vRay;uniform vec3 col; uniform float hot;void main(){float mu=abs(dot(normalize(vN),normalize(vRay)));float a=.49*exp(-abs(mu-.385)*9.);gl_FragColor=vec4(mix(col,vec3(1.,.33,.13),hot)*1.31,a);}';
const tint=v=>new T.Color(v).convertLinearToSRGB();
const hash=s=>{let a=713;for(let c of s)a=Math.imul(a^c.charCodeAt(0),16777619);return (a>>>0)/4294967296};
function factory(scene,texture) {
 const sphere=new T.SphereGeometry(1,60,36),moonball=new T.IcosahedronGeometry(1,1);
 const rock1=AstroArt.ironstone(41),rock2=AstroArt.ironstone(67);
 const shared=new Set([moonball,sphere,rock1.geometry,rock2.geometry,rock1.material,rock2.material,texture]);
 function free(group){
   group.removeFromParent();
   const mats=new Set(),geos=new Set();
   group.traverse(o=>{if(o.geometry&&!shared.has(o.geometry))geos.add(o.geometry);if(o.material&&!shared.has(o.material))mats.add(o.material)});
   for(const g of geos)g.dispose();
   for(const m of mats){if(m.map&&!shared.has(m.map))m.map.dispose();m.dispose()}
 }
 // Three shares a sprite quad globally. Keep one quad per renderer so that a destroyed ship
 // cannot release a buffer still in use by a star or a different WebGL context.
 let spriteQuad=null;
 function glow(parent,c,r,p,depth=0) {
   let sprite=new T.Sprite(new T.SpriteMaterial({color:c,map:texture,transparent:true,opacity:p,depthWrite:false,blending:T.AdditiveBlending}));
   if(!spriteQuad){spriteQuad=sprite.geometry.clone();shared.add(spriteQuad)}
   sprite.geometry=spriteQuad;
   sprite.scale.set(r,r,1);sprite.position.z=depth;parent.add(sprite);return sprite
 }
 function core(k){
   const group=new T.Group(),color=stars[k];
   const sun=makeStellarBody('sun');
   sun.rotation.x=Math.PI/3;
   if(k) {
     const shade=['','vec3(luma*.35,luma*.84,luma*1.19)+vec3(.24,.1,0.)*pow(luma,4.)',
       'vec3(luma*1.26,luma*.39,luma*.16)+vec3(.39,.18,.11)*pow(luma,4.)',
       'vec3(luma*.84,luma*.62,luma*1.14)+vec3(.31,.46,.33)*pow(luma,4.)'][k];
     sun.traverse(o=>{
       const m=o.material;
       if(!m?.fragmentShader)return;
       m.fragmentShader=m.fragmentShader.replace(/}\s*$/, 'float luma=dot(gl_FragColor.rgb,vec3(.40,.49,.11));gl_FragColor.rgb='+shade+';\n}');
     })
   }
   group.position.copy(centers[k]);scene.add(group);group.add(sun);
   const inner=glow(group,color,6,.62),outer=glow(group,color,12,.39);
   const light=new T.PointLight(color,238000,1370,2);group.add(light);
   const r=[65,59,48,56][k];
   return {group,r,light,update(t,star){
     const power=star.power/100,hot=.86+power*.22;
     group.scale.setScalar(r*hot*(1+.011*sin(t*.73+k)));
     inner.material.opacity=.52+.28*power;outer.material.opacity=.16+.28*power;
     light.intensity=(113000+151000*power)*(1+.015*sin(t*2.3));
     sun.userData.pose(t*(.51+k*.049)+k*7.1);
   }}
 }
 function create(node,orbit) {
   const root=new T.Group(),frame=new T.Group(),body=new T.Group(),id=node.brand,home=node.home;
   scene.add(root);root.add(frame);frame.add(body);
   const seed=hash(node.id),base=pigments[id]||0x8cbbff;
   const color=new T.Color(base);
   if(home)color.lerp(new T.Color(stars[home]),.115).offsetHSL((seed-.5)*.083,.10,-.052);
   const edge=glow(frame,color,4,.32,-.2);
   const heat=glow(frame,0xff4a14,4.9,0,-.2);
   let pose=()=>{},grok=null,tail=null,qmoons=[],spin=null,masses,study;
   const climate=home?(id==='doubao'&&seed<.11?0:Math.floor((seed*7.83+node.traits.speed*.36)%1*4)):0;
   const un={biome:{value:climate},col:{value:color.clone().convertLinearToSRGB()},source:{value:V(1,1,0)},seed:{value:seed*16},
     tick:{value:0},hot:{value:0},activity:{value:0},capacity:{value:0}};
   const emblem=(kind,size,z)=>{
      const x=makeProp(kind);x.scale.setScalar(size);x.position.z=z;body.add(x);
      x.traverse(o=>{
       const mat=o.material;
       if(mat?.emissive&&mat.color){mat.emissive.copy(mat.color);mat.emissiveIntensity=kind==='deepseek'?.59:kind==='claude'?.53:.21}
      });
      pose=t=>x.userData.pose(t);
      return x
   };
   if(!home&&['doubao','glm','llama','mistral'].includes(id)){
      let obj=makeStellarBody(id);obj.rotation.x=Math.PI/3;body.add(obj);
      pose=t=>obj.userData.pose(t)
   } else if(!home&&id==='grok') {
     const probe=emblem('grok',1,0);
     grok=probe.getObjectByName('grok-rotor');
     for(const wing of probe.children.filter(o=>o.isGroup&&Math.abs(o.position.x)>.6)){
       for(const part of wing.children){
         const m=part.material;
         if(part.position.z>.05){
           m.emissive.set(m.color.getHex()===0x1353aa?0x46bcff:0x2073ff);
           m.emissiveIntensity=.88
         }else if(m?.emissive)m.emissiveIntensity=.61
       }
       glow(wing,0x37aaff,1.14,.42,-.045)
     }
     // Backplates and a second insignia remain visible on the far leg of the orbit.
     const rear=new T.Group();rear.rotation.y=Math.PI;probe.add(rear);
     for(const part of probe.children.slice()){
       if(part.isMesh&&part.position.z>.219)rear.add(part.clone());
       if(part.isGroup&&Math.abs(part.position.x)>.6){
         for(const o of part.children.slice())if(o.position.z>.03){
           const panel=o.clone();panel.position.z*=-1;panel.rotation.y=Math.PI;part.add(panel)
         }
       }
     }
   } else if(!home&&['kimi','minimax'].includes(id)){
     const model=emblem(id,1,0);tail=model.getObjectByName('ion-tail');
   } else if(!home&&id==='apple'){
     const m=rock1.clone(),n=rock2.clone();
     for(const [o,shade,name] of [[m,0xffe7d2,'apple-iron'],[n,0xc4d9ff,'apple-ice']]){
       o.material=o.material.clone();o.material.color.set(shade);o.material.metalness=.24;
       o.material.emissive.set(shade);o.material.emissiveIntensity=.055;o.name=name;body.add(o)
     }
     m.scale.set(.94,.99,.70);n.scale.set(.72,.79,.65);
     pose=t=>{
       const a=t*.225;
       m.position.set(.89*cos(a),.84*sin(a),-.032*sin(a));
       n.position.set(-1.22*cos(a),-1.15*sin(a),.04*sin(a));
       m.rotation.set(.11*sin(a*.34),.12*cos(a*.61),a*.35,'ZXY');
       n.rotation.set(.10,.17*sin(a),-a*.53,'ZXY')
     };
     study=true
   } else if(!home&&id==='qwen'){
     // The four crystal cores follow a common barycentre. Each core keeps its own
     // precession and a separate physical radius for the projected labels.
     const radii=[.305,.425,.54,.675],axes=[-2.07,-1.03,.26,1.78];
     masses=['0.5B','7B','32B','72B'].map((name,j)=>{
       const object=new T.Group(),r=radii[j];object.name='qwen-'+name;object.scale.setScalar(r);
       const crystal=new T.Mesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({
         color:[0x8449de,0x7333cf,0x6826b7,0x501b98][j],emissive:0x5c18bd,emissiveIntensity:.19,
         flatShading:true,roughness:.33,metalness:.23
       }));
       const mark=makeProp('qwen');mark.scale.setScalar(.78);mark.position.z=.97;
       mark.traverse(o=>{if(o.material?.emissive)o.material.emissiveIntensity=.50});
       glow(object,0xb35cff,3.25,.45,-.1);object.add(crystal,mark);body.add(object);
       return {name,object,r:r*orbit.r,crystal}
     });
     pose=t=>masses.forEach(({object,crystal},j)=>{
       const a=t*(.18+.025*j)+j*1.42;
       object.position.set(axes[j]+.028*cos(a),.05*sin(a),.025*cos(a));
       crystal.rotation.set(j*.8+.17*sin(a),a*.42,.12*j);
       object.rotation.set(.06*sin(a),.065*cos(a),.035*sin(a*.75))
     });
     study=true
   } else {
     spin=new T.Mesh(sphere,new T.ShaderMaterial({uniforms:un,vertexShader:vert,fragmentShader:surface}));
     body.add(spin);
     const halo=new T.Mesh(sphere,new T.ShaderMaterial({uniforms:un,vertexShader:vert,fragmentShader:air,side:T.BackSide,depthWrite:false,blending:T.AdditiveBlending,transparent:true}));
     halo.scale.setScalar(1.075);body.add(halo);
     if(!home) {
       emblem(id==='ds'?'deepseek':id,({gpt:.72,claude:.77,gemini:.75,ds:.795})[id],.969);
     }else{
       // The branching traits control a crystalline ring, a pair of tidal moons and polar tilt.
       if(.46*node.traits.open+.17*node.traits.explore+.37*(.5+.5*cos(seed*51))>.57){
          let axis=new T.Group();axis.rotation.set(1.12+.25*sin(seed*33),seed*.2,.49*sin(seed*11+.35),'ZXY');body.add(axis);
          for(let m=0;m<3;m++){
            const band=new T.Mesh(new T.RingGeometry(1.21+m*.17,1.34+m*.156,116),new T.MeshBasicMaterial({side:T.DoubleSide,color:m===1?0xeaeaff:color,transparent:true,depthWrite:false,opacity:[.66,.52,.28][m]}));
            axis.add(band)
          }
       }
       for(let j=0;j<(node.traits.speed>.81?2:1);j++){
          const moon=new T.Mesh(moonball,new T.MeshStandardMaterial({color:0xdae6ff,emissive:color,emissiveIntensity:.14}));
          moon.scale.setScalar(.13-.035*j);body.add(moon);qmoons.push(moon)
       }
     }
   }
   let r=orbit.r;
   const back=V(),aim=V(),qinv=new T.Quaternion(),baseDir=V(id==='kimi'?-1:1,id==='kimi'?.43:-.43,0).normalize();
   return {root,orbit,color,home,id:node.id,brand:id,r,masses,studyFrame:study?frame:null,dispose(){free(root)},
     update(t,n){
       orbit.at(t,root.position);
       const thermal=Math.min(1,Math.max(0,(n.heat-55)/38)),growth=home?Math.min(1,.035+Math.max(0,t-n.born)/3.6):1;
       const vitality=.89+.14*n.energy/100+.12*Math.min(1,n.share/22);
       this.r=r*vitality*growth;frame.scale.setScalar(Math.max(.11,this.r));
       if(masses)for(const mass of masses)mass.r=mass.object.scale.x*frame.scale.x;
       edge.material.opacity=.27+.34*n.energy/100+(n.publishingUntil>t?.48:0);
       heat.material.opacity=thermal*.91;
       const spinTime=t*(.4+seed*.32)+seed*53.7;
       const f=.53+sin(t*.018+seed*U)*.105;
       frame.rotation.set(-f,.24*sin(seed*U+t*.021),.07*cos(t*.031+seed*45),'YXZ');
       if(study){
         // Local X is the tangent. Keep the crystal train in the belt even when
         // the viewer passes the quadrature points and sees the orbit edge-on.
         frame.rotation.set(0,-Math.PI*.5-Math.atan2(root.position.z,root.position.x),0,'YXZ');
         qinv.copy(frame.quaternion).invert()
       }
       pose(spinTime);
       if(masses)for(const m of masses)m.object.quaternion.premultiply(qinv);
       if(spin) {
         spin.rotation.set(.13,((t*.12)*(n.traits.speed+.49))%U,.37*(seed-.5),'ZXY');
         un.source.value.copy(centers[home]).sub(root.position).normalize();un.tick.value=t%785.3981634;
         un.hot.value=thermal;un.capacity.value=n.energy/100;un.activity.value=.36+.64*Math.min(1,n.progress/100);
       }
       if(grok){
          aim.copy(centers[home]).sub(root.position).applyQuaternion(qinv.copy(frame.quaternion).invert());
          grok.rotation.z=Math.atan2(-aim.x,aim.y)+.25*sin(.39*t);
       }
       if(tail){
          const length=back.copy(root.position).sub(centers[home]).length();
          back.normalize().applyQuaternion(qinv.copy(frame.quaternion).invert());
          // Only the transparent ion stream lengthens. The nucleus and collision
          // radius stay fixed. Flaring near periapsis keeps both comets legible.
          const extent=(id==='kimi'?.79:1)*Math.max(1.65,Math.min(2.85,1.38+1360/length));
          tail.scale.set(extent,1.16,1);
          baseDir.set(id==='kimi'?-extent:extent,id==='kimi'?.55:-.55,0).normalize();
          tail.quaternion.setFromUnitVectors(baseDir,back);tail.rotateX(.06*sin(t*4));
       }
       for(let j=0;j<qmoons.length;j++){
          const o=qmoons[j],a=seed*U+j*2.07+t*(.29-.026*j),d=1.62+j*.48;
          o.position.set(d*cos(a),d*(.36*sin(a)+.25*cos(a)),-d*.89*sin(a));o.userData.pose?.(spinTime)
       }
     }
   }
 }
 return {create,core,glow,free,texture};
}
window.WorldArt={factory,hash};
})();
