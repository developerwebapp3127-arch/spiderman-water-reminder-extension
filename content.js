(() => {
  if (window.__spiderPeekInstalled) return;
  window.__spiderPeekInstalled = true;

  const inExtension = typeof chrome !== "undefined" && chrome.runtime?.getURL;
  const assetUrl = (path) => (inExtension ? chrome.runtime.getURL(path) : path);
  const MESSAGES = [
    "Time to drink some water!",
    "Your spider-sense is tingling… for hydration.",
    "Heroes hydrate. Grab a glass!",
    "Quick water break, then back to saving the day.",
  ];

  let host = null;
  let autoHideTimer = null;

  async function buildOverlay() {
    const [svg, css] = await Promise.all([
      fetch(assetUrl("assets/spider-peek.svg")).then((r) => r.text()),
      fetch(assetUrl("content.css")).then((r) => r.text()),
    ]);

    host = document.createElement("div");
    host.id = "spider-peek-host";
    const shadow = host.attachShadow({ mode: "open" });
    const message = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];

    shadow.innerHTML = `
      <style>${css}</style>
      <div class="peek" role="dialog" aria-label="Drink water reminder">
        <div class="swing">
          <div class="mascot" aria-hidden="true">${svg}</div>
          <div class="bubble">
            <button class="close" aria-label="Dismiss reminder">&times;</button>
            <p class="title">Hey! ${message}</p>
            <p class="sub" data-status>One glass now keeps the hero going.</p>
            <div class="actions">
              <button class="primary" data-action="drank">Drank it</button>
              <button data-action="snooze">Snooze 10 min</button>
            </div>
          </div>
        </div>
      </div>`;

    shadow.querySelector(".close").addEventListener("click", () => hide());
    shadow.querySelector('[data-action="drank"]').addEventListener("click", async (event) => {
      event.currentTarget.disabled = true;
      const status = shadow.querySelector("[data-status]");
      if (inExtension) {
        const result = await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_DRANK" });
        status.textContent = `Nice! ${result.glassesToday} of ${result.goal} glasses today.`;
      } else {
        status.textContent = "Nice! Hydration hero status: unlocked.";
      }
      shadow.querySelector(".peek").classList.add("celebrate");
      setTimeout(() => hide(), 1400);
    });
    shadow.querySelector('[data-action="snooze"]').addEventListener("click", async () => {
      if (inExtension) await chrome.runtime.sendMessage({ type: "SPIDER_PEEK_SNOOZE" });
      hide();
    });

    document.documentElement.appendChild(host);
    return shadow;
  }

  async function show() {
    if (!host) await buildOverlay();
    host.style.display = "block";
    const peek = host.shadowRoot.querySelector(".peek");
    peek.classList.remove("leaving", "celebrate");
    // Restart the drop-in animation on every peek.
    peek.classList.remove("show");
    void peek.offsetWidth;
    peek.classList.add("show");
    clearTimeout(autoHideTimer);
    autoHideTimer = setTimeout(() => hide(), 60000);
  }

  function hide() {
    if (!host) return;
    clearTimeout(autoHideTimer);
    const peek = host.shadowRoot.querySelector(".peek");
    peek.classList.add("leaving");
    setTimeout(() => {
      if (host) host.style.display = "none";
    }, 650);
  }

  window.__spiderPeek = { show, hide };

  if (inExtension) {
    chrome.runtime.onMessage.addListener((message) => {
      if (message?.type === "SPIDER_PEEK_SHOW") show();
    });
  }
})();
