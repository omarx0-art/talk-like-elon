/*
 * How to run:
 * 1. Start the API in your Codespace (port 8000, visibility Public).
 * 2. Point the interface at it, in any of these ways:
 *      - DEFAULT_API_URL below (e.g. "https://your-codespace-8000.app.github.dev")
 *      - the Endpoint panel in the top-right corner
 *      - the URL parameter, e.g. index.html?api=https://your-codespace-8000.app.github.dev
 * 3. Open ui/index.html in a browser or serve it with:
 *      python -m http.server 3000 --directory ui
 */

// Single setting for the API base URL (no trailing slash).
const DEFAULT_API_URL = "http://localhost:8000";
const STORAGE_KEY = "talk_like_elon_api_url";
const QUERY_API_URL = new URLSearchParams(window.location.search).get("api");

const state = {
  apiUrl: (QUERY_API_URL || localStorage.getItem(STORAGE_KEY) || DEFAULT_API_URL).replace(/\/+$/, ""),
  loading: false,
  exchanges: [],
  timerId: null,
};

const els = {
  healthPill: document.getElementById("health-pill"),
  healthText: document.getElementById("health-text"),
  toggleEndpoint: document.getElementById("toggle-endpoint"),
  endpointPanel: document.getElementById("endpoint-panel"),
  endpointForm: document.getElementById("endpoint-form"),
  apiUrlInput: document.getElementById("api-url-input"),
  resetEndpoint: document.getElementById("reset-endpoint"),
  chatForm: document.getElementById("chat-form"),
  questionInput: document.getElementById("question-input"),
  charCount: document.getElementById("char-count"),
  charBarFill: document.getElementById("char-bar-fill"),
  tokensRange: document.getElementById("tokens-range"),
  tokensValue: document.getElementById("tokens-value"),
  tempRange: document.getElementById("temp-range"),
  tempValue: document.getElementById("temp-value"),
  seedInput: document.getElementById("seed-input"),
  randomSeedBtn: document.getElementById("random-seed-btn"),
  sendBtn: document.getElementById("send-btn"),
  liveTimer: document.getElementById("live-timer"),
  loadingBar: document.getElementById("loading-bar"),
  errorBanner: document.getElementById("error-banner"),
  errorTitle: document.getElementById("error-title"),
  errorMessage: document.getElementById("error-message"),
  dismissError: document.getElementById("dismiss-error"),
  emptyState: document.getElementById("empty-state"),
  transcriptList: document.getElementById("transcript-list"),
  clearBtn: document.getElementById("clear-btn"),
  statLastLatency: document.getElementById("stat-last-latency"),
  statAvgLatency: document.getElementById("stat-avg-latency"),
  statCount: document.getElementById("stat-count"),
  statHost: document.getElementById("stat-host"),
};

function updateHostDisplay() {
  try {
    const parsed = new URL(state.apiUrl);
    els.statHost.textContent = parsed.host;
    els.statHost.title = state.apiUrl;
  } catch {
    els.statHost.textContent = state.apiUrl;
  }
}

function setHealthStatus(kind, label) {
  els.healthPill.classList.remove("is-ok", "is-error", "is-checking");
  if (kind) els.healthPill.classList.add(kind);
  els.healthText.textContent = label;
}

async function checkHealth() {
  setHealthStatus("is-checking", "Checking API…");
  try {
    const res = await fetch(`${state.apiUrl}/health`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    const modelShort = (data.model || "").split("/").pop() || "connected";
    setHealthStatus("is-ok", `${modelShort} · ${data.quantization || "Q4_K_M"}`);
  } catch {
    setHealthStatus("is-error", "API offline");
  }
}

function showError(title, message) {
  els.errorTitle.textContent = title;
  els.errorMessage.textContent = message;
  els.errorBanner.hidden = false;
}

function hideError() {
  els.errorBanner.hidden = true;
}

function updateCharCount() {
  const len = els.questionInput.value.length;
  const pct = Math.min(100, (len / 2000) * 100);
  const atLimit = len >= 1900;
  els.charCount.textContent = `${len} / 2000`;
  els.charCount.classList.toggle("is-limit", atLimit);
  els.charBarFill.style.width = `${pct}%`;
  els.charBarFill.classList.toggle("is-limit", atLimit);
}

function syncPresetHighlight(groupName, currentVal) {
  const row = document.querySelector(`.preset-row[data-target="${groupName}"]`);
  if (!row) return;
  row.querySelectorAll(".preset-btn").forEach((btn) => {
    const match = Number.parseFloat(btn.dataset.val) === Number.parseFloat(currentVal);
    btn.classList.toggle("is-active", match);
  });
}

function updateTelemetry() {
  const count = state.exchanges.length;
  els.statCount.textContent = String(count);
  if (count === 0) {
    els.statLastLatency.textContent = "-";
    els.statAvgLatency.textContent = "-";
    return;
  }
  const latest = state.exchanges[0].latency_ms;
  const avg = Math.round(
    state.exchanges.reduce((sum, item) => sum + item.latency_ms, 0) / count
  );
  els.statLastLatency.textContent = `${latest.toLocaleString()} ms`;
  els.statAvgLatency.textContent = `${avg.toLocaleString()} ms`;
}

function renderTranscript() {
  els.transcriptList.innerHTML = "";
  const hasItems = state.exchanges.length > 0;
  els.emptyState.hidden = hasItems;
  els.clearBtn.hidden = !hasItems;
  updateTelemetry();

  for (const item of state.exchanges) {
    const article = document.createElement("article");
    article.className = "exchange-item";

    const q = document.createElement("p");
    q.className = "exchange-question";
    q.textContent = item.question;

    const a = document.createElement("p");
    a.className = "exchange-answer";
    a.textContent = item.answer;

    const meta = document.createElement("div");
    meta.className = "exchange-meta";

    const stats = document.createElement("div");
    stats.className = "meta-stats";
    stats.innerHTML = `
      <span class="latency-badge">latency_ms: ${item.latency_ms.toLocaleString()} ms</span>
      <span>max_new_tokens: ${item.max_new_tokens}</span>
      <span>temperature: ${item.temperature.toFixed(2)}</span>
      ${item.seed !== null ? `<span>seed: ${item.seed}</span>` : ""}
    `;

    const actions = document.createElement("div");
    actions.className = "meta-actions";

    const rerunBtn = document.createElement("button");
    rerunBtn.type = "button";
    rerunBtn.className = "btn-ghost btn-sm";
    rerunBtn.textContent = "Re-run";
    rerunBtn.addEventListener("click", () => {
      els.questionInput.value = item.question;
      updateCharCount();
      els.chatForm.requestSubmit();
    });

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn-ghost btn-sm";
    copyBtn.textContent = "Copy";
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(item.answer);
        copyBtn.textContent = "Copied";
        setTimeout(() => {
          copyBtn.textContent = "Copy";
        }, 1400);
      } catch {
        copyBtn.textContent = "Failed";
      }
    });

    actions.append(rerunBtn, copyBtn);
    meta.append(stats, actions);
    article.append(q, a, meta);
    els.transcriptList.appendChild(article);
  }
}

function startLoadingTimer() {
  const startedAt = performance.now();
  els.liveTimer.textContent = "0.0s";
  els.liveTimer.hidden = false;
  els.loadingBar.hidden = false;
  state.timerId = setInterval(() => {
    const elapsed = (performance.now() - startedAt) / 1000;
    els.liveTimer.textContent = `${elapsed.toFixed(1)}s`;
  }, 100);
}

function stopLoadingTimer() {
  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
  els.liveTimer.hidden = true;
  els.loadingBar.hidden = true;
}

async function submitQuestion(event) {
  event.preventDefault();
  if (state.loading) return;

  hideError();
  const question = els.questionInput.value.trim();
  if (!question) {
    showError("Question required", "Please enter an interviewer question before sending.");
    els.questionInput.focus();
    return;
  }

  const maxNewTokens = Number.parseInt(els.tokensRange.value, 10);
  const temperature = Number.parseFloat(els.tempRange.value);
  const seedRaw = els.seedInput.value.trim();
  const seed = seedRaw === "" ? null : Number.parseInt(seedRaw, 10);

  const payload = {
    question,
    max_new_tokens: maxNewTokens,
    temperature,
  };
  if (seed !== null && !Number.isNaN(seed)) {
    payload.seed = seed;
  }

  state.loading = true;
  els.sendBtn.disabled = true;
  els.sendBtn.querySelector(".btn-label").textContent = "Generating…";
  startLoadingTimer();

  try {
    const res = await fetch(`${state.apiUrl}/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      let detail = `Server returned HTTP ${res.status}.`;
      try {
        const errJson = await res.json();
        if (errJson.detail) {
          detail = Array.isArray(errJson.detail)
            ? errJson.detail.map((d) => `${d.loc?.join(".")}: ${d.msg}`).join("; ")
            : String(errJson.detail);
        }
      } catch {
        // Ignore non-JSON error body
      }
      showError(`API Error (${res.status})`, detail);
      return;
    }

    const data = await res.json();
    state.exchanges.unshift({
      question,
      answer: data.answer,
      latency_ms: data.latency_ms,
      max_new_tokens: maxNewTokens,
      temperature,
      seed: payload.seed ?? null,
    });
    renderTranscript();
    if (els.healthText.textContent === "API offline") {
      checkHealth();
    }
  } catch {
    showError(
      "API Unreachable",
      `Could not reach ${state.apiUrl}. Ensure uvicorn is running on port 8000 and the Codespaces port visibility is set to Public.`
    );
    setHealthStatus("is-error", "API offline");
  } finally {
    state.loading = false;
    stopLoadingTimer();
    els.sendBtn.disabled = false;
    els.sendBtn.querySelector(".btn-label").textContent = "Send Prompt";
  }
}

// Event bindings
els.apiUrlInput.value = state.apiUrl;
updateHostDisplay();

els.toggleEndpoint.addEventListener("click", () => {
  const isHidden = els.endpointPanel.hidden;
  els.endpointPanel.hidden = !isHidden;
  els.toggleEndpoint.setAttribute("aria-expanded", String(isHidden));
});

els.endpointForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const next = els.apiUrlInput.value.trim().replace(/\/+$/, "");
  if (!next) return;
  state.apiUrl = next;
  localStorage.setItem(STORAGE_KEY, next);
  els.endpointPanel.hidden = true;
  els.toggleEndpoint.setAttribute("aria-expanded", "false");
  hideError();
  updateHostDisplay();
  checkHealth();
});

els.resetEndpoint.addEventListener("click", () => {
  state.apiUrl = DEFAULT_API_URL.replace(/\/+$/, "");
  els.apiUrlInput.value = state.apiUrl;
  localStorage.removeItem(STORAGE_KEY);
  hideError();
  updateHostDisplay();
  checkHealth();
});

els.healthPill.addEventListener("click", checkHealth);
els.questionInput.addEventListener("input", updateCharCount);

els.questionInput.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    e.preventDefault();
    els.chatForm.requestSubmit();
  }
});

els.tokensRange.addEventListener("input", () => {
  els.tokensValue.textContent = els.tokensRange.value;
  syncPresetHighlight("tokens", els.tokensRange.value);
});

els.tempRange.addEventListener("input", () => {
  els.tempValue.textContent = Number.parseFloat(els.tempRange.value).toFixed(2);
  syncPresetHighlight("temp", els.tempRange.value);
});

document.querySelectorAll(".preset-row").forEach((row) => {
  const target = row.dataset.target;
  row.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.val;
      if (target === "tokens") {
        els.tokensRange.value = val;
        els.tokensValue.textContent = val;
        syncPresetHighlight("tokens", val);
      } else if (target === "temp") {
        els.tempRange.value = val;
        els.tempValue.textContent = Number.parseFloat(val).toFixed(2);
        syncPresetHighlight("temp", val);
      }
    });
  });
});

els.randomSeedBtn.addEventListener("click", () => {
  els.seedInput.value = String(Math.floor(Math.random() * 99999) + 1);
});

document.querySelectorAll(".prompt-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    els.questionInput.value = chip.dataset.prompt || "";
    updateCharCount();
    els.questionInput.focus();
  });
});

els.chatForm.addEventListener("submit", submitQuestion);
els.dismissError.addEventListener("click", hideError);

els.clearBtn.addEventListener("click", () => {
  state.exchanges = [];
  renderTranscript();
});

// Initial check
updateCharCount();
checkHealth();
