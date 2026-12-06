import { describe, expect, it } from "vitest";
import { resolveCnameCloaking } from "./cname";
import { getRegistrableDomain } from "./domain-utils";
import { classifyNetworkRequest } from "./filter-lists";

describe("CNAME Cloaking & Tracker Intelligence", () => {
  it("extracts registrable eTLD+1 across standard and two-part public suffixes", () => {
    expect(getRegistrableDomain("metrics.shop.example.com")).toBe("example.com");
    expect(getRegistrableDomain("t.analytics.retail.co.uk")).toBe("retail.co.uk");
    expect(getRegistrableDomain("app.cloakaudit.vercel.app")).toBe("cloakaudit.vercel.app");
  });

  it("detects CNAME-cloaked first-party subdomains resolving to third-party trackers", async () => {
    const fakeResolver = async (host: string) => {
      if (host === "metrics.clientsite.com") return ["edge-proxy.cname.dnsdelegation.io"];
      if (host === "edge-proxy.cname.dnsdelegation.io") return ["criteo.com"];
      return [];
    };

    const res = await resolveCnameCloaking(
      "metrics.clientsite.com",
      "www.clientsite.com",
      fakeResolver,
    );

    expect(res.isCnameCloaked).toBe(true);
    expect(res.chain).toEqual(["edge-proxy.cname.dnsdelegation.io", "criteo.com"]);
    expect(res.finalTarget).toBe("criteo.com");
    expect(res.knownCnameVendor?.vendor).toContain("Criteo");
  });

  it("guards against CNAME resolution cycles and ignores non-tracking static CDNs", async () => {
    const cyclicResolver = async (host: string) => {
      if (host === "a.example.com") return ["b.other.net"];
      if (host === "b.other.net") return ["a.example.com"];
      return [];
    };

    const cycleRes = await resolveCnameCloaking("a.example.com", "example.com", cyclicResolver);
    expect(cycleRes.chain).toEqual(["b.other.net"]);

    const cdnResolver = async () => ["d123.cloudfront.net"];
    const cdnRes = await resolveCnameCloaking("cdn.example.com", "example.com", cdnResolver);
    expect(cdnRes.isCnameCloaked).toBe(false);
  });

  it("flags fourth-party piggybacking and disguised first-party endpoints", async () => {
    const noCname = await resolveCnameCloaking("www.shop.com", "www.shop.com", async () => []);

    const piggyback = classifyNetworkRequest({
      url: "https://connect.facebook.net/en_US/fbevents.js",
      domain: "connect.facebook.net",
      siteDomain: "www.shop.com",
      phase: "pre_consent",
      resourceType: "script",
      method: "GET",
      cnameResult: noCname,
      initiatorChain: ["www.shop.com", "widget.intercom.io", "connect.facebook.net"],
      payloadShape: null,
    });

    expect(piggyback.isFourthParty).toBe(true);
    expect(piggyback.piggybackedVia).toBe("widget.intercom.io");
    expect(piggyback.isPreConsentViolation).toBe(true);
    expect(piggyback.category).toBe("social_pixel");

    const disguised = classifyNetworkRequest({
      url: "https://www.shop.com/api/collect",
      domain: "www.shop.com",
      siteDomain: "www.shop.com",
      phase: "pre_consent",
      resourceType: "fetch",
      method: "POST",
      cnameResult: noCname,
      initiatorChain: ["www.shop.com"],
      payloadShape: {
        format: "json",
        topLevelKeys: ["event", "sr", "sku"],
        queryKeys: [],
        detectedSignals: ["device_or_screen_metadata", "ecommerce_behavior"],
        redactedSample: { event: "view_product", sr: "1440x900", sku: "SKU-1" },
        byteLength: 82,
      },
    });

    expect(disguised.isDisguisedFirstParty).toBe(true);
    expect(disguised.isPreConsentViolation).toBe(true);
    expect(disguised.category).toBe("first_party_disguised");
  });
});
