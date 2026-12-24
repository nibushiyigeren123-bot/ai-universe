// Unit-radius solar system models. Local front faces the camera's 60 degree elevation.
((T)=>{
  'use strict';
  const {sin,cos,PI,pow,exp,sqrt}=Math, TAU=2*PI, V=T.Vector3;
  const clamp=x=>Math.max(0,Math.min(x,1)), mix=(a,b,k)=>a+(b-a)*k;
  function random(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
  const rng=random(504), lattice=Float32Array.from({length:65536},()=>rng()-.5);
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y);
    x-=i;y-=j;x*=x*(3-2*x);y*=y*(3-2*y);
    let a=(j&255)*256,b=((j+1)&255)*256,c=i&255,d=(i+1)&255;
    return mix(mix(lattice[a+c],lattice[a+d],x),mix(lattice[b+c],lattice[b+d],x),y)
  }
  const colors={
    doubao:['380f59','a51c47','e12110','ff5b03','ffab0b','ffe95b','fffde2'],
    llama:['080976','0727b8','004ce1','0486fc','29c5ff','a9edff','ffffff'],
    mistral:['032444','054271','066291','0095ad','22d6ce','9fffd6','eeffde'],
    sun:['f85d00','ff8500','ffbc00','ffed26','fff9a1']
  };
  // Bake longitude-periodic, domain-warped bands once; rotate geometry, never re-upload.
  function bands(kind){
    const w=768,h=w/2,pixels=new Uint8Array(w*h*4),palette=colors[kind].map(c=>c.match(/../g).map(t=>parseInt(t,16)));
    const isSun=kind==='sun';
    for(let j=0,o=0;j<h;j++)for(let i=0;i<w;i++){
      const u=i/w,v=j/h, x=u*(isSun?8:4),y=v*(isSun?6:10),k=isSun?3:1;
      const warp=noise(2*x,y)+.51*noise(4*x,y*2)+.23*noise(8*x,4*y)+.11*noise(16*x,8*y);
      const a=x+.17*noise(x*2,y*1.2),b=y+warp*(isSun?.43:.32);
      const q=b+(.18*noise(a*4,b*4)+.074*noise(a*8,b*8)+.033*noise(a*16,b*16));
      let n=.5+.55*noise(a*2*k,q*3)+.28*noise(a*4*k,q*8)+.19*noise(a*8*k,q*16)+.12*noise(a*16*k,q*36)
        +.07*sin(q*43+noise(x*8,y*24)*3)+.045*sin(q*91);
      if(!isSun)n+=Math.min(.215,(v-.53)*(kind==='doubao'?1.24:.93));
      n=clamp(n)*(palette.length-1);
      const l=Math.min(n|0,palette.length-2);
      for(let r=0;r<3;r++)pixels[o++]=mix(palette[l][r],palette[l+1][r],n-l);
      pixels[o++]=255
    }
    const tex=new T.DataTexture(pixels,w,h);
    tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;
    tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
    tex.needsUpdate=true;return tex;
  }
  function group(parent){
    const g=new T.Group();if(parent)parent.add(g);return g
  }
  function enamel(color,shininess=42,specular=0x484848){
    return new T.MeshPhongMaterial({color,shininess,specular})
  }
  function mesh(parent,geo,mat){
    const m=new T.Mesh(geo,mat);parent.add(m);m.castShadow=true;return m
  }
  const small=new T.SphereGeometry(1,20,14);
  function ball(parent,mat,x,y,z,sx,sy=sx,sz=sx){
    const b=mesh(parent,small,mat);b.position.set(x,y,z);b.scale.set(sx,sy,sz);return b
  }
  function line(parent,points,r,mat,closed=false){
    const path=new T.CatmullRomCurve3(points.map(p=>new V(...p)),closed);
    return mesh(parent,new T.TubeGeometry(path,Math.max(points.length*3,32),r,10,closed),mat)
  }
  function face(parent){
    const f=group(parent);f.position.set(.244,.232,.944);f.rotation.z=.1;
    const hair=enamel(0x562316,28,0x281d18);
    ball(f,hair,0,0,0,.377,.325,.147);
    ball(f,enamel(0xffe2c9,25),.05,-.031,.07,.30,.25,.118);
    const outline=new T.Shape();
    outline.moveTo(-.27,-.139);
    outline.bezierCurveTo(-.255,.026,.026,.016,.156,.245);
    outline.bezierCurveTo(-.048,.392,-.445,.178,-.27,-.139);
    const tuft=mesh(f,new T.ExtrudeGeometry(outline,{depth:.021,bevelThickness:.016,bevelSize:.014,bevelSegments:4}),hair);
    tuft.position.z=.141;
    const strand=enamel(0x8e4730);
    for(let i=0;i<3;i++)line(f,[[-.278,.015+i*.035,.185],[-.215,.119+i*.029,.185],[-.108,.185+i*.026,.185],[.09,.251+i*.006,.185]],.0038,strand);
    const eye=enamel(0x1e0c08,50);
    for(const x of [.014,.207]){
      const z=x>.1?.176:.19;
      ball(f,eye,x,-.029,z,.035,.056,.021);
      ball(f,new T.MeshBasicMaterial({color:0xffffff}),x-.01,-.012,z+.018,.007)
    }
  }
  function meta(parent){
    const points=[];
    for(let i=0;i<80;i++){
      const a=i*TAU/80,x=.409*sin(a),y=.20*sin(2*a)+.07;
      points.push([x,y,sqrt(1-x*x-y*y)+.046+.026*cos(a)])
    }
    const m=enamel(0xffffff);m.emissive.setHex(0xa2a2aa);
    line(parent,points,.054,m,true)
  }
  function rings(parent,kind,anim){
    const glm=kind==='glm',axis=group(parent),r=group(axis);
    axis.rotation.z=glm?.325:.259;
    const parts=glm?[[1.31,.022,0xeb7600],[1.4,.065,0xffac00],[1.49,.026,0xfff295],[1.566,.055,0xffc000],[1.64,.018,0xe8750b]]:
      [[1.25,.026,0x005771],[1.33,.031,0x50d7b5],[1.435,.07,0xb1ffdc],[1.54,.031,0xf6db79],[1.593,.03,0x0a7066]];
    for(const [radius,width,c] of parts){
      const mat=enamel(c,48,0xffffff);mat.emissive.setHex(c).multiplyScalar(.23);
      mesh(r,new T.TorusGeometry(radius,width,10,112),mat)
    }
    anim.push((a,t)=>{
      const d=t,hit=0;
      axis.rotation.z=(glm?.325:.259)+.035*sin(a*2)+hit*.25*cos(13*d);
      r.rotation.x=-PI/2+(glm?.22:.167)+.03*sin(a)+hit*.13*sin(14*d)
    })
  }
  function clouds(parent,kind,anim){
    const warm=kind==='doubao',a=group(parent);
    a.rotation.z=warm?-.15:.24;
    a.position.y=warm?-.15:-.105;
    const m=enamel(warm?0xffdd9c:0xc9efff,25),edge=enamel(warm?0xffa466:0x75bcff,35);
    m.emissive.setHex(warm?0x81502b:0x416476);
    edge.emissive.setHex(warm?0x722201:0x092850);
    const n=52;
    for(const sign of [-1,1]){
      const puff=group(a);
      const pts=[];
      for(let i=0;i<=n;i++){
        const u=i/n,angle=u*2.36-1.32;
        pts.push([sign*1.3*cos(angle),.026*sin(8*angle)+.18*sin(angle)+.063*sign*sin(angle),-1.3*sin(angle)])
      }
      const wisp=(dy,width,mat)=>{
        const axis=new T.CatmullRomCurve3(pts.map(([x,y,z],i)=>new V(x,y+dy*clamp(i/12),z)));
        const tube=new T.TubeGeometry(axis,n,width,8,false);
        const p=tube.attributes.position;
        for(let i=0;i<=n;i++){
          const k=.018+.982*clamp(i/17),center=axis.getPointAt(i/n);
          for(let j=0;j<=8;j++){
            const q=i*9+j,v=new V().fromBufferAttribute(p,q).lerp(center,1-k);
            p.setXYZ(q,v.x,v.y,v.z)
          }
        }
        mesh(puff,tube,mat)
      };
      wisp(0,.052,edge);wisp(.044,.033,m);
      for(let j=0;j<13;j++){
        const i=j*3+2,[x,y,z]=pts[i],r=.012+.146*sin(PI*j/12)*(.73+.27*cos(j*2.6+sign));
        const b=ball(puff,m,x,y+.025,z,r*1.45,r,r);
        anim.push(t=>b.scale.y=r*(1+.16*sin(t*4+j)))
      }
      anim.push(t=>{puff.rotation.y=sign*.108*sin(t*2+sign);puff.position.y=.032*cos(t*3+sign)})
    }
    if(warm){
      const amber=enamel(0xff8600,32,0xffffcc);amber.emissive.setHex(0xae3100);
      for(const [x,y,r] of [[-.35,1.02,.087],[1.31,-.032,.108],[-.93,-.68,.073]]){
        const b=ball(parent,amber,x,y,.18,r);
        anim.push(t=>{b.position.y=y+.05*sin(2*t+x);b.position.x=x+.045*cos(t+3*x)})
      }
    }
  }
  function craterBody(parent,stone,anim){
    const geo=new T.IcosahedronGeometry(1,stone?2:48);
    const p=geo.attributes.position,vs=[],rnd=random(stone?77:207);
    const pits=Array.from({length:stone?6:132},()=>{
      const b=2*rnd()-1,a=TAU*rnd(),s=sqrt(1-b*b);
      return [s*cos(a),b,s*sin(a),.041+.163*pow(rnd(),1.5)]
    });
    const c=new T.Color(stone?0x9994a8:0xff9c52),dark=new T.Color(stone?0x474257:0x6a1e0e);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      let depth=0,rim=0;
      for(const [a,b,d,r] of pits){
        const f=(2-2*(x*a+y*b+z*d))/(r*r);
        if(f>1.65)continue;
        depth=Math.max(depth,clamp(1-f*f));
        rim=Math.max(rim,exp(-14*(f-1)**2))
      }
      const n=noise(4*x+2*z,4*y-3*z)+.43*noise(15*x-11*z,15*y+7*z)+.25*noise(31*x,31*y-12*z);
      const l=1+n*(stone?.26:.045)-.054*depth+.023*rim;
      p.setXYZ(i,x*l,y*l*(stone?.72:1),z*l*(stone?.61:1));
      const shade=c.clone().lerp(dark,clamp(.35+.73*n+.65*depth-.23*rim));
      vs.push(shade.r,shade.g,shade.b)
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(vs,3));
    if(!stone){
      // Reuse coincident triangle vertices for continuously lit crater walls.
      const idx=[],map=new Map();
      for(let i=0;i<p.count;i++){
        const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i);
        if(!map.has(key))map.set(key,i);
        idx.push(map.get(key))
      }
      geo.setIndex(idx)
    }
    geo.computeVertexNormals();
    const body=mesh(parent,geo,new T.MeshPhongMaterial({vertexColors:true,flatShading:stone,specular:0x24191a}));
    if(!stone)anim.push(t=>body.rotation.y=t)
  }
  function solar(parent,anim){
    const corona=group(parent),mat=enamel(0xff9b00,34,0xffee9b);
    mat.emissive.setHex(0xf65c00);
    const ring=new T.TorusGeometry(.94,.14,16,360);
    const pos=ring.attributes.position,base=pos.array.slice();
    mesh(corona,ring,mat);
    anim.push(t=>{
      for(let i=0;i<pos.count;i++){
        const x=base[3*i],y=base[3*i+1],a=Math.atan2(y,x),r=Math.hypot(x,y);
        const d=pow(.5+.5*cos(a*18-t*3+.42*sin(7*a+t*2)),3)*(.205+.045*sin(a*5+t*6));
        const k=1+clamp((r-.91)/.17)*d;
        pos.setXY(i,x*k,y*k)
      }
      pos.needsUpdate=true;ring.computeVertexNormals()
    });
    // Hand-drawn green eye and the name follow a curved spherical patch.
    const canvas=document.createElement('canvas');canvas.width=canvas.height=768;
    const g=canvas.getContext('2d');
    g.save();g.translate(173,145);g.scale(4.2,4.2);
    g.fillStyle='#287300';g.fillRect(37,0,62,58);
    const eye=new Path2D('M 0 24 Q 37 -11 79 21 Q 57 48 35 40 Q 21 35 19 24 Q 38 8 60 23 L 54 30 Q 42 18 31 25 Q 39 44 67 21 Q 39 0 10 25 Q 38 65 85 31 L 94 36 Q 40 76 0 24 Z');
    g.fill(eye);g.beginPath();g.rect(37,0,62,58);g.clip();g.fillStyle='#fff56a';g.fill(eye);g.restore();
    g.font='1000 183px "Microsoft YaHei","PingFang SC",sans-serif';
    g.textAlign='center';g.textBaseline='middle';g.lineWidth=6;g.strokeStyle=g.fillStyle='#100e06';
    g.strokeText('英伟达',384,518);g.fillText('英伟达',384,518);
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
    const patch=new T.PlaneGeometry(2,2,60,60),p=patch.attributes.position;
    for(let i=0;i<p.count;i++)p.setZ(i,sqrt(Math.max(0,1.02-p.getX(i)**2-p.getY(i)**2)));
    const mark=mesh(parent,patch,new T.MeshBasicMaterial({map:tex,alphaTest:.45}));
    mark.castShadow=false;
  }
  window.makeBody=kind=>{
    const root=group(),front=group(root),anim=[];
    front.rotation.x=-PI/3;
    if(kind==='stone'||kind==='glm')craterBody(front,kind==='stone',anim);
    else{
      const holder=group(front),tex=bands(kind);
      holder.rotation.z=kind==='sun'?0:.31;
      const mat=enamel(0xffffff,58,0x646464);
      mat.map=tex;mat.emissiveMap=tex;mat.emissive.setScalar(kind==='sun'?.72:.16);
      const b=mesh(holder,new T.SphereGeometry(1,80,52),mat);
      anim.push(t=>{b.rotation.y=t;b.rotation.x=.064*sin(t*3)});
    }
    if(kind==='glm'||kind==='mistral')rings(front,kind,anim);
    if(kind==='llama'||kind==='doubao')clouds(front,kind,anim);
    if(kind==='doubao')face(front);
    if(kind==='llama')meta(front);
    if(kind==='sun')solar(front,anim);
    root.userData.pose=seconds=>{const t=seconds%24;for(const f of anim)f(TAU*t/24,t)};
    root.userData.pose(0);
    return root;
  };
})(window.THREE);
