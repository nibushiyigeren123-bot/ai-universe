// Distances and masses are stylised. Orbits use Kepler's equation rather than the film clock.
(function(){
'use strict';
const T=THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),tau=Math.PI*2,D=Math.PI/180;
const {sin,cos,sqrt,atan2}=Math;
const centers=[V(),V(-5681,-165.6,-3956),V(5773,379.5,-2806),V(552,322,5060)];
const belts={qwen:{a:700,half:54},apple:{a:925,half:58}};
const stars=[0xffb250,0x54caff,0xff6953,0xd4adff];
const pigments={gpt:0x50edc0,claude:0xff8250,gemini:0x8da7ff,ds:0x4babff,glm:0xffca73,doubao:0xffb16a,kimi:0x50deff,minimax:0xff537c,llama:0x7296ff,mistral:0x67ffee,apple:0xe2e8ff,qwen:0xcf88ff,grok:0xffda77};
// Semi-major axis, initial mean longitude, body radius, eccentricity, inclination,
// ascending node, longitude of periapsis. Angles in degrees. All lanes are independent.
const tracks={
 gpt:[180,194,33,.006,-4,9,103],claude:[279,26,30,.005,3,47,51],
 gemini:[386,308,36,.007,-3,61,12],ds:[496,148,39,.004,4,13,29],
 grok:[597,172,35,.002,59,92,47],
 qwen:[belts.qwen.a,94,42,.003,-.55,5,319],
 apple:[belts.apple.a,211,53,.002,.45,67,50],
 glm:[1097,110,40,.002,1.8,22,130],mistral:[1279,325,51,.002,-1.6,83,202],
 llama:[1465,32,65,.003,2,45,7],doubao:[1645,171,74,.003,-2.4,112,102],
 // Periapses are 90° from either node. This puts the near side of each
 // ellipse above or below the planets; both plane crossings lie outside them.
 kimi:[2720,154,31,.55,43,64,154],
 minimax:[3040,343,34,.60,-54,253,343]
};
const period=a=>106*Math.pow(a/307,1.5);
function orbit(a,lon,r,e,inc,node,peri,home){
 let d=node*D,i=inc*D,argument=(peri-node)*D;
 const ux=V(cos(d),0,sin(d)),uz=V(-sin(d)*cos(i),sin(i),cos(d)*cos(i));
 const A=ux.clone().multiplyScalar(cos(argument)).addScaledVector(uz,sin(argument)).multiplyScalar(a);
 const B=uz.clone().multiplyScalar(cos(argument)).addScaledVector(ux,-sin(argument)).multiplyScalar(a*sqrt(1-e*e));
 const init=(lon-peri)*D, span=period(a)*(home?[1,1.24,.92,1.45][home]:1);
 function point(E,out=V()){return out.copy(centers[home]).addScaledVector(A,cos(E)-e).addScaledVector(B,sin(E))}
 return {a,r,home,e,span,point,at(t,out){
   const M=init+tau*((t%span)/span);
   let u=M+e*sin(M);
   for(let j=0;j<6;j++)u-=(u-e*sin(u)-M)/(1-e*cos(u));
   return point(u,out);
 }};
}
function trajectory(n){
 if(n.home===0)return orbit(...tracks[n.brand],0);
 const k=n.slot,h=n.home;
 const a=[185,340,515,710,930,1175,1445][k];
 const r=[26,29,32,36,40,44,48][k];
 return orbit(a, 87*h+k*137.508,r,.003+.00045*k,3.2*sin(k*2+h),h*42+k*21,81*h-20*k,h);
}
function atSlot(home,slot,t){return trajectory({home,slot}).at(t)}
function between(a,b,alti,phase) {
 const p=a.clone().lerp(b,.5),d=b.clone().sub(a);
 const cross=V(-d.z,0,d.x).normalize(); p.y+=alti;return p.addScaledVector(cross,alti*.5*cos(phase))
}
function bezier(a,b,c,u,out=V()){const w=1-u;return out.copy(a).multiplyScalar(w*w).addScaledVector(b,2*w*u).addScaledVector(c,u*u)}
window.Orbits={centers,stars,pigments,tracks,belts,tau,D,trajectory,period,atSlot,between,bezier};
})();
