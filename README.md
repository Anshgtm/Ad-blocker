# MeshForge AI — Text-to-3D & Image-to-3D Generation Platform

Production-oriented monorepo for generating realistic, textured 3D assets (GLB/GLTF/OBJ) from text prompts or reference images using open-source, self-hostable AI pipelines.

## Monorepo Layout

- `apps/web`: Next.js App Router + TypeScript + Tailwind CSS + shadcn/ui + React Three Fiber 3D Studio
- `apps/backend`: Node.js + Express + TypeScript + MongoDB (Mongoose) + Redis/BullMQ + Socket.IO API & Workers
- `services/ai-engine`: Python 3.11 FastAPI AI Service + Open-Source Model Providers + Trimesh/Open3D/Blender Post-Processing
- `packages/shared-types`: Shared TypeScript contracts across web and backend
- `packages/shared-validation`: Shared Zod validation schemas
- `infrastructure/`: Isolated GPU worker Dockerfiles & Nginx reverse proxy
- `docs/`: Architecture, API, Model Licensing, and Deployment guides

## Quick Start (Local Development)

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
2. Install JS/TS dependencies:
   ```bash
   npm install
   ```
3. Start MongoDB, Redis, MinIO (or full stack via Docker):
   ```bash
   docker compose up -d mongodb redis minio
   ```
4. Run the Python AI Engine (Python 3.11 recommended):
   ```bash
   cd services/ai-engine
   python -m venv .venv
   # Activate venv, then:
   pip install -r requirements.txt
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
5. Start Backend & Frontend:
   ```bash
   npm run dev:backend
   npm run dev:web
   ```
