// Shared by the popup and the service worker: pause or resume the media playing in another tab.

// Injected into the tab: pauses what is playing, or resumes what was paused this way.
// Also looks inside our PiP window, where a video lives in another document.
function mediaControl(action) {
  const docs = [document];
  const pipDoc = window.documentPictureInPicture?.window?.document;
  if (pipDoc) docs.push(pipDoc);
  const media = docs.flatMap((d) => [...d.querySelectorAll("video, audio")]);
  if (action === "pause") {
    const playing = media.filter((m) => !m.paused);
    for (const m of playing) { m.dataset.rsPaused = "1"; m.pause(); }
    return playing.length;
  }
  const ours = media.filter((m) => m.dataset.rsPaused);
  for (const m of ours) { delete m.dataset.rsPaused; m.play().catch(() => {}); }
  return ours.length;
}

// Returns how many media elements were paused or resumed; 0 if the tab can't be reached.
async function controlTab(tabId, action) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: mediaControl,
      args: [action],
    });
    return results.reduce((n, r) => n + (r.result || 0), 0);
  } catch {
    return 0; // no access to this site, or a browser page
  }
}

// Silences every tab playing sound: paused where the extension can reach it, muted elsewhere.
async function pauseAllTabs() {
  const tabs = await chrome.tabs.query({ audible: true });
  for (const tab of tabs) {
    if (!(await controlTab(tab.id, "pause"))) await chrome.tabs.update(tab.id, { muted: true });
  }
  return tabs.length;
}
