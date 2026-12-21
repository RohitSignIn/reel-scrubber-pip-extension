// Builds the Chrome Web Store kit:
//   dist/reel-scrubber-pip-<version>.zip   the extension package to upload
//   store/images/*.png                     screenshots (1280x800) and promo tiles
// Run from anywhere:  node tools/build_store.mjs
// Needs Node 22+ and Google Chrome (or Edge). No npm packages.
import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync, createReadStream } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(ROOT, "manifest.json"), "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- 1. extension zip ----------
const PACKAGE = [
  "manifest.json", "background.js", "content.js", "styles.css", "keep-playing.js", "pip.js",
  "youtube.js", "youtube.css", "auto-pip.js", "media-control.js", "pip-window.js",
  "popup.html", "popup.css", "popup.js", "LICENSE",
  "icons/icon16.png", "icons/icon32.png", "icons/icon48.png", "icons/icon128.png",
];
function buildZip() {
  mkdirSync(join(ROOT, "dist"), { recursive: true });
  const out = join(ROOT, "dist", `reel-scrubber-pip-${manifest.version}.zip`);
  rmSync(out, { force: true });
  // Windows' own tar (bsdtar) writes zip files with -a; GNU tar from Git Bash can't.
  const tar = process.platform === "win32" ? join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe") : "zip";
  const args = process.platform === "win32" ? ["-a", "-cf", out, ...PACKAGE] : ["-q", out, ...PACKAGE];
  const r = spawnSync(tar, args, { cwd: ROOT, stdio: "inherit" });
  if (r.status !== 0) throw new Error("zip failed");
  console.log(`zip   dist/reel-scrubber-pip-${manifest.version}.zip  (${(statSync(out).size / 1024).toFixed(0)} KB)`);
}

// ---------- 2. static server (with Range, so videos can seek) ----------
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".mp4": "video/mp4", ".json": "application/json", ".svg": "image/svg+xml" };
function serve() {
  const server = createServer((req, res) => {
    const path = normalize(join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname)));
    if (!path.startsWith(ROOT) || !existsSync(path) || statSync(path).isDirectory()) { res.writeHead(404).end(); return; }
    const size = statSync(path).size;
    const headers = { "Content-Type": TYPES[extname(path)] || "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": "no-store" };
    const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
    if (m) {
      const start = m[1] ? Number(m[1]) : size - Number(m[2]);
      const end = m[1] && m[2] ? Number(m[2]) : size - 1;
      res.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 });
      createReadStream(path, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { ...headers, "Content-Length": size });
      createReadStream(path).pipe(res);
    }
  });
  return new Promise((r) => server.listen(0, "127.0.0.1", () => r(server)));
}

// ---------- 3. headless Chrome over the DevTools protocol ----------
function findBrowser() {
  const c = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
  ].filter(Boolean);
  const hit = c.find((p) => existsSync(p));
  if (!hit) throw new Error("Chrome not found; set CHROME_PATH");
  return hit;
}

async function launch() {
  const profile = mkdtempSync(join(tmpdir(), "rs-store-"));
  const proc = spawn(findBrowser(), [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--mute-audio",
    "--autoplay-policy=no-user-gesture-required", "--force-color-profile=srgb", "about:blank",
  ], { stdio: "ignore" });
  const portFile = join(profile, "DevToolsActivePort");
  // Chrome writes this file when it's listening; it can be locked for a moment while written.
  for (let i = 0; i < 150; i++) {
    await sleep(100);
    try {
      const port = readFileSync(portFile, "utf8").split("\n")[0].trim();
      if (port) return { proc, profile, port };
    } catch { /* not there or still locked */ }
  }
  throw new Error("Chrome didn't start");
}

async function openPage(port) {
  const info = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && waiting.has(msg.id)) {
      const { res, rej } = waiting.get(msg.id);
      waiting.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const n = ++id;
    waiting.set(n, { res, rej });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  return { send, close: () => ws.close() };
}

const SHOTS = [
  { file: "screenshot-1-seek-bar.png", scene: "seek", w: 1280, h: 800 },
  { file: "screenshot-2-speed.png", scene: "speed", w: 1280, h: 800 },
  { file: "screenshot-3-picture-in-picture.png", scene: "pip", w: 1280, h: 800 },
  { file: "screenshot-4-clips-and-loops.png", scene: "clips", w: 1280, h: 800 },
  { file: "screenshot-5-shortcuts.png", scene: "keys", w: 1280, h: 800 },
  { file: "promo-small-440x280.png", scene: "promo", w: 440, h: 280 },
  { file: "promo-marquee-1400x560.png", scene: "marquee", w: 1400, h: 560 },
];

async function buildImages() {
  const outDir = join(ROOT, "store", "images");
  mkdirSync(outDir, { recursive: true });
  const stub = readFileSync(join(ROOT, "store", "stub.js"), "utf8");
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const chrome = await launch();
  try {
    for (const s of SHOTS) {
      const page = await openPage(chrome.port);
      await page.send("Page.enable");
      await page.send("Page.setDownloadBehavior", { behavior: "deny" });
      await page.send("Emulation.setDeviceMetricsOverride", { width: s.w, height: s.h, deviceScaleFactor: 1, mobile: false });
      await page.send("Page.addScriptToEvaluateOnNewDocument", { source: stub });
      await page.send("Page.navigate", { url: `${base}/store/shots.html?s=${s.scene}` });
      let ready = false;
      for (let i = 0; i < 150 && !ready; i++) {
        await sleep(100);
        const r = await page.send("Runtime.evaluate", { expression: "window.__ready === true", returnByValue: true });
        ready = r.result.value;
      }
      if (!ready) throw new Error(`scene "${s.scene}" never became ready`);
      const hover = (await page.send("Runtime.evaluate", { expression: "window.__hover || null", returnByValue: true })).result.value;
      if (hover) {
        await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: hover.x - 40, y: hover.y });
        await sleep(60);
        await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: hover.x, y: hover.y });
        await sleep(450);
      }
      const { data } = await page.send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: s.w, height: s.h, scale: 1 } });
      writeFileSync(join(outDir, s.file), Buffer.from(data, "base64"));
      console.log(`image store/images/${s.file}  (${s.w}x${s.h})`);
      page.close();
    }
  } finally {
    chrome.proc.kill();
    server.close();
    await sleep(500);
    rmSync(chrome.profile, { recursive: true, force: true, maxRetries: 5 });
  }
}

buildZip();
await buildImages();
