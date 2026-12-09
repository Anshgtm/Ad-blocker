import fs from "node:fs";
import path from "node:path";
import { buildZipBufferFromDirectory } from "@/lib/extension/zip-builder";

export async function GET() {
  const distDir = path.join(process.cwd(), "extension", "dist");
  const rootExtDir = path.join(process.cwd(), "extension");

  const targetDir = fs.existsSync(path.join(distDir, "manifest.json"))
    ? distDir
    : fs.existsSync(path.join(rootExtDir, "manifest.json"))
      ? rootExtDir
      : null;

  if (!targetDir) {
    return Response.json(
      { error: "Extension bundle directory not found. Run extension build first." },
      { status: 404 },
    );
  }

  const zipBuf = buildZipBufferFromDirectory(targetDir);
  return new Response(new Uint8Array(zipBuf), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition":
        'attachment; filename="cloakaudit-chrome-extension.zip"',
      "Content-Length": String(zipBuf.length),
    },
  });
}
