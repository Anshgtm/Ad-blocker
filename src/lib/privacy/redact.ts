import type { RedactedPayloadShape } from "@/lib/types";

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\b/g;
const BEARER_RE = /\bBearer\s+[A-Za-z0-9._\-~+/]+=*/gi;
const IPV4_RE =
  /\b(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\b/g;
const PHONE_RE = /(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}\b/g;
const CARD_RE = /\b(?:\d[ -]*?){13,19}\b/g;
const UUID_RE =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi;
const LONG_SECRET_RE = /\b[A-Za-z0-9_-]{28,}\b/g;

const SENSITIVE_HEADER_KEYS = new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "x-auth-token",
  "x-csrf-token",
  "x-xsrf-token",
  "x-session-id",
  "x-amz-security-token",
]);

const SENSITIVE_PARAM_RE =
  /(email|mail|phone|tel|mobile|token|auth|secret|password|passwd|pwd|session|sid|jwt|key|api_key|apikey|ssn|dob|address|zip|postal|ip|user_id|uid|cid|fbclid|gclid|ttclid)/i;

/**
 * Strips NUL bytes (\u0000) and invalid control characters that PostgreSQL JSONB rejects.
 */
export function sanitizeForPostgresText(input: string): string {
  if (!input) return input;
  return input.replace(/\u0000/g, "").replace(/[\x01-\x08\x0b\x0c\x0e-\x1f]/g, "");
}

function isLikelyBinaryPayload(text: string, contentType?: string | null): boolean {
  const ct = (contentType || "").toLowerCase();
  if (
    ct.includes("octet-stream") ||
    ct.includes("protobuf") ||
    ct.includes("grpc") ||
    ct.includes("msgpack")
  ) {
    return true;
  }
  if (!text) return false;
  let controlOrReplacementCount = 0;
  const sampleLen = Math.min(text.length, 512);
  for (let i = 0; i < sampleLen; i++) {
    const code = text.charCodeAt(i);
    if (
      code === 0 ||
      code === 0xfffd ||
      (code < 32 && code !== 9 && code !== 10 && code !== 13)
    ) {
      controlOrReplacementCount += 1;
    }
  }
  return controlOrReplacementCount >= 3 || controlOrReplacementCount / sampleLen > 0.05;
}

/**
 * Redacts PII, auth tokens, emails, phone numbers, IPs, and long secret identifiers
 * locally before storing structural telemetry or calling any LLM.
 */
export function redactText(input: string): string {
  if (!input) return input;
  return sanitizeForPostgresText(input)
    .replace(BEARER_RE, "Bearer [REDACTED_TOKEN]")
    .replace(JWT_RE, "[REDACTED_JWT]")
    .replace(EMAIL_RE, "[REDACTED_EMAIL]")
    .replace(IPV4_RE, "[REDACTED_IP]")
    .replace(UUID_RE, "[REDACTED_UUID]")
    .replace(CARD_RE, (match) => {
      const digits = match.replace(/\D/g, "");
      return digits.length >= 13 && digits.length <= 19
        ? "[REDACTED_NUMBER]"
        : match;
    })
    .replace(PHONE_RE, "[REDACTED_PHONE]")
    .replace(LONG_SECRET_RE, "[REDACTED_ID]");
}

export function redactHeaders(
  headers: Record<string, string>,
): Record<string, string> {
  const sanitized: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    const lower = key.toLowerCase();
    if (SENSITIVE_HEADER_KEYS.has(lower)) {
      sanitized[lower] = "[REDACTED_HEADER]";
    } else if (lower === "referer" || lower === "origin") {
      sanitized[lower] = redactUrlAndExtractShape(value).sanitizedUrl;
    } else {
      sanitized[lower] = redactText(value).slice(0, 180);
    }
  }
  return sanitized;
}

function classifySignalKey(key: string, value: string): string[] {
  const signals: string[] = [];
  const lower = key.toLowerCase();

  if (/(email|e_mail|em|phone|ph|fn|ln|address)/i.test(lower) || EMAIL_RE.test(value)) {
    signals.push("pii_or_hashed_contact");
  }
  EMAIL_RE.lastIndex = 0;

  if (/^(sr|vp|sc|sd|sh|sw|screen|viewport|ua|dpr|tz|timezone|lang|canvas|webgl|fp)$/i.test(lower)) {
    signals.push("device_or_screen_metadata");
  }
  if (/^(cid|uid|user_id|client_id|_fbp|_fbc|fbp|fbc|ga|gclid|fbclid|ttclid|msclkid|aid|did|anonymousid)$/i.test(lower)) {
    signals.push("cross_site_identifier");
  }
  if (/(product|sku|item|price|currency|cart|order|checkout|value|revenue)/i.test(lower)) {
    signals.push("ecommerce_behavior");
  }
  if (/(dl|dr|referrer|url|page|path|title|dt)/i.test(lower)) {
    signals.push("browsing_url_referrer");
  }
  if (/(rrweb|mutation|snapshot|mouse|scroll|keystroke|heatmap|replay)/i.test(lower)) {
    signals.push("session_replay_telemetry");
  }

  return signals;
}

export function redactUrlAndExtractShape(rawUrl: string): {
  sanitizedUrl: string;
  queryKeys: string[];
  redactedQueryParams: Record<string, string>;
  detectedSignalTypes: string[];
} {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return {
      sanitizedUrl: redactText(rawUrl),
      queryKeys: [],
      redactedQueryParams: {},
      detectedSignalTypes: [],
    };
  }

  const queryKeys: string[] = [];
  const redactedQueryParams: Record<string, string> = {};
  const signalSet = new Set<string>();

  const nextParams = new URLSearchParams();
  for (const [key, value] of parsed.searchParams.entries()) {
    queryKeys.push(key);
    for (const sig of classifySignalKey(key, value)) {
      signalSet.add(sig);
    }

    let safeValue: string;
    if (SENSITIVE_PARAM_RE.test(key)) {
      safeValue = "[REDACTED]";
    } else {
      const redacted = redactText(value);
      safeValue =
        redacted.length > 36 ? `${redacted.slice(0, 24)}…(${value.length}b)` : redacted;
    }

    redactedQueryParams[key] = safeValue;
    nextParams.set(key, safeValue);
  }

  const clean = new URL(parsed.origin + parsed.pathname);
  const queryString = nextParams.toString();
  const sanitizedUrl = queryString ? `${clean.toString()}?${queryString}` : clean.toString();

  return {
    sanitizedUrl,
    queryKeys: Array.from(new Set(queryKeys)).slice(0, 30),
    redactedQueryParams,
    detectedSignalTypes: Array.from(signalSet),
  };
}

function summarizeScalar(key: string, val: unknown): string | number | boolean | null {
  if (val === null || val === undefined) return null;
  if (typeof val === "boolean") return val;
  if (typeof val === "number") {
    return SENSITIVE_PARAM_RE.test(key) ? "[REDACTED_NUM]" : val;
  }
  if (typeof val === "string") {
    if (SENSITIVE_PARAM_RE.test(key)) return "[REDACTED]";
    const redacted = redactText(val);
    return redacted.length > 42 ? `${redacted.slice(0, 28)}…(${val.length}b)` : redacted;
  }
  if (Array.isArray(val)) return `[Array(${val.length})]`;
  if (typeof val === "object") return `{Object(${Object.keys(val).length} keys)}`;
  return "[Value]";
}

/**
 * Extracts a safe structural shape from POST bodies + query strings,
 * ensuring raw PII/tokens never leave the local redactor.
 */
export function extractRedactedPayloadShape(
  rawUrl: string,
  postData?: string | null,
  contentType?: string | null,
): RedactedPayloadShape | null {
  const urlMeta = redactUrlAndExtractShape(rawUrl);
  const signals = new Set<string>(urlMeta.detectedSignalTypes);
  const redactedSample: Record<string, string | number | boolean | null> = {
    ...urlMeta.redactedQueryParams,
  };
  const topLevelKeys = new Set<string>();

  if (!postData || postData.trim().length === 0) {
    if (urlMeta.queryKeys.length === 0) return null;
    return {
      format: "query",
      topLevelKeys: [],
      queryKeys: urlMeta.queryKeys,
      detectedSignals: Array.from(signals),
      redactedSample,
      byteLength: 0,
    };
  }

  const byteLength = Buffer.byteLength(postData, "utf8");
  const lowerType = (contentType || "").toLowerCase();

  // Guard against binary / gzipped / protobuf beacons (e.g. YouTube / log204)
  if (isLikelyBinaryPayload(postData, contentType)) {
    signals.add("binary_or_compressed_telemetry");
    return {
      format: "text",
      topLevelKeys: [],
      queryKeys: urlMeta.queryKeys,
      detectedSignals: Array.from(signals),
      redactedSample: {
        ...redactedSample,
        body: `[BINARY_OR_COMPRESSED_PAYLOAD:${byteLength}b]`,
      },
      byteLength,
    };
  }

  // Attempt JSON parse when JSON header or JSON-looking body
  const trimmed = sanitizeForPostgresText(postData).trim();
  if (lowerType.includes("json") || trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const rootObj =
        Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === "object" && parsed[0] !== null
          ? (parsed[0] as Record<string, unknown>)
          : typeof parsed === "object" && parsed !== null
            ? (parsed as Record<string, unknown>)
            : null;

      if (rootObj) {
        for (const [k, v] of Object.entries(rootObj).slice(0, 35)) {
          const cleanKey = sanitizeForPostgresText(k).slice(0, 80);
          if (!cleanKey) continue;
          topLevelKeys.add(cleanKey);
          const strVal = typeof v === "string" ? v : JSON.stringify(v ?? "");
          for (const sig of classifySignalKey(cleanKey, strVal)) {
            signals.add(sig);
          }
          redactedSample[cleanKey] = summarizeScalar(cleanKey, v);
        }
      }

      return {
        format: "json",
        topLevelKeys: Array.from(topLevelKeys),
        queryKeys: urlMeta.queryKeys,
        detectedSignals: Array.from(signals),
        redactedSample,
        byteLength,
      };
    } catch {
      // fall through to form/text inspection
    }
  }

  if (lowerType.includes("x-www-form-urlencoded") || (!trimmed.includes("{") && trimmed.includes("="))) {
    try {
      const form = new URLSearchParams(trimmed);
      for (const [k, v] of form.entries()) {
        const cleanKey = sanitizeForPostgresText(k).slice(0, 80);
        if (!cleanKey) continue;
        topLevelKeys.add(cleanKey);
        for (const sig of classifySignalKey(cleanKey, v)) {
          signals.add(sig);
        }
        redactedSample[cleanKey] = SENSITIVE_PARAM_RE.test(cleanKey)
          ? "[REDACTED]"
          : redactText(v).slice(0, 36);
      }
      if (topLevelKeys.size > 0) {
        return {
          format: "form",
          topLevelKeys: Array.from(topLevelKeys).slice(0, 35),
          queryKeys: urlMeta.queryKeys,
          detectedSignals: Array.from(signals),
          redactedSample,
          byteLength,
        };
      }
    } catch {
      // fall through
    }
  }

  return {
    format: "text",
    topLevelKeys: [],
    queryKeys: urlMeta.queryKeys,
    detectedSignals: Array.from(signals),
    redactedSample: {
      ...redactedSample,
      preview: redactText(trimmed).slice(0, 120),
    },
    byteLength,
  };
}

export function redactCookieValue(value: string): string {
  if (!value) return "";
  if (value.length <= 6) return "[REDACTED]";
  return `${redactText(value.slice(0, 4))}…[len:${value.length}]`;
}
