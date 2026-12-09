import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildZipBufferFromDirectory } from "./zip-builder";

describe("Extension ZIP Builder", () => {
  it("packages extension/dist into a valid PKZIP archive containing manifest.json and rules", () => {
    const distDir = path.join(process.cwd(), "extension", "dist");
    expect(fs.existsSync(path.join(distDir, "manifest.json"))).toBe(true);

    const zip = buildZipBufferFromDirectory(distDir);
    // PK\x03\x04 local file header magic bytes and PK\x05\x06 EOCD magic bytes
    expect(zip.subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
    expect(zip.includes(Buffer.from("manifest.json"))).toBe(true);
    expect(zip.includes(Buffer.from("rules/ads-and-trackers.json"))).toBe(true);
    expect(zip.includes(Buffer.from("background.js"))).toBe(true);
  });
});
