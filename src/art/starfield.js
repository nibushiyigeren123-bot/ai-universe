// A bound cluster around each sun. Distant arms become visible on the outward journey.
(()=>{
'use strict';
const T=THREE,V=(...n)=>new T.Vector3(...n),{sin,cos,abs,pow,sqrt}=Math,U=Math.PI*2;
const {centers,stars}=Orbits;
const clamp=(v,m=0,M=1)=>Math.min(M,Math.max(m,v));
function disks(scene,rand){
 const fields=[];
 for(let k=0;k<4;k++){
   const body=new T.Group();scene.add(body);body.position.copy(centers[k]);body.scale.setScalar(k?1.81:2.02);
   body.rotation.set([.12,-.48,.44,-.26][k],1,.12+k*.64,'ZXY');
   const star=new T.Color(stars[k]).convertLinearToSRGB(),bg=new T.Color([0x9dcdff,0x4d80ff,0xff8467,0xe473ff][k]).convertLinearToSRGB();
   const p=[],c=[],z=[];
   const total=17300;
   for(let i=0;i<total;i++){
     const v=rand(),r=pow(v,.95)*1330+45;
     const arm=(i%3)*U/3, angle=arm+Math.log(r/180)*2.54+(rand()+rand()+rand()-1.5)*(.41+.9*v);
     const diffuse=(i%4===0),size=diffuse?14+rand()*35:.9+pow(rand(),3)*3.05;
     let d=.96+.21*rand(),off=diffuse?65:29;
     p.push(r*cos(angle)*d+(rand()-.5)*off,(rand()+rand()-1)*(32+51*v),r*sin(angle)*d+(rand()-.5)*off);
     const tint=star.clone().lerp(bg,Math.min(1,v+.13+rand()*.6)).lerp(new T.Color(1,1,1),rand()*.71);
     const strength=(.38+rand()*.84)*pow(1-v,.72)*(diffuse?.031:.72)*(.43+Math.min(.63,v*1.8));
     c.push(tint.r*strength,tint.g*strength,tint.b*strength);z.push(size);
   }
   const geo=new T.BufferGeometry();
   for(let [name,a,n] of [['position',p,3],['tint',c,3],['size',z,1]])geo.setAttribute(name,new T.Float32BufferAttribute(a,n));
   const mat=new T.ShaderMaterial({depthWrite:false,transparent:true,blending:T.AdditiveBlending,
     uniforms:{factor:{value:1},opacity:{value:0}},
     vertexShader:'attribute vec3 tint;attribute float size;uniform float factor,opacity;varying vec3 c;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=max(1.,size*factor);c=tint*opacity;}',
     fragmentShader:'varying vec3 c;void main(){vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(c*exp(-dot(q,q)*18.),1.);}'});
   const pts=new T.Points(geo,mat);body.add(pts);pts.renderOrder=-7;
   fields.push({body,pts,mat})
 }
 return (t,camera,w,range)=>{
   for(let k=0;k<4;k++){
     const f=fields[k],d=camera.position.distanceTo(centers[k]);
     const a=clamp((d-7100)/6900)*clamp((range-6100)/4700);
     f.body.visible=a>.003;
     if(!f.body.visible)continue;
     f.mat.uniforms.opacity.value=a*a*(3-2*a)*clamp((19700/d)**1.5,.10,1)*.95;
     f.mat.uniforms.factor.value=clamp(w/1700,.69,2)*clamp(17100/d,.49,1.24);
     f.pts.rotation.y=-(k*.93+t*(.0023-.0004*k))%U
   }
 }
}
function rings(scene,rand){
 const bands=[],dummy=new T.Object3D(),localEye=V(),inv=new T.Quaternion();
 const sight={value:new T.Vector3()},focus={value:new T.Vector3()};
 const belts=Orbits.belts||{qwen:{a:700,half:54},apple:{a:925,half:58}};
 // Each annulus is split radially. Separate transforms preserve the Kepler shear
 // without uploading a new matrix buffer for every asteroid on every frame.
 const crystal=[0x7425cc,0xd1a4ff,0x9755fe,0xd976ff,0xb882ff,0x8342ef];
 const silver=[0xb8c7e0,0x998c84,0xddccae,0x8494ac,0xbab9c7,0xe7ebf3];
 const remote=[0x6a7285,0x636d79,0x928277,0x697080];
 function belt(k,name,{a,half}){
   const purple=name==='qwen',hues=(k?remote:purple?crystal:silver).map(c=>new T.Color(c));
   const body=new T.Group();body.name='belt-'+name;body.position.copy(centers[k]);scene.add(body);
   body.rotation.z=k?[-.019,-.075,.075,.09][k]:purple?-.012:.015;
   body.rotation.x=k?[.02,-.07,.14,.08][k]:purple?.021:-.009;
   const layers=k?3:6;
   const mat=new T.MeshStandardMaterial({
     roughness:purple?.31:.84,metalness:purple?.24:.14,flatShading:true,
     emissive:k?0x0b111b:purple?0x360768:0x171820,emissiveIntensity:k?.27:purple?.87:.44
   });
   // Protect the selected body against foreground debris, in view space. The
   // aperture follows the actual body when the user pans or offsets the camera.
   mat.onBeforeCompile=shader=>{
     shader.uniforms.protect=sight;shader.uniforms.focusWorld=focus;
     shader.vertexShader='uniform vec3 protect,focusWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
       #ifdef USE_INSTANCING
         vec3 rock=(modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
         vec3 goal=(viewMatrix*vec4(focusWorld,1.)).xyz;
         float depth=max(.01,-rock.z), dist=max(1.,-goal.z);
         vec2 delta=rock.xy-goal.xy*(depth/dist);
         float padding=length(delta*vec2(protect.z,1.));
         float margin=protect.x*depth/dist;
         float pad=smoothstep(margin+4.,margin+21.,padding);
         transformed*=mix(pad,1.,smoothstep(protect.y-5.,protect.y+14.,depth))*smoothstep(14.,94.,depth);
       #endif
       #include <project_vertex>`);
   };
   bands.push({body,k});
   for(let j=0;j<layers;j++){
     const large=!k&&(j===2||j===3),N=k?222:large?235:375;
     const geo=purple&&j%2?new T.OctahedronGeometry(1,large?1:0):new T.IcosahedronGeometry(1,large?1:0);
     const p=geo.attributes.position;
     for(let i=0;i<p.count;i++){
       const x=p.getX(i),y=p.getY(i),z=p.getZ(i),d=1+(purple?.14:.31)*sin(6*x-2*y+j)*cos(6*y+2*z+j);
       p.setXYZ(i,x*d*(purple?.79:1.25),y*d*(purple?1.49:.73),z*d*(purple?.72:.96));
     }
     geo.computeVertexNormals();
     let shellRadius=0;
     for(let i=0;i<p.count;i++)shellRadius=Math.max(shellRadius,Math.hypot(p.getX(i),p.getY(i),p.getZ(i)));
     const mesh=new T.InstancedMesh(geo,mat,N);
     const axis=a+half*((j+.5)*2/layers-1),phase=rand()*U;
     mesh.name=name+'-shell-'+j;
     for(let i=0;i<N;i++){
       const theta=rand()*U,r=axis+(rand()+rand()-1)*half*2.4/layers;
       const clump=.79+.19*sin(7*theta+phase)+.13*cos(19*theta+phase);
       const s=(k?1.1+pow(rand(),4)*6.3:large?2.2+pow(rand(),3)*7.1:1.04+pow(rand(),4)*4.8)*clump;
       const height=(rand()+rand()-1)*(k?26:large?18:31)+5*cos(3*theta+phase);
       dummy.rotation.set(rand()*U,rand()*U,rand()*U);
       dummy.scale.set(s*(.82+.4*rand()),s,s*(.83+.36*rand()));
       // Constrain the entire rotated rock, not just its centre. The parent rotations preserve radius.
       const guard=shellRadius*Math.max(dummy.scale.x,dummy.scale.y,dummy.scale.z);
       const radius=clamp(r, a-half+guard+(purple?5:0), Math.sqrt((a+half-guard)**2-height**2));
       dummy.position.set(radius*cos(theta),height,radius*sin(theta));
       dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,hues[Math.floor(rand()*hues.length)])
     }
     mesh.userData.speed=-U/Orbits.period(axis)/(k?[1,1.24,.92,1.45][k]:1);
     mesh.userData.phase=phase;mesh.userData.axis=axis;body.add(mesh);
     if(!k){
       // Fine chips follow the same differential rotation as their own shell.
       const chips=[],tones=[],prng=AstroArt.randomSequence(102931+j*423+(purple?0:891));
       const amount=purple?490:564;
       for(let q=0;q<amount;q++){
         let u=prng()*U,rr=axis+half*(prng()+prng()-1)*.14;
         const group=.49+.28*cos(10*u+phase)+.11*sin(57*u+j)+.15*cos(u*3+j);
         const c=hues[Math.floor(prng()*hues.length)].clone();
         c.lerp(new T.Color(0xe7f5ff),.08+prng()*.19).multiplyScalar((.5+prng()*.9)*group);
         chips.push(rr*cos(u),(prng()+prng()-1)*26+5*sin(3*u+j),rr*sin(u));
         tones.push(c.r,c.g,c.b)
       }
       const fine=new T.BufferGeometry();
       fine.setAttribute('position',new T.Float32BufferAttribute(chips,3));fine.setAttribute('color',new T.Float32BufferAttribute(tones,3));
       const haze=new T.Points(fine,new T.PointsMaterial({size:1.28,vertexColors:true,transparent:true,opacity:.52,blending:T.AdditiveBlending,sizeAttenuation:false,depthWrite:false}));
       haze.name=name+'-dust-'+j;mesh.add(haze)
     }
   }
 }
 belt(0,'qwen',belts.qwen);belt(0,'apple',belts.apple);
 for(let k=1;k<4;k++)belt(k,'outpost-'+k,{a:Orbits.trajectory({home:k,slot:6}).a+215,half:66});
 return (t,cam,gesture,target)=>{
    if(target?.masses){
      const f=target.studyFrame;
      // Portrait layouts back the camera far away. Keep the emblems readable
      // at every zoom while the centres stay strictly in the tangent plane.
      localEye.set(0,0,1).applyQuaternion(cam.quaternion).applyQuaternion(inv.copy(f.quaternion).invert());
      const slope=-Math.atan2(localEye.x,Math.max(.2,abs(localEye.y)))*(localEye.y<0?-1:1);
      f.rotateZ(slope);
      inv.copy(f.quaternion).invert().multiply(cam.quaternion);
      for(const m of target.masses)m.object.quaternion.copy(inv)
    }
    if(target){
      focus.value.copy(target.root.position);
      const wide=target.masses?2.63:target.studyFrame?2.16:1.32;
      sight.value.set(wide*target.r,cam.position.distanceTo(focus.value)+.86*target.r,1)
    }else sight.value.set(0,0,1);
    for(const {body,k} of bands){
      const d=cam.position.distanceTo(body.position);
      body.visible=gesture.scope===k||d<(k?9400:28000);
      if(body.visible)for(const o of body.children){
        o.rotation.y=o.userData.phase+(t*o.userData.speed)%U;
        if(!k&&o.children.length){
          const haze=o.children[0];haze.material.opacity=.57*clamp((d-1540)/1880)*clamp(11300/d,.15,1);haze.visible=haze.material.opacity>.01
        }
      }
    }
 }
}
window.makeStarfield=function(gl,scene,seed) {
 const rand=AstroArt.randomSequence((seed^802191)|0),sky=AstroArt.firmament(gl,scene,rand);
 const updateArms=disks(scene,rand),updateRings=rings(scene,rand);
 return {update(t,camera,w,view,target){sky.update(camera,t,w);updateArms(t,camera,w,view.fieldRange??view.distance);updateRings(t,camera,view,target)},dispose(){sky.dispose()}}
}
})();
