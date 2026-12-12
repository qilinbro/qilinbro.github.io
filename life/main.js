(() => {
  "use strict";

  const covered = () => document.documentElement.classList.contains("viewer-open");
  const gallery = document.querySelector("[data-gallery]");
  const status = document.querySelector("[data-media-status]");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function announce(message) {
    if (status) status.textContent = message;
  }

  function setupVideoPlayback(surface, video, button, labels, playingAttribute, minimumVisible = 0) {
    const source = video?.dataset.src;
    if (!video || !button || !source) return;

    let wantsPlayback = !reducedMotion.matches;
    let userPaused = false;
    function isInView() {
      if (covered()) return false;
      const frame = surface.getBoundingClientRect();
      const visible = Math.min(frame.bottom, window.innerHeight) - Math.max(frame.top, 0);
      return visible > 0 && visible >= Math.min(frame.height, window.innerHeight) * minimumVisible;
    }
    let pending = false;
    let requestNumber = 0;

    function showControl(playing) {
      button.toggleAttribute(playingAttribute, playing);
      button.setAttribute("aria-label", playing ? labels.pause : labels.play);
    }

    function pause() {
      requestNumber += 1;
      pending = false;
      video.pause();
      showControl(false);
    }

    function attemptPlayback(userInitiated = false) {
      if (!wantsPlayback || !isInView() || document.hidden) {
        pause();
        return;
      }
      if (pending || !video.paused) return;

      const request = ++requestNumber;
      pending = true;
      if (!video.hasAttribute("src")) video.src = source;
      else if (video.error) video.load();

      video.play().catch(() => {
        if (request !== requestNumber) return;
        wantsPlayback = false;
        surface.removeAttribute("data-video-ready");
        showControl(false);
        if (userInitiated) announce(labels.error);
      }).finally(() => {
        if (request === requestNumber) pending = false;
      });
    }

    button.addEventListener("click", () => {
      wantsPlayback = !wantsPlayback;
      userPaused = !wantsPlayback;
      announce("");
      attemptPlayback(true);
    });

    showControl(false);
    video.addEventListener("playing", () => {
      if (!wantsPlayback || !isInView() || document.hidden) {
        pause();
        return;
      }
      surface.setAttribute("data-video-ready", "");
      showControl(true);
    });
    video.addEventListener("pause", () => {
      if (video.paused) showControl(false);
    });
    video.addEventListener("error", () => {
      surface.removeAttribute("data-video-ready");
      showControl(false);
    });

    reducedMotion.addEventListener("change", () => {
      wantsPlayback = !reducedMotion.matches && !userPaused;
      if (reducedMotion.matches) {
        surface.removeAttribute("data-video-ready");
        if (surface === button) {
          pause();
          video.removeAttribute("src");
          video.load();
        }
      }
      attemptPlayback();
    });
    document.addEventListener("visibilitychange", () => attemptPlayback());
    window.addEventListener("viewerchange", () => attemptPlayback());

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(() => attemptPlayback(), {
        threshold: minimumVisible ? [0, 0.05, 0.1, 0.2, 0.35, minimumVisible, 0.55, 0.8, 1] : 0,
      }).observe(surface);
    }
    attemptPlayback();
  }

  const reelSlides = new WeakMap();

  function currentSlide(track) {
    let nearest;
    let largest = 0;
    const frame = track.getBoundingClientRect();
    const left = frame.left + track.clientLeft;
    const right = left + track.clientWidth;
    for (const slide of reelSlides.get(track) || []) {
      const rect = slide.getBoundingClientRect();
      const width = Math.min(right, rect.right) - Math.max(left, rect.left);
      if (width > largest) {
        largest = width;
        nearest = slide;
      }
    }
    return nearest;
  }

  function setupAfterword() {
    const album = gallery.closest(".album");
    const button = album.querySelector("[data-paper-toggle]");
    let enabled = true;
    function update() {
      album.toggleAttribute("data-paper-paused", !enabled || reducedMotion.matches || covered());
      button.hidden = reducedMotion.matches;
      button.setAttribute("aria-checked", String(enabled));
    }
    button.addEventListener("click", () => { enabled = !enabled; update(); });
    window.addEventListener("viewerchange", update);
    reducedMotion.addEventListener("change", update);
    update();
  }

  function setupReels() {
    for (const reel of gallery?.querySelectorAll("[data-spread-reel]") || []) {
      const track = reel.querySelector("[data-photo-track]");
      if (!track) continue;

      const slides = Array.from(track.querySelectorAll("[data-spread-slide]"));
      reelSlides.set(track, slides);
      const button = reel.querySelector("[data-spread-toggle]");
      const fill = button?.querySelector(".spread-meter-fill");
      if (slides.length < 2) {
        if (button) button.hidden = true;
        continue;
      }

      const duration = 5600;
      let paused = false;
      let pointerHeld = false;
      let interactingUntil = 0;
      let lastTime = 0;
      let elapsed = 0;
      let frame = 0;
      let visible = false;
      let wrap = null;
      let drag = null;
      let suppressClick = false;

      function setProgress() {
        if (fill) fill.style.transform = `scaleX(${elapsed / duration})`;
      }

      function showControl() {
        button?.toggleAttribute("data-spread-paused", paused);
        button?.setAttribute("aria-pressed", String(paused));
        button?.setAttribute("aria-label", paused ? "继续本组照片自动切换" : "暂停本组照片自动切换");
        if (button) button.hidden = reducedMotion.matches;
      }

      let pendingPage = null;
      let settleTimer;
      const pageIndex = () => Math.max(0, slides.indexOf(currentSlide(track)));
      function clearPending() {
        clearTimeout(settleTimer);
        pendingPage = null;
      }
      function moveTo(index, immediate = false) {
        const slide = slides[index];
        if (!slide) return;

        const inset = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
        const margin = parseFloat(getComputedStyle(slide).scrollMarginLeft) || 0;
        const offset = slide.getBoundingClientRect().left - track.getBoundingClientRect().left;
        pendingPage = index;
        clearTimeout(settleTimer);
        settleTimer = setTimeout(clearPending, 950);
        track.scrollTo({
          left: track.scrollLeft + offset - track.clientLeft - inset - margin,
          behavior: immediate || reducedMotion.matches ? "instant" : "smooth",
        });
      }

      function clearWrap() {
        wrap = null;
        track.style.removeProperty("opacity");
      }

      function cancelWrap() {
        if (!wrap) return;
        wrap.kill();
        clearWrap();
      }

      function wrapToStart() {
        const { gsap } = window;
        if (!gsap) {
          moveTo(0, true);
          return;
        }

        wrap = gsap.timeline({ onComplete: clearWrap });
        wrap.to(track, { opacity: 0, duration: 0.24, ease: "power1.inOut" })
          .call(() => moveTo(0, true))
          .to(track, { opacity: 1, duration: 0.28, ease: "power2.out" });
      }

      function tick(now) {
        frame = 0;
        if (!visible || document.hidden || covered() || reducedMotion.matches || paused) {
          cancelWrap();
          lastTime = 0;
          return;
        }

        const rect = track.getBoundingClientRect();
        const viewport = window.innerHeight;
        const overlap = Math.min(rect.bottom, viewport * 0.79) - Math.max(rect.top, viewport * 0.21);
        const centered = overlap >= Math.min(rect.height * 0.32, viewport * 0.22);
        const focused = document.activeElement;
        const eligible = centered && !pointerHeld && !(track.contains(focused) && focused.matches(":focus-visible"));
        if (wrap) {
          if (!eligible) cancelWrap();
        } else if (eligible && now > interactingUntil) {
          if (lastTime) elapsed = Math.min(duration, elapsed + now - lastTime);
          lastTime = now;
          if (elapsed >= duration) {
            const next = (slides.indexOf(currentSlide(track)) + 1) % slides.length;
            if (next === 0) wrapToStart();
            else moveTo(next);
            elapsed = 0;
            lastTime = 0;
          }
          setProgress();
        } else {
          lastTime = 0;
        }
        frame = requestAnimationFrame(tick);
      }

      function wake() {
        if (!frame && visible && !document.hidden && !covered() && !reducedMotion.matches && !paused) {
          frame = requestAnimationFrame(tick);
        }
      }

      function postpone() {
        interactingUntil = performance.now() + 700;
        elapsed = 0;
        lastTime = 0;
        setProgress();
      }

      button?.addEventListener("click", () => {
        paused = !paused;
        if (paused) cancelWrap();
        lastTime = 0;
        showControl();
        wake();
      });
      track.addEventListener("keydown", (event) => {
        cancelWrap();
        if (event.target !== track || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const index = pendingPage ?? pageIndex();
        const destination = {
          ArrowLeft: Math.max(0, index - 1),
          ArrowRight: Math.min(slides.length - 1, index + 1),
          Home: 0,
          End: slides.length - 1,
        }[event.key];
        if (destination === undefined) return;
        event.preventDefault();
        moveTo(destination);
        postpone();
      });
      track.addEventListener("pointerdown", (event) => {
        if (event.button !== 0 || !event.isPrimary) return;
        cancelWrap();
        clearPending();
        pointerHeld = true;
        postpone();
        suppressClick = false;
        if (event.pointerType === "mouse") {
          drag = {
            id: event.pointerId, x: event.clientX, y: event.clientY,
            left: track.scrollLeft, start: performance.now(),
            index: Math.max(0, slides.indexOf(currentSlide(track))),
            active: false,
          };
        }
      });
      track.addEventListener("dragstart", (event) => event.preventDefault());
      window.addEventListener("pointermove", (event) => {
        if (!drag || drag.id !== event.pointerId) return;
        const distance = drag.x - event.clientX;
        if (!drag.active) {
          if (Math.abs(distance) < 9 || Math.abs(distance) < Math.abs(drag.y - event.clientY)) return;
          drag.active = true;
          track.setPointerCapture(event.pointerId);
          track.setAttribute("data-reel-dragging", "");
          if (track.contains(document.activeElement)) document.activeElement.blur();
        }
        track.scrollLeft = drag.left + distance;
      }, { passive: true });
      track.addEventListener("click", (event) => {
        if (!suppressClick || !event.detail) return;
        event.preventDefault();
        event.stopPropagation();
        suppressClick = false;
      }, { capture: true });
      track.addEventListener("focusin", cancelWrap);
      function releasePointer(event) {
        if (drag && event.pointerId !== undefined && drag.id !== event.pointerId) return;
        const gesture = drag;
        drag = null;
        if (gesture?.active) {
          const distance = track.scrollLeft - gesture.left;
          const quick = performance.now() - gesture.start < 410;
          const threshold = Math.min(quick ? 60 : 115, track.clientWidth * (quick ? .14 : .27));
          const direction = event.type === "pointerup" && Math.abs(distance) >= threshold ? Math.sign(distance) : 0;
          const next = Math.max(0, Math.min(gesture.index + direction, slides.length - 1));
          track.removeAttribute("data-reel-dragging");
          suppressClick = event.type === "pointerup";
          moveTo(next);
        }
        if (!pointerHeld) return;
        pointerHeld = false;
        postpone();
      }
      for (const event of ["pointerup", "pointercancel", "blur"]) {
        window.addEventListener(event, releasePointer);
      }
      track.addEventListener("lostpointercapture", releasePointer);
      track.addEventListener("wheel", (event) => {
        cancelWrap();
        if (event.deltaX || event.shiftKey) {
          clearPending();
          postpone();
        }
      }, { passive: true });
      const number = reel.querySelector("[data-page]");
      track.addEventListener("scrollend", () => {
        if (pendingPage === pageIndex()) clearPending();
      });
      function turn(delta) {
        cancelWrap();
        postpone();
        moveTo(((pendingPage ?? pageIndex()) + delta + slides.length) % slides.length);
      }
      reel.querySelector("[data-back]").onclick = () => turn(-1);
      reel.querySelector("[data-next]").onclick = () => turn(1);
      track.addEventListener("scroll", () => {
        number.textContent = String(pageIndex() + 1).padStart(2, "0");
        postpone();
      }, { passive: true });
      window.addEventListener("viewerchange", () => {
        cancelWrap();
        lastTime = 0;
        wake();
      });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) cancelWrap();
        lastTime = 0;
        wake();
      });
      reducedMotion.addEventListener("change", () => {
        if (reducedMotion.matches) cancelWrap();
        postpone();
        showControl();
        wake();
      });
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          if (!visible) cancelWrap();
          lastTime = 0;
          wake();
        }).observe(track);
      }

      setProgress();
      showControl();
    }
  }

  function setupPhotoPlayback() {
    // Each print owns its loop. The observer also accounts for horizontal clipping.
    const photos = [...gallery.querySelectorAll("[data-motion]")];
    const active = new Map();
    const visible = new Set();
    const stopped = new WeakSet();

    function stop(button) {
      const clip = active.get(button);
      if (!clip) return;
      active.delete(button);
      button.removeAttribute("data-motion-playing");
      button.removeAttribute("aria-busy");
      button.setAttribute("aria-label", clip.label);
      clip.video.pause();
      clip.video.removeAttribute("src");
      clip.video.load();
      clip.video.remove();
    }

    function start(button, manual = false) {
      if (active.has(button) || covered() || document.hidden) return;
      const video = document.createElement("video");
      const clip = {video, label: button.getAttribute("aria-label")};
      active.set(button, clip);
      video.className = "photo-video";
      video.muted = video.defaultMuted = video.playsInline = video.loop = true;
      video.setAttribute("aria-hidden", "true");
      button.setAttribute("aria-busy", "true");
      button.setAttribute("aria-label", "停止播放动态照片：" + button.querySelector("img").alt);
      function fallback() {
        if (active.get(button) !== clip) return;
        stopped.add(button);
        stop(button);
        if (manual) announce("这张动态照片暂时无法播放。");
      }
      video.addEventListener("playing", () => {
        if (active.get(button) !== clip) return;
        button.removeAttribute("aria-busy");
        button.setAttribute("data-motion-playing", "");
      });
      video.addEventListener("error", fallback);
      video.addEventListener("pause", () => {
        if (active.get(button) === clip && video.paused) stop(button);
      });
      button.append(video);
      video.src = button.dataset.motion;
      video.play().catch(fallback);
    }

    function reconcile() {
      if (covered() || document.hidden || reducedMotion.matches) {
        for (const button of active.keys()) stop(button);
        return;
      }
      for (const button of visible) {
        if (!stopped.has(button)) start(button);
      }
    }
    const observer = new IntersectionObserver(entries => {
      for (const {target, intersectionRatio: ratio} of entries) {
        if (ratio >= .42) {
          visible.add(target);
          if (!reducedMotion.matches && !stopped.has(target)) start(target);
        } else {
          visible.delete(target);
          if (ratio < .08) stop(target);
          if (ratio <= 0) stopped.delete(target);
        }
      }
    }, {threshold: [0, .01, .08, .42]});
    for (const button of photos) {
      observer.observe(button);
      button.addEventListener("click", () => {
        announce("");
        if (active.has(button)) {
          stopped.add(button);
          stop(button);
        } else {
          stopped.delete(button);
          start(button, true);
        }
      });
    }
    document.addEventListener("visibilitychange", reconcile);
    window.addEventListener("viewerchange", reconcile);
    reducedMotion.addEventListener("change", reconcile);
  }

  function setupPhotoInteractions() {
    const { gsap } = window;
    const photos = gallery?.querySelectorAll(".photo:not(.photo--echo) > .photo-media");
    if (!gsap || !photos?.length) return;

    let stopInteractions;

    function startInteractions() {
      const listeners = new AbortController();
      const { signal } = listeners;
      const activePointers = new Map();
      const activeTweens = new Map();
      gsap.set(photos, { "--photo-lift": "0px", "--photo-zoom": 1 });

      for (const photo of photos) {
        const hitArea = photo.parentElement;
        let hovered = false;
        let focused = false;
        let keyboardPressed = false;
        let pointer = null;

        function animate() {
          const highlighted = hovered || focused;
          const pressed = keyboardPressed || pointer !== null;
          const lift = pressed ? -2 : highlighted ? -5 : 0;
          const zoom = pressed ? 1.012 : highlighted ? 1.045 : 1;
          activeTweens.get(photo)?.kill();
          activeTweens.set(photo, gsap.to(photo, {
            "--photo-lift": `${lift}px`,
            "--photo-zoom": zoom,
            duration: pressed ? 0.1 : 0.43,
            ease: "power2.out",
          }));
        }

        function release(event) {
          if (pointer === null) return;
          activePointers.delete(pointer);
          pointer = null;
          const keepTouchBeat = event?.type === "pointerup" && event.pointerType === "touch";
          const press = activeTweens.get(photo);
          if (keepTouchBeat && press && press.progress() < 1) press.eventCallback("onComplete", animate);
          else animate();
        }

        hitArea.addEventListener("pointerenter", (event) => {
          if (event.pointerType === "touch") return;
          hovered = true;
          animate();
        }, { signal });
        hitArea.addEventListener("pointerleave", (event) => {
          if (event.pointerType === "touch") return;
          hovered = false;
          if (pointer === event.pointerId) release(event);
          else animate();
        }, { signal });
        photo.addEventListener("pointerdown", (event) => {
          if (event.button !== 0 || pointer !== null) return;
          pointer = event.pointerId;
          activePointers.set(pointer, release);
          animate();
        }, { signal });

        if (photo.matches("button")) {
          photo.addEventListener("focus", () => {
            focused = photo.matches(":focus-visible");
            animate();
          }, { signal });
          photo.addEventListener("blur", () => {
            focused = false;
            keyboardPressed = false;
            animate();
          }, { signal });
          photo.addEventListener("keydown", (event) => {
            if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
            focused = true;
            keyboardPressed = true;
            animate();
          }, { signal });
          photo.addEventListener("keyup", (event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            keyboardPressed = false;
            animate();
          }, { signal });
        }
      }

      function releasePointer(event) {
        activePointers.get(event.pointerId)?.(event);
      }

      window.addEventListener("pointerup", releasePointer, { passive: true, signal });
      window.addEventListener("pointercancel", releasePointer, { passive: true, signal });
      window.addEventListener("blur", () => {
        for (const release of activePointers.values()) release();
      }, { signal });
      return () => {
        listeners.abort();
        for (const tween of activeTweens.values()) tween.kill();
        for (const photo of photos) {
          photo.style.removeProperty("--photo-lift");
          photo.style.removeProperty("--photo-zoom");
        }
      };
    }

    function updateInteractions() {
      stopInteractions?.();
      stopInteractions = reducedMotion.matches ? null : startInteractions();
    }

    reducedMotion.addEventListener("change", updateInteractions);
    updateInteractions();
  }

  function setupGalleryMotion(gsap, context, revealed) {
    const slides = gallery?.querySelectorAll("[data-spread-slide]") || [];
    const visible = new WeakSet();
    context.add("revealSpread", (slide, first) => {
      const [lead, detail] = slide.querySelectorAll(".photo");
      const verse = slide.querySelector(".spread-verse");
      const reverse = slide.classList.contains("spread-slide--reverse");
      const entrance = gsap.timeline({ defaults: { ease: "power3.out", overwrite: "auto" } });
      if (!first) {
        const photos = [lead, detail].filter(Boolean);
        if (photos.length) {
          entrance.fromTo(photos, { y: 7, opacity: 0.9, scale: 0.989 }, {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 0.42,
            stagger: 0.045,
            clearProps: "opacity,transform",
          });
        }
        return;
      }
      if (lead) {
        entrance.fromTo(lead, {
          opacity: 0.75,
          clipPath: "inset(1% 0% 17% 0%)",
          y: 24,
          scale: 0.986,
        }, {
          opacity: 1,
          clipPath: "inset(0% 0% 0% 0%)",
          y: 0,
          scale: 1,
          duration: 0.86,
          clearProps: "opacity,clipPath,transform",
        }, 0);
      }
      if (detail) {
        entrance.fromTo(detail, {
          opacity: 0.6,
          clipPath: reverse ? "inset(0% 10% 7% 0%)" : "inset(0% 0% 7% 10%)",
          x: reverse ? -15 : 15,
          y: 14,
          scale: 0.976,
        }, {
          opacity: 1,
          clipPath: "inset(0% 0% 0% 0%)",
          x: 0,
          y: 0,
          scale: 1,
          duration: 0.71,
          clearProps: "opacity,clipPath,transform",
        }, 0.13);
      }
      if (verse) {
        entrance.from(verse, {
          opacity: 0.67,
          y: 8,
          duration: 0.61,
          clearProps: "opacity,transform",
        }, 0.26);
      }
    });

    const observer = typeof window.IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
      for (const { target, intersectionRect, boundingClientRect } of entries) {
        const width = intersectionRect.width / Math.max(1, boundingClientRect.width);
        const height = intersectionRect.height;
        if (width < 0.52 || height < 14) visible.delete(target);
        if (visible.has(target) || width < 0.8 || height < Math.min(76, boundingClientRect.height * 0.12)) continue;
        const first = !revealed.has(target);
        visible.add(target);
        revealed.add(target);
        context.revealSpread(target, first);
      }
    }, { threshold: [0, 0.02, 0.06, 0.12, 0.25, 0.45, 0.6, 0.8, 0.95] }) : null;
    for (const slide of slides) observer?.observe(slide);

    const filmEntrances = {
      street: { clipPath: "inset(0% 11% 0% 0%)", duration: 0.96 },
      prayer: { clipPath: "inset(5% 0% 5% 0%)", duration: 1.18 },
      riding: { clipPath: "inset(0% 0% 12% 0%)", duration: 0.9 },
      closing: { clipPath: "inset(5% 3% 5% 3%)", duration: 1.3 },
    };
    for (const film of gallery?.querySelectorAll("[data-film-toggle]") || []) {
      const video = film.querySelector("[data-film-video]");
      const section = film.closest(".film-break");
      const pacing = Object.keys(filmEntrances).find((name) => section?.classList.contains(`film-break--${name}`));
      const { clipPath, duration } = filmEntrances[pacing || "street"];
      if (!revealed.has(film) && film.getBoundingClientRect().top >= window.innerHeight) {
        gsap.fromTo(film, {
          opacity: 0.7,
          clipPath,
        }, {
          opacity: 1,
          clipPath: "inset(0% 0% 0% 0%)",
          duration,
          ease: "power2.out",
          clearProps: "opacity,clipPath",
          onStart: () => revealed.add(film),
          scrollTrigger: { trigger: film, start: "top 90%", once: true },
        });
      }
      if (video) {
        gsap.fromTo(video, { yPercent: -2.25, scale: 1.105 }, {
          yPercent: 2.25,
          scale: 1.064,
          ease: "none",
          scrollTrigger: { trigger: film, start: "top bottom", end: "bottom top", scrub: 0.5 },
        });
      }
    }

    return () => observer?.disconnect();
  }

  function setupScrollMotion() {
    const { gsap, ScrollTrigger } = window;
    if (!gsap || !ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    const revealed = new WeakSet();
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", context => {
      const release = setupGalleryMotion(gsap, context, revealed);
      gsap.from(".note > *", {
        y: 44, opacity: .15, stagger: .15, duration: 1.1, ease: "power3.out",
        clearProps: "opacity,transform",
        scrollTrigger: { trigger: ".note", start: "clamp(top 90%)", once: true }
      });
      gsap.fromTo(".afterword-backdrop", { scale: 1.08 }, {
        scale: 1, ease: "none",
        scrollTrigger: { trigger: ".afterword", start: "top bottom", end: "bottom bottom", scrub: .45 }
      });
      return release;
    });
  }

  for (const button of gallery?.querySelectorAll("[data-film-toggle]") || []) {
    const play = button.getAttribute("aria-label") || "播放短片";
    setupVideoPlayback(button, button.querySelector("[data-film-video]"), button, {
      play, pause: play.replace(/^播放/, "暂停"), error: "这段短片暂时无法播放。",
    }, "data-film-playing", 0.5);
  }
  setupAfterword();
  setupReels();
  setupPhotoPlayback();
  setupScrollMotion();
  setupPhotoInteractions();
})();
