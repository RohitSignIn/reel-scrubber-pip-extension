// Runs in every frame before its own scripts: a clock the renderer moves by hand, so each video
// frame shows exactly the right moment, and stand-ins for the Chrome APIs the popup uses.
(() => {
  if (window.__tick) return;
  const EPOCH = new Date(2026, 11, 24, 22, 40).getTime();
  window.__real = { setTimeout: setTimeout.bind(window), raf: requestAnimationFrame.bind(window) };
  let now = 0, id = 0;
  const timers = new Map(), frames = new Map();
  performance.now = () => now;
  Date.now = () => EPOCH + now;
  window.setTimeout = (f, ms = 0, ...a) => { timers.set(++id, { at: now + ms, f: () => f(...a) }); return id; };
  window.setInterval = (f, ms = 0, ...a) => { timers.set(++id, { at: now + ms, every: Math.max(ms, 10), f: () => f(...a) }); return id; };
  window.clearTimeout = window.clearInterval = (n) => timers.delete(n);
  window.requestAnimationFrame = (f) => { frames.set(++id, f); return id; };
  window.cancelAnimationFrame = (n) => frames.delete(n);
  window.__tick = (ms) => {
    now = ms;
    for (const [n, t] of [...timers]) if (t.at <= now) { t.every ? (t.at = now + t.every) : timers.delete(n); t.f(); }
    const batch = [...frames.values()]; frames.clear(); batch.forEach((f) => f(now));
  };
  if (window.chrome?.storage) return;
  const c = (window.chrome = window.chrome || {}), data = { enabled: true, autoHide: false, rememberSpeed: false, skipStep: 5, autoNext: false, pipControls: true };
  const icon = (bg) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="4" fill="${bg}"/><path d="M6 4.6v6.8l5.4-3.4z" fill="#fff"/></svg>`);
  const tabs = [
    { id: 2, index: 3, windowId: 10, audible: true, mutedInfo: { muted: false }, title: "Night train to the coast", url: "https://www.youtube.com/watch", favIconUrl: icon("#ff0033") },
    { id: 3, index: 11, windowId: 10, audible: true, mutedInfo: { muted: false }, title: "Late night focus mix", url: "https://music.youtube.com/watch", favIconUrl: icon("#7c5cff") },
  ];
  const noop = { addListener() {} };
  c.storage = { sync: { get: async (d) => ({ ...d, ...data }), set: async (p) => { Object.assign(data, p); } }, session: { get: async () => ({}), set: async () => {}, remove: async () => {} }, onChanged: noop };
  c.runtime = { sendMessage: async (m) => (m.type === "speed" ? { rate: m.rate ?? 1 } : m.type === "sleep" ? { at: m.minutes ? Date.now() + m.minutes * 60000 : null } : { result: "entered" }) };
  c.tabs = {
    query: async (q) => (q?.audible ? tabs.filter((t) => t.audible) : [{ id: 1, windowId: 10 }]),
    get: async (n) => tabs.find((t) => t.id === n),
    update: async (n, p) => { const t = tabs.find((x) => x.id === n); if (t && "muted" in p) t.mutedInfo = { muted: p.muted }; return t; },
    onUpdated: noop, onRemoved: noop,
  };
  c.scripting = { executeScript: async ({ target, args }) => { const t = tabs.find((x) => x.id === target.tabId); if (t) t.audible = args?.[0] !== "pause"; return [{ result: 1 }]; } };
  c.windows = { getAll: async () => [{ id: 10 }], update: async () => {} };
  c.alarms = { get: async () => null };
  c.permissions = { contains: async () => true, request: async () => true };
  c.action = { setBadgeText: async () => {}, setTitle: async () => {} };
})();
