import type { Page } from "playwright";
import type { DarkPatternAnalysis, DarkPatternFlag } from "@/lib/types";

interface RawConsentDomReport {
  bannerDetected: boolean;
  cmpVendor: string | null;
  bannerTextSnippet: string | null;
  hasAcceptAll: boolean;
  hasRejectAll: boolean;
  hasManagePreferences: boolean;
  acceptButtonStyle: {
    text: string;
    backgroundColor: string;
    color: string;
    areaPx: number;
  } | null;
  rejectButtonStyle: {
    text: string;
    backgroundColor: string;
    color: string;
    areaPx: number;
  } | null;
  preCheckedCount: number;
  scrollBlocked: boolean;
}

const EVALUATE_CONSENT_SCRIPT = `
(() => {
  const CMP_PATTERNS = [
    { name: 'OneTrust', selector: '#onetrust-banner-sdk, .onetrust-pc-dark-filter, [id*="onetrust"]' },
    { name: 'Cookiebot', selector: '#CybotCookiebotDialog, [id*="CybotCookiebot"]' },
    { name: 'Didomi', selector: '#didomi-host, #didomi-notice' },
    { name: 'Usercentrics', selector: '#usercentrics-root, [data-testid="uc-banner"]' },
    { name: 'CookieYes', selector: '.cky-consent-container, .cky-modal' },
    { name: 'Quantcast Choice', selector: '.qc-cmp2-container' },
    { name: 'TrustArc', selector: '#truste-consent-track, .truste_overlay' },
    { name: 'Complianz', selector: '#cmplz-cookiebanner-container' }
  ];

  let cmpVendor = null;
  let bannerEl = null;

  for (const cmp of CMP_PATTERNS) {
    const found = document.querySelector(cmp.selector);
    if (found) {
      cmpVendor = cmp.name;
      bannerEl = found;
      break;
    }
  }

  const CONSENT_WORDS = /\\b(cookie|cookies|consent|privacy|tracking|gdpr|ccpa|personaliz|your privacy|we value your privacy)\\b/i;
  if (!bannerEl) {
    const candidates = Array.from(document.querySelectorAll('div, section, aside, dialog, [role="dialog"], [role="alertdialog"], form'));
    for (const el of candidates) {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 220 || rect.height < 60) continue;
      const isOverlayOrFixed =
        style.position === 'fixed' ||
        style.position === 'sticky' ||
        el.getAttribute('role') === 'dialog' ||
        el.getAttribute('role') === 'alertdialog' ||
        el.id.toLowerCase().includes('cookie') ||
        el.id.toLowerCase().includes('consent') ||
        String(el.className || '').toLowerCase().includes('cookie') ||
        String(el.className || '').toLowerCase().includes('consent');

      if (!isOverlayOrFixed) continue;
      const txt = (el.innerText || '').trim();
      if (txt.length > 20 && txt.length < 3000 && CONSENT_WORDS.test(txt)) {
        bannerEl = el;
        cmpVendor = 'Custom Consent Banner';
        break;
      }
    }
  }

  const ACCEPT_RE = /\\b(accept(\\s+all)?|allow(\\s+all)?|agree(\\s+all)?|got it|i agree|yes,?\\s*i\\s*agree|consent)\\b/i;
  const REJECT_RE = /\\b(reject(\\s+all)?|decline(\\s+all)?|refuse(\\s+all)?|deny(\\s+all)?|necessary only|essential only|only essential|do not sell|opt out)\\b/i;
  const MANAGE_RE = /\\b(manage|preferences|settings|customize|customise|options|cookie settings|more options)\\b/i;

  const searchRoot = bannerEl || document.body;
  const buttons = Array.from(searchRoot.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"]'));

  let acceptBtn = null;
  let rejectBtn = null;
  let manageBtn = null;

  for (const btn of buttons) {
    const style = window.getComputedStyle(btn);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const rect = btn.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const label = (btn.innerText || btn.value || btn.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ');
    if (!label || label.length > 60) continue;

    if (!rejectBtn && REJECT_RE.test(label)) {
      rejectBtn = { el: btn, label, rect, style };
    } else if (!acceptBtn && ACCEPT_RE.test(label)) {
      acceptBtn = { el: btn, label, rect, style };
    } else if (!manageBtn && MANAGE_RE.test(label)) {
      manageBtn = { el: btn, label, rect, style };
    }
  }

  let preCheckedCount = 0;
  if (bannerEl) {
    const checks = Array.from(bannerEl.querySelectorAll('input[type="checkbox"]:checked, [role="switch"][aria-checked="true"]'));
    for (const c of checks) {
      const parentText = (c.closest('label, li, div')?.innerText || '').toLowerCase();
      const isEssential = /necessary|essential|strictly|required/i.test(parentText);
      if (!isEssential) preCheckedCount += 1;
    }
  }

  const htmlStyle = window.getComputedStyle(document.documentElement);
  const bodyStyle = document.body ? window.getComputedStyle(document.body) : null;
  const scrollBlocked =
    Boolean(bannerEl) &&
    (htmlStyle.overflow === 'hidden' ||
      htmlStyle.overflowY === 'hidden' ||
      (bodyStyle && (bodyStyle.overflow === 'hidden' || bodyStyle.overflowY === 'hidden')));

  function summarizeBtn(b) {
    if (!b) return null;
    return {
      text: b.label,
      backgroundColor: b.style.backgroundColor,
      color: b.style.color,
      areaPx: Math.round(b.rect.width * b.rect.height)
    };
  }

  return {
    bannerDetected: Boolean(bannerEl),
    cmpVendor,
    bannerTextSnippet: bannerEl ? (bannerEl.innerText || '').trim().slice(0, 280) : null,
    hasAcceptAll: Boolean(acceptBtn),
    hasRejectAll: Boolean(rejectBtn),
    hasManagePreferences: Boolean(manageBtn),
    acceptButtonStyle: summarizeBtn(acceptBtn),
    rejectButtonStyle: summarizeBtn(rejectBtn),
    preCheckedCount,
    scrollBlocked
  };
})()
`;

export async function analyzeConsentBannerDom(
  page: Page,
): Promise<DarkPatternAnalysis> {
  let raw: RawConsentDomReport;
  try {
    raw = (await page.evaluate(EVALUATE_CONSENT_SCRIPT)) as RawConsentDomReport;
  } catch {
    return {
      bannerDetected: false,
      cmpVendor: null,
      bannerTextSnippet: null,
      hasAcceptAll: false,
      hasRejectAll: false,
      hasManagePreferences: false,
      acceptButtonStyle: null,
      rejectButtonStyle: null,
      visualAsymmetryRatio: null,
      preCheckedCount: 0,
      scrollBlocked: false,
      flags: [],
    };
  }

  const flags: DarkPatternFlag[] = [];

  if (raw.bannerDetected && raw.hasAcceptAll && !raw.hasRejectAll) {
    flags.push({
      code: "MISSING_REJECT_ALL",
      severity: "high",
      title: "Missing First-Layer 'Reject All' Button",
      description:
        "Users can accept all tracking in one click, while declining requires extra navigation or is absent from the initial banner.",
      evidence: `Accept button "${raw.acceptButtonStyle?.text || "Accept"}" found without an equal first-layer Reject All action.`,
    });
  }

  let visualAsymmetryRatio: number | null = null;
  if (raw.acceptButtonStyle && raw.rejectButtonStyle) {
    const acceptArea = Math.max(1, raw.acceptButtonStyle.areaPx);
    const rejectArea = Math.max(1, raw.rejectButtonStyle.areaPx);
    visualAsymmetryRatio = Number((acceptArea / rejectArea).toFixed(2));
    if (visualAsymmetryRatio >= 1.75 || acceptArea - rejectArea > 3500) {
      flags.push({
        code: "UNEQUAL_PROMINENCE",
        severity: "medium",
        title: "Unequal Visual Prominence (Nudge Pattern)",
        description:
          "The Accept button is significantly larger or more visually prominent than the Reject option, steering users toward consent.",
        evidence: `Accept area ${acceptArea}px² (${raw.acceptButtonStyle.backgroundColor}) vs Reject area ${rejectArea}px² (${raw.rejectButtonStyle.backgroundColor}), ratio ${visualAsymmetryRatio}x.`,
      });
    }
  }

  if (raw.preCheckedCount > 0) {
    flags.push({
      code: "PRE_CHECKED_TOGGLES",
      severity: "critical",
      title: "Pre-Checked Non-Essential Consent Toggles",
      description:
        "GDPR requires affirmative opt-in; pre-ticked analytics or marketing toggles are invalid consent.",
      evidence: `${raw.preCheckedCount} non-essential consent checkbox/switch control(s) pre-checked by default.`,
    });
  }

  if (raw.scrollBlocked) {
    flags.push({
      code: "SCROLL_BLOCKING_OVERLAY",
      severity: "medium",
      title: "Scroll-Locking Cookie Wall Overlay",
      description:
        "The consent overlay locks page scrolling (`overflow: hidden`) until the user interacts, pressuring immediate acceptance.",
      evidence: "Computed overflow:hidden detected on html/body while consent banner is visible.",
    });
  }

  return {
    ...raw,
    visualAsymmetryRatio,
    flags,
  };
}

const CLICK_CONSENT_BUTTON_SCRIPT = (intent: "reject" | "accept") => `
(() => {
  const REJECT_RE = /\\b(reject(\\s+all)?|decline(\\s+all)?|refuse(\\s+all)?|deny(\\s+all)?|necessary only|essential only|only essential|opt out)\\b/i;
  const ACCEPT_RE = /\\b(accept(\\s+all)?|allow(\\s+all)?|agree(\\s+all)?|i agree|yes,?\\s*i\\s*agree)\\b/i;
  const pattern = ${intent === "reject" ? "REJECT_RE" : "ACCEPT_RE"};

  const candidates = Array.from(document.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"]'));
  for (const el of candidates) {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const label = (el.innerText || el.value || el.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ');
    if (label && label.length <= 60 && pattern.test(label)) {
      el.click();
      return { clicked: true, label };
    }
  }
  return { clicked: false, label: null };
})()
`;

export async function clickConsentControl(
  page: Page,
  intent: "reject" | "accept",
): Promise<{ clicked: boolean; label: string | null }> {
  try {
    const mainRes = (await page.evaluate(
      CLICK_CONSENT_BUTTON_SCRIPT(intent),
    )) as { clicked: boolean; label: string | null };
    if (mainRes.clicked) return mainRes;

    // Also inspect same/cross-origin consent iframes (e.g., Sourcepoint, Didomi)
    for (const frame of page.frames()) {
      if (frame === page.mainFrame()) continue;
      try {
        const frameRes = (await frame.evaluate(
          CLICK_CONSENT_BUTTON_SCRIPT(intent),
        )) as { clicked: boolean; label: string | null };
        if (frameRes.clicked) return frameRes;
      } catch {
        // cross-origin frame access or detached frame
      }
    }
  } catch {
    // ignore DOM evaluation errors after navigation
  }
  return { clicked: false, label: null };
}
