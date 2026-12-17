# 🎬 Reel Scrubber & PiP

A Chrome / Edge extension with two parts:

- **Picture-in-Picture and speed control on any site:** YouTube, Instagram, Netflix, Hotstar, Crunchyroll and most other video sites.
- **A full seek bar for Instagram reels:** drag to any moment, skip, step frame by frame, change speed, save frames.

🌐 **Website & live demo:** https://reelscrubber.bhagwansingh.dev · [Privacy policy](https://reelscrubber.bhagwansingh.dev/privacy)

## 📥 Install

1. Download or clone this repository:

   ```bash
   git clone https://github.com/RohitSignIn/reel-scrubber-pip-extension.git
   ```

2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and pick the cloned folder.
5. Pin the extension to the toolbar, then refresh any open Instagram tab.

## ▶️ Picture-in-Picture (any site)

- Click the extension icon and press **Picture-in-Picture**. Press it again to close.
- Or press **Alt + P** on any page. You can change this shortcut at `chrome://extensions/shortcuts`.
- The popup also has **playback speed** buttons (0.5x–2x) for the video in the current tab.

## 📱 Instagram seek bar

Move the mouse over a reel to see the controls. While the reel plays they shrink to a thin red progress line.

- Drag or click the bar to jump; hover to see the time
- Play/pause, back/forward (5, 10 or 15s, set in the popup), save frame, Picture-in-Picture
- Click the speed (e.g. `1.25x`) to open the **speed panel**: a slider from 0.25x to 4x, − / + in 0.05 steps, and quick picks 0.5 · 1.0 · 1.25 · 1.5 · 2.0 · 3.0. Click outside or press Esc to close.
- Instagram's own mute button stays clickable

| Key | Action |
|---|---|
| Space or K | Play / pause |
| ← / → | Skip back / forward (Shift = 1s) |
| J / L | Skip 10s |
| , / . | Previous / next frame (pauses) |
| 0–9 | Jump to 0%–90% |
| [ / ] or < / > | Slower / faster |
| \ | Normal speed |
| M | Mute / unmute |
| P | Picture-in-Picture |
| S | Save the current frame as PNG |
| C | Record a clip; press again to stop and save it (.webm) |
| A | Loop a part: 1st press = start, 2nd = end, 3rd = off |
| N / B | Next / previous reel |
| R | Restart |

### Clips, loops and PiP
- **Record clip** (● button or C): records what plays, picture and sound, and saves it as a `.webm` file when you stop. Instagram streams reels in pieces, so there's no original file to grab; this works like a screen recording of just the reel. Sound is only captured if the reel isn't muted. Please respect creators' rights when you save or share clips.
- **A-B loop**: the looped part shows in yellow on the progress bar, which is handy for dance moves or tutorial steps.
- **Picture-in-Picture**: the PiP window gets ⏮ ⏭ buttons to move to the previous/next reel without going back to the tab.
- **Auto-scroll** (popup setting): when a reel finishes, it moves to the next one. Good with PiP.

Shortcuts are ignored while you type in comments, search or DMs. ↑ / ↓ are left to Instagram for next/previous reel.

### Settings (in the popup)

- Turn the seek bar on/off
- Keep controls visible instead of auto-hiding
- Keep your chosen speed across reels
- Auto-scroll to the next reel when one ends
- Skip length for ← / →

## 🧪 Local test page

`test/test.html` is a scrolling feed of three test reels (a 12-second clip drawn in the page) with fake mute buttons, so you can try the bar, next/previous reel and auto-scroll without Instagram. Serve the folder (`python -m http.server 8765`) and open `http://localhost:8765/test/test.html`.

## Project layout

| File | What it does |
|---|---|
| `manifest.json` | Extension settings, permissions and the Alt+P shortcut |
| `content.js` / `styles.css` | Instagram seek bar, speed panel, shortcuts, clips, loop, PiP reel buttons |
| `background.js` / `pip.js` | Picture-in-Picture and speed control for any site |
| `popup.html` / `popup.css` / `popup.js` | Toolbar popup |
| `icons/` | Extension icons; redraw them with `python tools/make_icons.py` |
| `store/` | Chrome Web Store kit: listing text (`LISTING.md`), screenshots and promo tiles in `store/images/`. Rebuild the zip and images with `node tools/build_store.mjs` |

## Links

[LinkedIn](https://www.linkedin.com/in/bhagwan-singh-signin/) · [GitHub](https://github.com/RohitSignIn/reel-scrubber-pip-extension) · [CodePen](https://codepen.io/RohitSignIn)

## 🌐 Website

The homepage lives in `site/` and is deployed on Vercel straight from this repo (no build step).

- `site/index.html`: homepage with a **live demo** that runs the real `content.js` / `styles.css` on `site/demo.mp4`
- `site/privacy.html`: privacy policy, served at `/privacy` (needed for the Chrome Web Store)
- `vercel.json`: maps `/` and `/privacy` to those pages
- `tools/make_site_assets.py`: regenerates `site/demo.mp4` and the share image `site/og.png`

Preview locally: run `python -m http.server 8765` in the repo root and open `http://localhost:8765/site/index.html`.

**Deploy:** in Vercel, import this GitHub repo, leave the framework as "Other" and the root directory as the repo root, then deploy. Add the custom domain (for example `reelscrubber.bhagwansingh.dev`) under *Settings → Domains*, and create the `CNAME` record Vercel shows at your DNS provider.

## License

[MIT](LICENSE) © 2026 Bhagwan Singh
