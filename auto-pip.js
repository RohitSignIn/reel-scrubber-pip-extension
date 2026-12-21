// Auto Picture-in-Picture on YouTube and Instagram: leave the tab while a video plays with sound
// and Chrome pops it into a floating window by itself; come back and it returns to the page.
// It uses Chrome's own automatic PiP, which a page opts into by handling the media session's
// "enterpictureinpicture" action. Chrome decides when it may open (for example only for video
// playing with sound) and may ask the user once.
(() => {
  if (window.__reelScrubberAutoPip) return;
  window.__reelScrubberAutoPip = true;

  const MIN_SIZE = 150;   // ignore avatars and small previews
  let enabled = true;
  let controls = false;   // use our window with controls where it works (YouTube)
  let current = null;     // the video that last started playing or was unmuted
  let opened = false;     // the open PiP window was opened by this script

  const store = globalThis.chrome?.storage?.sync;
  store?.get({ autoPip: true, pipControls: false }).then((s) => {
    enabled = s.autoPip;
    controls = s.pipControls;
    register();
  }).catch(() => {});
  globalThis.chrome?.storage?.onChanged?.addListener((changes, area) => {
    if (area !== "sync") return;
    if (changes.pipControls) controls = changes.pipControls.newValue;
    if (changes.autoPip) { enabled = changes.autoPip.newValue; register(); }
  });

  function register() {
    try {
      navigator.mediaSession?.setActionHandler("enterpictureinpicture", enabled ? enter : null);
    } catch { /* this Chrome has no automatic PiP */ }
  }

  const big = (v) => v.offsetWidth >= MIN_SIZE && v.offsetHeight >= MIN_SIZE;

  // The video to pop out: the last one picked, if it still plays; else the biggest playing one.
  function pick() {
    if (current?.isConnected && !current.paused) return current;
    let best = null, area = 0;
    for (const v of document.querySelectorAll("video")) {
      const a = v.offsetWidth * v.offsetHeight;
      if (!v.paused && a > area) { best = v; area = a; }
    }
    return best;
  }

  async function enter() {
    if (!enabled || document.pictureInPictureElement || window.documentPictureInPicture?.window) return;
    const v = pick();
    if (!v) return;
    // On YouTube: our window with the seek bar, speed and volume (pip-window.js), like the
    // toolbar button. Chrome's own window is the fallback, and what Instagram gets.
    const pipWindow = globalThis.__rsPipWindow;
    if (controls && pipWindow?.supported(v)) {
      try {
        await pipWindow.open(v);
        opened = true;
        return;
      } catch { /* fall back to Chrome's window */ }
    }
    v.disablePictureInPicture = false;   // Instagram switches PiP off on its players
    v.removeAttribute("disablepictureinpicture");
    try {
      await v.requestPictureInPicture();
      opened = true;
    } catch { /* Chrome didn't allow it this time */ }
  }

  const note = (e) => {
    const v = e.target;
    if (v instanceof HTMLVideoElement && big(v) && !v.muted) current = v;
  };
  // Pages (YouTube) may set their own media session handlers when a video loads: set ours again.
  document.addEventListener("playing", (e) => { note(e); if (e.target instanceof HTMLVideoElement) register(); }, true);
  document.addEventListener("volumechange", note, true);
  document.addEventListener("leavepictureinpicture", () => { opened = false; }, true);
  window.documentPictureInPicture?.addEventListener("enter", (e) => {
    // Closed by the user from the window itself: forget it, so coming back doesn't close a later one.
    e.window.addEventListener("pagehide", () => { opened = false; }, { once: true });
  });

  // Back on the tab: close the window this script opened. One the user opened stays.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || !opened) return;
    opened = false;
    if (window.documentPictureInPicture?.window) window.documentPictureInPicture.window.close();
    else if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
  });

  register();
})();
