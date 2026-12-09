import { describe, expect, it } from "vitest";
import {
  extractRedactedPayloadShape,
  redactCookieValue,
  redactHeaders,
  redactText,
  redactUrlAndExtractShape,
} from "./redact";

describe("Local PII Redaction Guardrail", () => {
  it("redacts emails, phones, IPs, JWTs, bearer tokens, and UUIDs", () => {
    const input =
      "User alice.smith@example.com from 203.0.113.42 phone +1-415-555-0199 Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature_part_here uuid 550e8400-e29b-41d4-a716-446655440000";
    const out = redactText(input);
    expect(out).not.toContain("alice.smith@example.com");
    expect(out).not.toContain("203.0.113.42");
    expect(out).not.toContain("415-555-0199");
    expect(out).not.toContain("eyJhbGciOi");
    expect(out).not.toContain("550e8400-e29b-41d4-a716-446655440000");
    expect(out).toContain("[REDACTED_EMAIL]");
    expect(out).toContain("[REDACTED_IP]");
    expect(out).toContain("[REDACTED_UUID]");
  });

  it("strips authorization and cookie headers", () => {
    const clean = redactHeaders({
      Authorization: "Bearer super_secret_token_1234567890",
      Cookie: "_ga=GA1.2.12345; session=abc",
      "X-Api-Key": "sk_live_123",
      "Content-Type": "application/json",
    });
    expect(clean.authorization).toBe("[REDACTED_HEADER]");
    expect(clean.cookie).toBe("[REDACTED_HEADER]");
    expect(clean["x-api-key"]).toBe("[REDACTED_HEADER]");
    expect(clean["content-type"]).toBe("application/json");
  });

  it("sanitizes query params while extracting structural keys and signal types", () => {
    const res = redactUrlAndExtractShape(
      "https://tracker.example.com/collect?email=user@test.com&sr=1920x1080&product_id=sku-99&fbclid=IwAR12345678901234567890",
    );
    expect(res.sanitizedUrl).not.toContain("user@test.com");
    expect(res.sanitizedUrl).not.toContain("IwAR1234567890");
    expect(res.queryKeys).toEqual(["email", "sr", "product_id", "fbclid"]);
    expect(res.detectedSignalTypes).toContain("pii_or_hashed_contact");
    expect(res.detectedSignalTypes).toContain("device_or_screen_metadata");
    expect(res.detectedSignalTypes).toContain("ecommerce_behavior");
    expect(res.detectedSignalTypes).toContain("cross_site_identifier");
  });

  it("extracts JSON POST payload shapes without retaining raw PII", () => {
    const shape = extractRedactedPayloadShape(
      "https://metrics.shop.com/api/collect",
      JSON.stringify({
        event: "add_to_cart",
        email: "buyer@shop.com",
        sku: "SNEAKER-42",
        sr: "1440x900",
        token: "very_secret_session_token_value_123456",
      }),
      "application/json",
    );
    expect(shape).not.toBeNull();
    expect(shape?.format).toBe("json");
    expect(shape?.topLevelKeys).toContain("event");
    expect(shape?.topLevelKeys).toContain("sku");
    expect(shape?.redactedSample.email).toBe("[REDACTED]");
    expect(shape?.redactedSample.token).toBe("[REDACTED]");
    expect(shape?.redactedSample.event).toBe("add_to_cart");
    expect(shape?.detectedSignals).toContain("ecommerce_behavior");
    expect(shape?.detectedSignals).toContain("device_or_screen_metadata");
  });

  it("redacts cookie values into length-only previews", () => {
    expect(redactCookieValue("abc")).toBe("[REDACTED]");
    expect(redactCookieValue("GA1.2.987654321.1700000000")).toContain("[len:26]");
    expect(redactCookieValue("GA1.2.987654321.1700000000")).not.toContain("987654321");
  });

  it("handles binary/protobuf/gzipped POST bodies without leaking NUL bytes into Postgres JSONB", () => {
    const binaryBody = "ā\u0000\u0000\x01\x02\ufffdprotobuf=value\u0000";
    const shape = extractRedactedPayloadShape(
      "https://www.youtube.com/youtubei/v1/log_event?alt=json",
      binaryBody,
      "application/x-protobuf",
    );
    expect(shape).not.toBeNull();
    const serialized = JSON.stringify(shape);
    expect(serialized).not.toContain("\\u0000");
    expect(shape?.detectedSignals).toContain("binary_or_compressed_telemetry");
  });
});
