const $ = (id) => document.getElementById(id);

function renderChart(week, goal) {
  const max = Math.max(goal, week.best, 1);
  $("chart").innerHTML = week.days.map((day) => {
    const height = Math.max(6, Math.round((day.glasses / max) * 64));
    const hit = day.glasses >= goal ? " hit" : "";
    return `<div class="bar-col" title="${day.key}: ${day.glasses} glasses">
      <span class="bar-value">${day.glasses || ""}</span>
      <span class="bar${hit}" style="height:${height}px"></span>
      <span class="bar-label">${day.label}</span>
    </div>`;
  }).join("");
  $("weekSummary").textContent =
    `Last 7 days: ${week.total} glasses · avg ${week.average}/day · goal hit ${week.goalDays} day${week.goalDays === 1 ? "" : "s"}`;
}

function ensureOption(select, value, label) {
  if (![...select.options].some((o) => o.value === String(value))) {
    select.add(new Option(label, String(value)));
  }
}

function render(state) {
  ensureOption($("interval"), state.settings.intervalMinutes, `${state.settings.intervalMinutes} min`);
  ensureOption($("goalSelect"), state.goal, `${state.goal} glasses`);
  $("glassesToday").textContent = state.glassesToday;
  $("goal").textContent = state.goal;
  $("enabled").checked = state.settings.enabled;
  $("interval").value = String(state.settings.intervalMinutes);
  $("goalSelect").value = String(state.goal);
  $("streak").textContent = state.streak > 0 ? `🔥 ${state.streak}` : "";
  $("dots").innerHTML = Array.from({ length: state.goal }, (_, i) =>
    `<span class="dot${i < state.glassesToday ? " full" : ""}"></span>`).join("");
  renderChart(state.week, state.goal);
  if (state.pendingPeek) {
    $("status").textContent = "He's waiting for you to come back to the keyboard.";
  }
}

async function refresh() {
  render(await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_GET_STATE" }));
}

async function saveSettings(field, value) {
  const state = await chrome.runtime.sendMessage({
    type: "SPIDER_PEEK_SET_SETTINGS",
    settings: { [field]: value },
  });
  render(state);
  $("status").textContent = $("enabled").checked
    ? `He'll peek in every ${$("interval").selectedOptions[0].textContent} (smart scheduling on).`
    : "Reminders paused. He'll wait on the rooftop.";
}

$("enabled").addEventListener("change", () => saveSettings("enabled", $("enabled").checked));
$("interval").addEventListener("change", () => saveSettings("intervalMinutes", Number($("interval").value)));
$("goalSelect").addEventListener("change", () => saveSettings("goal", Number($("goalSelect").value)));

$("test").addEventListener("click", async () => {
  const result = await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_TEST" });
  $("status").textContent = result.ok
    ? "Peeking into your tab now!"
    : "He can't peek into this page, so he sent a notification instead.";
  if (result.ok) setTimeout(() => window.close(), 350);
});

$("options").addEventListener("click", () => chrome.runtime.openOptionsPage());

$("reset").addEventListener("click", async () => {
  render(await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_RESET_TODAY" }));
});

refresh();
