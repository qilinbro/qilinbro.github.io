/*
 * 沿途 · 等高线背景
 * 一张缓慢起伏的“山地等高线图”：低处泛湖蓝，高处泛暖杏色，
 * 几粒光点沿着等高线行走（沿途有光），鼠标像一盏头灯照亮附近的山脊线。
 * 滚动时地图以视差缓慢移动，像在地图上向山而行。
 */
(() => {
  "use strict";

  const themes = {
    paper: {
      fill: "#f1eee5",
      line: "rgba(35, 64, 56, 0.12)",
      index: "rgba(35, 64, 56, 0.22)",
      light: [145, 72, 51],
      glow: [231, 185, 111],
      trail: [176, 98, 58],
      low: [95, 171, 169, 0.2],
      high: [231, 185, 111, 0.24],
      parallax: 0.32,
    },
    night: {
      fill: null,
      line: "rgba(246, 237, 218, 0.07)",
      index: "rgba(246, 237, 218, 0.13)",
      light: [232, 182, 154],
      glow: [198, 137, 73],
      trail: [248, 214, 164],
      low: [62, 147, 157, 0.16],
      high: [198, 137, 73, 0.12],
      parallax: 0.18,
    },
  };

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = { x: 0, y: 0, present: false };
  const scenes = [];
  let frame = 0;

  /* ---------- 3D simplex noise (Stefan Gustavson, public domain) ---------- */
  const perm = new Uint8Array(512);
  const permMod12 = new Uint8Array(512);
  (() => {
    let seed = 20261002;
    const p = new Uint8Array(256).map((_, i) => i);
    for (let i = 255; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [p[i], p[j]] = [p[j], p[i]];
    }
    for (let i = 0; i < 512; i++) {
      perm[i] = p[i & 255];
      permMod12[i] = perm[i] % 12;
    }
  })();
  const grad3 = new Float32Array([1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1]);
  const F3 = 1 / 3;
  const G3 = 1 / 6;

  function noise3(x, y, z) {
    const s = (x + y + z) * F3;
    const i = Math.floor(x + s);
    const j = Math.floor(y + s);
    const k = Math.floor(z + s);
    const t = (i + j + k) * G3;
    const x0 = x - i + t;
    const y0 = y - j + t;
    const z0 = z - k + t;
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) {
      if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
      else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
    } else if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
    else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
    else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
    const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
    const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
    const ii = i & 255, jj = j & 255, kk = k & 255;
    let n = 0;
    let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
    if (t0 > 0) {
      const g = permMod12[ii + perm[jj + perm[kk]]] * 3;
      t0 *= t0;
      n += t0 * t0 * (grad3[g] * x0 + grad3[g + 1] * y0 + grad3[g + 2] * z0);
    }
    let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
    if (t1 > 0) {
      const g = permMod12[ii + i1 + perm[jj + j1 + perm[kk + k1]]] * 3;
      t1 *= t1;
      n += t1 * t1 * (grad3[g] * x1 + grad3[g + 1] * y1 + grad3[g + 2] * z1);
    }
    let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
    if (t2 > 0) {
      const g = permMod12[ii + i2 + perm[jj + j2 + perm[kk + k2]]] * 3;
      t2 *= t2;
      n += t2 * t2 * (grad3[g] * x2 + grad3[g + 1] * y2 + grad3[g + 2] * z2);
    }
    let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
    if (t3 > 0) {
      const g = permMod12[ii + 1 + perm[jj + 1 + perm[kk + 1]]] * 3;
      t3 *= t3;
      n += t3 * t3 * (grad3[g] * x3 + grad3[g + 1] * y3 + grad3[g + 2] * z3);
    }
    return 32 * n;
  }

  // 地形高度：大尺度山体 + 小尺度起伏，轻微扭曲让山脊更自然。
  const SCALE = 1 / 560;
  function elevation(x, y, z) {
    const nx = x * SCALE;
    const ny = y * SCALE;
    const warp = noise3(nx * 0.7 + 11.3, ny * 0.7 - 4.1, z * 0.6) * 0.45;
    return noise3(nx + warp, ny - warp, z) * 0.78
      + noise3(nx * 2.6 - 7.7, ny * 2.6 + 3.3, z * 1.4) * 0.22;
  }

  /* ---------- 场景 ---------- */
  for (const canvas of document.querySelectorAll("canvas[data-terrain]")) {
    const theme = themes[canvas.dataset.terrain];
    const context = canvas.getContext("2d");
    if (!theme || !context) continue;
    const wash = document.createElement("canvas");
    scenes.push({
      canvas,
      context,
      theme,
      wash,
      washContext: wash.getContext("2d"),
      fixed: getComputedStyle(canvas).position === "fixed",
      windows: [],
      visibleWindows: new Set(),
      visible: false,
      width: 0,
      height: 0,
      cell: 12,
      cols: 0,
      rows: 0,
      values: new Float32Array(0),
      lines: null,
      indexLines: null,
      builtAt: -1,
      builtOffset: NaN,
      time: Math.random() * 40,
      previousFrame: 0,
      light: { x: 0, y: 0, ready: false },
      walkers: [],
    });
  }
  if (!scenes.length) return;

  function makeWalker(scene, offset, initial) {
    return {
      x: Math.random() * scene.width,
      y: Math.random() * scene.height + offset,
      dir: Math.random() < 0.5 ? -1 : 1,
      speed: 14 + Math.random() * 16,
      age: initial ? Math.random() * 6 : 0,
      life: 9 + Math.random() * 9,
      size: 1 + Math.random() * 0.9,
      trail: [],
    };
  }

  function sizeScene(scene) {
    const { canvas, context } = scene;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2600000 / (width * height)));
    const pixelWidth = Math.max(1, Math.round(width * ratio));
    const pixelHeight = Math.max(1, Math.round(height * ratio));
    if (scene.width === width && scene.height === height && canvas.width === pixelWidth) return;

    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    scene.width = width;
    scene.height = height;
    scene.cell = width < 700 ? 15 : 12;
    scene.cols = Math.ceil(width / scene.cell) + 1;
    scene.rows = Math.ceil(height / scene.cell) + 2;
    scene.values = new Float32Array(scene.cols * scene.rows);
    scene.wash.width = scene.cols;
    scene.wash.height = scene.rows;
    scene.washImage = scene.washContext.createImageData(scene.cols, scene.rows);
    scene.builtAt = -1;
    const count = width < 700 ? 7 : width < 1100 ? 11 : 15;
    scene.walkers = Array.from({ length: count }, () => makeWalker(scene, offsetOf(scene), true));
    if (scene.visible) draw(scene, 0);
  }

  function offsetOf(scene) {
    return window.scrollY * scene.theme.parallax;
  }

  /* ---------- 等高线（marching squares） ---------- */
  const STEP = 0.105;

  function build(scene, offset) {
    const { cols, rows, cell, values, theme, washImage } = scene;
    const z = scene.time * 0.028;
    const startRow = Math.floor(offset / cell);
    const shift = startRow * cell - offset;
    scene.gridShift = shift;
    const data = washImage.data;
    const [lr, lg, lb, la] = theme.low;
    const [hr, hg, hb, ha] = theme.high;

    for (let j = 0; j < rows; j++) {
      const wy = (startRow + j) * cell;
      for (let i = 0; i < cols; i++) {
        const v = elevation(i * cell, wy, z);
        const index = j * cols + i;
        values[index] = v;
        const p = index * 4;
        if (v < 0) {
          const t = Math.min(1, -v / 0.62);
          data[p] = lr; data[p + 1] = lg; data[p + 2] = lb;
          data[p + 3] = t * t * la * 255;
        } else {
          const t = Math.min(1, v / 0.62);
          data[p] = hr; data[p + 1] = hg; data[p + 2] = hb;
          data[p + 3] = t * t * ha * 255;
        }
      }
    }
    scene.washContext.putImageData(washImage, 0, 0);

    const lines = new Path2D();
    const indexLines = new Path2D();
    for (let j = 0; j < rows - 1; j++) {
      const y0 = j * cell + shift;
      const y1 = y0 + cell;
      for (let i = 0; i < cols - 1; i++) {
        const k = j * cols + i;
        const a = values[k];
        const b = values[k + 1];
        const c = values[k + cols + 1];
        const d = values[k + cols];
        const min = Math.min(a, b, c, d);
        const max = Math.max(a, b, c, d);
        let level = Math.ceil(min / STEP);
        const last = Math.floor(max / STEP);
        if (level > last) continue;
        const x0 = i * cell;
        const x1 = x0 + cell;
        for (; level <= last; level++) {
          const L = level * STEP;
          const code = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
          if (code === 0 || code === 15) continue;
          const path = level % 5 === 0 ? indexLines : lines;
          const tx = x0 + cell * (L - a) / (b - a);
          const ry = y0 + cell * (L - b) / (c - b);
          const bx = x0 + cell * (L - d) / (c - d);
          const ly = y0 + cell * (L - a) / (d - a);
          switch (code) {
            case 1: case 14: path.moveTo(x0, ly); path.lineTo(bx, y1); break;
            case 2: case 13: path.moveTo(bx, y1); path.lineTo(x1, ry); break;
            case 3: case 12: path.moveTo(x0, ly); path.lineTo(x1, ry); break;
            case 4: case 11: path.moveTo(tx, y0); path.lineTo(x1, ry); break;
            case 6: case 9: path.moveTo(tx, y0); path.lineTo(bx, y1); break;
            case 7: case 8: path.moveTo(x0, ly); path.lineTo(tx, y0); break;
            case 5:
              path.moveTo(x0, ly); path.lineTo(tx, y0);
              path.moveTo(bx, y1); path.lineTo(x1, ry);
              break;
            case 10:
              path.moveTo(tx, y0); path.lineTo(x1, ry);
              path.moveTo(x0, ly); path.lineTo(bx, y1);
              break;
          }
        }
      }
    }
    scene.lines = lines;
    scene.indexLines = indexLines;
    scene.builtAt = scene.time;
    scene.builtOffset = offset;
  }

  /* ---------- 光点：沿等高线行走 ---------- */
  function stepWalkers(scene, seconds, offset) {
    const z = scene.time * 0.028;
    const e = 2;
    for (let n = 0; n < scene.walkers.length; n++) {
      let w = scene.walkers[n];
      w.age += seconds;
      const sy = w.y - offset;
      if (w.age > w.life || sy < -40 || sy > scene.height + 40 || w.x < -40 || w.x > scene.width + 40) {
        w = scene.walkers[n] = makeWalker(scene, offset, false);
      }
      const gx = elevation(w.x + e, w.y, z) - elevation(w.x - e, w.y, z);
      const gy = elevation(w.x, w.y + e, z) - elevation(w.x, w.y - e, z);
      const length = Math.hypot(gx, gy) || 1;
      // 沿梯度的垂直方向前进 = 贴着等高线走
      w.x += (-gy / length) * w.dir * w.speed * seconds;
      w.y += (gx / length) * w.dir * w.speed * seconds;
      const tail = w.trail.length;
      if (!tail || Math.hypot(w.x - w.trail[tail - 2], w.y - w.trail[tail - 1]) > 3) {
        w.trail.push(w.x, w.y);
        if (w.trail.length > 56) w.trail.splice(0, 2);
      } else {
        w.trail[tail - 2] = w.x;
        w.trail[tail - 1] = w.y;
      }
    }
  }

  function drawWalkers(scene, offset) {
    const { context } = scene;
    const [r, g, b] = scene.theme.trail;
    context.lineCap = "round";
    for (const w of scene.walkers) {
      const fade = Math.min(1, w.age / 1.6, (w.life - w.age) / 2.2);
      if (fade <= 0 || w.trail.length < 4) continue;
      const points = w.trail;
      const count = points.length / 2;
      for (let p = 1; p < count; p++) {
        const alpha = (p / count) * 0.5 * fade;
        context.strokeStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
        context.lineWidth = w.size * (0.4 + 0.6 * p / count);
        context.beginPath();
        context.moveTo(points[p * 2 - 2], points[p * 2 - 1] - offset);
        context.lineTo(points[p * 2], points[p * 2 + 1] - offset);
        context.stroke();
      }
      const hx = points[points.length - 2];
      const hy = points[points.length - 1] - offset;
      context.fillStyle = `rgba(${r},${g},${b},${(0.16 * fade).toFixed(3)})`;
      context.beginPath();
      context.arc(hx, hy, w.size * 4.2, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = `rgba(${r},${g},${b},${(0.85 * fade).toFixed(3)})`;
      context.beginPath();
      context.arc(hx, hy, w.size * 1.15, 0, Math.PI * 2);
      context.fill();
    }
  }

  /* ---------- 绘制 ---------- */
  function updateLight(scene, seconds) {
    const { light, width, height, canvas } = scene;
    let tx;
    let ty;
    let bounds = null;
    if (pointer.present) bounds = canvas.getBoundingClientRect();
    if (bounds && pointer.x >= bounds.left && pointer.x <= bounds.right
      && pointer.y >= bounds.top && pointer.y <= bounds.bottom) {
      tx = (pointer.x - bounds.left) * width / bounds.width;
      ty = (pointer.y - bounds.top) * height / bounds.height;
    } else {
      // 没有鼠标时，光像日影一样缓慢游移
      const t = scene.time;
      tx = width * (0.5 + 0.36 * Math.sin(t * 0.071) + 0.08 * Math.sin(t * 0.23));
      ty = height * (0.46 + 0.3 * Math.sin(t * 0.053 + 1.7));
    }
    if (!light.ready || !seconds) {
      light.x = tx; light.y = ty; light.ready = true;
    } else {
      const k = 1 - Math.pow(0.0025, seconds);
      light.x += (tx - light.x) * k;
      light.y += (ty - light.y) * k;
    }
  }

  function draw(scene, seconds) {
    const { context, theme, width, height } = scene;
    if (!width || !height) return;
    const animate = !reducedMotion.matches && !paused(scene);
    const offset = offsetOf(scene);

    if (scene.builtAt < 0 || offset !== scene.builtOffset || (animate && scene.time - scene.builtAt > 1 / 20)) {
      build(scene, offset);
    }
    updateLight(scene, animate ? seconds : 0);

    if (theme.fill) {
      context.fillStyle = theme.fill;
      context.fillRect(0, 0, width, height);
    } else {
      context.clearRect(0, 0, width, height);
    }

    // 湖蓝 / 暖杏的地势色
    context.imageSmoothingEnabled = true;
    const half = scene.cell / 2;
    context.drawImage(scene.wash, -half, scene.gridShift - half, scene.cols * scene.cell, scene.rows * scene.cell);

    // 光晕
    const { x: lx, y: ly } = scene.light;
    const radius = Math.max(220, Math.min(460, width * 0.3));
    const [gr, gg, gb] = theme.glow;
    const glow = context.createRadialGradient(lx, ly, 0, lx, ly, radius * 1.25);
    glow.addColorStop(0, `rgba(${gr},${gg},${gb},0.2)`);
    glow.addColorStop(1, `rgba(${gr},${gg},${gb},0)`);
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    // 等高线
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = 0.8;
    context.strokeStyle = theme.line;
    context.stroke(scene.lines);
    context.lineWidth = 1.25;
    context.strokeStyle = theme.index;
    context.stroke(scene.indexLines);

    // 被光照亮的山脊线
    const [r, g, b] = theme.light;
    const beam = context.createRadialGradient(lx, ly, 0, lx, ly, radius);
    beam.addColorStop(0, `rgba(${r},${g},${b},0.62)`);
    beam.addColorStop(0.45, `rgba(${r},${g},${b},0.24)`);
    beam.addColorStop(1, `rgba(${r},${g},${b},0)`);
    context.strokeStyle = beam;
    context.lineWidth = 1;
    context.stroke(scene.lines);
    context.lineWidth = 1.6;
    context.stroke(scene.indexLines);

    if (animate) {
      if (seconds) stepWalkers(scene, seconds, offset);
      drawWalkers(scene, offset);
    }
  }

  /* ---------- 调度 ---------- */
  const album = document.querySelector(".album");
  function paused(scene) {
    return scene.fixed && album?.hasAttribute("data-paper-paused");
  }

  function update(timestamp) {
    frame = 0;
    if (document.hidden) return;
    for (const scene of scenes) {
      if (!scene.visible) continue;
      const elapsed = scene.previousFrame ? timestamp - scene.previousFrame : 16.7;
      if (scene.width < 700 && scene.previousFrame && elapsed < 30) continue;
      scene.previousFrame = timestamp;
      const seconds = Math.min(elapsed, 50) / 1000;
      if (!reducedMotion.matches && !paused(scene)) scene.time += seconds;
      draw(scene, seconds);
    }
    schedule();
  }

  function needsFrames() {
    return scenes.some((scene) => scene.visible && !reducedMotion.matches && !paused(scene));
  }

  function schedule() {
    if (!frame && !document.hidden && needsFrames()) frame = requestAnimationFrame(update);
  }

  function refresh() {
    for (const scene of scenes) {
      scene.previousFrame = 0;
      if (scene.visible && !document.hidden) draw(scene, 0);
    }
    schedule();
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        for (const scene of scenes) {
          if (!scene.windows.includes(entry.target)) continue;
          if (entry.isIntersecting) scene.visibleWindows.add(entry.target);
          else scene.visibleWindows.delete(entry.target);
          const visible = scene.visibleWindows.size > 0;
          if (visible && !scene.visible) {
            scene.visible = true;
            scene.previousFrame = 0;
            draw(scene, 0);
          }
          scene.visible = visible;
        }
      }
      schedule();
    });
    for (const scene of scenes) {
      // 固定画布只在“透出背景”的区域可见时才绘制
      scene.windows = scene.fixed
        ? Array.from(document.querySelectorAll("[data-terrain-window]"))
        : [scene.canvas];
      for (const target of scene.windows) observer.observe(target);
    }
  } else {
    for (const scene of scenes) scene.visible = true;
  }

  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(() => { for (const scene of scenes) sizeScene(scene); });
    for (const scene of scenes) observer.observe(scene.canvas);
  }
  window.addEventListener("resize", () => { for (const scene of scenes) sizeScene(scene); }, { passive: true });
  for (const scene of scenes) sizeScene(scene);

  // 静止模式下滚动时仍需重绘视差
  window.addEventListener("scroll", () => {
    if (!reducedMotion.matches && !scenes.some(paused)) return;
    for (const scene of scenes) if (scene.visible) draw(scene, 0);
  }, { passive: true });

  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.present = true;
  }, { passive: true });
  window.addEventListener("pointerout", (event) => {
    if (!event.relatedTarget) pointer.present = false;
  }, { passive: true });
  window.addEventListener("blur", () => { pointer.present = false; });

  document.addEventListener("visibilitychange", refresh);
  reducedMotion.addEventListener("change", refresh);
  if (album && "MutationObserver" in window) {
    new MutationObserver(refresh).observe(album, { attributes: true, attributeFilter: ["data-paper-paused"] });
  }
})();
