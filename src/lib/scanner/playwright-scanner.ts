import fs from "node:fs";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { extractRedactedPayloadShape, redactCookieValue, redactUrlAndExtractShape } from "@/lib/privacy/redact";
import { isRequestUrlSafeForBrowser, validateTargetUrl } from "@/lib/security/ssrf";
import type {
  CookieSnapshot,
  DarkPatternAnalysis,
  FingerprintEvent,
  RedactedPayloadShape,
  ScanPhase,
  ScanProfile,
  StorageSnapshot,
  TrackerCategory,
} from "@/lib/types";
import { resolveCnameCloaking, type CnameResolutionResult } from "./cname";
import { analyzeConsentBannerDom, clickConsentControl } from "./consent-analyzer";
import { extractHostnameSafe, getRegistrableDomain } from "./domain-utils";
import { classifyNetworkRequest, matchStaticFilterList } from "./filter-lists";
import { FINGERPRINT_INIT_SCRIPT } from "./fingerprint-hooks";

const MAX_CAPTURED_REQUESTS_PER_PHASE = 180;
const NAVIGATION_TIMEOUT_MS = 24_000;
const SETTLE_WAIT_MS = 3_800;

interface RawCapturedRequest {
  phase: ScanPhase;
  rawUrl: string;
  sanitizedUrl: string;
  domain: string;
  resourceType: string;
  method: string;
  statusCode: number | null;
  initiatorChain: string[];
  payloadShape: RedactedPayloadShape | null;
}

export interface ScannedRequestItem {
  phase: ScanPhase;
  url: string;
  domain: string;
  etldPlusOne: string;
  cnameTarget: string | null;
  cnameChainJson: string[];
  isCnameCloaked: boolean;
  initiatorChainJson: string[];
  initiatorDepth: number;
  isFourthParty: boolean;
  piggybackedVia: string | null;
  resourceType: string;
  method: string;
  statusCode: number | null;
  category: TrackerCategory;
  vendorName: string | null;
  matchedFilterList: string | null;
  isTracker: boolean;
  isDisguisedFirstParty: boolean;
  isPreConsentViolation: boolean;
  leakedSignalsJson: string[];
  payloadShapeJson: RedactedPayloadShape | null;
}

export interface PlaywrightAuditResult {
  requestedUrl: string;
  finalUrl: string;
  domain: string;
  durationMs: number;
  darkPatternAnalysis: DarkPatternAnalysis;
  rejectAttempted: boolean;
  rejectClickedLabel: string | null;
  rejectWorks: boolean | null;
  acceptClickedLabel: string | null;
  requests: ScannedRequestItem[];
  cookiesPre: CookieSnapshot[];
  cookiesPost: CookieSnapshot[];
  storagePre: StorageSnapshot[];
  storagePost: StorageSnapshot[];
  fingerprints: FingerprintEvent[];
}

function resolveBrowserExecutable(): string | undefined {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) {
    return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  }
  const pwDefault = chromium.executablePath();
  if (pwDefault && fs.existsSync(pwDefault)) {
    return pwDefault;
  }
  const fallbacks = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/chromium",
    "/usr/bin/google-chrome",
  ];
  return fallbacks.find((p) => fs.existsSync(p));
}

function parseCdpInitiatorChain(initiator: {
  type?: string;
  url?: string;
  stack?: {
    callFrames?: Array<{ url?: string }>;
    parent?: { callFrames?: Array<{ url?: string }> };
  };
} | undefined, pageHost: string, requestHost: string): string[] {
  const hosts: string[] = [];
  const pushHost = (candidateUrl?: string) => {
    if (!candidateUrl) return;
    const h = extractHostnameSafe(candidateUrl);
    if (!h) return;
    if (hosts[hosts.length - 1] !== h) {
      hosts.push(h);
    }
  };

  if (pageHost) hosts.push(pageHost);

  if (initiator?.stack?.parent?.callFrames) {
    for (const frame of [...initiator.stack.parent.callFrames].reverse()) {
      pushHost(frame.url);
    }
  }
  if (initiator?.stack?.callFrames) {
    for (const frame of [...initiator.stack.callFrames].reverse()) {
      pushHost(frame.url);
    }
  }
  if (initiator?.url) {
    pushHost(initiator.url);
  }
  if (requestHost && hosts[hosts.length - 1] !== requestHost) {
    hosts.push(requestHost);
  }

  return hosts;
}

function mapCookies(
  cookies: Awaited<ReturnType<BrowserContext["cookies"]>>,
  phase: ScanPhase,
  siteDomain: string,
): CookieSnapshot[] {
  const siteEtld = getRegistrableDomain(siteDomain);
  return cookies.map((c) => {
    const cleanDomain = c.domain.replace(/^\./, "").toLowerCase();
    const match = matchStaticFilterList(cleanDomain);
    const cookieEtld = getRegistrableDomain(cleanDomain);
    const trackingCookieNameRe =
      /^(_ga|_gid|_gat|_fbp|_fbc|_tt_|_uetsid|_uetvid|_clck|_clsk|_hj|_pin_|__utm|amplitude|mp_|ajs_|hubspotutk|intercom|crto|IDE|NID|fr)/i;

    const isTrackingCookie =
      Boolean(match && match.category !== "consent_cmp") ||
      cookieEtld !== siteEtld ||
      trackingCookieNameRe.test(c.name);

    let purposeHint = "First-party functional / session cookie";
    if (match) {
      purposeHint = `${match.vendor} (${match.category})`;
    } else if (/^_ga|_gid/i.test(c.name)) {
      purposeHint = "Google Analytics cross-page identifier";
    } else if (/^_fbp|_fbc/i.test(c.name)) {
      purposeHint = "Meta Pixel browser/click attribution ID";
    } else if (trackingCookieNameRe.test(c.name)) {
      purposeHint = "Advertising / analytics tracking identifier";
    } else if (cookieEtld !== siteEtld) {
      purposeHint = `Third-party cookie (${cookieEtld})`;
    }

    return {
      name: c.name,
      domain: cleanDomain,
      path: c.path,
      expires: c.expires,
      httpOnly: c.httpOnly,
      secure: c.secure,
      sameSite: c.sameSite,
      phase,
      isTrackingCookie,
      redactedPreview: redactCookieValue(c.value),
      purposeHint,
    };
  });
}

async function setupInstrumentedContext(
  browser: Browser,
  siteHost: string,
  builtInDemoOrigin?: string,
): Promise<{
  context: BrowserContext;
  page: Page;
  setPhase: (p: ScanPhase) => void;
  getCapturedRequests: () => RawCapturedRequest[];
}> {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36 CloakAuditScanner/1.0",
    locale: "en-US",
  });

  await context.addInitScript(FINGERPRINT_INIT_SCRIPT);
  const page = await context.newPage();

  let currentPhase: ScanPhase = "pre_consent";
  const captured: RawCapturedRequest[] = [];
  const cdpInitiators = new Map<string, string[]>();
  const requestIndexByObject = new WeakMap<object, RawCapturedRequest>();

  // Attach CDP to capture full JavaScript call-stack initiator chains
  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    cdp.on("Network.requestWillBeSent", (evt) => {
      const reqUrl = evt.request?.url;
      if (!reqUrl) return;
      const reqHost = extractHostnameSafe(reqUrl);
      const chain = parseCdpInitiatorChain(evt.initiator, siteHost, reqHost);
      cdpInitiators.set(`${currentPhase}:${reqUrl}`, chain);
    });
  } catch {
    // Fallback gracefully if CDP is unavailable
  }

  await page.route("**/*", async (route) => {
    const reqUrl = route.request().url();
    if (!isRequestUrlSafeForBrowser(reqUrl, builtInDemoOrigin)) {
      await route.abort("blockedbyclient");
      return;
    }
    await route.continue();
  });

  page.on("request", (req) => {
    const phaseCount = captured.filter((r) => r.phase === currentPhase).length;
    if (phaseCount >= MAX_CAPTURED_REQUESTS_PER_PHASE) return;

    const rawUrl = req.url();
    if (rawUrl.startsWith("data:") || rawUrl.startsWith("blob:")) return;

    const domain = extractHostnameSafe(rawUrl);
    if (!domain) return;

    const { sanitizedUrl } = redactUrlAndExtractShape(rawUrl);
    const headers = req.headers();
    const payloadShape = extractRedactedPayloadShape(
      rawUrl,
      req.postData(),
      headers["content-type"] || null,
    );

    const chain =
      cdpInitiators.get(`${currentPhase}:${rawUrl}`) ||
      (domain !== siteHost ? [siteHost, domain] : [siteHost]);

    const item: RawCapturedRequest = {
      phase: currentPhase,
      rawUrl,
      sanitizedUrl,
      domain,
      resourceType: req.resourceType(),
      method: req.method(),
      statusCode: null,
      initiatorChain: chain,
      payloadShape,
    };
    captured.push(item);
    requestIndexByObject.set(req, item);
  });

  page.on("response", (res) => {
    const item = requestIndexByObject.get(res.request());
    if (item) {
      item.statusCode = res.status();
    }
  });

  return {
    context,
    page,
    setPhase: (p) => {
      currentPhase = p;
    },
    getCapturedRequests: () => captured,
  };
}

async function readInPageTelemetry(
  page: Page,
  phase: ScanPhase,
): Promise<{
  fingerprints: FingerprintEvent[];
  storageWrites: StorageSnapshot[];
}> {
  try {
    const data = (await page.evaluate(() => {
      const w = window as unknown as {
        __cloakAuditReadState?: () => {
          fingerprints: Array<{
            api: FingerprintEvent["api"];
            method: string;
            callerScript: string;
            count: number;
            detail: string;
          }>;
          storageWrites: Array<{
            storageType: "localStorage" | "sessionStorage";
            key: string;
            valueLength: number;
            valueShape: string;
            looksLikeIdentifier: boolean;
          }>;
        };
        localStorage: Storage;
        sessionStorage: Storage;
      };
      const hookState = w.__cloakAuditReadState
        ? w.__cloakAuditReadState()
        : { fingerprints: [], storageWrites: [] };

      // Also snapshot any existing localStorage / sessionStorage keys present
      const seenKeys = new Set(
        hookState.storageWrites.map((s) => `${s.storageType}:${s.key}`),
      );
      const addSnapshot = (
        store: Storage | undefined,
        storageType: "localStorage" | "sessionStorage",
      ) => {
        if (!store) return;
        for (let i = 0; i < Math.min(store.length, 40); i++) {
          const key = store.key(i);
          if (!key || seenKeys.has(`${storageType}:${key}`)) continue;
          const val = store.getItem(key) || "";
          hookState.storageWrites.push({
            storageType,
            key: key.slice(0, 120),
            valueLength: val.length,
            valueShape: val.startsWith("{")
              ? `json(${val.length}b)`
              : `string(${val.length}b)`,
            looksLikeIdentifier:
              /(id|uid|cid|fbp|ga|anon|session|visitor|token|fp|distinct)/i.test(key) ||
              val.length >= 16,
          });
        }
      };
      addSnapshot(w.localStorage, "localStorage");
      addSnapshot(w.sessionStorage, "sessionStorage");
      return hookState;
    })) as {
      fingerprints: Array<Omit<FingerprintEvent, "phase">>;
      storageWrites: Array<Omit<StorageSnapshot, "phase">>;
    };

    return {
      fingerprints: data.fingerprints.map((f) => ({ ...f, phase })),
      storageWrites: data.storageWrites.map((s) => ({ ...s, phase })),
    };
  } catch {
    return { fingerprints: [], storageWrites: [] };
  }
}

export async function runPrivacyAuditScan(params: {
  url: string;
  scanProfile?: ScanProfile;
  builtInDemoOrigin?: string;
}): Promise<PlaywrightAuditResult> {
  const startTime = Date.now();
  const scanProfile = params.scanProfile ?? "full";
  const validated = await validateTargetUrl(params.url, {
    builtInDemoOrigin: params.builtInDemoOrigin,
  });

  const executablePath = resolveBrowserExecutable();
  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--disable-background-networking",
    ],
  });

  try {
    // 1. Clean Pre-Consent Pass
    const pass1 = await setupInstrumentedContext(
      browser,
      validated.hostname,
      params.builtInDemoOrigin,
    );

    await pass1.page.goto(validated.normalizedUrl.toString(), {
      waitUntil: "domcontentloaded",
      timeout: NAVIGATION_TIMEOUT_MS,
    });

    await pass1.page
      .waitForLoadState("networkidle", { timeout: 6_000 })
      .catch(() => {});
    await pass1.page.waitForTimeout(SETTLE_WAIT_MS);

    const finalUrl = pass1.page.url() || validated.normalizedUrl.toString();
    const finalHost = extractHostnameSafe(finalUrl) || validated.hostname;

    const darkPatternAnalysis = await analyzeConsentBannerDom(pass1.page);
    const cookiesPre = mapCookies(
      await pass1.context.cookies(),
      "pre_consent",
      finalHost,
    );
    const preTelemetry = await readInPageTelemetry(pass1.page, "pre_consent");

    const allRawRequests: RawCapturedRequest[] = [...pass1.getCapturedRequests()];
    let cookiesPost: CookieSnapshot[] = [];
    const storagePost: StorageSnapshot[] = [];
    const postFingerprints: FingerprintEvent[] = [];

    let rejectAttempted = false;
    let rejectClickedLabel: string | null = null;
    let rejectWorks: boolean | null = null;
    let acceptClickedLabel: string | null = null;

    // 2. Post-Reject Verification Pass (in same session after clicking Reject)
    if (
      scanProfile === "full" &&
      darkPatternAnalysis.bannerDetected &&
      darkPatternAnalysis.hasRejectAll
    ) {
      rejectAttempted = true;
      pass1.setPhase("post_reject");
      const rejectClick = await clickConsentControl(pass1.page, "reject");
      rejectClickedLabel = rejectClick.label;
      if (rejectClick.clicked) {
        await pass1.page.waitForTimeout(3_000);
        const postRejectRaw = pass1
          .getCapturedRequests()
          .filter((r) => r.phase === "post_reject");
        allRawRequests.push(...postRejectRaw);
      }
    }

    await pass1.context.close();

    // 3. Clean Post-Accept Pass (fresh context, clicks Accept All to compare tracking behavior)
    if (
      scanProfile === "full" &&
      darkPatternAnalysis.bannerDetected &&
      darkPatternAnalysis.hasAcceptAll
    ) {
      const passAccept = await setupInstrumentedContext(
        browser,
        validated.hostname,
        params.builtInDemoOrigin,
      );
      await passAccept.page.goto(validated.normalizedUrl.toString(), {
        waitUntil: "domcontentloaded",
        timeout: NAVIGATION_TIMEOUT_MS,
      });
      await passAccept.page.waitForTimeout(2_000);
      passAccept.setPhase("post_accept");
      const acceptClick = await clickConsentControl(passAccept.page, "accept");
      acceptClickedLabel = acceptClick.label;
      if (acceptClick.clicked) {
        await passAccept.page.waitForTimeout(3_800);
        const acceptRaw = passAccept
          .getCapturedRequests()
          .filter((r) => r.phase === "post_accept");
        allRawRequests.push(...acceptRaw);

        cookiesPost = mapCookies(
          await passAccept.context.cookies(),
          "post_accept",
          finalHost,
        );
        const acceptTelemetry = await readInPageTelemetry(
          passAccept.page,
          "post_accept",
        );
        storagePost.push(...acceptTelemetry.storageWrites);
        postFingerprints.push(...acceptTelemetry.fingerprints);
      }
      await passAccept.context.close();
    }

    // 4. Resolve DNS CNAME chains concurrently (cached per hostname)
    const uniqueHosts = Array.from(new Set(allRawRequests.map((r) => r.domain)));
    const cnameMap = new Map<string, CnameResolutionResult>();
    const BATCH_SIZE = 6;
    for (let i = 0; i < uniqueHosts.length; i += BATCH_SIZE) {
      const batch = uniqueHosts.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(
        batch.map((host) => resolveCnameCloaking(host, finalHost)),
      );
      for (const r of results) {
        cnameMap.set(r.hostname, r);
      }
    }

    // 5. Classify every request across phases
    const classifiedRequests: ScannedRequestItem[] = allRawRequests.map((req) => {
      const cnameResult = cnameMap.get(req.domain) ?? {
        hostname: req.domain,
        chain: [],
        finalTarget: null,
        isCnameCloaked: false,
        knownCnameVendor: null,
      };

      const cls = classifyNetworkRequest({
        url: req.rawUrl,
        domain: req.domain,
        siteDomain: finalHost,
        phase: req.phase,
        resourceType: req.resourceType,
        method: req.method,
        cnameResult,
        initiatorChain: req.initiatorChain,
        payloadShape: req.payloadShape,
      });

      return {
        phase: req.phase,
        url: req.sanitizedUrl,
        domain: req.domain,
        etldPlusOne: cls.etldPlusOne,
        cnameTarget: cnameResult.finalTarget,
        cnameChainJson: cnameResult.chain,
        isCnameCloaked: cnameResult.isCnameCloaked,
        initiatorChainJson: req.initiatorChain,
        initiatorDepth: Math.max(0, req.initiatorChain.length - 1),
        isFourthParty: cls.isFourthParty,
        piggybackedVia: cls.piggybackedVia,
        resourceType: req.resourceType,
        method: req.method,
        statusCode: req.statusCode,
        category: cls.category,
        vendorName: cls.vendorName,
        matchedFilterList: cls.matchedFilterList,
        isTracker: cls.isTracker,
        isDisguisedFirstParty: cls.isDisguisedFirstParty,
        isPreConsentViolation: cls.isPreConsentViolation,
        leakedSignalsJson: cls.leakedSignals,
        payloadShapeJson: req.payloadShape,
      };
    });

    if (rejectAttempted && rejectClickedLabel) {
      const postRejectTrackers = classifiedRequests.filter(
        (r) =>
          r.phase === "post_reject" &&
          r.isTracker &&
          r.category !== "consent_cmp",
      );
      const preConsentTrackers = classifiedRequests.filter(
        (r) => r.isPreConsentViolation,
      );
      rejectWorks =
        postRejectTrackers.length === 0 && preConsentTrackers.length === 0;

      if (!rejectWorks) {
        darkPatternAnalysis.flags.push({
          code: "REJECT_DOES_NOT_STOP_TRACKERS",
          severity: "critical",
          title: "'Reject All' Fails to Stop Tracking",
          description:
            "Trackers fired before consent or continued firing tracking beacons even after clicking Reject.",
          evidence: `${preConsentTrackers.length} pre-consent tracker(s) + ${postRejectTrackers.length} post-reject tracker request(s) observed after "${rejectClickedLabel}".`,
        });
      }
    }

    return {
      requestedUrl: validated.normalizedUrl.toString(),
      finalUrl,
      domain: finalHost,
      durationMs: Date.now() - startTime,
      darkPatternAnalysis,
      rejectAttempted,
      rejectClickedLabel,
      rejectWorks,
      acceptClickedLabel,
      requests: classifiedRequests,
      cookiesPre,
      cookiesPost,
      storagePre: preTelemetry.storageWrites,
      storagePost,
      fingerprints: [...preTelemetry.fingerprints, ...postFingerprints],
    };
  } finally {
    await browser.close();
  }
}
