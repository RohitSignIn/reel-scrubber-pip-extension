// Service worker: Picture-in-Picture and speed control for the current tab, on any site.

// Runs pip.js in every frame and reports the most useful outcome.
async function togglePip(tabId) {
  const results = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    files: ["pip.js"],
  });
  const values = results.map((r) => r.result).filter(Boolean);
  return values.find((v) => v === "entered" || v === "exited")
    || values.find((v) => v.startsWith("error"))
    || "none";
}

// Injected: reads (rate omitted) or sets the speed of the videos in one frame.
function videoSpeed(rate) {
  const videos = [...document.querySelectorAll("video")].filter((v) => v.readyState > 0);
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

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== "toggle-pip" || !tab?.id) return;
  try {
    await togglePip(tab.id);
  } catch (e) {
    console.warn("PiP failed:", e); // e.g. chrome:// pages, where scripts can't run
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  const fail = (e) => sendResponse({ error: e.message });
  if (msg?.type === "toggle-pip") {
    togglePip(msg.tabId).then((result) => sendResponse({ result }), fail);
    return true;
  }
  if (msg?.type === "speed") {
    speed(msg.tabId, msg.rate).then((rate) => sendResponse({ rate }), fail);
    return true;
  }
});
