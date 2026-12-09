# MeshForge AI — API Documentation

## Authentication

All protected endpoints accept an `httpOnly` cookie (`meshforge_token`) or `Authorization: Bearer <token>` header.

- `POST /api/auth/register` — `{ name, email, password }` → `201 { success: true, user }`
- `POST /api/auth/login` — `{ email, password }` → `200 { success: true, user }`
- `POST /api/auth/logout` — clears `meshforge_token` cookie
- `GET /api/auth/me` — returns authenticated user profile and remaining credits
- `POST /api/auth/forgot-password` — issues reset token
- `POST /api/auth/reset-password` — `{ token, password }`

## Providers & Uploads

- `GET /api/providers` — queries AI Engine `/health` and returns live `available`, `unavailableReason`, `minVramGb`, `license`, and `supportedFormats` per provider.
- `POST /api/uploads/presign` — `{ fileName, contentType, fileSize, width, height }` (`image/png`, `image/jpeg`, `image/webp`; max 15 MB; 128–4096 px) → returns signed upload details (`presigned-put` or `multipart-proxy`).
- `POST /api/uploads/direct` — multipart image upload validated by magic bytes & dimensions.

## Projects

- `POST /api/projects` — `{ title, description? }`
- `GET /api/projects` — list user projects
- `GET /api/projects/:id` — get project and linked generations (owner only)
- `DELETE /api/projects/:id` — delete project (owner only)

## Generations

- `POST /api/generations`
  ```json
  {
    "type": "image-to-3d",
    "prompt": "Generate a realistic 3D model",
    "imageUrl": "uploads/<userId>/<uuid>.png",
    "provider": "trellis2",
    "quality": "high",
    "outputFormat": "glb",
    "removeBackground": true
  }
  ```
  Returns `202 Accepted` immediately:
  ```json
  {
    "success": true,
    "generationId": "67a1b2c3d4e5f60718293a4b",
    "status": "queued"
  }
  ```
- `GET /api/generations` — supports `?page&limit&type&status&provider&projectId&search` and returns `{ generations, total, page, limit, stats }`.
- `GET /api/generations/:id` — status recovery endpoint.
- `POST /api/generations/:id/cancel` — cancels BullMQ & AI job and refunds credits.
- `POST /api/generations/:id/retry` — re-queues failed/cancelled job.

## Models

- `GET /api/models/:id` — returns model metadata + signed `viewUrl`.
- `GET /api/models/:id/download?format=glb|gltf|obj` — verifies format exists on the stored asset and returns a short-lived signed download URL.
- `DELETE /api/models/:id` — removes S3/local artifacts and DB record.

## Internal Python AI Service (`/internal/*`, private only)

Protected by `X-Internal-Secret` header and excluded from public Nginx ingress:
- `POST /internal/generate/image`
- `POST /internal/generate/text`
- `GET /internal/jobs/{job_id}`
- `POST /internal/jobs/{job_id}/cancel`
- `GET /health`

## Socket.IO Events

Clients join room `user:<userId>` after handshake cookie/JWT authentication:
- `generation:queued`
- `generation:started`
- `generation:progress`
- `generation:postprocessing`
- `generation:completed`
- `generation:failed`
