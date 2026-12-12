(() => {
  "use strict";

  const dialog = document.querySelector("dialog.viewer");
  if (!dialog) return;

  const stage = dialog.querySelector("[data-focus]");
  const strip = dialog.querySelector(".viewer-thumbs");
  const name = dialog.querySelector("[data-view-name]");
  const count = dialog.querySelector("[data-view-index]");
  const close = dialog.querySelector("[data-view-close]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const number = value => String(value).padStart(2, "0");
  name.parentElement.setAttribute("role", "status");
  strip.setAttribute("role", "group");
  strip.setAttribute("aria-label", "缩略图");

  const photos = Array.from(document.querySelectorAll(".photo:not(.photo--echo)"), figure => {
    const image = figure.querySelector(".photo-media img");
    const chapter = figure.closest(".spread-reel");
    return {
      trigger: figure.querySelector("[data-enlarge]"),
      name: figure.dataset.title || chapter?.dataset.title || chapter?.querySelector("h2")?.textContent.trim()
        || chapter?.getAttribute("aria-label")?.split("，")[0] || image.alt,
      alt: image.alt,
      poster: image.src,
      motion: figure.querySelector("[data-motion]")?.dataset.motion,
    };
  });
  const films = Array.from(document.querySelectorAll("[data-film-toggle] > video"), video => ({
    name: video.closest(".film-break")?.dataset.title
      || video.parentElement.getAttribute("aria-label")?.replace(/^(播放|暂停)(视频|短片)?：?/, ""),
    poster: video.poster,
    motion: video.dataset.src || video.src,
  }));

  let items = [];
  let index = 0;
  let opener;
  let clip;
  let wantsPlayback = false;
  let gesture;

  function notify(open) {
    window.dispatchEvent(new CustomEvent("viewerchange", { detail: { open } }));
  }

  function clearFrame() {
    if (clip) {
      const previous = clip;
      clip = null;
      previous.pause();
      previous.removeAttribute("src");
      previous.load();
    }
    stage.replaceChildren();
  }

  function updatePlayback() {
    const video = clip;
    if (!video) return;
    if (!wantsPlayback || document.hidden) {
      video.pause();
      return;
    }
    if (!video.hasAttribute("src")) video.src = items[index].motion;
    else if (video.error) video.load();
    video.play().catch(error => {
      if (video !== clip || error.name === "AbortError") return;
      wantsPlayback = false;
      video.removeAttribute("data-ready");
      video.previousElementSibling.hidden = false;
      video.parentElement.setAttribute("aria-label", "重新播放" + (items[index].alt || items[index].name));
    });
  }

  function mount(item) {
    const still = new Image();
    still.src = item.poster;
    still.alt = item.alt || item.name;
    dialog.style.setProperty("--poster", "url(" + JSON.stringify(still.src) + ")");
    if (!item.motion) {
      stage.append(still);
      return;
    }
    const surface = document.createElement("button");
    const video = document.createElement("video");
    surface.type = "button";
    video.muted = video.defaultMuted = video.loop = video.playsInline = true;
    video.preload = "none";
    video.setAttribute("aria-hidden", "true");
    const label = () => surface.setAttribute("aria-label", (video.paused ? "播放" : "暂停") + still.alt);
    label();
    video.addEventListener("playing", () => {
      still.hidden = true;
      video.setAttribute("data-ready", "");
      label();
    });
    video.addEventListener("pause", label);
    surface.addEventListener("click", () => {
      wantsPlayback = !wantsPlayback;
      updatePlayback();
    });
    surface.append(still, video);
    stage.append(surface);
    clip = video;
    wantsPlayback = !reduced.matches;
    updatePlayback();
  }

  function show(next, initial = false) {
    const focusFrame = stage.contains(document.activeElement);
    const focusThumb = strip.contains(document.activeElement);
    stage.style.setProperty("--from", initial ? "0px" : next > index ? "20px" : "-20px");
    index = (next + items.length) % items.length;
    clearFrame();
    name.textContent = items[index].name;
    count.textContent = number(index + 1) + "  /  " + number(items.length);
    mount(items[index]);

    Array.from(strip.children).forEach((thumb, i) => {
      thumb.setAttribute("aria-pressed", String(i === index));
      thumb.tabIndex = i === index ? 0 : -1;
    });
    const current = strip.children[index];
    if (focusThumb || focusFrame) {
      const target = focusFrame && clip ? clip.parentElement : current;
      target.focus({ preventScroll: true });
    }
    centerThumb(initial);
  }

  function centerThumb(immediate) {
    const current = strip.children[index];
    if (!current) return;
    strip.scrollTo({
      left: current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2,
      behavior: immediate || reduced.matches ? "instant" : "smooth",
    });
  }

  function open(list, position, trigger) {
    if (!list.length || opener) return;
    opener = trigger;
    items = list;
    items.forEach((item, i) => {
      const thumb = document.createElement("button");
      thumb.type = "button";
      thumb.setAttribute("aria-label", (i + 1) + " · " + (item.alt || item.name));
      const image = new Image();
      image.loading = "lazy";
      image.alt = "";
      image.src = item.poster;
      thumb.append(image);
      thumb.addEventListener("click", () => show(i));
      strip.append(thumb);
    });
    document.documentElement.classList.add("viewer-open");
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute("open", "");
    close.focus({ preventScroll: true });
    notify(true);
    show(position, true);
  }

  function cleanup() {
    if (!opener || dialog.hasAttribute("open")) return;
    clearFrame();
    strip.replaceChildren();
    dialog.style.removeProperty("--poster");
    document.documentElement.classList.remove("viewer-open");
    opener.focus({ preventScroll: true });
    opener = gesture = null;
    notify(false);
  }
  function dismiss() {
    if (dialog.close) dialog.close();
    else dialog.removeAttribute("open");
    cleanup();
  }

  // Open just one month. No archived image or Live clip is requested until needed.
  const picker = document.querySelector("[data-archive-picker]");
  let archive;
  picker?.addEventListener("change", () => {
    const month = picker.value;
    picker.value = "";
    archive ??= JSON.parse(document.getElementById("photo-archive").textContent);
    const entries = archive[month];
    if (!entries?.length) return;
    open(entries.map(({ day, alt, image, motion }) => ({
      name: day ? day.replaceAll("-", ".") : "影集",
      alt, poster: "./media/" + image, motion: motion ? "./media/" + motion : null
    })), 0, picker);
  });

  for (const trigger of document.querySelectorAll("[data-open-films]")) {
    const film = trigger.closest(".film-break");
    const start = film ? Array.from(document.querySelectorAll(".film-break")).indexOf(film) : 0;
    trigger.addEventListener("click", () => open(films, start, trigger));
  }
  photos.forEach(({ trigger, motion }, i) => {
    trigger?.addEventListener("click", () => open(photos, i, trigger));
    if (!motion) trigger?.previousElementSibling.addEventListener("click", () => open(photos, i, trigger));
  });
  close.addEventListener("click", dismiss);
  dialog.addEventListener("close", cleanup);
  dialog.querySelector("[data-view-prev]").addEventListener("click", () => show(index - 1));
  dialog.querySelector("[data-view-next]").addEventListener("click", () => show(index + 1));
  dialog.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const actions = {
      Escape: dismiss,
      ArrowLeft: () => show(index - 1),
      ArrowRight: () => show(index + 1),
      Home: () => show(0),
      End: () => show(items.length - 1),
    };
    if (!Object.hasOwn(actions, event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    actions[event.key]();
  });
  strip.addEventListener("wheel", event => {
    if (event.ctrlKey || event.deltaX || !event.deltaY || strip.scrollWidth <= strip.clientWidth) return;
    event.preventDefault();
    strip.scrollLeft += event.deltaY;
  }, { passive: false });

  stage.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    gesture = { x: event.clientX, y: event.clientY, id: event.pointerId };
    event.target.setPointerCapture(event.pointerId);
  });
  stage.addEventListener("pointercancel", () => { gesture = null; });
  stage.addEventListener("pointerup", event => {
    if (event.pointerId !== gesture?.id) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    gesture = null;
    if (Math.abs(dx) > Math.max(36, Math.abs(dy) * 1.2)) show(index - Math.sign(dx));
  });
  document.addEventListener("visibilitychange", updatePlayback);
  window.addEventListener("resize", () => centerThumb(true));
  reduced.addEventListener("change", () => {
    wantsPlayback = !reduced.matches;
    updatePlayback();
  });
})();
