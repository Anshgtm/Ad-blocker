export interface PlainEnglishLeakEvent {
  timestamp: number;
  kind:
    | "ad_blocked"
    | "popup_blocked"
    | "tracker_blocked"
    | "fingerprint_blocked"
    | "beacon_detected"
    | "cookie_rejected";
  domain: string;
  plainEnglish: string;
}

export interface TabShieldState {
  tabId: number;
  siteHost: string;
  siteUrl: string;
  adsBlocked: number;
  popupsBlocked: number;
  trackersBlocked: number;
  fingerprintsBlocked: number;
  cookiesRejected: number;
  estimatedKbSaved: number;
  blockedDomains: string[];
  consoleErrors: string[];
  failedRequests: string[];
  events: PlainEnglishLeakEvent[];
  paused: boolean;
}

interface SyncedUnbreakRule {
  id: string;
  sitePattern: string;
  pathPattern: string;
  allowedDomain: string;
  reason: string;
  active: boolean;
}

const DEFAULT_API_BASE = "http://localhost:3000";
const PAUSE_RULE_OFFSET = 900000;
const UNBREAK_RULE_OFFSET = 500000;

const tabStateMap = new Map<number, TabShieldState>();
let domainSummaryMap = new Map<
  string,
  { vendor: string; category: string; plainEnglishSummary: string }
>();

function getOrInitTabState(tabId: number, siteUrl = ""): TabShieldState {
  let current = tabStateMap.get(tabId);
  if (!current) {
    let siteHost = "";
    try {
      if (siteUrl.startsWith("http")) siteHost = new URL(siteUrl).hostname.toLowerCase();
    } catch {
      siteHost = "";
    }
    current = {
      tabId,
      siteHost,
      siteUrl,
      adsBlocked: 0,
      popupsBlocked: 0,
      trackersBlocked: 0,
      fingerprintsBlocked: 0,
      cookiesRejected: 0,
      estimatedKbSaved: 0,
      blockedDomains: [],
      consoleErrors: [],
      failedRequests: [],
      events: [],
      paused: false,
    };
    tabStateMap.set(tabId, current);
  } else if (siteUrl && siteUrl !== current.siteUrl) {
    current.siteUrl = siteUrl;
    try {
      if (siteUrl.startsWith("http")) {
        current.siteHost = new URL(siteUrl).hostname.toLowerCase();
      }
    } catch {
      // ignore
    }
  }
  return current;
}

function pushEvent(state: TabShieldState, event: PlainEnglishLeakEvent) {
  state.events.unshift(event);
  if (state.events.length > 60) state.events.length = 60;
  if (event.domain && !state.blockedDomains.includes(event.domain)) {
    state.blockedDomains.push(event.domain);
    if (state.blockedDomains.length > 80) state.blockedDomains.shift();
  }
  updateBadge(state.tabId, state);
}

function updateBadge(tabId: number, state: TabShieldState) {
  if (tabId < 0) return;
  const total =
    state.adsBlocked +
    state.popupsBlocked +
    state.trackersBlocked +
    state.fingerprintsBlocked;
  const text = state.paused ? "OFF" : total > 0 ? String(Math.min(999, total)) : "";
  chrome.action.setBadgeText({ tabId, text }).catch(() => {});
  chrome.action
    .setBadgeBackgroundColor({
      tabId,
      color: state.paused ? "#52525b" : "#10b981",
    })
    .catch(() => {});
}

async function getApiBaseUrl(): Promise<string> {
  const stored = await chrome.storage.local.get(["apiBaseUrl"]);
  return typeof stored.apiBaseUrl === "string" && stored.apiBaseUrl.trim()
    ? stored.apiBaseUrl.trim().replace(/\/$/, "")
    : DEFAULT_API_BASE;
}

async function getPausedSites(): Promise<string[]> {
  const stored = await chrome.storage.local.get(["pausedSites"]);
  return Array.isArray(stored.pausedSites) ? stored.pausedSites : [];
}

async function syncRulesWithDashboard(): Promise<{
  syncedCount: number;
  apiBaseUrl: string;
}> {
  const apiBaseUrl = await getApiBaseUrl();
  try {
    const res = await fetch(`${apiBaseUrl}/api/extension/rules`);
    if (!res.ok) return { syncedCount: 0, apiBaseUrl };
    const data = (await res.json()) as {
      unbreakRules?: SyncedUnbreakRule[];
      blockTemplates?: Array<{
        domain: string;
        vendor: string;
        category: string;
        plainEnglishSummary: string;
      }>;
    };

    if (Array.isArray(data.blockTemplates)) {
      const nextMap = new Map<
        string,
        { vendor: string; category: string; plainEnglishSummary: string }
      >();
      for (const tpl of data.blockTemplates) {
        nextMap.set(tpl.domain, tpl);
      }
      domainSummaryMap = nextMap;
    }

    const activeUnbreak = (data.unbreakRules || []).filter((r) => r.active);
    const pausedSites = await getPausedSites();

    const existingDynamic = await chrome.declarativeNetRequest.getDynamicRules();
    const removeRuleIds = existingDynamic.map((r) => r.id);

    const addRules: chrome.declarativeNetRequest.Rule[] = [];

    activeUnbreak.slice(0, 150).forEach((rule, idx) => {
      addRules.push({
        id: UNBREAK_RULE_OFFSET + idx + 1,
        priority: 100,
        action: { type: chrome.declarativeNetRequest.RuleActionType.ALLOW },
        condition: {
          urlFilter: `||${rule.allowedDomain}^`,
          initiatorDomains: [rule.sitePattern],
        },
      });
    });

    pausedSites.slice(0, 50).forEach((siteHost, idx) => {
      addRules.push({
        id: PAUSE_RULE_OFFSET + idx + 1,
        priority: 200,
        action: {
          type: chrome.declarativeNetRequest.RuleActionType.ALLOW_ALL_REQUESTS,
        },
        condition: {
          requestDomains: [siteHost],
          resourceTypes: [chrome.declarativeNetRequest.ResourceType.MAIN_FRAME],
        },
      });
    });

    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds,
      addRules,
    });

    await chrome.storage.local.set({ syncedUnbreakRules: activeUnbreak });
    return { syncedCount: activeUnbreak.length, apiBaseUrl };
  } catch {
    return { syncedCount: 0, apiBaseUrl };
  }
}

// Listen to native declarativeNetRequest blocks in real time (no content-script overhead)
if (chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener((info) => {
    const tabId = info.request.tabId;
    if (tabId < 0) return;

    let reqHost = "";
    try {
      reqHost = new URL(info.request.url).hostname.toLowerCase();
    } catch {
      return;
    }

    const state = getOrInitTabState(tabId);
    const meta = Array.from(domainSummaryMap.entries()).find(
      ([d]) => reqHost === d || reqHost.endsWith(`.${d}`),
    )?.[1];

    const isAdOrPopup =
      meta?.category === "ad_popup" ||
      meta?.category === "advertising" ||
      /ads|doubleclick|googlesyndication|popads|propeller|adsterra|taboola|outbrain|criteo/i.test(
        reqHost,
      );

    if (info.rule.rulesetId === "ads_and_trackers") {
      if (isAdOrPopup) {
        state.adsBlocked += 1;
        state.estimatedKbSaved += 42;
      } else {
        state.trackersBlocked += 1;
        state.estimatedKbSaved += 18;
      }

      pushEvent(state, {
        timestamp: Date.now(),
        kind: isAdOrPopup ? "ad_blocked" : "tracker_blocked",
        domain: reqHost,
        plainEnglish: meta
          ? `Blocked ${meta.vendor}: ${meta.plainEnglishSummary}`
          : isAdOrPopup
            ? `Blocked ad/popup script from ${reqHost}`
            : `Blocked tracking beacon to ${reqHost}`,
      });
    }
  });
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "loading" && tab.url) {
    tabStateMap.delete(tabId);
    const state = getOrInitTabState(tabId, tab.url);
    void getPausedSites().then((paused) => {
      state.paused = paused.includes(state.siteHost);
      updateBadge(tabId, state);
    });
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tabStateMap.delete(tabId);
});

chrome.runtime.onInstalled.addListener(() => {
  void syncRulesWithDashboard();
});

chrome.runtime.onStartup.addListener(() => {
  void syncRulesWithDashboard();
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = msg?.tabId ?? sender.tab?.id ?? -1;

  if (msg?.type === "CONTENT_EVENT" && tabId >= 0) {
    const state = getOrInitTabState(tabId, sender.tab?.url || msg.siteUrl || "");
    if (msg.kind === "popup_blocked") {
      state.popupsBlocked += 1;
      state.estimatedKbSaved += 35;
    } else if (msg.kind === "fingerprint_blocked") {
      state.fingerprintsBlocked += 1;
    } else if (msg.kind === "cookie_rejected") {
      state.cookiesRejected += 1;
    } else if (msg.kind === "ad_blocked") {
      state.adsBlocked += Number(msg.count || 1);
      state.estimatedKbSaved += 25;
    } else if (msg.kind === "beacon_detected") {
      state.trackersBlocked += 1;
    }

    pushEvent(state, {
      timestamp: Date.now(),
      kind: msg.kind,
      domain: msg.domain || state.siteHost,
      plainEnglish: msg.plainEnglish || "Blocked privacy-invasive behavior",
    });
    sendResponse({ ok: true });
    return false;
  }

  if (msg?.type === "CONTENT_ERROR" && tabId >= 0) {
    const state = getOrInitTabState(tabId, sender.tab?.url || "");
    if (msg.errorText && state.consoleErrors.length < 25) {
      state.consoleErrors.push(String(msg.errorText));
    }
    if (msg.failedUrl && state.failedRequests.length < 25) {
      state.failedRequests.push(String(msg.failedUrl));
    }
    sendResponse({ ok: true });
    return false;
  }

  if (msg?.type === "GET_TAB_STATE") {
    void (async () => {
      const [activeTab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      const resolvedId = activeTab?.id ?? tabId;
      const state = getOrInitTabState(resolvedId, activeTab?.url || "");
      const pausedSites = await getPausedSites();
      state.paused = pausedSites.includes(state.siteHost);
      const apiBaseUrl = await getApiBaseUrl();
      const stored = await chrome.storage.local.get(["syncedUnbreakRules"]);
      sendResponse({
        state,
        apiBaseUrl,
        syncedUnbreakRules: stored.syncedUnbreakRules || [],
      });
    })();
    return true;
  }

  if (msg?.type === "TOGGLE_SITE_SHIELD") {
    void (async () => {
      const host = String(msg.siteHost || "").toLowerCase();
      if (!host) {
        sendResponse({ ok: false });
        return;
      }
      const paused = await getPausedSites();
      const isCurrentlyPaused = paused.includes(host);
      const nextPaused = isCurrentlyPaused
        ? paused.filter((h) => h !== host)
        : [...paused, host];
      await chrome.storage.local.set({ pausedSites: nextPaused });
      await syncRulesWithDashboard();

      const [activeTab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (activeTab?.id !== undefined) {
        const state = getOrInitTabState(activeTab.id, activeTab.url || "");
        state.paused = !isCurrentlyPaused;
        updateBadge(activeTab.id, state);
        await chrome.tabs.reload(activeTab.id);
      }
      sendResponse({ ok: true, paused: !isCurrentlyPaused });
    })();
    return true;
  }

  if (msg?.type === "FIX_BROKEN_SITE") {
    void (async () => {
      const [activeTab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (!activeTab?.id || !activeTab.url) {
        sendResponse({ ok: false, error: "No active tab URL" });
        return;
      }

      const state = getOrInitTabState(activeTab.id, activeTab.url);
      const apiBaseUrl = await getApiBaseUrl();

      try {
        const res = await fetch(`${apiBaseUrl}/api/extension/unbreak`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            siteUrl: activeTab.url,
            blockedDomains: state.blockedDomains,
            failedRequests: state.failedRequests,
            consoleErrors: state.consoleErrors,
            pageFeatureHint: msg.hint || "",
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          sendResponse({ ok: false, error: data.error || "Unbreak failed" });
          return;
        }
        await syncRulesWithDashboard();
        await chrome.tabs.reload(activeTab.id);
        sendResponse({ ok: true, result: data });
      } catch (err) {
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : "Failed to reach CloakAudit API",
        });
      }
    })();
    return true;
  }

  if (msg?.type === "SYNC_RULES") {
    void (async () => {
      if (typeof msg.apiBaseUrl === "string" && msg.apiBaseUrl.trim()) {
        await chrome.storage.local.set({
          apiBaseUrl: msg.apiBaseUrl.trim().replace(/\/$/, ""),
        });
      }
      const res = await syncRulesWithDashboard();
      sendResponse({ ok: true, ...res });
    })();
    return true;
  }

  return false;
});
