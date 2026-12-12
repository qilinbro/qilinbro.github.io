// The last spread is composed in the actual page space. Landscape and portrait
// use the same drawing, with the sun, shoreline and boat re-positioned independently.
(() => {
  "use strict";
  const canvas = document.querySelector("canvas[data-animated-background]");
  const lake = canvas?.getContext("2d", { alpha: false });
  if (!lake) return;
  const album = canvas.closest(".album");
  const section = canvas.closest(".afterword");
  const portrait = matchMedia("(max-width: 710px)");
  const landscape = document.createElement("canvas");
  const bank = document.createElement("canvas");
  const sky = landscape.getContext("2d");
  const shore = bank.getContext("2d");
  const {sin, cos, PI, pow, floor, abs, min, max} = Math;
  const tau = PI * 2;
  let w, h, unit, horizon, sun, seed, depth, ripples, stars, swells, lights, haze;
  let visible = false, frame = 0, previous = 0, elapsed = 0, dirty = true;
  const touches = [];

  // Keep the same contours as the viewport changes.
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function gradient(ctx, from, to, stops) {
    const blend = ctx.createLinearGradient(0, from, 0, to);
    for (const [at, colour] of stops) blend.addColorStop(at, colour);
    return blend;
  }

  function glow(ctx, x, y, rx, ry, color) {
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, color);
    light.addColorStop(1, color.slice(0, 7) + "00");
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    ctx.fillStyle = light;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  function line(ctx, color, weight, x, y, endX, endY) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }

  // Fractal subdivision creates a continuous mountain silhouette down to the treeline.
  function ridge(points, jitter, left, right) {
    if (right <= left + 1) return;
    const middle = (left + right) >> 1;
    points[middle] = (points[left] + points[right]) * .5 + (random() - .5) * jitter;
    ridge(points, jitter * .57, left, middle);
    ridge(points, jitter * .57, middle, right);
  }

  function mountains() {
    const layers = [
      ["#c68183","#f9b18e",.065,.18,0],
      ["#935e71","#d99284",.12,.12,.001],
      ["#56536a","#a67a81",.19,.079,.004],
      ["#333f57","#665c70",.275,.04,.011],
      ["#162c40","#333e53",.36,-.002,.025],
      ["#0a1c2b","#132739",.23,-.044,.061]
    ];
    const center = portrait.matches ? .31 : .54;
    for (const [i,[top,bottom,slope,base,tree]] of layers.entries()) {
      const offsets = new Float32Array(w + 1);
      ridge(offsets, .153 * horizon, 0, w);
      const mountain = gradient(sky,horizon * .54,horizon,[[0,top],[1,bottom]]);
      sky.fillStyle = mountain;
      sky.beginPath();
      sky.moveTo(0,horizon);
      for (let x = 0; x <= w; x++) {
        const u = x/w;
        const side = u < center ? (center - u) / center : (u - center) / (1 - center);
        const wave = sin(11*u + 4*i) * .16 + cos(20*u + 4*i) * .1;
        const relief = max(0, side + wave);
        const elevation = base + slope * relief + offsets[x] * (.12 + side * .88) / horizon;
        const y = horizon - elevation * horizon;
        offsets[x] = y;
        sky.lineTo(x,y);
      }
      sky.lineTo(w,horizon);
      sky.fill();
      if (!tree) continue;
      sky.beginPath();
      for (let x = 0; x < w; x += 1 + floor(random() * tree * horizon * .18)) {
        const y = offsets[x] + 2;
        const height = (tree * horizon + 1) * (.18 + random() ** 2 * .95);
        if (y > horizon || height < 1) continue;
        sky.moveTo(x,y-height);
        for (let k = 1; k <= 5; k++) {
          const b = k*height/5;
          sky.lineTo(x - b * (.13 + random() * .12),y-height+b);
          sky.lineTo(x - b * .08,y-height+b*.84);
        }
        sky.lineTo(x + height * .19,y+1);
        sky.lineTo(x,y-height);
      }
      sky.fill();
      if (i < 4) glow(sky, sun.x, horizon, w*.32, horizon*.23,"#ffc2894a");
    }
    // A few lights on the distant shore, with their reflections crossing the waterline.
    for (let i = 0; i < 28; i++) {
      const x = (random() < .58 ? .08+random()*.13 : .81+random()*.17)*w;
      sky.fillStyle = random() < .45 ? "#ffd09c" : "#ffab6899";
      sky.fillRect(x,horizon - 2 - random()*3*unit, 1.7*unit, 1.2*unit);
      glow(sky, x,horizon - 2,7*unit,3*unit,"#fe945362");
    }
  }

  function paintLand() {
    sky.fillStyle = gradient(sky,0,horizon, [
      [0,"#0d1c36"],[.24,"#283e63"],[.5,"#866988"],[.7,"#df887c"],[.9,"#ffb375"],[1,"#ffcf8d"]
    ]);
    sky.fillRect(0,0,w,horizon);
    const {x,y,r} = sun;
    glow(sky, x,y,r*6,r*4.6,"#ff996fda");
    glow(sky, x,y,r*2.3,r*2.3,"#ffda84e8");
    sky.beginPath();
    sky.arc(x,y,r,0,tau);
    sky.fillStyle = gradient(sky,y-r,y+r,[[0,"#fffbdc"], [1,"#ffdc9a"]]);
    sky.fill();
    // Wind-swept clouds lit along the lower edge.
    for (let i = 0; i < 21; i++) {
      const cx = random()*w, cy = (.2 + random()*.6)*horizon;
      const length = (.12+random()*.37)*w;
      const heft = (.008+.022*random())*horizon;
      for (let j = 0; j < 15; j++) {
        const d = random()-.5;
        const my = cy + d*heft + heft*random();
        glow(sky,cx+d*length,my,length*(.11+random()*.34),heft*random()+.5,
          j < 12 ? "#41295009" : "#ffb08c22");
      }
    }
    mountains();
    shore.fillStyle = "#081925";
    for (const edge of [0,1]) {
      shore.save();
      shore.translate(w*edge,h);
      if (edge) shore.scale(-1,1);
      const size = min(w*.29,h*.52);
      shore.beginPath();
      shore.moveTo(-1,0);
      shore.lineTo(-1,-size*.24);
      shore.quadraticCurveTo(size*.38, -size*.175,size,0);
      shore.fill();
      for (let i = 0; i < 190; i++) {
        const x = size*random()*.92, t = 1 - x/size;
        const y = -size*.22*t;
        const rise = t*(random()**2 * .4+.04)*size;
        const lean = rise * (random() - .34);
        shore.beginPath();
        shore.moveTo(x,y+4);
        shore.quadraticCurveTo(x+lean*.1,y-rise*.7,x+lean,y-rise);
        shore.quadraticCurveTo(x+lean*.14,y-rise*.7,x+rise*.032,y+4);
        shore.fill();
      }
      shore.restore();
    }
  }

  function compose() {
    dirty = false;
    const ratio = min(devicePixelRatio || 1, 1.8, 1920 / section.clientWidth, 1600 / section.clientHeight);
    w = canvas.width = max(1,Math.round(section.clientWidth * ratio));
    h = canvas.height = max(1,Math.round(section.clientHeight * ratio));
    unit = min(h / 780, w / 620);
    horizon = floor(h * (portrait.matches ? .474 : .551));
    depth = h - horizon;
    sun = {
      x: w * (portrait.matches ? .201 : .542),
      y: horizon * (portrait.matches ? .671 : .677),
      r: min(w * (portrait.matches ? .058 : .043), h * .044)
    };
    landscape.width = bank.width = w;
    landscape.height = horizon;
    bank.height = h;
    seed = 198921;
    paintLand();
    haze = gradient(lake,horizon,h,[[0,"#1a2f4930"], [.23,"#10234666"],[.7,"#0c2138ad"],[1,"#081523ec"]]);
    stars = Array.from({length:132}, () => [random()*w,random()*.48*horizon,random()**3,random()*tau]);
    swells = Array.from({length: floor(420*w/h)}, () => {
      const d = random()**1.5;
      return [w*random(), d, (2+42*d*random())*unit, random()*tau];
    });
    ripples = Array.from({length: 275}, () => [random()**1.8,random()-.5,random()*tau,random()]);
    lights = Array.from({length:32}, () => [random()*w, h*(.76+.24*random()), random()*tau]);
  }

  function water(t) {
    // The reflected landscape is sampled in narrow bands. Nearby waves have
    // both longer wavelengths and larger vertical displacement than distant ones.
    const step = max(1,floor(depth/215));
    for (let y = 0; y < depth; y += step) {
      const p = y/depth, q = y/unit;
      const wave = sin(q*.45-t*2.6) + sin(q*.23+t*1.7) + sin(q*.94+t*1.8)*.46;
      const v = min(horizon - 1, max(0, horizon*(1-p*.91)+wave*(1+9*p)*unit));
      const u = wave * (1+p*8)*unit;
      lake.drawImage(landscape,0,v,w,1,-24*unit + u,horizon+y,w+48*unit,step);
    }
    lake.fillStyle = haze;
    lake.fillRect(0,horizon,w,depth);
    const {x,r} = sun;
    glow(lake,x,horizon,r*3,r*2,"#ffad7688");
    for (const [x,d,size,phase] of swells) {
      const light = sin(phase+t*1.7);
      lake.fillStyle = light > 0 ? "#c4d8eb" : "#020d28";
      lake.globalAlpha = .035+.105 * abs(light);
      lake.fillRect(x+size*.3*sin(t+phase),horizon + d*depth, size, (d+1)*unit);
    }
    for (const [d, offset, phase, scale] of ripples) {
      const k = .5+.5*cos(phase+t*(1.7+scale*1.4));
      const px = x + (offset + .12*sin(phase+t*.84))*r*(1.45+3.4*d);
      lake.globalAlpha = k*k*(.27+.69*(1-d));
      lake.fillStyle = scale > .35 ? "#ffd28b" : "#ffad72";
      lake.fillRect(px,horizon+d*depth*.85,(.04+scale*.61)*r*k,(1.1+d*1.6)*unit);
    }
    lake.globalAlpha = 1;
  }

  function boat(t) {
    const narrow = portrait.matches;
    const x = w * ((narrow ? .798 : .522) + (narrow ? .031 : .045) * sin(t*.182));
    const y = h * (narrow ? .766 : .739) + unit * 1.5 * sin(t*1.75);
    const size = min(w*(narrow ? .187 : .102),h*.155) / 120;
    lake.save();
    lake.translate(x,y);
    lake.scale(size,size);
    // Hull shadow, wake and lantern reflections.
    glow(lake,0,1,85,8,"#000c25d9");
    for (let i = 0; i < 8; i++) {
      const d = (i+t*1.34)%8;
      lake.globalAlpha = (1-d/8)*.35;
      lake.strokeStyle="#faab79";
      lake.beginPath();
      lake.ellipse(0,1,55+d*5,2+d*.95,0,0,PI);
      lake.stroke();
    }
    lake.globalAlpha=1;
    glow(lake,1,7,27,39,"#ff863973");
    for (let i = 0; i < 24; i++) {
      const n = (sin(i*47.4+t*2.4)+1)*.5;
      lake.globalAlpha = (.2+.74*n)*(1-i/24);
      lake.fillStyle = "#ffbd68";
      lake.fillRect(5*sin(i*83+t*1.7)-13*n,4+i*1.65,25*n,1.16);
      lake.fillRect(43+6*cos(i*4+t)-5*n,4+i*.95,9*n,1.2);
    }
    lake.globalAlpha = 1;
    lake.rotate(.019*sin(t*1.95));
    lake.fillStyle = "#111728";
    lake.beginPath();
    lake.moveTo(-61,-13);
    lake.quadraticCurveTo(0,-3,61,-14);
    lake.lineTo(50,-3);
    lake.quadraticCurveTo(23,3,-44,0);
    lake.closePath();
    lake.fill();
    line(lake,"#cb7355",1,-47,-7,48,-9);
    lake.fillRect(-21,-24,44,17);
    lake.fillStyle = "#ffc476";
    lake.fillRect(-18,-22,37,12);
    for (let i=-17;i<21;i+=8.5) line(lake,"#783b35",1.6,i,-22,i,-9);
    line(lake,"#7e4641",1,-20,-19,20,-19);
    lake.fillStyle = "#121627";
    lake.beginPath();
    lake.moveTo(-31,-23); lake.lineTo(-24,-24);
    lake.quadraticCurveTo(-17,-34,-11,-33); lake.lineTo(18,-33);
    lake.quadraticCurveTo(22,-32,25,-26); lake.lineTo(31,-23);
    lake.closePath();
    lake.fill();
    line(lake,"#e48a5a",1.4,-16,-33,18,-33);
    line(lake,"#141a29",2,35,-9,35,-31);
    line(lake,"#141a29",2,33,-31,46,-31);
    line(lake,"#251827",1,44,-31,44,-24);
    lake.fillStyle = "#ffda84";
    lake.fillRect(41.4,-25,5.2,7.5);
    glow(lake,44,-21,23,23,"#ff872bc7");
    glow(lake,0,-16,32+sin(t*2),25,"#ff974788");
    lake.restore();
  }

  function skyLife(t) {
    for (const [x,y,size,phase] of stars) {
      lake.globalAlpha = (.6 + .35*sin(t*1.4+phase))*size;
      lake.fillStyle = "#fff2d9";
      const radius = .68 + 1.23*size*unit;
      lake.fillRect(x,y,radius,radius);
    }
    lake.globalAlpha = 1;
    for (let i=0; i<4; i++) {
      const phase = t*.094 + i*1.27;
      const cx = w * (.5 + .68*sin(phase));
      const y = sun.y + (i-2)*sun.r*.53;
      glow(lake,cx,y,w*.26,3.1*unit,"#f2b0a99c");
      glow(lake,cx-w*.08,y+6*unit,w*.13,1.5*unit,"#ffc2a480");
    }
    // The flock crosses in front of the light, banking on a shallow arc.
    const arc = (t*.032 + (portrait.matches ? .28 : .57)) % 1;
    for (let i=0; i<6; i++) {
      const phase = i*2.4+t*(3.8+i*.16);
      const x = (arc*1.38-.2)*w + (i-2.5)*22*unit;
      const y = (.52+.073*sin(arc*tau+1.8)+.014*cos(t*.85+i))*horizon - abs(i-3)*6*unit;
      const wing = 2.5*sin(phase)*(cos(phase*.22)*.45+.55) - 1.65;
      lake.save();
      lake.translate(x,y);
      const k = (.64+.34*abs(cos(i)))*unit;
      lake.scale(k,k);
      lake.fillStyle="#262136";
      lake.beginPath();
      lake.moveTo(-9,wing-1);
      lake.quadraticCurveTo(-4,wing-2,0,-.7);
      lake.quadraticCurveTo(5,wing-3,9,wing);
      lake.quadraticCurveTo(4,wing-1,0,1.5);
      lake.quadraticCurveTo(-4,wing,-9,wing-1);
      lake.fill();
      lake.restore();
    }
  }

  function paint() {
    const t = elapsed;
    lake.drawImage(landscape,0,0);
    skyLife(t);
    water(t);
    boat(t);
    for (const touch of touches) {
      const d = (t-touch.t)/2.25;
      if (d > 1) continue;
      for (let i=0; i<3; i++) {
        const r = (d*92-i*12)*unit;
        if (r <= 0) continue;
        lake.globalAlpha = .58*(1-d)**2;
        lake.beginPath();
        lake.strokeStyle = "#ffdea9";
        lake.lineWidth = 1.2*unit;
        lake.ellipse(touch.x,touch.y,r,r*.23,0,0,tau);
        lake.stroke();
      }
    }
    lake.globalAlpha = 1;
    lake.drawImage(bank,0,0);
    for (const [px,py,phase] of lights) {
      const x = px+17*unit*sin(phase+t*.46);
      const y = py+11*unit*cos(t*.56+phase*3);
      lake.globalAlpha = .69*pow(.5+.5*sin(phase+t*1.22),2);
      glow(lake,x,y,8*unit,8*unit,"#ffb3509e");
      lake.fillStyle = "#ffd899";
      lake.fillRect(x-unit,y-unit,2*unit,2*unit);
    }
    lake.globalAlpha = 1;
  }

  function running() {
    return visible && !document.hidden && !album.hasAttribute("data-paper-paused");
  }
  function step(now) {
    if (!running()) { frame = 0; return; }
    if (now-previous >= 32) {
      elapsed += min(.08, (now-previous)*.001);
      previous = now;
      paint();
    }
    frame = requestAnimationFrame(step);
  }
  function sync() {
    if (visible && dirty) {
      compose();
      paint();
    }
    if (running()) {
      if (!frame) {
        previous = performance.now();
        frame = requestAnimationFrame(step);
      }
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  // Touch the water to leave a small wake. The controls retain normal gestures.
  function ripple(event) {
    if (!running() || event.target.closest("button,a,figure")) return;
    if (event.type === "pointermove" && (event.pointerType !== "mouse" || elapsed - touches.at(-1)?.t < .39)) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * w / rect.width;
    const y = (event.clientY - rect.top) * h / rect.height;
    if (y <= horizon + unit*19) return;
    touches.push({x,y,t:elapsed});
    if (touches.length > 6) touches.shift();
  }
  section.addEventListener("pointerdown", ripple, {passive:true});
  section.addEventListener("pointermove", ripple, {passive:true});
  document.addEventListener("visibilitychange", sync);
  new MutationObserver(sync).observe(album, {attributes:true, attributeFilter:["data-paper-paused"]});
  new ResizeObserver(() => { dirty = true; touches.length = 0; sync(); }).observe(section);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(section);
})();
