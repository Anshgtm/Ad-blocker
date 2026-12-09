# Open-Source 3D Models, Hardware Requirements & License Verification

Before deploying any provider commercially, verify the repository weights and transitive dependencies listed below.

| Provider ID | Model / Repo | Mode | VRAM Req | License | Commercial Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `trellis2` | `microsoft/TRELLIS.2` (`TRELLIS.2-4B`) | Image-to-3D | >= 24 GB | MIT (core) | Optional `nvdiffrast` / `nvdiffrec` rendering libraries carry NVIDIA non-commercial terms; disable or swap for open-source baking in commercial deployments. |
| `hunyuan21` | `Tencent-Hunyuan/Hunyuan3D-2.1` | Image-to-3D (PBR) | 16-24 GB | Tencent Hunyuan 3D 2.1 Community License | Contains regional restrictions (e.g., EU/UK/South Korea clauses depending on release text), MAU limits, and Acceptable Use Policy. Review before hosting. |
| `triposr` | `VAST-AI-Research/TripoSR` (`stabilityai/TripoSR`) | Image-to-3D | ~6 GB (or CPU fallback) | MIT | Fully permissive for commercial use. |
| `trellis-text` | `microsoft/TRELLIS-text-{base,large,xlarge}` | Text-to-3D (native) | 16-24 GB | MIT | Uses TRELLIS v1 text-conditioned weights (`TRELLIS.2` core is Image-to-3D). |
| `txt2img-flux-trellis2` | `FLUX.1 [schnell]` -> `rembg` -> `TRELLIS.2` | Text-to-3D (`txt2img-to-3d`) | >= 24 GB | Apache 2.0 (FLUX.1 schnell) + MIT (TRELLIS.2) | Uses `FLUX.1 [schnell]` (Apache 2.0), NOT `FLUX.1 [dev]` (non-commercial). |
| `txt2img-flux-triposr` | `FLUX.1 [schnell]` -> `rembg` -> `TripoSR` | Text-to-3D (`txt2img-to-3d`) | 12-16 GB | Apache 2.0 + MIT | Commercially permissive two-stage pipeline. |
| `dev-mock` | Local Development Fixture Adapter | Dev Testing Only | CPU | Internal | Strictly disabled in production (`AI_ENABLE_MOCK_PROVIDER=true` + `NODE_ENV=development` only). Tagged `isMock: true`. |
