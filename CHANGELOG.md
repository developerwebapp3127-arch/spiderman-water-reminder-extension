# Changelog

## 2.0.0 — Smart hydration engine

- **QA hardening:** one-shot alarm rescheduling (no 8-hour cadence after
  quiet hours), working v1 settings migration, overlay build retry,
  confirmed peek delivery with notification fallback, serialized storage
  writes, sanitized data import, partial settings saves, and accessibility
  fixes (focus, live status, reduced-motion urgent bubble).
- **New mascot artwork:** Spider-Man now hangs upside down from his web —
  descent, pendulum swing, mask tilt, eye squint and glint, with a matching
  preview page design.

- **Adaptive scheduling:** reminders come sooner when they keep getting missed
  or snoozed, and back off once the daily goal is met.
- **Quiet hours:** no peeking overnight (default 22:00–07:00, configurable);
  the next reminder is scheduled for when quiet hours end.
- **Idle-aware:** if you're away from the keyboard, he waits and peeks when
  you return instead of performing for an empty chair.
- **Escalating messages:** the speech bubble gets more insistent (and shakes)
  the more reminders are missed, and celebrates goal completion.
- **Stats dashboard:** popup now shows your streak, a 7-day bar chart,
  weekly average, and goal-hit days; daily goal is configurable.
- **Options page:** full smart-settings UI with data export/import (JSON).
- **Keyboard shortcuts** in the peek bubble: `D` drank, `S` snooze, `Esc` dismiss.
- **Progress dots** in the speech bubble; badge shows `✓` at goal and `…`
  while a peek is waiting for your return.
- Pure logic extracted to `lib/hydration-engine.js` with a Node unit-test
  suite and a GitHub Actions CI workflow.
- v1 settings migrate automatically; history is pruned to 90 days.

## 1.0.0

- Chibi Spider-Man animated SVG mascot peeking into the active tab.
- Fixed-interval reminders, daily glass counter, snooze, notification fallback.
