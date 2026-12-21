// YouTube: a loop button and an A-B loop in the player, plus next / previous video in the
// Picture-in-Picture window and auto-next while watching in PiP.
// Elements are built with DOM calls only: YouTube's Trusted Types policy blocks innerHTML.
(() => {
  if (window.__reelScrubberYT) return;
  window.__reelScrubberYT = true;

  const settings = { ytEnabled: true, ytAutoNext: true };
  const store = globalThis.chrome?.storage?.sync;
  store?.get(settings).then((s) => { Object.assign(settings, s); ensureButtons(); });
  globalThis.chrome?.storage?.onChanged?.addListener((changes, area) => {
    if (area !== "sync") return;
    for (const k of Object.keys(settings)) if (changes[k]) settings[k] = changes[k].newValue;
    ensureButtons();
  });

  const player = () => document.querySelector("#movie_player");
  // While the video plays in our PiP window it lives in that window's document, so the last one
  // found in the page is kept.
  let lastVideo = null;
  const video = () => {
    const v = document.querySelector("#movie_player video.html5-main-video");
    if (v) lastVideo = v;
    return v || (lastVideo && lastVideo.ownerDocument !== document ? lastVideo : null);
  };
  const inPip = (v) => !!v && (document.pictureInPictureElement === v || v.ownerDocument !== document);
  const isAd = () => !!player()?.classList.contains("ad-showing");
  const videoId = () => new URLSearchParams(location.search).get("v");
  const fmt = (s) => {
    s = Math.max(0, s || 0);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
    return (h ? `${h}:${String(m).padStart(2, "0")}` : `${m}`) + `:${String(sec).padStart(2, "0")}`;
  };

  // ---------- small DOM helpers ----------
  const NS = "http://www.w3.org/2000/svg";
  function svg(d) {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", d);
    s.append(p);
    return s;
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  // ---------- toast ----------
  let toast, toastTimer;
  function showToast(text) {
    const p = player();
    if (!p) return;
    if (!toast || !p.contains(toast)) { toast = el("div", "rs-yt-toast"); p.append(toast); }
    toast.textContent = text;
    toast.classList.add("rs-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("rs-show"), 1600);
  }

  // ---------- loop the whole video ----------
  // Uses the video's own loop flag, the same one YouTube's right-click "Loop" sets, so the two
  // stay in sync. It stays on for the next videos you open until you turn it off.
  let loopAll = false;
  function setLoop(on) {
    loopAll = on;
    const v = video();
    if (v && !isAd()) v.loop = on;
    if (on) clearAB(true);
    showToast(on ? "Loop on · this video repeats" : "Loop off");
    render();
  }

  // ---------- A-B loop: 1st press = start, 2nd = end (starts looping), 3rd = off ----------
  const ab = { id: null, a: null, b: null };
  function clearAB(silent) {
    const had = ab.a != null;
    Object.assign(ab, { id: null, a: null, b: null });
    if (had && !silent) showToast("A-B loop off");
    render();
  }
  function markAB() {
    const v = video();
    if (!v || isAd()) return;
    const t = v.currentTime;
    if (ab.a == null || ab.id !== videoId()) {
      Object.assign(ab, { id: videoId(), a: t, b: null });
      showToast(`Loop start ${fmt(t)} · press A again for the end`);
    } else if (ab.b == null && t > ab.a + 0.5) {
      ab.b = t;
      if (loopAll) { loopAll = false; v.loop = false; }
      v.currentTime = ab.a;
      showToast(`Looping ${fmt(ab.a)} – ${fmt(ab.b)}`);
    } else if (ab.b == null) {
      ab.a = t;                                  // end before start: move the start instead
      showToast(`Loop start ${fmt(t)} · press A again for the end`);
    } else {
      clearAB();
      return;
    }
    render();
  }

  // ---------- player buttons + A-B marker on the progress bar ----------
  let loopBtn, abBtn, marker;
  const LOOP_ICON = "M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z";

  function makeButtons() {
    loopBtn = el("button", "ytp-button rs-yt-btn rs-yt-loop");
    loopBtn.append(svg(LOOP_ICON));
    loopBtn.addEventListener("click", (e) => { e.stopPropagation(); setLoop(!video()?.loop); });

    abBtn = el("button", "ytp-button rs-yt-btn rs-yt-abbtn");
    abBtn.append(el("span", "rs-yt-ab-label", "A-B"));
    abBtn.addEventListener("click", (e) => { e.stopPropagation(); markAB(); });

    marker = el("div", "rs-yt-marker");
  }

  function ensureButtons() {
    const controls = document.querySelector("#movie_player .ytp-right-controls");
    if (!settings.ytEnabled) {
      loopBtn?.remove(); abBtn?.remove(); marker?.remove();
      return;
    }
    if (!controls) return;
    if (!loopBtn) makeButtons();
    if (!controls.contains(loopBtn)) controls.prepend(abBtn, loopBtn);
    const bar = document.querySelector("#movie_player .ytp-progress-bar");
    if (bar && !bar.contains(marker)) bar.append(marker);
    render();
  }

  function render() {
    if (!loopBtn) return;
    const v = video();
    const on = !!v?.loop;
    loopBtn.classList.toggle("rs-on", on);
    loopBtn.title = on ? "Loop is on: click to turn off" : "Loop this video";
    loopBtn.setAttribute("aria-label", loopBtn.title);
    loopBtn.setAttribute("aria-pressed", String(on));

    const half = ab.a != null && ab.b == null, full = ab.b != null;
    abBtn.classList.toggle("rs-half", half);
    abBtn.classList.toggle("rs-on", full);
    abBtn.title = full ? "Looping a part: click to turn off (A)"
      : half ? "Click again to set the end of the loop (A)"
      : "Loop a part: click at the start, then at the end (A)";
    abBtn.setAttribute("aria-label", abBtn.title);

    const d = v?.duration;
    if (ab.a != null && d > 0) {
      const a = (ab.a / d) * 100, b = ((ab.b ?? ab.a) / d) * 100;
      marker.style.left = `${a}%`;
      marker.style.width = `${Math.max(0, b - a)}%`;
      marker.classList.toggle("rs-half", half);
      marker.style.display = "block";
    } else if (marker) {
      marker.style.display = "none";
    }
  }

  // YouTube rebuilds parts of the page as you move between videos.
  setInterval(ensureButtons, 1000);
  document.addEventListener("yt-navigate-finish", () => {
    if (ab.id && ab.id !== videoId()) clearAB(true);
    ensureButtons();
  });

  // ---------- keyboard: A for the A-B loop (YouTube doesn't use A) ----------
  document.addEventListener("keydown", (e) => {
    if (!settings.ytEnabled || e.key.toLowerCase() !== "a" || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (!video() || !/^\/watch/.test(location.pathname)) return;
    markAB();
    e.preventDefault();
  }, true);

  // ---------- keep loops going (timeupdate also fires in background tabs and in PiP) ----------
  function onTimeUpdate(e) {
    const v = e.target;
    if (v !== video()) return;
    if (isAd()) { if (v.loop && loopAll) v.loop = false; return; }
    if (loopAll && !v.loop) v.loop = true;              // YouTube resets it when a new video loads
    if (ab.b != null) {
      if (ab.id !== videoId()) clearAB(true);
      else if (v.currentTime >= ab.b || v.currentTime < ab.a - 0.5) v.currentTime = ab.a;
    }
    if (loopBtn && loopBtn.classList.contains("rs-on") !== v.loop) render();   // right-click "Loop" changed it
  }

  // ---------- next / previous video ----------
  function nextVideo() {
    const btn = document.querySelector("#movie_player .ytp-next-button");
    if (btn && btn.getAttribute("aria-disabled") !== "true" && btn.getAttribute("href")) { btn.click(); return true; }
    // No next button (e.g. not a playlist and autoplay is off): take the first suggested video.
    const link = document.querySelector('#secondary a[href^="/watch?v="], #related a[href^="/watch?v="]');
    if (link) { link.click(); return true; }
    return false;
  }
  function previousVideo() {
    const v = video();
    const prev = document.querySelector("#movie_player .ytp-prev-button");
    const hasPrev = prev && prev.getAttribute("href") && getComputedStyle(prev).display !== "none";
    if (v && (v.currentTime > 3 || !hasPrev)) v.currentTime = 0;   // like music players: restart first
    else prev.click();
  }

  // ⏮ ⏭ and seek buttons in the PiP window (and media keys). YouTube sets its own handlers when a
  // video loads, so ours are set again each time one starts playing.
  function setupMediaSession() {
    const ms = navigator.mediaSession;
    if (!ms) return;
    const set = (action, fn) => { try { ms.setActionHandler(action, fn); } catch { /* unsupported */ } };
    set("nexttrack", () => nextVideo());
    set("previoustrack", () => previousVideo());
    set("seekbackward", () => { const v = video(); if (v) v.currentTime = Math.max(0, v.currentTime - 10); });
    set("seekforward", () => { const v = video(); if (v) v.currentTime = Math.min(v.duration || Infinity, v.currentTime + 10); });
  }
  const resetSession = (e) => { if (e.target === video()) setTimeout(setupMediaSession, 300); };

  // ---------- auto-next while watching in Picture-in-Picture ----------
  // YouTube's own autoplay may stop at the end screen, especially in a background tab.
  function onEnded(e) {
    const v = e.target;
    if (v !== video() || !settings.ytAutoNext || isAd()) return;
    if (!inPip(v) || loopAll || ab.b != null) return;
    const id = videoId();
    setTimeout(() => {
      // Only if YouTube hasn't moved on by itself in the meantime.
      if (videoId() === id && v.ended && inPip(v)) nextVideo();
    }, 1500);
  }

  // ---------- Chrome's standard PiP across videos ----------
  // If YouTube swaps in a new <video> for the next video while one is in Chrome's PiP window,
  // move PiP over to it. Allowed without a click because PiP is still open in this tab.
  function followPip(e) {
    const v = e.target;
    const pip = document.pictureInPictureElement;
    if (!(v instanceof HTMLVideoElement) || !pip || pip === v || v !== video()) return;
    if (pip.isConnected && !pip.paused) return;          // the old one is still playing: leave it
    v.disablePictureInPicture = false;
    v.requestPictureInPicture().catch(() => {});
  }
  document.addEventListener("playing", followPip, true);

  // ---------- video events ----------
  const handlers = { timeupdate: onTimeUpdate, ended: onEnded, playing: resetSession, enterpictureinpicture: resetSession };
  for (const [type, fn] of Object.entries(handlers)) document.addEventListener(type, fn, true);
  // In our PiP window (another document) the video's events don't reach this page, so they are
  // also heard on the video itself, and handled there only while it is away.
  const watched = new WeakSet();
  setInterval(() => {
    const v = video();
    if (!v || watched.has(v)) return;
    watched.add(v);
    for (const [type, fn] of Object.entries(handlers)) {
      v.addEventListener(type, (e) => { if (v.ownerDocument !== document) fn(e); });
    }
  }, 1000);
})();
