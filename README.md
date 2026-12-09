# MeshForge AI — Text-to-3D & Image-to-3D Generation Platform

Production-oriented monorepo for generating realistic, textured 3D assets (`GLB`, `GLTF`, `OBJ`) from text prompts or reference photographs using open-source, self-hostable AI pipelines.

## Architecture Overview

- **`apps/web`** — Next.js (App Router) + React + TypeScript + Tailwind CSS + shadcn/ui + React Three Fiber (`GLTFLoader`, `OrbitControls`, `TransformControls`, Leva debug panel) + Zustand + TanStack Query + Socket.IO client.
- **`apps/backend`** — Node.js + Express + TypeScript + Mongoose (MongoDB) + Redis/BullMQ async workers + Socket.IO rooms + JWT `httpOnly` cookie auth + AWS S3/R2 signed storage (with local `.local-storage/` signed dev fallback).
- **`services/ai-engine`** — Python 3.11 FastAPI AI router + GPU/VRAM checks + `rembg` preprocessing + open-source provider abstraction (`TRELLIS.2`, `Hunyuan3D 2.1`, `TripoSR`, `TRELLIS-text`, `FLUX.1 [schnell]` → Image-to-3D, and an explicitly isolated `dev-mock` fixture adapter) + 3D post-processing (`Trimesh`, `Open3D`, Blender `bpy`, thumbnailer).
- **`packages/shared-types` & `packages/shared-validation`** — Shared TypeScript DTOs and Zod validation schemas.
- **`infrastructure/`** — Isolated GPU worker Dockerfiles (`Dockerfile.trellis2`, `Dockerfile.hunyuan21`, `Dockerfile.triposr`) and Nginx ingress blocking `/internal/*`.

## Quick Start

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
2. Install workspace dependencies:
   ```bash
   npm install
   ```
3. Start MongoDB, Redis, and MinIO (optional for S3 mode):
   ```bash
   docker compose up -d mongodb redis minio
   ```
4. Start the Python AI Engine (Python 3.11 recommended):
   ```bash
   cd services/ai-engine
   python -m venv .venv
   # Activate venv, then:
   pip install -r requirements.txt
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
5. Start Backend & Web Studio:
   ```bash
   npm run dev:backend
   npm run dev:web
   ```

## Verification Commands

```bash
npm run typecheck
npm run lint
npm run build
npm run test
cd services/ai-engine && python -m unittest discover -s tests -v
```

## Documentation

- [System Architecture](docs/architecture.md)
- [API Reference](docs/api.md)
- [Open-Source Models, VRAM & Licenses](docs/models-and-licenses.md)
- [Deployment Guide](docs/deployment.md)
