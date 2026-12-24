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

**Summary** (from the manifest, 121 characters):
> Picture-in-Picture and speed control for any site, a seek bar and frame tools for Instagram reels, and loops for YouTube.

**Category:** Tools
**Language:** English

**Description** (plain text, paste as is):

```
Instagram's web player has no seek bar, no speed control and no keyboard shortcuts. Reel Scrubber & PiP adds them, adds loops to YouTube, and gives you one-click Picture-in-Picture for videos on any website.

ON INSTAGRAM REELS AND VIDEOS
• A real seek bar: drag to any moment, with a time preview as you hover
• Playback speed from 0.25× to 4×, with a slider, fine steps and presets
• Frame-by-frame stepping with , and .
• Save the current frame as a PNG image
• Record a clip of what plays, picture and sound, and save it as a video file
• A-B loop: mark a start and an end, and that part repeats
• Optional: keep your speed from reel to reel, and auto-scroll to the next reel when one ends
• Instagram's own buttons, like mute, keep working
• In Picture-in-Picture, reels keep playing when you switch to another tab

ON YOUTUBE
• A loop button in the player: repeat the whole video with one click
• A-B loop: press A (or the A-B button) at a start and an end, and that part repeats
• In Picture-in-Picture: next / previous video buttons, and the next video starts when one ends
• YouTube's own controls and shortcuts stay as they are

PICTURE-IN-PICTURE ON ANY SITE
• Two kinds, one click each: Advanced PiP (a full player window) or Standard PiP (Chrome's own simple window)
• Alt+P opens the kind you pick; switch from Advanced to Standard any time from the window's settings
• Advanced PiP is a full player: seek bar, ±10 s, volume slider, speed menu (0.25x–3x), loop, fill, captions and save frame
• Double-click the sides to skip, scroll for volume, and YouTube's keyboard shortcuts work inside it
• Auto Picture-in-Picture: leave a YouTube or Instagram tab while a video plays and it pops out by itself
• Works on most video sites, not just Instagram, including players embedded from another site (asks for access once)
• Next / previous buttons inside the Picture-in-Picture window on Instagram and YouTube
• Change the speed of the video in the current tab from the popup, or with Alt+. and Alt+, on any page
• If a site doesn't let Alt+P start Picture-in-Picture, the popup opens with the button ready

WHICH TAB IS PLAYING?
• See every tab that is playing sound, in any window, right in the popup
• Go to it, pause it or mute it with one click
• Alt+Shift+M jumps to the playing tab (press again for the next one)
• Sleep timer: pause everything after 15 minutes to 2 hours

KEYBOARD SHORTCUTS ON INSTAGRAM
Space / K play or pause · ← → back or forward 5 s (Shift = 1 s) · J / L 10 s · , . previous or next frame · 0–9 jump to 0–90% · [ ] slower or faster · \ normal speed · M mute · P Picture-in-Picture · S save frame · C record clip · A loop · N / B next or previous reel · R restart

PRIVATE BY DESIGN
No account, no tracking, no analytics, and nothing is sent anywhere. Your settings are stored in your own Chrome profile. The code is open source (MIT): https://github.com/RohitSignIn/reel-scrubber-pip-extension

Not affiliated with, endorsed or sponsored by Instagram, Meta, YouTube or Google. Instagram is a trademark of Meta Platforms, Inc. YouTube is a trademark of Google LLC.
```

**Homepage URL:** https://reelscrubber.bhagwansingh.dev
**Support URL:** https://github.com/RohitSignIn/reel-scrubber-pip-extension/issues

## Privacy practices tab

**Single purpose description:**

```
Adds video playback controls to web pages: a seek bar, speed control, frame stepping, frame and clip saving and keyboard shortcuts for Instagram reels, loop controls for YouTube videos, and one-click Picture-in-Picture and speed control for the video on the current page on any site.
```

**Permission justifications** (one box each in the dashboard, 1,000 characters at most; `tabs` may not be asked for because it is optional):

`activeTab`

```
When the user clicks the toolbar button or uses a keyboard shortcut (Alt+P, Alt+. or Alt+,), the extension needs temporary access to the current tab to find its video, open it in Picture-in-Picture, or read and change its playback speed.
```

`scripting`

```
Runs small scripts that are included in the package. They find the video on the page, open or close Picture-in-Picture, and read or change its playback speed when the user opens the popup or uses a shortcut. They also pause or resume media in a tab when the user presses that button in the "Now playing" list, or when a sleep timer the user set runs out. No remote code is used.
```

`storage`

```
Saves the user's own settings with chrome.storage.sync: the on/off switches, the default Picture-in-Picture type, the skip length and the remembered speed. chrome.storage.session briefly holds the reason a shortcut could not open Picture-in-Picture, so the popup can show it. No personal data is stored.
```

`alarms`

```
Runs the optional sleep timer the user sets in the popup. When the time is up, media playing in the user's tabs is paused, or muted if it can't be paused. Nothing is scheduled unless the user sets a timer.
```

`tabs`

```
Optional, not granted at install. The "Now playing" list shows which tabs are playing sound. Chrome hides the titles of most tabs, so if the user clicks "Show tab names", Chrome's own prompt asks for this permission. Titles and site names are only shown in the popup. They are never stored or sent anywhere.
```

`Host permission`

```
instagram.com: adds the seek bar, speed, frame, clip and shortcut controls to video players, and keeps a reel playing in Picture-in-Picture.

youtube.com: adds loop buttons to the player, and next / previous and auto-next in Picture-in-Picture.

On both sites: automatic Picture-in-Picture when the user leaves the tab, and pausing the tab from the popup or sleep timer.

All sites (optional, not granted at install): some sites play video in a player embedded from another domain, which activeTab can't reach. Chrome asks only after the user clicks "Allow embedded players". It is then used for the same Picture-in-Picture, speed, pause and sleep timer features.

The scripts only work with video and audio players. No page content is collected, stored or sent.
```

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
