import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const E = createRequire(import.meta.url)("../lib/hydration-engine.js");
const settings = (patch = {}) => E.clampSettings({ ...E.DEFAULT_SETTINGS, ...patch });
const at = (h, m = 0) => new Date(2026, 11, 27, h, m);

test("clampSettings bounds and sanitizes input", () => {
  const s = E.clampSettings({ intervalMinutes: 9999, goal: 0, quietStart: "99:99", enabled: false });
  assert.equal(s.intervalMinutes, 240);
  assert.equal(s.goal, 1);
  assert.equal(s.quietStart, "22:00");
  assert.equal(s.enabled, false);
  assert.equal(E.clampSettings({}).intervalMinutes, 45);
});

test("quiet hours wrap past midnight", () => {
  const s = settings();
  assert.equal(E.isQuietTime(at(23, 30), s), true);
  assert.equal(E.isQuietTime(at(3, 0), s), true);
  assert.equal(E.isQuietTime(at(12, 0), s), false);
  assert.equal(E.isQuietTime(at(7, 0), s), false);
  assert.equal(E.minutesUntilQuietEnd(at(23, 0), s), 480);
  assert.equal(E.minutesUntilQuietEnd(at(12, 0), s), 0);
  assert.equal(E.isQuietTime(at(23), settings({ quietHoursEnabled: false })), false);
});

test("quiet hours within one day", () => {
  const s = settings({ quietStart: "13:00", quietEnd: "14:00" });
  assert.equal(E.isQuietTime(at(13, 30), s), true);
  assert.equal(E.isQuietTime(at(14, 30), s), false);
  assert.equal(E.minutesUntilQuietEnd(at(13, 15), s), 45);
});

test("adaptive interval reacts to missed reminders and goal", () => {
  const s = settings();
  assert.equal(E.nextIntervalMinutes({ settings: s }), 45);
  assert.equal(E.nextIntervalMinutes({ settings: s, missed: 1 }), 34);
  assert.equal(E.nextIntervalMinutes({ settings: s, missed: 2, snoozes: 1 }), 23);
  assert.equal(E.nextIntervalMinutes({ settings: s, glassesToday: 8 }), 90);
  assert.equal(E.nextIntervalMinutes({ settings: settings({ adaptive: false }), missed: 9 }), 45);
});

test("escalation levels and messages", () => {
  assert.equal(E.escalationLevel(0, 0), 0);
  assert.equal(E.escalationLevel(1, 0), 1);
  assert.equal(E.escalationLevel(1, 1), 2);
  assert.equal(E.escalationLevel(4, 0), 3);
  assert.match(E.messageFor({ missed: 4 }), /serious spider-sense/);
  assert.match(E.messageFor({ glassesToday: 8, goal: 8 }), /Goal smashed/);
});

test("streak counts consecutive goal days, survives an unfinished today", () => {
  const today = at(12);
  const history = {
    [E.dayKey(E.addDays(today, -3))]: 8,
    [E.dayKey(E.addDays(today, -2))]: 9,
    [E.dayKey(E.addDays(today, -1))]: 8,
    [E.dayKey(today)]: 3,
  };
  assert.equal(E.computeStreak(history, 8, today), 3);
  history[E.dayKey(today)] = 8;
  assert.equal(E.computeStreak(history, 8, today), 4);
  assert.equal(E.computeStreak({}, 8, today), 0);
});

test("weekly summary aggregates the last 7 days", () => {
  const today = at(12);
  const history = { [E.dayKey(today)]: 8, [E.dayKey(E.addDays(today, -1))]: 4 };
  const week = E.weeklySummary(history, 8, today);
  assert.equal(week.days.length, 7);
  assert.equal(week.total, 12);
  assert.equal(week.goalDays, 1);
  assert.equal(week.best, 8);
  assert.equal(week.days[6].glasses, 8);
});

test("progress and history pruning", () => {
  assert.equal(E.progressPercent(4, 8), 50);
  assert.equal(E.progressPercent(99, 8), 100);
  const today = at(12);
  const pruned = E.pruneHistory({
    [E.dayKey(today)]: 5,
    [E.dayKey(E.addDays(today, -200))]: 8,
    [E.dayKey(E.addDays(today, -1))]: 0,
  }, 90, today);
  assert.deepEqual(Object.keys(pruned), [E.dayKey(today)]);
});

test("pruneHistory sanitizes imported history", () => {
  const today = new Date(2026, 11, 27);
  const clean = E.pruneHistory({
    "2026-12-27": "5",
    "2026-12-26": 3.9,
    "2027-01-01": 9,
    "not-a-date": 4,
    "2026-12-25": -2,
    "2026-12-24": 500,
  }, 90, today);
  assert.deepEqual(clean, { "2026-12-27": 5, "2026-12-26": 3, "2026-12-24": 100 });
});
