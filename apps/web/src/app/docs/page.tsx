import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Button } from "@/components/ui/button";

export default function DocumentationPage() {
  return (
    <div className="min-h-screen bg-[#101110] text-[#F5F5F0]">
      <Navbar variant="marketing" />

      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-10">
        <div className="border-b border-[#2B302B] pb-6 space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#92978F]">
            Documentation
          </span>
          <h1 className="text-3xl font-semibold tracking-tight">
            MeshForge Architecture & Model Guide
          </h1>
          <p className="text-sm text-[#92978F]">
            Self-hostable Text-to-3D and Image-to-3D inference pipeline, API contracts, and GPU requirements.
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">1. Generation Pipeline</h2>
          <p className="text-sm text-[#92978F] leading-relaxed">
            HTTP requests validate inputs via Zod, deduct credits atomically, and push asynchronous
            jobs onto Redis/BullMQ. Dedicated Python FastAPI GPU workers execute isolated model
            environments, run Trimesh / Open3D / Blender post-processing, upload raw and normalized
            GLB artifacts to S3/R2, and emit Socket.IO stage updates.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">2. Open-Source Model Matrix</h2>
          <div className="overflow-x-auto rounded-md border border-[#2B302B] bg-[#171917]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#2B302B] bg-[#1C1F1C] font-mono text-[11px] text-[#92978F]">
                <tr>
                  <th className="px-4 py-2.5">Provider</th>
                  <th className="px-4 py-2.5">Mode</th>
                  <th className="px-4 py-2.5">Min VRAM</th>
                  <th className="px-4 py-2.5">License</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B302B]">
                <tr>
                  <td className="px-4 py-2.5 font-mono">trellis2</td>
                  <td className="px-4 py-2.5 text-[#92978F]">Image-to-3D</td>
                  <td className="px-4 py-2.5 font-mono">24 GB</td>
                  <td className="px-4 py-2.5 text-[#92978F]">MIT (review nvdiffrast)</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono">hunyuan21</td>
                  <td className="px-4 py-2.5 text-[#92978F]">Image-to-3D</td>
                  <td className="px-4 py-2.5 font-mono">16–24 GB</td>
                  <td className="px-4 py-2.5 text-[#92978F]">Tencent Hunyuan 2.1 Community</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono">triposr</td>
                  <td className="px-4 py-2.5 text-[#92978F]">Image-to-3D</td>
                  <td className="px-4 py-2.5 font-mono">6 GB</td>
                  <td className="px-4 py-2.5 text-[#92978F]">MIT</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono">txt2img-flux-trellis2</td>
                  <td className="px-4 py-2.5 text-[#92978F]">Text-to-3D (2-stage)</td>
                  <td className="px-4 py-2.5 font-mono">24 GB</td>
                  <td className="px-4 py-2.5 text-[#92978F]">Apache 2.0 + MIT</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono">trellis-text</td>
                  <td className="px-4 py-2.5 text-[#92978F]">Text-to-3D (native)</td>
                  <td className="px-4 py-2.5 font-mono">16 GB</td>
                  <td className="px-4 py-2.5 text-[#92978F]">MIT</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">3. REST & Socket.IO Endpoints</h2>
          <pre className="overflow-x-auto rounded-md border border-[#2B302B] bg-[#171917] p-4 font-mono text-xs text-[#92978F]">
{`POST /api/auth/register | login | logout | GET /api/auth/me
GET  /api/providers
POST /api/uploads/presign
POST /api/generations  -> { success: true, generationId, status: "queued" }
GET  /api/generations  | GET /api/generations/:id | POST .../cancel | retry
GET  /api/models/:id   | GET /api/models/:id/download?format=glb|gltf|obj`}
          </pre>
        </section>

        <div className="pt-2">
          <Button asChild>
            <Link href="/workspace">Open 3D Workspace</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
