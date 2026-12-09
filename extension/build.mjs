import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { build } from "esbuild";
import { getExtensionBlockTemplates } from "../src/lib/extension/blocklist";

const ROOT = process.cwd();
const EXT_DIR = path.join(ROOT, "extension");
const DIST_DIR = path.join(EXT_DIR, "dist");

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/** Generates a solid emerald shield-square PNG icon without external binaries. */
function generateShieldPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const border = x < 2 || y < 2 || x >= size - 2 || y >= size - 2;
      const inner = x >= size * 0.28 && x <= size * 0.72 && y >= size * 0.25 && y <= size * 0.75;
      if (border) {
        raw[idx] = 16;
        raw[idx + 1] = 185;
        raw[idx + 2] = 129;
        raw[idx + 3] = 255;
      } else if (inner) {
        raw[idx] = 52;
        raw[idx + 1] = 211;
        raw[idx + 2] = 153;
        raw[idx + 3] = 255;
      } else {
        raw[idx] = 9;
        raw[idx + 1] = 9;
        raw[idx + 2] = 11;
        raw[idx + 3] = 255;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    makePngChunk("IHDR", ihdr),
    makePngChunk("IDAT", compressed),
    makePngChunk("IEND", Buffer.alloc(0)),
  ]);
}

async function main() {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST_DIR, "rules"), { recursive: true });
  fs.mkdirSync(path.join(DIST_DIR, "ui"), { recursive: true });
  fs.mkdirSync(path.join(DIST_DIR, "content"), { recursive: true });
  fs.mkdirSync(path.join(DIST_DIR, "icons"), { recursive: true });

  await build({
    entryPoints: {
      background: path.join(EXT_DIR, "src/background.ts"),
      "content/page-guard": path.join(EXT_DIR, "src/content/page-guard.ts"),
      "content/shield": path.join(EXT_DIR, "src/content/shield.ts"),
      "ui/panel": path.join(EXT_DIR, "src/ui/panel.ts"),
    },
    outdir: DIST_DIR,
    bundle: true,
    format: "esm",
    target: "chrome120",
    platform: "browser",
    minify: false,
  });

  // Copy manifest & UI assets
  fs.copyFileSync(
    path.join(EXT_DIR, "manifest.json"),
    path.join(DIST_DIR, "manifest.json"),
  );
  for (const file of ["popup.html", "sidepanel.html", "styles.css"]) {
    fs.copyFileSync(
      path.join(EXT_DIR, "src/ui", file),
      path.join(DIST_DIR, "ui", file),
    );
  }

  // Generate MV3 icons
  for (const sz of [16, 48, 128]) {
    fs.writeFileSync(
      path.join(DIST_DIR, "icons", `icon${sz}.png`),
      generateShieldPng(sz),
    );
  }

  // Generate declarativeNetRequest static ruleset from single-source blocklist
  const templates = getExtensionBlockTemplates();
  const dnrRules = templates.map((tpl) => ({
    id: tpl.id,
    priority: 1,
    action: { type: "block" },
    condition: {
      urlFilter: `||${tpl.domain}^`,
      resourceTypes: [
        "script",
        "xmlhttprequest",
        "image",
        "sub_frame",
        "ping",
        "stylesheet",
        "media",
        "other",
      ],
    },
  }));

  fs.writeFileSync(
    path.join(DIST_DIR, "rules", "ads-and-trackers.json"),
    JSON.stringify(dnrRules, null, 2),
  );

  console.log(
    `Built CloakAudit Chrome Extension MV3 into ${DIST_DIR} (${dnrRules.length} native block rules).`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
