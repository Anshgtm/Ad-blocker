from __future__ import annotations

import importlib.util
from app.core.config import get_settings
from app.core.gpu import inspect_gpu
from app.providers.base import BaseModelProvider, InferenceContext, RawInferenceOutput
from app.schemas.jobs import ProviderCapabilities


class TrellisTextProvider(BaseModelProvider):
    provider_id = "trellis-text"

    def describe(self) -> ProviderCapabilities:
        settings = get_settings()
        gpu = inspect_gpu()
        has_worker = bool(settings.trellis_text_worker_cmd.strip())
        has_pkg = importlib.util.find_spec("trellis") is not None

        available = False
        reason: str | None = None

        if not gpu.cuda_available:
            reason = "CUDA GPU not detected (microsoft/TRELLIS-text requires >= 16 GB VRAM)"
        elif gpu.total_vram_gb < 15.0:
            reason = f"Insufficient VRAM ({gpu.total_vram_gb} GB detected; TRELLIS-text requires >= 16 GB VRAM)"
        elif not has_worker and not has_pkg:
            reason = "TRELLIS-text runtime/worker not configured (set TRELLIS_TEXT_WORKER_CMD or mount microsoft/TRELLIS-text-large)"
        else:
            available = True

        return ProviderCapabilities(
            id=self.provider_id,
            name="Microsoft TRELLIS Text (v1)",
            description="Native text-conditioned 3D checkpoint (microsoft/TRELLIS-text-large)",
            modes=["text-to-3d"],
            strategy="native",
            available=available,
            unavailableReason=reason,
            minVramGb=16,
            license="MIT",
            licenseNotice="TRELLIS v1 text checkpoint (TRELLIS.2 core is Image-to-3D).",
            supportsMultiView=False,
            supportedFormats=["glb", "obj"],
            isMock=False,
        )

    def infer(self, ctx: InferenceContext) -> RawInferenceOutput:
        self.validate_input(ctx)
        if not ctx.prompt:
            raise ValueError("Text prompt is required for TRELLIS Text")

        settings = get_settings()
        out_path = ctx.work_dir / "trellis_text_raw.glb"
        ctx.report_progress("generating_native_text_to_3d", None)

        if settings.trellis_text_worker_cmd.strip():
            self.run_isolated_worker(
                settings.trellis_text_worker_cmd,
                {
                    "work_dir": str(ctx.work_dir),
                    "prompt": ctx.prompt,
                    "output_mesh": str(out_path),
                    "quality": ctx.quality,
                },
                timeout_seconds=settings.ai_job_timeout_seconds,
            )
        else:
            from trellis.pipelines import TrellisTextTo3DPipeline  # type: ignore

            pipeline = TrellisTextTo3DPipeline.from_pretrained("microsoft/TRELLIS-text-large")
            pipeline.cuda()
            try:
                outputs = pipeline.run(ctx.prompt, seed=42)
                outputs["mesh"][0].export(str(out_path))
            finally:
                del pipeline
                self.unload()

        return RawInferenceOutput(
            raw_mesh_path=out_path,
            is_mock=False,
            texture_maps=["baseColor"],
            texture_resolution="1024x1024",
        )
