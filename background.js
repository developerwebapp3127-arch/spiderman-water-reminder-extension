const ALARM = "spider-peek-drink-water";
const SNOOZE_ALARM = "spider-peek-snooze";
const DEFAULTS = { enabled: true, intervalMinutes: 45, goal: 8, glassesByDay: {} };

const todayKey = () => new Date().toLocaleDateString("en-CA");

async function getState() {
  const stored = await chrome.storage.local.get(DEFAULTS);
  return { ...DEFAULTS, ...stored };
}

async function schedule() {
  const { enabled, intervalMinutes } = await getState();
  await chrome.alarms.clear(ALARM);
  if (enabled) {
    chrome.alarms.create(ALARM, {
      delayInMinutes: intervalMinutes,
      periodInMinutes: intervalMinutes,
    });
  }
  await updateBadge();
}

async function updateBadge() {
  const state = await getState();
  const glasses = state.glassesByDay[todayKey()] || 0;
  await chrome.action.setBadgeText({ text: glasses ? String(glasses) : "" });
  await chrome.action.setBadgeBackgroundColor({ color: "#0284c7" });
}

async function peekActiveTab(reason) {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  const peekable = tab?.id && /^https?:|^file:/.test(tab.url || "");
  if (peekable) {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: "SPIDER_PEEK_SHOW", reason });
      return { ok: true, tabId: tab.id };
    } catch {
      // Content script not ready on this page yet; fall through to a notification.
    }
  }
  await chrome.notifications.create({
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: "Your friendly neighborhood reminder",
    message: "Time to drink some water!",
    priority: 1,
  });
  return { ok: false, reason: "notification" };
}

chrome.runtime.onInstalled.addListener(schedule);
chrome.runtime.onStartup.addListener(schedule);

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM || alarm.name === SNOOZE_ALARM) {
    const { enabled } = await getState();
    if (enabled) await peekActiveTab(alarm.name === SNOOZE_ALARM ? "snooze" : "timer");
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    const state = await getState();
    switch (message?.type) {
      case "SPIDER_PEEK_GET_STATE":
        sendResponse({ ...state, glassesToday: state.glassesByDay[todayKey()] || 0 });
        break;
      case "SPIDER_PEEK_SET_SETTINGS": {
        const next = {
          enabled: Boolean(message.enabled),
          intervalMinutes: Math.min(240, Math.max(1, Number(message.intervalMinutes) || 45)),
        };
        await chrome.storage.local.set(next);
        await schedule();
        sendResponse({ ok: true, ...next });
        break;
      }
      case "SPIDER_PEEK_TEST":
        sendResponse(await peekActiveTab("test"));
        break;
      case "SPIDER_PEEK_DRANK": {
        const key = todayKey();
        const glassesByDay = { ...state.glassesByDay, [key]: (state.glassesByDay[key] || 0) + 1 };
        await chrome.storage.local.set({ glassesByDay });
        await updateBadge();
        sendResponse({ ok: true, glassesToday: glassesByDay[key], goal: state.goal });
        break;
      }
      case "SPIDER_PEEK_SNOOZE":
        chrome.alarms.create(SNOOZE_ALARM, { delayInMinutes: 10 });
        sendResponse({ ok: true, snoozeMinutes: 10 });
        break;
      case "SPIDER_PEEK_RESET_TODAY": {
        const glassesByDay = { ...state.glassesByDay, [todayKey()]: 0 };
        await chrome.storage.local.set({ glassesByDay });
        await updateBadge();
        sendResponse({ ok: true, glassesToday: 0 });
        break;
      }
      default:
        sendResponse({ ok: false });
    }
  })();
  return true;
});
