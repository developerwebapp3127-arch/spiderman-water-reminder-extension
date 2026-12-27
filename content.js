(() => {
  if (window.__spiderPeekInstalled) return;
  window.__spiderPeekInstalled = true;

  const inExtension = typeof chrome !== "undefined" && chrome.runtime?.getURL;
  const assetUrl = (path) => (inExtension ? chrome.runtime.getURL(path) : path);

  let host = null;
  let autoHideTimer = null;
  let exitTimer = null;
  let building = null;
  let generation = 0;
  let visible = false;
  let acted = false;

  async function buildOverlay() {
    const [svg, css] = await Promise.all([
      fetch(assetUrl("assets/spider-peek.svg")).then((r) => r.text()),
      fetch(assetUrl("content.css")).then((r) => r.text()),
    ]);

    host = document.createElement("div");
    host.id = "spider-peek-host";
    const shadow = host.attachShadow({ mode: "open" });

    shadow.innerHTML = `
      <style>${css}</style>
      <div class="peek" role="alertdialog" aria-label="Drink water reminder" aria-describedby="spider-peek-title">
        <div class="swing">
          <div class="mascot" aria-hidden="true">${svg}</div>
          <div class="bubble">
            <button class="close" aria-label="Dismiss reminder">&times;</button>
            <p class="title" id="spider-peek-title">Hey! <span data-message>Time to drink some water!</span></p>
            <div class="progress" data-progress role="img"></div>
            <p class="sub" data-status aria-live="polite">One glass now keeps the hero going. Keys: D drank · S snooze · Esc dismiss</p>
            <div class="actions">
              <button class="primary" data-action="drank">Drank it</button>
              <button data-action="snooze">Snooze 10 min</button>
            </div>
          </div>
        </div>
      </div>`;

    shadow.querySelector(".close").addEventListener("click", () => hide("dismissed"));
    shadow.querySelector('[data-action="drank"]').addEventListener("click", drank);
    shadow.querySelector('[data-action="snooze"]').addEventListener("click", snooze);
    document.addEventListener("keydown", onKeydown, true);

    document.documentElement.appendChild(host);
    return shadow;
  }

  function renderProgress(glasses, goal) {
    const el = host.shadowRoot.querySelector("[data-progress]");
    el.innerHTML = Array.from({ length: goal }, (_, i) =>
      `<span class="pdot${i < glasses ? " full" : ""}"></span>`).join("");
    el.setAttribute("aria-label", `${glasses} of ${goal} glasses today`);
  }

  async function drank(event) {
    if (acted) return;
    acted = true;
    const shadow = host.shadowRoot;
    shadow.querySelector('[data-action="drank"]').disabled = true;
    const status = shadow.querySelector("[data-status]");
    if (inExtension) {
      const current = generation;
      const result = await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_DRANK" }).catch(() => null);
      if (current !== generation) return;
      if (!result?.ok) {
        status.textContent = "Could not confirm. Check your total.";
        acted = false;
        shadow.querySelector('[data-action="drank"]').disabled = false;
        return;
      }
      status.textContent = result.streak > 1
        ? `Nice! ${result.glassesToday} of ${result.goal} today — ${result.streak}-day streak!`
        : `Nice! ${result.glassesToday} of ${result.goal} glasses today.`;
      renderProgress(result.glassesToday, result.goal);
    } else {
      status.textContent = "Nice! Hydration hero status: unlocked.";
    }
    shadow.querySelector(".peek").classList.add("celebrate");
    setTimeout(() => hide("drank"), 1400);
  }

  async function snooze() {
    if (acted) return;
    acted = true;
    try {
      if (inExtension) await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_SNOOZE" });
    } catch { /* background unreachable; still hide */ }
    hide("snoozed");
  }

  function onKeydown(event) {
    if (!visible || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (target && (target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(target.tagName))) return;
    const key = event.key.toLowerCase();
    if (key === "d") { event.preventDefault(); drank(); }
    else if (key === "s") { event.preventDefault(); snooze(); }
    else if (key === "escape") { event.preventDefault(); hide("dismissed"); }
  }

  async function show(payload = {}) {
    if (!host) {
      building = building || buildOverlay().catch((error) => { building = null; throw error; });
      await building;
    }
    if (!host.isConnected) document.documentElement.appendChild(host);
    generation += 1;
    clearTimeout(exitTimer);
    acted = false;
    visible = true;
    host.style.display = "block";
    const shadow = host.shadowRoot;
    const peek = shadow.querySelector(".peek");
    shadow.querySelector("[data-message]").textContent =
      payload.message || "Time to drink some water!";
    renderProgress(payload.glassesToday || 0, payload.goal || 8);
    peek.classList.toggle("urgent", (payload.escalation || 0) >= 2);
    peek.classList.remove("leaving", "celebrate", "show");
    void peek.offsetWidth;
    peek.classList.add("show");
    shadow.querySelector('[data-action="drank"]').disabled = false;
    if (!document.activeElement || document.activeElement === document.body) {
      setTimeout(() => shadow.querySelector('[data-action="drank"]').focus({ preventScroll: true }), 900);
    }
    clearTimeout(autoHideTimer);
    autoHideTimer = setTimeout(() => hide("missed"), 60000);
  }

  function hide(reason) {
    if (!host || !visible) return;
    visible = false;
    clearTimeout(autoHideTimer);
    if (reason === "missed" && inExtension && !acted && document.visibilityState === "visible") {
      chrome.runtime.sendMessage({ type: "SPIDER_PEEK_MISSED" }).catch(() => {});
    }
    generation += 1;
    const peek = host.shadowRoot.querySelector(".peek");
    peek.classList.add("leaving");
    clearTimeout(exitTimer);
    exitTimer = setTimeout(() => {
      if (host) host.style.display = "none";
    }, 650);
  }

  window.__spiderPeek = { show, hide };

  if (inExtension) {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type !== "SPIDER_PEEK_SHOW") return;
      show(message).then(
        () => sendResponse({ ok: true }),
        (error) => sendResponse({ ok: false, error: String(error?.message || error) }));
      return true;
    });
  }
})();
