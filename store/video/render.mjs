// Renders the promo video, frame by frame, from the real extension UI.
//   node store/video/render.mjs footage            the two demo clips
//   node store/video/render.mjs wide|tall [t,t,…]  1920x1080 or 1080x1350; with times: still frames only
//   node store/video/render.mjs wide|tall scene=1,2  renders those scenes again and reuses the other frames
// Needs Node 22+, Google Chrome and ffmpeg (FFMPEG=path). Output: dist/video/.
import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = join(ROOT, "dist", "video");
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const CHROME = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const FPS = 30, WORKERS = 5;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".mp4": "video/mp4", ".svg": "image/svg+xml" };

const server = createServer((req, res) => {
  const path = normalize(join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (!path.startsWith(ROOT) || !existsSync(path) || statSync(path).isDirectory()) return res.writeHead(404).end();
  const size = statSync(path).size, m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || "");
  const head = { "Content-Type": TYPES[extname(path)] || "application/octet-stream", "Accept-Ranges": "bytes" };
  if (!m) { res.writeHead(200, { ...head, "Content-Length": size }); return createReadStream(path).pipe(res); }
  const a = +m[1], b = m[2] ? +m[2] : size - 1;
  res.writeHead(206, { ...head, "Content-Range": `bytes ${a}-${b}/${size}`, "Content-Length": b - a + 1 });
  createReadStream(path, { start: a, end: b }).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}/store/video`;

async function browser() {
  const profile = mkdtempSync(join(tmpdir(), "rs-video-"));
  const proc = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars",
    "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--force-color-profile=srgb", "about:blank"], { stdio: "ignore" });
  let port;
  for (let i = 0; i < 150 && !port; i++) { await sleep(100); try { port = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0].trim(); } catch { /* not yet */ } }
  const info = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const wait = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.method === "Runtime.exceptionThrown") console.log("PAGE ERROR", m.params.exceptionDetails.exception?.description?.slice(0, 300));
    if (wait.has(m.id)) { const [r, j] = wait.get(m.id); wait.delete(m.id); m.error ? j(new Error(m.error.message)) : r(m.result); }
  };
  const send = (method, params = {}) => new Promise((r, j) => { wait.set(++id, [r, j]); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || "page error");
    return r.result.value;
  };
  await send("Page.enable"); await send("Runtime.enable");
  await send("Page.setDownloadBehavior", { behavior: "deny" }).catch(() => {});
  const close = async () => { ws.close(); proc.kill(); await sleep(400); try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch { /* temp folder */ } };
  return { send, evaluate, close };
}

// Renders frames [from, to) of one page, in order, through the real mouse for hover and clicks.
async function capture({ url, w, h, scale, from, to, only, file }) {
  const b = await browser();
  try {
    await b.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: scale, mobile: false });
    await b.send("Page.addScriptToEvaluateOnNewDocument", { source: readFileSync(join(ROOT, "store/video/env.js"), "utf8") });
    await b.send("Page.navigate", { url });
    for (let i = 0; ; i++) { await sleep(100); if (await b.evaluate("window.__ready === true").catch(() => false)) break; if (i > 200) throw new Error("page never became ready: " + url); }
    let down = false, lastPos = "";
    const mouse = (type, m) => b.send("Input.dispatchMouseEvent", { type, x: m.x, y: m.y, button: m.down || type !== "mouseMoved" ? "left" : "none", buttons: m.down ? 1 : 0, clickCount: type === "mouseMoved" ? 0 : 1 });
    for (let f = from; f < to; f++) {
      const m = await b.evaluate(`renderAt(${f / FPS})`);
      if (m?.x != null) {
        if (lastPos !== `${m.x},${m.y}`) { lastPos = `${m.x},${m.y}`; await mouse("mouseMoved", { ...m, down }); }
        if (m.down !== down) { await mouse(m.down ? "mousePressed" : "mouseReleased", m); down = m.down; }
        await b.evaluate("window.settle?.()");
      }
      if (only && !only.includes(f)) continue;
      const { data } = await b.send("Page.captureScreenshot", { format: "jpeg", quality: 96, optimizeForSpeed: true });
      writeFileSync(file(f), Buffer.from(data, "base64"));
    }
  } finally { await b.close(); }
}
const pad = (n) => String(n).padStart(5, "0");
function ffmpeg(...args) { const r = spawnSync(FFMPEG, ["-y", "-loglevel", "error", ...args], { stdio: "inherit" }); if (r.status) throw new Error("ffmpeg failed"); }
async function pool(jobs) { const q = [...jobs]; const done = await Promise.allSettled(Array.from({ length: WORKERS }, async () => { while (q.length) await capture(q.shift()); })); const bad = done.find((d) => d.status === "rejected"); if (bad) throw bad.reason; }

const [mode, times] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const tmp = join(OUT, "frames-" + mode);   // kept, so one scene can be rendered again
mkdirSync(tmp, { recursive: true });
const file = (f) => join(tmp, `${pad(f)}.jpg`);
const split = (n, parts) => Array.from({ length: parts }, (_, i) => [Math.round(n * i / parts), Math.round(n * (i + 1) / parts)]);
const t0 = Date.now();
try {
  if (mode === "footage") {
    for (const [kind, w, h, secs] of [["reel", 720, 1280, 15], ["train", 1280, 720, 20]]) {
      await pool(split(secs * FPS, WORKERS).map(([from, to]) => ({ url: `${BASE}/footage.html?kind=${kind}`, w, h, scale: 1, from, to, file })));
      // Every frame is a keyframe, so the promo can jump to any of them exactly.
      ffmpeg("-framerate", `${FPS}`, "-i", join(tmp, "%05d.jpg"), "-frames:v", `${secs * FPS}`, "-c:v", "libx264", "-g", "1", "-crf", "15", "-pix_fmt", "yuv420p", "-movflags", "+faststart", join(OUT, `${kind}.mp4`));
      console.log(`${kind}.mp4`);
    }
  } else {
    const { SCENES } = await import("./scenes.js");
    const [w, h, scale] = mode === "tall" ? [720, 900, 1.5] : [1280, 720, 1.5];
    const total = Math.round(SCENES.at(-1).end * FPS);
    const again = times?.startsWith("scene=") ? times.slice(6).split(",").map(Number) : null;
    const only = again ? null : times?.split(",").map((t) => Math.round(+t * FPS));
    const jobs = SCENES.map((s, i) => ({ from: Math.round(s.start * FPS), to: Math.round(s.end * FPS), i }))
      .filter((j) => !again || again.includes(j.i))
      .filter((j) => !only || only.some((f) => f >= j.from && f < j.to))
      .map((j) => ({ url: `${BASE}/promo.html?format=${mode}&scene=${j.i}`, w, h, scale, from: j.from, to: only ? Math.max(...only.filter((f) => f < j.to)) + 1 : j.to, only, file: only ? (f) => join(OUT, `still-${mode}-${(f / FPS).toFixed(1)}.jpg`) : file }))
      .sort((a, b) => (b.to - b.from) - (a.to - a.from));
    await pool(jobs);
    const complete = Array.from({ length: total }, (_, f) => existsSync(file(f))).every(Boolean);
    if (!only && !complete) console.log("some scenes are not rendered yet: no video made");
    if (!only && complete) {
      ffmpeg("-framerate", `${FPS}`, "-i", join(tmp, "%05d.jpg"), "-i", join(OUT, "music.wav"), "-frames:v", `${total}`, "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p",
        "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", join(OUT, `reel-scrubber-promo-${mode}.mp4`));
      console.log(`reel-scrubber-promo-${mode}.mp4  ${total} frames`);
    }
  }
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} catch (e) { console.log("FAILED", e.message); process.exitCode = 1; await sleep(1500); } finally { server.close(); }
process.exit(process.exitCode || 0);
