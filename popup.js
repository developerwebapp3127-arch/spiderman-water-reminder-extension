const $ = (id) => document.getElementById(id);

function render(state) {
  $("glassesToday").textContent = state.glassesToday;
  $("goal").textContent = state.goal;
  $("enabled").checked = state.enabled;
  $("interval").value = String(state.intervalMinutes);
  $("dots").innerHTML = Array.from({ length: state.goal }, (_, i) =>
    `<span class="dot${i < state.glassesToday ? " full" : ""}"></span>`).join("");
}

async function refresh() {
  render(await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_GET_STATE" }));
}

async function saveSettings() {
  await chrome.runtime.sendMessage({
    type: "SPIDER_PEEK_SET_SETTINGS",
    enabled: $("enabled").checked,
    intervalMinutes: Number($("interval").value),
  });
  $("status").textContent = $("enabled").checked
    ? `He'll peek in every ${$("interval").selectedOptions[0].textContent}.`
    : "Reminders paused. He'll wait on the rooftop.";
}

$("enabled").addEventListener("change", saveSettings);
$("interval").addEventListener("change", saveSettings);

$("test").addEventListener("click", async () => {
  const result = await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_TEST" });
  $("status").textContent = result.ok
    ? "Peeking into your tab now!"
    : "He can't peek into this page, so he sent a notification instead.";
  if (result.ok) setTimeout(() => window.close(), 350);
});

$("reset").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_RESET_TODAY" });
  await refresh();
});

refresh();
