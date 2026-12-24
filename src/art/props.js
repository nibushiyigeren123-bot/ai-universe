;(function(T){
'use strict'
const tau=Math.PI*2, sin=Math.sin,cos=Math.cos
const V=(...v)=>new T.Vector3(...v)
const enamel=(c,light=.18,metal=.14,rough=.30)=>new T.MeshStandardMaterial({
 color:c,emissive:c,emissiveIntensity:light,metalness:metal,roughness:rough
})
function put(parent,obj,x=0,y=0,z=0){
 parent.add(obj);obj.position.set(x,y,z);return obj
}
const mesh=(p,g,m,...pos)=>put(p,new T.Mesh(g,m),...pos)
function ball(p,r,m,x,y,z,scale=[1,1,1]){
 const o=mesh(p,new T.SphereGeometry(r,r>.4?40:14,r>.4?24:10),m,x,y,z)
 o.scale.set(...scale);return o
}
function ring(p,r,d,m,x=0,y=0,z=0){
 return mesh(p,new T.TorusGeometry(r,d,8,56),m,x,y,z)
}
function stroke(p,pts,r,m,n=24){
 const curve=new T.CatmullRomCurve3(pts.map(v=>V(...v)))
 return mesh(p,new T.TubeGeometry(curve,n,r,8,false),m)
}
function plate(p,shape,d,b,m,x=0,y=0,z=0){
 if(Array.isArray(shape)){
  const s=new T.Shape(shape.map(pt=>new T.Vector2(...pt)));s.closePath();shape=s
 }
 const geo=new T.ExtrudeGeometry(shape,{depth:d,curveSegments:12,bevelSize:b,bevelThickness:b,bevelSegments:3})
 geo.translate(0,0,-d/2)
 return mesh(p,geo,m,x,y,z)
}
function rounded(w,h,r){
 const s=new T.Shape(),a=w/2-r,b=h/2-r
 for(let i=0;i<4;i++)s.absarc(i===0||i===3?a:-a,i<2?b:-b,r,i*tau/4,(i+1)*tau/4,false)
 s.closePath();return s
}
function polish(o,height){
 const g=o.geometry,m=o.material,attr=g.attributes.position,n=g.attributes.normal,colors=[]
 for(let j=0;j<attr.count;j++){
  const y=attr.getY(j)/height
  const f=Math.max(.24,.74+.52*y+.19*n.getY(j)-.11*n.getX(j))
  colors.push(f,f,f)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 m.vertexColors=true
 return o
}
function knot(p){
 const dark=enamel(0x241a17,.22,.28), ivory=enamel(0xfff6df,.29,.16)
 for(let i=0;i<6;i++){
  const g=put(p,new T.Group());g.rotation.z=i*tau/6
  const pts=[[.012,-.316,-.018],[-.07,-.267,.014],[-.39,-.082,.065],[-.44,-.045,.065],[-.44,.027,.065],[-.44,.25,.04]]
  for(let k=0;k<=18;k++){
   const a=Math.PI-k*2.76/18
   pts.push([.44*cos(a),.475+.44*sin(a),.04-.10*k/18])
  }
  stroke(g,pts,.087,dark,38)
  stroke(g,pts.map(([x,y,z])=>[x,y,z+.056]),.052,ivory,38)
 }
}
function sunburst(p){
 const mat=enamel(0xff600c,.25,.04)
 for(let i=0;i<12;i++){
  const r=.89+.036*sin(i*5)
  const ray=new T.Shape()
  ray.moveTo(-.05,0);ray.lineTo(-.088,r);ray.quadraticCurveTo(0,r+.102,.088,r-.018)
  ray.lineTo(.045,0);ray.closePath()
  const o=polish(plate(p,ray,.095,.024,mat.clone(),0,0,.008*sin(i)),1.3)
  o.rotation.z=i*tau/12+.10+.052*sin(i*4)
 }
 ball(p,.155,mat,0,0,.006,[1,1,.6])
}
function star(p){
 const geom=new T.BufferGeometry(),pos=[],cols=[],idx=[]
 const palette=[0xff3198,0x8531ff,0x165eff,0x00b3fa,0x00cb74,0xffac00,0xffd600,0xff4433].map(c=>new T.Color(c))
 const seg=144,steps=14
 for(let j=0;j<=steps*2;j++){
  const u=Math.PI*j/(2*steps),rad=sin(u)
  for(let i=0;i<seg;i++){
   const a=i*tau/seg,k=1/(Math.abs(cos(a))+Math.abs(sin(a))+.98*Math.abs(sin(2*a)))
   const h=i*8/seg,q=Math.floor(h)
   const c=palette[q].clone().lerp(palette[(q+1)%8],h-q).lerp(new T.Color(0xbdefff),Math.pow(1-rad,3)*.83)
   pos.push(k*rad*cos(a),k*rad*sin(a),.17*cos(u));cols.push(c.r,c.g,c.b)
   if(j){
    const b=j*seg+i,d=j*seg+(i+1)%seg
    idx.push(b-seg,b,d,d,d-seg,b-seg)
   }
  }
 }
 geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geom.setAttribute('color',new T.Float32BufferAttribute(cols,3));geom.setIndex(idx);geom.computeVertexNormals()
 mesh(p,geom,new T.MeshStandardMaterial({vertexColors:true,roughness:.26,metalness:.11}))
}
function qwen(p){
 const violet=enamel(0x8313f2,.28,.16), lilac=enamel(0xb66aff,.25,.12)
 for(let i=0;i<3;i++){
  const g=put(p,new T.Group());g.rotation.z=i*tau/3
  polish(plate(g,[[-.18,.91],[.18,.91],[.325,.656],[.772,.656],[.93,.39],[.779,.128],[-.347,.128],[-.193,.39],[.073,.39]],.19,.021,violet,0,0,.001*i),1.4)
  plate(g,[[-.166,.903],[.181,.903],[.318,.658],[-.046,.658]],.008,.004,lilac,0,0,.12)
  plate(g,[[-.344,.124],[-.193,.388],[.913,.388],[.774,.124]],.008,.004,lilac,0,0,.126)
  plate(g,[[-.342,.124],[-.199,.369],[.575,.369],[.431,.124]],.006,.004,enamel(0xeadbff,.23),0,0,.14)
 }
}
function whale(p){
 const blue=enamel(0x0758ef,.24,.12,.23),white=enamel(0xf5fbff,.26,.04)
 const s=new T.Shape()
 s.moveTo(.52,.39)
 s.bezierCurveTo(-.25,1.04,-1.16,.39,-.94,-.31)
 s.bezierCurveTo(-.77,-.87,.082,-1.025,.515,-.56)
 s.bezierCurveTo(.763,-.576,.928,-.407,.842,-.368)
 s.bezierCurveTo(.789,-.34,.731,-.47,.553,-.408)
 s.bezierCurveTo(.78,-.235,.733,.21,.704,.386)
 s.bezierCurveTo(.97,.435,1.06,.759,.924,.809)
 s.bezierCurveTo(.893,.636,.702,.734,.62,.54)
 s.bezierCurveTo(.558,.726,.33,.622,.307,.815)
 s.bezierCurveTo(.17,.72,.291,.44,.52,.39)
 polish(plate(p,s,.18,.035,blue),1.6)
 const b=new T.Shape()
 b.moveTo(-.77,-.057);b.bezierCurveTo(-.525,.195,-.157,-.03,.036,-.22)
 b.bezierCurveTo(.209,-.39,.36,-.49,.539,-.502)
 b.bezierCurveTo(.37,-.54,.165,-.493,-.034,-.405)
 b.bezierCurveTo(-.21,-.323,-.214,-.512,-.132,-.593)
 b.bezierCurveTo(-.45,-.68,-.759,-.422,-.77,-.057)
 plate(p,b,.014,.014,white,0,0,.128)
 ball(p,.055,enamel(0x00236c),.177,.061,.129)
 ball(p,.033,white,.171,.081,.169)
 for(let j=0;j<3;j++){
  const pts=[]
  for(let i=0;i<=8;i++){
   const u=i/8;pts.push([-.91-(2.9-.3*j)*u,.11-.218*j-.53*u-1.15*u*u,-.055])
  }
  taper(p,pts,.08,[0x008aff,0x81e9ff],.89)
 }
}
function taper(p,points,w,colors,alpha,depth=1){
 const path=new T.CatmullRomCurve3(points.map(v=>V(...v)))
 const geo=new T.TubeGeometry(path,30,w,8,false)
 const attr=geo.attributes.position,c=new T.Color(),list=[],cs=colors.map(h=>new T.Color(h))
 for(let i=0;i<attr.count;i++){
  const u=Math.floor(i/9)/30,base=path.getPointAt(u)
  const v=V().fromBufferAttribute(attr,i).sub(base).multiplyScalar((1-u)**.77).add(base)
  attr.setXYZ(i,v.x,v.y,base.z+(v.z-base.z)*depth)
  const a=(cs.length-1)*u,j=Math.min(cs.length-2,Math.floor(a))
  c.copy(cs[j]).lerp(cs[j+1],a-j);list.push(c.r,c.g,c.b)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(list,3))
 return mesh(p,geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,opacity:alpha}))
}
function comet(p,kimi){
 const d=kimi?-1:1, shade=kimi?0x00327a:0xf3093d, glow=kimi?0x06c9ff:0xffae16
 const white=enamel(0xffffff,.44,.025)
 ball(p,.97,enamel(shade,.24,.10,.2),0,0,0,[1,1,.54])
 ring(p,.953,.047,enamel(glow,.51,.05))
 ring(p,.902,.016,white,0,0,.182)
 if(kimi){
  plate(p,[[-.375,.421],[-.18,.421],[-.18,.102],[-.054,.102],[.166,.421],[.398,.421],[.115,.011],[.337,-.142],[.337,-.424],[.148,-.424],[.148,-.224],[-.017,-.094],[-.18,-.094],[-.18,-.424],[-.375,-.424]],.08,.012,white,0,0,.54)
 }else{
  const pts=[[-.65,.03,.56]]
  for(let i=0;i<7;i++){
   const h=[.18,.40,.51,.545,.47,.30,.13][i]*(i%2?1:-1)
   const x=-.642+i*.18
   pts.push([x,h*.79,.56],[x+.025,h*.96,.56],[x+.09,h,.56],[x+.155,h*.96,.56],[x+.18,h*.79,.56])
  }
  pts.push([.626,-.03,.56])
  stroke(p,pts,.046,white,104)
 }
 const tail=put(p,new T.Group());tail.name='ion-tail'
 for(let k=0;k<18;k++){
  const a=k*2.39996, r=k===0?0:.46+.425*sin(3*k),L=k===0?5.04:3+.87*(1+sin(k*7.11))
  const pts=[]
  for(let i=0;i<=9;i++){
   const u=i/9,b=r*cos(a+.91*u)
   pts.push([d*u*L,-d*(.472*u*u*L-.34*sin(u*Math.PI))+b*(1-.34*u),-.57+r*.23*sin(a+.91*u)])
  }
  taper(tail,pts,k===0?.95:k%3?.066:.235,kimi?[k%3?0x28ceff:0xffffff,0x02aaff,0x55faff]:[k%3?0xffb607:0xffff98,0xff4e18,0xfa097c],k===0?.68:.86,.38)
 }
 return a=>{tail.rotation.x=.14*sin(a*8);tail.rotation.z=.025*sin(a*5)}
}
function grok(p){
 const gold=enamel(0xffad37,.24,.58,.23), body=enamel(0x272635,.16,.42)
 const white=enamel(0xf6f6fe,.4,.18),steel=enamel(0xadafbf,.16,.58)
 const glass=enamel(0x1353aa,.28,.28,.22),dark=enamel(0x102756,.28,.18)
 const panel=new T.BoxGeometry(.151,.117,.015)
 const wings=[]
 for(const sign of [-1,1]){
  const g=put(p,new T.Group(),sign*.698,0,0)
  wings.push(g)
  const hinge=mesh(g,new T.CylinderGeometry(.047,.047,.15,12),gold,-sign*.34,0,0)
  hinge.rotation.z=Math.PI/2
  plate(g,rounded(.567,.41,.04),.044,.016,gold)
  plate(g,rounded(.538,.382,.028),.01,.007,steel,0,0,.039)
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
   mesh(g,panel,(i+j)%2?dark:glass,i*.165,j*.124,.054)
 }
 plate(p,rounded(.557,.526,.093),.345,.052,body)
 plate(p,rounded(.543,.51,.082),.026,.016,enamel(0x11111a),0,0,.23)
 for(const x of [-.215,.215])for(const y of [-.201,.201])ball(p,.016,steel,x,y,.258)
 ring(p,.144,.024,white,0,0,.27)
 plate(p,[[-.217,-.182],[.067,.095],[.212,.18],[-.06,-.096]],.012,.004,white,0,0,.298)
 const receiver=put(p,new T.Group(),0,0,.01)
 const mast=put(receiver,new T.Group(),0,.515,0)
 mesh(mast,new T.CylinderGeometry(.051,.05,.334,14),steel,0,-.096,0)
 const profile=[]
 for(let k=0;k<=12;k++)profile.push(new T.Vector2(.196*k/12,.061*(k/12)**2))
 const dish=mesh(mast,new T.LatheGeometry(profile,36),enamel(0xffe7b7,.24,.32),0,.032,0)
 dish.material.side=T.DoubleSide
 ring(mast,.197,.015,gold,0,.093,0).rotation.x=Math.PI/2
 mesh(mast,new T.CylinderGeometry(.012,.016,.23,10),body,0,.147,0)
 ball(mast,.028,gold,0,.262,0)
 const diode=ball(mast,.017,enamel(0x53f5ff,1.1,.01),0,.282,0)
 receiver.name='grok-rotor';diode.name='grok-emitter'
 const smooth=(a,b,v)=>{const r=Math.max(0,Math.min(1,(v-a)/(b-a)));return r*r*(3-2*r)}
 return (a,t)=>{
  const scan=0,look=0
  const idle=-.28+.19*cos(3*a)
  receiver.rotation.z=idle*(1-scan-look)+(-Math.PI+.31*sin(10*a))*scan+(2.4+.075*sin(9*a))*look
  mast.rotation.x=.43+.18*cos(6*a);diode.scale.setScalar(.8+.28*sin(48*a))
  wings[0].rotation.x=.23+.16*sin(a*2);wings[1].rotation.x=-.16+.12*sin(a*2)
 }
}
window.makeProp=function(kind){
 const group=new T.Group();group.name=kind
 const build={gpt:knot,claude:sunburst,gemini:star,deepseek:whale,qwen,kimi:p=>comet(p,true),minimax:p=>comet(p,false),grok}[kind]
 if(!build)throw Error('Unknown prop: '+kind)
 const tick=build(group)
 group.userData.pose=function(t){
  const seconds=t
  if(tick)tick(seconds*tau/24,seconds)
 }
 group.userData.pose(0)
 return group
}
})(window.THREE)
