import { describe, expect, it } from "vitest";
import {
  isBlockedHostname,
  isPrivateOrReservedIp,
  isRequestUrlSafeForBrowser,
  validateTargetUrl,
} from "./ssrf";

describe("SSRF Protection", () => {
  it("blocks private, loopback, link-local, CGNAT, and metadata IPv4 addresses", () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("127.255.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("10.0.0.5")).toBe(true);
    expect(isPrivateOrReservedIp("172.16.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("172.31.255.254")).toBe(true);
    expect(isPrivateOrReservedIp("192.168.1.1")).toBe(true);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("100.64.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("0.0.0.0")).toBe(true);
  });

  it("allows public IPv4 addresses", () => {
    expect(isPrivateOrReservedIp("1.1.1.1")).toBe(false);
    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false);
    expect(isPrivateOrReservedIp("93.184.216.34")).toBe(false);
    expect(isPrivateOrReservedIp("172.32.0.1")).toBe(false);
  });

  it("blocks loopback, link-local, ULA, and IPv4-mapped IPv6 addresses", () => {
    expect(isPrivateOrReservedIp("::1")).toBe(true);
    expect(isPrivateOrReservedIp("::")).toBe(true);
    expect(isPrivateOrReservedIp("fe80::1")).toBe(true);
    expect(isPrivateOrReservedIp("fc00::1")).toBe(true);
    expect(isPrivateOrReservedIp("fd12:3456:789a::1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:7f00:1")).toBe(true);
    expect(isPrivateOrReservedIp("2606:4700:4700::1111")).toBe(false);
  });

  it("blocks internal hostnames and obfuscated IP hostnames", () => {
    expect(isBlockedHostname("localhost")).toBe(true);
    expect(isBlockedHostname("api.internal")).toBe(true);
    expect(isBlockedHostname("printer.local")).toBe(true);
    expect(isBlockedHostname("metadata.google.internal")).toBe(true);
    expect(isBlockedHostname("2130706433")).toBe(true);
    expect(isBlockedHostname("0x7f000001")).toBe(true);
    expect(isBlockedHostname("example.com")).toBe(false);
  });

  it("rejects SSRF URLs and credentials in validateTargetUrl", async () => {
    await expect(validateTargetUrl("http://127.0.0.1:3000")).rejects.toThrow(/prohibited/i);
    await expect(validateTargetUrl("http://169.254.169.254/latest/meta-data")).rejects.toThrow(/prohibited/i);
    await expect(validateTargetUrl("http://10.0.0.1/admin")).rejects.toThrow(/prohibited/i);
    await expect(validateTargetUrl("ftp://example.com")).rejects.toThrow(/http/i);
    await expect(validateTargetUrl("https://user:pass@example.com")).rejects.toThrow(/credentials/i);
  });

  it("permits ONLY exact built-in /demo-site origin when configured while still blocking arbitrary localhost paths", async () => {
    const res = await validateTargetUrl("http://localhost:3000/demo-site", {
      builtInDemoOrigin: "http://localhost:3000",
    });
    expect(res.isBuiltInDemo).toBe(true);

    await expect(
      validateTargetUrl("http://localhost:3000/api/secret", {
        builtInDemoOrigin: "http://localhost:3000",
      }),
    ).rejects.toThrow(/prohibited/i);
  });

  it("blocks browser subrequests to private IPs and file://", () => {
    expect(isRequestUrlSafeForBrowser("https://cdn.example.com/app.js")).toBe(true);
    expect(isRequestUrlSafeForBrowser("http://169.254.169.254/latest")).toBe(false);
    expect(isRequestUrlSafeForBrowser("http://127.0.0.1:5432")).toBe(false);
    expect(isRequestUrlSafeForBrowser("file:///etc/passwd")).toBe(false);
  });
});
