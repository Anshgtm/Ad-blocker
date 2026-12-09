(() => {
  const win = window as unknown as { __cloakGuardLoaded?: boolean };
  if (win.__cloakGuardLoaded) return;
  win.__cloakGuardLoaded = true;

  const POPUP_AD_DOMAINS_RE =
    /(popads|popcash|propellerads|propu\.sh|adsterra|hilltopads|exoclick|trafficjunky|juicyads|doubleclick|googlesyndication)/i;

  function emit(kind: string, domain: string, plainEnglish: string) {
    window.postMessage(
      {
        source: "cloakaudit-page-guard",
        kind,
        domain,
        plainEnglish,
      },
      "*",
    );
  }

  // 1. Block unsolicited popup / popunder windows
  try {
    const origOpen = window.open.bind(window);
    window.open = function (
      url?: string | URL,
      target?: string,
      features?: string,
    ): Window | null {
      const urlStr = url ? String(url) : "";
      const hasUserActivation =
        Boolean(navigator.userActivation?.isActive) ||
        Boolean(navigator.userActivation?.hasBeenActive);
      const isKnownAdPopup = POPUP_AD_DOMAINS_RE.test(urlStr);

      if (!hasUserActivation || isKnownAdPopup) {
        let host = location.hostname;
        try {
          if (urlStr) host = new URL(urlStr, location.href).hostname;
        } catch {}
        emit(
          "popup_blocked",
          host,
          `Stopped unsolicited ad popup window (${host || "popunder script"})`,
        );
        return null;
      }
      return origOpen(url, target, features);
    };
  } catch {
    // ignore
  }

  // 2. Detect Canvas fingerprinting probes
  try {
    const origToDataUrl = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function (...args) {
      if (this.width >= 100 || this.height >= 25) {
        emit(
          "fingerprint_blocked",
          location.hostname,
          `Detected Canvas fingerprint probe (${this.width}x${this.height})`,
        );
      }
      return origToDataUrl.apply(this, args);
    };
  } catch {
    // ignore
  }

  // 3. Detect WebGL renderer fingerprinting
  try {
    const origGetParam = WebGLRenderingContext.prototype.getParameter;
    WebGLRenderingContext.prototype.getParameter = function (pname) {
      if (pname === 37445 || pname === 37446) {
        emit(
          "fingerprint_blocked",
          location.hostname,
          "Detected WebGL GPU hardware fingerprint probe",
        );
      }
      return origGetParam.apply(this, [pname]);
    };
  } catch {
    // ignore
  }

  // 4. Detect suspicious 1st-party disguised telemetry beacons & blocked fetch failures
  try {
    const DISGUISED_RE = /\/(?:api\/)?(?:collect|_t|_telemetry|g\/collect|v1\/(?:t|p|track)|demo-collect)(?:\/|\?|$)/i;
    const origFetch = window.fetch.bind(window);
    window.fetch = async function (input, init) {
      const reqUrl =
        typeof input === "string"
          ? input
          : input instanceof Request
            ? input.url
            : String(input);
      if (DISGUISED_RE.test(reqUrl)) {
        emit(
          "beacon_detected",
          location.hostname,
          `Observed disguised 1st-party telemetry beacon to ${reqUrl.split("?")[0]}`,
        );
      }
      try {
        return await origFetch(input, init);
      } catch (err) {
        window.postMessage(
          {
            source: "cloakaudit-page-error",
            failedUrl: reqUrl,
            errorText: err instanceof Error ? err.message : "Fetch blocked",
          },
          "*",
        );
        throw err;
      }
    };
  } catch {
    // ignore
  }

  // 5. Capture runtime script errors for AI Surgical Unbreaker diagnostics
  window.addEventListener("error", (evt) => {
    window.postMessage(
      {
        source: "cloakaudit-page-error",
        errorText: evt.message || "Script error",
        failedUrl: evt.filename || "",
      },
      "*",
    );
  });
})();
