// Injected into every frame of the active tab (popup button or Alt+P), after pip-window.js.
// Toggles Picture-in-Picture for the best video in this frame. Where Chrome allows it, the video
// opens in our window with full controls (pip-window.js); otherwise in Chrome's standard PiP window.
// The value of the last expression is returned to the extension: "entered", "exited", "none" or "error: …".
(async () => {
  try {
    const dpip = window.documentPictureInPicture;
    if (dpip?.window) {
      dpip.window.close();
      return "exited";
    }
    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture();
      return "exited";
    }

    const video = pickVideo();
    if (!video) return "none";

    // Advanced (our player window) or Standard (Chrome's): asked for by the button that was
    // clicked, else the default from the popup. Instagram's own default is Standard, which our reel
    // controls (⏮ ⏭, keep playing) are built for; its Advanced button still gives the player.
    const kind = globalThis.__rsPipKind;
    globalThis.__rsPipKind = null;
    let wanted;
    if (kind) {
      wanted = kind === "advanced";
    } else {
      const settings = await globalThis.chrome?.storage?.sync?.get({ pipControls: false }).catch(() => null);
      wanted = (settings?.pipControls ?? false) && !/(^|\.)instagram\.com$/.test(location.hostname);
    }
    const pipWindow = globalThis.__rsPipWindow;
    if (wanted && pipWindow?.supported(video)) {
      try {
        await pipWindow.open(video);
        return "entered";
      } catch (e) {
        console.debug("Reel Scrubber: PiP window with controls failed, using Chrome's", e);
      }
    }

    // Sites like Instagram and Netflix switch PiP off on their players.
    video.disablePictureInPicture = false;
    video.removeAttribute("disablepictureinpicture");
    await video.requestPictureInPicture();
    return "entered";
  } catch (e) {
    return `error: ${e.message}`;
  }

  // YouTube's main player first, then the playing, most visible video on the page.
  function pickVideo() {
    const yt = document.querySelector("#movie_player .html5-main-video");
    if (yt) return yt;
    const area = (v) => {
      const r = v.getBoundingClientRect();
      const w = Math.min(r.right, innerWidth) - Math.max(r.left, 0);
      const h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
      return w > 0 && h > 0 ? w * h : 0;
    };
    let best = 0, video = null;
    for (const v of document.querySelectorAll("video")) {
      if (v.readyState === 0) continue;                 // nothing loaded yet
      const score = area(v) * (v.paused ? 1 : 2) + 1;   // +1 keeps off-screen videos as a last resort
      if (score > best) { best = score; video = v; }
    }
    return video;
  }
})();
