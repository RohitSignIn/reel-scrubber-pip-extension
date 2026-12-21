// Reel Scrubber: one floating, video-player-style seek bar that follows the most visible video.
(() => {
  "use strict";

  const MIN_SIZE = 150;            // ignore tiny videos (avatars, previews)
  const IDLE_HIDE_MS = 2500;       // hide full controls after the mouse stops moving
  const CONTROLS_HEIGHT = 64;      // bottom strip of the video where the controls live
  const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];   // steps for [ / ]
  const PRESETS = [0.5, 1, 1.25, 1.5, 2, 3];                         // chips in the speed panel
  const MIN_RATE = 0.25, MAX_RATE = 4, RATE_STEP = 0.05;
  const rateLabel = (r) => `${Number(r.toFixed(2))}x`;

  // ---------- settings (shared with the popup) ----------
  const settings = { enabled: true, autoHide: true, rememberSpeed: false, skipStep: 5, speed: 1, autoNext: false };
  const store = globalThis.chrome?.storage?.sync;   // missing on the local test page
  if (store) {
    store.get(settings).then((s) => { Object.assign(settings, s); applySettings(); });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync") return;
      for (const [k, { newValue }] of Object.entries(changes)) settings[k] = newValue;
      applySettings();
    });
  }
  // After the extension is reloaded or updated, this script (still in the open tab) can no longer
  // reach chrome.storage; the setting then only applies until the page is reloaded.
  const save = (patch) => {
    Object.assign(settings, patch);
    try { store?.set(patch).catch(() => {}); } catch { /* extension context invalidated */ }
  };

  // ---------- icons ----------
  const ARROW = '<path d="M12 5V1.5L6.5 6 12 10.5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/>';
  const ICON = {
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.14v13.72L19 12z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
    back: (n) => `<svg viewBox="0 0 24 24">${ARROW}<text x="12" y="16.3" text-anchor="middle">${n}</text></svg>`,
    fwd: (n) => `<svg viewBox="0 0 24 24"><g transform="matrix(-1 0 0 1 24 0)">${ARROW}</g><text x="12" y="16.3" text-anchor="middle">${n}</text></svg>`,
    pip: '<svg viewBox="0 0 24 24"><path d="M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z"/></svg>',
    shot: '<svg viewBox="0 0 24 24"><path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z"/><path d="M9 2 7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z"/></svg>',
    rec: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16z"/></svg>',
    tri: '<svg viewBox="0 0 12 14"><path d="M0 0v14l12-7z"/></svg>',
  };

  // ---------- control bar ----------
  const bar = document.createElement("div");
  bar.className = "rs-bar rs-hidden";
  bar.innerHTML = `
    <div class="rs-track">
      <div class="rs-rail"><div class="rs-buffer"></div><div class="rs-fill"></div><div class="rs-ab"></div></div>
      <div class="rs-thumb"></div>
      <div class="rs-tip">0:00</div>
    </div>
    <div class="rs-row">
      <button class="rs-btn rs-play" title="Play / pause (Space, K)">${ICON.pause}</button>
      <button class="rs-btn rs-back"></button>
      <button class="rs-btn rs-fwd"></button>
      <span class="rs-time"><span class="rs-cur">0:00</span><span class="rs-of"> / <span class="rs-dur">0:00</span></span></span>
      <span class="rs-spacer"></span>
      <button class="rs-btn rs-speed" title="Playback speed ([ / ])">1x</button>
      <button class="rs-btn rs-shot" title="Save this frame as PNG (S)">${ICON.shot}</button>
      <button class="rs-btn rs-rec" title="Record a clip — click again to stop and save (C)">${ICON.rec}<span class="rs-rec-time"></span></button>
      <button class="rs-btn rs-pip" title="Picture-in-Picture (P)">${ICON.pip}</button>
    </div>
  `;

  // ---------- effects layer (sits exactly over the video) ----------
  const fx = document.createElement("div");
  fx.className = "rs-fx rs-hidden";
  fx.innerHTML = `
    <div class="rs-seek rs-seek-left"><div class="rs-arrows">${ICON.tri}${ICON.tri}${ICON.tri}</div><div class="rs-seek-text"></div></div>
    <div class="rs-seek rs-seek-right"><div class="rs-arrows">${ICON.tri}${ICON.tri}${ICON.tri}</div><div class="rs-seek-text"></div></div>
    <div class="rs-bezel"></div>
    <div class="rs-pill"></div>
  `;
  // ---------- speed panel (opens from the speed button) ----------
  const menu = document.createElement("div");
  menu.className = "rs-menu rs-hidden";
  menu.setAttribute("role", "dialog");
  menu.setAttribute("aria-label", "Playback speed");
  menu.innerHTML = `
    <div class="rs-menu-head">
      <button class="rs-menu-close" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M15.4 7.4 14 6l-6 6 6 6 1.4-1.4-4.6-4.6z"/></svg></button>
      <span>Playback speed</span>
    </div>
    <div class="rs-menu-value">1.00x</div>
    <div class="rs-menu-slider">
      <button class="rs-round rs-minus" aria-label="Slower">−</button>
      <input type="range" min="${MIN_RATE}" max="${MAX_RATE}" step="${RATE_STEP}" value="1" aria-label="Playback speed">
      <button class="rs-round rs-plus" aria-label="Faster">+</button>
    </div>
    <div class="rs-menu-chips">
      ${PRESETS.map((p) => `<button data-rate="${p}">${p % 1 ? p : p.toFixed(1)}${p === 1 ? "<small>Normal</small>" : ""}</button>`).join("")}
    </div>
  `;

  document.documentElement.append(fx, bar, menu);

  const q = (root, s) => root.querySelector(s);
  const track = q(bar, ".rs-track"), fill = q(bar, ".rs-fill"), buffer = q(bar, ".rs-buffer");
  const thumb = q(bar, ".rs-thumb"), tip = q(bar, ".rs-tip");
  const curEl = q(bar, ".rs-cur"), durEl = q(bar, ".rs-dur");
  const playBtn = q(bar, ".rs-play"), speedBtn = q(bar, ".rs-speed");
  const backBtn = q(bar, ".rs-back"), fwdBtn = q(bar, ".rs-fwd"), pipBtn = q(bar, ".rs-pip");
  const recBtn = q(bar, ".rs-rec"), recTime = q(bar, ".rs-rec-time"), abEl = q(bar, ".rs-ab");
  const bezel = q(fx, ".rs-bezel"), pill = q(fx, ".rs-pill");

  let active = null;       // the video the bar follows
  let dragging = false;
  let wasPlaying = false;
  let mouse = { x: -1, y: -1, t: 0 };

  function applySettings() {
    const n = settings.skipStep;
    backBtn.innerHTML = ICON.back(n);
    fwdBtn.innerHTML = ICON.fwd(n);
    backBtn.title = `Back ${n}s (←)`;
    fwdBtn.title = `Forward ${n}s (→)`;
    if (!document.pictureInPictureEnabled) pipBtn.style.display = "none";
  }
  applySettings();

  const fmt = (t) => {
    if (!isFinite(t) || t < 0) t = 0;
    const s = Math.floor(t % 60), m = Math.floor(t / 60) % 60, h = Math.floor(t / 3600);
    const ss = String(s).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
  };
  const fmtPrecise = (t) => `${fmt(t)}.${String(Math.floor((t % 1) * 100)).padStart(2, "0")}`;

  const duration = (v) => {
    if (isFinite(v.duration) && v.duration > 0) return v.duration;
    if (v.seekable && v.seekable.length) return v.seekable.end(v.seekable.length - 1);
    return 0;
  };

  // ---------- pick the most visible video ----------
  function visibleArea(v) {
    const r = v.getBoundingClientRect();
    if (r.width < MIN_SIZE || r.height < MIN_SIZE) return 0;
    const w = Math.min(r.right, innerWidth) - Math.max(r.left, 0);
    const h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    if (w <= 0 || h <= 0) return 0;
    // A video peeking in at the edge (e.g. under a sticky header) doesn't get the bar:
    // at least 30% of it (or of the screen, for huge videos) must be visible.
    const enough = 0.3 * Math.min(r.width * r.height, innerWidth * innerHeight);
    return w * h >= enough ? w * h : 0;
  }
  function pickVideo() {
    let best = null, bestScore = 0;
    for (const v of document.querySelectorAll("video")) {
      const score = visibleArea(v) * (v.paused ? 1 : 2); // prefer the playing one
      if (score > bestScore) { best = v; bestScore = score; }
    }
    return best;
  }

  // A newly shown reel starts at Instagram's speed; put the remembered one back.
  function onNewVideo(v) {
    seekState.total = 0;
    if (rec && rec.video !== v && document.pictureInPictureElement !== rec.video) stopRecording();
    if (ab.video && ab.video !== v) clearLoop(true);
    setupMediaSession();
    if (v && settings.rememberSpeed && v.playbackRate !== settings.speed) {
      v.playbackRate = settings.speed;
      v.defaultPlaybackRate = settings.speed;   // survives Instagram swapping the source
    }
  }

  // ---------- render loop ----------
  document.addEventListener("mousemove", (e) => { mouse = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true, capture: true });

  function layout(v) {
    const r = v.getBoundingClientRect();
    const left = Math.max(r.left, 0);
    const right = Math.min(r.right, innerWidth);
    const bottom = Math.min(r.bottom, innerHeight);
    bar.style.left = `${left}px`;
    bar.style.width = `${right - left}px`;
    bar.style.top = `${bottom - bar.offsetHeight}px`;
    Object.assign(fx.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    return r;
  }

  function render(v, r) {
    const d = duration(v), t = v.currentTime;
    const pct = d ? Math.min(100, (t / d) * 100) : 0;
    if (!dragging) {
      fill.style.width = `${pct}%`;
      thumb.style.left = `${pct}%`;
      curEl.textContent = fmt(t);
    }
    durEl.textContent = fmt(d);
    buffer.style.width = d && v.buffered.length
      ? `${Math.min(100, (v.buffered.end(v.buffered.length - 1) / d) * 100)}%`
      : "0%";
    speedBtn.textContent = rateLabel(v.playbackRate);
    if (menuOpen) renderMenu(v.playbackRate);
    const paused = v.paused ? "1" : "0";
    if (playBtn.dataset.paused !== paused) {
      playBtn.dataset.paused = paused;
      playBtn.innerHTML = v.paused ? ICON.play : ICON.pause;
    }
    pipBtn.classList.toggle("rs-on", document.pictureInPictureElement === v);
    recBtn.classList.toggle("rs-on", !!rec);
    bar.classList.toggle("rs-recording", !!rec);
    recTime.textContent = rec ? fmt((performance.now() - rec.started) / 1000) : "";
    if (ab.video === v && d) {
      abEl.style.display = "block";
      abEl.style.left = `${(ab.a / d) * 100}%`;
      abEl.style.width = ab.b != null ? `${((ab.b - ab.a) / d) * 100}%` : "2px";
      if (ab.b != null && t >= ab.b) v.currentTime = ab.a;   // frame-accurate loop while visible
    } else {
      abEl.style.display = "none";
    }
    bar.classList.toggle("rs-compact", bar.clientWidth < 400);
    bar.classList.toggle("rs-narrow", bar.clientWidth < 480); // room for the recording timer

    // Full controls while hovering the video, paused, or dragging; otherwise a thin progress line.
    const inside = mouse.x >= r.left && mouse.x <= r.right && mouse.y >= r.top && mouse.y <= r.bottom;
    const recent = performance.now() - mouse.t < IDLE_HIDE_MS;
    // Never hide while the pointer rests on the control area, or a click would fall through to the reel.
    const onControls = inside && mouse.y >= Math.min(r.bottom, innerHeight) - CONTROLS_HEIGHT;
    // Recording keeps the controls up so the blinking ● and timer are always in view.
    const full = !settings.autoHide || dragging || menuOpen || rec || v.paused || onControls || (inside && recent);
    bar.classList.toggle("rs-mini", !full);
  }

  function tick() {
    if (!dragging) {
      const next = settings.enabled ? pickVideo() : null;
      if (next !== active) { closeMenu(); active = next; onNewVideo(active); }
    }
    if (active && active.isConnected) {
      bar.classList.remove("rs-hidden");
      fx.classList.remove("rs-hidden");
      render(active, layout(active));
      if (menuOpen) positionMenu();
    } else {
      bar.classList.add("rs-hidden");
      fx.classList.add("rs-hidden");
      closeMenu();
    }
    requestAnimationFrame(tick);
  }

  // ---------- animations ----------
  const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  function showBezel(icon) {
    bezel.innerHTML = icon;
    restart(bezel, "rs-animate");
  }

  let pillTimer = 0;
  function showPill(text) {
    pill.textContent = text;
    pill.classList.add("rs-show");
    clearTimeout(pillTimer);
    pillTimer = setTimeout(() => pill.classList.remove("rs-show"), 900);
  }

  // Repeated presses in the same direction add up ("5 seconds" → "10 seconds").
  const seekState = { dir: 0, total: 0, timer: 0 };
  function showSeek(sec) {
    const dir = Math.sign(sec);
    if (seekState.dir !== dir) seekState.total = 0;
    seekState.dir = dir;
    seekState.total += Math.abs(sec);
    const el = q(fx, dir < 0 ? ".rs-seek-left" : ".rs-seek-right");
    q(fx, dir < 0 ? ".rs-seek-right" : ".rs-seek-left").classList.remove("rs-show");
    q(el, ".rs-seek-text").textContent = `${seekState.total} seconds`;
    restart(el, "rs-show");
    clearTimeout(seekState.timer);
    seekState.timer = setTimeout(() => { el.classList.remove("rs-show"); seekState.total = 0; }, 800);
  }

  // ---------- actions ----------
  function skip(sec) {
    const d = duration(active);
    active.currentTime = Math.max(0, Math.min(d ? d - 0.05 : Infinity, active.currentTime + sec));
    showSeek(sec);
  }

  function togglePlay() {
    if (active.paused) { active.play().catch(() => {}); showBezel(ICON.play); }
    else { active.pause(); showBezel(ICON.pause); }
  }

  function setSpeed(rate, { quiet = false } = {}) {
    rate = Math.round(Math.min(MAX_RATE, Math.max(MIN_RATE, rate)) * 100) / 100;
    active.playbackRate = rate;
    active.defaultPlaybackRate = rate;
    if (settings.rememberSpeed) save({ speed: rate });
    if (!quiet) showPill(rateLabel(rate));
  }
  // [ / ] go to the next step in SPEEDS, even from an in-between rate like 1.35x.
  function changeSpeed(dir) {
    const r = active.playbackRate;
    const next = dir > 0 ? SPEEDS.find((s) => s > r + 0.001) : [...SPEEDS].reverse().find((s) => s < r - 0.001);
    setSpeed(next ?? r);
  }

  // ---------- speed panel ----------
  let menuOpen = false;
  const slider = q(menu, "input[type=range]");
  const menuValue = q(menu, ".rs-menu-value");
  const chipEls = [...menu.querySelectorAll(".rs-menu-chips button")];

  function renderMenu(rate) {
    menuValue.textContent = `${rate.toFixed(2)}x`;
    if (document.activeElement !== slider) slider.value = rate;
    const pct = ((rate - MIN_RATE) / (MAX_RATE - MIN_RATE)) * 100;
    slider.style.setProperty("--rs-pct", `${pct}%`);
    for (const c of chipEls) c.classList.toggle("rs-active", Math.abs(Number(c.dataset.rate) - rate) < 0.001);
  }

  // Sits above the controls, right-aligned with the speed button, kept inside the video.
  function positionMenu() {
    const v = active.getBoundingClientRect();
    const b = speedBtn.getBoundingClientRect();
    const left = Math.max(v.left, 0) + 8;
    const right = Math.min(v.right, innerWidth) - 8;
    const width = Math.min(340, right - left);
    menu.style.width = `${width}px`;
    menu.style.left = `${Math.max(left, Math.min(b.right, right) - width)}px`;
    menu.style.top = `${Math.max(8, bar.getBoundingClientRect().top - menu.offsetHeight - 6)}px`;
  }

  function openMenu() {
    menuOpen = true;
    menu.classList.remove("rs-hidden");
    speedBtn.setAttribute("aria-expanded", "true");
    renderMenu(active.playbackRate);
    positionMenu();
  }
  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    menu.classList.add("rs-hidden");
    speedBtn.setAttribute("aria-expanded", "false");
  }

  slider.addEventListener("input", () => { setSpeed(Number(slider.value), { quiet: true }); renderMenu(active.playbackRate); });
  q(menu, ".rs-minus").addEventListener("click", () => setSpeed(active.playbackRate - RATE_STEP, { quiet: true }));
  q(menu, ".rs-plus").addEventListener("click", () => setSpeed(active.playbackRate + RATE_STEP, { quiet: true }));
  q(menu, ".rs-menu-close").addEventListener("click", closeMenu);
  for (const c of chipEls) c.addEventListener("click", () => setSpeed(Number(c.dataset.rate), { quiet: true }));

  // Close when clicking anywhere else, or on Escape.
  document.addEventListener("pointerdown", (e) => {
    if (menuOpen && !menu.contains(e.target) && !speedBtn.contains(e.target)) closeMenu();
  }, true);
  for (const type of ["click", "dblclick", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart", "touchend", "wheel"]) {
    menu.addEventListener(type, (e) => e.stopPropagation());
  }

  // Prefer clicking Instagram's own audio button so its icon stays in sync.
  function findAudioButton(v) {
    let node = v.parentElement;
    for (let depth = 0; node && depth < 8; depth++, node = node.parentElement) {
      for (const el of node.querySelectorAll("[aria-label]")) {
        if (bar.contains(el)) continue;
        if (/audio|mute|sound/i.test(el.getAttribute("aria-label"))) {
          return el.closest("button, [role=button]") || el;
        }
      }
    }
    return null;
  }
  function toggleMute() {
    const btn = findAudioButton(active);
    if (btn) btn.click();
    else active.muted = !active.muted;
    setTimeout(() => showPill(active.muted ? "Muted" : "Sound on"), 50);
  }

  function stepFrame(dir) {
    active.pause();
    active.currentTime = Math.max(0, active.currentTime + dir / 30); // ~1 frame at 30fps
    showPill(`${dir > 0 ? "Next" : "Previous"} frame · ${fmtPrecise(active.currentTime)}`);
  }

  async function togglePip() {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        showPill("Picture-in-Picture off");
      } else {
        active.disablePictureInPicture = false;   // Instagram turns PiP off on its players
        active.removeAttribute("disablepictureinpicture");
        await active.requestPictureInPicture();
        showPill("Picture-in-Picture on");
      }
    } catch (e) {
      showPill("Picture-in-Picture isn't available here");
    }
  }

  function download(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  const stamp = (t) => fmtPrecise(t).replace(/[:.]/g, "-");

  // ---------- clip recorder ----------
  // Instagram streams reels in pieces, so there is no single file to grab. Instead this records
  // what plays (picture + sound) into a .webm file, like a screen recording of just the video.
  let rec = null;   // { recorder, video, started, from }

  function startRecording() {
    const v = active;
    let stream;
    try {
      stream = v.captureStream();
    } catch {
      return showPill("This video can't be recorded");
    }
    const mimeType = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
      .find((t) => MediaRecorder.isTypeSupported(t));
    let recorder;
    try {
      recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 });
    } catch {
      return showPill("Recording isn't supported here");
    }
    const chunks = [];
    const session = { recorder, video: v, started: performance.now(), from: v.currentTime };
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      const secs = (performance.now() - session.started) / 1000;
      const blob = new Blob(chunks, { type: "video/webm" });
      if (!blob.size) return showPill("Nothing was recorded");
      download(blob, `reel-clip-${stamp(session.from)}.webm`);
      showPill(`Clip saved · ${fmt(secs)} long`);
    };
    recorder.start(500);
    rec = session;
    if (v.paused) v.play().catch(() => {});
    showPill("● Recording · press C or ● to stop");
  }

  function stopRecording() {
    if (!rec) return;
    const { recorder } = rec;
    rec = null;
    if (recorder.state !== "inactive") recorder.stop();
  }

  const toggleRecord = () => (rec ? stopRecording() : startRecording());

  // ---------- A-B loop ----------
  // A: 1st press marks the start, 2nd marks the end and starts looping, 3rd turns it off.
  const ab = { video: null, a: 0, b: null };
  function clearLoop(silent) {
    ab.video = null; ab.b = null;
    if (!silent) showPill("Loop off");
  }
  function markLoop() {
    const t = active.currentTime;
    if (ab.video !== active) {
      Object.assign(ab, { video: active, a: t, b: null });
      showPill(`Loop start ${fmt(t)} · press A to set the end`);
    } else if (ab.b == null && t > ab.a + 0.3) {
      ab.b = t;
      active.currentTime = ab.a;
      showPill(`Looping ${fmt(ab.a)} – ${fmt(ab.b)}`);
    } else if (ab.b == null) {
      ab.a = t;                                   // end before start: move the start instead
      showPill(`Loop start ${fmt(t)} · press A to set the end`);
    } else {
      clearLoop();
    }
  }

  // ---------- next / previous reel (also from the PiP window) ----------
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function scrollParent(el) {
    for (let n = el.parentElement; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 10) return n;
    }
    return document.scrollingElement;
  }

  let navigating = false;
  async function goReel(dir) {
    const from = document.pictureInPictureElement || active;
    if (!from || navigating) return;
    navigating = true;
    try {
      const wasPip = document.pictureInPictureElement === from;
      const list = [...document.querySelectorAll("video")]
        .filter((v) => { const r = v.getBoundingClientRect(); return r.width >= MIN_SIZE && r.height >= MIN_SIZE; })
        .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
      let target = list[list.indexOf(from) + dir] || null;
      const behavior = document.hidden ? "instant" : "smooth";
      if (target) target.scrollIntoView({ behavior, block: "center" });
      else scrollParent(from).scrollBy({ top: dir * (from.getBoundingClientRect().height || innerHeight), behavior });

      // Wait for the next reel to appear and load (Instagram adds it as you scroll).
      let found = null;
      for (let i = 0; i < 30 && !found; i++) {
        await sleep(150);
        const cand = (target?.isConnected && target) || pickVideo();
        if (cand && cand !== from && cand.readyState >= 1) found = cand;
      }
      if (!found) return;
      if (from !== found) from.pause();
      found.play().catch(() => {});
      if (wasPip) {
        found.disablePictureInPicture = false;
        found.removeAttribute("disablepictureinpicture");
        // Allowed without a click because a PiP window is already open.
        await found.requestPictureInPicture().catch(() => {});
      }
    } finally {
      navigating = false;
    }
  }

  // Adds ⏮ ⏭ (previous / next reel) and seek buttons to the PiP window and media keys.
  function setupMediaSession() {
    const ms = navigator.mediaSession;
    if (!ms) return;
    const target = () => document.pictureInPictureElement || active;
    const set = (action, fn) => { try { ms.setActionHandler(action, fn); } catch { /* unsupported action */ } };
    // Our own play / pause, so media keys always work on the PiP reel (see keep-playing.js).
    set("play", () => target()?.play().catch(() => {}));
    set("pause", () => target()?.pause());
    set("nexttrack", () => goReel(1));
    set("previoustrack", () => goReel(-1));
    set("seekbackward", () => { const v = target(); if (v) v.currentTime = Math.max(0, v.currentTime - settings.skipStep); });
    set("seekforward", () => { const v = target(); if (v) v.currentTime = Math.min(duration(v) || Infinity, v.currentTime + settings.skipStep); });
  }
  document.addEventListener("enterpictureinpicture", setupMediaSession, true);

  // ---------- auto-next + loop enforcement, also while the tab is in the background ----------
  // timeupdate keeps firing in hidden tabs (unlike the animation loop), so PiP keeps working.
  const lastTime = new WeakMap();
  let ignoreLoopUntil = 0;
  document.addEventListener("timeupdate", (e) => {
    const v = e.target;
    if (!(v instanceof HTMLVideoElement) || (v !== active && v !== document.pictureInPictureElement)) return;
    const t = v.currentTime, d = duration(v), prev = lastTime.get(v);
    lastTime.set(v, t);
    if (ab.video === v && ab.b != null) {
      if (t >= ab.b || t < ab.a - 0.5) v.currentTime = ab.a;
      return;
    }
    // Instagram loops reels: a jump from the very end back to the start means "finished".
    const looped = prev != null && d && prev > d - 1.2 && t < 1;
    if (settings.autoNext && looped && performance.now() > ignoreLoopUntil && !dragging) goReel(1);
  }, true);
  document.addEventListener("ended", (e) => {
    const v = e.target;
    if (settings.autoNext && (v === active || v === document.pictureInPictureElement)) goReel(1);
  }, true);

  // Saves the frame on screen as a PNG named after the time it was taken at.
  function saveFrame() {
    const v = active;
    if (!v.videoWidth) return showPill("Video not loaded yet");
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    try {
      canvas.getContext("2d").drawImage(v, 0, 0);
      canvas.toBlob((blob) => {
        if (!blob) return showPill("Couldn't capture this video");
        download(blob, `reel-frame-${stamp(v.currentTime)}.png`);
        showPill(`Frame saved · ${fmtPrecise(v.currentTime)}`);
      }, "image/png");
    } catch {
      showPill("Couldn't capture this video");      // cross-origin video taints the canvas
    }
  }

  // ---------- seeking with the mouse ----------
  const ratioAt = (clientX) => {
    const r = track.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width));
  };
  function previewAt(clientX) {
    if (!active) return null;
    const ratio = ratioAt(clientX);
    const t = ratio * duration(active);
    tip.textContent = fmt(t);
    const trackW = track.getBoundingClientRect().width;
    const half = tip.offsetWidth / 2;
    tip.style.left = `${Math.min(trackW - half, Math.max(half, ratio * trackW))}px`;
    return { ratio, t };
  }
  function seekTo(clientX) {
    const p = previewAt(clientX);
    if (!p) return;
    fill.style.width = `${p.ratio * 100}%`;
    thumb.style.left = `${p.ratio * 100}%`;
    curEl.textContent = fmt(p.t);
    ignoreLoopUntil = performance.now() + 800;   // a manual jump to 0:00 isn't "reel finished"
    active.currentTime = p.t;
  }

  // Keep Instagram from treating clicks on the bar as play/pause or navigation.
  for (const type of ["click", "dblclick", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart", "touchend"]) {
    bar.addEventListener(type, (e) => e.stopPropagation());
  }

  track.addEventListener("pointerdown", (e) => {
    if (!active || e.button !== 0) return;
    e.preventDefault();
    dragging = true;
    wasPlaying = !active.paused;
    active.pause();
    track.setPointerCapture(e.pointerId);
    bar.classList.add("rs-dragging");
    seekTo(e.clientX);
  });
  track.addEventListener("pointermove", (e) => (dragging ? seekTo(e.clientX) : previewAt(e.clientX)));
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    bar.classList.remove("rs-dragging");
    if (wasPlaying && active) active.play().catch(() => {});
  };
  track.addEventListener("pointerup", endDrag);
  track.addEventListener("pointercancel", endDrag);
  track.addEventListener("lostpointercapture", endDrag);

  const onClick = (el, fn) => el.addEventListener("click", () => active && fn());
  onClick(playBtn, togglePlay);
  onClick(backBtn, () => skip(-settings.skipStep));
  onClick(fwdBtn, () => skip(settings.skipStep));
  onClick(speedBtn, () => (menuOpen ? closeMenu() : openMenu()));
  onClick(q(bar, ".rs-shot"), saveFrame);
  onClick(pipBtn, togglePip);
  onClick(recBtn, toggleRecord);

  // ---------- keyboard ----------
  document.addEventListener("keydown", (e) => {
    const el = document.activeElement;
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    if (e.ctrlKey || e.metaKey || e.altKey || !active || !settings.enabled) return;
    if (menuOpen && e.key === "Escape") { closeMenu(); e.preventDefault(); e.stopPropagation(); return; }
    if (menuOpen && e.target === slider && /^Arrow/.test(e.key)) return;   // let arrows move the slider
    const step = e.shiftKey ? 1 : settings.skipStep;
    ignoreLoopUntil = performance.now() + 800;     // shortcuts like R or 0 jump to the start on purpose
    let handled = true;
    switch (e.key.length === 1 ? e.key.toLowerCase() : e.key) {
      case " ":
      case "k": togglePlay(); break;
      case "m": toggleMute(); break;
      case "p": togglePip(); break;
      case "s": saveFrame(); break;
      case "c": toggleRecord(); break;
      case "a": markLoop(); break;
      case "n": goReel(1); break;
      case "b": goReel(-1); break;
      case "ArrowLeft": skip(-step); break;
      case "ArrowRight": skip(step); break;
      case "j": skip(-10); break;
      case "l": skip(10); break;
      case ",": stepFrame(-1); break;
      case ".": stepFrame(1); break;
      case "[": case "<": changeSpeed(-1); break;
      case "]": case ">": changeSpeed(1); break;
      case "\\": setSpeed(1); break;
      case "r":
        active.currentTime = 0; active.play().catch(() => {}); showPill("Restarted"); break;
      default:
        if (/^[0-9]$/.test(e.key)) {           // 0–9 jumps to 0%–90%
          active.currentTime = (Number(e.key) / 10) * duration(active);
          showPill(`${e.key}0% · ${fmt(active.currentTime)}`);
        } else handled = false;
    }
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  requestAnimationFrame(tick);
})();
