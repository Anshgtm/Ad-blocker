from __future__ import annotations

import importlib.util
from app.core.config import get_settings
from app.core.gpu import inspect_gpu
from app.providers.base import BaseModelProvider, InferenceContext, RawInferenceOutput
from app.schemas.jobs import ProviderCapabilities


class TripoSRProvider(BaseModelProvider):
    provider_id = "triposr"

    def describe(self) -> ProviderCapabilities:
        settings = get_settings()
        gpu = inspect_gpu()
        has_worker = bool(settings.triposr_worker_cmd.strip())
        has_pkg = importlib.util.find_spec("tsr") is not None

        available = False
        reason: str | None = None

        if not has_worker and not has_pkg:
            reason = "TripoSR runtime/worker not configured (set TRIPOSR_WORKER_CMD or install VAST-AI-Research/TripoSR)"
        elif gpu.cuda_available and gpu.total_vram_gb < 5.5 and settings.ai_device == "cuda":
            reason = f"GPU has {gpu.total_vram_gb} GB VRAM; TripoSR CUDA requires ~6 GB VRAM (or set AI_DEVICE=cpu)"
        else:
            available = True

        return ProviderCapabilities(
            id=self.provider_id,
            name="TripoSR (MIT)",
            description="Fast feed-forward Image-to-3D reconstruction (~6 GB VRAM, permissive MIT license)",
            modes=["image-to-3d"],
            strategy="native",
            available=available,
            unavailableReason=reason,
            minVramGb=6,
            license="MIT",
            licenseNotice=None,
            supportsMultiView=False,
            supportedFormats=["glb", "obj"],
            isMock=False,
        )

    def infer(self, ctx: InferenceContext) -> RawInferenceOutput:
        self.validate_input(ctx)
        if not ctx.input_image_bytes:
            raise ValueError("Reference image bytes are required for TripoSR")

        settings = get_settings()
        input_path = ctx.work_dir / "input.png"
        input_path.write_bytes(ctx.input_image_bytes)
        out_path = ctx.work_dir / "triposr_raw.glb"

        ctx.report_progress("generating_triposr_triplane_mesh", None)

        if settings.triposr_worker_cmd.strip():
            self.run_isolated_worker(
                settings.triposr_worker_cmd,
                {
                    "work_dir": str(ctx.work_dir),
                    "input_image": str(input_path),
                    "output_mesh": str(out_path),
                    "quality": ctx.quality,
                },
                timeout_seconds=settings.ai_job_timeout_seconds,
            )
        else:
            import torch  # type: ignore
            from PIL import Image
            from tsr.system import TSR  # type: ignore

            device = "cuda:0" if torch.cuda.is_available() and settings.ai_device == "cuda" else "cpu"
            model = TSR.from_pretrained("stabilityai/TripoSR", config_name="config.yaml", weight_name="model.ckpt")
            model.to(device)
            try:
                image = Image.open(input_path)
                with torch.no_grad():
                    scene_codes = model([image], device=device)
                meshes = model.extract_mesh(scene_codes, has_vertex_color=True)
                meshes[0].export(str(out_path))
            finally:
                del model
                self.unload()

        return RawInferenceOutput(
            raw_mesh_path=out_path,
            is_mock=False,
            texture_maps=["vertexColor"],
            texture_resolution=None,
        )
