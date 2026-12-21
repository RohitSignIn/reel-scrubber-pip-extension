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
  // A YouTube tab playing music in the background, for the "Playing now" list.
  const music = {
    id: 2, index: 3, windowId: 10, audible: true, mutedInfo: { muted: false },
    title: "Lo-fi beats to study to", url: "https://www.youtube.com/watch",
    favIconUrl: "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="12" y="2" rx="3" fill="#ff0033"/><path d="M6.5 5.5v5l4-2.5z" fill="#fff"/></svg>'),
  };
  const noop = { addListener() {} };
  c.tabs = {
    query: async (q) => (q && q.audible ? [music] : [{ id: 1, windowId: 10 }]),
    get: async () => music,
    update: async () => music,
    onUpdated: noop,
    onRemoved: noop,
  };
  c.windows = { getAll: async () => [{ id: 10 }], update: async () => {} };
  c.alarms = { get: async () => null };
  c.permissions = { contains: async () => true, request: async () => true };
  c.storage.session = { get: async () => ({}), set: async () => {}, remove: async () => {} };
  c.action = { setBadgeText() {}, setTitle() {} };
})();
