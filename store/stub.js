// Stand-in for the Chrome extension APIs, so the real extension UI can run in a normal page
// while the store screenshots are taken. Injected into every frame before its own scripts.
(() => {
  if (window.chrome && window.chrome.storage) return;
  const data = { enabled: true, autoHide: false, rememberSpeed: true, skipStep: 5, autoNext: true, speed: 1 };
  const listeners = [];
  const c = (window.chrome = window.chrome || {});
  c.storage = {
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
  c.runtime = { sendMessage: async (m) => (m.type === "speed" ? { rate: m.rate ?? 1.5 } : { result: "entered" }) };
  c.tabs = { query: async () => [{ id: 1 }] };
})();
