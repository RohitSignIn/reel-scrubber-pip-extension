// Service worker: Picture-in-Picture and speed control for the current tab, on any site,
// the keyboard shortcuts, and the sleep timer.
importScripts("media-control.js");

// Badge updates fail harmlessly if the tab has closed in the meantime.
const quiet = (p) => p?.catch?.(() => {});

// Optional access to all sites. Without it, scripts only reach the page's own frames, so a
// player embedded from another site (Crunchyroll, video embeds on blogs) is out of reach.
const ALL_SITES = { origins: ["http://*/*", "https://*/*"] };

// Injected into the top frame: is there a frame from another site big enough to be a player?
function hasForeignPlayerFrame() {
  return [...document.querySelectorAll("iframe, frame")].some((f) => {
    const r = f.getBoundingClientRect();
    if (r.width < 200 || r.height < 120) return false; // ads, buttons, trackers
    try { return !f.contentDocument; } catch { return true; }
  });
}

// True when no video was found but one may sit in a frame we can't reach yet.
async function needsAccess(tabId) {
  if (await chrome.permissions.contains(ALL_SITES)) return false;
  const [top] = await chrome.scripting.executeScript({ target: { tabId }, func: hasForeignPlayerFrame });
  return top?.result === true;
}

// Runs pip.js in every frame we can reach and reports the most useful outcome.
// kind: "advanced" (our player window), "standard" (Chrome's own window), or left out for the
// one picked in the popup (the default for Alt+P and auto-PiP).
async function togglePip(tabId, kind) {
  await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: (k) => { globalThis.__rsPipKind = k; },   // read by pip.js
    args: [kind ?? null],
  });
  const results = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    files: ["pip-window.js", "pip.js"],
  });
  const values = results.map((r) => r.result).filter(Boolean);
  const result = values.find((v) => v === "entered" || v === "exited")
    || values.find((v) => v.startsWith("error"))
    || "none";
  if (result === "none" && await needsAccess(tabId).catch(() => false)) return "needs-access";
  return result;
}

// Injected: reads (rate omitted) or sets the speed of the videos in one frame, including a video
// in our PiP window (another document).
function videoSpeed(rate) {
  const pipDoc = window.documentPictureInPicture?.window?.document;
  const videos = [document, pipDoc].filter(Boolean)
    .flatMap((d) => [...d.querySelectorAll("video")]).filter((v) => v.readyState > 0);
  if (!videos.length) return null;
  if (typeof rate === "number") for (const v of videos) v.playbackRate = rate;
  const main = videos.find((v) => !v.paused) || videos[0];
  return main.playbackRate;
}

async function speed(tabId, rate) {
  const results = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: videoSpeed,
    args: [rate ?? null],
  });
  const found = results.map((r) => r.result).find((v) => typeof v === "number");
  return found ?? null; // null → no video on the page
}

// Alt+P has no window of its own to explain a failure in, so a failure opens the popup with the
// reason and the Picture-in-Picture button ready: one click there works on sites (like Netflix)
// where the shortcut alone isn't allowed to start Picture-in-Picture.
async function pipFromShortcut(tab, kind) {
  let result;
  try {
    result = await togglePip(tab.id, kind);
  } catch (e) {
    result = `error: ${e.message}`;
  }
  if (result === "entered" || result === "exited") return;
  await chrome.storage.session.set({ pipIssue: { tabId: tab.id, result, kind: kind ?? null } });
  await chrome.action.openPopup().catch(() => {
    quiet(chrome.action.setBadgeText({ tabId: tab.id, text: "!" }));
    quiet(chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: "#ff0033" }));
    quiet(chrome.action.setTitle({ tabId: tab.id, title: "Picture-in-Picture didn't open. Click for details." }));
  });
}

// Alt+Shift+M: jump to the tab that is playing sound. Pressed again, it goes to the next one.
async function goToPlayingTab() {
  const playing = await chrome.tabs.query({ audible: true });
  if (!playing.length) return false;
  const [current] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  const i = playing.findIndex((t) => t.id === current?.id);
  const next = playing[(i + 1) % playing.length];
  await chrome.tabs.update(next.id, { active: true });
  await chrome.windows.update(next.windowId, { focused: true });
  return true;
}

// Alt+. / Alt+, : one step faster or slower, shown on the toolbar icon for a moment.
const STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
async function stepSpeed(tab, dir) {
  const now = await speed(tab.id).catch(() => null);
  if (typeof now !== "number") return flashBadge(tab.id, "–", "#555");
  const next = dir > 0 ? STEPS.find((s) => s > now + 0.01) ?? 3 : [...STEPS].reverse().find((s) => s < now - 0.01) ?? 0.25;
  const applied = await speed(tab.id, next);
  flashBadge(tab.id, `${applied}x`.replace(/^0\./, "."), "#ff0033");
}

function flashBadge(tabId, text, color) {
  quiet(chrome.action.setBadgeBackgroundColor({ tabId, color }));
  quiet(chrome.action.setBadgeText({ tabId, text }));
  setTimeout(() => quiet(chrome.action.setBadgeText({ tabId, text: "" })), 1500);
}

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command === "toggle-pip" && tab?.id) pipFromShortcut(tab);
  if (command === "toggle-pip-other" && tab?.id) {
    // The kind that Alt+P doesn't open (a key can be set at chrome://extensions/shortcuts).
    const { pipControls } = await chrome.storage.sync.get({ pipControls: false });
    pipFromShortcut(tab, pipControls ? "standard" : "advanced");
  }
  if (command === "speed-up" && tab?.id) stepSpeed(tab, 1);
  if (command === "speed-down" && tab?.id) stepSpeed(tab, -1);
  if (command === "go-to-playing" && !(await goToPlayingTab()) && tab?.id) {
    flashBadge(tab.id, "0", "#555");   // nothing is playing: say so instead of doing nothing
  }
});

// ---------- sleep timer ----------
// The popup sets an alarm named "sleep"; when it fires, everything playing is paused (or muted
// where the extension can't reach). While it runs, the icon shows "zz".
function showSleepBadge(on) {
  quiet(chrome.action.setBadgeBackgroundColor({ color: "#3a3a3a" }));
  quiet(chrome.action.setBadgeText({ text: on ? "zz" : "" }));
}

chrome.alarms?.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== "sleep") return;
  showSleepBadge(false);
  await pauseAllTabs();
});

chrome.alarms?.get("sleep").then((a) => showSleepBadge(!!a));   // after a browser restart

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  const fail = (e) => sendResponse({ error: e.message });
  if (msg?.type === "toggle-pip") {
    togglePip(msg.tabId, msg.kind).then((result) => sendResponse({ result }), fail);
    return true;
  }
  if (msg?.type === "sleep" && !chrome.alarms) {
    sendResponse({ error: "reload the extension on chrome://extensions to turn the sleep timer on" });
    return false;
  }
  if (msg?.type === "sleep") {
    // minutes: 0 turns the timer off
    const done = () => chrome.alarms.get("sleep").then((a) => { showSleepBadge(!!a); sendResponse({ at: a?.scheduledTime ?? null }); });
    chrome.alarms.clear("sleep").then(() => (msg.minutes > 0 ? chrome.alarms.create("sleep", { delayInMinutes: msg.minutes }) : null)).then(done, fail);
    return true;
  }
  if (msg?.type === "speed") {
    speed(msg.tabId, msg.rate).then((rate) => sendResponse({ rate }), fail);
    return true;
  }
});
