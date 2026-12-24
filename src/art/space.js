/* The deep sky observatory. Celestial coordinates are right-handed, +Z towards the viewer.
   The fixed star field, asteroid belts and the camera rig have independent depths. */
(()=>{
'use strict';
const T=THREE,PI=Math.PI,U=PI*2,D=PI/180,{sin,cos,pow,abs,exp,sqrt}=Math;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),lerp=(a,b,f)=>a+(b-a)*f,clamp=(v,m=0,M=1)=>Math.min(M,Math.max(m,v));
const sm=f=>(f=clamp(f),f*f*(3-2*f)),rise=(t,a,b)=>sm((t-a)/(b-a)),hold=(t,a,b,c,d)=>rise(t,a,b)*(1-rise(t,c,d)),g=(t,m,w)=>exp(-(((t-m)/w)**2));
const tone=c=>new T.Color(c);
function randomSequence(s){return ()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296}
const noiseCode=String.raw`
 float h31(vec3 p){
  p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
 }
 float n3(vec3 p){
   vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   vec2 u=vec2(1.,0.);
   return mix(mix(mix(h31(i),h31(i+u.xyy),f.x),mix(h31(i+u.yxy),h31(i+u.xxy),f.x),f.y),
    mix(mix(h31(i+u.yyx),h31(i+u.xyx),f.x),mix(h31(i+u.yxx),h31(i+vec3(1.)),f.x),f.y),f.z);
 }
 float fbm(vec3 q){
   float v=0.,a=.50;
   for(int i=0;i<7;i++){v+=a*n3(q);
    q=2.11*mat3(.36,.48,-.8,-.8,.60,0.,.48,.64,.6)*q+vec3(.71,-.36,2.4);a*=.52;}
   return v;
 }
`;
// Bake the distant dust clouds once on the GPU, then sample the celestial sphere as the camera moves.
function firmament(gl,scene,rand){
 const size=window.innerWidth<800?2048:4096;
 const tex=new T.WebGLRenderTarget(size,size/2,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 tex.texture.wrapS=T.RepeatWrapping;
 let pScene=new T.Scene(),pCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const full=new T.PlaneGeometry(2,2);
 const vtx='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const mat=new T.ShaderMaterial({depthTest:false,vertexShader:vtx,fragmentShader:noiseCode+`
  varying vec2 v;
  void main(){
   float a=(v.x-.5)*6.2831853,b=(v.y-.5)*3.1415926;
   vec3 d=vec3(cos(b)*sin(a),sin(b),-cos(b)*cos(a));
   vec3 q=d*5.5+vec3(14.03,9.5,-6.1);
   float n=fbm(q),sw=fbm(q*.78+17.);
   float latitude=dot(d,normalize(vec3(-.375,1.,.045)))+.15*(sw-.52)+.082*sin(d.x*6.);
   float cloud=fbm(q*2.9+vec3(n,sw,1.-sw)*3.75);
   float fil=fbm(q*9.+vec3(cloud,n,sw)*3.4);
   float width=.06+.19*n;
   float body=exp(-pow(abs(latitude)/width,1.6));
   float ridge=exp(-pow(abs(latitude+.028+.072*(cloud-.5))/.047,1.3));
   float lace=clamp((cloud-.43)*2.9+.8*(fil-.44),0.,1.3);
   float gas=body*(.06+.79*lace*lace)*(.36+1.8*max(0.,n-.33));
   float gold=smoothstep(.51,.83,sw+cloud*.21);
   vec3 a1=mix(vec3(.052,.31,.56),vec3(.32,.165,.55),smoothstep(.2,.84,n+d.x*.58));
   vec3 col=vec3(.008,.017,.044)+vec3(.012,.043,.089)*n+.04*a1*fil;
   col+=a1*(.74*gas+.10*body);
   col+=vec3(.26,.39,.63)*pow(lace,2.)*body*.43*fil;
   col+=mix(vec3(.12,.25,.40),vec3(.66,.36,.19),gold)*ridge*(.38*lace+.04)*(.44+fil);
   float dust=exp(-abs(latitude+(cloud-.51)*.14+(fil-.51)*.049)*34.);
   col*=1.-.82*dust*smoothstep(.32,.71,fil+.25*cloud);
   col+=.013*(h31(gl_FragCoord.xyz)-.5);
   gl_FragColor=vec4(col,1.);
  }`});
 pScene.add(new T.Mesh(full,mat));gl.setRenderTarget(tex);gl.render(pScene,pCam);gl.setRenderTarget(null);mat.dispose();full.dispose();
 const dome=new T.Mesh(new T.SphereGeometry(52000,64,32),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{atlas:{value:tex.texture}},
   vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'uniform sampler2D atlas; varying vec3 ray;void main(){vec3 d=normalize(ray);d.yz=mat2(.866,.5,-.5,.866)*d.yz;gl_FragColor=vec4(texture2D(atlas,vec2(.5+atan(d.x,-d.z)/6.2831853,.5+asin(d.y)/3.14159265)).rgb,1.);}'
 }));dome.renderOrder=-100;dome.frustumCulled=false;scene.add(dome);
 const far=new T.Group();far.rotation.x=-.5236;scene.add(far);
 const dots=[],cs=[],ss=[],seed=[],pal=[[.79,.91,1],[1,.90,.68],[.48,.71,1],[.96,.98,1],[.53,.76,1],[1,.70,.55]];
 function push(x,y,z,k,f){
  dots.push(x,y,z);ss.push(k);seed.push(rand()*U);
  let c=pal[Math.floor(rand()*pal.length)];cs.push(c[0]*f,c[1]*f,c[2]*f);
 }
 for(let i=0;i<78500;i++){
   let y=rand()*2-1,s=sqrt(1-y*y),phi=rand()*U,x=s*sin(phi),z=-s*cos(phi);
   if(i>44000){y=.375*x-.045*z-.08*sin(x*6)+(rand()+rand()+rand()-1.5)*.145;let m=Math.hypot(x,y,z);x/=m;y/=m;z/=m}
   let f=pow(rand(),10),r=30000+14800*rand();
   push(x*r,y*r,z*r,.55+rand()*.67+f*3.1,.19+rand()*.74+f*.67);
 }
 // A tilted spiral of newly forming stars in the distance.
 for(let i=0;i<3900;i++){
   let r=pow(rand(),1.45),a=r*6.5+(i%3)*2.094+(rand()-.5)*1.16;
   let x=r*cos(a),y=.31*r*sin(a)+(rand()+rand()-1)*.087;
   push(-2030+480*x,-862+410*(y+.39*x),-5810+375*r*sin(a),.44+rand()*.91,(1.04-r)*rand()*.94);
 }
 const geo=new T.BufferGeometry();
 for(let [name,a,n] of [['position',dots,3],['tint',cs,3],['radius',ss,1],['phase',seed,1]])geo.setAttribute(name,new T.Float32BufferAttribute(a,n));
 const smat=new T.ShaderMaterial({uniforms:{phaseTime:{value:0},ratio:{value:1}},blending:T.AdditiveBlending,transparent:true,depthWrite:false,
 vertexShader:`
  attribute vec3 tint;attribute float radius,phase;uniform float ratio,phaseTime;varying vec3 col;varying float k;
  void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   k=radius;col=tint*(.87+.13*cos(3.*phaseTime+phase));gl_PointSize=max(1.45,radius*ratio*(radius>2.5?3.15:1.6));}`,
 fragmentShader:`
  varying vec3 col;varying float k;void main(){
    vec2 q=gl_PointCoord-.5;float r=length(q);
    float x=exp(-r*r*(k>2.5?145.:26.));
    float streak=exp(-39.*min(abs(q.x),abs(q.y)))*exp(-7.5*r);
    gl_FragColor=vec4(col*(x+.17*exp(-r*8.)+(k>3.2?.42:0.)*streak),1.);}`});
 let pts=new T.Points(geo,smat);far.add(pts);pts.frustumCulled=false;pts.renderOrder=-80;
 return {update(cam,t,w){dome.position.copy(cam.position);far.position.copy(cam.position).multiplyScalar(.969);smat.uniforms.phaseTime.value=(t*.184)%U;smat.uniforms.ratio.value=clamp(w/1920,.72,2.3)},dispose(){tex.dispose()}};
}
function arc(parent,point,start,end,color,alpha,count=210){
 let pts=Array.from({length:count+1},(_,i)=>point(lerp(start,end,i/count)));
 const line=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color,transparent:true,opacity:alpha,blending:T.AdditiveBlending,depthWrite:false}));
 parent.add(line);return line
}
function dustTexture(){
 let cv=document.createElement('canvas');cv.width=cv.height=128;let ctx=cv.getContext('2d');
 let f=ctx.createRadialGradient(64,64,0,64,64,64);
 for(let [r,a] of [[0,1],[.1,.83],[.23,.44],[.5,.13],[.75,.032],[1,0]])f.addColorStop(r,'rgba(255,255,255,'+a+')');
 ctx.fillStyle=f;ctx.fillRect(0,0,128,128);return new T.CanvasTexture(cv)
}
 function ironstone(seed){
  const rand=randomSequence(seed),gr=new T.IcosahedronGeometry(1,19),pos=gr.attributes.position,tint=[];
  const holes=Array.from({length:74},()=>{let d=2*rand()-1,p=rand()*U;return [cos(p)*sqrt(1-d*d),sin(p)*sqrt(1-d*d),d,.035+pow(rand(),2)*.205]});
  const normalTint=tone(0xb4b4c6);
  const table=Float32Array.from({length:32768},()=>rand()-.5);
  function n3(x,y,z) {
    const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),u=sm(x-i),v=sm(y-j),w=sm(z-k);
    const at=(a,b,c)=>table[(a&31)|((b&31)<<5)|((c&31)<<10)];
    const slice=c=>lerp(lerp(at(i,j,c),at(i+1,j,c),u),lerp(at(i,j+1,c),at(i+1,j+1,c),u),v);
    return lerp(slice(k),slice(k+1),w)
  }
  for(let i=0;i<pos.count;i++){
   let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),j=.13*sin(3*x+2*y+1.7*z)*cos(4.3*y-2.7*z+seed),k=0;
   for(const [gx,gy,gz,r] of holes){
    let d=2*(1-(x*gx+y*gy+z*gz))/(r*r);
    if(d<1.37)k+=r*(-.38*clamp(1-d*d)+.11*exp(-36*(d-1)**2))
   }
   let u=1.9*n3(6*x,5*y,5*z),w=1.3*n3(15*x,16*y,17*z)+.72*n3(30*x,32*y,31*z),a=1+j+k+.051*u+.028*w;
   pos.setXYZ(i,a*1.04*x,a*.80*y,a*.78*z);let f=.68+.17*u+.21*w+k*3;
   tint.push(normalTint.r*f,normalTint.g*f,normalTint.b*f)
  }
  gr.setAttribute('color',new T.Float32BufferAttribute(tint,3));gr.computeVertexNormals();
  const o=new T.Mesh(gr,new T.MeshStandardMaterial({roughness:.89,metalness:.115,flatShading:true,vertexColors:true}));
  o.userData.pose=t=>{o.rotation.set(.16*sin(U*t/24),.29*sin(U*t/24+seed),.087*cos(U*t/24+seed))};return o
 }

window.AstroArt={firmament,arc,dustTexture,ironstone,randomSequence,noiseCode};
})();
