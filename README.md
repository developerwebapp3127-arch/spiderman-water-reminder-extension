# Spider Peek — Drink Water Reminder

A Chrome extension where chibi Spider-Man **peeks into your tab** — dropping in from the top of the page on a web strand, swinging, waving, kicking his boots, blinking, shooting a little web, and holding up a glass of water to remind you to hydrate.

![Spider Peek logo](assets/generated/spider-water-logo.png)

## What it does

- Drops in from the top-right of your active tab on a web strand, with a bounce, a gentle swing, waving and wiggling legs, blinking eyes, and a comic speech bubble.
- Reminds you every **45 minutes** by default (15 min – 2 hours, configurable in the popup).
- **Drank it** logs a glass toward your daily goal of 8; the toolbar badge shows today's count.
- **Snooze 10 min** sends him back up the strand and brings him back shortly.
- If he can't peek into a page (for example `chrome://` pages), he sends a desktop notification instead.
- Respects `prefers-reduced-motion`.

## Install (developer mode)

1. Clone or download this repo.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top-right).
4. Click **Load unpacked** and select this folder.
5. Click the Spider Peek toolbar icon and hit **Peek now** to see him drop in.

## Preview without installing

Serve the folder and open the preview page:

```bash
python3 -m http.server 8000
# then open http://localhost:8000/preview.html
```

## How it works

| File | Purpose |
| --- | --- |
| `manifest.json` | Manifest V3 extension definition |
| `background.js` | Alarm scheduling, settings, glass counting, badge, notifications |
| `content.js` | Injects the peek overlay (Shadow DOM, so page styles can't break it) |
| `content.css` | Drop-in, swing, speech-bubble, celebrate, and climb-out animations |
| `popup.html` / `popup.css` / `popup.js` | Toolbar popup: interval, on/off, daily progress, test peek |
| `assets/spider-peek.svg` | Animated chibi Spider-Man SVG: big web-pattern mask, huge white eyes, waving web-shooter arm, glass of water, kicking red boots, blinking, droplets |
| `assets/spider-logo.svg` | Spider logo used in the popup and preview |
| `assets/water-drop.svg` | Water droplet asset |
| `assets/generated/spider-water-logo.png` | AI-generated logo artwork the SVG logo was rebuilt from |
| `icons/` | Toolbar/store icons (16/32/48/128) generated from the logo artwork |

The mascot is a single animated SVG, so it stays crisp at any size. Want different artwork? Replace `assets/spider-peek.svg` with your own SVG and reload the extension — no code changes needed.

## Validate

```bash
node test/validate.mjs
```

Checks that the manifest parses, every referenced file exists, and the SVGs are well-formed enough to ship.

## Troubleshooting

- **No peek on a tab:** Chrome blocks content scripts on `chrome://` and extension pages, so Spider Peek falls back to a desktop notification there. Try a regular `http://` or `https://` page.
- **Changes not showing:** after editing files, open `chrome://extensions` and click the reload icon on Spider Peek, then refresh the tab.
- **Reminder interval:** open the toolbar popup to change the interval or turn reminders off and back on to reschedule the alarm.

## Disclaimer

Fan-made personal project for fun and hydration. Not affiliated with, endorsed by, or sponsored by Marvel or Disney. Spider-Man and related marks belong to their respective owners; the mascot is fan art drawn as an animated SVG for this personal project.
