// Runs before the extension's content.js on the homepage, so the live demo works without Chrome APIs.
(() => {
  // In-memory stand-in for chrome.storage.sync. Controls stay visible so touch screens can use them too.
  const data = { autoHide: false };
  const listeners = [];
  window.chrome = window.chrome || {};
  chrome.storage = {
    sync: {
      get: async (defaults) => ({ ...defaults, ...data }),
      set: async (patch) => {
        Object.assign(data, patch);
        const changes = Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, { newValue: v }]));
        listeners.forEach((fn) => fn(changes, "sync"));
      },
    },
    onChanged: { addListener: (fn) => listeners.push(fn) },
  };

  // N / B (next / previous reel) only make sense in a real feed; don't let them scroll this page.
  window.addEventListener("keydown", (e) => {
    if (/^[nb]$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) e.stopImmediatePropagation();
  }, true);
})();
