// Runs in Instagram's own page context, before Instagram's code (manifest: world MAIN, document_start).
// Instagram pauses its videos when you switch tabs or windows. That's right normally, but not while a
// reel plays in Picture-in-Picture, where the point is to keep watching from somewhere else.
// While a PiP window is open, the page is told it is still visible and focused.
(() => {
  const proto = Document.prototype;
  const hidden = Object.getOwnPropertyDescriptor(proto, "hidden");
  const state = Object.getOwnPropertyDescriptor(proto, "visibilityState");
  const hasFocus = proto.hasFocus;
  const pause = HTMLMediaElement.prototype.pause;
  const inPip = () => !!document.pictureInPictureElement;

  Object.defineProperty(proto, "hidden", {
    ...hidden,
    get() { return inPip() ? false : hidden.get.call(this); },
  });
  Object.defineProperty(proto, "visibilityState", {
    ...state,
    get() { return inPip() ? "visible" : state.get.call(this); },
  });
  proto.hasFocus = function () { return inPip() || hasFocus.call(this); };

  // Stop the "tab hidden" and "window lost focus" signals before Instagram's listeners see them.
  // Registered first, on window in the capture phase, so these run before anything else.
  // Coming back to the tab is let through, so auto-PiP (auto-pip.js) can close its window.
  window.addEventListener("visibilitychange", (e) => {
    if (inPip() && hidden.get.call(document)) e.stopImmediatePropagation();
  }, true);
  window.addEventListener("blur", (e) => { if (inPip() && e.target === window) e.stopImmediatePropagation(); }, true);

  // Last line of defence: while you're away from the tab, Instagram's own code can't pause the PiP video.
  // Pausing from the PiP window or media keys still works: those don't go through this function.
  HTMLMediaElement.prototype.pause = function () {
    const away = hidden.get.call(document) || !hasFocus.call(document);
    if (this === document.pictureInPictureElement && away) return;
    return pause.call(this);
  };
})();
