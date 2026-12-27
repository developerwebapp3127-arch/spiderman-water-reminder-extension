const $ = (id) => document.getElementById(id);
const FIELDS = ["enabled", "intervalMinutes", "goal", "adaptive", "idleAware",
  "quietHoursEnabled", "quietStart", "quietEnd"];

function render(settings) {
  for (const field of FIELDS) {
    const el = $(field);
    if (el.type === "checkbox") el.checked = Boolean(settings[field]);
    else el.value = settings[field];
  }
}

async function refresh() {
  const state = await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_GET_STATE" });
  render(state.settings);
}

async function save() {
  const settings = {};
  for (const field of FIELDS) {
    const el = $(field);
    settings[field] = el.type === "checkbox" ? el.checked :
      el.type === "number" ? Number(el.value) : el.value;
  }
  const state = await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_SET_SETTINGS", settings });
  render(state.settings);
  $("status").textContent = "Saved. He's adjusting his web-swinging schedule.";
}

for (const field of FIELDS) $(field).addEventListener("change", save);

$("export").addEventListener("click", async () => {
  const { data } = await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_EXPORT" });
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "spider-peek-data.json";
  a.click();
  URL.revokeObjectURL(url);
  $("status").textContent = "Exported your hydration history.";
});

$("import").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const result = await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_IMPORT", data });
    if (!result.ok) throw new Error(result.error || "Import failed.");
    render(result.settings);
    $("status").textContent = "Imported. Welcome back, hero.";
  } catch (error) {
    $("status").textContent = `Import failed: ${error.message}`;
  }
  event.target.value = "";
});

$("reset").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_RESET_TODAY" });
  $("status").textContent = "Today's count reset to zero.";
});

refresh();
