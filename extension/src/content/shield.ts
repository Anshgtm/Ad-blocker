const COSMETIC_CSS = `
ins.adsbygoogle,
[id^="google_ads_iframe"],
[id^="div-gpt-ad"],
ytd-ad-slot-renderer,
ytd-banner-promo-renderer,
.ytp-ad-overlay-container,
.ytp-ad-message-container,
[data-ad-slot],
[class*="sponsored-ad"],
[id*="taboola-"],
[class*="OUTBRAIN"],
.trc_rbox_outer,
[class*="popunder-overlay"] {
  display: none !important;
  visibility: hidden !important;
  height: 0 !important;
  min-height: 0 !important;
  pointer-events: none !important;
}
`;

function injectCosmeticAdShield() {
  if (document.getElementById("cloakaudit-cosmetic-shield")) return;
  const style = document.createElement("style");
  style.id = "cloakaudit-cosmetic-shield";
  style.textContent = COSMETIC_CSS;
  (document.head || document.documentElement).appendChild(style);
}

function autoNegotiateRejectCookies() {
  const REJECT_RE =
    /\b(reject(\s+all)?|decline(\s+all)?|refuse(\s+all)?|deny(\s+all)?|necessary only|essential only|only essential|opt out)\b/i;

  const buttons = Array.from(
    document.querySelectorAll<HTMLElement>(
      'button, a, [role="button"], input[type="button"], input[type="submit"]',
    ),
  );

  for (const btn of buttons) {
    const label = (
      btn.innerText ||
      (btn as HTMLInputElement).value ||
      btn.getAttribute("aria-label") ||
      ""
    )
      .trim()
      .replace(/\s+/g, " ");
    if (!label || label.length > 55) continue;
    if (!REJECT_RE.test(label)) continue;

    // Confirm button is inside a likely cookie/consent dialog
    const containerText = (
      btn.closest(
        'dialog, [role="dialog"], [role="alertdialog"], [id*="cookie" i], [id*="consent" i], [class*="cookie" i], [class*="consent" i], #onetrust-banner-sdk, #CybotCookiebotDialog',
      )?.textContent || ""
    ).toLowerCase();

    if (
      containerText.includes("cookie") ||
      containerText.includes("privacy") ||
      containerText.includes("consent")
    ) {
      btn.click();
      // Ensure page scrolling is never left frozen after dismissing consent banner
      document.documentElement.style.overflow = "";
      if (document.body) document.body.style.overflow = "";

      chrome.runtime
        .sendMessage({
          type: "CONTENT_EVENT",
          kind: "cookie_rejected",
          domain: location.hostname,
          plainEnglish: `Auto-clicked "${label}" on cookie banner & unlocked scroll`,
        })
        .catch(() => {});
      return true;
    }
  }
  return false;
}

function countHiddenAdSlots() {
  const selectors =
    'ins.adsbygoogle, [id^="google_ads_iframe"], ytd-ad-slot-renderer, [id*="taboola-"], .trc_rbox_outer';
  const count = document.querySelectorAll(selectors).length;
  if (count > 0) {
    chrome.runtime
      .sendMessage({
        type: "CONTENT_EVENT",
        kind: "ad_blocked",
        count,
        domain: location.hostname,
        plainEnglish: `Hid ${count} intrusive ad container(s) on ${location.hostname}`,
      })
      .catch(() => {});
  }
}

// Relay MAIN-world guard messages to background service worker
window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  const data = event.data as Record<string, unknown> | null;
  if (!data) return;

  if (data.source === "cloakaudit-page-guard") {
    chrome.runtime
      .sendMessage({
        type: "CONTENT_EVENT",
        kind: data.kind,
        domain: data.domain,
        plainEnglish: data.plainEnglish,
        siteUrl: location.href,
      })
      .catch(() => {});
  } else if (data.source === "cloakaudit-page-error") {
    chrome.runtime
      .sendMessage({
        type: "CONTENT_ERROR",
        errorText: data.errorText,
        failedUrl: data.failedUrl,
      })
      .catch(() => {});
  }
});

injectCosmeticAdShield();

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    injectCosmeticAdShield();
    countHiddenAdSlots();
    setTimeout(autoNegotiateRejectCookies, 600);
    setTimeout(autoNegotiateRejectCookies, 2000);
  });
} else {
  countHiddenAdSlots();
  setTimeout(autoNegotiateRejectCookies, 600);
}
