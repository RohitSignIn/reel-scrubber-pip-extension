// Injected into every frame of the active tab (popup button or Alt+P).
// Toggles Picture-in-Picture for the best video in this frame. The value of the last expression
// is returned to the extension: "entered", "exited", "none" or "error: …".
(async () => {
  try {
    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture();
      return "exited";
    }

    const area = (v) => {
      const r = v.getBoundingClientRect();
      const w = Math.min(r.right, innerWidth) - Math.max(r.left, 0);
      const h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
      return w > 0 && h > 0 ? w * h : 0;
    };

    // YouTube's main player first, then the playing, most visible video on the page.
    let video = document.querySelector("#movie_player .html5-main-video");
    if (!video) {
      let best = 0;
      for (const v of document.querySelectorAll("video")) {
        if (v.readyState === 0) continue;                 // nothing loaded yet
        const score = area(v) * (v.paused ? 1 : 2) + 1;   // +1 keeps off-screen videos as a last resort
        if (score > best) { best = score; video = v; }
      }
    }
    if (!video) return "none";

    // Sites like Instagram and Netflix switch PiP off on their players.
    video.disablePictureInPicture = false;
    video.removeAttribute("disablepictureinpicture");
    await video.requestPictureInPicture();
    return "entered";
  } catch (e) {
    return `error: ${e.message}`;
  }
})();
