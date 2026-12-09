# Deployment Guide

## 1. Local Development

### Prerequisites
- Node.js `>= 22.x`
- Python `3.11` (recommended for AI Engine / `rembg` / `open3d` / `bpy`)
- MongoDB 7 & Redis 7 (via `docker compose up -d mongodb redis minio` or local/Atlas instances)

### Run Services
```bash
cp .env.example .env
npm install
npm run dev:backend
npm run dev:web
```

In a separate terminal (Python 3.11 venv):
```bash
cd services/ai-engine
python -m venv .venv
# Activate venv
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

## 2. Production Topology

| Service | Platform | Notes |
| :--- | :--- | :--- |
| `apps/web` | **Vercel** | Set root directory to `apps/web`, configure `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SOCKET_URL`. |
| `apps/backend` | **Railway / AWS ECS** | Connects to MongoDB Atlas, Managed Redis, S3/R2, and private `AI_ENGINE_URL`. |
| `services/ai-engine` + GPU Workers | **Linux NVIDIA GPU Node (RunPod / AWS g5/g6 / Lambda)** | Isolated containers per model (`infrastructure/docker/Dockerfile.{trellis2,hunyuan21,triposr}`), bound inside private VPC/internal network behind Nginx or security group firewall. |
| Object Storage | **AWS S3 / Cloudflare R2** | Enable bucket CORS for direct browser presigned `PUT` uploads from `CORS_ORIGIN`. |
