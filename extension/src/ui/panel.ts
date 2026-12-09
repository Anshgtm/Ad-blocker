interface LeakEvent {
  timestamp: number;
  kind: string;
  domain: string;
  plainEnglish: string;
}

interface TabState {
  tabId: number;
  siteHost: string;
  siteUrl: string;
  adsBlocked: number;
  popupsBlocked: number;
  trackersBlocked: number;
  fingerprintsBlocked: number;
  cookiesRejected: number;
  estimatedKbSaved: number;
  events: LeakEvent[];
  paused: boolean;
}

const root = document.getElementById("app")!;
let statusMessage = "";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function render(state: TabState, apiBaseUrl: string) {
  const totalSavedMb = (state.estimatedKbSaved / 1024).toFixed(2);
  const feedHtml =
    state.events.length === 0
      ? `<div class="feed-item" style="color:#71717a;">No ad popups or tracking leaks observed on this tab yet.</div>`
      : state.events
          .slice(0, 25)
          .map(
            (ev) => `
        <div class="feed-item">
          <div class="feed-domain">${escapeHtml(ev.kind.replace("_", " ").toUpperCase())} · ${escapeHtml(ev.domain)}</div>
          <div>${escapeHtml(ev.plainEnglish)}</div>
        </div>`,
          )
          .join("");

  root.innerHTML = `
    <div class="header">
      <div class="brand">Cloak<span class="brand-accent">Audit</span> Shield</div>
      <span class="pill ${state.paused ? "paused" : ""}">
        ${state.paused ? "Paused on Site" : "Shield Active"}
      </span>
    </div>

    <div class="site-card">
      <div class="section-title">Active Site</div>
      <div class="site-host">${escapeHtml(state.siteHost || "New Tab")}</div>
    </div>

    <div class="stats-grid">
      <div class="stat">
        <div class="stat-val rose">${state.adsBlocked + state.popupsBlocked}</div>
        <div class="stat-label">Ads &amp; Popups Blocked</div>
      </div>
      <div class="stat">
        <div class="stat-val amber">${state.trackersBlocked}</div>
        <div class="stat-label">Trackers &amp; Beacons Stopped</div>
      </div>
      <div class="stat">
        <div class="stat-val cyan">${state.fingerprintsBlocked + state.cookiesRejected}</div>
        <div class="stat-label">Fingerprints / Cookies Rejected</div>
      </div>
      <div class="stat">
        <div class="stat-val">${totalSavedMb} MB</div>
        <div class="stat-label">Est. Bandwidth Saved</div>
      </div>
    </div>

    <div class="actions">
      <button id="btn-unbreak" class="unbreak">Site Broken? AI Fix</button>
      <button id="btn-toggle">${state.paused ? "Resume Shield" : "Pause on Site"}</button>
    </div>

    ${statusMessage ? `<div class="status-msg">${escapeHtml(statusMessage)}</div>` : ""}

    <div class="section-title" style="margin-top:8px;">What Data Tried to Leave? (Plain English)</div>
    <div class="feed">${feedHtml}</div>

    <div class="site-card">
      <div class="section-title">Synced CloakAudit Dashboard</div>
      <div class="sync-row">
        <input id="api-base" value="${escapeHtml(apiBaseUrl)}" />
        <button id="btn-sync" class="primary">Sync</button>
      </div>
      <div style="margin-top:8px; display:flex; justify-content:space-between; font-size:11px;">
        <a id="open-dashboard" href="#" style="color:#34d399; text-decoration:none;">Open Dashboard ↗</a>
        <a id="open-extension-hub" href="#" style="color:#67e8f9; text-decoration:none;">Manage Rules ↗</a>
      </div>
    </div>
  `;

  document.getElementById("btn-toggle")?.addEventListener("click", () => {
    chrome.runtime.sendMessage(
      { type: "TOGGLE_SITE_SHIELD", siteHost: state.siteHost },
      () => void loadState(),
    );
  });

  document.getElementById("btn-unbreak")?.addEventListener("click", () => {
    statusMessage = "Diagnosing broken dependency with CloakAudit AI...";
    render(state, apiBaseUrl);
    chrome.runtime.sendMessage({ type: "FIX_BROKEN_SITE" }, (res) => {
      if (res?.ok && res.result?.recommendation) {
        statusMessage = `Fixed! Allowed ${res.result.recommendation.recommendedDomain} on ${res.result.recommendation.pathPattern}`;
      } else {
        statusMessage = res?.error || "Could not apply surgical fix.";
      }
      void loadState();
    });
  });

  document.getElementById("btn-sync")?.addEventListener("click", () => {
    const input = document.getElementById("api-base") as HTMLInputElement | null;
    const nextUrl = input?.value?.trim() || apiBaseUrl;
    chrome.runtime.sendMessage(
      { type: "SYNC_RULES", apiBaseUrl: nextUrl },
      (res) => {
        statusMessage = `Synced ${res?.syncedCount ?? 0} unbreak rules from ${nextUrl}`;
        void loadState();
      },
    );
  });

  document.getElementById("open-dashboard")?.addEventListener("click", (e) => {
    e.preventDefault();
    void chrome.tabs.create({ url: apiBaseUrl });
  });

  document
    .getElementById("open-extension-hub")
    ?.addEventListener("click", (e) => {
      e.preventDefault();
      void chrome.tabs.create({ url: `${apiBaseUrl}/extension` });
    });
}

async function loadState() {
  chrome.runtime.sendMessage({ type: "GET_TAB_STATE" }, (res) => {
    if (!res?.state) return;
    render(res.state, res.apiBaseUrl || "http://localhost:3000");
  });
}

void loadState();
