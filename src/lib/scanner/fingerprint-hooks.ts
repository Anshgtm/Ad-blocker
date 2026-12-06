/**
 * Browser init script injected BEFORE any page script runs.
 * Read-only passive instrumentation: records fingerprinting API calls and storage writes
 * along with caller script URLs parsed from Error().stack without mutating page behavior.
 */
export const FINGERPRINT_INIT_SCRIPT = `
(() => {
  if (window.__cloakAuditInstalled) return;
  Object.defineProperty(window, '__cloakAuditInstalled', { value: true, enumerable: false });

  const state = {
    fingerprints: [],
    storageWrites: []
  };

  Object.defineProperty(window, '__cloakAuditReadState', {
    value: () => ({
      fingerprints: state.fingerprints.slice(),
      storageWrites: state.storageWrites.slice()
    }),
    enumerable: false
  });

  Object.defineProperty(window, '__cloakAuditResetState', {
    value: () => {
      state.fingerprints.length = 0;
      state.storageWrites.length = 0;
    },
    enumerable: false
  });

  function extractCallerScript() {
    try {
      const stack = new Error().stack || '';
      const lines = stack.split('\\n');
      for (let i = 2; i < lines.length; i++) {
        const line = lines[i];
        const match = line.match(/(https?:\\/\\/[^\\s):]+(?::\\d+)?[^\\s)]*)/);
        if (match && !match[1].includes('__cloakAudit')) {
          return match[1].replace(/:\\d+:\\d+$/, '');
        }
      }
      return 'inline-script';
    } catch {
      return 'unknown';
    }
  }

  function recordFingerprint(api, method, detail) {
    const callerScript = extractCallerScript();
    const existing = state.fingerprints.find(
      (e) => e.api === api && e.method === method && e.callerScript === callerScript
    );
    if (existing) {
      existing.count += 1;
      return;
    }
    if (state.fingerprints.length < 150) {
      state.fingerprints.push({
        api,
        method,
        callerScript,
        count: 1,
        detail
      });
    }
  }

  function classifyStorageValue(key, val) {
    const str = String(val || '');
    const lowerKey = String(key || '').toLowerCase();
    const looksLikeId =
      /(id|uid|cid|fbp|fbc|ga|gid|anon|session|visitor|token|fp|amplitude|mixpanel|distinct|intercom|hubspot)/i.test(lowerKey) ||
      /^[a-zA-Z0-9._-]{16,}$/.test(str) ||
      str.includes('GA1.');
    const shape = str.startsWith('{')
      ? 'json(' + str.length + 'b)'
      : str.startsWith('[')
        ? 'array(' + str.length + 'b)'
        : 'string(' + str.length + 'b)';
    return { looksLikeId, shape, valueLength: str.length };
  }

  function hookStorage(storageProto, storageType) {
    try {
      const origSet = storageProto.setItem;
      storageProto.setItem = function(key, value) {
        try {
          const meta = classifyStorageValue(key, value);
          state.storageWrites.push({
            storageType,
            key: String(key).slice(0, 120),
            valueLength: meta.valueLength,
            valueShape: meta.shape,
            looksLikeIdentifier: meta.looksLikeId
          });
        } catch {}
        return origSet.apply(this, arguments);
      };
    } catch {}
  }

  hookStorage(window.localStorage ? Object.getPrototypeOf(window.localStorage) : Storage.prototype, 'localStorage');
  if (window.sessionStorage && Object.getPrototypeOf(window.sessionStorage) !== Object.getPrototypeOf(window.localStorage)) {
    hookStorage(Object.getPrototypeOf(window.sessionStorage), 'sessionStorage');
  }

  // Canvas fingerprinting hooks
  try {
    const origToDataUrl = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function() {
      recordFingerprint('canvas', 'HTMLCanvasElement.toDataURL', this.width + 'x' + this.height);
      return origToDataUrl.apply(this, arguments);
    };
  } catch {}

  try {
    const origGetImageData = CanvasRenderingContext2D.prototype.getImageData;
    CanvasRenderingContext2D.prototype.getImageData = function(sx, sy, sw, sh) {
      if (sw > 16 || sh > 16) {
        recordFingerprint('canvas', 'CanvasRenderingContext2D.getImageData', sw + 'x' + sh);
      }
      return origGetImageData.apply(this, arguments);
    };
  } catch {}

  // Font enumeration detection via measureText flood
  try {
    const origMeasureText = CanvasRenderingContext2D.prototype.measureText;
    const probedFontsByCaller = new Map();
    CanvasRenderingContext2D.prototype.measureText = function(text) {
      try {
        const caller = extractCallerScript();
        let set = probedFontsByCaller.get(caller);
        if (!set) {
          set = new Set();
          probedFontsByCaller.set(caller, set);
        }
        set.add(String(this.font || ''));
        if (set.size === 12) {
          recordFingerprint('fonts', 'Canvas.measureText enumeration', '12+ font families probed');
        }
      } catch {}
      return origMeasureText.apply(this, arguments);
    };
  } catch {}

  // WebGL renderer / vendor readout hooks
  function hookWebGL(Ctor, label) {
    if (!Ctor || !Ctor.prototype) return;
    try {
      const origGetParam = Ctor.prototype.getParameter;
      Ctor.prototype.getParameter = function(pname) {
        if (pname === 37445 || pname === 37446 || pname === 7936 || pname === 7937) {
          recordFingerprint('webgl', label + '.getParameter', 'param:' + pname);
        }
        return origGetParam.apply(this, arguments);
      };
    } catch {}
  }
  hookWebGL(window.WebGLRenderingContext, 'WebGLRenderingContext');
  hookWebGL(window.WebGL2RenderingContext, 'WebGL2RenderingContext');

  // AudioContext fingerprinting hooks
  try {
    const AudioCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (AudioCtx && AudioCtx.prototype && AudioCtx.prototype.startRendering) {
      const origStart = AudioCtx.prototype.startRendering;
      AudioCtx.prototype.startRendering = function() {
        recordFingerprint('audio', 'OfflineAudioContext.startRendering', 'audio buffer fingerprint');
        return origStart.apply(this, arguments);
      };
    }
  } catch {}

  try {
    const LiveAudioCtx = window.AudioContext || window.webkitAudioContext;
    if (LiveAudioCtx && LiveAudioCtx.prototype && LiveAudioCtx.prototype.createOscillator) {
      const origOsc = LiveAudioCtx.prototype.createOscillator;
      LiveAudioCtx.prototype.createOscillator = function() {
        recordFingerprint('audio', 'AudioContext.createOscillator', 'oscillator signal');
        return origOsc.apply(this, arguments);
      };
    }
  } catch {}

  // High-entropy navigator reads
  try {
    const navProto = Navigator.prototype;
    ['hardwareConcurrency', 'deviceMemory'].forEach((prop) => {
      const desc = Object.getOwnPropertyDescriptor(navProto, prop);
      if (desc && typeof desc.get === 'function') {
        const origGet = desc.get;
        Object.defineProperty(navProto, prop, {
          configurable: true,
          enumerable: desc.enumerable,
          get: function() {
            recordFingerprint('navigator', 'navigator.' + prop, 'hardware entropy probe');
            return origGet.apply(this, arguments);
          }
        });
      }
    });
  } catch {}
})();
`;
