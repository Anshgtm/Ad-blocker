# MeshForge AI — System Architecture

## Overview

MeshForge AI separates interactive web presentation, stateful API orchestration, and GPU-bound 3D inference across three independent services:

1. **Web Studio (`apps/web`)**: Next.js App Router, Tailwind CSS, shadcn/ui, React Three Fiber (`@react-three/fiber` + `@react-three/drei`), Zustand, TanStack Query, React Hook Form + Zod.
2. **Backend Orchestrator (`apps/backend`)**: Express.js, TypeScript, Mongoose (MongoDB), BullMQ (Redis), Socket.IO, AWS S3/R2 presigned storage, JWT `httpOnly` cookie authentication.
3. **AI Inference & Post-Processing (`services/ai-engine`)**: FastAPI, GPU/VRAM guardrails, isolated model providers (TRELLIS.2, Hunyuan3D 2.1, TripoSR, TRELLIS-text, FLUX.1-schnell -> Image-to-3D), preprocessing (`rembg`, Pillow, OpenCV), and 3D post-processing (Trimesh, Open3D, Blender `bpy`).

## Generation Flow

1. Client uploads reference image (if Image-to-3D) via a presigned `PUT` URL from `/api/uploads/presign`.
2. Client posts generation request to `POST /api/generations`.
3. Backend validates payload via `@platform/shared-validation`, checks credits atomically, saves `Generation` (`status: "queued"`), enqueues BullMQ job, and returns `{ success: true, generationId, status: "queued" }` immediately.
4. BullMQ worker dispatches job over private HTTP + `X-Internal-Secret` to `services/ai-engine`.
5. AI Engine runs preprocessing, model inference, and 3D post-processing (`GLB` + optional `GLTF`/`OBJ` + PNG thumbnail + polygon/bounding-box metadata), storing raw and optimized artifacts in S3/R2.
6. Backend worker updates MongoDB (`Generation`, `Model`, `Usage`) and emits Socket.IO progress/completion events to `user:<userId>`.
