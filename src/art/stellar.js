// Deep-space variants. Classic script loaded after models.js, Three r170 / WebGL 2.
((T) => {
  'use strict';
  const tau = Math.PI * 2;
  let field;
  // A shared, tileable vector field. All samples use object-space XYZ, including
  // at the poles. Trilinear interpolation also wraps between the last and first cells.
  function turbulence() {
    if (field) return field;
    const n = 64, data = new Uint8Array(n*n*n*4);
    let state = 1257921;
    for (let i=0; i<data.length; ++i) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      data[i] = state >>> 24;
    }
    field = new T.Data3DTexture(data, n,n,n);
    field.format = T.RGBAFormat;
    field.wrapS = field.wrapT = field.wrapR = T.RepeatWrapping;
    field.magFilter = field.minFilter = T.LinearFilter;
    field.needsUpdate = true;
    return field;
  }
  const vertex = `
    varying vec3 local, norm, eye, center, radial;
    #ifdef CRATER
      attribute vec3 color;
      varying vec3 terrain;
    #endif
    void main(){
      local = position;
      norm = normalMatrix * normal;
      vec4 p = modelViewMatrix * vec4(position,1.);
      center = modelViewMatrix[3].xyz;
      #ifdef CRATER
        radial = mat3(modelViewMatrix)*position;
      #else
        radial = mat3(modelViewMatrix)*vec3(position.xy,0.);
      #endif
      eye = isOrthographic ? vec3(0.,0.,1.) : -p.xyz;
      #ifdef CRATER
        terrain = color;
      #endif
      gl_Position = projectionMatrix*p;
    }`;
  const common = `
    varying vec3 local, norm, eye, center;
    uniform highp sampler3D field;
    uniform float time;
    vec3 flow(vec3 p){ return texture(field,p/64.).rgb * 2. - 1.; }
    float noise1f(vec3 p){ return flow(p).r; }
    float sat(float v){ return clamp(v,0.,1.); }
    // Spatial antialiasing for the finest level of detail.
    float detail(vec3 p){
      float footprint = max(length(dFdx(p)), length(dFdy(p)));
      return noise1f(p) * (1.-smoothstep(.55,2.1,footprint));
    }
    vec3 orbit(float a){return vec3(cos(a),sin(a),cos(a+1.6));}
  `;
  const lighting = `
    #include <common>
    #include <lights_pars_begin>
    uniform vec3 air;
    vec3 sunlight(){
      vec3 l = normalize(vec3(-.87,.52,.38));
      #if NUM_POINT_LIGHTS > 0
        vec3 delta = pointLights[0].position-center;
        if (dot(delta,delta)>.001 && length(pointLights[0].color)>.01)
          l = normalize(normalize(delta)+vec3(-.12,.25,.32));
      #endif
      return l;
    }
  `;
  const gas = `
    uniform vec3 deep, middle, high, white;
    // Twist a local tangent patch to form an elliptical storm eye. Its
    // strength falls to zero before the patch reaches the planet's horizon.
    vec3 vortex(vec3 p, vec3 axis, float width, float spin){
      axis = normalize(axis);
      vec3 u = normalize(cross(vec3(0.,1.,0.),axis)), v = cross(axis,u);
      vec2 q = vec2(dot(p,u),dot(p,v)*1.75);
      float r = dot(q,q)/(width*width);
      float a = spin * exp(-r*1.9) * smoothstep(.7,.9,dot(p,axis));
      vec2 d = mat2(cos(a),sin(a),-sin(a),cos(a))*q-q;
      return normalize(p + d.x*u + d.y*v/1.75);
    }
    vec3 cloud(vec3 p){
      p = vortex(p,vec3(-.45,-.22,.9),.33,4.+.45*sin(time));
      p = vortex(p,vec3(.74,.31,-.65),.26,-3.5+.42*cos(time));
      p = vortex(p,vec3(.3,.56,.81),.19,-2.9);
      vec3 drift = orbit(time)*.36 + 67.*deep;
      vec3 a = flow(p*vec3(4.,9.,4.)+drift);
      vec3 b = flow(p*12.+a*.48-drift);
      vec3 w = p + .041*a + .027*b;
      w += .013*flow(w*27.+drift*1.4) + .005*flow(w*67.-drift);
      vec3 q = w*vec3(4.,17.,4.);
      float cloud = .48 + .11*sin(18.*w.y+1.1)+.085*sin(32.*w.y-1.6)
                     + .19*noise1f(q)+.15*noise1f(2.1*q)+.09*detail(4.3*q)
                     + .05*detail(9.*q)+.04*detail(p*118.)+.09*w.y;
      float fine = .5+.5*sin(w.y*146.+1.5*noise1f(w*22.));
      cloud += .067*(fine-.5)*(1.-smoothstep(.01,.028,fwidth(w.y)));
      vec3 c = mix(deep,middle,smoothstep(.12,.49,cloud));
      c = mix(c,high,smoothstep(.45,.72,cloud));
      c = mix(c,white,smoothstep(.66,.93,cloud));
      float haze = smoothstep(.46,.85,cloud+.17*b.z+.12*noise1f(w*27.));
      return mix(c,white,haze*.3);
    }
  `;
  const ringSurface = `
    varying vec3 radial;
    uniform vec3 tint;
    void main(){
      vec3 s = sunlight();
      float radius = length(local.xy);
      vec3 ray = radius*normalize(radial);
      float penumbra = length(ray - s*min(0.,dot(ray,s)));
      float day = smoothstep(.87,1.1,penumbra);
      float frequency = fwidth(radius);
      float stripes = .83 + .14*sin(110.*radius+4.)*(1.-smoothstep(.015,.045,frequency))
                        + .12*cos(284.*radius)*(1.-smoothstep(.006,.019,frequency))
                        + .09*sin(732.*radius)*(1.-smoothstep(.003,.009,frequency));
      float illumination = .71+.35*sat(dot(normalize(radial),s)+.49);
      vec3 lit = mix(tint,vec3(1.,.93,.84),.13);
      gl_FragColor = vec4(lit*stripes*illumination*mix(.28,1.18,day),1.);
    }`;
  const surface = `
    #ifdef CRATER
      varying vec3 terrain;
      varying vec3 radial;
    #endif
    void main(){
      vec3 p = normalize(local), n = normalize(norm), v = normalize(eye);
      vec3 l = sunlight();
      #ifdef CRATER
        float dust = .87+.21*noise1f(p*14.)+.24*detail(p*47.)+.15*detail(p*105.);
        vec3 albedo = sqrt(max(terrain,vec3(.001)))*dust + vec3(.13,.095,.08);
      #else
        vec3 albedo = cloud(p);
      #endif
      #ifdef CRATER
        vec3 up = normalize(radial);
      #else
        vec3 up = n;
      #endif
      float mu = sat(dot(up,v)), sun = dot(n,l), day = smoothstep(-.23,.45,dot(up,l));
      float fill = sat(dot(n,normalize(vec3(-.54,.79,.39))));
      float diffuse = .095+.27*fill+1.02*pow(sat((sun+.11)/1.11),.62);
      #ifdef CRATER
        diffuse *= .35+.65*smoothstep(-.51,.09,dot(up,l));
      #endif
      vec3 color = albedo*diffuse + vec3(.009,.018,.065)*(1.-day);
      float sunset = exp(-abs(dot(up,l))*8.);
      color += air*(.08*sunset+.22*pow(1.-mu,2.))*(.18+.82*day);
      color += air*pow(1.-mu,4.2)*(.21+.86*day);
      color += vec3(.16,.34,.65)*pow(1.-mu,5.)*(1.-day);
      gl_FragColor = vec4(color,1.);
    }`;
  const atmosphere = `
    void main(){
      vec3 n = normalize(norm), v = normalize(eye);
      float r = length(cross(v,n))*1.085;
      float h = max(0.,r-1.);
      float day = smoothstep(-.45,.86,dot(normalize(n-v*dot(n,v)),sunlight()));
      float scatter = .56*exp(-h*155.)+.19*exp(-h*44.);
      vec3 c = mix(vec3(.1,.29,.64),air,day);
      gl_FragColor = vec4(c,scatter*(.38+.98*day)*smoothstep(.997,1.002,r));
    }`;
  const photosphere = `
    void main(){
      vec3 p = normalize(local);
      float mu = sat(dot(normalize(norm),normalize(eye)));
      vec3 drift = orbit(time*2.);
      vec3 curl = flow(5.*p+.57*drift);
      vec3 cells = flow(12.*p+curl*.69-orbit(time*3.)*.48);
      vec3 q = p+.058*curl+.023*cells;
      q += .012*flow(29.*q+.56*orbit(time*4.));
      float granule = detail(83.*q+.75*orbit(time*6.));
      float fleck = detail(184.*q-orbit(time*7.));
      float spot = noise1f(6.*q);
      float filament = abs(noise1f(q*18.+.35*drift) + .24*detail(q*43.));
      float luminous = exp(-11.*filament);
      float f = .49+.25*spot+.135*cells.g+.16*detail(36.*q)
               +.18*granule+.095*fleck+.27*luminous-.19*(1.-mu);
      vec3 c = mix(vec3(.61,.057,.012),vec3(1.,.39,.027),smoothstep(-.09,.38,f));
      c = mix(c,vec3(1.,.78,.135),smoothstep(.26,.68,f));
      c = mix(c,vec3(1.,1.,.82),smoothstep(.56,1.04,f));
      c += vec3(.51,.32,.055)*pow(1.-mu,4.);
      gl_FragColor = vec4(c,1.);
    }`;
  const chromosphere = `
    void main(){
      vec3 n = normalize(norm), v = normalize(eye);
      float r = length(cross(v,n))*1.36;
      float h = max(0.,r-1.);
      vec3 p = normalize(local);
      vec3 drift = orbit(time*3.);
      float striae = .65*noise1f(p*32.+drift)+.46*detail(p*91.+drift);
      float flare = .55+.5*noise1f(p*7.+orbit(time)*.33)+.28*striae;
      float corona = (.73+.42*striae)*exp(-h*51.) + .54*flare*exp(-h*11.);
      gl_FragColor = vec4(1.,.15+.44*exp(-h*45.),.045,corona*smoothstep(.996,1.,r));
    }`;
  function shader(code, clock, options={}) {
    const {lit, transparent, colors={}, rock} = options;
    const uniforms = lit ? T.UniformsUtils.clone(T.UniformsLib.lights) : {};
    for(const key in colors) {
      const c=colors[key];
      uniforms[key] = {value:new T.Vector3((c>>16)&255,(c>>8)&255,c&255).divideScalar(255)};
    }
    uniforms.time = clock;
    uniforms.field = {value:turbulence()};
    const m = new T.ShaderMaterial({
      uniforms, lights:!!lit, vertexShader:vertex, defines:rock?{CRATER:1}:{},
      fragmentShader:common+(lit?lighting:'')+code,
      transparent:!!transparent, depthWrite:!transparent,
      side:transparent?T.BackSide:T.FrontSide,
      blending:transparent?T.AdditiveBlending:T.NormalBlending
    });
    // Expose the shared volume to the scene's generic map disposer.
    m.addEventListener('dispose',()=>field.dispose());
    return m;
  }
  function sphere(parent, radius, mat) {
    const obj = new T.Mesh(new T.SphereGeometry(radius,112,72),mat);
    parent.add(obj);
    return obj;
  }
  // Multi-strand prominences form thin, curved ribbons in 3D. The two
  // footpoints stay embedded in the photosphere throughout the cycle.
  function prominences(clock) {
    const pos=[], indices=[], phase=[], tangent=[];
    let seed=97714;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<46;i++){
      const a=i*2.39996, z=i<17?.22*random()-.11:1.94*random()-.97;
      const s=Math.sqrt(1-z*z), axis=new T.Vector3(s*Math.cos(a),s*Math.sin(a),z);
      const across=new T.Vector3(-Math.sin(a),Math.cos(a),0);
      across.applyAxisAngle(axis,(random()-.5)*(i<17?.9:Math.PI));
      const normal=new T.Vector3().crossVectors(across,axis);
      const height=i===3||i===8?.225:.047+.12*random()**2;
      const span=height*(.58+.91*random()), speed=1+Math.floor(random()*4);
      const count=i===3||i===8?13:5;
      for(let j=0;j<count;j++){
        const start=pos.length/3, k=(j+.5)/count;
        const offset=(random()-.5)*height*.54, f=random()*tau;
        for(let t=0;t<=30;t++){
          const u=t/30, x=Math.PI*u, h=Math.sin(x);
          const q=axis.clone().addScaledVector(across,Math.cos(x)*span*(.72+.36*k)+offset*.3)
            .addScaledVector(normal,offset+h*.012*Math.sin(f+4*x)).normalize();
          const r=.988+h*height*(.59+.49*k+.058*Math.sin(7*x+f));
          for(const side of [-1,1]){
            const v=q.clone().multiplyScalar(r);
            pos.push(v.x,v.y,v.z);
            phase.push(side,u,f,speed);
          }
          if(t){
            const p=start+t*2;
            indices.push(p-2,p-1,p,p,p-1,p+1);
          }
        }
        for(let t=0;t<=30;t++){
          const a=(start+2*Math.max(0,t-1))*3, b=(start+2*Math.min(30,t+1))*3;
          const d=new T.Vector3(pos[b]-pos[a],pos[b+1]-pos[a+1],pos[b+2]-pos[a+2]).normalize();
          tangent.push(d.x,d.y,d.z,d.x,d.y,d.z);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('strand',new T.Float32BufferAttribute(tangent,3));
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('phase',new T.Float32BufferAttribute(phase,4));
    g.setIndex(indices);
    const material=new T.ShaderMaterial({
      transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{time:clock},
      vertexShader:`
        attribute vec4 phase;
        attribute vec3 strand;
        uniform float time;
        varying float edge, bright;
        void main(){
          float x = phase.y*3.14159265, a = phase.z+time*phase.w;
          float wave = sin(4.*x+a);
          vec3 p = position*(1.+sin(x)*(.014*wave+.006*sin(15.*x-2.*a)));
          vec3 tangent = normalize(normalMatrix*strand);
          vec3 offset = normalize(vec3(-tangent.y,tangent.x,.01));
          vec4 q = modelViewMatrix*vec4(p,1.);
          q.xyz += offset*(.006+.003*sin(phase.z))*phase.x*length(modelViewMatrix[0].xyz);
          edge=phase.x;
          bright=(.62+.30*sin(5.*x-a)+.08*wave)*(.45+.55*abs(cos(x)));
          gl_Position=projectionMatrix*q;
        }`,
      fragmentShader:`
        varying float edge, bright;
        void main(){
          float profile = 1.-abs(edge);
          gl_FragColor = vec4(1.,.045+.19*profile,.026,bright*profile*.92);
        }`
    });
    material.forceSinglePass=true;
    return new T.Mesh(g,material);
  }
  function solar() {
    const root=new T.Group(), front=new T.Group(), clock={value:0};
    front.rotation.x=-Math.PI/3;
    root.add(front);
    const sun=sphere(front,1,shader(photosphere,clock));
    const fire=prominences(clock);
    front.add(fire);
    const rim=sphere(front,1.36,shader(chromosphere,clock,{transparent:true}));
    root.userData.pose=seconds=>{
      const t=(seconds%24)*tau/24;
      clock.value=t;
      sun.rotation.y=fire.rotation.y=rim.rotation.y=t;
      sun.rotation.x=fire.rotation.x=rim.rotation.x=.12*Math.sin(t*2);
    };
    root.userData.pose(0);
    return root;
  }
  const profiles={
    doubao: {air:0xffad61,deep:0x4b1020,middle:0xe54710,high:0xffb338,white:0xffefc9},
    llama: {air:0x50acff,deep:0x031254,middle:0x074ccd,high:0x349ffa,white:0xbbe9ff},
    mistral: {air:0x4befff,deep:0x062244,middle:0x087986,high:0x35d9cb,white:0xd1ffe9},
    glm: {air:0xff7f40}
  };
  window.makeStellarBody=kind=>{
    if(kind==='sun')return solar();
    const root=window.makeBody(kind);
    if(kind==='stone')return root;
    const front=root.children[0], clock={value:0}, colors=profiles[kind], rock=kind==='glm';
    const body=rock?front.children[0]:front.children[0].children[0];
    const originalPose=root.userData.pose;
    body.material.map?.dispose();
    body.material.dispose();
    body.material=shader((rock?'':gas)+surface,clock,{lit:true,colors,rock});
    if(kind==='doubao'||kind==='llama'){
      // Existing face and Meta geometry are the final child of the front group.
      const mark=front.children.at(-1);
      for(const o of front.children.slice(1,-1))front.remove(o);
      if(kind==='doubao'){
        mark.traverse(o=>{
          const m=o.material;
          if(m?.isMeshPhongMaterial)m.emissive.copy(m.color).multiplyScalar(.33);
        });
      }
    }else{
      const rings=front.children[1].children[0];
      for(const ring of rings.children){
        ring.scale.z=.13;
        const tint=ring.material.color.getHex();
        ring.material.dispose();
        ring.material=shader(ringSurface,clock,{lit:true,colors:{tint}});
      }
    }
    sphere(front,1.085,shader(atmosphere,clock,{lit:true,colors,transparent:true}));
    root.userData.pose=seconds=>{
      const t=seconds%24;
      originalPose(t);
      if(kind==='llama')body.rotation.y+=2.15;
      if(kind==='mistral')body.rotation.y-=1.97;
      clock.value=t*tau/24;
    };
    root.userData.pose(0);
    return root;
  };
})(window.THREE);
