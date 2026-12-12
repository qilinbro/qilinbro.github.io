/* In front of the painted landscape: articulated gulls, tumbling leaves and
   glints on the water. Rebuild the standalone (including file://) bundle with npm run build. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Mesh, BufferGeometry, Float32BufferAttribute,
  MeshBasicMaterial, DoubleSide, Group, Color, Points, ShaderMaterial,
  InstancedMesh, Object3D, Vector3
} from "three";

const cover = document.querySelector(".cover");
const canvas = cover.querySelector("canvas");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const portrait = matchMedia("(max-aspect-ratio: 1/1)");
const { cos, sin, PI, min, max, random } = Math;
const tau = 2 * PI;
const range = (count, fn) => Array.from({ length:count }, (_,i) => fn(i));
const lerp = (a, b, k) => a + (b - a) * k;

function summer(renderer) {
  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 1, 3500);
  const focal = 900;
  camera.position.z = focal;
  let w, h, unit, pointerX = 0, pointerY = 0, px = 0, py = 0, scroll = 0;
  let t = 0, frame = 0, previous = 0, visible = true;
  const aim = new Vector3();
  // Place objects in screen coordinates at different depths in a perspective frustum.
  function place(object, x, y, z, size) {
    const m = 1 - z / focal;
    object.position.set((x - .5) * w * m, (.5 - y) * h * m, z);
    object.scale.setScalar(size * unit * m);
  }

  const starWing = new Color(0x8cacdb);
  const gullMat = new MeshBasicMaterial({color:0x1d4162,side:DoubleSide});
  function gull(i) {
    const root = new Group();
    const shape = new BufferGeometry();
    // Two tapered wings with elbow joints, a short body and a swept forked tail.
    const points = new Float32BufferAttribute(new Float32Array(18*3),3);
    shape.setAttribute("position",points);
    const faces = [12,13,14,13,14,15,13,15,16,14,15,17];
    for (const n of [0,6]) faces.push(n,n+1,n+2, n+2,n+1,n+3, n+2,n+3,n+4, n+4,n+3,n+5);
    shape.setIndex(faces);
    points.setXYZ(12,0,.55,5);
    points.setXYZ(13,-.95,.3,0);
    points.setXYZ(14,.95,.3,0);
    points.setXYZ(15,0,.15,-5);
    points.setXYZ(16,-1.9,.6,-7);
    points.setXYZ(17,1.9,.6,-7);
    const body = new Mesh(shape,gullMat);
    body.frustumCulled = false;
    root.add(body);
    scene.add(root);
    const offset = i * 3.962;
    return function fly(u) {
      const a = sin(4.6*t + .16*i*t + offset);
      const glide = (.5+.5*sin(1.65*t+offset))**3;
      const elbow = .38 + glide*.6*a;
      const tip = elbow - .45 + glide * .46 * sin(4.6*t + .16*i*t + offset - 1.1);
      for (const dir of [-1,1]) {
        const b = dir < 0 ? 0 : 6;
        const x = 6*dir*cos(elbow), y = 6*sin(elbow);
        const dx = dir * cos(tip), dy = sin(tip);
        points.setXYZ(b,0,.45,1.7);
        points.setXYZ(b+1,0,-.4,-1.1);
        points.setXYZ(b+2,x,y+.5,1.2);
        points.setXYZ(b+3,x,y-.35,-1.1);
        points.setXYZ(b+4,x+4*dx,y+4*dy,-.15);
        points.setXYZ(b+5,x+9*dx,y+9*dy,-3.5);
      }
      points.needsUpdate = true;
      const s = (u-.09) * 1.5;
      const lift = .045*sin(tau*u+offset*.035) + .012*sin(t*1.2+offset);
      const x = s - i * (portrait.matches?.048:.033) + .02*sin(offset);
      const y = (portrait.matches?.456:.224) + lift + .031*sin(offset+1.7) - .03*scroll;
      place(root, x+px*.004,y+py*.007,-370-i*148,(1-.055*i)*(1.18+.16*sin(u*tau)));
      root.rotation.set(.28+.15*cos(offset), .57+.23*sin(t*.8+offset), .16*sin(t+offset)+.07);
    };
  }
  const birds = range(7, gull);

  // The crease and the asymmetric curled tip keep the leaves legible edge-on.
  const blade = new BufferGeometry();
  const vertices=[], faces=[], shades=[];
  for (let i=0; i<9; i++) {
    const v=i/8, span=Math.pow(sin(PI*v),.8);
    for (const s of [-1,0,1]) {
      vertices.push(26*(v-.5), s*5*span+3*v*v, 4*v*v-2*span+(s===0?0:2.2*span));
      const light = s === 0 ? .93 : s < 0 ? .49 : .82;
      shades.push(light,.98*light,light*.86);
    }
    const b=i*3;
    if(i) faces.push(b-3,b,b-2,b-2,b,b+1,b-2,b+1,b-1,b-1,b+1,b+2);
  }
  blade.setAttribute("position",new Float32BufferAttribute(vertices,3));
  blade.setAttribute("color",new Float32BufferAttribute(shades,3));
  blade.setIndex(faces);
  const leafMat = new MeshBasicMaterial({side:DoubleSide,vertexColors:true});
  const leaves = new InstancedMesh(blade,leafMat,32);
  leaves.frustumCulled = false;
  scene.add(leaves);
  const node=new Object3D();
  const greens=[0xb7dd41,0x83c634,0xddee75,0x70b944,0xf7e891].map(c=>new Color(c));
  const amber = new Color(0xffad3f), blue = new Color(0x47805e);
  const bits=range(32,i=>({
    x:random(),y:random(),v:random(),z:random(),phase:random()*tau,
    burst:i>=18, born:-99, tint:greens[i%greens.length]
  }));
  let next=0;
  function scatter(e) {
    if (calm.matches || e.target.closest("a,button")) return;
    const box=canvas.getBoundingClientRect();
    for(let i=0;i<7;i++) {
      const bit=bits[18+next++%14];
      bit.x=(e.clientX-box.x)/box.width;
      bit.y=(e.clientY-box.y)/box.height;
      bit.born=t;
      bit.phase=tau*i/7;
    }
  }
  cover.addEventListener("pointerdown",scatter,{passive:true});
  const tint = new Color();
  function wind(dusk,night) {
    let index=0;
    for (const a of bits) {
      const {phase:p,z,v}=a;
      const age=t-a.born;
      if (a.burst && age>2) continue;
      let x,y,k;
      if(a.burst) {
        const d = 1-Math.exp(-3*age);
        x = a.x+cos(p)*.11*d*h/w-age*.038;
        y = a.y+sin(p)*.113*d+age*age*.04;
        k = sin(age*PI*.5)*(.4+v*.35);
      } else {
        const progress=(a.x+t*(.039+v*.032))%1;
        x = 1.16-1.32*progress+.044*sin(t*.78+p);
        y = ((a.y + progress*.5+.2)%1.24) - .12 + .044*sin(t*1.24+p);
        k = .28 + z*z*1.13;
      }
      const parallax=.012+.055*z;
      place(node,x-px*parallax,y-py*parallax-scroll*z*.21,30+z*485,k);
      node.rotation.set(t*(1+v)+p, sin(p+t*.62)*1.04, p+cos(t*.83+p)*.97);
      node.updateMatrix();
      leaves.setMatrixAt(index,node.matrix);
      leaves.setColorAt(index,tint.copy(a.tint).lerp(amber,dusk*.95).lerp(blue,night));
      index++;
    }
    leaves.count=index;
    leaves.instanceMatrix.needsUpdate=true;
    leaves.instanceColor.needsUpdate=true;
  }

  // Reflected highlights and fireflies share a single point-sprite draw call.
  const sparks = new BufferGeometry();
  const count=330;
  const seed = range(count,()=>[random(),random(),random(),random()]).flat();
  sparks.setAttribute("position",new Float32BufferAttribute(new Float32Array(count*3),3));
  sparks.setAttribute("seed",new Float32BufferAttribute(seed,4));
  const uniforms={uTime:{value:0},uDark:{value:0},uDusk:{value:0},uScale:{value:1},
    lake:{value:[0,0,0,0]},size:{value:[1,1]},tall:{value:0}};
  const lightMat = new ShaderMaterial({
    uniforms, transparent:true,depthTest:false,depthWrite:false,
    vertexShader: `
      uniform float uTime, uDark, uScale, tall, uDusk;
      uniform vec4 lake;
      uniform vec2 size;
      attribute vec4 seed;
      varying vec3 glow;
      varying float kind;
      void main(){
        vec2 p=seed.xy;
        float tick=uTime*(1.2+seed.z*1.8)+seed.w*42.;
        float pulse=sin(tick)*.5+.5;
        kind=step(.78,seed.w);
        if(kind<.5) {
          p.x=(p.x-.5)*(.245-.14*p.y)+.008*cos(tick)+mix(.558,.54,uDusk);
          p.y=mix(.614,.673,tall)+p.y*mix(.139,.065,tall);
          p=lake.xy+lake.zw*p;
          gl_PointSize=(4.+pow(seed.z,6.)*18.)*uScale;
          glow=vec3(1.,.95,.77)*(.12+pow(pulse,4.));
        }else{
          p.y=.78+.22*p.y+.045*cos(tick*.43);
          p.x+=.04*sin(tick*.28);
          gl_PointSize=uScale*(5.+seed.z*21.);
          glow=vec3(1.,.83,.36)*pulse*(.05+uDark+uDusk*.55);
        }
        gl_Position=vec4((p-.5)*vec2(2.,-2.),0.,1.);
      }`,
    fragmentShader: `
      varying vec3 glow;
      varying float kind;
      void main(){
        vec2 p=abs(gl_PointCoord-.5)*2.;
        float ray=max(0.,1.-length(p*vec2(1.,7.)));
        float core=pow(max(0.,1.-length(p)),3.);
        float brightness=mix(ray*ray+.24*core,core,kind);
        gl_FragColor=vec4(glow/max(.001,glow.r),brightness*min(1.,glow.r));
      }`
  });
  const light = new Points(sparks,lightMat);
  light.frustumCulled=false;
  scene.add(light);

  function fit() {
    w=canvas.clientWidth; h=canvas.clientHeight;
    unit=max(.64,min(1.45,w/1130,h/665));
    const density=min(devicePixelRatio||1,1.7,2112/w);
    renderer.setPixelRatio(density);
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.fov=360/PI*Math.atan(h/(2*focal));
    camera.updateProjectionMatrix();
    const tall=portrait.matches;
    const ratio=tall?941/1672:1672/941;
    const sx=max(1,h*ratio/w),sy=max(1,w/ratio/h);
    uniforms.lake.value=[(1-sx)*(tall?.62:.64),(1-sy)*(tall?.8:.52),sx,sy];
    uniforms.tall.value=tall?1:0;
    uniforms.uScale.value=unit*density;
  }
  function update(time) {
    frame=0;
    const step=min(.06,(time-previous)*.001);
    if(step<.021){frame=requestAnimationFrame(update);return;}
    previous=time;t+=step;
    px=lerp(px,pointerX,step*3);py=lerp(py,pointerY,step*3);
    scroll=window.scrollY/h;
    const state=cover.dataset.light;
    const night=uniforms.uDark.value=lerp(uniforms.uDark.value,Number(state==="night"),step*3.4);
    const dusk=uniforms.uDusk.value=lerp(uniforms.uDusk.value,Number(state==="dusk"),step*3.4);
    uniforms.uTime.value=t;
    wind(dusk,night);
    const flight=(.475+t*.039)%1;
    gullMat.color.set(0x153656).lerp(starWing,night);
    for (const fly of birds) fly(flight);
    aim.set(px*12,-py*9,focal);
    camera.position.copy(aim);
    renderer.render(scene,camera);
    frame=requestAnimationFrame(update);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && !calm.matches && !renderer.getContext().isContextLost()){
      previous=performance.now();
      frame=requestAnimationFrame(update);
    }
  }
  cover.addEventListener("pointermove",e=>{
    const rect=cover.getBoundingClientRect();
    pointerX=(e.clientX-rect.left)/w-.5;
    pointerY=(e.clientY-rect.top)/h-.5;
  },{passive:true});
  cover.addEventListener("pointerleave",()=>{pointerX=pointerY=0;});
  new ResizeObserver(fit).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(cover);
  document.addEventListener("visibilitychange",sync);
  calm.addEventListener("change",sync);
  canvas.addEventListener("webglcontextlost",sync);
  canvas.addEventListener("webglcontextrestored",sync);
  fit();
  sync();
}

try {
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"low-power"});
  if(gl) summer(new WebGLRenderer({canvas, context:gl,alpha:true,antialias:true}));
} catch(error) {
  canvas.hidden=true;
  console.warn("夏日风景已切换为轻量模式",error);
}
