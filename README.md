# 🎬 Reel Scrubber & PiP

A Chrome / Edge extension with two parts:

- **Picture-in-Picture and speed control on any site:** YouTube, Instagram, Netflix, Hotstar, Crunchyroll and most other video sites, in a floating window with full player controls (seek bar, speed menu, volume, loop and more).
- **Auto Picture-in-Picture:** leave a YouTube or Instagram tab while a video plays and it pops out by itself.
- **Which tab is playing?** See, pause or mute every tab playing sound, and set a sleep timer.
- **A full seek bar for Instagram reels:** drag to any moment, skip, step frame by frame, change speed, save frames.
- **YouTube loops:** a loop button for the whole video and an A-B loop for a part, plus next / previous and auto-next in Picture-in-Picture.

🧩 **[Add to Chrome from the Chrome Web Store](https://chromewebstore.google.com/detail/reel-scrubber-pip/gninifokgenegmhknbhdchbipdjimhka)** (free)

🌐 **Website & live demo:** https://reelscrubber.bhagwansingh.dev · [Privacy policy](https://reelscrubber.bhagwansingh.dev/privacy)

## 📥 Install

**[Get it from the Chrome Web Store](https://chromewebstore.google.com/detail/reel-scrubber-pip/gninifokgenegmhknbhdchbipdjimhka)**, click **Add to Chrome**, pin the icon, then refresh any open Instagram or YouTube tab.

Or install it from the source code:

1. Download or clone this repository:

   ```bash
   git clone https://github.com/RohitSignIn/reel-scrubber-pip-extension.git
   ```

2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and pick the cloned folder.
5. Pin the extension to the toolbar, then refresh any open Instagram tab.

## ▶️ Picture-in-Picture (any site)

- Two kinds, both one click away in the popup:
  - **Advanced PiP**: our floating window that works like a full player (below).
  - **Standard PiP**: Chrome's own simple window.
- Press the same button again to close. **Alt + P** opens the kind picked in the popup's ⚙ Settings under *Alt+P opens* (Standard by default); a second shortcut for the other kind can be set at `chrome://extensions/shortcuts` ("Open / close the other kind of Picture-in-Picture").
- **Advanced PiP is a full player** (like YouTube's): seek bar with hover time and buffered part, play/pause, ±10 s, ⏮ ⏭ on YouTube, volume slider, time (click for time left), the video's title, and a ⚙ settings menu with **playback speed** (slider, − / + and presets from 0.25x to 3x), **loop**, **fill the window**, **captions** (when the video has them) **save frame as picture** and **switch to standard PiP**. Double-click the left / right side to skip 10 s, scroll to change the volume, and use YouTube's keys: Space / K, J / L, ← →, ↑ ↓, M, < >, 0–9, C, F, Shift+N / Shift+P, and , . for frames while paused. On Netflix, Prime Video and other copy-protected players, and on Instagram, Chrome's standard PiP window is used instead (on Instagram, Advanced PiP is still there from the popup button).
- **Auto Picture-in-Picture** on YouTube and Instagram (the **Auto PiP** switch right under the PiP buttons in the popup, on by default): switch to another tab while a video plays with sound and it pops into PiP; come back and it returns. This uses Chrome's own automatic PiP, so Chrome decides when it may open and may ask you once.
- The popup also has **playback speed** buttons (0.5x–2x) for the video in the current tab, and **Alt + .** / **Alt + ,** change the speed on any page (the new speed shows on the toolbar icon).
- If Alt+P can't open Picture-in-Picture on a site (some, like Netflix, only allow it after a click), the popup opens with the reason and the button ready: one click finishes it.
- Some sites (e.g. Crunchyroll, or videos embedded on blogs) play the video inside a player from another site. The first time, the popup shows **Allow embedded players**; click it once and Chrome asks for access to all sites. This access is optional and is never asked for at install.

## 🔊 Which tab is playing?

- The popup's **Now playing** list shows every tab that is playing sound, in any window.
- Click a tab to go to it, or pause ⏸ / mute 🔇 it from the popup. Sites the extension can't reach are muted instead of paused.
- **Alt + Shift + M** jumps to the playing tab; press it again for the next one.
- **Sleep timer** (15 min – 2 hours): when it runs out, everything playing is paused (or muted where the extension can't reach). The toolbar icon shows "zz" while it runs.
- Chrome hides most sites' tab titles from extensions. Click **Show tab names** once to allow them (optional "tabs" permission, never asked for at install).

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
- **Keeps playing in PiP:** Instagram normally pauses reels when you switch tabs; while a reel is in Picture-in-Picture it keeps playing.

Shortcuts are ignored while you type in comments, search or DMs. ↑ / ↓ are left to Instagram for next/previous reel.

### Settings (⚙ in the popup)

- Turn the seek bar on/off
- Keep controls visible instead of auto-hiding
- Keep your chosen speed across reels
- Auto-scroll to the next reel when one ends
- Skip length for ← / →

## ▶️ YouTube
- **Loop button** in the player: repeats the whole video (the same loop as YouTube's right-click menu). Stays on for the next videos you open until you turn it off.
- **A-B button** or <kbd>A</kbd>: first press marks the start, second the end, third turns it off. The looped part shows in yellow on the progress bar.
- **In Picture-in-Picture:** ⏮ ⏭ in the PiP window restart the video or go to the next one (the next in a playlist, or YouTube's "Up next"), and when a video ends the next one starts after a moment.
- Both can be switched off in the popup. YouTube's own controls and shortcuts are untouched.

## 🧪 Local test page

`test/test.html` is a scrolling feed of three test reels (a 12-second clip drawn in the page) with fake mute buttons, so you can try the bar, next/previous reel and auto-scroll without Instagram. Serve the folder (`python -m http.server 8765`) and open `http://localhost:8765/test/test.html`.

`test/keep-playing.html` is a page that pauses its video when the tab is hidden or loses focus, like Instagram. Add `?pip=1` to pretend the video is in Picture-in-Picture and check that it keeps playing when you switch tabs. Use a clip with sound (`?src=...`), because Chrome itself pauses silent videos in background tabs.

`test/pip-window.html` runs `pip.js` on a plain page: click the button to open the floating window with controls and again to close it, and the video should go back to its box. Add `?fake=1` to draw the window inside the page instead (for browsers without Document Picture-in-Picture).

## Project layout

| File | What it does |
|---|---|
| `manifest.json` | Extension settings, permissions and the keyboard shortcuts |
| `content.js` / `styles.css` | Instagram seek bar, speed panel, shortcuts, clips, loop, PiP reel buttons |
| `keep-playing.js` | Runs in Instagram's page so a reel in Picture-in-Picture keeps playing when you switch tabs |
| `youtube.js` / `youtube.css` | YouTube loop and A-B loop buttons, next / previous and auto-next in PiP |
| `pip-window.js` | The floating player window with controls (used by the toolbar button, Alt+P and auto-PiP) |
| `background.js` / `pip.js` | Picture-in-Picture and speed control for any site, shortcuts, sleep timer |
| `auto-pip.js` | Automatic Picture-in-Picture when you leave a YouTube or Instagram tab |
| `media-control.js` | Pause / resume media in other tabs (Now playing list and sleep timer) |
| `popup.html` / `popup.css` / `popup.js` | Toolbar popup |
| `icons/` | Extension icons; redraw them with `python tools/make_icons.py` |
| `store/` | Chrome Web Store kit: listing text (`LISTING.md`), screenshots and promo tiles in `store/images/`. Rebuild the zip and images with `node tools/build_store.mjs` |

## Links

[LinkedIn](https://www.linkedin.com/in/bhagwan-singh-signin/) · [GitHub](https://github.com/RohitSignIn/reel-scrubber-pip-extension) · [CodePen](https://codepen.io/RohitSignIn)

## 🌐 Website

The homepage lives in `site/` and is deployed on Vercel straight from this repo (no build step).

- `site/index.html`: homepage with a **live demo** that runs the real `content.js` / `styles.css` on `site/demo.mp4`
- `site/privacy.html`: privacy policy, served at `/privacy` (needed for the Chrome Web Store)
- `site/player.html`: the promo video player embedded in the homepage (`site/promo.mp4`, cover `site/promo-poster.jpg`)
- `vercel.json`: maps `/` and `/privacy` to those pages
- `tools/make_site_assets.py`: regenerates `site/demo.mp4` and the share image `site/og.png`

Preview locally: run `python -m http.server 8765` in the repo root and open `http://localhost:8765/site/index.html`.

**Deploy:** in Vercel, import this GitHub repo, leave the framework as "Other" and the root directory as the repo root, then deploy. Add the custom domain (for example `reelscrubber.bhagwansingh.dev`) under *Settings → Domains*, and create the `CNAME` record Vercel shows at your DNS provider.

## License

[MIT](LICENSE) © 2026 Bhagwan Singh
