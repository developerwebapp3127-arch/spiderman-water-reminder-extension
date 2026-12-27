// Pure hydration logic shared by the service worker and the Node test suite.
// No chrome.* APIs in here — everything is deterministic and unit-testable.
(function (root) {
  "use strict";

  const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    intervalMinutes: 45,
    goal: 8,
    quietHoursEnabled: true,
    quietStart: "22:00",
    quietEnd: "07:00",
    adaptive: true,
    idleAware: true,
  });

  const MESSAGES = [
    "Time to drink some water!",
    "Your spider-sense is tingling… for hydration.",
    "Heroes hydrate. Grab a glass!",
    "Quick water break, then back to saving the day.",
  ];

  function clampNumber(value, min, max, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
  }

  function validClock(value, fallback) {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(value || "") ? value : fallback;
  }

  function clampSettings(input = {}) {
    return {
      enabled: input.enabled !== false,
      intervalMinutes: clampNumber(input.intervalMinutes, 5, 240, DEFAULT_SETTINGS.intervalMinutes),
      goal: clampNumber(input.goal, 1, 20, DEFAULT_SETTINGS.goal),
      quietHoursEnabled: input.quietHoursEnabled !== false,
      quietStart: validClock(input.quietStart, DEFAULT_SETTINGS.quietStart),
      quietEnd: validClock(input.quietEnd, DEFAULT_SETTINGS.quietEnd),
      adaptive: input.adaptive !== false,
      idleAware: input.idleAware !== false,
    };
  }

  function dayKey(date = new Date()) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function addDays(date, days) {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
  }

  function clockToMinutes(clock) {
    const [h, m] = clock.split(":").map(Number);
    return h * 60 + m;
  }

  // Quiet hours may wrap past midnight (22:00 → 07:00).
  function isQuietTime(date, settings) {
    if (!settings.quietHoursEnabled) return false;
    const now = date.getHours() * 60 + date.getMinutes();
    const start = clockToMinutes(settings.quietStart);
    const end = clockToMinutes(settings.quietEnd);
    if (start === end) return false;
    return start < end ? now >= start && now < end : now >= start || now < end;
  }

  function minutesUntilQuietEnd(date, settings) {
    if (!isQuietTime(date, settings)) return 0;
    const now = date.getHours() * 60 + date.getMinutes();
    const end = clockToMinutes(settings.quietEnd);
    return end > now ? end - now : 24 * 60 - now + end;
  }

  // Adaptive cadence: nag sooner when reminders keep getting missed,
  // back off once the daily goal is already met.
  function nextIntervalMinutes({ settings, missed = 0, snoozes = 0, glassesToday = 0 }) {
    const base = settings.intervalMinutes;
    if (!settings.adaptive) return base;
    if (glassesToday >= settings.goal) return Math.min(240, base * 2);
    const pressure = missed + snoozes;
    if (pressure >= 3) return Math.max(10, Math.round(base / 2));
    if (pressure >= 1) return Math.max(10, Math.round(base * 0.75));
    return base;
  }

  function escalationLevel(missed = 0, snoozes = 0) {
    const pressure = missed + snoozes;
    if (pressure >= 4) return 3;
    if (pressure >= 2) return 2;
    if (pressure >= 1) return 1;
    return 0;
  }

  function messageFor({ missed = 0, snoozes = 0, glassesToday = 0, goal = 8, seed = 0 } = {}) {
    const level = escalationLevel(missed, snoozes);
    if (glassesToday >= goal) return "Goal smashed, hero. One more glass won't hurt!";
    if (level >= 3) return "Okay, serious spider-sense now — water. Right now.";
    if (level === 2) return "Still no water? Your friendly neighborhood reminder insists.";
    if (level === 1) return "Back again! That glass of water isn't going to drink itself.";
    return MESSAGES[Math.abs(seed) % MESSAGES.length];
  }

  function computeStreak(glassesByDay = {}, goal = 8, today = new Date()) {
    let streak = 0;
    // A streak survives until end of today: start from today if met,
    // otherwise from yesterday.
    let cursor = (glassesByDay[dayKey(today)] || 0) >= goal ? today : addDays(today, -1);
    while ((glassesByDay[dayKey(cursor)] || 0) >= goal) {
      streak += 1;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }

  function lastNDays(glassesByDay = {}, n = 7, today = new Date()) {
    return Array.from({ length: n }, (_, i) => {
      const date = addDays(today, i - (n - 1));
      const key = dayKey(date);
      return {
        key,
        label: date.toLocaleDateString("en-US", { weekday: "narrow" }),
        glasses: glassesByDay[key] || 0,
      };
    });
  }

  function weeklySummary(glassesByDay = {}, goal = 8, today = new Date()) {
    const days = lastNDays(glassesByDay, 7, today);
    const total = days.reduce((sum, d) => sum + d.glasses, 0);
    return {
      days,
      total,
      average: Math.round((total / 7) * 10) / 10,
      goalDays: days.filter((d) => d.glasses >= goal).length,
      best: Math.max(0, ...days.map((d) => d.glasses)),
    };
  }

  function progressPercent(glassesToday = 0, goal = 8) {
    return Math.min(100, Math.round((glassesToday / Math.max(1, goal)) * 100));
  }

  function pruneHistory(glassesByDay = {}, keepDays = 90, today = new Date()) {
    const cutoff = dayKey(addDays(today, -(keepDays - 1)));
    const last = dayKey(today);
    const clean = {};
    for (const [key, value] of Object.entries(glassesByDay)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || key < cutoff || key > last) continue;
      const glasses = Math.min(100, Math.max(0, Math.floor(Number(value) || 0)));
      if (glasses > 0) clean[key] = glasses;
    }
    return clean;
  }

  const api = {
    DEFAULT_SETTINGS, MESSAGES, clampSettings, dayKey, addDays,
    isQuietTime, minutesUntilQuietEnd, nextIntervalMinutes,
    escalationLevel, messageFor, computeStreak, lastNDays,
    weeklySummary, progressPercent, pruneHistory,
  };

  root.HydrationEngine = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
