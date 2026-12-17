// Popup: PiP + speed for the current tab, and Instagram settings.
const DEFAULTS = { enabled: true, autoHide: true, rememberSpeed: false, skipStep: 5, autoNext: false };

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
$("pip-btn").addEventListener("click", async () => {
  const tab = await currentTab();
  if (!tab?.id) return;
  showStatus("");
  const { result, error } = await send({ type: "toggle-pip", tabId: tab.id });
  if (result === "entered") window.close();
  else if (result === "exited") showStatus("Picture-in-Picture closed.", true);
  else if (result === "none") showStatus("No video found on this page.");
  else showStatus(explain(error || String(result).replace(/^error: /, "")));
});

// ---------- speed ----------
function renderSpeed(rate) {
  const has = typeof rate === "number";
  $("speed-value").textContent = has ? `${rate}x` : "–";
  for (const c of chips) {
    c.disabled = !has;
    c.classList.toggle("active", has && Number(c.dataset.rate) === rate);
  }
  $("speed-note").textContent = has
    ? "Works on the video in this tab, on any site."
    : "No video playing in this tab.";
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

// ---------- settings ----------
async function loadSettings() {
  const s = await chrome.storage.sync.get(DEFAULTS);
  for (const key of ["enabled", "autoHide", "rememberSpeed", "autoNext"]) {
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
  const tab = await currentTab();
  if (!tab?.id) return renderSpeed(null);
  const { rate } = await send({ type: "speed", tabId: tab.id });
  renderSpeed(rate);
})();
