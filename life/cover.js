(() => {
  "use strict";
  const { gsap, ScrollTrigger } = window;
  const hero = document.querySelector("[data-hero]");
  const scenes = [...hero.querySelectorAll(".scene")];
  const previews = [...hero.querySelectorAll(".previews button")];
  const toggle = hero.querySelector("[data-hero-toggle]");
  const count = hero.querySelector("[data-cover-count]");
  const line = hero.querySelector(".clock i");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const dusk = scenes[0].querySelector("video");
  const durations = [10750, 8500, 10400, 8100];
  let index = 0, paused = reduce.matches, visible = true, covered = false;
  let frame, lastTick, elapsed = 0, transition;
  const flock = flight(hero.querySelector(".sky"));
  const snowfall = snow(hero.querySelector(".snow"));

  function canPlay() {
    return visible && !document.hidden && !covered && !paused;
  }

  function update() {
    cancelAnimationFrame(frame);
    lastTick = 0;
    toggle.setAttribute("aria-label", (paused ? "继续播放" : "暂停") + scenes[index].dataset.name);
    for (const [i, scene] of scenes.entries()) {
      const video = scene.querySelector("video");
      if (!video) continue;
      if (i !== index || !canPlay()) video.pause();
      else {
        if (!video.hasAttribute("src")) video.src = video.dataset.src;
        video.play().catch(() => {}); // Keep the poster when autoplay is blocked.
      }
    }
    if (canPlay()) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    if (!canPlay()) return;
    if (lastTick) elapsed += Math.min(now - lastTick, 100);
    lastTick = now;
    const t = elapsed / durations[index];
    if (t >= 1) return select(index + 1);
    line.style.transform = "scaleX(" + t + ")";
    if (index === 0) {
      flock.draw(elapsed);
      // The source cuts from a wide shot to a close-up of the same pavilion.
      if (hero.clientWidth < hero.clientHeight * 1.65) {
        const time = dusk.currentTime;
        const x = time < 2.12 ? 29 : time < 2.31 ? 29 - (time - 2.12) * 116 : 7 + (time - 2.31) * 1.12;
        dusk.style.setProperty("--pavilion", x.toFixed(2) + "%");
      } else if (dusk.style.length) dusk.style.removeProperty("--pavilion");
    } else if (index === 1 && !reduce.matches) {
      snowfall.draw(elapsed);
      scenes[index].firstElementChild.style.transform = "scale(" + (1 + t * .065) + ")";
    }
    frame = requestAnimationFrame(tick);
  }

  function select(next) {
    const target = (next + scenes.length) % scenes.length;
    if (target === index) return;
    transition?.progress(1);
    const old = scenes[index], scene = scenes[target];
    const forward = next > index;
    index = target;
    elapsed = 0;
    line.style.transform = "scaleX(0)";
    count.textContent = String(index + 1).padStart(2, "0");
    previews.forEach((thumb, i) => thumb.setAttribute("aria-pressed", String(i === index)));
    scene.classList.add("is-current");
    const video = scene.querySelector("video");
    if (video?.readyState) video.currentTime = 0;
    if (index === 0) {
      dusk.style.removeProperty("--pavilion");
      flock.draw(0);
    }
    if (index === 1) scene.firstElementChild.style.removeProperty("transform");
    update();
    function settle() {
      old.classList.remove("is-current");
      gsap.set([scene, old], { clearProps: "zIndex,transform,clipPath" });
    }
    if (!gsap || reduce.matches) return old.classList.remove("is-current");
    // Two overlapping layers leave no seam during a rapid change of direction.
    scene.style.zIndex = "1";
    transition = gsap.timeline({ onComplete: settle, defaults: { ease: "power3.inOut" } })
      .fromTo(scene, { clipPath: forward ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)", scale: 1.17 },
        { clipPath: "inset(0% 0% 0% 0%)", scale: 1, duration: 1.14 }, 0)
      .to(old, { xPercent: forward ? -5 : 5, scale: 1.12, duration: 1.14 }, 0)
      .fromTo(count, { y: 7, opacity: .4 }, { y: 0, opacity: 1, duration: .44 }, .13);
  }

  hero.querySelector("[data-cover-prev]").onclick = () => select(index - 1);
  hero.querySelector("[data-cover-next]").onclick = () => select(index + 1);
  previews.forEach((button, i) => button.onclick = () => select(i));
  hero.addEventListener("keydown", event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (!["ArrowRight", "ArrowLeft"].includes(event.key)) return;
    event.preventDefault();
    select(index + (event.key === "ArrowRight" ? 1 : -1));
    if (previews.includes(event.target)) previews[index].focus({ preventScroll: true });
  });

  let pointer, swiped = false;
  toggle.addEventListener("pointerdown", e => {
    if (!e.isPrimary || e.button !== 0) return;
    swiped = false;
    pointer = e;
    toggle.setPointerCapture(e.pointerId);
  });
  toggle.addEventListener("pointercancel", () => { pointer = null; });
  toggle.addEventListener("pointerup", e => {
    if (e.pointerId !== pointer?.pointerId) return;
    const dx = e.clientX - pointer.clientX, dy = e.clientY - pointer.clientY;
    pointer = null;
    swiped = Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy);
    if (swiped) select(index + (dx < 0 ? 1 : -1));
  });
  toggle.addEventListener("click", e => {
    if (swiped && e.detail) return;
    paused = !paused;
    update();
  });
  document.addEventListener("visibilitychange", update);
  window.addEventListener("viewerchange", e => { covered = e.detail.open; update(); });
  reduce.addEventListener("change", () => {
    paused = reduce.matches;
    transition?.progress(1);
    update();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .18;
    update();
  }, { threshold: [0,.18] }).observe(hero);
  update();

  if (gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    // Keep both small wordmarks legible as the cover draws its first stroke.
    const imprint = document.querySelector("#ink").cloneNode(true);
    imprint.removeAttribute("id");
    document.querySelector(".byline").replaceChildren(imprint);
    hero.querySelector(".wordmark").replaceChildren(imprint.cloneNode(true));
    const ink = hero.querySelectorAll(".autograph .letter path");
    const signature = hero.querySelector(".signature-flight");
    const origin = hero.querySelector(".identity");
    const brand = hero.querySelector(".brand");
    const caption = hero.querySelector(".subtitle");
    const navLinks = [...hero.querySelectorAll(".brand, .site-nav a")];
    const chapter = document.querySelector("#about");
    const papers = [...document.querySelectorAll(".spread-reel:not(.spread-reel--highlands)")];
    hero.classList.add("has-dock");

    // Both the mark and the moving ink share a fixed coordinate space. Measure
    // the untransformed wrapper, including after rotation and font loading.
    function target() {
      const a = origin.getBoundingClientRect();
      const b = brand.getBoundingClientRect();
      const scale = b.width / a.width;
      return {
        scale, x: b.left - a.left,
        y: b.top + (b.height - signature.offsetHeight * scale) / 2 - a.top
      };
    }

    let current;
    function bookNav() {
      const inBook = hero.getBoundingClientRect().bottom <= 110;
      const onPaper = inBook && papers.some(page => {
        const {top, bottom} = page.getBoundingClientRect();
        return top <= 64 && bottom > 64;
      });
      const atEnd = chapter.getBoundingClientRect().top < innerHeight * .45;
      hero.toggleAttribute("data-in-book", inBook);
      hero.toggleAttribute("data-paper-nav", onPaper);
      const selected = atEnd ? "#about" : inBook ? "#album" : "#top";
      if (selected === current) return;
      current = selected;
      for (const link of navLinks) {
        if (link.hash === selected) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    }
    ScrollTrigger.create({ start: 0, end: "max", onUpdate: bookNav, onRefresh: bookNav });
    bookNav();

    // A mobile viewport can change size during a motion preference switch without
    // triggering the usual refresh. Recalculate only if the cover is still stale.
    let measuredWidth = hero.clientWidth, measuredHeight = hero.clientHeight;
    let resizeTimer;
    ScrollTrigger.addEventListener("refresh", () => {
      measuredWidth = hero.clientWidth;
      measuredHeight = hero.clientHeight;
    });
    new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (hero.clientWidth !== measuredWidth || hero.clientHeight !== measuredHeight) {
          ScrollTrigger.refresh();
        }
      }, 220);
    }).observe(hero);

    let signed = false;
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      if (!signed && scrollY < innerHeight * .1) {
        signed = true;
        gsap.set(ink, { opacity: 0 });
        const write = gsap.timeline({ defaults: { ease: "power1.out" } });
        for (const stroke of ink) {
          const length = stroke.getTotalLength();
          write.set(stroke, { opacity: 1 })
            .fromTo(stroke, { strokeDasharray: length + 1, strokeDashoffset: length + 1 },
            { strokeDashoffset: 0, duration: .027 + length / 2040, clearProps: "strokeDasharray,strokeDashoffset,opacity" });
        }
        write.from(caption.children, { opacity: 0, y: 12, duration: .75, stagger: .09, clearProps: "opacity,transform" }, .79)
          .from(".transport, .previews, .topbar", { opacity: 0, stagger: .06, duration: .68, clearProps: "opacity" }, .1);
        // A quick flick on entry should never leave half a name in the corner.
        ScrollTrigger.create({ trigger: hero, start: "12% top", once: true, onEnter: () => write.progress(1) });
      }
      gsap.timeline({ defaults: { ease: "none" },
        scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: .2, invalidateOnRefresh: true } })
        .to(".scenery", { yPercent: 22, scale: 1.12, duration: 1 }, 0)
        .fromTo(signature, { x: 0, y: 0, scale: 1 }, {
          x: () => target().x, y: () => target().y, scale: () => target().scale,
          duration: .43, ease: "power1.inOut", force3D: false
        }, 0)
        .to(ink, { strokeWidth: () => Math.max(10, 1040 / brand.offsetWidth), duration: .17 }, .26)
        .to(".emblem", { autoAlpha: 0, scale: .8, duration: .1 }, .22)
        .to(caption, { autoAlpha: 0, y: -16, duration: .13 }, 0)
        .to(".scroll-cue", { autoAlpha: 0, duration: .12 }, 0)
        .to(".cover-tools", { autoAlpha: 0, duration: .12 }, .52);
    });
    // Reduced motion switches between the two resting positions without a flight.
    gsap.matchMedia().add("(prefers-reduced-motion: reduce)", () => {
      let previousStage;
      const place = (refresh = false) => {
        const progress = scrollY / hero.offsetHeight;
        const stage = progress > .64 ? 2 : progress > .24 ? 1 : 0;
        if (!refresh && stage === previousStage) return;
        previousStage = stage;
        const docked = stage > 0;
        gsap.set(signature, docked ? target() : {x:0, y:0, scale:1});
        gsap.set(ink, docked ? {strokeWidth: Math.max(10, 1040 / brand.offsetWidth)} : {clearProps:"strokeWidth"});
        gsap.set([caption, ".emblem"], {autoAlpha: docked ? 0 : 1});
        gsap.set(".cover-tools", {autoAlpha: stage === 2 ? 0 : 1});
      };
      ScrollTrigger.create({
        trigger: hero, start: "top top", end: "bottom top",
        onUpdate: () => place(), onRefresh: () => place(true)
      });
      place();
    });
  }

  // Reuse a small feathered sprite. The nearer snow moves faster and is out of focus.
  function snow(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return { draw() {} };
    const flake = document.createElement("canvas");
    flake.width = flake.height = 24;
    const brush = flake.getContext("2d");
    const gradient = brush.createRadialGradient(12,12,0,12,12,12);
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(.42, "#ffffffbf");
    gradient.addColorStop(1, "#ffffff00");
    brush.fillStyle = gradient;
    brush.fillRect(0,0,24,24);
    const flakes = Array.from({length: 240}, () => {
      const depth = Math.random() ** 3;
      return [Math.random(), Math.random(), 1.6 + 8 * depth, 22 + 66 * depth];
    });
    let w, h, last = -100, wind = 0, breeze = 0;
    hero.addEventListener("pointermove", e => {
      if (index === 1 && !reduce.matches) wind = (e.clientX / w - .5) * 58;
    });
    hero.addEventListener("pointerleave", () => { wind = 0; });
    new ResizeObserver(() => {
      w = canvas.width = hero.clientWidth;
      h = canvas.height = hero.clientHeight;
    }).observe(hero);
    function draw(ms) {
      if (!w || !h || Math.abs(last - ms) < 32) return;
      last = ms;
      const t = ms * .001;
      breeze += (wind - breeze) * .07;
      ctx.clearRect(0,0,w,h);
      const n = Math.min(flakes.length, Math.ceil(w * h / 4800));
      for (let i = 0; i < n; i++) {
        const [a, b, size, velocity] = flakes[i];
        const x = (a * w + w + t * velocity * .33 + Math.sin(i+t) * size + breeze * size * .48) % (w + 20) - 10;
        const y = (b * h + t * velocity) % (h + 20) - 10;
        ctx.globalAlpha = .46 + .17 * Math.sin(i + t * 2);
        ctx.drawImage(flake, x, y, size, size);
      }
    }
    reduce.addEventListener("change", () => ctx.clearRect(0, 0, w, h));
    return {draw};
  }

  // Six distant swifts on independent glide and wingbeat cycles, drawn only over the lake.
  function flight(canvas) {
    const ctx = canvas.getContext("2d");
    const birds = [[0,0,1.2], [.043,-.029,.83], [.066,.002,.96], [.106,-.052,.79], [.15,-.032,.6], [-.05,.018,.67]];
    let width, height, last = -1;
    function resize() {
      width = canvas.clientWidth;
      height = hero.clientHeight * .32;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.height = "32%";
      ctx.setTransform(dpr,0,0,dpr,0,0);
      last = -1;
      draw(elapsed);
    }
    function draw(time) {
      if (Math.abs(time - last) < 32 && last !== -1) return;
      last = time;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "rgba(29,23,26,.86)";
      for (const [i,[x,y,k]] of birds.entries()) {
        const t = time / 1000, phase = t * (5.5 + i * .18) + i * 2;
        const spread = (.25 + .75 * Math.cos(phase * .21) ** 2);
        const tip = -1.9 - 2.9 * Math.sin(phase) * spread;
        const px = (.745 + x - t * .032) * width;
        const py = (.536 + y * 2.2 + .04 * Math.sin(i + t)) * height;
        const size = Math.max(.67, Math.min(width / 1250,1.65)) * k;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(.2 * Math.sin(phase / 3));
        ctx.scale(size, size);
        ctx.beginPath();
        ctx.moveTo(-9,tip-.8);
        ctx.quadraticCurveTo(-3,tip-1.6,0,-.5);
        ctx.quadraticCurveTo(4,tip-2,9,tip+.2);
        ctx.quadraticCurveTo(4,tip-.5,1,1.15);
        ctx.lineTo(-.6,1.6);
        ctx.quadraticCurveTo(-4,tip-.45,-9,tip-.8);
        ctx.fill();
        ctx.restore();
      }
    }
    if (ctx) {
      new ResizeObserver(resize).observe(hero);
      resize();
    }
    return { draw: ctx ? draw : () => {} };
  }
})();
