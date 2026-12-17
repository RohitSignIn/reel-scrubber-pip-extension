# Chrome Web Store listing — Reel Scrubber & PiP

Everything to paste into the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole), tab by tab.
Rebuild the zip and images any time with `node tools/build_store.mjs`.

## Files to upload

| What | File |
|---|---|
| Package | `dist/reel-scrubber-pip-<version>.zip` |
| Store icon (128×128) | `icons/icon128.png` |
| Screenshots (1280×800, in this order) | `store/images/screenshot-1-seek-bar.png` … `screenshot-5-shortcuts.png` |
| Small promo tile (440×280) | `store/images/promo-small-440x280.png` |
| Marquee promo tile (1400×560, optional) | `store/images/promo-marquee-1400x560.png` |

## Store listing tab

**Name** (from the manifest): Reel Scrubber & PiP

**Summary** (from the manifest, 124 characters):
> Picture-in-Picture and speed control for videos on any site, plus a seek bar, shortcuts and frame tools for Instagram reels.

**Category:** Tools
**Language:** English

**Description** (plain text, paste as is):

```
Instagram's web player has no seek bar, no speed control and no keyboard shortcuts. Reel Scrubber & PiP adds them, and gives you one-click Picture-in-Picture for videos on any website.

ON INSTAGRAM REELS AND VIDEOS
• A real seek bar: drag to any moment, with a time preview as you hover
• Playback speed from 0.25× to 4×, with a slider, fine steps and presets
• Frame-by-frame stepping with , and .
• Save the current frame as a PNG image
• Record a clip of what plays, picture and sound, and save it as a video file
• A-B loop: mark a start and an end, and that part repeats
• Optional: keep your speed from reel to reel, and auto-scroll to the next reel when one ends
• Instagram's own buttons, like mute, keep working

PICTURE-IN-PICTURE ON ANY SITE
• Pop the video on the page into a floating window from the toolbar button or with Alt+P
• Works on most video sites, not just Instagram
• Next / previous reel buttons inside the Picture-in-Picture window on Instagram
• Change the speed of the video in the current tab from the popup

KEYBOARD SHORTCUTS ON INSTAGRAM
Space / K play or pause · ← → back or forward 5 s (Shift = 1 s) · J / L 10 s · , . previous or next frame · 0–9 jump to 0–90% · [ ] slower or faster · \ normal speed · M mute · P Picture-in-Picture · S save frame · C record clip · A loop · N / B next or previous reel · R restart

PRIVATE BY DESIGN
No account, no tracking, no analytics, and nothing is sent anywhere. Your settings are stored in your own Chrome profile. The code is open source (MIT): https://github.com/RohitSignIn/reel-scrubber-pip-extension

Not affiliated with, endorsed or sponsored by Instagram or Meta. Instagram is a trademark of Meta Platforms, Inc.
```

**Homepage URL:** https://reelscrubber.bhagwansingh.dev
**Support URL:** https://github.com/RohitSignIn/reel-scrubber-pip-extension/issues

## Privacy practices tab

**Single purpose description:**

```
Adds video playback controls to web pages: a seek bar, speed control, frame stepping, frame and clip saving and keyboard shortcuts for Instagram reels, and one-click Picture-in-Picture and speed control for the video on the current page on any site.
```

**Permission justifications:**

| Permission | Justification to paste |
|---|---|
| `activeTab` | When the user clicks the toolbar button or presses Alt+P, the extension needs temporary access to the current tab to find its video and open it in Picture-in-Picture or change its speed. Nothing runs on the tab until the user asks. |
| `scripting` | Used together with activeTab to run the small script that finds the video on the current page and opens Picture-in-Picture or changes playback speed, only after the user clicks the toolbar button or presses Alt+P. |
| `storage` | Saves the user's own settings (seek bar on/off, auto-hide, remembered speed, skip length, auto-next) with chrome.storage.sync. No other data is stored. |
| Host permission (content script on `https://www.instagram.com/*`) | The seek bar, speed panel, frame and clip tools and keyboard shortcuts are added to video players on instagram.com. The script only reads the page's video elements; it doesn't read messages, profiles or any other content, and sends nothing anywhere. |

**Are you using remote code?** No, I am not using remote code. (All JavaScript is in the package.)

**Data usage:** tick **nothing** in the list of data types. The extension collects no user data.
Then tick all three certifications:
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** https://reelscrubber.bhagwansingh.dev/privacy

## Distribution tab

- **Visibility:** Public
- **Regions:** All regions
- **Pricing:** Free

## Before you submit

1. Developer account: one-time US$5 registration fee at the developer dashboard, then verify your contact email.
2. Account tab: fill the publisher name and email. Declare yourself a **non-trader** (EU rule) unless you sell something through the extension.
3. Upload the zip in **Package → Upload new package**, fill the tabs above, then **Submit for review**.
4. Review usually takes a few days. Once it's published, replace "Chrome Web Store listing coming soon" on the homepage with the store link.

## Updating later

Bump `version` in `manifest.json`, run `node tools/build_store.mjs`, and upload the new zip in the same dashboard item.
