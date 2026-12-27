# Spider Peek — Drink Water Reminder

A Chrome extension where Spider-Man **peeks into your tab upside down** — descending on a web strand, pendulum-swinging, tilting his mask, squinting his eyes with a glint, and reminding you to hydrate.

<p align="center">
  <img src="assets/spider-peek.svg" alt="Spider-Man hanging upside down from a web strand" width="320">
</p>

## Demo

Watch the whole flow — deep focus, the upside-down peek, logging a glass,
and the stats dashboard:

<p align="center">
  <img src="docs/demo.gif" alt="Spider Peek demo: Spider-Man peeks in upside down, reminds you to drink water, logs a glass, and shows the stats dashboard" width="800">
</p>

<p align="center">
  <a href="docs/demo.mp4">▶ Watch the MP4 version (14s)</a>
</p>

## What it does

- Drops in from the top-right of your active tab on a web strand, with a bounce, a gentle swing, waving and wiggling legs, blinking eyes, and a comic speech bubble with progress dots.
- **Smart scheduling (v2):** adaptive cadence — sooner when reminders keep getting missed or snoozed, slower once the daily goal is met.
- **Quiet hours:** no peeking overnight (default 22:00–07:00); the next reminder lands when quiet hours end.
- **Idle-aware:** away from the keyboard? He waits and peeks when you return.
- **Escalating messages** the more reminders are missed; keyboard shortcuts `D` / `S` / `Esc` in the bubble.
- **Stats dashboard:** streak, 7-day chart, weekly average in the popup; full smart settings, data export/import on the options page.
- **Drank it** logs a glass toward your configurable daily goal; the badge shows today's count, `✓` at goal, `…` while a peek waits for your return.
- **Snooze 10 min** sends him back up the strand and brings him back shortly.
- If he can't peek into a page (for example `chrome://` pages), he sends a desktop notification instead.
- Respects `prefers-reduced-motion`. See [CHANGELOG.md](CHANGELOG.md).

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
| `background.js` | Smart scheduling (adaptive/quiet/idle), settings, stats, badge, notifications |
| `lib/hydration-engine.js` | Pure, unit-tested hydration logic: quiet hours, adaptive intervals, streaks, weekly stats |
| `options.html` / `options.css` / `options.js` | Smart-settings page: quiet hours, adaptive/idle toggles, data export/import |
| `index.html` | Landing redirect to the animation preview (for GitHub Pages) |
| `docs/demo.gif` / `docs/demo.mp4` | Demo video of the full reminder flow (regenerate with `docs/make-demo.py`) |
| `content.js` | Injects the peek overlay (Shadow DOM, so page styles can't break it) |
| `content.css` | Drop-in, swing, speech-bubble, celebrate, and climb-out animations |
| `popup.html` / `popup.css` / `popup.js` | Toolbar popup: interval, on/off, daily progress, test peek |
| `assets/spider-peek.svg` | Animated upside-down Spider-Man SVG: web descent, pendulum swing, mask tilt, eye squint and glint |
| `assets/spider-logo.svg` | Spider logo used in the popup and preview |
| `assets/water-drop.svg` | Water droplet asset |
| `assets/generated/spider-water-logo.png` | AI-generated logo artwork the SVG logo was rebuilt from |
| `icons/` | Toolbar/store icons (16/32/48/128) generated from the logo artwork |

The mascot is a single animated SVG, so it stays crisp at any size. Want different artwork? Replace `assets/spider-peek.svg` with your own SVG and reload the extension — no code changes needed.

## Validate

```bash
node test/validate.mjs
node --test test/hydration-engine.test.mjs
```

Checks that the manifest parses, every referenced file exists, the SVGs are
well-formed, and the hydration engine (quiet hours, adaptive intervals,
streaks, weekly stats) behaves. CI runs both on every push and pull request.

## Troubleshooting

- **No peek on a tab:** Chrome blocks content scripts on `chrome://` and extension pages, so Spider Peek falls back to a desktop notification there. Try a regular `http://` or `https://` page.
- **Changes not showing:** after editing files, open `chrome://extensions` and click the reload icon on Spider Peek, then refresh the tab.
- **Reminder interval:** open the toolbar popup to change the interval or turn reminders off and back on to reschedule the alarm.

## Disclaimer

Fan-made personal project for fun and hydration. Not affiliated with, endorsed by, or sponsored by Marvel or Disney. Spider-Man and related marks belong to their respective owners; the mascot is fan art drawn as an animated SVG for this personal project.
