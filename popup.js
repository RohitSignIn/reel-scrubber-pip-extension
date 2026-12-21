// Popup: a main screen (PiP, now playing, speed) and a settings screen.
const DEFAULTS = {
  enabled: true, autoHide: true, rememberSpeed: false, skipStep: 5, autoNext: false,
  ytEnabled: true, ytAutoNext: true, pipControls: false, autoPip: true,
};

const $ = (id) => document.getElementById(id);
const statusEl = $("status");
const chips = [...document.querySelectorAll("#speed-chips button")];

const send = (msg) => chrome.runtime.sendMessage(msg).catch((e) => ({ error: e.message }));

async function currentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function showStatus(text, ok = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle("ok", ok);
}

// Friendlier text for the errors people actually hit.
function explain(error) {
  if (/cannot access|chrome:\/\/|extensions gallery|Cannot access contents/i.test(error)) {
    return "Chrome doesn't let extensions run on this page.";
  }
  if (/user gesture|activation/i.test(error)) return "Click the page once, then try again.";
  return `Couldn't open Picture-in-Picture: ${error}`;
}

// ---------- Picture-in-Picture ----------
const ALL_SITES = { origins: ["http://*/*", "https://*/*"] };
const accessBox = $("access");

let lastKind = null;
async function togglePip(kind = lastKind) {
  lastKind = kind;
  const tab = await currentTab();
  if (!tab?.id) return;
  showStatus("");
  accessBox.hidden = true;
  const { result, error } = await send({ type: "toggle-pip", tabId: tab.id, kind });
  if (result === "entered") window.close();
  else if (result === "exited") showStatus("Picture-in-Picture closed.", true);
  else if (result === "needs-access") accessBox.hidden = false;
  else if (result === "none") showStatus("No video found on this page.");
  else showStatus(explain(error || String(result).replace(/^error: /, "")));
}

const pipButtons = [$("pip-advanced"), $("pip-standard")];
for (const b of pipButtons) b.addEventListener("click", () => togglePip(b.dataset.kind));

// Which kind Alt+P and auto-PiP open (stored as pipControls: false = Advanced).
function renderKind(advanced) {
  for (const b of pipButtons) b.classList.toggle("default", (b.dataset.kind === "advanced") === advanced);
  for (const b of document.querySelectorAll("#pip-kind button")) {
    b.setAttribute("aria-checked", String((b.dataset.kind === "advanced") === advanced));
  }
}
for (const b of document.querySelectorAll("#pip-kind button")) {
  b.addEventListener("click", () => {
    const advanced = b.dataset.kind === "advanced";
    chrome.storage.sync.set({ pipControls: advanced });
    renderKind(advanced);
  });
}
chrome.storage.sync.get({ pipControls: false }).then((s) => renderKind(s.pipControls));

// Called straight from the click: Chrome only shows the permission prompt for a user action.
$("access-btn").addEventListener("click", () => {
  chrome.permissions.request(ALL_SITES).then(async (granted) => {
    if (!granted) {
      accessBox.hidden = true;
      return showStatus("Not allowed, so embedded players stay out of reach.");
    }
    await togglePip();
    if (statusEl.textContent === "No video found on this page.") {
      showStatus("Allowed. If the video still doesn't open, click a Picture-in-Picture button again.", true);
    }
  });
});

// Alt+P didn't open Picture-in-Picture and opened this popup instead: say why, and make the
// button the next step. A click here counts as a user action, which some sites (Netflix) need.
async function showPipIssue(tabId) {
  const { pipIssue } = await chrome.storage.session.get("pipIssue");
  if (!pipIssue) return;
  chrome.storage.session.remove("pipIssue");
  chrome.action.setBadgeText({ tabId: pipIssue.tabId, text: "" }).catch(() => {});
  chrome.action.setTitle({ tabId: pipIssue.tabId, title: "Reel Scrubber & PiP" }).catch(() => {});
  if (pipIssue.tabId !== tabId) return;
  lastKind = pipIssue.kind ?? null;
  const result = String(pipIssue.result);
  const error = result.replace(/^error: /, "");
  if (result === "needs-access") {
    if (!(await chrome.permissions.contains(ALL_SITES))) accessBox.hidden = false;
  } else if (result === "none") {
    showStatus("Alt+P found no video on this page. Start the video, then try again.");
  } else if (/user gesture|activation|not allowed|NotAllowed/i.test(error)) {
    showStatus("This site didn't let the shortcut start Picture-in-Picture. Click a button above instead.");
  } else {
    showStatus(explain(error));
  }
  (pipButtons.find((b) => b.dataset.kind === pipIssue.kind) || pipButtons.find((b) => b.classList.contains("default")))?.classList.add("nudge");
}

// ---------- playing now ----------
const playingList = $("playing");
const pausedHere = new Set(); // tabs paused from this popup, kept in the list so they can be resumed
const TABS_PERMISSION = { permissions: ["tabs"] };

const ICONS = {
  pause: "M6 19h4V5H6v14zm8-14v14h4V5h-4z",
  play: "M8 5v14l11-7z",
  sound: "M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05A4.5 4.5 0 0 0 16.5 12zM14 3.23v2.06a7 7 0 0 1 0 13.42v2.06A9 9 0 0 0 14 3.23z",
  muted: "M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12a9 9 0 0 0-7-8.77v2.06A7 7 0 0 1 19 12zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a9 9 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z",
};

function icon(name, cls) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  if (cls) s.setAttribute("class", cls);
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", ICONS[name]);
  s.append(p);
  return s;
}

function iconButton(name, label, onClick, on = false) {
  const b = document.createElement("button");
  b.className = "icon-btn" + (on ? " on" : "");
  b.title = label;
  b.setAttribute("aria-label", label);
  b.append(icon(name));
  b.addEventListener("click", onClick);
  return b;
}

async function togglePlay(tab) {
  if (pausedHere.has(tab.id)) {
    pausedHere.delete(tab.id);
    if (!(await controlTab(tab.id, "play"))) showStatus("Couldn't resume it from here. Open the tab to play it.");
  } else if (await controlTab(tab.id, "pause")) {
    pausedHere.add(tab.id);
  } else {
    // Sites the extension can't reach can still be silenced.
    await chrome.tabs.update(tab.id, { muted: true });
    showStatus("Couldn't pause this site from here, so it was muted instead.");
  }
  renderPlaying();
}

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}

async function renderPlaying() {
  const [audible, current, windows, canName] = await Promise.all([
    chrome.tabs.query({ audible: true }),
    currentTab(),
    chrome.windows.getAll(),
    chrome.permissions.contains(TABS_PERMISSION),
  ]);
  for (const t of audible) pausedHere.delete(t.id); // playing again
  const paused = (await Promise.all([...pausedHere].map((id) => chrome.tabs.get(id).catch(() => null)))).filter(Boolean);
  const tabs = [...audible, ...paused];
  const windowNo = new Map(windows.map((w, i) => [w.id, i + 1]));

  playingList.replaceChildren(...tabs.map((tab) => {
    const li = document.createElement("li");
    li.className = "tab";
    const isHere = tab.id === current?.id;
    const isPaused = pausedHere.has(tab.id);

    const go = document.createElement("button");
    go.className = "go";
    go.disabled = isHere;
    go.title = isHere ? "This tab" : "Go to this tab";
    if (tab.favIconUrl && /^(https?|data):/.test(tab.favIconUrl)) {
      const img = document.createElement("img");
      img.className = "fav";
      img.src = tab.favIconUrl;
      img.alt = "";
      img.addEventListener("error", () => img.replaceWith(icon("sound", "fav")));
      go.append(img);
    } else {
      go.append(icon("sound", "fav"));
    }
    const txt = document.createElement("span");
    txt.className = "txt";
    const t = document.createElement("span");
    t.className = "t";
    const where = windows.length > 1 ? ` \u00b7 window ${windowNo.get(tab.windowId)}` : "";
    t.textContent = tab.title || `Tab ${tab.index + 1}${where}`;
    const s = document.createElement("span");
    s.className = "s";
    const bits = [hostOf(tab.url), isHere ? "this tab" : tab.title ? `tab ${tab.index + 1}${where}` : "",
      isPaused ? "paused" : tab.mutedInfo?.muted ? "muted" : "playing"];
    s.textContent = bits.filter(Boolean).join(" \u00b7 ");
    txt.append(t, s);
    go.append(txt);
    go.addEventListener("click", async () => {
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
      window.close();
    });

    const muted = !!tab.mutedInfo?.muted;
    li.append(
      go,
      iconButton(isPaused ? "play" : "pause", isPaused ? "Resume" : "Pause", () => togglePlay(tab)),
      iconButton(muted ? "muted" : "sound", muted ? "Unmute" : "Mute", async () => {
        await chrome.tabs.update(tab.id, { muted: !muted });
        renderPlaying();
      }, muted),
    );
    return li;
  }));

  $("playing-note").hidden = tabs.length > 0;
  $("names-btn").hidden = canName || !tabs.some((t) => !t.title);
}

// Without the optional "tabs" permission Chrome hides the titles of most sites' tabs.
$("names-btn").addEventListener("click", () => {
  chrome.permissions.request(TABS_PERMISSION).then(() => renderPlaying());
});

let renderTimer;
const renderSoon = () => { clearTimeout(renderTimer); renderTimer = setTimeout(renderPlaying, 150); };
chrome.tabs.onUpdated.addListener((_id, info) => {
  if ("audible" in info || "mutedInfo" in info || "title" in info) renderSoon();
});
chrome.tabs.onRemoved.addListener(renderSoon);

// ---------- sleep timer ----------
const sleepSelect = $("sleep-select");
const sleepNote = $("sleep-note");
let sleepTicker;

function renderSleep(at) {
  clearInterval(sleepTicker);
  sleepSelect.value = at ? "on" : "0";
  sleepNote.hidden = !at;
  if (!at) return;
  const tick = () => {
    const mins = Math.max(1, Math.round((at - Date.now()) / 60000));
    const clock = new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    sleepNote.textContent = `Pauses everything at ${clock} (${mins} min)`;
  };
  tick();
  sleepTicker = setInterval(tick, 15000);
}

sleepSelect.addEventListener("change", async () => {
  const minutes = Number(sleepSelect.value) || 0;
  const { at, error } = await send({ type: "sleep", minutes });
  if (error) return showStatus(`Couldn't set the sleep timer: ${error}`);
  renderSleep(at);
});

// chrome.alarms is missing until the extension is reloaded after an update that added it.
if (chrome.alarms) chrome.alarms.get("sleep").then((a) => renderSleep(a?.scheduledTime ?? null));
else $("sleep-select").closest(".row").hidden = true;

// ---------- speed ----------
function renderSpeed(rate) {
  const has = typeof rate === "number";
  $("speed-value").textContent = has ? `${rate}x` : "–";
  for (const c of chips) {
    c.disabled = !has;
    c.classList.toggle("active", has && Number(c.dataset.rate) === rate);
  }
  $("speed-note").hidden = has;
}

for (const c of chips) {
  c.addEventListener("click", async () => {
    const tab = await currentTab();
    const rate = Number(c.dataset.rate);
    const { rate: applied } = await send({ type: "speed", tabId: tab.id, rate });
    renderSpeed(applied);
    // Keep Instagram's remembered speed in step with what was picked here.
    const { rememberSpeed } = await chrome.storage.sync.get(DEFAULTS);
    if (rememberSpeed && typeof applied === "number") chrome.storage.sync.set({ speed: applied });
  });
}

// ---------- screens ----------
function showView(name) {
  $("view-main").hidden = name !== "main";
  $("view-settings").hidden = name !== "settings";
  window.scrollTo(0, 0);
}
$("open-settings").addEventListener("click", () => showView("settings"));
$("close-settings").addEventListener("click", () => showView("main"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("view-settings").hidden) { e.preventDefault(); showView("main"); }
});
$("shortcuts-btn").addEventListener("click", () => chrome.tabs.create({ url: "chrome://extensions/shortcuts" }));

// ---------- settings ----------
async function loadSettings() {
  const s = await chrome.storage.sync.get(DEFAULTS);
  for (const key of ["enabled", "autoHide", "rememberSpeed", "autoNext", "ytEnabled", "ytAutoNext", "autoPip"]) {
    const box = $(`opt-${key}`);
    box.checked = s[key];
    box.addEventListener("change", () => chrome.storage.sync.set({ [key]: box.checked }));
  }
  const step = $("opt-skipStep");
  step.value = String(s.skipStep);
  step.addEventListener("change", () => chrome.storage.sync.set({ skipStep: Number(step.value) }));
}

(async () => {
  loadSettings();
  renderPlaying();
  const tab = await currentTab();
  if (!tab?.id) return renderSpeed(null);
  showPipIssue(tab.id);
  const { rate } = await send({ type: "speed", tabId: tab.id });
  renderSpeed(rate);
})();
