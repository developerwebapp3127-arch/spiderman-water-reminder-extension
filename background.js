importScripts("lib/hydration-engine.js");

const E = self.HydrationEngine;
const ALARM = "spider-peek-drink-water";
const SNOOZE_ALARM = "spider-peek-snooze";

async function getState() {
  const stored = await chrome.storage.local.get({
    glassesByDay: {},
    missed: 0,
    snoozes: 0,
    pressureDay: null,
    pendingPeek: false,
    lastReminderAt: null,
  });
  const { settings: storedSettings, ...legacy } = await chrome.storage.local.get(
    ["settings", "enabled", "intervalMinutes", "goal"]);
  const settings = E.clampSettings(
    storedSettings ? { ...E.DEFAULT_SETTINGS, ...storedSettings }
                   : { ...E.DEFAULT_SETTINGS, ...legacy });
  const today = E.dayKey();
  const fresh = stored.pressureDay === today;
  return { ...stored, settings,
           missed: fresh ? stored.missed : 0,
           snoozes: fresh ? stored.snoozes : 0,
           pressureDay: today };
}

async function save(patch) {
  await chrome.storage.local.set(patch);
}

function glassesToday(state) {
  return state.glassesByDay[E.dayKey()] || 0;
}

async function updateBadge(state) {
  const glasses = glassesToday(state);
  const text = !state.settings.enabled ? "" :
    state.pendingPeek ? "…" :
    glasses >= state.settings.goal ? "✓" :
    glasses ? String(glasses) : "";
  await chrome.action.setBadgeText({ text });
  await chrome.action.setBadgeBackgroundColor({ color: "#0284c7" });
}

async function schedule() {
  const state = await getState();
  await chrome.alarms.clear(ALARM);
  if (state.settings.enabled) {
    const quietDelay = E.minutesUntilQuietEnd(new Date(), state.settings);
    const delay = quietDelay > 0
      ? quietDelay + 1
      : E.nextIntervalMinutes({
          settings: state.settings,
          missed: state.missed,
          snoozes: state.snoozes,
          glassesToday: glassesToday(state),
        });
    chrome.alarms.create(ALARM, { delayInMinutes: delay });
  }
  await updateBadge(state);
}

async function peekActiveTab(reason) {
  const state = await getState();
  const payload = {
    type: "SPIDER_PEEK_SHOW",
    reason,
    message: E.messageFor({
      missed: state.missed,
      snoozes: state.snoozes,
      glassesToday: glassesToday(state),
      goal: state.settings.goal,
      seed: Date.now(),
    }),
    glassesToday: glassesToday(state),
    goal: state.settings.goal,
    escalation: E.escalationLevel(state.missed, state.snoozes),
  };
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab?.id && /^https?:/.test(tab.url || "")) {
    try {
      const ack = await chrome.tabs.sendMessage(tab.id, payload);
      if (!ack?.ok) throw new Error("overlay did not confirm");
      await save({ pendingPeek: false, lastReminderAt: Date.now() });
      return { ok: true, tabId: tab.id };
    } catch {
      // Content script not ready on this page; fall through to notification.
    }
  }
  await chrome.notifications.create("spider-peek-reminder", {
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: "Your friendly neighborhood reminder",
    message: payload.message,
    priority: 1,
  });
  await save({ pendingPeek: false, lastReminderAt: Date.now() });
  return { ok: false, reason: "notification" };
}

async function remind(reason) {
  const state = await getState();
  if (!state.settings.enabled) {
    if (state.pendingPeek) await save({ pendingPeek: false });
    return;
  }
  if (E.isQuietTime(new Date(), state.settings)) {
    await schedule();
    return;
  }
  if (state.settings.idleAware && chrome.idle) {
    const idleState = await chrome.idle.queryState(60);
    if (idleState !== "active") {
      await save({ pendingPeek: true });
      await updateBadge(await getState());
      return;
    }
  }
  await peekActiveTab(reason);
  await schedule();
}

chrome.runtime.onInstalled.addListener(schedule);
chrome.runtime.onStartup.addListener(async () => {
  if (!(await chrome.alarms.get(ALARM))) await schedule();
});
chrome.notifications.onClicked.addListener(async () => {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab?.windowId) await chrome.windows.update(tab.windowId, { focused: true });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) remind("timer");
  if (alarm.name === SNOOZE_ALARM) remind("snooze");
});

if (chrome.idle) {
  chrome.idle.onStateChanged.addListener(async (idleState) => {
    if (idleState !== "active") return;
    const state = await getState();
    if (state.pendingPeek) await remind("return-from-idle");
  });
}

function publicState(state) {
  return {
    settings: state.settings,
    glassesToday: glassesToday(state),
    goal: state.settings.goal,
    missed: state.missed,
    snoozes: state.snoozes,
    pendingPeek: state.pendingPeek,
    streak: E.computeStreak(state.glassesByDay, state.settings.goal),
    week: E.weeklySummary(state.glassesByDay, state.settings.goal),
    progress: E.progressPercent(glassesToday(state), state.settings.goal),
  };
}

let queue = Promise.resolve();
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  queue = queue.then(async () => {
    const state = await getState();
    switch (message?.type) {
      case "SPIDER_PEEK_GET_STATE":
        sendResponse(publicState(state));
        break;
      case "SPIDER_PEEK_SET_SETTINGS": {
        const settings = E.clampSettings({ ...state.settings, ...message.settings });
        await save({ settings,
          pendingPeek: settings.enabled && settings.idleAware ? state.pendingPeek : false });
        await schedule();
        sendResponse({ ok: true, ...publicState(await getState()) });
        break;
      }
      case "SPIDER_PEEK_TEST":
        sendResponse(await peekActiveTab("test"));
        break;
      case "SPIDER_PEEK_DRANK": {
        const key = E.dayKey();
        const glassesByDay = E.pruneHistory({
          ...state.glassesByDay,
          [key]: (state.glassesByDay[key] || 0) + 1,
        });
        await save({ glassesByDay, missed: 0, snoozes: 0, pressureDay: E.dayKey() });
        await schedule();
        sendResponse({ ok: true, ...publicState(await getState()) });
        break;
      }
      case "SPIDER_PEEK_SNOOZE":
        await save({ snoozes: state.snoozes + 1, pressureDay: E.dayKey() });
        await chrome.alarms.clear(ALARM);
        chrome.alarms.create(SNOOZE_ALARM, { delayInMinutes: 10 });
        sendResponse({ ok: true, snoozeMinutes: 10 });
        break;
      case "SPIDER_PEEK_MISSED":
        await save({ missed: state.missed + 1, pressureDay: E.dayKey() });
        await schedule();
        sendResponse({ ok: true, missed: state.missed + 1 });
        break;
      case "SPIDER_PEEK_RESET_TODAY": {
        const glassesByDay = { ...state.glassesByDay, [E.dayKey()]: 0 };
        await save({ glassesByDay, missed: 0, snoozes: 0 });
        await schedule();
        sendResponse({ ok: true, ...publicState(await getState()) });
        break;
      }
      case "SPIDER_PEEK_EXPORT":
        sendResponse({
          ok: true,
          data: {
            app: "spider-peek",
            version: 2,
            exportedAt: new Date().toISOString(),
            settings: state.settings,
            glassesByDay: state.glassesByDay,
          },
        });
        break;
      case "SPIDER_PEEK_IMPORT": {
        const data = message.data || {};
        if (data.app !== "spider-peek" || typeof data.glassesByDay !== "object" || !data.glassesByDay) {
          sendResponse({ ok: false, error: "Not a Spider Peek export file." });
          break;
        }
        await save({
          settings: E.clampSettings(data.settings || {}),
          glassesByDay: E.pruneHistory(data.glassesByDay),
          missed: 0,
          snoozes: 0,
        });
        await schedule();
        sendResponse({ ok: true, ...publicState(await getState()) });
        break;
      }
      default:
        sendResponse({ ok: false });
    }
  }).catch((error) => sendResponse({ ok: false, error: String(error?.message || error) }));
  return true;
});
