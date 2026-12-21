// The floating window with our own controls (Document Picture-in-Picture), used by the toolbar
// button / Alt+P (pip.js) and by auto-PiP on YouTube (auto-pip.js).
// The page's video moves into the window and goes back to its place when the window closes.
//
// Looks and works like a full video player:
//   seek bar with hover time and buffered part, play/pause, ±10 s, previous/next on YouTube,
//   volume slider, time (click for remaining), speed panel (slider + presets),
//   settings: loop, fill the window, captions, save frame.
//   Double-click the left/right side to skip, scroll to change volume, YouTube's keyboard keys.
//
// Built with DOM calls and a constructed style sheet only (no innerHTML or <style>), so pages
// with strict Trusted Types or CSP rules (YouTube) allow it. Safe to inject more than once.
(() => {
  if (globalThis.__rsPipWindow) return;

  const PRESETS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
  const MIN_RATE = 0.25, MAX_RATE = 4, RATE_STEP = 0.05;
  const SVG = "http://www.w3.org/2000/svg";

  const P = {
    play: "M8 5.14v13.72L19 12z",
    pause: "M6 5h4v14H6zm8 0h4v14h-4z",
    replay: "M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z",
    arrowBack: "M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z",
    prev: "M6 6h2v12H6zm3.5 6 8.5 6V6z",
    next: "M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z",
    volHigh: "M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05A4.5 4.5 0 0 0 16.5 12zM14 3.23v2.06a7 7 0 0 1 0 13.42v2.06A9 9 0 0 0 14 3.23z",
    volLow: "M18.5 12A4.5 4.5 0 0 0 16 7.97v8.05A4.47 4.47 0 0 0 18.5 12zM5 9v6h4l5 5V4L9 9H5z",
    muted: "M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12a9 9 0 0 0-7-8.77v2.06A7 7 0 0 1 19 12zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a9 9 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z",
    gear: "M19.14 12.94c.04-.3.06-.61.06-.94s-.02-.64-.07-.94l2.03-1.58a.5.5 0 0 0 .12-.61l-1.92-3.32a.5.5 0 0 0-.59-.22l-2.39.96a7.03 7.03 0 0 0-1.62-.94l-.36-2.54A.48.48 0 0 0 13.92 2h-3.84a.48.48 0 0 0-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.48.48 0 0 0-.59.22L2.73 8.47a.48.48 0 0 0 .12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.5.5 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.48.48 0 0 0-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z",
    speed: "M20.38 8.57l-1.23 1.85a8 8 0 0 1-.22 7.58H5.07A8 8 0 0 1 15.58 6.85l1.85-1.23A10 10 0 0 0 3.35 19a2 2 0 0 0 1.72 1h13.85a2 2 0 0 0 1.74-1 10 10 0 0 0-.27-10.44zm-9.79 6.84a2 2 0 0 0 2.83 0l5.66-8.49-8.49 5.66a2 2 0 0 0 0 2.83z",
    loop: "M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z",
    fill: "M19 12h-2v3h-3v2h5v-5zM7 9h3V7H5v5h2V9zm14-6H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16.01H3V4.99h18v14.02z",
    cc: "M19 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm-8 7H9.5v-.5h-2v3h2V13H11v1a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1zm7 0h-1.5v-.5h-2v3h2V13H18v1a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1z",
    camera: "M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2 7.17 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3.17L15 2H9z",
    chevron: "M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z",
    back: "M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z",
    standard: "M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z",
  };

  const fmt = (s) => {
    s = Math.max(0, Math.floor(s || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (h ? `${h}:${String(m).padStart(2, "0")}` : `${m}`) + `:${String(sec).padStart(2, "0")}`;
  };
  const rateText = (r) => (Math.abs(r - 1) < 0.001 ? "Normal" : `${Number(r.toFixed(2))}x`);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // Can this video go into our window? Not from inside a frame (Chrome only allows the top page),
  // and not if it is copy-protected (Netflix, Prime Video), where moving it may stop playback.
  function supported(video) {
    return !!window.documentPictureInPicture && window === window.top && !video.mediaKeys;
  }

  async function open(video) {
    const dpip = window.documentPictureInPicture;
    if (!dpip) throw new Error("Document Picture-in-Picture isn't available");
    const ratio = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 16 / 9;
    const size = ratio >= 1
      ? { width: 560, height: Math.round(560 / ratio) }
      : { width: Math.max(260, Math.round(540 * ratio)), height: 540 };
    const win = await dpip.requestWindow(size);   // first await: needs the click / auto-PiP permission
    build(win, video);
    return win;
  }

  function build(win, video) {
    const doc = win.document;
    const ac = new AbortController();
    const on = (target, type, fn, opts) => target.addEventListener(type, fn, { ...opts, signal: ac.signal });
    const sheet = new win.CSSStyleSheet();
    sheet.replaceSync(CSS);
    doc.adoptedStyleSheets = [sheet];

    // ---------- small DOM helpers ----------
    const el = (tag, cls, text) => {
      const e = doc.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };
    const icon = (d, label) => {
      const s = doc.createElementNS(SVG, "svg");
      s.setAttribute("viewBox", "0 0 24 24");
      s.setAttribute("aria-hidden", "true");
      const p = doc.createElementNS(SVG, "path");
      p.setAttribute("d", d);
      s.append(p);
      if (label) {   // the "10" inside the skip arrows
        const t = doc.createElementNS(SVG, "text");
        t.setAttribute("x", "12");
        t.setAttribute("y", "16.3");
        t.setAttribute("text-anchor", "middle");
        t.textContent = label;
        s.append(t);
      }
      return s;
    };
    const setIcon = (btn, d) => btn.querySelector("path").setAttribute("d", d);
    const button = (cls, label, d, onClick, iconLabel) => {
      const b = el("button", `btn ${cls || ""}`.trim());
      b.dataset.tip = label;
      b.setAttribute("aria-label", label);
      if (d) b.append(icon(d, iconLabel));
      on(b, "click", (e) => { e.stopPropagation(); onClick(e); wake(); });
      return b;
    };

    // ---------- the page side: title, YouTube's buttons, where the video goes back ----------
    const isYouTube = /(^|\.)youtube\.com$/.test(location.hostname);
    const pageTitle = () => (isYouTube
      ? document.querySelector("#title h1, h1.ytd-watch-metadata")?.textContent.trim() || document.title.replace(/ - YouTube$/, "")
      : document.title) || location.hostname;
    const ytButton = (name) => {
      const b = document.querySelector(`#movie_player .ytp-${name}-button`);
      return b && b.getAttribute("aria-disabled") !== "true" && getComputedStyle(b).display !== "none" ? b : null;
    };

    const home = document.createComment("reel-scrubber-pip");
    video.before(home);
    const savedStyle = video.getAttribute("style");
    const wasPlaying = !video.paused;

    // ---------- layout ----------
    const root = el("div", "root");
    const top = el("div", "top");
    const title = el("div", "title");
    const site = el("div", "site", location.hostname.replace(/^www\./, ""));
    top.append(title, site);

    const center = el("div", "center");
    const spinner = el("div", "spinner");
    const bigIcon = el("div", "bigicon");
    bigIcon.append(icon(P.play));
    const replayBtn = button("replay", "Watch again", P.replay, () => { video.currentTime = 0; video.play().catch(() => {}); });
    center.append(spinner, bigIcon, replayBtn);

    const rippleL = el("div", "ripple left");
    const rippleR = el("div", "ripple right");
    const flash = el("div", "flash");

    // seek bar
    const progress = el("div", "progress");
    progress.setAttribute("role", "slider");
    progress.setAttribute("aria-label", "Seek");
    progress.tabIndex = 0;
    const rail = el("div", "rail");
    const buffered = el("div", "buffered");
    const hoverFill = el("div", "hoverfill");
    const played = el("div", "played");
    const thumb = el("div", "thumb");
    rail.append(buffered, hoverFill, played);
    const tip = el("div", "tip");
    progress.append(rail, thumb, tip);

    // buttons
    const prevBtn = isYouTube ? button("", "Previous (Shift+P)", P.prev, previous) : null;
    const backBtn = button("skip", "Back 10 s (J)", P.arrowBack, () => skip(-10), "10");
    const playBtn = button("play", "Play (K)", P.play, togglePlay);
    const fwdBtn = button("skip fwd", "Forward 10 s (L)", P.arrowBack, () => skip(10), "10");
    const nextBtn = isYouTube ? button("", "Next (Shift+N)", P.next, next) : null;

    const vol = el("div", "vol");
    const muteBtn = button("", "Mute (M)", P.volHigh, () => { video.muted = !video.muted; if (!video.muted && video.volume === 0) video.volume = 0.5; });
    const volSlider = el("input", "volslider");
    Object.assign(volSlider, { type: "range", min: 0, max: 1, step: 0.01 });
    volSlider.setAttribute("aria-label", "Volume");
    vol.append(muteBtn, volSlider);

    const time = el("button", "time");
    time.dataset.tip = "Show time left";
    const live = el("span", "live", "LIVE");

    const speedChip = button("chip", "Playback speed", null, () => openMenu("speed"));
    const loopBtn = button("toggle", "Loop", P.loop, () => setLoop(!video.loop));
    const gearBtn = button("", "Settings", P.gear, () => openMenu(menu.hidden || page !== "main" ? "main" : null));

    const left = el("div", "group");
    left.append(...[prevBtn, backBtn, playBtn, fwdBtn, nextBtn].filter(Boolean), vol, time, live);
    const right = el("div", "group");
    right.append(speedChip, loopBtn, gearBtn);
    const row = el("div", "row");
    row.append(left, right);
    const bar = el("div", "bar");
    bar.append(progress, row);

    // settings menu: a main page and a speed page, like YouTube's
    const menu = el("div", "menu");
    menu.hidden = true;
    let page = "main";

    root.append(video, top, center, rippleL, rippleR, flash, bar, menu);
    doc.body.append(root);
    if (wasPlaying && video.paused) video.play().catch(() => {});

    let restored = false;
    // YouTube puts its <video> back into its own player when the next video loads (autoplay, a
    // playlist, ⏭). Take it back into this window: the new video keeps playing here. Its new
    // spot on the page becomes the place it returns to when the window closes.
    let reclaims = 0, reclaimWindow = 0;
    const reclaim = () => {
      if (restored || video.parentNode === root || !video.isConnected) return;
      if (video.ownerDocument === doc) return;          // moved somewhere else inside this window
      const now = Date.now();
      if (now - reclaimWindow > 10000) { reclaimWindow = now; reclaims = 0; }
      if (++reclaims > 5) return;                        // the page keeps taking it: let it have it
      const playing = !video.paused;
      home.remove();
      video.before(home);
      root.prepend(video);
      if (playing && video.paused) video.play().catch(() => {});
      title.textContent = pageTitle();
    };
    const reclaimWatch = new MutationObserver(() => queueMicrotask(reclaim));
    reclaimWatch.observe(root, { childList: true });
    for (const t of ["loadstart", "loadedmetadata", "playing"]) on(video, t, () => setTimeout(reclaim, 0));

    // ---------- menus ----------
    function menuItem(d, label, value, onClick, opts = {}) {
      const item = el("button", "item");
      item.append(icon(d), el("span", "label", label));
      const v = el("span", "value", value);
      item.append(v);
      if (opts.chevron) item.append(icon(P.chevron));
      if (opts.switch) {
        const sw = el("span", `switch${opts.on ? " on" : ""}`);
        v.replaceWith(sw);
      }
      on(item, "click", (e) => { e.stopPropagation(); onClick(); });
      return item;
    }

    function renderMenu() {
      menu.replaceChildren();
      if (page === "main") {
        menu.append(
          menuItem(P.speed, "Playback speed", rateText(video.playbackRate), () => { page = "speed"; renderMenu(); }, { chevron: true }),
          menuItem(P.loop, "Loop", "", () => { setLoop(!video.loop); renderMenu(); }, { switch: true, on: video.loop }),
          menuItem(P.fill, "Fill the window", "", () => { root.classList.toggle("fill"); renderMenu(); }, { switch: true, on: root.classList.contains("fill") }),
        );
        const track = captionTrack();
        if (track) {
          menu.append(menuItem(P.cc, "Captions", "", () => { toggleCaptions(); renderMenu(); }, { switch: true, on: track.mode === "showing" }));
        }
        menu.append(
          menuItem(P.camera, "Save frame as picture", "", () => { closeMenu(); saveFrame(); }),
          menuItem(P.standard, "Switch to standard PiP", "", switchToStandard),
        );
        return;
      }
      // speed page: back, current value, fine slider with − / +, presets
      const head = el("button", "head");
      head.append(icon(P.back), el("span", "label", "Playback speed"));
      on(head, "click", (e) => { e.stopPropagation(); page = "main"; renderMenu(); });
      const big = el("div", "bigrate", `${Number(video.playbackRate.toFixed(2))}x`);
      const minus = el("button", "step", "−");
      const plus = el("button", "step", "+");
      minus.setAttribute("aria-label", "Slower");
      plus.setAttribute("aria-label", "Faster");
      const slider = el("input", "rateslider");
      Object.assign(slider, { type: "range", min: MIN_RATE, max: MAX_RATE, step: RATE_STEP, value: video.playbackRate });
      slider.setAttribute("aria-label", "Playback speed");
      const sliderRow = el("div", "sliderrow");
      sliderRow.append(minus, slider, plus);
      on(minus, "click", (e) => { e.stopPropagation(); setRate(video.playbackRate - RATE_STEP); });
      on(plus, "click", (e) => { e.stopPropagation(); setRate(video.playbackRate + RATE_STEP); });
      on(slider, "input", () => setRate(Number(slider.value), true));
      const chips = el("div", "chips");
      for (const r of PRESETS) {
        const c = el("button", "chipbtn", r === 1 ? "1x" : `${r}`);
        if (Math.abs(video.playbackRate - r) < 0.001) c.classList.add("active");
        on(c, "click", (e) => { e.stopPropagation(); setRate(r); });
        chips.append(c);
      }
      menu.append(head, big, sliderRow, chips);
    }

    function openMenu(which) {
      if (which == null) return closeMenu();
      page = which;
      renderMenu();
      menu.hidden = false;
      root.classList.add("menuopen");
      wake();
    }
    function closeMenu() {
      menu.hidden = true;
      root.classList.remove("menuopen");
    }
    on(doc, "click", (e) => { if (!menu.hidden && !menu.contains(e.target)) { closeMenu(); e.stopPropagation(); } }, { capture: true });

    // ---------- actions ----------
    let flashTimer;
    function show(text) {
      flash.textContent = text;
      flash.classList.add("show");
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => flash.classList.remove("show"), 800);
    }
    function pulse(d) {   // the big icon that pops in the middle, like YouTube
      setIcon(bigIcon, d);
      bigIcon.classList.remove("pop");
      void bigIcon.offsetWidth;
      bigIcon.classList.add("pop");
    }
    function togglePlay() {
      if (video.paused || video.ended) { video.play().catch(() => {}); pulse(P.play); }
      else { video.pause(); pulse(P.pause); }
    }
    function skip(s) {
      const d = Number.isFinite(video.duration) ? video.duration : Infinity;
      video.currentTime = clamp(video.currentTime + s, 0, d);
      const r = s < 0 ? rippleL : rippleR;
      r.textContent = `${s > 0 ? "+" : "−"}${Math.abs(s)} seconds`;
      r.classList.remove("show");
      void r.offsetWidth;
      r.classList.add("show");
    }
    function setRate(r, fromSlider) {
      r = Math.round(clamp(r, MIN_RATE, MAX_RATE) / RATE_STEP) * RATE_STEP;
      video.playbackRate = Number(r.toFixed(2));
      show(`${Number(video.playbackRate.toFixed(2))}x`);
      if (!menu.hidden && page === "speed") {
        if (fromSlider) {   // keep the slider being dragged; just refresh the text and chips
          menu.querySelector(".bigrate").textContent = `${Number(video.playbackRate.toFixed(2))}x`;
          for (const c of menu.querySelectorAll(".chipbtn")) c.classList.toggle("active", Number(c.textContent.replace("x", "")) === video.playbackRate);
        } else renderMenu();
      }
    }
    function stepRate(dir) {
      const r = video.playbackRate;
      setRate(dir > 0 ? PRESETS.find((p) => p > r + 0.001) ?? MAX_RATE : [...PRESETS].reverse().find((p) => p < r - 0.001) ?? MIN_RATE);
    }
    function setVolume(v) {
      video.volume = clamp(Math.round(v * 100) / 100, 0, 1);
      video.muted = video.volume === 0;
      show(`Volume ${Math.round(video.volume * 100)}%`);
    }
    function setLoop(onOff) {
      video.loop = onOff;
      show(onOff ? "Loop on" : "Loop off");
      render();
    }
    function previous() {
      const b = ytButton("prev");
      if (video.currentTime > 3 || !b) video.currentTime = 0; else b.click();
    }
    function next() {
      const b = ytButton("next");
      if (b) b.click(); else show("No next video");
    }
    function captionTrack() {
      return [...video.textTracks].find((t) => t.kind === "subtitles" || t.kind === "captions") || null;
    }
    function toggleCaptions() {
      const t = captionTrack();
      if (!t) return show("No captions for this video");
      t.mode = t.mode === "showing" ? "hidden" : "showing";
      show(t.mode === "showing" ? "Captions on" : "Captions off");
    }
    // Chrome's own window instead of this one. The click here counts for the page too, so the
    // video can go straight from this window into Chrome's.
    function switchToStandard() {
      restore();
      video.disablePictureInPicture = false;
      video.removeAttribute("disablepictureinpicture");
      const request = video.requestPictureInPicture();
      win.close();
      request.catch(() => {});
    }

    function saveFrame() {
      try {
        const c = doc.createElement("canvas");
        c.width = video.videoWidth;
        c.height = video.videoHeight;
        c.getContext("2d").drawImage(video, 0, 0);
        c.toBlob((blob) => {
          if (!blob) return show("Couldn't save this frame");
          const a = doc.createElement("a");
          a.href = URL.createObjectURL(blob);
          const name = pageTitle().replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80) || "frame";
          a.download = `${name} ${fmt(video.currentTime).replace(/:/g, "-")}.png`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 10000);
          show("Frame saved");
        });
      } catch {
        show("This site doesn't allow saving frames");
      }
    }

    // ---------- seek bar ----------
    let scrubbing = false, showLeft = false;
    const ratioAt = (e) => {
      const r = rail.getBoundingClientRect();
      return clamp((e.clientX - r.left) / r.width, 0, 1);
    };
    function hoverAt(e) {
      const d = video.duration;
      if (!Number.isFinite(d)) return;
      const x = ratioAt(e);
      tip.textContent = fmt(x * d);
      const w = progress.clientWidth, tw = tip.offsetWidth || 40;
      tip.style.left = `${clamp(x * w, tw / 2, w - tw / 2)}px`;
      hoverFill.style.width = `${x * 100}%`;
    }
    on(progress, "pointermove", hoverAt);
    on(progress, "pointerdown", (e) => {
      if (!Number.isFinite(video.duration)) return;
      scrubbing = true;
      progress.setPointerCapture(e.pointerId);
      root.classList.add("scrubbing");
      video.currentTime = ratioAt(e) * video.duration;
      render();
    });
    on(progress, "pointermove", (e) => {
      if (!scrubbing) return;
      video.currentTime = ratioAt(e) * video.duration;
      render();
    });
    const stopScrub = () => { scrubbing = false; root.classList.remove("scrubbing"); };
    on(progress, "pointerup", stopScrub);
    on(progress, "pointercancel", stopScrub);
    on(progress, "click", (e) => e.stopPropagation());
    on(time, "click", (e) => { e.stopPropagation(); showLeft = !showLeft; render(); });

    // ---------- volume ----------
    on(volSlider, "input", () => { video.volume = Number(volSlider.value); video.muted = video.volume === 0; });
    on(volSlider, "click", (e) => e.stopPropagation());
    on(root, "wheel", (e) => {
      if (!menu.hidden && menu.contains(e.target)) return;
      e.preventDefault();
      setVolume((video.muted ? 0 : video.volume) + (e.deltaY < 0 ? 0.05 : -0.05));
      wake();
    }, { passive: false });

    // ---------- clicks on the picture: play / pause, double-click the sides to skip ----------
    let clickTimer = null;
    on(root, "click", (e) => {
      if (e.target !== root && e.target !== video && !center.contains(e.target) && !e.target.classList.contains("ripple")) return;
      if (e.target === replayBtn || replayBtn.contains(e.target)) return;
      if (clickTimer) return;
      clickTimer = setTimeout(() => { clickTimer = null; togglePlay(); }, 220);
    });
    on(root, "dblclick", (e) => {
      if (bar.contains(e.target) || menu.contains(e.target)) return;
      clearTimeout(clickTimer);
      clickTimer = null;
      const x = e.clientX / win.innerWidth;
      if (x < 0.4) skip(-10);
      else if (x > 0.6) skip(10);
      else root.classList.toggle("fill");
    });

    // ---------- keyboard (YouTube's keys) ----------
    on(doc, "keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target === volSlider || e.target.classList?.contains("rateslider")) {
        if (/^Arrow/.test(e.key)) return;   // let the slider handle its own arrows
      }
      const k = e.key;
      const d = video.duration;
      if (k === " " || k === "k" || k === "K") togglePlay();
      else if (k === "ArrowLeft") skip(-5);
      else if (k === "ArrowRight") skip(5);
      else if (k === "j" || k === "J") skip(-10);
      else if (k === "l" || k === "L") skip(10);
      else if (k === "ArrowUp") setVolume(video.volume + 0.05);
      else if (k === "ArrowDown") setVolume(video.volume - 0.05);
      else if (k === "m" || k === "M") video.muted = !video.muted;
      else if (k === ">" || k === "]") stepRate(1);
      else if (k === "<" || k === "[") stepRate(-1);
      else if (k === "c" || k === "C") toggleCaptions();
      else if (k === "f" || k === "F") root.classList.toggle("fill");
      else if (k === "N" && nextBtn) next();
      else if (k === "P" && prevBtn) previous();
      else if (k === "Escape") closeMenu();
      else if (k === "Home") video.currentTime = 0;
      else if (k === "End" && Number.isFinite(d)) video.currentTime = d;
      else if (/^[0-9]$/.test(k) && Number.isFinite(d)) video.currentTime = (Number(k) / 10) * d;
      else if (k === "," && video.paused) video.currentTime = Math.max(0, video.currentTime - 1 / 30);
      else if (k === "." && video.paused) video.currentTime += 1 / 30;
      else return;
      e.preventDefault();
      wake();
    });

    // ---------- controls hide while playing and the mouse is still ----------
    let idleTimer;
    function wake() {
      root.classList.remove("idle");
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (!video.paused && menu.hidden && !scrubbing) root.classList.add("idle");
      }, 2500);
    }
    on(doc, "mousemove", wake);
    on(doc, "mouseleave", () => { if (!video.paused && menu.hidden) root.classList.add("idle"); });

    // ---------- keep everything up to date ----------
    function render() {
      const d = video.duration, isLive = !Number.isFinite(d) || d <= 0;
      root.classList.toggle("islive", isLive);
      if (!isLive) {
        const pct = (video.currentTime / d) * 100;
        played.style.width = `${pct}%`;
        thumb.style.left = `${pct}%`;
        let end = 0;
        for (let i = 0; i < video.buffered.length; i++) {
          if (video.buffered.start(i) <= video.currentTime + 1) end = Math.max(end, video.buffered.end(i));
        }
        buffered.style.width = `${(end / d) * 100}%`;
        progress.setAttribute("aria-valuenow", String(Math.round(video.currentTime)));
        progress.setAttribute("aria-valuemax", String(Math.round(d)));
        time.textContent = showLeft ? `-${fmt(d - video.currentTime)} / ${fmt(d)}` : `${fmt(video.currentTime)} / ${fmt(d)}`;
      } else {
        time.textContent = fmt(video.currentTime);
      }
      const paused = video.paused;
      setIcon(playBtn, paused ? P.play : P.pause);
      playBtn.dataset.tip = paused ? "Play (K)" : "Pause (K)";
      root.classList.toggle("paused", paused);
      root.classList.toggle("ended", video.ended);
      const level = video.muted ? 0 : video.volume;
      setIcon(muteBtn, level === 0 ? P.muted : level < 0.5 ? P.volLow : P.volHigh);
      muteBtn.dataset.tip = level === 0 ? "Unmute (M)" : "Mute (M)";
      volSlider.value = String(level);
      volSlider.style.setProperty("--v", `${level * 100}%`);
      speedChip.textContent = `${Number(video.playbackRate.toFixed(2))}x`;
      loopBtn.classList.toggle("on", video.loop);
      loopBtn.dataset.tip = video.loop ? "Loop is on" : "Loop";
      if (nextBtn) nextBtn.hidden = !ytButton("next");
      title.textContent = pageTitle();
    }
    for (const t of ["timeupdate", "play", "pause", "ratechange", "volumechange", "durationchange", "loadedmetadata", "progress", "ended", "seeking"]) {
      on(video, t, render);
    }
    on(video, "waiting", () => root.classList.add("loading"));
    for (const t of ["playing", "canplay", "pause"]) on(video, t, () => root.classList.remove("loading"));
    on(video, "pause", wake);

    // Narrow windows drop the least important controls.
    function layout() {
      root.classList.toggle("narrow", win.innerWidth < 420);
      root.classList.toggle("tiny", win.innerWidth < 320);
    }
    on(win, "resize", layout);

    // ---------- closing: the video goes back to its place on the page ----------
    function restore() {
      if (restored) return;
      restored = true;
      reclaimWatch.disconnect();
      ac.abort();
      clearTimeout(idleTimer);
      clearTimeout(flashTimer);
      const playing = !video.paused;
      if (home.isConnected) {
        home.replaceWith(video);
        if (savedStyle == null) video.removeAttribute("style"); else video.setAttribute("style", savedStyle);
        if (playing && video.paused) video.play().catch(() => {});
      } else {
        home.remove();
        video.pause();   // the page moved on and there is nowhere to put it back
      }
    }
    on(win, "pagehide", restore);

    layout();
    render();
    wake();
  }

  const CSS = `
:root { color-scheme: dark; }
html, body { margin: 0; height: 100%; background: #000; overflow: hidden; }
body { font: 13px/1.3 Roboto, "YouTube Sans", "Segoe UI", Arial, sans-serif; color: #fff; user-select: none; -webkit-font-smoothing: antialiased; }
button { font: inherit; color: inherit; }
.root { position: fixed; inset: 0; overflow: hidden; }
.root.idle { cursor: none; }
.root > video {
  position: absolute !important; inset: 0 !important; left: 0 !important; top: 0 !important;
  width: 100% !important; height: 100% !important; max-width: none !important; max-height: none !important;
  margin: 0 !important; transform: none !important; object-fit: contain !important;
  display: block !important; opacity: 1 !important; visibility: visible !important; z-index: 0 !important;
}
.root.fill > video { object-fit: cover !important; }

/* top: title */
.top {
  position: absolute; left: 0; right: 0; top: 0; padding: 10px 14px 34px;
  background: linear-gradient(rgba(0,0,0,.7), rgba(0,0,0,.35) 55%, transparent);
  transition: opacity .25s; pointer-events: none;
}
.title { font-size: 15px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 2px rgba(0,0,0,.5); }
.site { margin-top: 2px; font-size: 11px; color: rgba(255,255,255,.7); }

/* middle: loading, big play/pause pop, replay */
.center { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
.center > * { grid-area: 1 / 1; }
.bigicon {
  width: 64px; height: 64px; border-radius: 50%; background: rgba(0,0,0,.55);
  display: grid; place-items: center; opacity: 0;
}
.bigicon svg { width: 36px; height: 36px; fill: #fff; }
.bigicon.pop { animation: pop .55s ease-out; }
@keyframes pop { 0% { opacity: .9; transform: scale(.8); } 100% { opacity: 0; transform: scale(1.4); } }
.spinner {
  width: 44px; height: 44px; border-radius: 50%; border: 4px solid rgba(255,255,255,.25); border-top-color: #fff;
  animation: spin .9s linear infinite; display: none;
}
.root.loading .spinner { display: block; }
@keyframes spin { to { transform: rotate(360deg); } }
.btn.replay { display: none; pointer-events: auto; width: 64px; height: 64px; border-radius: 50%; background: rgba(0,0,0,.6); }
.btn.replay svg { width: 38px; height: 38px; }
.root.ended .btn.replay { display: grid; }

/* double-click skip ripples */
.ripple {
  position: absolute; top: 0; bottom: 0; width: 38%; display: grid; place-items: center;
  font-size: 13px; font-weight: 600; opacity: 0; pointer-events: none;
  background: radial-gradient(ellipse at center, rgba(255,255,255,.18), transparent 70%);
}
.ripple.left { left: 0; border-radius: 0 50% 50% 0; }
.ripple.right { right: 0; border-radius: 50% 0 0 50%; }
.ripple.show { animation: ripple .7s ease-out; }
@keyframes ripple { 0% { opacity: 1; } 70% { opacity: 1; } 100% { opacity: 0; } }

.flash {
  position: absolute; top: 18%; left: 50%; transform: translateX(-50%);
  padding: 6px 14px; border-radius: 4px; background: rgba(0,0,0,.6);
  font-size: 14px; font-weight: 500; opacity: 0; transition: opacity .2s; pointer-events: none; white-space: nowrap;
}
.flash.show { opacity: 1; }
.root.menuopen .flash { display: none; }
.root.menuopen .btn:hover::before { display: none; }

/* bottom bar */
.bar {
  position: absolute; left: 0; right: 0; bottom: 0; padding: 40px 10px 4px;
  background: linear-gradient(transparent, rgba(0,0,0,.45) 45%, rgba(0,0,0,.8));
  transition: opacity .25s;
}
.root.idle .bar, .root.idle .top { opacity: 0; }
.root.idle .bar * { pointer-events: none; }

.progress { position: relative; height: 16px; margin: 0 4px; cursor: pointer; display: flex; align-items: center; touch-action: none; outline: none; }
.rail { position: relative; width: 100%; height: 3px; background: rgba(255,255,255,.25); transition: height .1s; }
.progress:hover .rail, .root.scrubbing .rail, .progress:focus-visible .rail { height: 5px; }
.rail > div { position: absolute; left: 0; top: 0; bottom: 0; width: 0; }
.buffered { background: rgba(255,255,255,.4); }
.hoverfill { background: rgba(255,255,255,.5); display: none; }
.progress:hover .hoverfill { display: block; }
.played { background: #ff0033; }
.thumb {
  position: absolute; top: 50%; width: 13px; height: 13px; margin: -6.5px 0 0 -6.5px; border-radius: 50%;
  background: #ff0033; transform: scale(0); transition: transform .1s;
}
.progress:hover .thumb, .root.scrubbing .thumb, .progress:focus-visible .thumb { transform: scale(1); }
.tip {
  position: absolute; bottom: 20px; transform: translateX(-50%); padding: 3px 7px; border-radius: 4px;
  background: rgba(28,28,28,.9); font-size: 12px; font-weight: 500; display: none; white-space: nowrap;
}
.progress:hover .tip, .root.scrubbing .tip { display: block; }
.root.islive .progress { visibility: hidden; height: 6px; }

.row { display: flex; align-items: center; justify-content: space-between; gap: 4px; height: 40px; }
.group { display: flex; align-items: center; min-width: 0; }
.btn {
  position: relative; display: grid; place-items: center; flex: none;
  width: 38px; height: 38px; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer;
  opacity: .92;
}
.btn:hover { opacity: 1; background: rgba(255,255,255,.12); }
.btn:focus-visible { outline: 2px solid #fff; outline-offset: -2px; }
.btn svg { width: 24px; height: 24px; fill: #fff; overflow: visible; }
.btn svg text { font: 700 7.2px Roboto, Arial, sans-serif; fill: #fff; }
.btn.play svg { width: 30px; height: 30px; }
.btn.skip.fwd svg path { transform: scale(-1, 1); transform-origin: 12px 12px; }
.btn.toggle.on svg { fill: #ff4e45; }
.btn.toggle.on::after { content: ""; position: absolute; bottom: 5px; left: 50%; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: #ff4e45; }
.btn.chip { width: auto; min-width: 44px; height: 26px; padding: 0 8px; border-radius: 13px; background: rgba(255,255,255,.14); font-size: 13px; font-weight: 600; }
.btn.chip:hover { background: rgba(255,255,255,.24); }
.btn[hidden] { display: none; }

/* tooltips, above the button */
.btn[data-tip]:hover::before, .time:hover::before {
  content: attr(data-tip); position: absolute; bottom: calc(100% + 8px); left: 50%; transform: translateX(-50%);
  padding: 4px 8px; border-radius: 4px; background: rgba(28,28,28,.92); font-size: 12px; font-weight: 500;
  white-space: nowrap; pointer-events: none; opacity: 1;
}
.group:last-child .btn:last-child:hover::before { left: auto; right: 0; transform: none; }
.group:first-child .btn:first-child:hover::before { left: 0; transform: none; }

/* volume: icon + slider that opens on hover, like YouTube */
.vol { display: flex; align-items: center; }
.volslider {
  -webkit-appearance: none; appearance: none; width: 0; height: 3px; margin: 0; opacity: 0;
  background: linear-gradient(to right, #fff var(--v, 100%), rgba(255,255,255,.3) var(--v, 100%));
  border-radius: 2px; cursor: pointer; transition: width .2s, opacity .2s, margin .2s;
}
.vol:hover .volslider, .volslider:focus { width: 64px; opacity: 1; margin: 0 8px 0 2px; }
.volslider::-webkit-slider-thumb { -webkit-appearance: none; width: 12px; height: 12px; border-radius: 50%; background: #fff; }

.time { position: relative; padding: 0 6px; border: 0; background: none; font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; cursor: pointer; opacity: .95; }
.live { display: none; align-items: center; gap: 6px; margin-left: 4px; font-size: 12px; font-weight: 600; }
.live::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: #ff0033; }
.root.islive .live { display: inline-flex; }

/* settings menu */
.menu {
  position: absolute; right: 10px; bottom: 64px; width: 250px; max-height: calc(100% - 80px); overflow: auto;
  padding: 6px 0; border-radius: 12px; background: rgba(28,28,28,.94); box-shadow: 0 4px 24px rgba(0,0,0,.5);
  scrollbar-width: thin;
}
.menu[hidden] { display: none; }
.item, .head {
  display: flex; align-items: center; gap: 12px; width: 100%; height: 40px; padding: 0 12px 0 14px;
  border: 0; background: none; text-align: left; cursor: pointer; font-size: 13px;
}
.item:hover, .head:hover { background: rgba(255,255,255,.1); }
.item svg, .head svg { width: 22px; height: 22px; fill: #fff; flex: none; }
.item .label, .head .label { flex: 1; font-weight: 500; }
.item .value { color: rgba(255,255,255,.75); }
.item .value:empty { display: none; }
.item > svg:last-child:not(:first-child) { width: 18px; height: 18px; fill: rgba(255,255,255,.75); }
.switch { position: relative; width: 34px; height: 14px; border-radius: 7px; background: rgba(255,255,255,.3); flex: none; }
.switch::after { content: ""; position: absolute; top: -3px; left: -2px; width: 20px; height: 20px; border-radius: 50%; background: #bbb; transition: transform .15s; }
.switch.on { background: rgba(255,0,51,.55); }
.switch.on::after { transform: translateX(18px); background: #ff0033; }
.head { border-bottom: 1px solid rgba(255,255,255,.12); margin-bottom: 4px; }
.bigrate { text-align: center; font-size: 22px; font-weight: 600; padding: 4px 0; }
.sliderrow { display: flex; align-items: center; gap: 8px; padding: 2px 12px 8px; }
.step { width: 30px; height: 30px; flex: none; border: 0; border-radius: 50%; background: rgba(255,255,255,.12); font-size: 18px; cursor: pointer; }
.step:hover { background: rgba(255,255,255,.22); }
.rateslider { flex: 1; min-width: 0; accent-color: #fff; cursor: pointer; }
.chips { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; padding: 4px 12px 8px; }
.chipbtn { height: 30px; border: 0; border-radius: 15px; background: rgba(255,255,255,.12); font-size: 12px; font-weight: 600; cursor: pointer; }
.chipbtn:hover { background: rgba(255,255,255,.22); }
.chipbtn.active { background: #fff; color: #0f0f0f; }

/* smaller windows */
.root.narrow .time { display: none; }
.root.narrow .volslider { display: none; }
.root.narrow .btn { width: 34px; height: 34px; }
.root.tiny .btn.skip, .root.tiny .btn.toggle { display: none; }
.root.tiny .top { display: none; }
.root.narrow .menu { right: 6px; left: 6px; width: auto; }
`;

  globalThis.__rsPipWindow = { open, supported };
})();
