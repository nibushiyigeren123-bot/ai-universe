// Near-field seed carrier with radial engine pods, parabolic nose, reactor and a rotating magnetic hoop.
(()=>{
'use strict';
const T=THREE,V=(...x)=>new T.Vector3(...x),U=Math.PI*2;
window.makeCarrier=(art,pigment,seed)=>{
  const frame=new T.Group();
  const metal=(color,shine=0,metal=.37)=>new T.MeshStandardMaterial({color,roughness:.38,metalness:metal,emissive:color,emissiveIntensity:shine});
  const dark=metal(0x192e42,.11),ceramic=metal(0xe4eef3,.42),gold=metal(0xffac41,.31),carbon=metal(0x0c1623,.17);
  const hue=metal(pigment,.7);
  const neon=color=>new T.MeshBasicMaterial({color});
  const plasma=neon(seed?0x92eaff:0x93ffdf),edge=neon(seed?0xffb240:0x70ffbd);
  const put=(g,geo,m,x,y,z)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o};
  function cylinder(g,top,bot,h,z,m,seg=12){
    const o=put(g,new T.CylinderGeometry(top,bot,h,seg),m,0,0,z);o.rotation.x=Math.PI/2;return o
  }
  function torus(g,r,w,z,m){return put(g,new T.TorusGeometry(r,w,6,42),m,0,0,z)}
  const shell=new T.Group();frame.add(shell);
  cylinder(shell,3.7,3.7,22,0,carbon);
  cylinder(shell,3.95,4.7,8,4,ceramic);
  cylinder(shell,.26,3.84,10,13,ceramic);
  cylinder(shell,2.41,2.85,1.27,11.85,gold);
  cylinder(shell,4.11,4.18,1.4,7.27,hue);
  cylinder(shell,4.7,4.7,.55,.65,edge);
  cylinder(shell,4.17,5.31,4.8,-7.6,ceramic);
  cylinder(shell,5.36,4.76,1.7,-10.5,dark);
  cylinder(shell,3.63,2.36,2.2,-12,carbon);
  cylinder(shell,1.92,3.83,3.9,-14.55,gold);
  cylinder(shell,3.44,3.44,.65,-16.5,plasma);
  torus(shell,3.8,.22,-16.1,dark);torus(shell,4.87,.21,-8.35,gold);
  for(let j=0;j<3;j++)torus(shell,3.86,.28,-.66-j*1.72,j===1?edge:hue);
  const rotor=new T.Group();shell.add(rotor);
  torus(rotor,11.6,.48,-1.3,dark);torus(rotor,11.15,.31,-1.3,edge);
  const podTip=seed?0xffcf6c:0x6cfbdd;
  for(let j=0;j<4;j++){
    const arm=new T.Group();arm.rotation.z=j*U/4+.31;rotor.add(arm);
    put(arm,new T.BoxGeometry(6.7,.88,2.1),gold,7,0,-1.3);
    const pod=new T.Group();arm.add(pod);pod.position.x=10.73;
    cylinder(pod,.39,1.72,4.4,4.6,ceramic,8);
    cylinder(pod,1.61,2.04,4.6,.12,dark,8);
    cylinder(pod,2,1.31,5.8,-4.82,ceramic,8);
    cylinder(pod,1.31,1.85,2,-8.59,gold,8);
    cylinder(pod,1.68,1.68,.44,-9.74,plasma,8);
    put(pod,new T.BoxGeometry(.32,1.09,5.2),hue,1.66,0,-2.5);
    if(seed){
      put(pod,new T.BoxGeometry(4.9,.43,2.43),dark,3.1,0,-2.57);
      put(pod,new T.BoxGeometry(3.21,.7,1.81),hue,3.16,0,-2.57);
      put(pod,new T.BoxGeometry(.52,.65,7.2),ceramic,5.64,0,-3.48);
      put(pod,new T.BoxGeometry(.55,.69,1.16),edge,5.64,0,-.25);
    }
    art.glow(pod,podTip,6,.84,-9.9);
    const jet=put(pod,new T.ConeGeometry(.89,10.32,10),plasma,0,0,-15.04);jet.rotation.x=-Math.PI/2
  }
  const cone=new T.Mesh(new T.ConeGeometry(2.6,26,22),new T.MeshBasicMaterial({color:0x8bdcff,transparent:true,depthWrite:false,opacity:.69,blending:T.AdditiveBlending}));
  cone.position.z=-29;cone.rotation.x=-Math.PI/2;frame.add(cone);
  const core=art.glow(frame,0x70eaff,27,.99,-16.8);
  return {frame,update(t){rotor.rotation.z=(t*.44)%U;core.material.opacity=.83+.16*Math.sin(t*10);cone.scale.y=.88+.09*Math.sin(t*19)}}
}
})();
